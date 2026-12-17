import {fieldTime, metres} from './flora.js';

const autoKey='irisexplorer.auto-flora.v1';
const onlyKey='irisexplorer.local-only.v1';
const preferences=new Map();
function enabled(key, fallback) {
  if (preferences.has(key)) return preferences.get(key)==='on';
  try {return (localStorage.getItem(key) ?? fallback)==='on';}
  catch {return fallback==='on';}
}
function remember(key,value) {
  const setting=value?'on':'off';
  try {localStorage.setItem(key,setting);preferences.delete(key);}
  catch {preferences.set(key,setting);}
}
export const localOnlyEnabled=()=>enabled(onlyKey,'off') && enabled(autoKey,'on');
export function setLocalOnly(value) {
  if (value) remember(autoKey,true);
  remember(onlyKey,value);
}

// Never persist a search centre or the observations returned for it.
export function floraFeed(toggle, status, guide, currentPoint) {
  toggle.checked=enabled(autoKey,'on');
  let centre, request, timer, expiryTimer, expires=0, retryAt = 0, nextSearch = 0;
  let finalSample=false;
  const lifetime=30*60*1000;
  const range = 250;
  const area = p => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;

  function syncStatus() {
    if (!expires) return;
    if (guide.rows.length) {
      status.textContent='';
      return;
    }
    if (!centre) return;
    status.textContent=!finalSample ? '❀ Checking seasonal records…' :
      guide.hasReports ? '❀ Local flora regrowing' : '❀ No public matches within 5 km';
  }
  function pause(renewing=false) {
    clearTimeout(timer);
    clearTimeout(expiryTimer);
    expires=0;
    timer = null;
    request?.abort();
    request = centre = null;
    status.textContent = toggle.checked ? '❀ Waiting for a location fix…' : '';
    guide.clear(renewing);
  }
  function schedule(delay) {
    if (!timer) timer = setTimeout(() => {timer=null; update();},delay);
  }
  function update() {
    if (expires && Date.now()>=expires) pause(true);
    const point = currentPoint();
    if (!toggle.checked || !point || document.hidden) return;
    if (centre) {
      const moved=metres(centre,point);
      if (moved<range || area(centre)===area(point)) {
        guide.refresh(point);
        return;
      }
      // Keep the old sample visible while fetching the adjacent area.
      if (moved>1500) pause();
      else {
        guide.refresh(point);
        if (request) {schedule(1500);return;}
      }
    }
    // A failed search can leave a usable partial sample during retry backoff.
    if (!centre && expires) guide.refresh(point);
    const delay = Math.max(nextSearch,retryAt) - Date.now();
    if (delay>0) {
      if (!guide.rows.length && !status.textContent) status.textContent='❀ Updating local flora…';
      schedule(delay);
      return;
    }
    search(point);
  }
  async function search(point) {
    centre=point;
    nextSearch=Date.now()+15000;
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    if (!guide.rows.length) status.textContent='❀ Finding local flora…';
    const url = new URL('https://api.inaturalist.org/v1/observations');
    url.search = new URLSearchParams({lat:point.lat.toFixed(2),lng:point.lon.toFixed(2),radius:2,
      iconic_taxa:'Plantae',quality_grade:'research',captive:false,geo:true,rank:'species',per_page:100,order_by:'observed_on'});
    async function sample() {
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});
      if (!response.ok) throw Error(`iNaturalist error ${response.status}`);
      const data=await response.json();
      controller.signal.throwIfAborted();
      if (!Array.isArray(data.results)) throw Error('Invalid observations');
      return data.results;
    }
    try {
      function display(results,final) {
        if (request!==controller || controller.signal.aborted) return;
        const current=currentPoint();
        if (!current || document.hidden || metres(current,point)>1500) {pause();return;}
        expires=Date.now()+lifetime;
        clearTimeout(expiryTimer);
        expiryTimer=setTimeout(update,lifetime);
        finalSample=final;
        guide.load(results,current,expires);
      }
      // A separate close-range page gives nearby habitats their own quota.
      const nearby=await sample();
      if (nearby.length && !guide.rows.length) display(nearby,false);
      if (request!==controller) return;
      url.searchParams.set('radius','7');
      const recent=await sample();
      display(nearby.concat(recent),false);
      if (request!==controller) return;
      url.searchParams.set('month',fieldTime(point).month);
      const seasonal=await sample().catch(()=>{
        // Seasonal records are optional, but a timeout must release the search centre for retry.
        controller.signal.throwIfAborted();
        return [];
      });
      display(nearby.concat(recent,seasonal),true);
    } catch (error) {
      if (request!==controller) return;
      centre=null;
      const reason=controller.signal.aborted ? 'Flora lookup timed out' : error.message.startsWith('iNaturalist error') ? error.message : 'Cannot load iNaturalist';
      status.textContent=guide.rows.length ? '' : `❀ ${reason} · retrying in 1 min`;
      retryAt=Date.now()+60000;
      schedule(60000);
    } finally {
      clearTimeout(timeout);
      if (request===controller) request=null;
    }
  }
  toggle.onchange=()=>{
    remember(autoKey,toggle.checked);
    if (!toggle.checked) setLocalOnly(false);
    if (toggle.checked) update(); else pause();
  };
  return {update,pause,syncStatus};
}
