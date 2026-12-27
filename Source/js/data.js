const warehouseKey = 'path-to-your-heart.warehouse.v1';

function loadWarehouse() {
    const saved = localStorage.getItem(warehouseKey);
    if (saved === null) return defaultWarehouse;
    const warehouse = JSON.parse(saved);
    if (!warehouse || !['cities','airlines','flights'].every(key => Array.isArray(warehouse[key]))) {
        throw Error('Kho đã lưu không đúng định dạng.');
    }
    return warehouse;
}

function saveWarehouse(warehouse) {
    localStorage.setItem(warehouseKey, JSON.stringify(warehouse));
}
