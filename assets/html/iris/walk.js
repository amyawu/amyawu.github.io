import { streetMap } from './street-map.js';
import { fieldGuide } from './field-guide.js';
import {metres,reportedArea} from './flora.js';
import { icon } from './illustrations.js';
import { floraFeed } from './flora-feed.js';
import {setRegionalArea} from './regional.js';
import { listening } from './listening.js';

const habitats = ['Meadow', 'Pond', 'Grove'];
const radians = Math.PI / 180;

function distance(a, b) {
  const lat = (a.lat - b.lat) * radians;
  const lon = (a.lon - b.lon) * radians;
  const x = Math.sin(lat / 2), y = Math.sin(lon / 2);
  const h = x * x + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * y * y;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Daily slots, not hashes of GPS cells: even a small search area stays private.
function specimen(day, slot, habitat) {
  let hash = 2166136261;
  for (const ch of (slot.startsWith('bed')?slot:`${day}:${slot}`)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return { id: `w${(hash >>> 0).toString(36)}`, habitat: habitat ?? (hash >>> 0) % 3 };
}

function sky(code) {
  if (!Number.isInteger(code)) throw new Error();
  if (code === 45 || code === 48) return 'Mist';
  if (code >= 51 && code <= 99) return 'Rain';
  if (code >= 0 && code <= 3) return 'Clear';
  throw new Error();
}

const onlyKey='irisexplorer.local-only.v1';
export function localOnlyEnabled() {
  try {return localStorage.getItem(onlyKey)==='on';} catch {return false;}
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
    .street-window .blips span{position:absolute;left:50%;top:50%;margin:-13px;width:26px;height:26px;border-radius:50%;border:1px solid;background:white;text-align:center;cursor:pointer}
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
    ${tester?'':'<p class="muted">Enable local flora and start a walk. Tap a blip within 100 m or follow the petals and listen. Stay on public paths.</p>'}
  <p role="status"></p>

  <div data-auto><label><input type="checkbox" data-only> ❀ Local flora only</label>
    <label><input type="checkbox" data-flora> Auto-discover flora</label>
    <details data-notice>
      <summary>Maps & flora share your area and IP · Details</summary>
      <p>${tester?'Controls uses one location fix. ':''}Walk follows GPS until you stop or hide the page. OpenStreetMap receives your area and IP. Map tiles may be cached.</p>
      <p>Either flora option shares your IP and map position rounded to 0.01° with iNaturalist and loads photos automatically. This browser remembers your choice.</p>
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
      <p class="muted">♫ Each species chimes once per walk when you come within 65 m. Petals drift toward reports within 200 m. ${tester?'Follow petals to focus on one species.':''} Markers are rounded reports, not exact sightings. Keep volume low enough to hear your surroundings.</p>
      ${tester?'<p class="muted">Tap to move · WASD / arrows / stick · E or A to inspect</p>':''}
      <p class="muted">◎ Reported areas · ${tester?'Tap a blip to follow petals · ➤ off-screen · ❀ Groups ·':'Tap within 100 m ·'} <span data-fiction>✦ Fictional seeds ·</span> ○ Saved. Not exact sites.</p>
      <div data-records></div>
    </details>
    <div class="row travel"><label data-passenger><input type="checkbox"> Passenger mode</label>
      <span class="muted">Stay on public paths. Never play while driving.</span></div>
    <div data-daily><h3>Practice finds</h3>
    <div class="row beds"></div></div>
    <div data-queue hidden><h3>Field satchel</h3><p></p><button type="button">Identify next</button></div>
    <details><summary>Optional local weather</summary>
      <p>One lookup shares your IP and map position rounded to 0.1° (about 11 km) with Open-Meteo.</p>
      <button type="button" data-sky>Share area with Open-Meteo</button>
      <p>Weather by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0), adapted to game conditions.</p><p data-weather role="status"></p>

    </details>
  </div>`;
  root.append(view);
  const get = selector => view.querySelector(selector);
  const start = get('[data-start]'), stopButton = get('[data-stop]');
  const only=get('[data-only]');
  get('[data-demo]').hidden=!tester;
  function reachable(row) {
    if (tester) return true;
    const point=session?.fix;
    return !!point && !fast && !passenger.checked && !document.hidden &&
      Math.abs(Date.now()-point.time)<=20000 && metres(point,reportedArea(row))<=100;
  }
  const guide = fieldGuide(get('[data-records]'),api.showFlora,tester,reachable,api.notify);
  const map = streetMap(get('[data-map]'), {
    ...api,guide,localOnly:()=>only.checked,
    moved(p) {
      if (!session?.manual) return;
      session.fix=p;
      feed.update();
      audio.update();
    },
    find(item) {api.find(guide.encounter(item,session?.fix));}
  });
  const manual = get('[data-manual]');
  const toggle = get('[data-flora]');
  const feed = floraFeed(toggle,get('[data-search]'),guide,()=>
    !disposed && !fast && !passenger.checked && session?.showMap ? session.fix ?? session.area : null);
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
  records.addEventListener('flora-change',()=>{
    if (tester) guide.preview(preview);
    release.hidden=!guide.tracking;
    map.redraw();
    audio.update();
  });
  only.checked=toggle.checked && localOnlyEnabled();
  function changeMode() {
    try {localStorage.setItem(onlyKey,only.checked?'on':'off');} catch { /* This visit only. */ }
    if (only.checked && !toggle.checked) toggle.click();
    if (session) session.candidate=null;
    refresh();
    map.redraw();
  }
  only.onchange=changeMode;
  toggle.addEventListener('change',()=>{
    if (!toggle.checked) {only.checked=false;changeMode();}
  });
  const pending = new Map(), bag = [];
  const beds = habitats.map((name, habitat) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `${icon(name.toLowerCase())}<span></span>`;
    button.onclick = () => identify(specimen(api.day, `bed${habitat}`, habitat));
    get('.beds').append(button);
    return button;
  });
  let day = api.day, slot = 0, session = null, disposed = false;
  let fast = false, slowSince = null, live = false;
  let message = '';
  const listen=get('[data-listen]');
  const audio=listening(listen,guide,()=>{
    const point=session?.fix;
    if (!point || document.hidden || fast || passenger.checked) return null;
    if (session.manual) return {lat:point.lat,lon:point.lon};
    return Math.abs(Date.now()-point.time)>20000 ? null : point;
  },api.notify);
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
      slot = 0;
      bag.length = 0;
    }
    const quiet = fast || (session && passenger.checked);
    get('[data-play]').hidden = !!quiet;
    listen.hidden=!session?.showMap || !!quiet;
    if (quiet) audio.stop();
    awake.hidden=!session || session.manual || !!quiet;
    if (quiet && lock) resetWake();
    if (!awake.hidden && wakeButton.hidden) wakeStatus.textContent='Screen wake lock unavailable.';
    get('[data-daily]').hidden=!tester || only.checked;
    get('[data-fiction]').hidden=only.checked;
    get('[data-private]').hidden=only.checked;
    if (only.checked && !session) passenger.checked=false;
    get('h2').hidden = !!session;
    get('[data-alternatives]').hidden = !!session;
    get('[data-auto]').hidden = !!quiet || !!(session && !session.showMap);
    get('[data-legend]').hidden = !session?.showMap;
    get('[data-sky]').closest('details').hidden = !session;
    if (session && stopButton.hidden) get('[data-notice]').open=false;
    get('[data-passenger]').hidden = only.checked || !!session?.manual;
    start.hidden = !!quiet && !!session;
        manual.hidden = !tester || start.hidden;
    manual.setAttribute('aria-pressed', !!session?.manual);
    start.setAttribute('aria-pressed', !!session?.showMap && !session.manual);
    manual.disabled = !!session?.manual || fast || passenger.checked;
    start.disabled = !!session?.showMap && !session.manual;
    if (quiet) {map.clear();feed.pause();}
    stopButton.hidden = !session;
    const status = fast
      ? 'Travel detected. Play paused. Resume GPS if needed and stay still for a safe reading.'
      : quiet ? 'Passenger mode. Put your screen away. Stop GPS when safely parked to review finds.'
      : session && !session.showMap ? 'GPS only · Choose Walk for local flora.' : message;
    const banner = get('[role=status]');
    if (banner.textContent !== status) banner.textContent = status;
    if (quiet) return;
    beds.forEach((button, i) => {
      button.disabled = api.claimed(specimen(day, `bed${i}`, i).id);
      const label = habitats[i] + (button.disabled ? ' ✓' : '');
      if (button.lastElementChild.textContent !== label) button.lastElementChild.textContent = label;
    });
    while (bag.length && api.claimed(bag[0].id)) bag.shift();
    queue.hidden = only.checked || !bag.length;
    if (bag.length) queue.querySelector('p').textContent = `${bag.length} waiting · ${habitats[bag[0].habitat]} next`;
    get('[data-sky]').disabled = !session?.fix || pending.has(get('[data-sky]'));
  }

  function identify(item) {
    if (!item || disposed || document.hidden || fast || (session && passenger.checked)) return;
    if (!api.claimed(item.id)) api.find(item.clock ? item : guide.encounter(item,session?.fix,true));
    refresh();
  }
  queue.querySelector('button').onclick = () => identify(bag[0]);
  passenger.onchange = refresh;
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
    const rate = a => a && good ? (distance(a, p) - a.error - p.error) * 1000 / (timestamp - a.time) : 0;
    const speed = Math.max(rate(prev), rate(s.baseline));
    if (good && (!s.baseline || timestamp - s.baseline.time >= 12000)) s.baseline = p;
    if (coords.speed >= 5 || speed >= 5) {
      fast = true;
      slowSince = null;
    }
    if (!good) {
      slowSince = s.candidate = s.fix = null;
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
      else if (timestamp - slowSince >= 15000) fast = false;
    }
    feed.update();
    audio.update();
    message = 'Following GPS';
    if (s.showMap && !fast && !passenger.checked && !map.update(p)) {
      message = 'GPS active · no map coverage at this latitude.';
    }
    refresh();
    if (only.checked || (fast && !passenger.checked)) {
      s.candidate = null;
      return;
    }
    // Compare against accepted areas, never accumulate noisy step lengths.
    if (s.areas.some(a => distance(a, p) < 150 + a.error + p.error)) {
      s.candidate = null;
      return;
    }
    if (!s.candidate || distance(s.candidate, p) > (passenger.checked ? 500 : 70)) {
      s.candidate = p;
      return;
    }
    if (timestamp - s.candidate.time < 3000 || timestamp - s.awarded < 30000) return;
    s.candidate = null;
    s.areas.push(p);
    s.awarded = timestamp;
    // Use a coarse cell only to choose a fictional habitat; never save the cell.
    const habitat = Math.abs(Math.floor(p.lat*100)*31 + Math.floor(p.lon*100)) % 3;
    let item;
    do { item = specimen(day, `walk${slot++}`, habitat); } while (api.claimed(item.id));
    bag.push(guide.encounter(item,p));
    refresh();
    if (!passenger.checked && !fast) api.notify('A new specimen is waiting in your field satchel.');
  }

  function stop(text = 'Location stopped. Your satchel stays here until you leave.', switching=false) {
    audio.endWalk();
    resetWake();
    map.clear(!switching);
    const old = session;
    session = slowSince = null;
    if (old) {
      old.area = old.fix = old.baseline = old.candidate = null;
      old.areas.length = 0;
      if (old.watch != null) navigator.geolocation.clearWatch(old.watch);
    }
    for (const controller of pending.values()) controller.abort();
    pending.clear();
    weather.textContent = '';
    feed.pause();
    if (live) api.weather(null);
    live = false;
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
    const s = session = {manual:true,showMap:true,areas:[]};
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
    const s = session = { showMap, areas: [], lastTime: 0, awarded: 0 };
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

  async function lookupWeather(button) {
    if (!session?.fix || document.hidden || fast || passenger.checked || pending.has(button)) return;
    const lat = session.fix.lat.toFixed(1), lon = session.fix.lon.toFixed(1);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code`; 
    const controller = new AbortController();
    pending.set(button, controller);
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
      if (pending.get(button) !== controller || controller.signal.aborted) return;
      const condition = sky(data.current.weather_code);
      weather.textContent = `Live snapshot: ${condition}`;
      live = true;
      api.weather(condition);
    } catch {
      if (pending.get(button) !== controller) return;
      weather.textContent = 'Lookup unavailable. You can retry or keep exploring offline.';
      if (live) {
        live = false;
        api.weather(null);
      }
    } finally {
      clearTimeout(timeout);
      if (pending.get(button) === controller) {
        pending.delete(button);
        refresh();
      }
    }
  }
  get('[data-sky]').onclick = event => lookupWeather(event.currentTarget);
  function hide() {
    if (!document.hidden || !session) return;
    stop(session.manual?'Exploration paused while hidden.':'GPS stopped while hidden. Start a walk to resume.');
  }
  function leave() { stop(); }
  function regrown(event) {
    audio.regrown(event.detail);
    guide.regrown();refresh();
  }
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
    stop();
    map.destroy();
    view.remove();
  };
}
