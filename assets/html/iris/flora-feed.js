import {fieldTime, metres} from './flora.js';

// Never persist a search centre or the observations returned for it.
export function floraFeed(toggle, status, guide, currentPoint) {
  const key = 'irisexplorer.auto-flora.v1';
  try { toggle.checked = localStorage.getItem(key) === 'on'; } catch { toggle.checked = false; }
  let centre, request, timer, retryAt = 0, nextSearch = 0;
  const range = 250;
  const area = p => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;

  function pause() {
    clearTimeout(timer);
    timer = null;
    request?.abort();
    request = centre = null;
    status.textContent = toggle.checked ? '❀ Waiting for a location fix…' : '';
    guide.clear();
  }
  function schedule(delay) {
    if (!timer) timer = setTimeout(() => {timer=null; update();},delay);
  }
  function update() {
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
      if (!Array.isArray(data.results)) throw Error('Invalid observations');
      return data.results;
    }
    try {
      function display(results,final) {
        if (request!==controller) return;
        const current=currentPoint();
        if (!current || document.hidden) {pause();return;}
        guide.load(results,current);
        status.textContent=guide.rows.length ? '' : final ? '❀ No public matches within 5 km' : '❀ Checking seasonal records…';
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
      const seasonal=await sample().catch(()=>[]);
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
    try { localStorage.setItem(key,toggle.checked?'on':'off'); } catch { /* This visit only. */ }
    if (toggle.checked) update(); else pause();
  };
  return {update,pause};
}
