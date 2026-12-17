import {metres,reportedArea} from './flora.js';

// Keep the original 445 m grid and cooldown IDs. Fill its gaps with a
// staggered 222 m grid, independent of zoom, network access or local reports.
export function fictionalSpots(point,seed) {
  const rows=[];
  const phase=seed & 3;
  const centre=Math.round((point.lat*1000-phase)/4);
  for (let y=centre-3;y<=centre+3;y++) {
    const lat=(4*y+phase)/1000;
    if (Math.abs(lat)>89.999) continue;
    const count=Math.max(1,Math.round(90000*Math.cos(lat*rad)));
    const column=Math.round(point.lon*count/360);
    for (let i=column-3;i<=column+3;i++) {
      const x=(i+count)%count;
      let h=2166136261;
      for (const ch of `${seed}:${y}:${x}`) h=Math.imul(h^ch.charCodeAt(0),16777619);
      h=Math.imul(h^(h>>>16),0x7feb352d);
      h=Math.imul(h^(h>>>15),0x846ca68b);
      h=(h^(h>>>16))>>>0;
      const area=reportedArea({lat:lat+(h%3-1)/1000,lon:wrap((x+((h>>>8)%3-1)/4)*360/count)});
      if (metres(point,area)>1160) continue;
      const kind=(h>>>16)%6;
      rows.push({...area,id:'wf'+h.toString(36),habitat:kind>>1,kind});
    }
  }
  const spots=rows.filter(row=>metres(point,row)<=1000);
  const middle=Math.round(point.lat*500);
  for (let y=middle-5;y<=middle+5;y++) {
    const lat=y/500;
    if (Math.abs(lat)>=90) continue;
    const count=Math.max(1,Math.round(180000*Math.cos(lat*rad)));
    const column=Math.round(point.lon*count/360);
    for (let i=column-5;i<=column+5;i++) {
      const x=(i+count)%count;
      const area=reportedArea({lat,lon:wrap((x+((y+phase)&1)/2)*360/count)});
      if (metres(point,area)>1000 || rows.some(row=>Math.abs(row.lat-area.lat)<.002 && metres(row,area)<150)) continue;
      let h=2166136261;
      for (const ch of `${seed}:gap:${y}:${x}`) h=Math.imul(h^ch.charCodeAt(0),16777619);
      h=(h^(h>>>16))>>>0;
      const kind=h%6;
      spots.push({...area,id:'wfgap'+h.toString(36),habitat:kind>>1,kind});
    }
  }
  return spots.sort((a,b)=>metres(point,a)-metres(point,b));
}
const metresPerDegree = 40075016.686 / 360;
const rad = Math.PI / 180;
const wrap = lon => (lon + 540) % 360 - 180;

export function liveTrail(root, api, show) {
  const layer = root.querySelector('.blips');
  const frame = root.querySelector('.street-window');
  const inspect = root.querySelector('#inspect');
  const markers = new Map();
  let point, manual, target, closest, scale, lastClaims;
  let localCount=0, occupied=[];
  const offsets=[[0,0],[46,0],[-46,0],[0,46],[0,-46]];

  function inspectStar(item) {
    api.find(item);
  }

  function usable(x,y) {
    const w=frame.clientWidth, h=frame.clientHeight;
    return x>=22 && x<=w-22 && y>=22 && y<=h-22 && !(x<195 && y<80) &&
      !(y>h-145 && (x<130 || x>w-130));
  }
  function placement(item,resolution) {
    const east=wrap(item.lon-point.lon)*Math.cos(point.lat*rad)*metresPerDegree;
    const south=(point.lat-item.lat)*metresPerDegree;
    const w=frame.clientWidth, h=frame.clientHeight;
    const x=w/2+east/resolution, y=h/2+south/resolution;
    if (!usable(x,y)) return null;
    return {east,south,x,y};
  }

  function draw() {
    if (!point || !scale) return;
    if (api.localOnly()) {
      if (target?.item) target=null;
      closest=null;
      if (markers.size) {markers.clear();layer.replaceChildren();}
      lastClaims=api.claims();
      inspect.disabled=!api.guide.rows.length;
      return;
    }
    const visible = new Set(), placed=[...occupied];
    // F / (F + L) ≈ 45%. Never hide a reachable spot just to meet the quota.
    const limit=localCount ? Math.round(localCount*9/11) : Infinity;
    closest = null;
    for (const item of api.spots(point)) {
      const {id}=item;
      const d=metres(point,item);
      if (!closest && d<=100) closest=item;
      if (d>100 && visible.size>=limit) break;
      const position=placement(item,scale);
      if (!position) continue;
      // Fan coincident targets apart without moving their collection coordinates.
      const offset=offsets.find(([dx,dy])=>{
        const x=position.x+dx,y=position.y+dy;
        return usable(x,y) &&
          !placed.some(p=>Math.abs(p.x-x)<44 && Math.abs(p.y-y)<44);
      });
      if (!offset) continue;
      const [dx,dy]=offset;
      placed.push({x:position.x+dx,y:position.y+dy});
      const {east,south}=position;
      visible.add(id);
      let el = markers.get(id);
      if (!el) {
        el = document.createElement('button');
        el.type='button';
        el.textContent='✦';
        el.setAttribute('aria-label','✦ Fictional folklore plant');
        el.onclick = e => {
          e.stopPropagation();
          if (metres(point,item)<=100) inspectStar(item);
          else if (manual) target={x:el.east,y:el.south,item};
          else api.notify('Walk within 100 m of the fictional seed.');
        };
        markers.set(id,el); layer.append(el);
      }
      el.east=east; el.south=south;
      el.classList.toggle('offset',!!(dx || dy));
      el.style.setProperty('--pin-angle',`${Math.atan2(-dy,-dx)}rad`);
      el.style.transform=`translate(${east/scale+dx}px,${south/scale+dy}px)`;
    }
    for (const [id,el] of markers) if (!visible.has(id)) {el.remove();markers.delete(id);}
    lastClaims = api.claims();
    inspect.disabled=!closest && !api.guide.rows.length;
  }
  frame.onclick = event => {
    if (!manual || event.target.closest('button,a,.stick')) return;
    const rect=frame.getBoundingClientRect();
    target={x:(event.clientX-rect.left-rect.width/2)*scale,y:(event.clientY-rect.top-rect.height/2)*scale};
  };
  const driver = {
    nearby:()=>!!closest || api.guide.rows.length>0,
    inspect() {
      if (closest && !api.guide.tracking && !api.guide.rows.some(row=>metres(point,reportedArea(row))<=100)) inspectStar(closest);
      else api.guide.inspect();
    },
    update(dt,x,y) {
      if (lastClaims!==api.claims()) draw();
      if (!manual || !point || !scale) return;
      if (x || y) target=null;
      if (!target && !x && !y) return;
      const speed=Math.min(.08,dt)*Math.max(5,Math.min(32,scale*65));
      let arrived;
      if (target) {
        const f=Math.min(1,speed/(Math.hypot(target.x,target.y)||1));
        x=target.x*f; y=target.y*f;
        target.x-=x; target.y-=y;
        if (f===1) {arrived=target.item;target=null;}
      } else {
        const factor=speed/Math.max(1,Math.hypot(x,y));
        x*=factor; y*=factor;
      }
      point={lat:Math.max(-85,Math.min(85,point.lat-y/metresPerDegree)),lon:wrap(point.lon+x/(metresPerDegree*Math.cos(point.lat*rad))),error:0};
      api.moved(point);
      show(point);
      if (arrived && !api.claimed(arrived.id)) inspectStar(arrived);
    }
  };
  inspect.onclick=driver.inspect;
  return {
    set(p,controlled) {
      point=p; manual=controlled; target=closest=null;

      root.querySelector('.stick').hidden=!manual;
      api.controls(driver,manual?root.querySelector('.stick'):null);
    },
    initialZoom(level,resolution) {
      const spots=api.spots(point);
      if (!spots.length) return level;
      // Fit one folklore spot on entry without moving the player or overriding manual zoom.
      while (level>10 && !spots.some(item=>placement(item,resolution/2**level))) level--;
      return level;
    },
    render(metresPerPixel,count,obstacles) {
      scale=metresPerPixel;localCount=count;occupied=obstacles;draw();
      return markers.size;
    },
    clear() {
      point=target=closest=null;
      markers.clear();layer.replaceChildren();api.controls(null);
    }
  };
}
