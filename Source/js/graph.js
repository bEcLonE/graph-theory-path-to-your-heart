export function buildGraph(cities, flights, selectedAirlines) {
    const graph = Object.create(null);
    const selected = new Set(selectedAirlines);
    for (const city of cities) graph[city.id] = [];
    // Mỗi chuyến hoạt động giữ nguyên là một cạnh có hướng.
    for (const flight of flights) {
        if (flight.active && selected.has(flight.airlineId)) graph[flight.from].push(flight);
    }
    return graph;
}

export function getDirectFlight(graph, start, end) {
    let best = null;
    for (const flight of graph[start] || []) {
        if (flight.to === end && (!best || flight.price < best.price)) best = flight;
    }
    return best;
}
