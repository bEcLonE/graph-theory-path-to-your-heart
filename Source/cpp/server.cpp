#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>

#include "dijkstra.hpp"
#include "excel_import.hpp"
#include "graph.hpp"
#include "json.hpp"
#include "warehouse.hpp"

#include <algorithm>
#include <cctype>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <mutex>
#include <optional>
#include <sstream>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

namespace fs = std::filesystem;

struct AppState {
    fs::path sourceDir;
    fs::path dataDir;
    Warehouse defaultWarehouse;
    Warehouse currentWarehouse;
    Graph graph;
    std::string storageMessage;
    std::optional<ImportPreview> pendingImport;
    std::mutex mtx;
};

static std::string toLowerAscii(std::string s) {
    for (char& c : s) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return s;
}

static std::string getMimeType(const fs::path& p) {
    std::string ext = toLowerAscii(p.extension().string());
    if (ext == ".html" || ext == ".htm") return "text/html; charset=utf-8";
    if (ext == ".css") return "text/css; charset=utf-8";
    if (ext == ".js") return "application/javascript; charset=utf-8";
    if (ext == ".json") return "application/json; charset=utf-8";
    if (ext == ".png") return "image/png";
    if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
    if (ext == ".svg") return "image/svg+xml";
    if (ext == ".ico") return "image/x-icon";
    if (ext == ".xlsx") return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (ext == ".csv") return "text/csv; charset=utf-8";
    if (ext == ".txt") return "text/plain; charset=utf-8";
    return "application/octet-stream";
}

static std::string urlDecode(const std::string& s) {
    std::string out;
    out.reserve(s.size());
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '%' && i + 2 < s.size()) {
            auto hex = [](char c) -> int {
                if (c >= '0' && c <= '9') return c - '0';
                if (c >= 'a' && c <= 'f') return c - 'a' + 10;
                if (c >= 'A' && c <= 'F') return c - 'A' + 10;
                return -1;
            };
            int h1 = hex(s[i + 1]);
            int h2 = hex(s[i + 2]);
            if (h1 >= 0 && h2 >= 0) {
                out.push_back(static_cast<char>((h1 << 4) | h2));
                i += 2;
                continue;
            }
        }
        out.push_back(s[i] == '+' ? ' ' : s[i]);
    }
    return out;
}

static Json buildStateJson(const AppState& state, bool includeStorageMsg = false) {
    const auto& w = state.currentWarehouse;
    const auto& g = state.graph;
    const int n = static_cast<int>(w.cities.size());

    std::unordered_map<std::string, std::string> airlineNames;
    std::unordered_map<std::string, std::set<std::string>> airportsByAirline;
    for (const auto& a : w.airlines) {
        airlineNames[a.id] = a.name;
        airportsByAirline[a.id] = {};
    }
    for (const auto& f : w.flights) {
        if (!f.active) continue;
        auto it = airportsByAirline.find(f.airlineId);
        if (it != airportsByAirline.end()) {
            it->second.insert(f.from);
            it->second.insert(f.to);
        }
    }

    Json citiesArr = Json::array();
    for (const auto& c : w.cities) citiesArr.push_back(c.toJson());

    Json airlinesArr = Json::array();
    for (const auto& a : w.airlines) {
        Json aj = a.toJson();
        aj["activeCityCount"] = static_cast<int64_t>(airportsByAirline[a.id].size());
        airlinesArr.push_back(std::move(aj));
    }

    Json matrixArr = Json::array();
    Json ticketAirlinesArr = Json::array();
    for (int i = 0; i < n; ++i) {
        Json rowW = Json::array();
        Json rowA = Json::array();
        for (int j = 0; j < n; ++j) {
            if (g.w[i][j] >= INF_COST) {
                rowW.push_back(Json(nullptr));
                rowA.push_back(Json(""));
            } else {
                rowW.push_back(Json(g.w[i][j]));
                std::string aName;
                if (g.ticket[i][j].has_value()) {
                    auto it = airlineNames.find(g.ticket[i][j]->airlineId);
                    if (it != airlineNames.end()) aName = it->second;
                }
                rowA.push_back(Json(aName));
            }
        }
        matrixArr.push_back(std::move(rowW));
        ticketAirlinesArr.push_back(std::move(rowA));
    }

    Json res = Json::object();
    res["cities"] = std::move(citiesArr);
    res["airlines"] = std::move(airlinesArr);
    res["matrix"] = std::move(matrixArr);
    res["ticketAirlines"] = std::move(ticketAirlinesArr);
    if (includeStorageMsg && !state.storageMessage.empty()) {
        res["storageMessage"] = state.storageMessage;
    } else {
        res["storageMessage"] = "";
    }
    return res;
}

static Json handleSearch(const AppState& state, const Json& body) {
    int start = static_cast<int>(body["start"].asInt(-1));
    int end = static_cast<int>(body["end"].asInt(-1));
    const int n = static_cast<int>(state.currentWarehouse.cities.size());

    if (start < 0 || start >= n || end < 0 || end >= n) {
        Json err = Json::object();
        err["ok"] = false;
        err["error"] = "Điểm đi hoặc điểm đến không hợp lệ.";
        return err;
    }
    if (start == end) {
        Json err = Json::object();
        err["ok"] = false;
        err["error"] = "Hãy chọn hai thành phố khác nhau.";
        return err;
    }

    // Một ô ngoài đường chéo có giá hữu hạn là một cạnh có hướng.
    size_t edgeCount = 0;
    for (int from = 0; from < n; ++from) {
        for (int to = 0; to < n; ++to) {
            if (from != to && state.graph.w[from][to] < INF_COST) ++edgeCount;
        }
    }
    std::vector<DijkstraStep> steps;
    DijkstraResult dr = dijkstra(state.graph.w, start, end, edgeCount < 30 ? &steps : nullptr);
    Json res = Json::object();
    res["ok"] = true;
    res["reachable"] = dr.reachable();
    res["edgeCount"] = edgeCount;
    if (!steps.empty()) {
        Json trace = Json::array();
        for (const auto& step : steps) {
            Json distances = Json::array();
            Json predecessors = Json::array();
            Json visited = Json::array();
            for (int i = 0; i < n; ++i) {
                distances.push_back(step.distances[i] == INF_COST ? Json(nullptr) : Json(step.distances[i]));
                predecessors.push_back(Json(step.predecessors[i]));
                visited.push_back(Json(static_cast<bool>(step.visited[i])));
            }
            Json row = Json::object();
            row["selected"] = step.selected;
            row["distances"] = std::move(distances);
            row["predecessors"] = std::move(predecessors);
            row["visited"] = std::move(visited);
            trace.push_back(std::move(row));
        }
        res["steps"] = std::move(trace);
    }

    if (!dr.reachable()) {
        res["path"] = Json::array();
        return res;
    }

    std::unordered_map<std::string, std::string> airlineNames;
    for (const auto& a : state.currentWarehouse.airlines) {
        airlineNames[a.id] = a.name;
    }

    Json pathArr = Json::array();
    for (int idx : dr.path) pathArr.push_back(Json(idx));
    res["path"] = std::move(pathArr);
    res["total"] = dr.total;

    int64_t direct = state.graph.w[start][end];
    if (direct < INF_COST) {
        res["direct"] = direct;
        if (direct > dr.total) {
            res["saving"] = direct - dr.total;
        } else {
            res["saving"] = Json(nullptr);
        }
    } else {
        res["direct"] = Json(nullptr);
        res["saving"] = Json(nullptr);
    }

    Json legsArr = Json::array();
    for (size_t k = 0; k + 1 < dr.path.size(); ++k) {
        int i = dr.path[k];
        int j = dr.path[k + 1];
        const auto& fromCity = state.currentWarehouse.cities[i];
        const auto& toCity = state.currentWarehouse.cities[j];
        std::string aName = "Ma trận nhập";
        if (state.graph.ticket[i][j].has_value()) {
            auto it = airlineNames.find(state.graph.ticket[i][j]->airlineId);
            if (it != airlineNames.end() && !it->second.empty()) {
                aName = it->second;
            }
        }
        Json leg = Json::object();
        leg["fromIndex"] = i;
        leg["toIndex"] = j;
        leg["fromCode"] = fromCity.airportCode;
        leg["fromName"] = fromCity.name;
        leg["toCode"] = toCity.airportCode;
        leg["toName"] = toCity.name;
        leg["price"] = state.graph.w[i][j];
        leg["airlineName"] = aName;
        legsArr.push_back(std::move(leg));
    }
    res["legs"] = std::move(legsArr);
    return res;
}

static void sendAll(SOCKET sock, const std::string& data) {
    size_t sent = 0;
    while (sent < data.size()) {
        int n = send(sock, data.data() + sent, static_cast<int>(data.size() - sent), 0);
        if (n <= 0) break;
        sent += static_cast<size_t>(n);
    }
}

static void sendResponse(SOCKET sock, int status, const std::string& statusText,
                         const std::string& contentType, const std::string& body) {
    std::ostringstream hdr;
    hdr << "HTTP/1.1 " << status << " " << statusText << "\r\n"
        << "Content-Type: " << contentType << "\r\n"
        << "Content-Length: " << body.size() << "\r\n"
        << "Cache-Control: no-store\r\n"
        << "Connection: close\r\n\r\n";
    sendAll(sock, hdr.str());
    sendAll(sock, body);
}

static void sendJson(SOCKET sock, int status, const std::string& statusText, const Json& j) {
    sendResponse(sock, status, statusText, "application/json; charset=utf-8", j.dump());
}

static void handleClient(SOCKET clientSock, AppState& state) {
    std::string raw;
    raw.reserve(8192);
    char buf[8192];
    size_t headerEnd = std::string::npos;

    while ((headerEnd = raw.find("\r\n\r\n")) == std::string::npos) {
        int n = recv(clientSock, buf, sizeof(buf), 0);
        if (n <= 0) {
            closesocket(clientSock);
            return;
        }
        raw.append(buf, static_cast<size_t>(n));
        if (raw.size() > 65536 && headerEnd == std::string::npos) {
            sendResponse(clientSock, 431, "Request Header Fields Too Large", "text/plain", "Header too large");
            closesocket(clientSock);
            return;
        }
    }

    std::string headerBlock = raw.substr(0, headerEnd);
    std::string body = raw.substr(headerEnd + 4);

    std::istringstream hStream(headerBlock);
    std::string method, target, version;
    hStream >> method >> target >> version;

    size_t contentLength = 0;
    std::string line;
    std::getline(hStream, line);
    while (std::getline(hStream, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        size_t colon = line.find(':');
        if (colon != std::string::npos) {
            std::string key = toLowerAscii(line.substr(0, colon));
            if (key == "content-length") {
                try {
                    contentLength = static_cast<size_t>(std::stoull(line.substr(colon + 1)));
                } catch (...) {
                    contentLength = 0;
                }
            }
        }
    }

    while (body.size() < contentLength) {
        int n = recv(clientSock, buf, sizeof(buf), 0);
        if (n <= 0) break;
        body.append(buf, static_cast<size_t>(n));
    }
    if (body.size() > contentLength && contentLength > 0) {
        body.resize(contentLength);
    }

    size_t qPos = target.find('?');
    std::string path = urlDecode(qPos == std::string::npos ? target : target.substr(0, qPos));

    try {
        if (method == "GET" && path == "/api/state") {
            std::lock_guard<std::mutex> lock(state.mtx);
            sendJson(clientSock, 200, "OK", buildStateJson(state, true));
        } else if (method == "POST" && path == "/api/search") {
            Json req = Json::parse(body);
            std::lock_guard<std::mutex> lock(state.mtx);
            Json res = handleSearch(state, req);
            sendJson(clientSock, res["ok"].asBool(true) ? 200 : 400, res["ok"].asBool(true) ? "OK" : "Bad Request", res);
        } else if (method == "POST" && path == "/api/warehouse/preview-import") {
            Json req = Json::parse(body);
            std::vector<SheetData> sheets;
            for (const auto& s : req["sheets"].asArray()) {
                SheetData sd;
                sd.name = s["name"].asString();
                for (const auto& r : s["rows"].asArray()) {
                    sd.rows.push_back(r.asArray());
                }
                sheets.push_back(std::move(sd));
            }
            std::lock_guard<std::mutex> lock(state.mtx);
            ImportPreview preview = previewExcelSheets(sheets, state.currentWarehouse);
            Json res = Json::object();
            res["ok"] = true;
            res["newCities"] = preview.newCities;
            res["newAirlines"] = preview.newAirlines;
            res["updatedFlights"] = preview.updatedFlights;
            state.pendingImport = std::move(preview);
            sendJson(clientSock, 200, "OK", res);
        } else if (method == "POST" && path == "/api/warehouse/commit-import") {
            std::lock_guard<std::mutex> lock(state.mtx);
            if (!state.pendingImport.has_value()) {
                Json err = Json::object();
                err["ok"] = false;
                err["error"] = "Không có dữ liệu chờ nhập.";
                sendJson(clientSock, 400, "Bad Request", err);
            } else {
                Warehouse next = std::move(state.pendingImport->warehouse);
                state.pendingImport.reset();
                saveWarehouse(state.dataDir, next);
                state.currentWarehouse = std::move(next);
                state.graph = buildGraph(state.currentWarehouse.cities, state.currentWarehouse.flights);
                state.storageMessage.clear();
                Json res = buildStateJson(state);
                res["ok"] = true;
                sendJson(clientSock, 200, "OK", res);
            }
        } else if (method == "POST" && path == "/api/warehouse/cancel-import") {
            std::lock_guard<std::mutex> lock(state.mtx);
            state.pendingImport.reset();
            Json res = Json::object();
            res["ok"] = true;
            sendJson(clientSock, 200, "OK", res);
        } else if (method == "POST" && path == "/api/warehouse/restore") {
            std::lock_guard<std::mutex> lock(state.mtx);
            state.pendingImport.reset();
            saveWarehouse(state.dataDir, state.defaultWarehouse);
            state.currentWarehouse = state.defaultWarehouse;
            state.graph = buildGraph(state.currentWarehouse.cities, state.currentWarehouse.flights);
            state.storageMessage.clear();
            Json res = buildStateJson(state);
            res["ok"] = true;
            sendJson(clientSock, 200, "OK", res);
        } else if (method == "POST" && path == "/api/warehouse/clear") {
            std::lock_guard<std::mutex> lock(state.mtx);
            state.pendingImport.reset();
            Warehouse emptyW;
            saveWarehouse(state.dataDir, emptyW);
            state.currentWarehouse = std::move(emptyW);
            state.graph = buildGraph(state.currentWarehouse.cities, state.currentWarehouse.flights);
            state.storageMessage.clear();
            Json res = buildStateJson(state);
            res["ok"] = true;
            sendJson(clientSock, 200, "OK", res);
        } else if (method == "GET") {
            if (path == "/") path = "/index.html";
            if (!path.empty() && path[0] == '/') path = path.substr(1);
            fs::path rel(path);
            fs::path full = fs::weakly_canonical(state.sourceDir / rel);
            fs::path base = fs::weakly_canonical(state.sourceDir);
            std::string fullStr = full.string();
            std::string baseStr = base.string();
            if (fullStr.rfind(baseStr, 0) != 0 || !fs::is_regular_file(full)) {
                sendResponse(clientSock, 404, "Not Found", "text/plain; charset=utf-8", "Not Found");
            } else {
                std::string content = readTextFile(full);
                sendResponse(clientSock, 200, "OK", getMimeType(full), content);
            }
        } else {
            sendResponse(clientSock, 405, "Method Not Allowed", "text/plain", "Method Not Allowed");
        }
    } catch (const std::exception& ex) {
        Json err = Json::object();
        err["ok"] = false;
        err["error"] = std::string(ex.what());
        sendJson(clientSock, 400, "Bad Request", err);
    }

    closesocket(clientSock);
}

static fs::path findSourceDir(const char* argv0) {
    std::vector<fs::path> candidates;
    candidates.push_back(fs::current_path());
    candidates.push_back(fs::current_path() / "Source");
    if (argv0) {
        fs::path exeDir = fs::path(argv0).parent_path();
        if (!exeDir.empty()) {
            candidates.push_back(exeDir);
            candidates.push_back(exeDir / "Source");
            candidates.push_back(exeDir.parent_path());
            candidates.push_back(exeDir.parent_path() / "Source");
        }
    }
    for (const auto& dir : candidates) {
        if (fs::exists(dir / "index.html") && fs::exists(dir / "data" / "cities.json")) {
            return fs::weakly_canonical(dir);
        }
    }
    throw std::runtime_error("Không tìm thấy thư mục Source chứa index.html và data/cities.json.");
}

int main(int argc, char* argv[]) {
    SetConsoleOutputCP(CP_UTF8);
    bool autoOpen = true;
    int preferredPort = 8080;
    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg == "--no-open") autoOpen = false;
        else if (arg == "--port" && i + 1 < argc) preferredPort = std::stoi(argv[++i]);
    }

    AppState state;
    try {
        state.sourceDir = findSourceDir(argc > 0 ? argv[0] : nullptr);
        state.dataDir = state.sourceDir / "data";
        state.defaultWarehouse = loadDefaultWarehouse(state.dataDir);
        state.currentWarehouse = loadSavedWarehouse(state.dataDir, state.defaultWarehouse, state.storageMessage);
        state.graph = buildGraph(state.currentWarehouse.cities, state.currentWarehouse.flights);
    } catch (const std::exception& ex) {
        std::cerr << "Lỗi khởi tạo: " << ex.what() << "\n";
        return 1;
    }

    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        std::cerr << "WSAStartup thất bại.\n";
        return 1;
    }

    SOCKET listenSock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (listenSock == INVALID_SOCKET) {
        std::cerr << "Không tạo được socket.\n";
        WSACleanup();
        return 1;
    }

    int opt = 1;
    setsockopt(listenSock, SOL_SOCKET, SO_REUSEADDR, reinterpret_cast<const char*>(&opt), sizeof(opt));

    int boundPort = -1;
    for (int p = preferredPort; p < preferredPort + 20; ++p) {
        sockaddr_in addr{};
        addr.sin_family = AF_INET;
        inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);
        addr.sin_port = htons(static_cast<u_short>(p));
        if (bind(listenSock, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) == 0) {
            boundPort = p;
            break;
        }
    }

    if (boundPort < 0 || listen(listenSock, SOMAXCONN) != 0) {
        std::cerr << "Không mở được cổng HTTP.\n";
        closesocket(listenSock);
        WSACleanup();
        return 1;
    }

    std::string url = "http://127.0.0.1:" + std::to_string(boundPort);
    std::cout << "PathToYourHeart C++ Server đang chạy tại: " << url << "\n";
    std::cout << "Thư mục nguồn: " << state.sourceDir.string() << "\n";
    std::cout << "Nhấn Ctrl+C để dừng server.\n";

    if (autoOpen) {
        ShellExecuteA(nullptr, "open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
    }

    while (true) {
        SOCKET client = accept(listenSock, nullptr, nullptr);
        if (client == INVALID_SOCKET) continue;
        std::thread([client, &state]() {
            handleClient(client, state);
        }).detach();
    }

    closesocket(listenSock);
    WSACleanup();
    return 0;
}
