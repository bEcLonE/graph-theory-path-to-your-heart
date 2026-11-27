export function dijkstra(graph, start, end, record = false) {
    if (!Object.hasOwn(graph, start) || !Object.hasOwn(graph, end)) throw Error('Thành phố không tồn tại.');
    const vertices = Object.keys(graph);
    const dist = Object.create(null);
    const visited = Object.create(null);
    const prev = Object.create(null);
    const prevFlight = Object.create(null);
    const steps = [];
    let recordingTime = 0;
    for (const v of vertices) {
        dist[v] = Infinity;
        visited[v] = false;
        prev[v] = prevFlight[v] = null;
    }
    dist[start] = 0;

    // Chụp bản sao để tiến/lùi không cần chạy lại thuật toán.
    function save(currentVertex, updates, explanation) {
        const began = performance.now();
        steps.push({ stepNumber: steps.length, currentVertex, dist: { ...dist },
            visited: { ...visited }, prev: { ...prev }, updates, explanation });
        recordingTime += performance.now() - began;
    }
    if (record) save(null, [], 'Khởi tạo chi phí tại ' + start + ' bằng 0. Các đỉnh còn lại có chi phí ∞.');
    for (let i = 0; i < vertices.length; i++) {
        let u = null;
        let minDist = Infinity;
        // Chốt đỉnh chưa xét có chi phí tạm thời nhỏ nhất.
        for (const v of vertices) {
            if (!visited[v] && dist[v] < minDist) {
                minDist = dist[v];
                u = v;
            }
        }
        if (u === null) break;
        visited[u] = true;
        const updates = record ? [] : null;
        if (u !== end) {
            for (const flight of graph[u]) {
                const v = flight.to;
                const oldCost = dist[v];
                const newCost = minDist + flight.price;
                const updated = !visited[v] && newCost < oldCost;
                if (updated) {
                    dist[v] = newCost;
                    prev[v] = u;
                    prevFlight[v] = flight;
                }
                if (record) {
                    const logStart = performance.now();
                    updates.push({ u, v, flightId: flight.id, airlineId: flight.airlineId,
                        price: flight.price, oldCost, newCost, updated,
                        reason: updated ? 'Chi phí mới thấp hơn' : visited[v] ? 'Đỉnh đã chốt' : 'Chi phí mới không thấp hơn' });
                    recordingTime += performance.now() - logStart;
                }
            }
        }
        if (record) {
            save(u, updates, 'Chốt ' + u + ' với chi phí nhỏ nhất trong các đỉnh chưa chốt.' + (u === end ? ' Đã chốt đích.' : ''));
        }
        if (u === end) break;
    }
    if (record) save(null, [], visited[end] ? 'Hoàn tất. Truy vết hành trình qua các đỉnh trước.' : 'Không còn đỉnh tiếp cận được. Không tồn tại hành trình.');
    return { dist, prev, prevFlight, steps, recordingTime };
}

export function reconstructPath(prev, prevFlight, start, end) {
    const cities = [end];
    const flights = [];
    let totalCost = 0;
    let current = end;
    // prevFlight phân biệt chính xác các cạnh song song.
    while (current !== start) {
        const flight = prevFlight[current];
        if (!flight) return null;
        flights.push(flight);
        totalCost += flight.price;
        current = prev[current];
        cities.push(current);
    }
    return { cities: cities.reverse(), flights: flights.reverse(), totalCost,
        legs: flights.length, stops: Math.max(0, flights.length - 1) };
}
