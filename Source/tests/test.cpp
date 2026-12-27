#include "../cpp/dijkstra.hpp"
#include "../cpp/excel_import.hpp"
#include "../cpp/graph.hpp"
#include "../cpp/warehouse.hpp"

#include <windows.h>
#include <algorithm>
#include <cassert>
#include <filesystem>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace fs = std::filesystem;

static std::vector<SheetData> makeExcelSheets(Json priceA, Json priceB) {
    SheetData citySheet;
    citySheet.name = "Thành phố";
    citySheet.rows = {
        {Json("Thành phố"), Json("Mã sân bay")},
        {Json("TP. Hồ Chí Minh"), Json("SGN")},
        {Json("Hà Nội"), Json("HAN")}
    };

    SheetData sheetA;
    sheetA.name = "Hãng A";
    sheetA.rows = {
        {Json("Từ / Đến"), Json("SGN"), Json("HAN")},
        {Json("SGN"), Json(0), priceA},
        {Json("HAN"), Json(nullptr), Json(0)}
    };

    SheetData sheetB;
    sheetB.name = "Hãng B";
    sheetB.rows = {
        {Json("Từ / Đến"), Json("SGN"), Json("HAN")},
        {Json("SGN"), Json(0), priceB},
        {Json("HAN"), Json(nullptr), Json(0)}
    };

    return {citySheet, sheetA, sheetB};
}

int main() {
    SetConsoleOutputCP(CP_UTF8);

    // 1. Các kiểm thử nhỏ (ma trận, hai hãng, cạnh có hướng, đường trung chuyển, đỉnh cô lập, giá 0, cạnh không hoạt động).
    std::vector<City> cities;
    for (const char* id : {"S", "A", "B", "T", "I"}) {
        City c;
        c.id = id;
        cities.push_back(c);
    }
    struct RawFlight { const char* from; const char* to; int64_t price; };
    std::vector<RawFlight> raw = {
        {"S","T",9}, {"S","A",4}, {"S","A",2}, {"A","B",2},
        {"B","T",2}, {"A","T",7}, {"T","S",12}, {"B","S",1}
    };
    std::vector<Flight> flights;
    for (size_t i = 0; i < raw.size(); ++i) {
        Flight f;
        f.id = std::to_string(i);
        f.from = raw[i].from;
        f.to = raw[i].to;
        f.price = raw[i].price;
        f.active = true;
        flights.push_back(f);
    }

    Graph g = buildGraph(cities, flights);
    assert((g.w[0] == std::vector<int64_t>{0, 2, INF_COST, 9, INF_COST}));
    assert(g.ticket[0][1].has_value() && g.ticket[0][1]->id == "2");
    assert(g.w[3][0] == 12);
    assert((dijkstra(g.w, 0, 3).path == std::vector<int>{0, 1, 2, 3}));
    assert(dijkstra(g.w, 0, 3).total == 6);
    assert(dijkstra(g.w, 4, 3).total == INF_COST);
    assert(dijkstra(g.w, 4, 3).path.empty());
    assert((dijkstra(g.w, 0, 0).path == std::vector<int>{0}));
    assert(dijkstra(g.w, 0, 0).total == 0);
    assert(dijkstra(g.w, 3, 0).total == 12);

    auto modified = flights;
    modified[2].price = 0;
    assert(dijkstra(buildGraph(cities, modified).w, 0, 3).total == 4);

    auto inactive = flights;
    inactive[2].active = false;
    assert(dijkstra(buildGraph(cities, inactive).w, 0, 3).total == 8);

    auto negative = flights;
    Flight negF;
    negF.from = "S";
    negF.to = "T";
    negF.price = -5;
    negF.active = true;
    negative.push_back(negF);
    assert(buildGraph(cities, negative).w[0][3] == 9);

    std::cout << "ĐẠT: các kiểm thử nhỏ (ma trận, hai hãng, cạnh có hướng, đường trung chuyển, đỉnh cô lập, giá 0, cạnh không hoạt động).\n";

    // 2. Đối chiếu mọi cặp thành phố của dữ liệu gốc bằng Floyd-Warshall.
    fs::path dataDir = fs::exists("Source/data/cities.json") ? fs::path("Source/data") : fs::path("../data");
    Warehouse realW = loadDefaultWarehouse(dataDir);
    Graph realG = buildGraph(realW.cities, realW.flights);
    const int n = static_cast<int>(realG.w.size());
    auto expected = realG.w;
    for (int k = 0; k < n; ++k) {
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < n; ++j) {
                if (expected[i][k] < INF_COST && expected[k][j] < INF_COST) {
                    expected[i][j] = std::min(expected[i][j], expected[i][k] + expected[k][j]);
                }
            }
        }
    }

    int cases = 0;
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            DijkstraResult r = dijkstra(realG.w, i, j);
            assert(r.total == expected[i][j]);
            if (r.total < INF_COST) {
                assert(r.path.front() == i);
                assert(r.path.back() == j);
                int64_t sum = 0;
                for (size_t k = 0; k + 1 < r.path.size(); ++k) {
                    int u = r.path[k], v = r.path[k + 1];
                    assert(realG.ticket[u][v].has_value());
                    assert(realG.ticket[u][v]->price == realG.w[u][v]);
                    sum += realG.w[u][v];
                }
                assert(sum == r.total);
            } else {
                assert(r.path.empty());
            }
            ++cases;
        }
    }
    std::cout << "ĐẠT: " << cases << " cặp của " << n << " thành phố, tổng giá và truy vết khớp.\n";

    // 3. Kiểm tra ký hiệu Excel theo từng hãng và từng chiều trước khi chạy Dijkstra.
    Warehouse sample;
    for (const char* code : {"SGN", "HAN"}) {
        City c;
        c.id = code;
        c.airportCode = code;
        c.name = code;
        sample.cities.push_back(c);
    }
    sample.airlines = {
        {"A", "Hãng A", "", ""},
        {"B", "Hãng B", "", ""}
    };
    sample.flights = {
        {"", "SGN", "HAN", "A", "", 5, "", "", "", true},
        {"", "SGN", "HAN", "B", "", 8, "", "", "", true},
        {"", "HAN", "SGN", "A", "", 9, "", "", "", true}
    };

    auto fallback = previewExcelSheets(makeExcelSheets(Json(-1), Json(nullptr)), sample).warehouse;
    assert(buildGraph(fallback.cities, fallback.flights).w[0][1] == 8);

    auto unavailable = previewExcelSheets(makeExcelSheets(Json(-1), Json(-1)), sample).warehouse;
    auto matrix = buildGraph(unavailable.cities, unavailable.flights).w;
    assert((matrix == std::vector<std::vector<int64_t>>{{0, INF_COST}, {9, 0}}));
    auto res01 = dijkstra(matrix, 0, 1);
    assert(res01.path.empty() && res01.total == INF_COST);

    bool threw = false;
    try {
        previewExcelSheets(makeExcelSheets(Json(-2), Json(nullptr)), sample);
    } catch (const std::runtime_error& ex) {
        std::string msg = ex.what();
        threw = (msg.find("giá phải") != std::string::npos);
    }
    assert(threw);
    assert(sample.flights.size() == 3);
    std::cout << "ĐẠT: Excel -1 tạo cạnh không tồn tại nếu mọi hãng đều thiếu, giữ chiều ngược, từ chối -2.\n";

    auto findIdx = [&](const std::string& id) -> int {
        for (size_t i = 0; i < realW.cities.size(); ++i) {
            if (realW.cities[i].id == id) return static_cast<int>(i);
        }
        return -1;
    };
    for (const auto& [a, b] : std::vector<std::pair<std::string, std::string>>{{"SGN","NRT"},{"SGN","CDG"},{"SGN","BKK"}}) {
        auto r = dijkstra(realG.w, findIdx(a), findIdx(b));
        for (size_t i = 0; i < r.path.size(); ++i) {
            if (i > 0) std::cout << " → ";
            std::cout << realW.cities[r.path[i]].id;
        }
        std::cout << " | " << r.total << " VND\n";
    }

    return 0;
}
