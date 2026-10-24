import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRoad, reduceRoad, roadLevel, roadPads, roadAt, type RoadAction, type RoadState, type Owner } from '../packages/family/road-delivery.ts';
import { drawRoad, roadCarPoint } from '../miniprogram/src/subpackages/road-delivery/play/scene.ts';

type Point = { x: number; y: number };
type TextBox = Point & {font:number};
function outsideName(p:Point,label:TextBox,margin=0) { return p.x<label.x-label.font-margin || p.x>label.x+label.font+margin || p.y<label.y-label.font/2-margin || p.y>label.y+label.font/2+margin; }
// A small affine Canvas recorder observes what is actually painted, including
// nested portrait transforms, instead of searching scene source for constants.
function canvas() {
  let matrix = [1, 0, 0, 1, 0, 0], style: Record<string, unknown> = {}, points: Point[] = [], polygon: Point[] = [];
  const stack: Array<{ matrix: number[]; style: Record<string, unknown> }> = [];
  let paintOrder = 0;
  const images: Array<{image:unknown;points:Point[];order:number}> = [];
  const texts: Array<Point & { text: string; font: number;order:number }> = [], umbrellas: Point[][] = [], umbrellaOrigins: Point[] = [], canopies: Point[][] = [], facial: Point[] = [], headContours: Point[][] = [], shafts: Array<{path:Point[];radius:number}> = [], stones: Array<{center:Point; rx:number; ry:number; angle:number}> = [], thresholds: Point[][] = [], signPanels: Point[][] = [], hands: Array<{owner: 'rabbit' | 'grandma'; point: Point}> = [], cars: Array<Point & { angle: number }> = [], roadSurfaces: Point[][] = [], spritePaths: Point[][] = [], clears: number[][] = [];
  const point = (x: number, y: number) => ({ x: matrix[0] * x + matrix[2] * y + matrix[4], y: matrix[1] * x + matrix[3] * y + matrix[5] });
  const methods: Record<string, (...args: any[]) => void> = {
    save() { stack.push({ matrix: [...matrix], style: { ...style } }); },
    restore() { const saved = stack.pop(); assert.ok(saved); matrix = saved.matrix; style = saved.style; },
    translate(x, y) { const p = point(x, y); matrix[4] = p.x; matrix[5] = p.y; },
    scale(x, y) { matrix[0] *= x; matrix[1] *= x; matrix[2] *= y; matrix[3] *= y; },
    rotate(a) { const [b,c,d,e] = matrix, cs = Math.cos(a), sn = Math.sin(a); matrix[0] = b*cs+d*sn; matrix[1] = c*cs+e*sn; matrix[2] = d*cs-b*sn; matrix[3] = e*cs-c*sn; },
    beginPath() { points = []; polygon=[]; }, moveTo(x,y) { points.push(point(x,y)); polygon.push(point(x,y)); }, lineTo(x,y) { points.push(point(x,y)); polygon.push(point(x,y)); },
    quadraticCurveTo(a,b,x,y) { const start=polygon.at(-1),control=point(a,b),end=point(x,y); if(start) for(let i=1;i<=32;i++){const t=i/32;polygon.push({x:(1-t)**2*start.x+2*(1-t)*t*control.x+t*t*end.x,y:(1-t)**2*start.y+2*(1-t)*t*control.y+t*t*end.y});} points.push(control,end); },
    ellipse(x,y,rx,ry,a) { if(['#fff9e8','#f3d0ab','#e9bea3'].includes(String(style.fillStyle))) headContours.push(Array.from({length:72},(_,i)=>{const t=i*Math.PI/36,ex=rx*Math.cos(t),ey=ry*Math.sin(t);return point(x+ex*Math.cos(a)-ey*Math.sin(a),y+ex*Math.sin(a)+ey*Math.cos(a));})); if(style.fillStyle==='#ab9572')stones.push({center:point(x,y),rx,ry,angle:a}); const ex=Math.hypot(rx*Math.cos(a),ry*Math.sin(a)),ey=Math.hypot(rx*Math.sin(a),ry*Math.cos(a)); points.push(point(x-ex,y-ey),point(x+ex,y+ey)); },
    arc(x,y,r) { if(['#d3d1c8','#f3d0ab'].includes(String(style.fillStyle)))headContours.push(Array.from({length:72},(_,i)=>point(x+r*Math.cos(i*Math.PI/36),y+r*Math.sin(i*Math.PI/36)))); points.push(point(x-r,y-r),point(x+r,y+r)); if(style.fillStyle==='#344b42' || style.strokeStyle==='#8b6756') { for(let i=0;i<24;i++) facial.push(point(x+Math.cos(i*Math.PI/12)*r,y+Math.sin(i*Math.PI/12)*r)); facial.push(point(x,y)); } },
    fill() { if(style.fillStyle==='#e5dcc4')signPanels.push([...points]); if(['#cf7441','#e45543'].includes(String(style.fillStyle)))canopies.push([...polygon]); if(matrix[0]>=.49 && matrix[0]<1 && matrix[1]===0 && matrix[2]===0) spritePaths.push([...points]); },
    stroke() { if (style.lineWidth === 6 && (style.strokeStyle === '#b67c59' || style.strokeStyle === '#858fa9')) hands.push({owner:style.strokeStyle === '#b67c59' ? 'rabbit':'grandma',point:points.at(-1)!}); if (style.strokeStyle === '#91a4b4' && style.lineWidth === 30) roadSurfaces.push([...points]); if (style.strokeStyle === '#79533c') {umbrellas.push([...points]);umbrellaOrigins.push(point(0,0));shafts.push({path:[...polygon],radius:Number(style.lineWidth)*Math.hypot(matrix[0],matrix[1])/2});} if (style.strokeStyle === '#245368') cars.push({x:matrix[4],y:matrix[5],angle:Math.atan2(matrix[1],matrix[0])}); },
    fillRect(x,y,w,h) { if(style.fillStyle==='#967b57')thresholds.push([point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)]); },
    drawImage(image,x,y,w,h) { images.push({image,points:[point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)],order:paintOrder++}); },
    fillText(text,x,y) { texts.push({ text, ...point(x,y), font: parseFloat(String(style.font)),order:paintOrder++ }); },
    clearRect(...args) { clears.push(args); },
  };
  const ctx = new Proxy({}, { set(_t,key,value) { style[String(key)] = value; return true; }, get(_t,key) { return methods[String(key)] || (() => {}); } }) as CanvasRenderingContext2D;
  return { ctx, images, texts, umbrellas, umbrellaOrigins, canopies, facial, headContours, shafts, stones, thresholds, signPanels, hands, cars, roadSurfaces, spritePaths, clears, balanced: () => stack.length === 0 };
}
const anchors = [
  { labels: [[150,176],[350,176],[350,347]], owners: [[139.8,134],[360.2,134]] },
  { labels: [[150,176],[350,124],[350,347]], owners: [[139.8,134],[366.2,184.6]] },
  { labels: [[150,176],[350,176],[350,347]], owners: [[139.8,134],[360.2,134]] },
  { labels: [[150,176],[350,176],[50,347]], owners: [[166.2,127.4],[360.2,134]] },
  { labels: [[150,176],[350,476],[150,447]], owners: [[139.8,134],[366.2,428.4]] },
  { labels: [[150,176],[350,476],[150,447]], owners: [[166.2,127.4],[366.2,428.4]] },
];
function umbrellaAnchor(record: ReturnType<typeof canvas>, _open = false) {
  assert.equal(record.umbrellas.length, 1, 'one umbrella shaft in every frame');
  return record.umbrellaOrigins[0];
}

test('六图按真实人物格/站牌绘制，48px格标准与大字中文保持18/22 CSS px且不越格', () => {
  for (let id = 1; id <= 6; id++) for (const large of [false, true]) {
    const s = createRoad(id), c = canvas(), level = roadLevel(s);
    drawRoad(c.ctx, s, { width: 240, large });
    assert.deepEqual(c.clears, [[0,0,500,level.height * 100]]);
    assert.deepEqual(c.texts.map(({text,x,y}) => [text,x,y]), anchors[id-1].labels.map(([x,y], i) => [['小兔','奶奶','车站'][i],x,y]));
    for (const text of c.texts) {
      assert.equal(text.font * .48, large ? 22 : 18);
      // Two Chinese glyphs fit the cell; vertical glyph box remains on board.
      const cellX = Math.floor(text.x / 100) * 100, cellY = Math.floor(text.y / 100) * 100;
      assert.ok(text.x - text.font >= cellX && text.x + text.font <= cellX + 100);
      assert.ok(text.y - text.font / 2 >= cellY && text.y + text.font / 2 <= cellY + 100);
      assert.equal(roadAt(s, Math.floor(text.x/100), Math.floor(text.y/100)), null);
    }
    assert.ok(c.balanced());
  }
});

test('六图三种真实owner及交接只有一把伞，人物持伞始终锚在自己的非道路格', () => {
  for (let id = 1; id <= 6; id++) {
    for (const owner of ['rabbit','grandma','car'] as Owner[]) {
      const s = { ...createRoad(id), owner }, c = canvas(); drawRoad(c.ctx,s);
      const anchor = umbrellaAnchor(c);
      if (owner === 'car') assert.ok(Math.hypot(anchor.x-roadCarPoint(s).x,anchor.y-roadCarPoint(s).y) <= 9.001);
      else {
        const expected = anchors[id-1].owners[owner === 'rabbit' ? 0 : 1];
        assert.ok(Math.hypot(anchor.x-expected[0],anchor.y-expected[1])<1e-8);
        const [x,y] = roadLevel(s).portraits[owner];
        assert.ok(anchor.x-9*.8 >= x*100 && anchor.x+9*.8 <= (x+1)*100);
        assert.ok(anchor.y-24*.8 >= y*100 && anchor.y+16*.8 <= (y+1)*100);
      }
    }
    const previous = { ...createRoad(id), owner: 'car' as const }, s = { ...previous, owner: 'grandma' as const, status: 'complete' as const };
    const before = structuredClone({previous,s});
    for (const progress of [0,.3,.65,.8,1]) {
      const c = canvas(); drawRoad(c.ctx,s,{previous,progress}); const anchor = umbrellaAnchor(c,progress>.9);
      const first=canvas(); drawRoad(first.ctx,previous); const a=umbrellaAnchor(first), end=anchors[id-1].owners[1];
      assert.ok(anchor.x >= Math.min(a.x,end[0])-.001 && anchor.x <= Math.max(a.x,end[0])+.001);
      assert.ok(anchor.y >= Math.min(a.y,end[1])-.001 && anchor.y <= Math.max(a.y,end[1])+.001);
      if (progress === 1) { const [x,y] = roadLevel(s).portraits.grandma; assert.ok(anchor.x-47*.8>=x*100 && anchor.x+20*.8<=(x+1)*100 && anchor.y-33*.8>=y*100); }
    }
    assert.deepEqual({previous,s},before);
  }
});

test('六图车站与断口停点使用真实道路坐标，逐帧不改变规则状态', () => {
  for (let id=1;id<=6;id++) {
    const s=createRoad(id),before=structuredClone(s),level=roadLevel(s),c=canvas(); drawRoad(c.ctx,s);
    assert.deepEqual(roadCarPoint(s),{x:level.station.position[0]*100+50,y:level.station.position[1]*100+50});
    for (const pad of roadPads(s)) { assert.ok(pad.y<level.height); assert.ok(pad.x<level.width); }
    // Every road, including the fifth-row station and fourth-row editable
    // pieces, can be rendered at its real stop without mutating rule state.
    for(let y=0;y<level.height;y++) for(let x=0;x<5;x++) {
      const road=roadAt(s,x,y); if(!road)continue;
      const edge=road[1] as RoadState['car']['entry'];
      const gap={...s,status:'gap' as const,car:{x,y,entry:road[0] as RoadState['car']['entry'],edge}};
      const p=roadCarPoint(gap); assert.ok(p.x>=x*100 && p.x<=(x+1)*100 && p.y>=y*100 && p.y<=(y+1)*100);
      drawRoad(canvas().ctx,gap,{previous:s,progress:.5});
    }
    assert.deepEqual(s,before);
  }
});

test('切关旧动画不能把车和伞插值到旧地图，动画进度钳制在有效范围', () => {
  const old={...createRoad(1),owner:'car' as const},s=createRoad(6);
  for(const progress of [-1,0,.5,1,2]) {
    const c=canvas();drawRoad(c.ctx,s,{previous:old,progress});assert.ok(Math.hypot(umbrellaAnchor(c).x-166.2,umbrellaAnchor(c).y-127.4)<1e-8);
  }
});


test('横站出发跨格动画先走原路再沿弯道，五行车辆完整保留且朝向一致', () => {
  const previous = createRoad(4), s: RoadState = {...previous, tiles:{...previous.tiles,I:'WN'},car:{x:2,y:3,entry:'W',edge:null}};
  const expected = [[150,350],[175,350],[200,350],[221.875,346.875],[237.5,337.5]];
  for (const [i,progress] of [0,.25,.5,.75,1].entries()) {
    const c=canvas(); drawRoad(c.ctx,s,{previous,progress});assert.equal(c.cars.length,1);
    assert.deepEqual({x:c.cars[0].x,y:c.cars[0].y},{x:expected[i][0],y:expected[i][1]});
    assert.ok(c.cars[0].angle>=-Math.PI/2 && c.cars[0].angle<=.001);
  }
  const fifth=createRoad(5), c=canvas();drawRoad(c.ctx,fifth);assert.deepEqual(c.cars.map(({x,y})=>[x,y]),[[250,450]]);
  assert.equal(c.clears[0][3],500);
});


test('六关每个真实纸槽均绘制在定义位置，新增下街纸槽不被四行循环漏掉', () => {
  for(let id=1;id<=6;id++) {
    const s=createRoad(id),pads=roadPads(s);
    const filled={...s,tiles:Object.fromEntries(pads.map(p=>[p.id,'NS'])) as RoadState['tiles']},c=canvas();
    drawRoad(c.ctx,filled);
    assert.equal(c.roadSurfaces.length,Array.from({length:roadLevel(s).height},(_,y)=>Array.from({length:5},(_,x)=>roadAt(filled,x,y))).flat().filter(Boolean).length);
    for(const pad of pads)assert.ok(c.roadSurfaces.some(path=>path[0].x===pad.x*100+50 && path[0].y===pad.y*100 && path.at(-1)?.y===(pad.y+1)*100),`level ${id} pad ${pad.id}`);
  }
});


test('六图真实手末独立矩阵观测：静止持伞与成功张伞的杆均穿过手心', () => {
  for(let id=1;id<=6;id++) for(const owner of ['rabbit','grandma'] as const) for(const open of [false,true]) {
    // Both characters can hold the unique umbrella. The return mission keeps
    // rabbit's successful handoff folded; grandma's first delivery opens it.
    const s:RoadState={...createRoad(id),owner,mission:owner==='rabbit'?2:1,status:open?'complete':'ready'};
    const c=canvas();drawRoad(c.ctx,s);assert.equal(c.umbrellas.length,1);
    const hands=c.hands.filter(h=>h.owner===owner);assert.equal(hands.length,1);
    const hand=hands[0].point,[a,b]=c.umbrellas[0];
    // This uses actual transformed arm/shaft paths; no ownerPoint formula is
    // repeated here. Collinearity alone is insufficient: hand must be on rod.
    const vx=b.x-a.x,vy=b.y-a.y,wx=hand.x-a.x,wy=hand.y-a.y;
    assert.ok(Math.abs(vx*wy-vy*wx)<1e-7,`level ${id} ${owner}: rod misses hand`);
    const t=(wx*vx+wy*vy)/(vx*vx+vy*vy);assert.ok(t>=0 && t<=1,`level ${id} ${owner}: hand beyond rod`);
    const [x,y]=roadLevel(s).portraits[owner];
    const actuallyOpen=open&&owner==='grandma';
    const canopyTop=hand.y-(actuallyOpen?33:24)*.8;
    assert.ok(canopyTop>=y*100,`level ${id} ${owner}: canopy crosses cell`);
    assert.ok(hand.x>=x*100 && hand.x<=(x+1)*100);
  }
});


test('240至430宽标准与大字：纸雕随空间放大、实绘手杆仍吻合且人物伞不压字或相邻路', () => {
  const observedWidths:number[]=[];
  for(const width of [240,320,400,430]) for(const large of [false,true]) for(let id=1;id<=6;id++) for(const owner of ['rabbit','grandma'] as const) for(const complete of [false,true]) {
    const s:RoadState={...createRoad(id),owner,mission:owner==='rabbit'?2:1,status:complete?'complete':'ready'};
    const c=canvas();drawRoad(c.ctx,s,{width,large});
    for(const text of c.texts)assert.ok(Math.abs(text.font*width/500-(large?22:18))<1e-9);
    const hand=c.hands.find(h=>h.owner===owner)!.point,[a,b]=c.umbrellas[0];
    const vx=b.x-a.x,vy=b.y-a.y,wx=hand.x-a.x,wy=hand.y-a.y;
    assert.ok(Math.abs(vx*wy-vy*wx)<1e-7);
    assert.ok(wx*vx+wy*vy>=0 && wx*vx+wy*vy<=vx*vx+vy*vy);
    for(const path of c.spritePaths)for(const point of path) {
      const portrait=Object.values(roadLevel(s).portraits).find(([x,y])=>point.x>=x*100 && point.x<=(x+1)*100 && point.y>=y*100 && point.y<=(y+1)*100);
      assert.ok(portrait,`width ${width} level ${id}: sprite left its non-road cell`);
      const label=c.texts.find(t=>t.x===portrait[0]*100+50 && t.text!=='车站')!;
      assert.ok(outsideName(point,label),`width ${width} level ${id}: sprite overlaps label`);
    }
    const [px,py]=roadLevel(s).portraits[owner],label=c.texts.find(t=>t.text===(owner==='rabbit'?'小兔':'奶奶'))!;
    for(const point of c.umbrellas[0])assert.ok(outsideName(point,label) && point.y>=py*100 && point.x>=px*100 && point.x<=(px+1)*100);
    if(id===1 && owner==='rabbit' && !complete && !large) {
      const rabbitPoints=c.spritePaths.flat().filter(p=>p.x<200),span=Math.max(...rabbitPoints.map(p=>p.x))-Math.min(...rabbitPoints.map(p=>p.x));observedWidths.push(span);
    }
  }
  assert.ok(observedWidths[2]>observedWidths[0]*1.45,'wide-board character must visibly grow');
  assert.equal(observedWidths[2],observedWidths[3],'growth is capped before reaching adjacent roads');
});


test('实绘曲线伞面避开眼鼻嘴区域：六关不同手向、最小和宽屏字号均不遮脸', () => {
  function inside(p:Point,poly:Point[]) {
    let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++) {const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;
  }
  for(const width of [240,320,400,430]) for(const large of [false,true]) for(let id=1;id<=6;id++) {
    const s:RoadState={...createRoad(id),owner:'grandma',status:'complete'},c=canvas();drawRoad(c.ctx,s,{width,large});
    assert.equal(c.canopies.length,1);assert.ok(c.canopies[0].length>100,'observe sampled real quadratic silhouette');
    const [x,y]=roadLevel(s).portraits.grandma,label=c.texts.find(t=>t.text==='奶奶')!;
    for(const p of c.canopies[0])assert.ok(p.x>x*100 && p.x<(x+1)*100 && p.y>y*100 && p.y<(y+1)*100 && outsideName(p,label));
    const face=c.facial.filter(p=>p.x>x*100 && p.x<(x+1)*100 && p.y>y*100 && p.y<(y+1)*100);
    assert.ok(face.length>25,'actual transformed eye and mouth detail samples');
    // Include a one-unit margin around every sampled eye/mouth region, rather
    // than declaring visibility from disjoint whole-object bounding boxes.
    for(const p of face)for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])assert.equal(inside({x:p.x+dx,y:p.y+dy},c.canopies[0]),false,`level ${id} width ${width}: canopy covers facial detail`);
  }
});


test('六图实际门口的离散踏脚石和窄门槛朝向真实道路，保持独立且不形成新车道', () => {
  for(let id=1;id<=6;id++) {
    const s=createRoad(id),c=canvas();drawRoad(c.ctx,s,{width:430});assert.equal(c.stones.length,4);assert.equal(c.thresholds.length,2);
    for(const [i,owner] of (['rabbit','grandma'] as const).entries()) {
      const [x,y]=roadLevel(s).portraits[owner],[doorX,doorY]=roadLevel(s)[owner],cx=x*100+50,cy=y*100+50;
      const stones=c.stones.slice(i*2,i*2+2),threshold=c.thresholds[i];
      assert.ok(Math.hypot(stones[0].center.x-stones[1].center.x,stones[0].center.y-stones[1].center.y)>stones[0].rx+stones[1].rx);
      for(const stone of stones) {
        assert.ok(stone.rx*2<26 && stone.ry*2<26);
        assert.ok((stone.center.x-cx)*(doorX-x)+(stone.center.y-cy)*(doorY-y)>0);
        if(doorY<y)assert.ok(stone.center.x-cx>=24 && stone.center.x-cx<=32);
        else if(doorY>y)assert.equal(stone.center.x-cx,34);
        else assert.equal(Math.sign(stone.center.x-cx),Math.sign(doorX-x));
        assert.equal(Math.sign(stone.center.y-cy),Math.sign(doorY-y));
      }
      for(const p of threshold)assert.ok(p.x>x*100 && p.x<(x+1)*100 && p.y>y*100 && p.y<(y+1)*100);
      const lengths=threshold.map((p,j)=>Math.hypot(p.x-threshold[(j+1)%4].x,p.y-threshold[(j+1)%4].y));
      assert.ok(Math.max(...lengths)<26);assert.equal(Math.min(...lengths),3);
    }
  }
});


test('宽屏站牌背景按实绘文字收紧，文字字号与锚点保持一致', () => {
  const spans:number[]=[];
  for(const width of [240,430])for(const large of [false,true]) {
    const c=canvas();drawRoad(c.ctx,createRoad(1),{width,large});assert.equal(c.signPanels.length,1);
    const points=c.signPanels[0],label=c.texts.find(t=>t.text==='车站')!,minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
    assert.ok(label.x-label.font>=minX && label.x+label.font<=maxX);
    assert.equal(label.x,350);assert.equal(label.y,347);assert.ok(Math.abs(label.font*width/500-(large?22:18))<1e-9);
    if(!large)spans.push(maxX-minX);
  }
  assert.ok(spans[1]<spans[0],'wide-board station plate should not dominate the larger character');
});


test('上下门口标记与完整姓名框保持3单位净空：240/430标准大字', () => {
  for(const width of [240,430])for(const large of [false,true])for(let id=1;id<=6;id++) {
    const s=createRoad(id),c=canvas();drawRoad(c.ctx,s,{width,large});
    for(const [i,owner] of (['rabbit','grandma'] as const).entries()) {
      const [x,y]=roadLevel(s).portraits[owner],label=c.texts.find(t=>t.text===(owner==='rabbit'?'小兔':'奶奶'))!;
      assert.ok(label.x-label.font>=x*100 && label.x+label.font<=(x+1)*100 && label.y-label.font/2>=y*100 && label.y+label.font/2<=(y+1)*100);
      if(roadLevel(s)[owner][1]===y)continue;
      const minX=label.x-label.font-3,maxX=label.x+label.font+3,minY=label.y-label.font/2-3,maxY=label.y+label.font/2+3;
      for(const stone of c.stones.slice(i*2,i*2+2)) {
        const ex=Math.hypot(stone.rx*Math.cos(stone.angle),stone.ry*Math.sin(stone.angle)),ey=Math.hypot(stone.rx*Math.sin(stone.angle),stone.ry*Math.cos(stone.angle));
        const dx=Math.max(minX-stone.center.x,0,stone.center.x-maxX),dy=Math.max(minY-stone.center.y,0,stone.center.y-maxY);
        assert.ok((dx/ex)**2+(dy/ey)**2>1,`L${id} ${owner}: stone touches expanded name box`);
      }
      for(const p of c.thresholds[i])assert.ok(outsideName(p,label,3),`L${id} ${owner}: doorstep touches expanded name box`);
      // Lower doorways alone use the upper name row; upper/horizontal doorways
      // retain the established lower row and actual adjacent logical doorway.
      if(roadLevel(s)[owner][1]>y)assert.ok(label.y<y*100+30);
      else assert.equal(label.y,y*100+76);
    }
  }
});


test('所有竖向持伞完整形状避开实绘脸耳，格边/姓名/道路及取送插值端点保持净空', () => {
  const distance=(p:Point,a:Point,b:Point)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
  function inside(p:Point,poly:Point[]) {let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;}
  function minGap(a:Point[],b:Point[],closedA:boolean,closedB:boolean) {
    let gap=Infinity;
    for(const p of a)for(let j=0;j<b.length-(closedB?0:1);j++)gap=Math.min(gap,distance(p,b[j],b[(j+1)%b.length]));
    for(const p of b)for(let j=0;j<a.length-(closedA?0:1);j++)gap=Math.min(gap,distance(p,a[j],a[(j+1)%a.length]));
    return gap;
  }
  for(const width of [240,320,375,430])for(const large of [false,true])for(let id=1;id<=6;id++)for(const owner of ['rabbit','grandma'] as const) {
    const initial=createRoad(id),[px,py]=roadLevel(initial).portraits[owner];if(roadLevel(initial)[owner][1]===py)continue;
    for(const complete of [false,true]) {
      const s:RoadState={...initial,owner,mission:owner==='rabbit'?2:1,status:complete?'complete':'ready'},c=canvas();drawRoad(c.ctx,s,{width,large});
      const label=c.texts.find(t=>t.text===(owner==='rabbit'?'小兔':'奶奶'))!,canopy=c.canopies[0],shaft=c.shafts[0];
      const heads=c.headContours.filter(poly=>poly.every(p=>p.x>px*100&&p.x<(px+1)*100&&p.y>py*100&&p.y<(py+1)*100));
      assert.ok(heads.length>=3,'capture actual face plus ears/hair contours');
      for(const head of heads) {
        assert.ok(!head.some(p=>inside(p,canopy))&&!canopy.some(p=>inside(p,head)),`L${id} ${owner}: full canopy covers head`);
        assert.ok(minGap(head,canopy,true,true)>.6,`L${id} ${owner}: canopy border touches head`);
        assert.ok(!shaft.path.some(p=>inside(p,head))&&minGap(head,shaft.path,true,false)>shaft.radius,`L${id} ${owner}: shaft/hook touches head`);
      }
      for(const [path,radius] of [[canopy,.6],[shaft.path,shaft.radius]] as const)for(const p of path) {
        assert.ok(p.x-radius>=px*100 && p.x+radius<=(px+1)*100 && p.y-radius>=py*100 && p.y+radius<=(py+1)*100,`L${id} ${owner}: umbrella clips cell`);
        assert.ok(outsideName(p,label,radius),`L${id} ${owner}: umbrella overlaps name`);
        assert.equal(roadAt(s,Math.floor(p.x/100),Math.floor(p.y/100)),null);
      }
    }
    // Pickup and return/delivery endpoints use the same observed real hand as
    // static ownership. Mid-transfer shaft passes its interpolated grip; a
    // flying umbrella does not claim to remain in a person's hand mid-flight.
    const held:RoadState={...initial,owner,mission:owner==='rabbit'?2:1,status:'complete'},car:RoadState={...held,owner:'car',status:'pickup'};
    for(const [previous,current] of [[held,car],[car,held]] as const)for(const progress of [0,.65,.8,1]) {
      const c=canvas();drawRoad(c.ctx,current,{previous,progress,width,large});
      const hand=c.hands.find(h=>h.owner===owner)!.point,origin=c.umbrellaOrigins[0],[a,b]=c.umbrellas[0];
      assert.ok(distance(origin,a,b)<1e-8,'actual shaft passes interpolated grip');
      if((previous.owner===owner&&progress<=.65)||(current.owner===owner&&progress===1))assert.ok(Math.hypot(origin.x-hand.x,origin.y-hand.y)<1e-8,'handoff meets actual arm endpoint');
      assert.equal(c.canopies.length,1);assert.equal(c.shafts.length,1);
    }
  }
});


test('纸玩姓名盖低处底座但不盖脸和手，六关折伞/张伞不压字、不越人物格', () => {
 const art=Object.fromEntries(['rabbit','grandma','rabbitHouse','grandmaHouse'].map(k=>[k,{id:k}])) as any;
 for(let id=1;id<=6;id++)for(const width of [240,289.5,290,295,328.75,359,414])for(const large of [false,true])for(const owner of ['rabbit','grandma'] as const)for(const status of ['ready','complete'] as const){
  const s={...createRoad(id),owner,status}, c=canvas();drawRoad(c.ctx,s,{art,width,large});
  assert.equal(c.images.length,4);assert.equal(c.umbrellas.length,1);assert.equal(c.hands.length,0,'no duplicate fallback characters');
  for(const record of c.images){const who=(record.image as any).id.startsWith('rabbit')?'rabbit':'grandma', [x,y]=roadLevel(s).portraits[who]; const label=c.texts.find(t=>t.text===(who==='rabbit'?'小兔':'奶奶'))!;
   const overlay=width/5>=58&&roadLevel(s)[who][1]<=y;
   for(const point of record.points){assert.ok(point.x>=x*100&&point.x<=(x+1)*100&&point.y>=y*100&&point.y<=(y+1)*100);if(!overlay)assert.ok(outsideName(point,label,1),'legacy art stays clear of live name');}
   assert.ok(label.order>record.order,'live name is painted after artwork, never underneath it');
   assert.ok(Math.abs(label.font*width/500-(large?22:18))<1e-8,'live name retains logical font size');
   if(overlay&&(record.image===art.rabbit||record.image===art.grandma)){
    const [tl,tr,,bl]=record.points,at=(u:number,v:number)=>({x:tl.x+(tr.x-tl.x)*u+(bl.x-tl.x)*v,y:tl.y+(tr.y-tl.y)*u+(bl.y-tl.y)*v});
    for(const u of [0,1])for(const v of [0,.55])assert.ok(outsideName(at(u,v),label,1),'upper portrait including face stays clear of name');
    const hand=at(who==='rabbit'?.915:.903,who==='rabbit'?.587:.598);
    assert.ok(outsideName(hand,label,1),'real image hand stays clear of name');
    if(who===owner)assert.ok(Math.hypot(hand.x-c.umbrellaOrigins[0].x,hand.y-c.umbrellaOrigins[0].y)<1e-8,'umbrella is anchored to the transformed image hand');
    const overlap=Math.max(0,bl.y-(label.y-label.font/2));assert.ok(overlap<=(bl.y-tl.y)*.36,'only lower body can be behind the name');
   }
  }
  const [x,y]=roadLevel(s).portraits[owner],label=c.texts.find(t=>t.text===(owner==='rabbit'?'小兔':'奶奶'))!;
  for(const point of c.canopies.flat()){assert.ok(point.x>=x*100&&point.x<=(x+1)*100&&point.y>=y*100&&point.y<=(y+1)*100,`L${id} ${owner} ${width} ${large} umbrella`);assert.ok(outsideName(point,label,1),'umbrella does not cover name');}
  for(const shaft of c.shafts)for(const point of shaft.path){assert.ok(point.x-shaft.radius>=x*100&&point.x+shaft.radius<=(x+1)*100&&point.y-shaft.radius>=y*100&&point.y+shaft.radius<=(y+1)*100,'complete shaft stays in the portrait cell');assert.ok(outsideName(point,label,shaft.radius),'complete shaft avoids name');}
  assert.ok(c.balanced());
 }
});


test('新人物美术的取送交接中间帧只绘一把伞，沿真实车握点与新人物握点插值',()=>{
 const art=Object.fromEntries(['rabbit','grandma','rabbitHouse','grandmaHouse','car'].map(k=>[k,{id:k}])) as any;
 for(let id=1;id<=6;id++)for(const width of [240,359])for(const large of [false,true])for(const owner of ['rabbit','grandma'] as const){
  const a={...createRoad(id),owner:'car' as const},b={...a,owner,status:'complete' as const},start=canvas(),end=canvas();drawRoad(start.ctx,a,{art,width,large});drawRoad(end.ctx,b,{art,width,large});
  const from=umbrellaAnchor(start),to=umbrellaAnchor(end);
  const [tl,tr,,bl]=start.images.find(i=>i.image===art.car)!.points;
  const bed={x:tl.x+(tr.x-tl.x)*66/240+(bl.x-tl.x)*63.5/127,y:tl.y+(tr.y-tl.y)*66/240+(bl.y-tl.y)*63.5/127};
  assert.ok(Math.hypot(from.x-bed.x,from.y-bed.y)<1e-8,'umbrella anchors to the measured PNG bed pixel transformed by the actual draw rectangle');
  for(const progress of [0,.3,.65,.8,1]){const c=canvas();drawRoad(c.ctx,b,{art,width,large,previous:a,progress});const point=umbrellaAnchor(c),t=Math.max(0,Math.min(1,(progress-.65)/.35));assert.ok(Math.hypot(point.x-(from.x+(to.x-from.x)*t),point.y-(from.y+(to.y-from.y)*t))<.001);assert.equal(c.images.length,5);}
 }
});


test('纸玩车辆PNG沿真实道路旋转，六关断口停点与过渡帧完整留在画布',()=>{
 const car={id:'car'},art={car} as any;
 for(let id=1;id<=6;id++){const initial=createRoad(id),l=roadLevel(initial);
  for(let y=0;y<l.height;y++)for(let x=0;x<5;x++){const road=roadAt(initial,x,y);if(!road)continue;
   const previous={...initial,car:{x,y,entry:road[0] as any,edge:null}},s={...previous,status:'gap' as const,car:{...previous.car,edge:road[1] as any}};
   for(const progress of [0,.5,1]){const c=canvas();drawRoad(c.ctx,s,{art,previous,progress});const images=c.images.filter(i=>i.image===car);assert.equal(images.length,1);for(const p of images[0].points)assert.ok(p.x>=0&&p.x<=500&&p.y>=0&&p.y<=l.height*100);}
  }
 }
});


test('六关所有取伞方向及连续归还证书中的PNG车辆与人物同绘，行进/转弯/交接抽样帧不裁切',()=>{
 const certificates=JSON.parse(readFileSync('docs/parent-child/road-delivery-six-levels-certificates-20261022.json','utf8'));
 const art=Object.fromEntries(['rabbit','grandma','rabbitHouse','grandmaHouse','car'].map(k=>[k,{id:k}])) as any;
 let frames=0,transfers=0,diagonal=0,carGripFrames=0;
 function replay(initial:RoadState,actions:RoadAction[]) {
  let state=initial;
  for(const action of actions){const previous=state;state=reduceRoad(state,action);if(action.type!=='step')continue;
   assert.notDeepEqual(state,previous,'certificate step advances the real reducer');
   for(const width of [240,295,328.75,414])for(const large of [false,true])for(const progress of [0,.3,.64,.65,.66,.8,.91,1]){
    const c=canvas();drawRoad(c.ctx,state,{art,width,large,previous,progress});
    assert.equal(c.images.length,5);assert.equal(c.umbrellaOrigins.length,1);assert.ok(c.balanced());
    const car=c.images.find(i=>i.image===art.car)!;const height=roadLevel(state).height*100;
    const [tl,tr,,bl]=car.points;
    if(Math.abs(tr.x-tl.x)>1&&Math.abs(tr.y-tl.y)>1)diagonal++;
    if(previous.owner===state.owner&&state.owner==='car'){
     const grip={x:tl.x+(tr.x-tl.x)*66/240+(bl.x-tl.x)*63.5/127,y:tl.y+(tr.y-tl.y)*66/240+(bl.y-tl.y)*63.5/127};
     assert.ok(Math.hypot(grip.x-c.umbrellaOrigins[0].x,grip.y-c.umbrellaOrigins[0].y)<1e-8,'moving and turning cargo stays on the transformed bed pixel');carGripFrames++;
    }
    for(const p of car.points)assert.ok(p.x>=0&&p.x<=500&&p.y>=0&&p.y<=height,`L${state.level} mission${state.mission} ${JSON.stringify(state.car)} p${progress} car clips canvas`);
    // Convex sprite boxes must be separated along x or y from every portrait.
    const bounds=(ps:Point[])=>({left:Math.min(...ps.map(p=>p.x)),right:Math.max(...ps.map(p=>p.x)),top:Math.min(...ps.map(p=>p.y)),bottom:Math.max(...ps.map(p=>p.y))});
    const cb=bounds(car.points);
    for(const label of c.texts.filter(t=>t.text==='小兔'||t.text==='奶奶'))assert.ok(cb.right<=label.x-label.font||cb.left>=label.x+label.font||cb.bottom<=label.y-label.font/2||cb.top>=label.y+label.font/2,'moving truck does not cover live names');
    for(const person of c.images.filter(i=>i.image===art.rabbit||i.image===art.grandma)) {const pb=bounds(person.points);assert.ok(cb.right<=pb.left||cb.left>=pb.right||cb.bottom<=pb.top||cb.top>=pb.bottom,'moving truck does not cover a person');}
    frames++;
   }
   if(previous.owner!==state.owner)transfers++;
  }
  assert.equal(state.status,'complete');return state;
 }
 for(const level of certificates.levels){
  const finals=level.missions[0].certificates.map((c:{actions:RoadAction[]})=>replay(createRoad(level.definition.id),c.actions));
  for(const continuation of level.continuation)replay(reduceRoad(finals[continuation.firstStrategy],{type:'next'}),continuation.certificate.actions);
 }
 assert.ok(frames>5000);assert.ok(transfers>=48);assert.ok(diagonal>100,'certificate frames include actual oblique turns');assert.ok(carGripFrames>100);
});
