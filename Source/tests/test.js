import { createPlayback } from '../js/simulation.js';
import { buildGraph, getDirectFlight } from '../js/graph.js';
import { dijkstra, reconstructPath } from '../js/dijkstra.js';
import { parsePrice, parseImport, inspectRows, loadSaved, saveData } from '../js/data.js';

const cities = ['S','A','B','T','I'].map(id => ({
    id, name:id, country:'VN', continent:'Asia', airportCode:id, airportName:id, latitude:0, longitude:0
}));
const airlines = ['X','Y'].map(id => ({id, name:id, code:id, color:'#123456'}));
const edges = [
    ['S','T',9,'X'], ['S','A',4,'X'], ['S','A',2,'Y'], ['A','B',2,'Y'],
    ['B','T',2,'X'], ['A','T',7,'X'], ['T','S',12,'Y'], ['B','S',1,'X']
].map(([from,to,price,airlineId],i) => ({id:String(i), from,to,price,airlineId,active:true}));
function run(flights = edges, start = 'S', end = 'T', selected = ['X','Y']) {
    const graph = buildGraph(cities, flights, selected);
    const result = dijkstra(graph, start, end, true);
    return {...result, path: reconstructPath(result.prev, result.prevFlight, start, end), graph};
}
function mutate(i, change) { return edges.map((edge,index) => index === i ? {...edge,...change} : edge); }
function throws(fn) { try { fn(); } catch { return true; } return false; }
const cases = [
    ['S→T với cạnh thẳng giá 3','3; S,T',()=> {const p=run(mutate(0,{price:3})).path; return p.totalCost+'; '+p.cities;}],
    ['S→T cạnh thẳng giá 9','6 < 9',()=>{const r=run();return r.path.totalCost+' < '+getDirectFlight(r.graph,'S','T').price;}],
    ['S→T qua A,B','S,A,B,T',()=>String(run().path.cities)],
    ['I→T','null',()=>String(run(edges,'I').path)],
    ['S→S','0; S',()=>{const p=run(edges,'S','S').path;return p.totalCost+'; '+p.cities;}],
    ['Hai cạnh S→A','2',()=>run().path.flights[0].id],
    ['S→T dùng cả X,Y','Y,Y,X',()=>run().path.flights.map(f=>f.airlineId).join(',')],
    ['Tăng giá cạnh B→T lên 10','9',()=>String(run(mutate(4,{price:10})).path.totalCost)],
    ['Tắt cạnh S→A của Y','8',()=>String(run(mutate(2,{active:false})).path.totalCost)],
    ['Chỉ chọn X','9; X',()=>{const p=run(edges,'S','T',['X']).path;return p.totalCost+'; '+p.flights.map(f=>f.airlineId);} ],
    ['Giá -1','true',()=>String(throws(()=>parsePrice(-1)))],
    ['Chu trình S→A→B→S','6',()=>String(run().path.totalCost)],
    ['Cạnh thẳng đồng giá 6','6',()=>String(run(mutate(0,{price:6})).path.totalCost)],
    ['Đích Z không tồn tại','true',()=>String(throws(()=>run(edges,'S','Z')))],
    ['T→S có giá khác S→T','12',()=>String(run(edges,'T','S').path.totalCost)],
    ['S→I với I cô lập','Infinity',()=>String(run(edges,'S','I').dist.I)],
    ['Giá S→A bằng 0','4',()=>String(run(mutate(2,{price:0})).path.totalCost)],
    ['Đếm hai cạnh song song S→A','2',()=>String(run().graph.S.filter(f=>f.to==='A').length)],
    ['CSV sai dấu ngoặc; CSV UTF-8 có dấu phẩy và nháy','true; Tên, "hãng"',()=>{
        const data = {cities,airlines,flights:edges};
        const before = JSON.stringify(data);
        const invalid = throws(()=>parseImport('id,name,code,color\nN,"abc','airlines',true));
        const rows = parseImport('\uFEFFid,name,code,color\r\nN,"Tên, ""hãng""",N,#123456','airlines',true);
        return (invalid && before===JSON.stringify(data))+'; '+inspectRows('airlines',rows,data,false).records[0].name;
    }],
    ['Đọc ảnh chụp bước 0, 1 rồi 0','Infinity,2,Infinity',()=>{const s=run().steps;return [s[0].dist.A,s[1].dist.A,s[0].dist.A].join(',');}],
    ['Xóa phiên đang phát khi dữ liệu thay đổi','true; 0; true',()=>{
        let state, stopped=false;
        const controls=createPlayback((...next)=>{state=next;},()=>1,()=>{stopped=true;});
        controls.set(run());
        controls.play(1000);
        controls.set(null);
        return (state[0]===null)+'; '+state[1]+'; '+(stopped && !state[2]);
    }],
    ['Lưu rồi đọc lại kho dữ liệu','8',()=>{
        const storage = typeof localStorage === 'undefined' ? new Map() : localStorage;
        const adapter = storage instanceof Map ? {setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)} : storage;
        const testStorage = {setItem:(_,v)=>adapter.setItem('flightpath-tests',v),getItem:()=>adapter.getItem('flightpath-tests')};
        try { saveData({cities,airlines,flights:edges},testStorage); return String(loadSaved(testStorage).flights.length); }
        finally { if (storage instanceof Map) storage.delete('flightpath-tests'); else storage.removeItem('flightpath-tests'); }
    }],
    ['Chạy thuật toán không có Leaflet','6',()=>String(run().path.totalCost)]
];
const lines = cases.map(([input,expected,fn],i)=>{
    let actual;
    try { actual=fn(); } catch(error) { actual=error.message; }
    const status = actual===expected ? 'ĐẠT' : 'LỖI';
    return 'TC'+String(i+1).padStart(2,'0')+' | '+input+' | '+expected+' | '+actual+' | '+status;
});
lines.push('', 'V/E | Xây đồ thị (ms) | Dijkstra tắt ghi (ms) | Ghi trạng thái (ms)');
for (const [n,m] of [[20,100],[50,500],[100,1500],[200,3000],[500,10000]]) {
    const vertices = Array.from({length:n},(_,i)=>({id:'V'+i}));
    const flights = Array.from({length:m},(_,i)=>{
        const from = i%n;
        const offset = 1 + Math.floor(i/n)%(n-1);
        return {id:String(i),from:'V'+from,to:'V'+((from+offset)%n),price:offset,active:true,airlineId:'X'};
    });
    const began = performance.now();
    const graph = buildGraph(vertices,flights,['X']);
    const built = performance.now();
    dijkstra(graph,'V0','V'+(n-1));
    const solved = performance.now();
    const result = dijkstra(graph,'V0','V'+(n-1),true);
    lines.push(n+'/'+m+' | '+(built-began).toFixed(3)+' | '+(solved-built).toFixed(3)+' | '+result.recordingTime.toFixed(3));
}
const report = lines.join('\n');
if (typeof document === 'undefined') console.log(report);
else document.getElementById('report').textContent = report;
if (typeof process !== 'undefined' && lines.some(line=>line.endsWith('| LỖI'))) process.exitCode=1;
