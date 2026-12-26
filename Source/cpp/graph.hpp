#pragma once

#include "dijkstra.hpp"
#include "json.hpp"
#include <cstdint>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

struct City {
    std::string id;
    std::string name;
    std::string country;
    std::string continent;
    std::string airportCode;
    std::string airportName;
    std::optional<double> latitude;
    std::optional<double> longitude;

    Json toJson() const {
        Json obj = Json::object();
        obj["id"] = id;
        obj["name"] = name;
        obj["country"] = country;
        if (!continent.empty()) obj["continent"] = continent;
        obj["airportCode"] = airportCode;
        if (!airportName.empty()) obj["airportName"] = airportName;
        if (latitude.has_value()) obj["latitude"] = *latitude;
        if (longitude.has_value()) obj["longitude"] = *longitude;
        return obj;
    }

    static City fromJson(const Json& j) {
        City c;
        c.id = j["id"].asString();
        c.name = j["name"].asString();
        c.country = j["country"].asString();
        c.continent = j["continent"].asString();
        c.airportCode = j["airportCode"].asString();
        c.airportName = j["airportName"].asString();
        if (j["latitude"].isNumber()) c.latitude = j["latitude"].asDouble();
        if (j["longitude"].isNumber()) c.longitude = j["longitude"].asDouble();
        return c;
    }
};

struct Airline {
    std::string id;
    std::string name;
    std::string code;
    std::string color;

    Json toJson() const {
        Json obj = Json::object();
        obj["id"] = id;
        obj["name"] = name;
        if (!code.empty()) obj["code"] = code;
        if (!color.empty()) obj["color"] = color;
        return obj;
    }

    static Airline fromJson(const Json& j) {
        Airline a;
        a.id = j["id"].asString();
        a.name = j["name"].asString();
        a.code = j["code"].asString();
        a.color = j["color"].asString();
        return a;
    }
};

struct Flight {
    std::string id;
    std::string from;
    std::string to;
    std::string airlineId;
    std::string flightNumber;
    int64_t price = -1;
    std::string departureDate;
    std::string collectedAt;
    std::string source;
    bool active = true;

    Json toJson() const {
        Json obj = Json::object();
        if (!id.empty()) obj["id"] = id;
        obj["from"] = from;
        obj["to"] = to;
        obj["airlineId"] = airlineId;
        if (!flightNumber.empty()) obj["flightNumber"] = flightNumber;
        obj["price"] = price;
        if (!departureDate.empty()) obj["departureDate"] = departureDate;
        if (!collectedAt.empty()) obj["collectedAt"] = collectedAt;
        if (!source.empty()) obj["source"] = source;
        obj["active"] = active;
        return obj;
    }

    static Flight fromJson(const Json& j) {
        Flight f;
        f.id = j["id"].asString();
        f.from = j["from"].asString();
        f.to = j["to"].asString();
        f.airlineId = j["airlineId"].asString();
        f.flightNumber = j["flightNumber"].asString();
        if (j["price"].isInt()) {
            f.price = j["price"].asInt(-1);
        } else if (j["price"].isDouble()) {
            double d = j["price"].asDouble(-1.0);
            if (std::isfinite(d) && std::floor(d) == d && d >= 0) {
                f.price = static_cast<int64_t>(d);
            } else {
                f.price = -1;
            }
        }
        f.departureDate = j["departureDate"].asString();
        f.collectedAt = j["collectedAt"].asString();
        f.source = j["source"].asString();
        f.active = j["active"].asBool(false);
        return f;
    }
};

struct Graph {
    std::vector<std::vector<int64_t>> w;
    std::vector<std::vector<std::optional<Flight>>> ticket;
};

// Mỗi thành phố có một chỉ số từ 0 đến n - 1.
// w[i][j] là giá nhỏ nhất từ i đến j; INF_COST nghĩa là không có chuyến bay.
inline Graph buildGraph(const std::vector<City>& cities, const std::vector<Flight>& flights) {
    const int n = static_cast<int>(cities.size());
    std::unordered_map<std::string, int> index;
    index.reserve(n);
    for (int i = 0; i < n; ++i) {
        index[cities[i].id] = i;
    }

    Graph g;
    g.w.assign(n, std::vector<int64_t>(n, INF_COST));
    g.ticket.assign(n, std::vector<std::optional<Flight>>(n, std::nullopt));
    for (int i = 0; i < n; ++i) {
        g.w[i][i] = 0;
    }

    // Nếu hai hãng bay cùng một tuyến, chỉ giữ vé có giá nhỏ nhất.
    for (const auto& flight : flights) {
        auto itFrom = index.find(flight.from);
        auto itTo = index.find(flight.to);
        if (!flight.active || itFrom == index.end() || itTo == index.end()) continue;
        int i = itFrom->second;
        int j = itTo->second;
        if (i == j || flight.price < 0) continue;
        if (flight.price < g.w[i][j]) {
            g.w[i][j] = flight.price;
            g.ticket[i][j] = flight;
        }
    }
    return g;
}
