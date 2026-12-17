// Both movement modes share an in-memory trail. Only opaque discovery IDs leave it.
const metresPerDegree = 40075016.686 / 360;
const rad = Math.PI / 180;
const wrap = lon => (lon + 540) % 360 - 180;

export function liveTrail(root, api, show) {
  const layer = root.querySelector('.blips');
  const frame = root.querySelector('.street-window');
  const inspect = root.querySelector('#inspect');
  const markers = new Map();
  let anchor, point, manual, target, closest, scale, lastClaims;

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
    const dy = ((manual?anchor.lat:0)-point.lat)*metresPerDegree;
    const eastScale = Math.cos(point.lat*rad)*metresPerDegree;
    const visible = new Set();
    closest = null;
    let range = 22;
    // Bound marker density independently of zoom level.
    // GPS rows have fixed centres regardless of where a walk starts. Tester walks
    // keep a nearby starting star and a separate set of discovery IDs.
    for (let y=Math.round(dy/70)-3; y<=Math.round(dy/70)+3; y++) {
      const rowScale=manual?anchor.east:metresPerDegree*Math.cos(y*70/metresPerDegree*rad);
      const dx=wrap(point.lon-(manual?anchor.lon:0))*rowScale;
      for (let x=Math.round(dx/70)-3; x<=Math.round(dx/70)+3; x++) {
        let seed = 2166136261;
        for (const ch of `${api.seed}:${manual}:${x}:${y}`) seed = Math.imul(seed ^ ch.charCodeAt(0),16777619);
        seed >>>= 0;
        const id = 'wm'+seed.toString(36);
        if (api.claimed(id)) continue;
        const east = (x*70+seed%27-13-dx)*eastScale/rowScale;
        const south = y*70+(seed>>>8)%27-13-dy;
        const d = Math.hypot(east,south);
        const item = {id,habitat:seed%3};
        if (d<=range) {range=d; closest=item;}
        if (Math.abs(east/scale)>frame.clientWidth/2 || Math.abs(south/scale)>frame.clientHeight/2) continue;
        if (scale>3 && d>22) continue;
        visible.add(id);
        let el = markers.get(id);
        if (!el) {
          el = document.createElement('span');
          el.textContent='✦';
          el.onclick = e => {
            e.stopPropagation();
            if (Math.hypot(el.east,el.south)<=22) api.find(item);
            else if (manual) target={x:el.east,y:el.south,item};
            else api.notify('Out of reach. Walk closer to the seed.');
          };
          markers.set(id,el); layer.append(el);
        }
        el.east=east; el.south=south;
        el.style.transform=`translate(${east/scale}px,${south/scale}px)`;
      }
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
      if (closest) api.find(closest);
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
      if (arrived && !api.claimed(arrived.id)) api.find(arrived);
    }
  };
  inspect.onclick=driver.inspect;
  return {
    set(p,controlled) {
      point=p; manual=controlled; target=null;
      if (!anchor) anchor={...p,east:metresPerDegree*Math.cos(p.lat*rad)};
      root.querySelector('.stick').hidden=!manual;
      api.controls(driver,manual?root.querySelector('.stick'):null);
    },
    render(metresPerPixel) {scale=metresPerPixel;draw();},
    clear(reset) {
      point=target=closest=null;
      if (reset) anchor=null;
      markers.clear();layer.replaceChildren();api.controls(null);
    }
  };
}
