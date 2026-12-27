#pragma once

#include <algorithm>
#include <cstdint>
#include <limits>
#include <vector>

inline constexpr int64_t INF_COST = std::numeric_limits<int64_t>::max() / 4;

struct DijkstraResult {
    std::vector<int> path;
    int64_t total = INF_COST;
    bool reachable() const { return total < INF_COST && !path.empty(); }
};

struct DijkstraStep {
    int selected;
    std::vector<int64_t> distances;
    std::vector<int> predecessors;
    std::vector<bool> visited;
};

// Dijkstra cơ bản: quét đỉnh chưa chốt rồi duyệt một hàng của ma trận.
inline DijkstraResult dijkstra(const std::vector<std::vector<int64_t>>& w, int start, int end,
                               std::vector<DijkstraStep>* steps = nullptr) {
    const int n = static_cast<int>(w.size());
    if (start < 0 || start >= n || end < 0 || end >= n) {
        return {};
    }

    std::vector<int64_t> dist(n, INF_COST);
    std::vector<int> prev(n, -1);
    std::vector<bool> visited(n, false);
    dist[start] = 0;
    if (steps) steps->push_back({-1, dist, prev, visited});

    for (int step = 0; step < n; ++step) {
        int u = -1;
        for (int i = 0; i < n; ++i) {
            if (!visited[i] && dist[i] < (u == -1 ? INF_COST : dist[u])) {
                u = i;
            }
        }
        if (u == -1) break;
        visited[u] = true;
        if (u == end) {
            if (steps) steps->push_back({u, dist, prev, visited});
            break;
        }

        for (int v = 0; v < n; ++v) {
            if (w[u][v] >= INF_COST) continue;
            int64_t candidate = dist[u] + w[u][v];
            if (!visited[v] && candidate < dist[v]) {
                dist[v] = candidate;
                prev[v] = u;
            }
        }
        // Ghi trạng thái sau khi đã xét các chặng đi từ đỉnh vừa chốt.
        if (steps) steps->push_back({u, dist, prev, visited});
    }

    // Lần theo mảng đỉnh trước để dựng lại đường đi.
    std::vector<int> path;
    if (dist[end] < INF_COST) {
        for (int v = end; v != -1; v = prev[v]) {
            path.push_back(v);
        }
        std::reverse(path.begin(), path.end());
    }
    return {std::move(path), dist[end]};
}
