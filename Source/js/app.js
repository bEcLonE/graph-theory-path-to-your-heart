import { fields, loadDefaults, loadSaved, saveData, parsePrice, parseImport, inspectRows } from './data.js';
import { buildGraph, getDirectFlight } from './graph.js';
import { dijkstra, reconstructPath } from './dijkstra.js';
import { drawMap } from './map.js';
import { createPlayback, drawGraph } from './simulation.js';

const $ = id => document.getElementById(id);
const formatter = new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'});
const money = value => Number.isFinite(value) ? formatter.format(value) : '∞';
const labels = {id:'ID',name:'Tên',country:'Quốc gia',continent:'Châu lục',airportCode:'Mã IATA',airportName:'Sân bay',latitude:'Vĩ độ',longitude:'Kinh độ',code:'Mã hãng',color:'Màu',from:'Điểm đi',to:'Điểm đến',airlineId:'Hãng',flightNumber:'Số hiệu',price:'Giá vé',departureDate:'Ngày khởi hành',collectedAt:'Thời điểm thu thập',source:'Nguồn dữ liệu',active:'Hoạt động'};
const pages = ['home','search','simulation','data','experiment'];
const pageSize = 10;
let data, defaults, result, editor;
let page = 'home', type = 'cities', dataPage = 0;
const playback = createPlayback(renderSimulation);

function element(tag,text,attributes = {}) {
    const node = document.createElement(tag);
    if (text !== null) node.textContent = text;
    for (const [name,value] of Object.entries(attributes)) node.setAttribute(name,value);
    return node;
}
function table(headers,rows) {
    const table = element('table',null);
    const head = table.createTHead().insertRow();
    for (const label of headers) head.append(element('th',label,{scope:'col'}));
    const body = table.createTBody();
    for (const values of rows) {
        const row = body.insertRow();
        for (const value of values) {
            const cell = row.insertCell();
            if (value instanceof Node) cell.append(value);
            else cell.textContent = value;
        }
    }
    return table;
}
function options(select, items, preferred = select.value) {
    select.replaceChildren();
    for (const [value,label] of items) select.add(new Option(label,value));
    if (items.some(([value])=>value === preferred)) select.value = preferred;
}
function cityName(id) { return data.cities.find(city=>city.id===id)?.name || id; }
function airlineName(id) { return data.airlines.find(airline=>airline.id===id)?.name || id; }
function selectedAirlines() { return [...$('airline-filters').querySelectorAll(':checked')].map(input=>input.value); }
function notice(message = '') { $('status').textContent = message; }
function route(path) { return path ? path.cities.map(cityName).join(' → ') : 'Không tồn tại hành trình'; }
function solve(flights, airlines, record = false) {
    const start = $('start').value, end = $('end').value;
    if (!start || !end) throw Error('Hãy chọn đủ điểm đi và điểm đến.');
    if (start === end) throw Error('Điểm đi và điểm đến phải khác nhau.');
    if (!airlines.length) throw Error('Hãy chọn ít nhất một hãng hàng không.');
    const graph = buildGraph(data.cities,flights,airlines);
    const run = dijkstra(graph,start,end,record);
    const path = run.dist[end] === Infinity ? null : reconstructPath(run.prev,run.prevFlight,start,end);
    return { start,end,graph,path,steps:run.steps,direct:getDirectFlight(graph,start,end) };
}

function refreshMap() {
    if (page !== 'search') return;
    try {
        drawMap(data.cities,data.airlines,result?.graph || buildGraph(data.cities,data.flights,selectedAirlines()),
            $('start').value,$('end').value,result?.path,$('show-network').checked,money);
    } catch { $('map-status').textContent = 'Bản đồ gặp lỗi hiển thị. Kết quả tìm kiếm vẫn khả dụng.'; }
}

function renderJourney(target, run, withComparison) {
    const {path,direct,start,end} = run;
    target.replaceChildren(element('h2',cityName(start)+' → '+cityName(end)));
    if (!path) { target.append(element('p','Không tồn tại hành trình với các hãng đã chọn.')); return; }
    target.append(element('strong',money(path.totalCost),{class:'cost'}),element('p',route(path)),
        element('p',path.legs+' chặng · '+path.stops+' lần quá cảnh'));
    if (path.legs) target.append(table(['Chặng','Hãng hàng không','Số hiệu','Giá vé'],path.flights.map(f=>[
        cityName(f.from)+' → '+cityName(f.to),airlineName(f.airlineId),f.flightNumber || '—',money(f.price)])));
    if (withComparison) {
        let comparison = 'Không có chuyến bay thẳng trong dữ liệu đã lọc.';
        if (direct) {
            const saving = direct.price-path.totalCost;
            comparison = 'Bay thẳng rẻ nhất '+money(direct.price)+' · Tiết kiệm '+money(saving);
            if (direct.price > 0) comparison += ' ('+(saving/direct.price*100).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%)';
        }
        const button = element('button','Xem mô phỏng kết quả này',{type:'button'});
        button.onclick = () => { location.hash='simulation'; startSimulation(); };
        const controls = element('div',null,{class:'actions'});
        controls.append(button);
        target.append(element('p',comparison),controls);
    }
}

function querySummary() {
    return ($('start').value ? cityName($('start').value) : 'Chưa chọn')+' → '+
        ($('end').value ? cityName($('end').value) : 'Chưa chọn');
}
function invalidate() {
    result = null;
    playback.set(null);
    $('result').textContent = 'Chọn điểm đi, điểm đến và hãng để tìm hành trình.';
    $('compare-result').replaceChildren();
    $('scenario-result').replaceChildren();
    $('sim-query').textContent = querySummary()+' · '+(selectedAirlines().map(airlineName).join(', ') || 'Chưa chọn hãng');
    $('exp-query').textContent = querySummary();
    refreshMap();
}

function renderSimulation(run,index,playing) {
    const last = run ? run.steps.length-1 : 0;
    for (const button of $('sim-controls').querySelectorAll('button')) {
        const action = button.dataset.action;
        button.disabled = action === 'start' ? !data : !run ||
            (['first','back'].includes(action) && index===0) ||
            (['next','last','play'].includes(action) && index===last) ||
            (action==='play' && playing) || (action==='pause' && !playing);
    }
    for (const id of ['sim-graph','sim-table','sim-log','sim-result']) $(id).replaceChildren();
    $('sim-result').hidden = !run || index !== last;
    if (!run) { $('sim-step').textContent = 'Nhấn Bắt đầu để tạo các bước mô phỏng.'; return; }
    const step = run.steps[index];
    $('sim-step').textContent = 'Bước '+index+' / '+last+(step.currentVertex ? ' · Đang xét '+cityName(step.currentVertex) : '');
    $('sim-graph').append(drawGraph(run,step,index===last,money));
    $('sim-table').append(table(['Thành phố','dist','prev','Đã chốt'],Object.keys(run.graph).map(id=>[
        cityName(id)+' ('+id+')',money(step.dist[id]),step.prev[id] ?? '—',step.visited[id]?'Có':'Chưa'])));
    $('sim-log').append(element('p',step.explanation));
    if (step.updates.length) {
        const list = element('ul',null);
        for (const update of step.updates) {
            list.append(element('li',cityName(update.u)+' → '+cityName(update.v)+' · '+update.flightId+' · '+
                airlineName(update.airlineId)+' · '+money(update.price)+' · '+money(update.oldCost)+' → '+
                money(update.newCost)+' · '+update.reason+(update.updated ? ', cập nhật dist và prevFlight.' : '.')));
        }
        $('sim-log').append(list);
    }
    if (index===last) renderJourney($('sim-result'),run,false);
}
function startSimulation() {
    try { playback.set(solve(data.flights,selectedAirlines(),true)); notice(); }
    catch (error) { $('sim-step').textContent = error.message; }
}

function refreshDataControls() {
    const cities = data.cities.map(c=>[c.id,c.name+' ('+c.airportCode+')']);
    const airlines = data.airlines.map(a=>[a.id,a.name]);
    const previous = new Map([...$('airline-filters').querySelectorAll('input')].map(i=>[i.value,i.checked]));
    options($('start'),cities,$('start').value || (cities.some(([id])=>id==='SGN') ? 'SGN' : cities[0]?.[0]));
    options($('end'),cities,$('end').value || (cities.some(([id])=>id==='HND') ? 'HND' : cities[1]?.[0]));
    $('airline-filters').replaceChildren(...data.airlines.map(a=>{
        const label = element('label',null,{class:'check'});
        const input = element('input',null,{type:'checkbox',value:a.id});
        input.checked = previous.get(a.id) ?? true;
        label.append(input,a.name);
        return label;
    }));
    const second = $('compare-b').value || airlines[1]?.[0];
    options($('compare-a'),airlines);
    options($('compare-b'),airlines,second);
    options($('scenario-flight'),data.flights.filter(f=>f.active).map(f=>[f.id,f.id+' · '+f.from+' → '+f.to+' · '+airlineName(f.airlineId)]));
    $('stats').replaceChildren(...[['Thành phố',data.cities.length],['Hãng hàng không',data.airlines.length],['Chuyến bay',data.flights.length]].map(([label,count])=>{
        const article = element('article',null);
        article.append(element('strong',count),label);
        return article;
    }));
    updateFilters();
    invalidate();
}
function commit(next) {
    // Lưu thành công trước khi đổi dữ liệu đang dùng hoặc hủy mô phỏng.
    saveData(next);
    data=next;
    refreshDataControls();
}
function updateFilters() {
    const city = type==='cities', flight = type==='flights';
    $('filter-one-label').hidden = !city && !flight;
    $('filter-two-label').hidden = !city;
    $('sort-label').hidden = !flight;
    const values = field => [...new Set(data.cities.map(c=>c[field]))].sort().map(v=>[v,v]);
    $('filter-one-label').querySelector('span').textContent = city ? 'Quốc gia' : 'Hãng hàng không';
    $('filter-two-label').querySelector('span').textContent = 'Châu lục';
    options($('filter-one'),[['','Tất cả'],...(city ? values('country') : data.airlines.map(a=>[a.id,a.name]))]);
    options($('filter-two'),[['','Tất cả'],...values('continent')]);
    $('download-template').href = './templates/'+type+'_template.csv';
    for (const button of $('data-tabs').querySelectorAll('button')) {
        button.classList.toggle('secondary',button.dataset.type!==type);
        button.setAttribute('aria-pressed',String(button.dataset.type===type));
    }
    renderData();
}

function renderData() {
    const query = $('data-search').value.trim().toLocaleLowerCase('vi-VN');
    const one = $('filter-one').value, two = $('filter-two').value;
    const rows = data[type].filter(row=>{
        let searchable = [row.id,row.name,row.code,row.airportCode];
        if (type==='cities' && ((one && row.country!==one) || (two && row.continent!==two))) return false;
        if (type==='flights') {
            if (one && row.airlineId!==one) return false;
            searchable = [row.id,row.from,row.to,cityName(row.from),cityName(row.to),row.flightNumber];
        }
        return searchable.join(' ').toLocaleLowerCase('vi-VN').includes(query);
    });
    if (type==='flights' && $('sort-price').value) rows.sort((a,b)=>(a.price-b.price)*Number($('sort-price').value));
    const pageCount = Math.max(1,Math.ceil(rows.length/pageSize));
    dataPage=Math.min(dataPage,pageCount-1);
    $('data-page').textContent = (dataPage+1)+' / '+pageCount+' · '+rows.length+' bản ghi';
    $('data-prev').disabled = dataPage===0;
    $('data-next').disabled = dataPage===pageCount-1;
    $('data-table').replaceChildren(rows.length ? table([...fields[type].map(field=>labels[field]),'Thao tác'],
        rows.slice(dataPage*pageSize,(dataPage+1)*pageSize).map(row=>{
            const controls = element('div',null);
            const actions = [['edit','Sửa'],['delete','Xóa']];
            if (type==='flights') actions.push(['toggle',row.active?'Tạm ngừng':'Kích hoạt']);
            for (const [action,label] of actions) controls.append(element('button',label,{class:'secondary','data-operation':action,'data-id':row.id}));
            return [...fields[type].map(field=>{
                if (field==='price') return money(row[field]);
                if (field==='active') return row[field]?'Có':'Không';
                if (field==='airlineId') return airlineName(row[field]);
                return row[field] === '' ? '—' : row[field];
            }),controls];
        })) : element('p','Không có bản ghi phù hợp.'));
}
function openEditor(row = null) {
    editor={type,row};
    $('editor-title').textContent = row ? 'Chỉnh sửa '+row.id : 'Thêm bản ghi';
    $('edit-error').textContent = '';
    $('editor-fields').replaceChildren(...fields[type].map(field=>{
        const label = element('label',labels[field]);
        let input = element('input',null,{name:field});
        const value = row?.[field];
        if (['from','to','airlineId','active'].includes(field)) {
            input=element('select',null,{name:field});
            const choices = field==='active' ? [['true','Có'],['false','Không']] :
                (field==='airlineId'?data.airlines:data.cities).map(item=>[item.id,item.name+' ('+item.id+')']);
            options(input,choices,String(value ?? ''));
        } else {
            input.value=value ?? (field==='color'?'#3685ff':'');
            input.required = type!=='flights' || ['id','price'].includes(field);
            if (field==='id' && row) input.readOnly=true;
            if (field==='price') input.inputMode='numeric';
        }
        label.append(input);
        return label;
    }));
    $('editor').showModal();
}

function showPage() {
    const target = location.hash.slice(1);
    const next = pages.includes(target) ? target : 'home';
    if (next!==page && page==='simulation') playback.pause();
    page=next;
    for (const id of pages) $(id).hidden=id!==page;
    for (const link of document.querySelectorAll('nav a')) {
        if (link.hash==='#'+page) link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
    }
    if (data) refreshMap();
}

function wireSearch() {
    $('query').onsubmit = event=>{
        event.preventDefault();
        try {
            notice();
            result=solve(data.flights,selectedAirlines());
            renderJourney($('result'),result,true);
            refreshMap();
        } catch(error) { $('result').textContent=error.message; }
    };
    $('query').onchange = invalidate;
    $('show-network').onchange = refreshMap;
    $('sim-controls').onclick = event=>{
        const action=event.target.dataset.action;
        if (action==='start') startSimulation();
        else if (action==='play') playback.play(Number($('speed').value));
        else if (action==='pause') playback.pause();
        else if (action) playback.move(action);
    };
    $('speed').onchange = ()=>{
        if (!$('sim-controls').querySelector('[data-action=pause]').disabled) {
            playback.pause();
            playback.play(Number($('speed').value));
        }
    };
}

function wireData() {
    $('data-tabs').onclick = event=>{
        if (!event.target.dataset.type) return;
        type=event.target.dataset.type;
        dataPage=0;
        $('data-search').value=$('filter-one').value=$('filter-two').value=$('sort-price').value='';
        $('import-report').replaceChildren();
        $('import-form').reset();
        updateFilters();
    };
    for (const id of ['data-search','filter-one','filter-two','sort-price']) {
        $(id).oninput = ()=>{ dataPage=0; renderData(); };
    }
    $('data-next').onclick = ()=>{ dataPage++; renderData(); };
    $('data-prev').onclick = ()=>{ dataPage--; renderData(); };
    $('new-record').onclick = ()=>openEditor();
    $('close-editor').onclick = ()=>$('editor').close();
    $('edit-form').onsubmit = event=>{
        event.preventDefault();
        const {type:editType,row}=editor;
        const values=Object.fromEntries(new FormData(event.target));
        const current={...data,[editType]:data[editType].filter(item=>item!==row)};
        const checked=inspectRows(editType,[values],current,false);
        try {
            if (checked.errors.length) throw Error(checked.errors[0]);
            const item=checked.records[0];
            const rows=row ? data[editType].map(old=>old===row?item:old) : [...data[editType],item];
            commit({...data,[editType]:rows});
            $('editor').close();
            notice('Đã lưu bản ghi '+item.id+'.');
        } catch(error) { $('edit-error').textContent='Không lưu được. '+error.message; }
    };
    $('data-table').onclick = event=>{
        const {operation,id}=event.target.dataset;
        if (!operation) return;
        const row=data[type].find(item=>item.id===id);
        if (operation==='edit') { openEditor(row); return; }
        if (operation==='delete' && !confirm('Xóa bản ghi '+id+'?')) return;
        try {
            if (operation==='delete') {
                const referenced = data.flights.some(f=>type==='cities'?(f.from===id || f.to===id):type==='airlines' && f.airlineId===id);
                if (referenced) throw Error('Cần xử lý các chuyến bay đang tham chiếu bản ghi này.');
            }
            const rows=operation==='delete' ? data[type].filter(item=>item!==row) :
                data[type].map(item=>item===row?{...item,active:!item.active}:item);
            commit({...data,[type]:rows});
            notice('Đã cập nhật '+id+'.');
        } catch(error) { notice('Không lưu được. '+error.message); }
    };
    $('import-form').onsubmit = async event=>{
        event.preventDefault();
        const target=type, file=$('import-file').files[0], replace=$('import-mode').value==='replace';
        const report=$('import-report');
        try {
            const rows=parseImport(await file.text(),target,/\.csv$/i.test(file.name));
            if (target!==type) return;
            const checked=inspectRows(target,rows,data,replace);
            report.replaceChildren(element('p','Hợp lệ '+checked.records.length+' · Không hợp lệ '+checked.errors.length));
            for (const message of checked.errors) report.append(element('div',message));
            if (checked.errors.length) return;
            commit({...data,[target]:replace ? checked.records : [...data[target],...checked.records]});
            report.append(element('p','Đã lưu dữ liệu nhập.'));
            event.target.reset();
        } catch(error) { report.append(element('p','Không nhập được. '+error.message)); }
    };
    $('export-data').onclick = ()=>{
        const url=URL.createObjectURL(new Blob([JSON.stringify(data[type],null,4)],{type:'application/json'}));
        const link=element('a',null,{href:url,download:type+'.json'});
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    $('reset-data').onclick = async ()=>{
        if (!confirm('Khôi phục toàn bộ dữ liệu mặc định?')) return;
        try { defaults ||= await loadDefaults(); commit(defaults); notice('Đã khôi phục dữ liệu mặc định.'); }
        catch(error) { notice('Không thể khôi phục dữ liệu. '+error.message); }
    };
}

function summaryRows(entries) {
    return entries.map(([label,path])=>[label,route(path),path ? money(path.totalCost) : '—',path?.legs ?? '—',path?.stops ?? '—']);
}
function showComparison(target, entries) {
    target.replaceChildren(table(['Phương án','Hành trình','Tổng chi phí','Số chặng','Quá cảnh'],summaryRows(entries)));
}
function wireExperiments() {
    $('compare').onsubmit = event=>{
        event.preventDefault();
        const a=$('compare-a').value,b=$('compare-b').value;
        try {
            if (!a || !b || a===b) throw Error('Hãy chọn hai hãng khác nhau.');
            showComparison($('compare-result'),[[airlineName(a),solve(data.flights,[a]).path],
                [airlineName(b),solve(data.flights,[b]).path],['Cả hai hãng',solve(data.flights,[a,b]).path]]);
        } catch(error) { $('compare-result').textContent=error.message; }
    };
    function updateScenario() {
        const price=$('scenario-type').value==='price';
        $('scenario-price-label').hidden=!price;
        $('scenario-price').required=price;
        $('scenario-result').replaceChildren();
    }
    $('scenario-type').onchange=updateScenario;
    $('reset-scenario').onclick=()=>{ $('scenario').reset(); updateScenario(); };
    $('scenario').onsubmit=event=>{
        event.preventDefault();
        const target=$('scenario-result');
        try {
            const id=$('scenario-flight').value;
            if (!id) throw Error('Hãy chọn một chuyến bay đang hoạt động.');
            const airlines=selectedAirlines();
            const priceChange=$('scenario-type').value==='price';
            const change=priceChange ? {price:parsePrice($('scenario-price').value)} : {active:false};
            if (change.price > Math.floor(Number.MAX_SAFE_INTEGER/Math.max(1,data.cities.length))) throw Error('Giá vé quá lớn.');
            const flights=data.flights.map(f=>f.id===id?{...f,...change}:{...f});
            const before=solve(data.flights,airlines).path, after=solve(flights,airlines).path;
            showComparison(target,[['Ban đầu',before],['Sau thay đổi',after]]);
            const changed=JSON.stringify(before?.flights.map(f=>f.id))!==JSON.stringify(after?.flights.map(f=>f.id));
            const difference=before&&after ? 'Chênh lệch chi phí (sau − trước) '+money(after.totalCost-before.totalCost)+'. ' : '';
            target.append(element('p',difference+(changed?'Hành trình đã thay đổi.':'Hành trình giữ nguyên.')));
            if (!airlines.includes(data.flights.find(f=>f.id===id).airlineId)) {
                target.append(element('p','Chuyến bay đã chọn nằm ngoài bộ lọc hãng.'));
            }
        } catch(error) { target.textContent=error.message; }
    };
}

async function init() {
    window.addEventListener('hashchange',showPage);
    showPage();
    let recovery='';
    try { data=loadSaved(); }
    catch(error) { recovery='Không thể đọc dữ liệu đã lưu. '+error.message+' Đang dùng dữ liệu mặc định.'; }
    try {
        if (!data) { defaults=await loadDefaults(); data=defaults; }
        wireSearch();
        wireData();
        wireExperiments();
        refreshDataControls();
        notice(recovery);
    } catch(error) { notice('Không thể tải dữ liệu. '+error.message+' Hãy chạy website qua máy chủ HTTP tĩnh.'); }
}
init();
