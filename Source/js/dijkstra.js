// Dijkstra cơ bản: quét đỉnh chưa chốt rồi duyệt một hàng của ma trận.
function dijkstra(w, start, end) {
    const n = w.length;
    const dist = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(-1);
    const visited = new Array(n).fill(false);
    dist[start] = 0;

    for (let step = 0; step < n; step++) {
        let u = -1;
        for (let i = 0; i < n; i++) {
            if (!visited[i] && dist[i] < (u === -1 ? Infinity : dist[u])) u = i;
        }
        if (u === -1 || u === end) break;
        visited[u] = true;

        for (let v = 0; v < n; v++) {
            const candidate = dist[u] + w[u][v];
            if (!visited[v] && candidate < dist[v]) {
                dist[v] = candidate;
                prev[v] = u;
            }
        }
    }

    // Lần theo mảng đỉnh trước để dựng lại đường đi.
    const path = [];
    if (dist[end] !== Infinity) {
        for (let v = end; v !== -1; v = prev[v]) path.push(v);
        path.reverse();
    }
    return { path, total: dist[end] };
}

if (typeof module !== 'undefined') module.exports = { dijkstra };
