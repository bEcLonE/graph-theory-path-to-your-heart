// Ảnh máy bay do người dùng cung cấp. Cắt theo mép giấy khi vẽ lên Canvas.
const planeImage = new Image();
planeImage.src = 'assets/sakura-plane.png';

function drawBlossom(ctx, x, y, size, rotation, progress) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation - (1 - progress) * .9);
    // Vòng sáng lan ra và mờ dần trong lúc cánh hoa mở.
    if (progress < 1) {
        ctx.beginPath();
        ctx.arc(0, 0, size * (.45 + progress * 1.9), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(187, 75, 121, ${(1 - progress) * .65})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 248, 232, ${(1 - progress) * .95})`;
        for (let sparkle = 0; sparkle < 5; sparkle++) {
            const angle = sparkle * Math.PI * 2 / 5;
            const distance = size * (.65 + progress * 1.8);
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Nụ thu cánh sát tâm. Mỗi cánh mở ra ngoài lệch nhau một nhịp.
    for (let petal = 0; petal < 5; petal++) {
        const phase = Math.min(1, Math.max(0, (progress - petal * .12) / .52));
        const open = phase * phase * (3 - 2 * phase);
        ctx.beginPath();
        ctx.ellipse(0, -size * (.12 + .43 * open),
            size * (.11 + .26 * open), size * (.16 + .36 * open), 0, 0, Math.PI * 2);
        ctx.fillStyle = petal % 2 ? '#efabc5' : '#e38bac';
        ctx.fill();
        ctx.rotate(Math.PI * 2 / 5);
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * .23, 0, Math.PI * 2);
    ctx.fillStyle = '#fff1c9';
    ctx.fill();
    ctx.restore();
}

// Bản đồ minh họa bằng Canvas, độc lập với thuật toán tìm đường.
function drawMap(canvas, cities, path, progress) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width, height = canvas.height;
    const visible = path.map(i => cities[i]);
    const points = [];
    if (visible.every(city => Number.isFinite(city.latitude) && Number.isFinite(city.longitude))) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const city of visible) {
            minX = Math.min(minX, city.longitude);
            maxX = Math.max(maxX, city.longitude);
            minY = Math.min(minY, city.latitude);
            maxY = Math.max(maxY, city.latitude);
        }
        const scale = Math.min((width - 170)/Math.max(24,maxX-minX+16), (height - 160)/Math.max(18,maxY-minY+14));
        for (const i of path) {
            points[i] = [width/2 + (cities[i].longitude-(minX+maxX)/2)*scale,
                height/2 - (cities[i].latitude-(minY+maxY)/2)*scale+10];
        }
    } else {
        // Thiếu tọa độ: xếp toàn bộ điểm theo thứ tự chặng trên sơ đồ.
        path.forEach((city, i) => {
            points[city] = [65 + i*(width-130)/Math.max(1,path.length-1), height*(i%2 ? .48 : .62)];
        });
    }
    function arc(i, j) {
        const a = points[i], b = points[j];
        const lift = Math.min(95, Math.max(28, Math.hypot(b[0]-a[0], b[1]-a[1]) * .27));
        return [a, [(a[0]+b[0])/2, (a[1]+b[1])/2-lift], b];
    }
    function curve(a, c, b) {
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.quadraticCurveTo(...c, ...b);
    }
    function at([a,c,b], t) {
        return [(1-t)**2*a[0]+2*(1-t)*t*c[0]+t*t*b[0],
            (1-t)**2*a[1]+2*(1-t)*t*c[1]+t*t*b[1]];
    }
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = '#faf6ef';
    ctx.fillRect(0,0,width,height);
    // Các mảng giấy gấp tạo nền, tránh lưới làm rối lộ trình.
    const folds = [[.04,.30],[.20,.13],[.38,.27],[.53,.11],[.70,.24],[.84,.16],[.97,.33]];
    for (let i = 0; i < folds.length-1; i++) {
        const [x,y] = folds[i], [next,top] = folds[i+1];
        ctx.beginPath();
        ctx.moveTo(x*width,y*height);
        ctx.lineTo(next*width,top*height);
        ctx.lineTo(next*width,(.77+top/2)*height);
        ctx.lineTo(x*width,(.77+y/2)*height);
        ctx.closePath();
        ctx.fillStyle = i%2 ? '#efd3de' : '#f5dce5';
        ctx.fill();
        ctx.strokeStyle = '#fff8f2';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x*width,y*height);
        ctx.lineTo(next*width,(.77+top/2)*height);
        ctx.stroke();
    }
    // Đường tối ưu: nét đứt chưa bay, nét liền đã bay.
    const count = path.length - 1;
    const active = Math.min(count-1, Math.floor(progress * count));
    const fraction = progress * count - active;
    ctx.lineCap='round';
    for(let k=0;k<count;k++) {
        const segment = arc(path[k], path[k+1]);
        curve(...segment);ctx.setLineDash([8,7]);ctx.strokeStyle='#c85d89';ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([]);
        const done = k < active ? 1 : k === active ? fraction : 0;
        if(done>0) {
            ctx.beginPath();ctx.moveTo(...segment[0]);
            for(let t=1;t<=50;t++) ctx.lineTo(...at(segment,done*t/50));
            ctx.strokeStyle='#bc4778';ctx.lineWidth=5;ctx.stroke();
        }
        // Tính hoa từ tiến độ hiện tại để tua ngược hoặc phát lại đều đúng.
        const [a, , b] = segment;
        const flowers = Math.min(9, Math.max(2, Math.round(Math.hypot(b[0]-a[0], b[1]-a[1])/48)));
        for (let i = 1; i <= flowers; i++) {
            const position = i / (flowers + 1);
            const bloom = progress === 1 ? 1 : Math.min(1, (done - position) / .36);
            if (bloom <= 0) break;
            const [x, y] = at(segment, position);
            const side = i % 2 ? -1 : 1;
            drawBlossom(ctx, x, y + side * 16, 12, side * .3, bloom);
        }
    }

    // Làm sáng điểm dừng khi máy bay đã tới.
    for (let stop = 0; stop < path.length; stop++) {
        const [x,y] = points[path[stop]];
        const reached = stop <= progress * count;
        if (reached) {
            ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);
            ctx.fillStyle='#c47c9666';ctx.fill();
        }
        ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);
        ctx.fillStyle=reached?'#8f3f61':'#c47c96';ctx.fill();
        ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
        if (reached && stop > 0) {
            const bloom = progress === 1 ? 1 : Math.min(1, (progress * count - stop) / .34);
            drawBlossom(ctx, x - 15, y - 18, 17, .2, bloom);
        }
    }
    const placed = [];
    for(const i of path) {
        const [x,y]=points[i];
        if(x<0||x>width||y<0||y>height) continue;
        const label=cities[i].airportCode;
        ctx.font='bold 19px'+' Segoe UI, sans-serif';
        const tw=ctx.measureText(label).width+14, th=28;
        const positions=[[x+10,y-th-4],[x-tw-10,y-th-4],[x+10,y+10],[x-tw-10,y+10],[x-tw/2,y-55]];
        for(const [px,py] of positions) {
            if(px<3||py<3||px+tw>width-3||py+th>height-4) continue;
            if(placed.some(r=>px<r[0]+r[2]+3&&px+tw+3>r[0]&&py<r[1]+r[3]+3&&py+th+3>r[1])) continue;
            ctx.fillStyle='#fff9f3';
            ctx.beginPath();ctx.roundRect(px,py,tw,th,6);ctx.fill();
            {ctx.strokeStyle='#dfb6c8';ctx.lineWidth=1;ctx.stroke();}
            ctx.fillStyle='#71324f';ctx.textBaseline='middle';ctx.fillText(label,px+7,py+th/2);
            placed.push([px,py,tw,th]);break;
        }
    }
    // Máy bay quay theo hướng tiếp tuyến của đường cong.
    if(count>0) {
        const segment=arc(path[active],path[active+1]);
        const pos=at(segment,fraction), before=at(segment,Math.max(0,fraction-.01)), after=at(segment,Math.min(1,fraction+.01));
        const angle=Math.atan2(after[1]-before[1],after[0]-before[0]);
        ctx.save();ctx.translate(...pos);
        ctx.rotate(angle);
        if (planeImage.complete && planeImage.naturalWidth) {
            ctx.rotate(.38);
            ctx.beginPath();
            ctx.moveTo(-38,-13);
            ctx.lineTo(-21,-17);
            ctx.lineTo(39,-19);
            ctx.lineTo(-12,21);
            ctx.lineTo(-19,9);
            ctx.lineTo(-30,12);
            ctx.lineTo(-27,-2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(planeImage,-42,-30,84,57);
        } else {
            ctx.fillStyle = '#8f3f61';
            ctx.beginPath();
            ctx.moveTo(24,0);
            ctx.lineTo(-15,-11);
            ctx.lineTo(-8,0);
            ctx.lineTo(-15,11);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
}
