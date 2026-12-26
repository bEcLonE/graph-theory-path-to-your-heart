#pragma once

#include "warehouse.hpp"
#include <cctype>
#include <cmath>
#include <cstdint>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <tuple>
#include <unordered_map>
#include <vector>

struct SheetData {
    std::string name;
    std::vector<std::vector<Json>> rows;
};

struct ImportPreview {
    Warehouse warehouse;
    int newCities = 0;
    int newAirlines = 0;
    int updatedFlights = 0;
};

namespace detail {

inline void appendUtf8Cp(std::string& out, uint32_t cp) {
    if (cp <= 0x7F) {
        out.push_back(static_cast<char>(cp));
    } else if (cp <= 0x7FF) {
        out.push_back(static_cast<char>(0xC0 | (cp >> 6)));
        out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
    } else if (cp <= 0xFFFF) {
        out.push_back(static_cast<char>(0xE0 | (cp >> 12)));
        out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
        out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
    } else {
        out.push_back(static_cast<char>(0xF0 | (cp >> 18)));
        out.push_back(static_cast<char>(0x80 | ((cp >> 12) & 0x3F)));
        out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
        out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
    }
}

inline uint32_t nextUtf8Cp(const std::string& s, size_t& i) {
    unsigned char c = static_cast<unsigned char>(s[i]);
    if (c < 0x80) {
        ++i;
        return c;
    }
    if ((c & 0xE0) == 0xC0 && i + 1 < s.size()) {
        uint32_t cp = ((c & 0x1F) << 6) | (static_cast<unsigned char>(s[i + 1]) & 0x3F);
        i += 2;
        return cp;
    }
    if ((c & 0xF0) == 0xE0 && i + 2 < s.size()) {
        uint32_t cp = ((c & 0x0F) << 12) |
                      ((static_cast<unsigned char>(s[i + 1]) & 0x3F) << 6) |
                      (static_cast<unsigned char>(s[i + 2]) & 0x3F);
        i += 3;
        return cp;
    }
    if ((c & 0xF8) == 0xF0 && i + 3 < s.size()) {
        uint32_t cp = ((c & 0x07) << 18) |
                      ((static_cast<unsigned char>(s[i + 1]) & 0x3F) << 12) |
                      ((static_cast<unsigned char>(s[i + 2]) & 0x3F) << 6) |
                      (static_cast<unsigned char>(s[i + 3]) & 0x3F);
        i += 4;
        return cp;
    }
    ++i;
    return c;
}

inline uint32_t lowerViCodepoint(uint32_t cp) {
    if (cp >= 'A' && cp <= 'Z') return cp + 32;
    if ((cp >= 0x00C0 && cp <= 0x00D6) || (cp >= 0x00D8 && cp <= 0x00DE)) return cp + 32;
    if (cp == 0x0110) return 0x0111; // Đ -> đ
    if (cp == 0x0102) return 0x0103; // Ă -> ă
    if (cp == 0x0128) return 0x0129; // Ĩ -> ĩ
    if (cp == 0x0168) return 0x0169; // Ũ -> ũ
    if (cp == 0x01A0) return 0x01A1; // Ơ -> ơ
    if (cp == 0x01AF) return 0x01B0; // Ư -> ư
    if (cp >= 0x1EA0 && cp <= 0x1EF8 && (cp % 2 == 0)) return cp + 1; // Vietnamese extended uppercase
    return cp;
}

inline std::string trim(const std::string& s) {
    size_t start = 0;
    while (start < s.size() && std::isspace(static_cast<unsigned char>(s[start]))) ++start;
    size_t end = s.size();
    while (end > start && std::isspace(static_cast<unsigned char>(s[end - 1]))) --end;
    return s.substr(start, end - start);
}

inline std::string jsonToLabel(const Json& v) {
    if (v.isNull()) return "";
    if (v.isString()) return trim(v.asString());
    if (v.isBool()) return v.asBool() ? "true" : "false";
    if (v.isInt()) return std::to_string(v.asInt());
    if (v.isDouble()) {
        double d = v.asDouble();
        if (std::isfinite(d) && std::floor(d) == d) return std::to_string(static_cast<int64_t>(d));
        return trim(v.dump());
    }
    return "";
}

inline std::string toLowerVi(const std::string& s) {
    std::string trimmed = trim(s);
    std::string out;
    out.reserve(trimmed.size());
    size_t i = 0;
    while (i < trimmed.size()) {
        uint32_t cp = nextUtf8Cp(trimmed, i);
        appendUtf8Cp(out, lowerViCodepoint(cp));
    }
    return out;
}

inline std::string toUpperCode(const std::string& s) {
    std::string trimmed = trim(s);
    std::string out;
    out.reserve(trimmed.size());
    for (unsigned char c : trimmed) {
        out.push_back(static_cast<char>(std::toupper(c)));
    }
    return out;
}

inline bool isValidIata(const std::string& code) {
    if (code.size() != 3) return false;
    for (unsigned char c : code) {
        if (c < 'A' || c > 'Z') return false;
    }
    return true;
}

inline bool isSafeInteger(const Json& v, int64_t& out) {
    if (v.isInt()) {
        out = v.asInt();
        return true;
    }
    if (v.isDouble()) {
        double d = v.asDouble();
        if (std::isfinite(d) && std::floor(d) == d && std::abs(d) <= 9007199254740991.0) {
            out = static_cast<int64_t>(d);
            return true;
        }
    }
    return false;
}

} // namespace detail

inline ImportPreview previewExcelSheets(const std::vector<SheetData>& sheets, const Warehouse& current) {
    const SheetData* citySheet = nullptr;
    for (const auto& s : sheets) {
        if (detail::toLowerVi(s.name) == "thành phố") {
            citySheet = &s;
            break;
        }
    }
    if (!citySheet) {
        throw std::runtime_error("Thiếu sheet Thành phố.");
    }

    const auto& citySheetRows = citySheet->rows;
    std::vector<Json> header = citySheetRows.empty() ? std::vector<Json>{} : citySheetRows[0];
    int airportColumn = -1;
    int nameColumn = -1;
    int countryColumn = -1;
    for (int col = 0; col < static_cast<int>(header.size()); ++col) {
        std::string key = detail::toLowerVi(detail::jsonToLabel(header[col]));
        if (key == "mã sân bay" && airportColumn < 0) airportColumn = col;
        else if (key == "thành phố" && nameColumn < 0) nameColumn = col;
        else if (key == "quốc gia" && countryColumn < 0) countryColumn = col;
    }
    if (airportColumn < 0 || nameColumn < 0) {
        throw std::runtime_error("Sheet Thành phố cần cột Thành phố và Mã sân bay.");
    }

    std::vector<City> cityList;
    std::unordered_map<std::string, size_t> cityPosByCode;
    for (const auto& c : current.cities) {
        cityPosByCode[c.airportCode] = cityList.size();
        cityList.push_back(c);
    }

    std::set<std::string> importedCodes;
    int newCities = 0;
    for (size_t r = 1; r < citySheetRows.size(); ++r) {
        const auto& row = citySheetRows[r];
        std::string airportCode = airportColumn < static_cast<int>(row.size())
            ? detail::toUpperCode(detail::jsonToLabel(row[airportColumn]))
            : "";
        std::string name = nameColumn < static_cast<int>(row.size())
            ? detail::jsonToLabel(row[nameColumn])
            : "";
        if (!detail::isValidIata(airportCode) || name.empty()) {
            throw std::runtime_error("Tên thành phố hoặc mã sân bay IATA không hợp lệ.");
        }
        if (importedCodes.count(airportCode)) {
            throw std::runtime_error("Mã sân bay bị trùng trong sheet Thành phố: " + airportCode + ".");
        }
        importedCodes.insert(airportCode);

        std::string countryVal = (countryColumn >= 0 && countryColumn < static_cast<int>(row.size()))
            ? detail::jsonToLabel(row[countryColumn])
            : "";

        auto it = cityPosByCode.find(airportCode);
        if (it == cityPosByCode.end()) {
            ++newCities;
            City c;
            c.id = airportCode;
            c.airportCode = airportCode;
            c.name = name;
            c.country = countryVal;
            cityPosByCode[airportCode] = cityList.size();
            cityList.push_back(std::move(c));
        } else {
            City& existing = cityList[it->second];
            if (existing.id.empty()) existing.id = airportCode;
            existing.airportCode = airportCode;
            existing.name = name;
            if (!countryVal.empty()) existing.country = countryVal;
        }
    }

    std::vector<Airline> airlineList;
    std::unordered_map<std::string, size_t> airlinePosByKey;
    std::set<std::string> airlineIds;
    for (const auto& a : current.airlines) {
        airlinePosByKey[detail::toLowerVi(a.name)] = airlineList.size();
        airlineIds.insert(a.id);
        airlineList.push_back(a);
    }

    using RouteKey = std::tuple<std::string, std::string, std::string>;
    std::map<RouteKey, Flight> flightsMap;
    for (const auto& flight : current.flights) {
        RouteKey rk{flight.airlineId, flight.from, flight.to};
        auto it = flightsMap.find(rk);
        if (it == flightsMap.end() ||
            (flight.active && (!it->second.active || flight.price < it->second.price))) {
            flightsMap[rk] = flight;
        }
    }

    std::map<RouteKey, std::optional<Flight>> changes;
    int newAirlines = 0;
    int acceptedCells = 0;

    std::vector<const SheetData*> airlineSheets;
    for (const auto& s : sheets) {
        if (&s != citySheet && detail::toLowerVi(s.name) != "thông tin") {
            airlineSheets.push_back(&s);
        }
    }
    if (airlineSheets.empty()) {
        throw std::runtime_error("Thiếu sheet ma trận giá vé của hãng.");
    }

    std::set<std::string> seenAirlines;
    for (const SheetData* sheetPtr : airlineSheets) {
        const auto& sheet = *sheetPtr;
        std::string airlineName = detail::trim(sheet.name);
        std::string airlineKey = detail::toLowerVi(sheet.name);
        if (airlineKey.empty() || seenAirlines.count(airlineKey)) {
            throw std::runtime_error("Tên hãng trong workbook bị trùng hoặc để trống.");
        }
        seenAirlines.insert(airlineKey);

        size_t airlineIdx = 0;
        auto aIt = airlinePosByKey.find(airlineKey);
        if (aIt == airlinePosByKey.end()) {
            std::string id = airlineName;
            while (airlineIds.count(id)) id += '-';
            Airline a;
            a.id = id;
            a.name = airlineName;
            airlineIds.insert(id);
            airlineIdx = airlineList.size();
            airlinePosByKey[airlineKey] = airlineIdx;
            airlineList.push_back(std::move(a));
            ++newAirlines;
        } else {
            airlineIdx = aIt->second;
        }
        const std::string airlineId = airlineList[airlineIdx].id;

        const auto& rows = sheet.rows;
        std::vector<Json> matrixHeader = rows.empty() ? std::vector<Json>{} : rows[0];
        std::vector<std::string> destinations;
        std::set<std::string> destinationSet;
        for (size_t c = 1; c < matrixHeader.size(); ++c) {
            std::string d = detail::toUpperCode(detail::jsonToLabel(matrixHeader[c]));
            destinations.push_back(d);
            destinationSet.insert(d);
        }

        size_t matrixRowCount = rows.size() > 0 ? rows.size() - 1 : 0;
        bool invalidHeader = destinations.empty() ||
                             destinationSet.size() != destinations.size() ||
                             matrixRowCount != destinations.size();
        if (!invalidHeader) {
            for (const auto& dest : destinations) {
                if (!cityPosByCode.count(dest)) {
                    invalidHeader = true;
                    break;
                }
            }
        }
        if (invalidHeader) {
            throw std::runtime_error(sheet.name + ": ma trận phải vuông, mã sân bay hợp lệ và không trùng.");
        }

        std::set<std::string> origins;
        for (size_t r = 1; r < rows.size(); ++r) {
            const auto& row = rows[r];
            std::string origin = row.empty() ? "" : detail::toUpperCode(detail::jsonToLabel(row[0]));
            if (!destinationSet.count(origin) || origins.count(origin) || row.size() > matrixHeader.size()) {
                throw std::runtime_error(sheet.name + ": hàng không hợp lệ tại mã " +
                                         (origin.empty() ? std::string("trống") : origin) + ".");
            }
            origins.insert(origin);

            for (size_t idx = 0; idx < destinations.size(); ++idx) {
                const std::string& destination = destinations[idx];
                Json cellVal = (idx + 1 < row.size()) ? row[idx + 1] : Json(nullptr);
                if (cellVal.isNull() || (cellVal.isString() && detail::trim(cellVal.asString()).empty())) {
                    continue;
                }
                int64_t val = 0;
                if (!detail::isSafeInteger(cellVal, val) || val < -1 || (origin == destination && val != 0)) {
                    throw std::runtime_error(sheet.name + " - " + origin + " → " + destination +
                                             ": giá phải là số nguyên VNĐ từ 0 hoặc -1. Đường chéo bằng 0.");
                }
                if (origin == destination) continue;

                ++acceptedCells;
                const std::string& fromId = cityList[cityPosByCode[origin]].id;
                const std::string& toId = cityList[cityPosByCode[destination]].id;
                RouteKey rk{airlineId, fromId, toId};
                auto prevIt = flightsMap.find(rk);

                if (val == -1) {
                    if (prevIt != flightsMap.end()) {
                        changes[rk] = std::nullopt;
                    }
                } else {
                    bool unchanged = (prevIt != flightsMap.end() && prevIt->second.active && prevIt->second.price == val);
                    if (!unchanged) {
                        Flight f;
                        f.from = fromId;
                        f.to = toId;
                        f.airlineId = airlineId;
                        f.price = val;
                        f.active = true;
                        changes[rk] = std::move(f);
                    }
                }
            }
        }
    }

    if (newCities == 0 && acceptedCells == 0) {
        throw std::runtime_error("Workbook không có thành phố mới hoặc giá vé để nhập.");
    }

    std::vector<Flight> retained;
    retained.reserve(current.flights.size() + changes.size());
    for (const auto& flight : current.flights) {
        RouteKey rk{flight.airlineId, flight.from, flight.to};
        if (!changes.count(rk)) {
            retained.push_back(flight);
        }
    }
    for (const auto& [rk, optFlight] : changes) {
        if (optFlight.has_value()) {
            retained.push_back(*optFlight);
        }
    }

    ImportPreview preview;
    preview.warehouse.cities = std::move(cityList);
    preview.warehouse.airlines = std::move(airlineList);
    preview.warehouse.flights = std::move(retained);
    preview.newCities = newCities;
    preview.newAirlines = newAirlines;
    preview.updatedFlights = static_cast<int>(changes.size());
    return preview;
}
