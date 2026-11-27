export function createPlayback(render, schedule = setInterval, cancel = clearInterval) {
    let run = null;
    let index = 0;
    let timer = null;
    function paint() { render(run, index, timer !== null); }
    function stop() {
        if (timer !== null) cancel(timer);
        timer = null;
    }
    return {
        set(nextRun) { stop(); run = nextRun; index = 0; paint(); },
        pause() { stop(); paint(); },
        move(action) {
            if (!run) return;
            stop();
            const last = run.steps.length - 1;
            if (action === 'first') index = 0;
            if (action === 'last') index = last;
            if (action === 'back') index = Math.max(0, index - 1);
            if (action === 'next') index = Math.min(last, index + 1);
            paint();
        },
        play(delay) {
            if (!run || timer !== null || index === run.steps.length - 1) return;
            timer = schedule(() => {
                index++;
                if (index === run.steps.length - 1) stop();
                paint();
            }, delay);
            paint();
        }
    };
}

function svgElement(name, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    if (text !== undefined) node.textContent = text;
    return node;
}

export function drawGraph(run, step, final, money) {
    const colors = {open:'#657789', active:'#b6530d', visited:'#145ed0', examined:'#7849c4', path:'#00815c'};
    const svg = svgElement('svg',{viewBox:'0 0 780 380',role:'img','aria-label':'Đồ thị có hướng với giá vé trên cạnh'});
    const defs = svgElement('defs',{});
    for (const [name,color] of Object.entries(colors)) {
        const marker = svgElement('marker',{id:'arrow-'+name,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});
        marker.append(svgElement('path',{d:'M0 0L10 5L0 10Z',fill:color}));
        defs.append(marker);
    }
    svg.append(defs);
    const all = Object.keys(run.graph);
    const active = step.currentVertex;
    const relevant = [active,run.start,run.end,...(final ? run.path?.cities || [] : []),...step.updates.map(item=>item.v)];
    const ids = all.length <= 12 ? all : [...new Set(relevant.filter(Boolean))].slice(0,12);
    const points = new Map(ids.map((id,index)=>{
        const angle = index * 2 * Math.PI / ids.length - Math.PI/2;
        return [id,[390+290*Math.cos(angle),190+132*Math.sin(angle)]];
    }));
    const examined = new Set(step.updates.map(item=>item.flightId));
    const chosen = new Set(final && run.path ? run.path.flights.map(f=>f.id) : []);
    for (const id of ids) {
        const groups = new Map();
        for (const flight of run.graph[id]) {
            if (!points.has(flight.to)) continue;
            if (!groups.has(flight.to)) groups.set(flight.to,[]);
            groups.get(flight.to).push(flight);
        }
        for (const [to,flights] of groups) {
            const [x,y] = points.get(id);
            const [tx,ty] = points.get(to);
            const length = Math.hypot(tx-x,ty-y);
            const dx = (tx-x)/length, dy = (ty-y)/length;
            // Gom cạnh dày đặc để giữ đồ thị đọc được; nhật ký vẫn liệt kê từng cạnh.
            const displayed = flights.length <= 3 ? flights.map(flight=>[flight]) : [flights];
            displayed.forEach((group,index)=>{
                const offset = 16+index*30;
                const cx = (x+tx)/2-dy*offset, cy = (y+ty)/2+dx*offset;
                const kind = group.some(f=>chosen.has(f.id)) ? 'path' : group.some(f=>examined.has(f.id)) ? 'examined' : 'open';
                const path = svgElement('path',{d:'M'+(x+dx*23)+' '+(y+dy*23)+'Q'+cx+' '+cy+' '+(tx-dx*27)+' '+(ty-dy*27),fill:'none',stroke:colors[kind],'stroke-width':kind==='open'?1.3:3,'marker-end':'url(#arrow-'+kind+')'});
                path.append(svgElement('title',{},group.map(f=>f.id+' · '+money(f.price)).join('\n')));
                svg.append(path);
                const label = group.length === 1 ? money(group[0].price) : group.length+' chuyến';
                svg.append(svgElement('text',{x:(x+tx)/2-dy*offset/2,y:(y+ty)/2+dx*offset/2-4,'text-anchor':'middle',fill:colors[kind],'font-size':'10','paint-order':'stroke',stroke:'#f5f8fc','stroke-width':3},label));
            });
        }
    }
    for (const [id,[x,y]] of points) {
        const kind = id === active ? 'active' : final && run.path?.cities.includes(id) ? 'path' : step.visited[id] ? 'visited' : 'open';
        svg.append(svgElement('circle',{cx:x,cy:y,r:22,fill:colors[kind]}));
        svg.append(svgElement('text',{x,y:y+4,'text-anchor':'middle',fill:'white','font-size':12,'font-weight':700},id.length>7?id.slice(0,6)+'…':id));
    }
    return svg;
}
