let map, layer;
export function drawMap(cities, airlines, graph, start, end, path, showNetwork, money) {
    const status = document.getElementById('map-status');
    if (!window.L) {
        status.textContent = 'Không tải được Leaflet. Kết quả tìm kiếm vẫn khả dụng.';
        return;
    }
    const L = window.L;
    if (!map) {
        map = L.map('map').setView([15, 105], 2);
        map.zoomControl.setPosition('topright');
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).on('tileerror', () => { status.textContent = 'Không tải được một số ô bản đồ nền. Các tuyến vẫn hiển thị.'; }).addTo(map);
        layer = L.layerGroup().addTo(map);
    }
    map.invalidateSize();
    layer.clearLayers();
    const locations = new Map(cities.map(city => [city.id, [city.latitude, city.longitude]]));
    const names = new Map(airlines.map(airline => [airline.id, airline.name]));
    function popup(lines) {
        const box = document.createElement('div');
        for (const line of lines) {
            const row = document.createElement('div');
            row.textContent = line;
            box.append(row);
        }
        return box;
    }
    if (showNetwork) {
        // Gộp các chuyến cùng cặp sân bay trên bản đồ; danh sách kề vẫn giữ từng cạnh.
        const groups = new Map();
        for (const flights of Object.values(graph)) {
            for (const flight of flights) {
                const key = JSON.stringify([flight.from, flight.to].sort());
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(flight);
            }
        }
        for (const flights of groups.values()) {
            const first = flights[0];
            L.polyline([locations.get(first.from), locations.get(first.to)], {color:'#52749b', weight:2, opacity:.65})
                .bindPopup(popup(flights.map(f => f.from+' → '+f.to+' · '+names.get(f.airlineId)+' · '+money(f.price)))).addTo(layer);
        }
    }
    if (path && path.legs) {
        for (const flight of path.flights) {
            L.polyline([locations.get(flight.from), locations.get(flight.to)], {color:'#00835f', weight:5})
                .bindPopup(popup([flight.from+' → '+flight.to, names.get(flight.airlineId)+' · '+money(flight.price)])).addTo(layer);
        }
    }
    for (const city of cities) {
        const color = city.id === start ? '#145ed0' : city.id === end ? '#7344b9' : '#496680';
        L.circleMarker(locations.get(city.id), {radius:city.id === start || city.id === end ? 8 : 5, color, fillColor:color, fillOpacity:.9})
            .bindPopup(popup([city.name+' · '+city.country, city.airportName+' ('+city.airportCode+')'])).addTo(layer);
    }
    const points = path ? path.cities.map(id => locations.get(id)) : [...locations.values()];
    if (points.length) map.fitBounds(points, {padding:[30,30], maxZoom:6});
}
