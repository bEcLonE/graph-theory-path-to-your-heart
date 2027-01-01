#pragma once

#include <cctype>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <iomanip>
#include <map>
#include <sstream>
#include <stdexcept>
#include <string>
#include <variant>
#include <vector>

class Json {
public:
    using Array = std::vector<Json>;
    using Object = std::map<std::string, Json>;
    using Value = std::variant<std::nullptr_t, bool, int64_t, double, std::string, Array, Object>;

private:
    Value val_;

public:
    Json() : val_(nullptr) {}
    Json(std::nullptr_t) : val_(nullptr) {}
    Json(bool b) : val_(b) {}
    Json(int i) : val_(static_cast<int64_t>(i)) {}
    Json(int64_t i) : val_(i) {}
    Json(size_t i) : val_(static_cast<int64_t>(i)) {}
    Json(double d) : val_(d) {}
    Json(const char* s) : val_(std::string(s ? s : "")) {}
    Json(std::string s) : val_(std::move(s)) {}
    Json(Array a) : val_(std::move(a)) {}
    Json(Object o) : val_(std::move(o)) {}

    bool isNull() const { return std::holds_alternative<std::nullptr_t>(val_); }
    bool isBool() const { return std::holds_alternative<bool>(val_); }
    bool isInt() const { return std::holds_alternative<int64_t>(val_); }
    bool isDouble() const { return std::holds_alternative<double>(val_); }
    bool isNumber() const { return isInt() || isDouble(); }
    bool isString() const { return std::holds_alternative<std::string>(val_); }
    bool isArray() const { return std::holds_alternative<Array>(val_); }
    bool isObject() const { return std::holds_alternative<Object>(val_); }

    bool asBool(bool def = false) const {
        return isBool() ? std::get<bool>(val_) : def;
    }

    int64_t asInt(int64_t def = 0) const {
        if (isInt()) return std::get<int64_t>(val_);
        if (isDouble()) {
            double d = std::get<double>(val_);
            if (std::isfinite(d) && std::floor(d) == d) return static_cast<int64_t>(d);
        }
        return def;
    }

    double asDouble(double def = 0.0) const {
        if (isDouble()) return std::get<double>(val_);
        if (isInt()) return static_cast<double>(std::get<int64_t>(val_));
        return def;
    }

    std::string asString(const std::string& def = "") const {
        return isString() ? std::get<std::string>(val_) : def;
    }

    const Array& asArray() const {
        static const Array empty;
        return isArray() ? std::get<Array>(val_) : empty;
    }

    Array& asArrayMut() {
        if (!isArray()) val_ = Array{};
        return std::get<Array>(val_);
    }

    const Object& asObject() const {
        static const Object empty;
        return isObject() ? std::get<Object>(val_) : empty;
    }

    Object& asObjectMut() {
        if (!isObject()) val_ = Object{};
        return std::get<Object>(val_);
    }

    const Json& operator[](const std::string& key) const {
        static const Json nullJson;
        if (!isObject()) return nullJson;
        const auto& obj = std::get<Object>(val_);
        auto it = obj.find(key);
        return it != obj.end() ? it->second : nullJson;
    }

    Json& operator[](const std::string& key) {
        return asObjectMut()[key];
    }

    bool contains(const std::string& key) const {
        if (!isObject()) return false;
        const auto& obj = std::get<Object>(val_);
        return obj.find(key) != obj.end();
    }

    static Json array() { return Json(Array{}); }
    static Json object() { return Json(Object{}); }

    void push_back(Json item) { asArrayMut().push_back(std::move(item)); }

    std::string dump() const {
        std::string out;
        dumpTo(out);
        return out;
    }

private:
    static void appendEscaped(std::string& out, const std::string& s) {
        out.push_back('"');
        for (unsigned char c : s) {
            switch (c) {
                case '"': out += "\\\""; break;
                case '\\': out += "\\\\"; break;
                case '\b': out += "\\b"; break;
                case '\f': out += "\\f"; break;
                case '\n': out += "\\n"; break;
                case '\r': out += "\\r"; break;
                case '\t': out += "\\t"; break;
                default:
                    if (c < 0x20) {
                        char buf[7];
                        std::snprintf(buf, sizeof(buf), "\\u%04x", c);
                        out += buf;
                    } else {
                        out.push_back(static_cast<char>(c));
                    }
            }
        }
        out.push_back('"');
    }

    void dumpTo(std::string& out) const {
        if (isNull()) {
            out += "null";
        } else if (isBool()) {
            out += std::get<bool>(val_) ? "true" : "false";
        } else if (isInt()) {
            out += std::to_string(std::get<int64_t>(val_));
        } else if (isDouble()) {
            double d = std::get<double>(val_);
            if (!std::isfinite(d)) {
                out += "null";
            } else {
                std::ostringstream oss;
                oss << std::setprecision(15) << d;
                out += oss.str();
            }
        } else if (isString()) {
            appendEscaped(out, std::get<std::string>(val_));
        } else if (isArray()) {
            out.push_back('[');
            const auto& arr = std::get<Array>(val_);
            for (size_t i = 0; i < arr.size(); ++i) {
                if (i > 0) out.push_back(',');
                arr[i].dumpTo(out);
            }
            out.push_back(']');
        } else if (isObject()) {
            out.push_back('{');
            const auto& obj = std::get<Object>(val_);
            bool first = true;
            for (const auto& [k, v] : obj) {
                if (!first) out.push_back(',');
                first = false;
                appendEscaped(out, k);
                out.push_back(':');
                v.dumpTo(out);
            }
            out.push_back('}');
        }
    }

public:
    static Json parse(const std::string& input) {
        size_t pos = 0;
        Json result = parseValue(input, pos);
        skipWs(input, pos);
        if (pos != input.size()) {
            throw std::runtime_error("Trailing characters in JSON");
        }
        return result;
    }

private:
    static void skipWs(const std::string& s, size_t& pos) {
        while (pos < s.size() && (s[pos] == ' ' || s[pos] == '\t' || s[pos] == '\n' || s[pos] == '\r')) {
            ++pos;
        }
    }

    static void appendUtf8(std::string& out, uint32_t cp) {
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

    static uint32_t parseHex4(const std::string& s, size_t& pos) {
        if (pos + 4 > s.size()) throw std::runtime_error("Invalid unicode escape");
        uint32_t v = 0;
        for (int i = 0; i < 4; ++i) {
            char c = s[pos++];
            v <<= 4;
            if (c >= '0' && c <= '9') v |= (c - '0');
            else if (c >= 'a' && c <= 'f') v |= (c - 'a' + 10);
            else if (c >= 'A' && c <= 'F') v |= (c - 'A' + 10);
            else throw std::runtime_error("Invalid hex digit");
        }
        return v;
    }

    static std::string parseString(const std::string& s, size_t& pos) {
        if (pos >= s.size() || s[pos] != '"') throw std::runtime_error("Expected '\"'");
        ++pos;
        std::string out;
        while (pos < s.size()) {
            char c = s[pos++];
            if (c == '"') return out;
            if (c == '\\') {
                if (pos >= s.size()) throw std::runtime_error("Unterminated escape");
                char e = s[pos++];
                switch (e) {
                    case '"': out.push_back('"'); break;
                    case '\\': out.push_back('\\'); break;
                    case '/': out.push_back('/'); break;
                    case 'b': out.push_back('\b'); break;
                    case 'f': out.push_back('\f'); break;
                    case 'n': out.push_back('\n'); break;
                    case 'r': out.push_back('\r'); break;
                    case 't': out.push_back('\t'); break;
                    case 'u': {
                        uint32_t cp = parseHex4(s, pos);
                        if (cp >= 0xD800 && cp <= 0xDBFF && pos + 2 <= s.size() && s[pos] == '\\' && s[pos + 1] == 'u') {
                            pos += 2;
                            uint32_t low = parseHex4(s, pos);
                            cp = 0x10000 + (((cp - 0xD800) << 10) | (low - 0xDC00));
                        }
                        appendUtf8(out, cp);
                        break;
                    }
                    default: throw std::runtime_error("Invalid escape");
                }
            } else {
                out.push_back(c);
            }
        }
        throw std::runtime_error("Unterminated string");
    }

    static Json parseNumber(const std::string& s, size_t& pos) {
        size_t start = pos;
        if (s[pos] == '-') ++pos;
        if (pos >= s.size() || !std::isdigit(static_cast<unsigned char>(s[pos]))) {
            throw std::runtime_error("Invalid number");
        }
        while (pos < s.size() && std::isdigit(static_cast<unsigned char>(s[pos]))) ++pos;
        bool isFloat = false;
        if (pos < s.size() && s[pos] == '.') {
            isFloat = true;
            ++pos;
            if (pos >= s.size() || !std::isdigit(static_cast<unsigned char>(s[pos]))) {
                throw std::runtime_error("Invalid fraction");
            }
            while (pos < s.size() && std::isdigit(static_cast<unsigned char>(s[pos]))) ++pos;
        }
        if (pos < s.size() && (s[pos] == 'e' || s[pos] == 'E')) {
            isFloat = true;
            ++pos;
            if (pos < s.size() && (s[pos] == '+' || s[pos] == '-')) ++pos;
            if (pos >= s.size() || !std::isdigit(static_cast<unsigned char>(s[pos]))) {
                throw std::runtime_error("Invalid exponent");
            }
            while (pos < s.size() && std::isdigit(static_cast<unsigned char>(s[pos]))) ++pos;
        }
        std::string numStr = s.substr(start, pos - start);
        if (!isFloat) {
            try {
                size_t idx = 0;
                long long v = std::stoll(numStr, &idx, 10);
                if (idx == numStr.size()) return Json(static_cast<int64_t>(v));
            } catch (...) {
            }
        }
        return Json(std::stod(numStr));
    }

    static Json parseValue(const std::string& s, size_t& pos) {
        skipWs(s, pos);
        if (pos >= s.size()) throw std::runtime_error("Unexpected end of JSON");
        char c = s[pos];
        if (c == '"') return Json(parseString(s, pos));
        if (c == '{') {
            ++pos;
            Object obj;
            skipWs(s, pos);
            if (pos < s.size() && s[pos] == '}') { ++pos; return Json(std::move(obj)); }
            while (true) {
                skipWs(s, pos);
                std::string key = parseString(s, pos);
                skipWs(s, pos);
                if (pos >= s.size() || s[pos] != ':') throw std::runtime_error("Expected ':'");
                ++pos;
                obj[std::move(key)] = parseValue(s, pos);
                skipWs(s, pos);
                if (pos < s.size() && s[pos] == '}') { ++pos; return Json(std::move(obj)); }
                if (pos >= s.size() || s[pos] != ',') throw std::runtime_error("Expected ',' or '}'");
                ++pos;
            }
        }
        if (c == '[') {
            ++pos;
            Array arr;
            skipWs(s, pos);
            if (pos < s.size() && s[pos] == ']') { ++pos; return Json(std::move(arr)); }
            while (true) {
                arr.push_back(parseValue(s, pos));
                skipWs(s, pos);
                if (pos < s.size() && s[pos] == ']') { ++pos; return Json(std::move(arr)); }
                if (pos >= s.size() || s[pos] != ',') throw std::runtime_error("Expected ',' or ']'");
                ++pos;
            }
        }
        if (s.compare(pos, 4, "true") == 0) { pos += 4; return Json(true); }
        if (s.compare(pos, 5, "false") == 0) { pos += 5; return Json(false); }
        if (s.compare(pos, 4, "null") == 0) { pos += 4; return Json(nullptr); }
        if (c == '-' || std::isdigit(static_cast<unsigned char>(c))) return parseNumber(s, pos);
        throw std::runtime_error("Unexpected character in JSON");
    }
};
