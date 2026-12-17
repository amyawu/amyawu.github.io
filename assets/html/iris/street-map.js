import { liveTrail } from './live-trail.js';
import { metres, reportedArea } from './flora.js';


// Standard OpenStreetMap raster tiles, north up, centered on the player.
const size = 256;
const maxLatitude = 85.05112878;

export function streetMap(root, api) {
  root.hidden = true;
  root.innerHTML = `<div class="street-window" role="group" aria-label="Real-world map, north up">
    <div class="streets"></div><div class="uncertainty"></div><div class="you" aria-label="Explorer position"></div>
    <button class="flora-halo" aria-label="Inspect local flora around your explorer" hidden>
      <svg viewBox="-40 -40 80 80" aria-hidden="true">
        ${[[-23,-9,1],[5,-25,.8],[24,-4,1.1],[14,21,.72],[-18,18,.87]].map(([x,y,s],i)=>`<g transform="translate(${x} ${y}) scale(${s})"><path style="animation-delay:-${i*.43}s" d="M0 -11Q1 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11Z"/></g>`).join('')}
      </svg>
    </button>
    <div class="flora-prompt"><button type="button" data-enable>❀ Enable local flora</button><span data-search role="status"></span></div>
    <div class="blips"></div><div class="flora-cells"></div><div class="stick" aria-hidden="true" hidden><i></i></div>
    <svg class="petal-trail" aria-hidden="true" hidden></svg>
    <button class="flora-blip" hidden></button>
    <button class="primary" id="inspect">Inspect</button>
    <a class="credits" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
  </div>
  <div class="row"><button type="button" aria-label="Zoom out">−</button><button type="button" aria-label="Zoom in">+</button><button type="button" data-groups aria-pressed="false" hidden>❀ Groups</button><span class="precision"></span></div>
  <p class="map-error" role="status" hidden>Some map tiles are unavailable. Check your connection. <button type="button">Retry</button></p>`;
  const frame = root.querySelector('.street-window');
  const layer = root.querySelector('.streets');
  const error = root.querySelector('.map-error');
  const cells = root.querySelector('.flora-cells');
  const badges = new Map();
  const halo=root.querySelector('.flora-halo');
  halo.onclick=()=>api.guide.reveal(api.guide.rows.filter(row=>!api.guide.saved(row)));
  const [out, into] = root.querySelectorAll('.row button');
  const retry=error.querySelector('button');
  const groupToggle=root.querySelector('[data-groups]');
  groupToggle.onclick=()=>{
    groupToggle.ariaPressed=String(groupToggle.ariaPressed!=='true');
    render();
  };
  const tiles = new Map();
  let fix = null, zoom = 17, manual = false, timeout;
  const trail = liveTrail(root, api, point => {fix=point; render();});
  function checkTiles() {
    if (!fix || !tiles.size) return;
    const images = [...tiles.values()];
    if (images.some(img=>img.naturalWidth)) {
      clearTimeout(timeout); timeout=null;
    } else if (images.every(img=>img.hidden)) api.offline();
    else timeout ??= setTimeout(api.offline,12000);
  }

  const blip=root.querySelector('.flora-blip');
  const petals=root.querySelector('.petal-trail');
  const streams=new Map();
  // Use the same approximate grid for nearby blips and the active trail.
  function project(row,world) {
    const area=reportedArea(row);
    const mercator=lat=>Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*Math.PI/180));
    const dx=((area.lon-fix.lon+540)%360-180)*world/360;
    const dy=(mercator(fix.lat)-mercator(area.lat))*world/(2*Math.PI);
    return {area,dx,dy};
  }
  function drawTarget(row,point) {
    blip.hidden=!row;

    if (!row) return;
    const {area,dx,dy}=point;
    const cx=frame.clientWidth/2, cy=frame.clientHeight/2;
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    const scale=Math.min(1,(cx-28)/(Math.abs(dx)||1),(cy-(dy<0?82:98))/(Math.abs(dy)||1));
    const distance=metres(fix,area);
    const arrived=distance<65;
    const label=arrived?'In reported area':`≈ ${Math.round(distance/10)*10} m to reported area`;
    const range=root.querySelector('.flora-range');
    if (range && range.textContent!==label) range.textContent=label;
    blip.setAttribute('aria-label',`${row.common||row.name} · ${label}`);
    blip.classList.toggle('edge',!arrived && scale<1);
    blip.classList.toggle('arrived',arrived);
    blip.style.setProperty('--bearing',`${angle}deg`);
    blip.style.left=`${cx+(arrived?0:dx*scale)}px`;
    blip.style.top=`${cy+(arrived?0:dy*scale)}px`;
  }

  // Keep each stream mounted as the player moves so its stagger never restarts.
  function drawPetals(points,width,height) {
    const cx=width/2, cy=height/2, bearings=[], visible=new Set();
    points.sort((a,b)=>Number(a.fictional)-Number(b.fictional) || a.distance-b.distance);
    for (const {dx,dy,area,fictional} of points) {
      const angle=Math.atan2(dy,dx);
      if (bearings.some(other=>Math.cos(angle-other)>.94)) continue;
      const scale=Math.min(1,(cx-24)/(Math.abs(dx)||1),(cy-(dy<0?82:98))/(Math.abs(dy)||1));
      const length=Math.hypot(dx,dy)*scale;
      if (length<44) continue;
      const inset=Math.min(32,length*.32);
      const travel=length-inset-16;
      const key=`${area.lat}/${area.lon}`;
      let stream=streams.get(key);
      if (!stream) {
        stream=document.createElementNS(petals.namespaceURI,'g');
        stream.innerHTML=Array.from({length:6},(_,i)=>`<path style="--lag:${i*.32+bearings.length*.85}s;--step:${(i+1)/7};--lift:${i%2?-1:1}" d="M-6 0Q-3 -6 6 -1Q2 5 -6 0Z"/>`).join('');
        streams.set(key,stream);
        petals.append(stream);
      }
      stream.toggleAttribute('data-fictional',fictional);
      stream.setAttribute('transform',`translate(${cx} ${cy}) rotate(${angle*180/Math.PI}) translate(${inset} 0)`);
      stream.style.setProperty('--travel',`${travel}px`);
      stream.style.setProperty('--curl',`${Math.min(10,travel*.12)}px`);
      bearings.push(angle);
      visible.add(key);
      if (visible.size===3) break;
    }
    for (const [key,stream] of streams) {
      if (!visible.has(key)) {stream.remove();streams.delete(key);}
    }
    petals.toggleAttribute('hidden',!visible.size);
  }

  function drawRecords(world,left,top) {
    const featured=api.tester && api.guide.featured();
    const target=featured && project(featured,world);
    drawTarget(featured,target);
    const here=featured?[featured]:[];
    const nearby=[], directions=[];
    function offerTrail(point,fictional=false) {
      if (!manual && fix.error>40) return;
      const distance=metres(fix,point.area);
      if (distance>10 && distance<=200) directions.push({...point,distance,fictional});
    }
    if (api.guide.tracking && target) offerTrail(target);
    const width=frame.clientWidth, height=frame.clientHeight;
    // The overview stays available even if every record lies outside the viewport.
    const groups=new Map();
    const overview=api.guide.rows;
    groupToggle.hidden=!api.tester || !overview.length;
    const showGroups=groupToggle.ariaPressed==='true';
    halo.hidden=!api.tester || !overview.some(row=>!api.guide.saved(row));
    if (api.tester && overview.length) groups.set('near',{rows:overview});
    for (const row of overview) {
      const point=project(row,world);
      if (!api.guide.tracking) offerTrail(point);
      const {dx,dy,area}=point;
      const x=width/2+dx, y=height/2+dy;
      if (target && dx===target.dx && dy===target.dy) {
        if (row.id!==featured.id) here.push(row);
      } else if (x>=22 && x<=width-22 && y>=22 && y<=height-22 &&
          !(x<195 && y<80) && !(y>height-145 && (x<130 || x>width-130)) &&
          (!target || (Math.hypot(dx,dy)>46 && Math.hypot(dx-target.dx,dy-target.dy)>42))) {
        // Merge overlapping touch targets without moving them off the map grid.
        let group=nearby.find(g=>Math.abs(g.x-x)<54 && Math.abs(g.y-y)<54);
        if (!group) {
          group={x,y,rows:[]};
          nearby.push(group);
          groups.set(`area${area.lat}/${area.lon}`,group);
        }
        group.rows.push(row);
        continue;
      }
      if (!showGroups) continue;
      // Keep compass groups for sites outside the usable map and the active area.
      if (zoom>=16) {
        const east=((row.lon-fix.lon+540)%360-180)*Math.cos(fix.lat*Math.PI/180);
        const sector=Math.round(Math.atan2(east,row.lat-fix.lat)*4/Math.PI);
        const key=`sector${(sector+8)%8}`;
        if (!groups.has(key)) groups.set(key,{angle:sector*Math.PI/4,rows:[]});
        groups.get(key).rows.push(row);
        continue;
      }
      const grid=zoom<13 ? 50 : 200;
      const lat=Math.round(row.lat*grid)/grid, lon=Math.round(row.lon*grid)/grid;
      const key=`${lat}/${lon}`;
      if (!groups.has(key)) groups.set(key,{lat,lon,rows:[]});
      groups.get(key).rows.push(row);
    }
    if (!api.guide.tracking) {
      for (const spot of api.spots(fix)) offerTrail(project(spot,world),true);
    }
    drawPetals(directions,width,height);
    blip.onclick=()=>api.guide.reveal(here);
    // Fan dense sectors into two bunches, keeping each species in only one.
    const radius=Math.min(142,frame.clientWidth*.36,frame.clientHeight*.29);
    for (const [key,group] of [...groups]) {
      if (group.angle===undefined || group.rows.length<4 || radius<120) continue;
      group.rows.sort((a,b)=>a.distance-b.distance);
      const outer=group.rows.splice(Math.ceil(group.rows.length/2));
      groups.set(`${key}-outer`,{rows:outer,angle:group.angle});
      group.inner=true;
    }
    const visible=new Set(), occupied=[{x:width/2,y:height/2}];
    if (featured) occupied.push({x:parseFloat(blip.style.left),y:parseFloat(blip.style.top)});
    for (const [key,group] of groups) {
      const {lat,lon,angle,rows,inner}=group;
      const local=group.x!==undefined;
      let x=12, y=12;
      if (local) {
        x=group.x-22; y=group.y-22;
      } else if (angle!==undefined) {
        const ring=inner?radius-50:radius;
        x=frame.clientWidth/2+ring*Math.sin(angle)-22;
        y=frame.clientHeight/2-ring*Math.cos(angle)-22;
      } else if (key!=='near') {
        x=(lon+180)/360*world-left-20;
        y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*world-top-20;
      }
      if (x<0 || y<0 || x>frame.clientWidth-40 || y>frame.clientHeight-40) continue;
      visible.add(key);
      occupied.push({x:x+22,y:y+22});
      let badge=badges.get(key);
      if (!badge) {
        badge=document.createElement('button');
        if (key==='near') badge.className='flora-overview';
        else badge.style.setProperty('--twinkle-delay', `-${rows[0].id%29/10}s`);
        badges.set(key,badge);cells.append(badge);
      }
      badge.style.left=`${x}px`; badge.style.top=`${y}px`;
      const saved=rows.every(api.guide.saved);
      badge.classList.toggle('area-blip',local);
      badge.classList.toggle('twinkle',key!=='near' && !saved);
      const glyph=saved?'○':'❀';
      badge.classList.toggle('bunch',!local && key!=='near' && rows.length>1 && !saved);
      const label=local?(rows.length>1?String(rows.length):''):
        key==='near'?`${glyph} ${rows.length} · Local flora` : glyph+(rows.length>1?` ${rows.length}`:'');
      if (badge.textContent!==label) badge.textContent=label;
      badge.title=api.tester ? `Historical records · ${rows.slice(0,3).map(r=>r.common||r.name).join(', ')}` : 'Inspect flora marker';
      badge.setAttribute('aria-label',key==='near'?'Browse all local flora':badge.title);
      badge.onclick=()=>api.guide.reveal(rows,Math.max(0,rows.findIndex(row=>!api.guide.saved(row))));
    }
    for (const [key,badge] of badges) {
      if (!visible.has(key)) {badge.remove();badges.delete(key);}
    }
    return {nearby,occupied};
  }
  let zoomChosen=false, awaitingPrecision=false;
  function fitLocalAreas() {
    if (!api.tester || zoomChosen || !api.localOnly() || api.guide.rows.length<3) return;
    const areas=new Map();
    for (const row of api.guide.rows) {
      const {area,dx,dy}=project(row,size*2**zoom);
      areas.set(`${area.lat}/${area.lon}`,{dx,dy});
    }
    if (areas.size<3) return;
    // Fit once, without following the player with repeated zoom changes.
    const halfW=frame.clientWidth/2-30, halfH=frame.clientHeight/2-60;
    const original=zoom;
    for (let level=zoom;level>=13;level--) {
      const factor=2**(original-level);
      const visible=[...areas.values()].filter(({dx,dy})=>Math.abs(dx)<halfW*factor && Math.abs(dy)<halfH*factor);
      if (visible.length>=Math.min(6,areas.size)) {zoom=level;break;}
      if (visible.length>=3) zoom=level;
    }
    zoomChosen=true;
  }
  function render() {
    if (!fix || !frame.clientWidth || !frame.clientHeight) return;
    fitLocalAreas();
    const count = 2 ** zoom;
    const radians = fix.lat * Math.PI / 180;
    // Web Mercator: keep fractional pixels until the viewport is positioned.
    const cx = (fix.lon + 180) / 360 * count * size;
    const cy = (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * count * size;
    const left = Math.round(cx - frame.clientWidth / 2);
    const top = Math.round(cy - frame.clientHeight / 2);
    const metresPerPixel = 40075016.686 * Math.cos(radians) / (size * count);
    const diameter = Math.min(2 * fix.error / metresPerPixel, 2 * Math.hypot(frame.clientWidth, frame.clientHeight));
    root.querySelector('.uncertainty').style.width = `${diameter}px`;
    root.querySelector('.uncertainty').hidden = manual;
    root.querySelector('.precision').textContent = manual ? 'Virtual position' : `GPS accuracy ±${Math.ceil(fix.error)} m`;
    const {nearby,occupied}=drawRecords(count*size,left,top);
    const locals=nearby.length+Number(!blip.hidden);
    const stars=trail.render(metresPerPixel,locals,occupied);
    // Fit a mixed sample before requesting tiles, then respect the player's zoom.
    if (!zoomChosen && !api.localOnly() && locals && (manual || fix.error<=40)) {
      if (stars*3<locals*2 && metresPerPixel<3.2 && zoom>10 && api.spots(fix).length) {
        zoom--;
        return render();
      }
      zoomChosen=true;
    }
    out.disabled = zoom <= 10;
    into.disabled = zoom >= 19;
    const visible = new Set();
    for (let y = Math.max(0, Math.floor(top / size)); y < count && y * size < top + frame.clientHeight; y++) {
      for (let x = Math.floor(left / size); x * size < left + frame.clientWidth; x++) {
        const key = `${zoom}/${(x % count + count) % count}/${y}`;
        visible.add(key);
        let tile = tiles.get(key);
        if (!tile) {
          tile = new Image(size, size);
          tile.alt = '';
          tile.onload = checkTiles;
          tile.onerror = () => {
            if (tiles.get(key) !== tile) return;
            tile.hidden = true;
            error.hidden = false;
            checkTiles();
          };
          tiles.set(key, tile);
          tile.src = `https://tile.openstreetmap.org/${key}.png`;
          layer.append(tile);
        }
        tile.style.left = `${x * size - left}px`;
        tile.style.top = `${y * size - top}px`;
      }
    }
    for (const [key,tile] of tiles) {
      if (!visible.has(key)) {tile.remove(); tiles.delete(key);}
    }
    error.hidden = !layer.querySelector('img[hidden]');
    checkTiles();
  }
  out.onclick = () => { zoomChosen=true; zoom--; render(); };
  into.onclick = () => { zoomChosen=true; zoom++; render(); };
  retry.onclick = () => {
    for (const [key,tile] of tiles) {
      if (tile.hidden) {tile.remove(); tiles.delete(key);}
    }
    render();
  };
  const resize = new ResizeObserver(render);
  resize.observe(frame);
  function clear(reset=true) {
    clearTimeout(timeout); timeout=null;
    zoomChosen=false;
    trail.clear(reset);
    fix = null;
    root.hidden = true;
    halo.hidden=true;
    badges.clear(); cells.replaceChildren();
    streams.clear(); petals.replaceChildren();
    tiles.clear();
    layer.replaceChildren();
  }
  return {
    update(point, controlled=false) {
      if (Math.abs(point.lat) > maxLatitude) {clear(); return false;}
      const entering=!fix || (awaitingPrecision && point.error<=40);
      manual=controlled;
      trail.set(point,manual);
      fix = point;
      root.hidden = false;
      if (entering) {
        // Tester keeps its overview and group layout across GPS accuracy changes.
        awaitingPrecision=!api.tester && point.error>40;
        if (!zoomChosen) {
          const resolution=40075016.686/size*Math.cos(point.lat*Math.PI/180);
          const level=Math.max(10,Math.min(17,Math.floor(Math.log2(100*resolution/Math.max(1,point.error)))));
          zoom=trail.initialZoom(level,resolution);
        }
      }
      render();
      return true;
    },
    clear,redraw:render,
    destroy() {resize.disconnect();clear();}
  };
}
