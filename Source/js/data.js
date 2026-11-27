export const fields = {
    cities: ['id','name','country','continent','airportCode','airportName','latitude','longitude'],
    airlines: ['id','name','code','color'],
    flights: ['id','from','to','airlineId','flightNumber','price','departureDate','collectedAt','source','active']
};
export const storageKey = 'flightpath-data-v1';

export function parsePrice(value) {
    if ((typeof value !== 'number' && typeof value !== 'string') ||
        (typeof value === 'string' && !/^\d+$/.test(value.trim())) ||
        !Number.isSafeInteger(Number(value)) || Number(value) < 0) throw Error('Giá vé phải là số nguyên VND không âm.');
    return Number(value);
}

export function normalize(type, row) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('Bản ghi phải là object.');
    const result = {};
    for (const field of fields[type]) {
        const value = row[field];
        if (field === 'price') result[field] = parsePrice(value);
        else if (field === 'latitude' || field === 'longitude') {
            const limit = field === 'latitude' ? 90 : 180;
            if (!['number','string'].includes(typeof value) || !String(value).trim() ||
                !Number.isFinite(Number(value)) || Math.abs(Number(value)) > limit) throw Error('Tọa độ ngoài phạm vi hoặc sai định dạng.');
            result[field] = Number(value);
        } else if (field === 'active') {
            const status = String(value).trim().toLowerCase();
            if (!['true','false'].includes(status)) throw Error('Trạng thái cần là true hoặc false.');
            result[field] = status === 'true';
        } else {
            if (value != null && typeof value !== 'string') throw Error(field + ' phải là văn bản.');
            result[field] = (value || '').trim();
        }
    }
    const required = type === 'flights' ? ['id','from','to','airlineId'] : fields[type].filter(field => typeof result[field] === 'string');
    for (const field of required) if (!result[field]) throw Error('Thiếu trường ' + field + '.');
    if (type === 'airlines' && !/^#[0-9a-f]{6}$/i.test(result.color)) throw Error('Màu cần có dạng #RRGGBB.');
    if (type === 'flights' && result.from === result.to) throw Error('Điểm đi và điểm đến phải khác nhau.');
    return result;
}

export function inspectRows(type, rows, data, replace) {
    const records = [];
    const errors = [];
    const ids = new Set(replace ? [] : data[type].map(row => row.id));
    const cities = new Set(data.cities.map(row => row.id));
    const airlines = new Set(data.airlines.map(row => row.id));
    rows.forEach((row, index) => {
        try {
            const item = normalize(type, row);
            if (ids.has(item.id)) throw Error('ID trùng ' + item.id);
            if (type === 'flights' && (!cities.has(item.from) || !cities.has(item.to) || !airlines.has(item.airlineId))) {
                throw Error('Thành phố hoặc hãng tham chiếu không tồn tại.');
            }
            ids.add(item.id);
            records.push(item);
        } catch (error) { errors.push('Bản ghi ' + (index + 1) + ' · ' + error.message); }
    });
    return { records, errors };
}

export function validateData(data) {
    const normalized = {};
    for (const type of Object.keys(fields)) {
        if (!Array.isArray(data?.[type])) throw Error('Thiếu danh sách ' + type);
        const context = { cities: [], airlines: [], ...normalized };
        const result = inspectRows(type, data[type], context, true);
        if (result.errors.length) throw Error(result.errors[0]);
        normalized[type] = result.records;
    }
    // Giữ số nguyên chính xác khi cộng dồn giá vé.
    const maxLegs = Math.max(1, normalized.cities.length);
    if (normalized.flights.some(row => row.price > Math.floor(Number.MAX_SAFE_INTEGER / maxLegs))) {
        throw Error('Giá vé quá lớn đối với quy mô mạng lưới.');
    }
    return normalized;
}

export function parseImport(text, type, csv) {
    text = text.replace(/^\uFEFF/, '');
    if (!csv) {
        const rows = JSON.parse(text);
        if (!Array.isArray(rows)) throw Error('Tệp JSON phải chứa một mảng bản ghi.');
        return rows;
    }
    const rows = [];
    let row = [], value = '', quoted = false, closed = false;
    // Hỗ trợ dấu phẩy, dấu nháy kép thoát và xuống dòng trong ô CSV.
    for (let i = 0; i <= text.length; i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === undefined) throw Error('CSV thiếu dấu ngoặc kép kết thúc.');
            if (ch === '"' && text[i + 1] === '"') { value += '"'; i++; }
            else if (ch === '"') { quoted = false; closed = true; }
            else value += ch;
        } else if (ch === ',' || ch === '\n' || ch === '\r' || ch === undefined) {
            row.push(value);
            value = '';
            closed = false;
            if (ch !== ',') {
                if (row.length > 1 || row[0].trim()) rows.push(row);
                row = [];
                if (ch === '\r' && text[i + 1] === '\n') i++;
            }
        } else if (ch === '"' && !value && !closed) quoted = true;
        else if (closed || ch === '"') throw Error('Dấu ngoặc kép CSV sai vị trí.');
        else value += ch;
    }
    const header = rows.shift();
    const expected = fields[type];
    if (!header || header.length !== expected.length || new Set(header).size !== expected.length ||
        expected.some(field => !header.includes(field))) throw Error('Tiêu đề CSV không khớp với tệp mẫu.');
    return rows.map(cells => cells.length === header.length ?
        Object.fromEntries(header.map((field, index) => [field, cells[index]])) : null);
}

export async function loadDefaults() {
    const data = {};
    for (const type of Object.keys(fields)) {
        const response = await fetch('./data/' + type + '.json');
        if (!response.ok) throw Error('Không đọc được ' + type + '.json.');
        data[type] = await response.json();
    }
    return validateData(data);
}

export function loadSaved(storage = localStorage) {
    const saved = storage.getItem(storageKey);
    if (!saved) return null;
    const data = JSON.parse(saved);
    return validateData(data);
}

export function saveData(data, storage = localStorage) {
    storage.setItem(storageKey, JSON.stringify(validateData(data)));
}
