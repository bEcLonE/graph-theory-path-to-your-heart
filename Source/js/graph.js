// Mỗi thành phố có một chỉ số từ 0 đến n - 1.
// w[i][j] là giá nhỏ nhất từ i đến j; Infinity nghĩa là không có chuyến bay.
function buildGraph(cities, flights) {
    const n = cities.length;
    const index = new Map(cities.map((city, i) => [city.id, i]));
    const w = [];
    const ticket = [];
    for (let i = 0; i < n; i++) {
        w[i] = new Array(n).fill(Infinity);
        w[i][i] = 0;
        ticket[i] = new Array(n).fill(null);
    }
    // Nếu hai hãng bay cùng một tuyến, chỉ giữ vé có giá nhỏ nhất.
    for (const flight of flights) {
        const i = index.get(flight.from);
        const j = index.get(flight.to);
        if (!flight.active || i === undefined || j === undefined || i === j ||
            !Number.isSafeInteger(flight.price) || flight.price < 0) continue;
        if (flight.price < w[i][j]) {
            w[i][j] = flight.price;
            ticket[i][j] = flight;
        }
    }
    return { w, ticket };
}

if (typeof module !== 'undefined') module.exports = { buildGraph };
