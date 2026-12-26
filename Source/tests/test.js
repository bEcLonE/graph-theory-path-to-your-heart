// Chạy: node Source/tests/test.js (Node.js 22+).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildGraph } from '../js/graph.js';
import { dijkstra } from '../js/dijkstra.js';
import { previewExcel } from '../js/excel.js';
import XLSX from '../vendor/xlsx.full.min.js';

const cities = ['S','A','B','T','I'].map(id=>({id}));
const flights = [
    ['S','T',9],['S','A',4],['S','A',2],['A','B',2],
    ['B','T',2],['A','T',7],['T','S',12],['B','S',1]
].map(([from,to,price],i)=>({id:String(i),from,to,price,active:true}));
const g=buildGraph(cities,flights);
assert.deepEqual(g.w[0],[0,2,Infinity,9,Infinity]);
assert.equal(g.ticket[0][1].id,'2');
assert.equal(g.w[3][0],12);
assert.deepEqual(dijkstra(g.w,0,3).path,[0,1,2,3]);
assert.equal(dijkstra(g.w,0,3).total,6);
assert.equal(dijkstra(g.w,4,3).total,Infinity);
assert.deepEqual(dijkstra(g.w,4,3).path,[]);
assert.deepEqual(dijkstra(g.w,0,0).path,[0]);
assert.equal(dijkstra(g.w,0,0).total,0);
assert.equal(dijkstra(g.w,3,0).total,12);
const modified=flights.map(f=>f.id==='2'?{...f,price:0}:f);
assert.equal(dijkstra(buildGraph(cities,modified).w,0,3).total,4);
const inactive=flights.map(f=>f.id==='2'?{...f,active:false}:f);
assert.equal(dijkstra(buildGraph(cities,inactive).w,0,3).total,8);
const negative=[...flights,{from:'S',to:'T',price:-5,active:true}];
assert.equal(buildGraph(cities,negative).w[0][3],9);
console.log('ĐẠT: các kiểm thử nhỏ (ma trận, hai hãng, cạnh có hướng, đường trung chuyển, đỉnh cô lập, giá 0, cạnh không hoạt động).');

// Đối chiếu mọi cặp thành phố của dữ liệu gốc bằng Floyd–Warshall,
// chỉ dùng cho kiểm thử, không đưa vào chương trình tìm đường.
const load=name=>JSON.parse(fs.readFileSync(new URL('../data/'+name+'.json',import.meta.url),'utf8'));
const realCities=load('cities'), realFlights=load('flights');
const {w,ticket}=buildGraph(realCities,realFlights);
const n=w.length;
const expected=w.map(row=>row.slice());
for(let k=0;k<n;k++) for(let i=0;i<n;i++) for(let j=0;j<n;j++)
    expected[i][j]=Math.min(expected[i][j],expected[i][k]+expected[k][j]);
let cases=0;
for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
    const {total,path}=dijkstra(w,i,j);
    assert.equal(total,expected[i][j]);
    if(total!==Infinity) {
        assert.equal(path[0],i);assert.equal(path.at(-1),j);
        let sum=0;
        for(let k=0;k<path.length-1;k++){
            assert.equal(ticket[path[k]][path[k+1]].price,w[path[k]][path[k+1]]);
            sum+=w[path[k]][path[k+1]];
        }
        assert.equal(sum,total);
    } else assert.equal(path.length,0);
    cases++;
}
console.log('ĐẠT: '+cases+' cặp của '+n+' thành phố, tổng giá và truy vết khớp.');

// Kiểm tra ký hiệu Excel theo từng hãng và từng chiều trước khi chạy Dijkstra.
const sample = {
    cities: ['SGN','HAN'].map(airportCode => ({id:airportCode,airportCode,name:airportCode})),
    airlines: [{id:'A',name:'Hãng A'},{id:'B',name:'Hãng B'}],
    flights: [
        {from:'SGN',to:'HAN',airlineId:'A',price:5,active:true},
        {from:'SGN',to:'HAN',airlineId:'B',price:8,active:true},
        {from:'HAN',to:'SGN',airlineId:'A',price:9,active:true}
    ]
};
function previewPrices(priceA, priceB) {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
        ['Thành phố','Mã sân bay'], ['TP. Hồ Chí Minh','SGN'], ['Hà Nội','HAN']
    ]), 'Thành phố');
    for (const [name, price] of [['Hãng A',priceA], ['Hãng B',priceB]]) {
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
            ['Từ / Đến','SGN','HAN'], ['SGN',0,price], ['HAN',null,0]
        ]), name);
    }
    return previewExcel(XLSX.write(workbook,{type:'buffer',bookType:'xlsx'}),sample,XLSX).warehouse;
}
const fallback = previewPrices(-1,null);
assert.equal(buildGraph(fallback.cities,fallback.flights).w[0][1],8);
const unavailable = previewPrices(-1,-1);
const matrix = buildGraph(unavailable.cities,unavailable.flights).w;
assert.deepEqual(matrix,[[0,Infinity],[9,0]]);
assert.deepEqual(dijkstra(matrix,0,1),{path:[],total:Infinity});
assert.throws(() => previewPrices(-2,null), /giá phải/);
assert.equal(sample.flights.length,3);
console.log('ĐẠT: Excel -1 tạo cạnh không tồn tại nếu mọi hãng đều thiếu, giữ chiều ngược, từ chối -2.');

for(const [a,b] of [['SGN','NRT'],['SGN','CDG'],['SGN','BKK']]){
    const r=dijkstra(w,realCities.findIndex(c=>c.id===a),realCities.findIndex(c=>c.id===b));
    console.log(r.path.map(i=>realCities[i].id).join(' → ')+' | '+r.total+' VND');
}
