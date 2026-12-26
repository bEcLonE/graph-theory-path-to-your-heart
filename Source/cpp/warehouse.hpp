#pragma once

#include "graph.hpp"
#include "json.hpp"
#include <filesystem>
#include <fstream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

struct Warehouse {
    std::vector<City> cities;
    std::vector<Airline> airlines;
    std::vector<Flight> flights;

    Json toJson() const {
        Json cArr = Json::array();
        for (const auto& c : cities) cArr.push_back(c.toJson());
        Json aArr = Json::array();
        for (const auto& a : airlines) aArr.push_back(a.toJson());
        Json fArr = Json::array();
        for (const auto& f : flights) fArr.push_back(f.toJson());

        Json obj = Json::object();
        obj["cities"] = std::move(cArr);
        obj["airlines"] = std::move(aArr);
        obj["flights"] = std::move(fArr);
        return obj;
    }

    static Warehouse fromJson(const Json& j) {
        if (!j.isObject() || !j["cities"].isArray() || !j["airlines"].isArray() || !j["flights"].isArray()) {
            throw std::runtime_error("Kho đã lưu không đúng định dạng.");
        }
        Warehouse w;
        for (const auto& item : j["cities"].asArray()) w.cities.push_back(City::fromJson(item));
        for (const auto& item : j["airlines"].asArray()) w.airlines.push_back(Airline::fromJson(item));
        for (const auto& item : j["flights"].asArray()) w.flights.push_back(Flight::fromJson(item));
        return w;
    }
};

inline std::string readTextFile(const std::filesystem::path& p) {
    std::ifstream in(p, std::ios::binary);
    if (!in) throw std::runtime_error("Không mở được tệp: " + p.string());
    std::ostringstream ss;
    ss << in.rdbuf();
    return ss.str();
}

inline void writeTextFile(const std::filesystem::path& p, const std::string& content) {
    std::ofstream out(p, std::ios::binary | std::ios::trunc);
    if (!out) throw std::runtime_error("Không ghi được tệp: " + p.string());
    out.write(content.data(), static_cast<std::streamsize>(content.size()));
    if (!out) throw std::runtime_error("Lỗi khi ghi tệp: " + p.string());
}

inline Warehouse loadDefaultWarehouse(const std::filesystem::path& dataDir) {
    Warehouse w;
    Json citiesJson = Json::parse(readTextFile(dataDir / "cities.json"));
    Json airlinesJson = Json::parse(readTextFile(dataDir / "airlines.json"));
    Json flightsJson = Json::parse(readTextFile(dataDir / "flights.json"));

    if (!citiesJson.isArray() || !airlinesJson.isArray() || !flightsJson.isArray()) {
        throw std::runtime_error("Dữ liệu mẫu không đúng định dạng.");
    }
    for (const auto& item : citiesJson.asArray()) w.cities.push_back(City::fromJson(item));
    for (const auto& item : airlinesJson.asArray()) w.airlines.push_back(Airline::fromJson(item));
    for (const auto& item : flightsJson.asArray()) w.flights.push_back(Flight::fromJson(item));
    return w;
}

inline Warehouse loadSavedWarehouse(const std::filesystem::path& dataDir,
                                    const Warehouse& defaultWarehouse,
                                    std::string& storageMessage) {
    storageMessage.clear();
    std::filesystem::path savedPath = dataDir / "warehouse.json";
    if (!std::filesystem::exists(savedPath)) {
        return defaultWarehouse;
    }
    try {
        Json j = Json::parse(readTextFile(savedPath));
        return Warehouse::fromJson(j);
    } catch (...) {
        storageMessage = "Không đọc được kho đã lưu. Đang hiển thị dữ liệu mẫu.";
        return defaultWarehouse;
    }
}

inline void saveWarehouse(const std::filesystem::path& dataDir, const Warehouse& warehouse) {
    writeTextFile(dataDir / "warehouse.json", warehouse.toJson().dump());
}
