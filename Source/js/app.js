const $ = id => document.getElementById(id);
const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' ₫';
const number = value => value === Infinity ? '∞' : new Intl.NumberFormat('vi-VN').format(value);
let data, cities = [], graph, result, startIndex, endIndex;
let frame = 0, progress = 0, previousTime = 0, playing = false, lastLeg = -1;

function setStatus(state, message) {
    $('result').dataset.state = state;
    $('status').textContent = message;
    $('result-body').hidden = state !== 'success';
}

function reset() {
    closeRoute();
    result = null;
    $('start').removeAttribute('aria-invalid');
    $('end').removeAttribute('aria-invalid');
    const message = !cities.length ? 'Kho dữ liệu đang trống. Mở Kho dữ liệu để nhập tệp Excel.' :
        cities.length < 2 ? 'Cần ít nhất hai thành phố. Bạn có thể bổ sung từ Kho dữ liệu.' :
        'Bấm tìm chuyến bay để xem kết quả.';
    setStatus('idle', message);
}

function setTicketTorn(torn) {
    $('result-body').classList.toggle('is-torn', torn);
    $('tear-ticket').setAttribute('aria-label', torn ? 'Gắn lại cuống vé' : 'Xé cuống vé');
}

function search(showSimulation = true) {
    if ($('find').disabled) return;
    closeRoute();
    startIndex = Number($('start').value);
    endIndex = Number($('end').value);
    if (startIndex === endIndex) {
        result = null;
        $('end').setAttribute('aria-invalid','true');
        setStatus('error','Hãy chọn hai thành phố khác nhau.');
        return;
    }
    result = dijkstra(graph.w, startIndex, endIndex);
    if (result.path.length === 0) {
        setStatus('empty','Không có đường bay nối hai thành phố trong ma trận đang dùng.');
        return;
    }
    for (const [side, city] of [['from', cities[startIndex]], ['to', cities[endIndex]]]) {
        $('pass-'+side+'-code').textContent = city.airportCode;
        $('pass-'+side+'-name').textContent = city.name;
    }
    setTicketTorn(false);
    const legs = result.path.length - 1;
    const stops = legs - 1;
    const via = stops === 1 ? cities[result.path[1]] : null;
    $('pass-stops').textContent = via ? 'Qua '+via.airportCode : stops ? stops+' điểm dừng' : 'Bay thẳng';
    $('pass-via-name').hidden = !via;
    $('pass-via-name').textContent = via?.name || '';
    $('cost').textContent = money(result.total);
    $('legs').textContent = legs + ' chặng';
    const direct = graph.w[startIndex][endIndex];
    $('saving').hidden = !(direct !== Infinity && direct > result.total);
    $('saving').replaceChildren();
    if (!$('saving').hidden) {
        const amount = document.createElement('strong');
        amount.textContent = money(direct-result.total);
        $('saving').append('Tiết kiệm ', amount, ' so với bay thẳng.');
    }
    setStatus('success', legs === 1 ? 'Đường bay thẳng có chi phí thấp nhất.' : 'Đường bay có ' + (legs-1) + ' điểm trung chuyển.');
    if (showSimulation) openRoute();
}

function renderFlight() {
    drawMap($('map'), cities, result.path, progress);
    const percent = Math.round(progress*100);
    $('flight-progress').value = percent;
    $('percent').textContent = percent + '%';
    const count = result.path.length - 1;
    const leg = Math.min(count-1, Math.floor(progress*count));
    if (leg !== lastLeg || progress === 1) {
        lastLeg = leg;
        const from = result.path[leg], to = result.path[leg+1];
        const ticket = graph.ticket[from][to];
        const airline = data.airlines.find(item => item.id === ticket?.airlineId);
        $('flight-status').textContent = progress === 1
            ? '♥ Đã đến ' + cities[result.path.at(-1)].name + '!'
            : 'Chặng ' + (leg+1) + '/' + count + ' - ' + cities[result.path[leg]].airportCode + ' → ' + cities[to].airportCode + ' - ' + money(graph.w[from][to]) + (airline ? ' - ' + airline.name : '');
        Array.from($('leg-list').children).forEach((el, i) => {
            el.classList.toggle('current', i === leg && progress < 1);
            el.classList.toggle('done', i < leg || progress === 1);
        });
    }
}

function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    $('play-flight').textContent = progress === 1 ? '✓ Hoàn tất' : '▶ Tiếp tục';
    $('play-flight').disabled = progress === 1;
}

function animate(time) {
    if (!playing) return;
    if (previousTime) progress = Math.min(1, progress + Math.min(time - previousTime, 100) / (2800 * (result.path.length - 1)));
    previousTime = time;
    renderFlight();
    if(progress < 1) frame = requestAnimationFrame(animate);
    else pause();
}
function play() {
    if(playing || progress === 1) return;
    playing = true;
    previousTime = 0;
    $('play-flight').disabled = false;
    $('play-flight').textContent = 'Ⅱ Tạm dừng';
    frame = requestAnimationFrame(animate);
}

function closeRoute() {
    if ($('route-view').hidden) return;
    pause();
    $('route-view').hidden = true;
    document.querySelector('.hero-copy').hidden = false;
    document.querySelector('.hero-art').hidden = false;
}

function openRoute() {
    if (!result || !result.path.length) return;
    pause(); progress = 0; lastLeg = -1;
    $('route-title').textContent = cities[startIndex].name + ' → ' + cities[endIndex].name;
    $('route-summary').textContent = result.path.map(i => cities[i].airportCode).join('  →  ') + ' - ' + money(result.total);
    $('detail-total').textContent = money(result.total);
    $('leg-list').replaceChildren();
    for (let k=0; k<result.path.length-1; k++) {
        const i=result.path[k], j=result.path[k+1];
        const flight=graph.ticket[i][j];
        const airline=data.airlines.find(a=>a.id===flight?.airlineId);
        const row=document.createElement('div');
        row.className='leg';
        row.innerHTML='<div class="leg-index"></div><div><strong></strong><small></small></div><div class="arrow">✈</div><div><strong></strong><small></small></div><div class="leg-price"><strong></strong><small></small></div>';
        const [index,from,arrow,to,price] = row.children;
        index.textContent=k+1;
        from.children[0].textContent=cities[i].airportCode;
        from.children[1].textContent=cities[i].name;
        to.children[0].textContent=cities[j].airportCode;
        to.children[1].textContent=cities[j].name;
        price.children[0].textContent=money(graph.w[i][j]);
        price.children[1].textContent=airline?.name || 'Ma trận nhập';
        $('leg-list').append(row);
    }
    $('play-flight').disabled=false;
    document.querySelector('.hero-copy').hidden = true;
    document.querySelector('.hero-art').hidden = true;
    const view = $('route-view');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.hidden = false;
    if (!reducedMotion) {
        for (const animation of view.getAnimations()) animation.cancel();
        view.animate([
            { opacity: 0, filter: 'blur(8px)' },
            { opacity: 1, filter: 'blur(0)' }
        ], { duration: 450, easing: 'ease-out' });
    }
    $('route-title').focus({preventScroll:true});
    view.scrollIntoView({block:'nearest',behavior:reducedMotion ? 'instant' : 'smooth'});
    renderFlight();
    if (!reducedMotion) play();
    else pause();
}

function renderMatrix(matrix) {
    const n=cities.length;
    const table=$('matrix');
    table.replaceChildren();
    if (!n) return;
    const head=table.createTHead().insertRow();
    for(const name of ['Từ ↓ / Đến →',...cities.map(cityLabel)]) {
        const th=document.createElement('th');th.scope='col';th.textContent=name;head.append(th);
    }
    const airlineNames = new Map(data.airlines.map(airline => [airline.id,airline.name]));
    const tbody=table.createTBody();
    for(let i=0;i<n;i++) {
        const row=tbody.insertRow();
        const label=document.createElement('th');label.scope='row';label.textContent=cityLabel(cities[i]);row.append(label);
        for(let j=0;j<n;j++){
            const cell=row.insertCell();
            const w=matrix[i][j];
            cell.textContent=number(w);
            if(w===Infinity)cell.className='unreachable';
            else if(i===j)cell.className='diagonal';
            else cell.title=money(w)+' - '+(airlineNames.get(graph.ticket[i][j]?.airlineId) || '');
            if(matrix===graph.w && result?.path.some((v,k)=>v===i&&result.path[k+1]===j))cell.classList.add('chosen');
        }
    }
}

function cityLabel(city) {
    return city.name+' ('+city.airportCode+')';
}

function updateWarehouseView() {
    const n = cities.length;
    $('warehouse-city-count').textContent = n;
    $('warehouse-airline-count').textContent = data.airlines.length;
    $('warehouse-matrix-size').textContent = n+' × '+n;
    const airportsByAirline = new Map(data.airlines.map(airline => [airline.id,new Set()]));
    for (const flight of data.flights) {
        if (!flight.active) continue;
        const airports = airportsByAirline.get(flight.airlineId);
        if (airports) airports.add(flight.from).add(flight.to);
    }
    const list = $('warehouse-airlines');
    list.replaceChildren();
    for (const airline of data.airlines) {
        const item = document.createElement('li');
        const badge = document.createElement('span');
        badge.className = 'airline-badge';
        badge.textContent = airline.code || airline.name.replace(/[^\p{L}\p{N}]/gu,'').slice(0,2).toUpperCase() || '✈';
        badge.setAttribute('aria-hidden','true');
        const info = document.createElement('div');
        const name = document.createElement('strong');
        const count = document.createElement('small');
        name.textContent = airline.name;
        count.textContent = airportsByAirline.get(airline.id).size+' thành phố có chuyến bay';
        info.append(name,count);
        item.append(badge,info);
        if (airportsByAirline.get(airline.id).size) {
            const active = document.createElement('span');
            active.className = 'airline-active';
            active.textContent = '✓';
            active.setAttribute('aria-hidden','true');
            item.append(active);
        }
        list.append(item);
    }
    if (!data.airlines.length) {
        const empty = document.createElement('li');
        empty.textContent = 'Chưa có hãng hàng không.';
        list.append(empty);
    }
    $('clear-warehouse').disabled = !n && !data.airlines.length;
    if (!$('matrix-section').hidden) renderMatrix(graph.w);
}

function useWarehouse(next) {
    const selected = ['start','end'].map(id => cities[$(id).value]?.airportCode);
    data = next;
    cities = data.cities;
    graph = buildGraph(cities, data.flights);
    for (const [index,id] of ['start','end'].entries()) {
        const select = $(id);
        select.replaceChildren();
        if (!cities.length) select.add(new Option('Chưa có thành phố', ''));
        cities.forEach((city,i) => select.add(new Option(cityLabel(city),i)));
        const preferred = selected[index] || (index === 0 ? 'SGN' : 'CDG');
        const selectedIndex = cities.findIndex(city => city.airportCode === preferred);
        select.selectedIndex = selectedIndex < 0 ? Math.min(index,cities.length ? cities.length-1 : 0) : selectedIndex;
        select.disabled = cities.length < 2;
    }
    $('find').disabled = $('swap').disabled = cities.length < 2;
    reset();
    updateWarehouseView();
}

let pendingImport, importVersion = 0;
function clearPreview(message = '') {
    importVersion++;
    pendingImport = null;
    $('excel-file').value = '';
    $('import-actions').hidden = true;
    $('warehouse-status').textContent = message;
}

async function readExcel(file) {
    if (!file) return;
    clearPreview('Đang đọc '+file.name+'…');
    const version = importVersion;
    try {
        if (!/\.xlsx$/i.test(file.name)) throw Error('Chỉ nhận tệp .xlsx.');
        if (!globalThis.XLSX) throw Error('Không tải được thư viện đọc Excel.');
        const bytes = await file.arrayBuffer();
        if (version !== importVersion) return;
        pendingImport = previewExcel(bytes,data,globalThis.XLSX);
        const {newCities,newAirlines,updatedFlights} = pendingImport;
        $('warehouse-status').textContent = file.name+' - '+newCities+' thành phố mới - '+newAirlines+
            ' hãng mới - '+updatedFlights+' chặng cập nhật (gồm thêm, đổi giá hoặc gỡ).';
        $('import-actions').hidden = false;
    } catch (error) {
        if (version === importVersion) clearPreview('Không đọc được Excel. '+error.message);
    }
}

function commitWarehouse(next, message) {
    try {
        saveWarehouse(next);
    } catch {
        $('warehouse-status').textContent = 'Không lưu được kho dữ liệu. Bộ nhớ trình duyệt có thể bị chặn hoặc đã đầy.';
        return;
    }
    useWarehouse(next);
    clearPreview(message);
}

function init() {
    try {
        let warehouse = defaultWarehouse;
        let storageMessage = '';
        try { warehouse = loadWarehouse(); }
        catch { storageMessage = 'Không đọc được kho đã lưu. Đang hiển thị dữ liệu mẫu.'; }
        useWarehouse(warehouse);
        $('open-matrix').disabled = false;
        $('start').onchange = $('end').onchange = reset;
        $('swap').onclick=()=> {
            const temp=$('start').value;$('start').value=$('end').value;$('end').value=temp;reset();
        };
        $('tear-ticket').onclick=()=>setTicketTorn(!$('result-body').classList.contains('is-torn'));
        $('query').onsubmit=event=>{event.preventDefault();search();};
        $('close-route').onclick=()=>{
            closeRoute();
            $('find').focus();
        };
        $('play-flight').onclick=()=>playing?pause():play();
        $('flight-progress').oninput=event=>{
            progress = Number(event.target.value)/100;
            lastLeg = -1;
            pause();
            renderFlight();
        };
        $('replay-flight').onclick=()=>{pause();progress=0;lastLeg=-1;renderFlight();play();};
        const dialog = $('matrix-dialog');
        $('open-matrix').onclick = () => {
            updateWarehouseView();
            dialog.showModal();
        };
        $('close-matrix').onclick = () => dialog.close();
        function showMatrixView(open) {
            $('warehouse-overview').hidden = open;
            $('matrix-section').hidden = !open;
            $('toggle-matrix').setAttribute('aria-expanded', String(open));
            if (open) renderMatrix(graph.w);
        }
        dialog.addEventListener('close', () => {
            showMatrixView(false);
            clearPreview();
        });
        $('toggle-matrix').onclick = () => {
            showMatrixView(true);
            $('back-warehouse').focus();
        };
        $('back-warehouse').onclick = () => {
            showMatrixView(false);
            $('toggle-matrix').focus();
        };
        $('excel-file').onchange = event => readExcel(event.target.files[0]);
        const drop = $('excel-drop');
        drop.ondragover = event => { event.preventDefault(); drop.classList.add('dragging'); };
        drop.ondragleave = () => drop.classList.remove('dragging');
        drop.ondrop = event => {
            event.preventDefault();
            drop.classList.remove('dragging');
            if (event.dataTransfer.files.length !== 1) {
                clearPreview('Hãy thả một tệp .xlsx mỗi lần.');
                return;
            }
            readExcel(event.dataTransfer.files[0]);
        };
        $('confirm-import').onclick = () => {
            if (pendingImport) commitWarehouse(pendingImport.warehouse,'Đã lưu dữ liệu nhập vào kho.');
        };
        $('cancel-import').onclick = () => clearPreview('Đã hủy nhập Excel.');
        $('restore-warehouse').onclick = () => {
            if (confirm('Thay kho hiện tại bằng 17 thành phố và hai hãng mẫu?')) {
                commitWarehouse(defaultWarehouse,'Đã khôi phục dữ liệu mẫu.');
            }
        };
        $('clear-warehouse').onclick = () => {
            if (confirm('Xóa toàn bộ thành phố, hãng và giá vé trong kho?')) {
                commitWarehouse({cities:[],airlines:[],flights:[]},'Kho đã được xóa. Hãy chọn tệp Excel để nhập dữ liệu mới.');
            }
        };
        if (storageMessage) $('warehouse-status').textContent = storageMessage;
        if (cities.length > 1) search(false);
    } catch(error) {
        console.error(error);
        setStatus('error','Không khởi tạo được kho dữ liệu. Hãy kiểm tra các tệp đi kèm index.html.');
    }
}
init();
