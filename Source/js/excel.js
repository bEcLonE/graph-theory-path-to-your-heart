function previewExcel(bytes, current, xlsx) {
    // Chỉ dựng bản xem trước. Kho đang dùng không bị sửa trong quá trình đọc.
    const workbook = xlsx.read(bytes, { type:'array' });
    const label = value => String(value ?? '').normalize('NFC').trim();
    const nameKey = value => label(value).toLocaleLowerCase('vi');
    const code = value => label(value).toUpperCase();
    const citySheet = workbook.SheetNames.find(name => nameKey(name) === 'thành phố');
    if (!citySheet) throw Error('Thiếu sheet Thành phố.');

    function rowsFor(sheet) {
        return xlsx.utils.sheet_to_json(workbook.Sheets[sheet], { header:1, defval:null, blankrows:false, raw:true });
    }
    const [header = [], ...cityRows] = rowsFor(citySheet);
    const columns = header.map(nameKey);
    const airportColumn = columns.indexOf('mã sân bay');
    const nameColumn = columns.indexOf('thành phố');
    const countryColumn = columns.indexOf('quốc gia');
    if (airportColumn < 0 || nameColumn < 0) throw Error('Sheet Thành phố cần cột Thành phố và Mã sân bay.');
    const cities = new Map(current.cities.map(city => [city.airportCode, city]));
    const importedCodes = new Set();
    let newCities = 0;
    for (const row of cityRows) {
        const airportCode = code(row[airportColumn]);
        const name = label(row[nameColumn]);
        if (!/^[A-Z]{3}$/.test(airportCode) || !name) throw Error('Tên thành phố hoặc mã sân bay IATA không hợp lệ.');
        if (importedCodes.has(airportCode)) throw Error('Mã sân bay bị trùng trong sheet Thành phố: '+airportCode+'.');
        importedCodes.add(airportCode);
        const existing = cities.get(airportCode);
        if (!existing) newCities++;
        cities.set(airportCode, { ...existing, id:existing?.id ?? airportCode, airportCode, name,
            country:label(row[countryColumn]) || existing?.country || '' });
    }

    const airlines = new Map(current.airlines.map(airline => [nameKey(airline.name), airline]));
    const airlineIds = new Set(current.airlines.map(airline => airline.id));
    // Một hãng và một chiều có một mức giá đang dùng.
    const key = (airline, from, to) => JSON.stringify([airline, from, to]);
    const flights = new Map();
    for (const flight of current.flights) {
        const routeKey = key(flight.airlineId, flight.from, flight.to);
        const existing = flights.get(routeKey);
        if (!existing || (flight.active && (!existing.active || flight.price < existing.price))) flights.set(routeKey, flight);
    }
    const changes = new Map();
    let newAirlines = 0, acceptedCells = 0;
    const sheetNames = workbook.SheetNames.filter(name => name !== citySheet && nameKey(name) !== 'thông tin');
    if (!sheetNames.length) throw Error('Thiếu sheet ma trận giá vé của hãng.');
    const seenAirlines = new Set();
    for (const sheet of sheetNames) {
        const airlineName = label(sheet);
        const airlineKey = nameKey(sheet);
        if (!airlineKey || seenAirlines.has(airlineKey)) throw Error('Tên hãng trong workbook bị trùng hoặc để trống.');
        seenAirlines.add(airlineKey);
        let airline = airlines.get(airlineKey);
        if (!airline) {
            let id = airlineName;
            while (airlineIds.has(id)) id += '-';
            airline = { id, name:airlineName };
            airlineIds.add(id);
            airlines.set(airlineKey, airline);
            newAirlines++;
        }

        const [matrixHeader = [], ...matrixRows] = rowsFor(sheet);
        const destinations = matrixHeader.slice(1).map(code);
        const destinationSet = new Set(destinations);
        const origins = new Set();
        if (!destinations.length || destinationSet.size !== destinations.length ||
            destinations.some(id => !cities.has(id)) || matrixRows.length !== destinations.length) {
            throw Error(sheet+': ma trận phải vuông, mã sân bay hợp lệ và không trùng.');
        }
        for (const row of matrixRows) {
            const origin = code(row[0]);
            if (!destinationSet.has(origin) || origins.has(origin) || row.length > matrixHeader.length) {
                throw Error(sheet+': hàng không hợp lệ tại mã '+(origin || 'trống')+'.');
            }
            origins.add(origin);
            for (const [index, destination] of destinations.entries()) {
                const value = row[index+1];
                if (value == null || (typeof value === 'string' && !value.trim())) continue;
                if (!Number.isSafeInteger(value) || value < -1 || (origin === destination && value !== 0)) {
                    throw Error(sheet+' - '+origin+' → '+destination+': giá phải là số nguyên VNĐ từ 0 hoặc -1. Đường chéo bằng 0.');
                }
                if (origin === destination) continue;
                // -1 là không có cạnh. Lưu bằng cách gỡ chặng của hãng để Infinity không thành null trong JSON.
                const price = value === -1 ? Infinity : value;
                acceptedCells++;
                const from = cities.get(origin).id, to = cities.get(destination).id;
                const routeKey = key(airline.id, from, to);
                const previous = flights.get(routeKey);
                if (price === Infinity) {
                    if (previous) changes.set(routeKey, null);
                } else if (!previous?.active || previous.price !== price) {
                    changes.set(routeKey, { from, to, airlineId:airline.id, price, active:true });
                }
            }
        }
    }
    if (!newCities && !acceptedCells) throw Error('Workbook không có thành phố mới hoặc giá vé để nhập.');
    const retained = current.flights.filter(flight => !changes.has(key(flight.airlineId, flight.from, flight.to)));
    for (const flight of changes.values()) if (flight) retained.push(flight);
    return { warehouse:{ cities:[...cities.values()], airlines:[...airlines.values()], flights:retained },
        newCities, newAirlines, updatedFlights:changes.size };
}

if (typeof module !== 'undefined') module.exports = { previewExcel };
