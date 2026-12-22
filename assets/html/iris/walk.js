import { streetMap } from './street-map.js';
import { fictionalSpots } from './live-trail.js';
import { plants, fictionalName } from './plants.js';
import { fieldGuide, collectKeepsakes } from './field-guide.js';
import {metres,reportedArea} from './flora.js';
import { icon } from './illustrations.js';
import { floraFeed, localOnlyEnabled } from './flora-feed.js';
import {setRegionalArea} from './regional.js';
import { listening } from './listening.js';

const habitats = ['Meadow', 'Pond', 'Grove'];

// Preserve the existing practice-bed cooldown IDs in Tester gardens.
function practice(habitat) {
  let hash = 2166136261;
  for (const ch of `bed${habitat}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return { id: `w${(hash >>> 0).toString(36)}`, habitat };
}

function sky(code) {
  if (!Number.isInteger(code)) throw new Error();
  if (code === 45 || code === 48) return 'Mist';
  if (code >= 51 && code <= 99) return 'Rain';
  if (code >= 0 && code <= 3) return 'Clear';
  throw new Error();
}

// Keep safety across route changes and reloads without retaining a GPS fix.
const travelKey='irisexplorer.travel-paused';
let fast=false;
try {fast=sessionStorage.getItem(travelKey)==='on';} catch { /* In-memory only. */ }
function travel(paused) {
  fast=paused;
  try {
    if (paused) sessionStorage.setItem(travelKey,'on');
    else sessionStorage.removeItem(travelKey);
  } catch { /* In-memory only. */ }
}


export function walk(root, api) {
  const {tester}=api;
  const view = document.createElement('div');
  view.className = 'iris-walk panel';
  view.innerHTML = `<style>
    .iris-walk [hidden]{display:none!important}
    .iris-walk .street-window{position:relative;overflow:hidden;height:clamp(300px,60svh,690px);background:#eee;border:1px solid #777777;margin-top:12px}
    .streets img{position:absolute;max-width:none;filter:grayscale(1)}
    .street-window .credits{position:absolute;bottom:0;right:0;background:white;padding:2px 6px;color:#111;font-size:13px}
    .street-window .you,.street-window .uncertainty{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);aspect-ratio:1;border-radius:50%}
    .street-window .you{width:18px;background:black;border:3px solid white;box-shadow:0 0 0 1px black;pointer-events:none;z-index:1}
    .street-window .blips button{position:absolute;left:50%;top:50%;margin:-22px;width:44px;height:44px;padding:0;border-radius:50%;border:0;background:radial-gradient(circle,white 14px,black 15px,white 16px,transparent 18px);font:24px/1 Georgia,serif;color:black;cursor:pointer}
    .street-window #inspect{position:absolute;bottom:32px;right:10px}
    .street-window .stick{bottom:30px}
    .iris-walk button[aria-pressed=true]{background:var(--ink);color:white}
    .street-window .uncertainty{border:1px dashed #111;background:#3d3d3d24}
    .iris-walk [data-records]:not(:empty){border:1px dashed #898989;padding:12px;margin:8px 0}
    .iris-walk .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
    .iris-walk .beds button{flex:1;padding-inline:6px}
    .iris-walk button:disabled{opacity:.55;cursor:default}
    .iris-walk details{border-top:1px solid #8887;padding-top:12px;margin-top:16px;overflow-wrap:anywhere}
    .iris-walk summary{cursor:pointer;margin-bottom:8px}
    .iris-walk a{margin:0;padding:0}
  </style>
  <h2>Wander${tester?' · Tester':''}</h2>
    ${tester?'':'<p class="muted">Start a walk. Tap a blip within 100 m or follow the petals and listen. Stay on public paths.</p>'}
  <p role="status"></p>

  <div data-auto>
    <label><input type="checkbox" data-flora> Auto-discover flora</label>
    <small data-local-mode hidden>Local flora only · Change in Settings</small>
    <label><input type="checkbox" data-keepsakes> Save place keepsakes on GPS walks</label>
    <details data-notice>
      <summary>Live maps share your area and IP with OpenStreetMap and, when enabled, iNaturalist · Details</summary>
      <p>${tester?'Controls uses one location fix. ':''}Walk follows GPS until you stop or hide the page. OpenStreetMap receives your area and IP. Map tiles may be cached.</p>
      <p>Auto-discovery shares your IP and map position rounded to 0.01° with iNaturalist and loads photos automatically. This browser remembers your choice.</p>
      <p>Keepsakes save the IDs of cultural reference points within 5 km in your garden and backups, not your GPS fixes.</p>
      <p>Passenger mode collects quietly. ${tester?'Practice finds are fictional and need no GPS.':''}</p>
    </details>
  </div>
  <div class="row mode-bar"><button type="button" data-manual>${icon('controls')}Controls</button><button type="button" data-start>${icon('walk')}Walk · GPS</button><button type="button" data-stop hidden>Stop</button></div>
  <div data-awake hidden>
    <button type="button" aria-pressed="false">Keep screen awake</button>
    <span role="status"></span>
    <span>Locking or hiding IRIS stops GPS.</span>
  </div>
  <div class="row" data-alternatives><button type="button" data-demo>Kew Gardens · no GPS</button><button type="button" data-private>GPS only · no map</button></div>
  <div data-play>
    <div data-listen hidden>
      <button type="button" aria-pressed="false">♫ Listen</button>
      <input hidden type="range" min="0" max="100" value="40" aria-label="Listening volume">
      <span></span>
    </div>
    <div data-arrival hidden><span role="status"></span><button type="button" aria-label="Dismiss flora notice">×</button></div>
    <div data-map hidden></div>
    <details data-legend><summary>${tester?'Map key & nearby plants':'Map key'}</summary>
      <p class="muted">♫ Local species and ✦ fictional spots chime once per walk when you come within 65 m. Petals drift toward markers within 200 m. ${tester?'Follow petals to focus on one species.':''} Markers are rounded reports, not exact sightings. Keep volume low enough to hear your surroundings.</p>
      ${tester?'<p class="muted">Tap to move · WASD / arrows / stick · E or A to inspect</p>':''}
      <p class="muted">◎ Reported areas · ${tester?'Tap a blip to follow petals · ➤ off-screen · ❀ Groups ·':'Tap within 100 m ·'} <span data-fiction>✦ Fantasy plants ·</span> ○ Saved. Not exact sites.</p>
      <div data-records></div>
    </details>
    <div class="row travel"><label data-passenger><input type="checkbox"> Passenger mode</label>
      <span class="muted">Stay on public paths. Never play while driving.</span></div>
    <div data-daily><h3>Practice finds</h3>
    <div class="row beds"></div></div>
    <div data-queue hidden><h3>Field satchel</h3><p></p><button type="button">View next find</button></div>
    <details><summary>Optional local weather</summary>
      <p>One lookup shares your IP and map position rounded to 0.1° (about 11 km) with Open-Meteo.</p>
      <button type="button" data-sky>Share area with Open-Meteo</button>
      <p>Weather by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0), adapted to game conditions.</p><p data-weather role="status"></p>

    </details>
  </div>`;
  root.append(view);
  const get = selector => view.querySelector(selector);
  const start = get('[data-start]'), stopButton = get('[data-stop]');
  let only=localOnlyEnabled();
  get('[data-demo]').hidden=!tester;
  const safe=()=>!disposed && !fast && !document.hidden && !(session && passenger.checked);
  const fresh=p=>!!p && (session?.manual || Math.abs(Date.now()-p.time)<=20000);
  function reachable(row) {
    const point=session?.fix;
    return safe() && (tester || (fresh(point) && metres(point,reportedArea(row))<=100));
  }
  const currentPoint=()=>session?.fix ?? session?.area;
  const guide = fieldGuide(get('[data-records]'),api.showFlora,tester,reachable,api.notify,currentPoint);
  function spots(point) {
    if (!session || !point || only) return [];
    const last=session.centre;
    if (!last || last.lat!==point.lat || last.lon!==point.lon) {
      session.centre=point;
      session.spots=fictionalSpots(point,api.seed);
    }
    return session.spots.filter(item=>!api.claimed(item.id));
  }
  function encounter({id,habitat,kind},point) {
    return guide.encounter({id,habitat,kind},point,true);
  }
  const map = streetMap(get('[data-map]'), {
    ...api,guide,spots,localOnly:()=>only,
    moved(p) {
      if (!session?.manual) return;
      session.fix=p;
      checkWeather();
      feed.update();
      audio.update();
    },
    find(item) {
      const walk=session;
      const canCollect=()=>safe() && !!walk && session===walk && !only &&
        (tester || (fresh(walk.fix) && walk.fix.error<=40 && metres(walk.fix,item)<=100));
      if (!canCollect()) {
        api.notify('Wait for a fresh walking GPS fix to inspect this star.');
        return;
      }
      api.find({...encounter(item,walk.fix),canCollect});
    }
  });
  const manual = get('[data-manual]');
  const toggle = get('[data-flora]');
  const feed = floraFeed(toggle,get('[data-search]'),guide,()=>{
    const point=currentPoint();
    return safe() && session?.showMap && fresh(point) ? point : null;
  });
  get('[data-enable]').onclick = () => toggle.click();
  const passenger = get('[data-passenger] input'), queue = get('[data-queue]');
  const weather = get('[data-weather]'), records = get('[data-records]');
  const preview=document.createElement('button');
  preview.className='flora-preview';
  preview.hidden=true;
  const release=document.createElement('button');
  release.hidden=true;
  release.textContent='Stop following';
  release.onclick=guide.untrack;
  get('[data-map]').prepend(preview,release);
  let cooldowns=api.claims();
  records.addEventListener('flora-change',()=>{
    cooldowns=api.claims();
    feed.syncStatus();
    if (tester) guide.preview(preview);
    release.hidden=!guide.tracking;
    map.redraw();
    audio.update();
  });
  toggle.addEventListener('change',()=>{
    if (!toggle.checked && only) {
      only=false;
      refresh();
      map.redraw();
      audio.update();
    }
  });
  const bag = [];
  const beds = habitats.map((name, habitat) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `${icon(name.toLowerCase())}<span></span>`;
    button.onclick = () => {if (tester) identify(practice(habitat));};
    get('.beds').append(button);
    return button;
  });
  let day = api.day, session = null, disposed = false;
  let slowSince=null, snapshot=null, pending=null, weatherTimer, fixTimer;
  let message = '';
  const listen=get('[data-listen]');
  const audio=listening(listen,guide,()=>{
    const point=session?.fix;
    if (!point || document.hidden || fast || passenger.checked) return null;
    if (session.manual) return {lat:point.lat,lon:point.lon};
    return Math.abs(Date.now()-point.time)>20000 ? null : point;
  },api.notify,point=>spots(point).filter(row=>metres(point,row)<=150).map(row=>({
    ...row,name:fictionalName(plants[row.kind].name),taxonId:`fiction:${row.kind}`,fictional:true
  })));
  const awake=get('[data-awake]'), wakeButton=awake.querySelector('button');
  const wakeStatus=awake.querySelector('[role=status]');
  let lock=null, requesting=false;
  function resetWake(text='') {
    const old=lock;
    lock=null;
    wakeButton.setAttribute('aria-pressed','false');
    wakeStatus.textContent=text;
    old?.release().catch(()=>{});
  }
  wakeButton.hidden=!navigator.wakeLock?.request;
  wakeButton.onclick=async()=>{
    if (lock) return resetWake();
    if (requesting || !session || session.manual || document.hidden || fast || passenger.checked) return;
    const walk=session;
    requesting=wakeButton.disabled=true;
    try {
      const acquired=await navigator.wakeLock.request('screen');
      if (session!==walk || document.hidden || fast || passenger.checked) {
        await acquired.release();return;
      }
      if (acquired.released) return resetWake('Screen may dim.');
      lock=acquired;
      wakeButton.setAttribute('aria-pressed','true');
      wakeStatus.textContent='Screen awake · uses more battery.';
      acquired.addEventListener('release',()=>{
        if (lock!==acquired) return;
        lock=null;
        resetWake('Screen wake lock ended. Tap to retry.');
      },{once:true});
    } catch {
      if (session===walk) resetWake('Could not keep screen awake.');
    } finally {requesting=wakeButton.disabled=false;}
  };

  function refresh() {
    if (disposed) return;
    if (day !== api.day) {
      day = api.day;

      bag.length = 0;
    }
    const quiet = fast || (session && passenger.checked);
    get('[data-play]').hidden = !!quiet;
    listen.hidden=!session?.showMap || !!quiet;
    if (quiet) audio.stop();
    awake.hidden=!session || session.manual || !!quiet;
    if (quiet && lock) resetWake();
    if (!awake.hidden && wakeButton.hidden) wakeStatus.textContent='Screen wake lock unavailable.';
    get('[data-local-mode]').hidden=!only;
    get('[data-daily]').hidden=!tester || only;
    get('[data-fiction]').hidden=only;
    get('[data-private]').hidden=only;
    if (only && !session) passenger.checked=false;
    get('h2').hidden = !!session;
    get('[data-alternatives]').hidden = !!session;
    get('[data-auto]').hidden = !!quiet || !!(session && !session.showMap);
    get('[data-legend]').hidden = !session?.showMap;
    get('[data-sky]').closest('details').hidden = !session;
    if (session && stopButton.hidden) get('[data-notice]').open=false;
    get('[data-passenger]').hidden = only || !!session?.manual;
    start.hidden = !!quiet && !!session;
        manual.hidden = !tester || start.hidden;
    manual.setAttribute('aria-pressed', !!session?.manual);
    start.setAttribute('aria-pressed', !!session?.showMap && !session.manual);
    manual.disabled = !!session?.manual || fast || passenger.checked;
    start.disabled = !!session?.showMap && !session.manual;
    if (quiet) {
      clearWeather();
      document.querySelector('dialog[open]')?.close();
      map.clear();feed.pause();
    }
    stopButton.hidden = !session;
    const status = fast
      ? 'Travel detected. Play paused. Resume GPS if needed and stay still for a safe reading.'
      : quiet ? 'Passenger mode. Put your screen away. Stop GPS when safely parked to review finds.'
      : session && !session.showMap ? 'GPS only · Choose Walk for local flora.' : message;
    const banner = get('[role=status]');
    if (banner.textContent !== status) banner.textContent = status;
    if (quiet) return;
    beds.forEach((button, i) => {
      button.disabled = api.claimed(practice(i).id);
      const label = habitats[i] + (button.disabled ? ' ✓' : '');
      if (button.lastElementChild.textContent !== label) button.lastElementChild.textContent = label;
    });
    for (let i=bag.length-1;i>=0;i--) if (api.claimed(bag[i].id)) bag.splice(i,1);
    queue.hidden = only || !bag.length;
    if (bag.length) queue.querySelector('p').textContent = `${bag.length} waiting · ${habitats[bag[0].habitat]} next`;
    get('[data-sky]').disabled = !fresh(session?.fix) || !!pending;
  }

  function identify(item) {
    if (!item || !safe() || only) return;
    // Satchel finds were earned earlier, including in passenger mode. No live GPS required.
    if (!api.claimed(item.id)) {
      const find=item.clock ? item : guide.encounter(item,session?.fix,true);
      api.find({...find,canCollect:()=>safe() && !only});
    }
    refresh();
  }
  queue.querySelector('button').onclick = () => identify(bag[0]);
  // Share only the expiry of a walking fix, never its coordinates.
  function walking(until=0) {
    window.dispatchEvent(new CustomEvent('iris-walking',{detail:until}));
  }
  passenger.onchange = ()=>{walking();refresh();};
  // Modal completion may be asynchronous; recheck claims on focus or the next interaction.
  view.addEventListener('pointerover', refresh);
  view.addEventListener('focusin', refresh);

  function position(s, { coords, timestamp }) {
    if (session !== s || s.manual || document.hidden || !Number.isFinite(timestamp) ||
        Math.abs(Date.now() - timestamp) > 20000 || timestamp <= s.lastTime) return;
    s.lastTime = timestamp;
    const p = { lat: coords.latitude, lon: coords.longitude, error: coords.accuracy, time: timestamp };
    const prev = s.fix;
    const valid = [p.lat, p.lon, p.error].every(Number.isFinite) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && p.error >= 0;
    if (valid) setRegionalArea(coords);
    const good = valid && p.error <= 40;
    const seconds = prev ? (timestamp - prev.time) / 1000 : 0;
    // A longer baseline catches travel when frequent fixes overlap and speed is absent.
    const rate = a => a && good ? (metres(a, p) - a.error - p.error) * 1000 / (timestamp - a.time) : 0;
    const speed = Math.max(rate(prev), rate(s.baseline));
    if (good && (!s.baseline || timestamp - s.baseline.time >= 12000)) s.baseline = p;
    if (coords.speed >= 5 || speed >= 5) {
      if (!fast) travel(true);
      slowSince = null;
    }
    clearTimeout(fixTimer);
    fixTimer=setTimeout(()=>{
      if (session!==s || fresh(p)) return;
      s.fix=s.area=s.candidate=s.centre=s.spots=null;
      slowSince=null;
      clearWeather();
      map.clear();feed.pause();audio.update();
      message='Waiting for a fresh GPS fix…';
      refresh();
    },Math.max(0,timestamp+20001-Date.now()));
    if (!good) {
      walking();
      slowSince = s.candidate = s.fix = null;
      checkWeather();
      // Approximate fixes are useful for regional records, never for movement rewards.
      s.area = valid && p.error<=2000 ? p : null;
      if (s.area) feed.update(); else feed.pause();
      message = s.area ? 'Approximate area · waiting for better GPS to collect walking rewards.' : 'Location too imprecise. Try again outdoors.';
      if (valid && s.showMap && !fast && !passenger.checked) map.update(p);
      else map.clear();
      refresh();
      return;
    }
    s.area = null;
    s.fix = p;
    if (fast) {
      if (!prev || seconds > 15 || speed > 1.5 || coords.speed > 1.5) slowSince = null;
      else if (slowSince === null) slowSince = timestamp;
      else if (timestamp - slowSince >= 15000) travel(false);
    }
    if (safe() && get('[data-keepsakes]').checked && (!s.checkedAt || timestamp-s.checkedAt>=5000)) {
      s.checkedAt=timestamp;
      collectKeepsakes({coords,timestamp},api.notify);
    }
    const moving=coords.speed>=.3 || speed>=.3;
    walking(safe() && moving ? timestamp+20000 : 0);
    checkWeather();
    feed.update();
    audio.update();
    message = 'Following GPS';
    if (s.showMap && !fast && !passenger.checked && !map.update(p)) {
      message = 'GPS active · no map coverage at this latitude.';
    }
    refresh();
    // Hands-free modes queue the same marker, never an extra walking reward.
    if (only || (!passenger.checked && (s.showMap || fast))) {
      s.candidate=null;
      return;
    }
    const item=spots(p).find(row=>metres(p,row)<=100 && !bag.some(entry=>entry.id===row.id));
    if (!item || s.candidate?.id!==item.id || timestamp-s.candidate.time>20000) {
      s.candidate=item ? {id:item.id,time:timestamp} : null;
      return;
    }
    if (timestamp-s.candidate.time<3000) return;
    s.candidate=null;
    bag.push(encounter(item,p));
    refresh();
    if (!passenger.checked && !fast) api.notify('A new specimen is waiting in your field satchel.');
  }

  function stop(text = 'Location stopped. Your satchel stays here until you leave.', switching=false) {
    clearTimeout(fixTimer);
    walking();
    audio.endWalk();
    resetWake();
    map.clear(!switching);
    const old = session;
    session = slowSince = null;
    if (old) {
      old.area = old.fix = old.baseline = old.candidate = null;
      old.centre=old.spots=null;
      if (old.watch != null) navigator.geolocation.clearWatch(old.watch);
    }
    clearWeather();
    feed.pause();
    message = text;
    refresh();
  }

  manual.onclick = () => beginManual(session?.fix);
  get('[data-demo]').onclick = () => beginManual({lat:51.4787,lon:-0.2956,error:0});
  function beginManual(origin) {
    if (!tester) return;
    if (disposed || fast || document.hidden) return;
    if (session) stop('',true);
    passenger.checked=false;
    const s = session = {manual:true,showMap:true};
    const locate = p => {
      if (session!==s || document.hidden) return;
      if (!map.update({...p,error:0},true)) return stop('No coverage at this latitude. Try Kew Gardens.');
      s.fix=p;
      feed.update();
      message='';
      refresh();
    };
    if (origin) return locate(origin);
    message='Locating your starting point…'; refresh();
    try {
      navigator.geolocation.getCurrentPosition(({coords})=>locate({lat:coords.latitude,lon:coords.longitude,error:coords.accuracy}),()=>{
        if (session===s) stop('Location unavailable. Allow location or explore Kew Gardens on the live map.');
      },{enableHighAccuracy:true,maximumAge:30000,timeout:15000});
    } catch {stop('Location unavailable. Try Kew Gardens on the live map.');}
  }
  start.onclick = () => begin(true);
  get('[data-private]').onclick = () => begin(false);
  function begin(showMap) {
    if (disposed || document.hidden) return;
    if (session) stop('',true);
    const s = session = { showMap, lastTime: 0 };
    message = 'Waiting for GPS…';
    refresh();
    try {
      s.watch = navigator.geolocation.watchPosition(p => position(s, p), error => {
        if (session !== s) return;
        stop(error.code === 1 ? 'Location permission denied. Allow GPS to walk or choose Tester in Settings.' : 'GPS lost. Try again outdoors.');
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    } catch {
      stop('GPS unavailable. Use HTTPS or localhost and allow location access.');
    }
  };
  stopButton.onclick = () => stop();

  const weatherLifetime=30*60*1000;
  function clearWeather() {
    pending?.controller.abort();
    pending=null;
    clearTimeout(weatherTimer);
    if (snapshot) api.weather(null);
    snapshot=null;
    weather.textContent='';
  }
  function checkWeather() {
    const source=pending?.origin ?? snapshot;
    if (source && (!session?.fix || !safe() || Date.now()>=source.expires ||
        metres(source,session.fix)>5000)) clearWeather();
  }
  async function lookupWeather() {
    if (!fresh(session?.fix) || !safe() || pending) return;
    clearWeather();
    const origin={...session.fix,expires:Date.now()+weatherLifetime};
    const lat = session.fix.lat.toFixed(1), lon = session.fix.lon.toFixed(1);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code`;
    const controller = new AbortController();
    pending={origin,controller};
    const timeout = setTimeout(() => controller.abort(), 12000);
    weather.textContent = 'Looking up…';
    refresh();
    try {
      async function read(address) {
        const response = await fetch(address, {signal:controller.signal,credentials:'omit',
          referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});
        if (!response.ok) throw new Error();
        return response.json();
      }
      const data = await read(url);
      if (pending?.controller!==controller) return;
      if (controller.signal.aborted || !fresh(session?.fix)) {
        weather.textContent='Lookup expired. Wait for a fresh fix and retry.';
        return;
      }
      if (!safe() || Date.now()>=origin.expires || metres(origin,session.fix)>5000) {
        weather.textContent='Location changed. Retry for this area.';
        return;
      }
      const condition = sky(data.current.weather_code);
      weather.textContent = `Live snapshot: ${condition}`;
      snapshot=origin;
      weatherTimer=setTimeout(clearWeather,origin.expires-Date.now());
      api.weather(condition);
    } catch {
      if (pending?.controller!==controller) return;
      weather.textContent = 'Lookup unavailable. You can retry or keep exploring offline.';
    } finally {
      clearTimeout(timeout);
      if (pending?.controller===controller) {
        pending=null;
        refresh();
      }
    }
  }
  get('[data-sky]').onclick = lookupWeather;
  function hide() {
    if (!document.hidden || !session) return;
    stop(session.manual?'Exploration paused while hidden.':'GPS stopped while hidden. Start a walk to resume.');
  }
  function leave() { stop(); }
  function regrown(event) {
    audio.regrown([...guide.audioIds(event.detail),...event.detail]);
    guide.regrown();refresh();
  }
  function syncGarden() {
    const cleared=Object.keys(cooldowns || {}).filter(id=>!api.claimed(id));
    audio.regrown([...guide.audioIds(cleared),...cleared]);
    guide.regrown();refresh();
  }
  window.addEventListener('garden-return',syncGarden);
  window.addEventListener('iris-regrown',regrown);
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('pagehide', leave);
  refresh();
  return () => {
    if (disposed) return;
    disposed = true;
    document.removeEventListener('visibilitychange', hide);
    window.removeEventListener('pagehide', leave);
    window.removeEventListener('iris-regrown',regrown);
    window.removeEventListener('garden-return',syncGarden);
    stop();
    map.destroy();
    view.remove();
  };
}
