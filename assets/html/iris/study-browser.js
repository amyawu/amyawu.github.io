import {searchPlants,speciesRecords} from './world-flora.js';
import {culturalLinks} from './cultural-links.js';
import {anatomyFor} from './anatomy.js';
import {regionalThumbnail} from './sketch-growth.js';
import {isWorld,regionalArea,setRegionalArea,regionalByKey,regionalNote,taxa,traditions,inRegion} from './regional.js';

function add(parent,tag,text) {
  const el=document.createElement(tag);
  if (text) el.textContent=text;
  parent.append(el);return el;
}
function link(parent,text,path) {
  const a=add(parent,'a',text+' ↗');
  a.href='https://www.gbif.org/'+path;a.target='_blank';a.rel='noopener noreferrer';
}
function recordLine(parent,r) {
  const line=add(parent,'p',[r.country,r.date,`≈ ${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}`].filter(Boolean).join(' · ')+' · ');
  link(line,'GBIF record',`occurrence/${r.key}`);
}

export function speciesStudy(item,{regionalNotes=true}={}) {
  const curated=regionalByKey.get(item.id);
  const name=curated?taxa[item.id]:item.name.trim();
  const root=document.createElement('div');root.className='species-study';
  const tradition=curated || traditions.get(name.toLowerCase());
  if (regionalNotes && tradition && inRegion(tradition)) root.append(regionalNote(tradition));
  if (!name) {
    // Broad names such as bonsai describe a practice, not a single species.
    root.append(culturalLinks(item.name));return root;
  }
  if (curated) add(root,'i',name);
  if (isWorld(item.id)) {
    if (item.family) add(root,'small',item.family+' · ');
    link(root,'GBIF species',`species/${item.id.slice(5)}`);
    if (item.record) recordLine(root,item.record);
  }

  const profile=anatomyFor(name);
  if (profile) {
    const anatomy=add(root,'details');
    add(anatomy,'summary','Botanical anatomy');
    anatomy.ontoggle=()=>{
      if (!anatomy.open || anatomy.querySelector('img')) return;
      const plate=new Image();
      plate.alt=`Illustrative flowering shoot of ${name}`;
      plate.className='anatomy-plate';
      plate.src=regionalThumbnail({id:item.id,name},1);
      anatomy.querySelector('summary').after(plate);
    };
    const list=add(anatomy,'dl');
    for (const [trait,value] of Object.entries(profile.traits)) {
      add(list,'dt',trait);add(list,'dd',value);
    }
    const source=add(anatomy,'a','NC State Extension · Plant Toolbox ↗');
    source.href=profile.source;source.target='_blank';source.rel='noopener noreferrer';
    add(anatomy,'p','The illustration follows selected traits, not every detail. It is not an identification guide.');
  }
  const records=add(root,'details');
  add(records,'summary','Recent records · worldwide');
  const output=add(records,'div');
  const refresh=add(records,'button','Refresh records');
  async function update() {
    if (refresh.disabled) return;
    refresh.disabled=true;output.textContent='Checking GBIF…';
    try {
      const signal=AbortSignal.timeout(15000);
      const taxon=isWorld(item.id)?item:(await searchPlants({query:name,signal})).items.find(s=>s.name.toLowerCase()===name.toLowerCase());
      if (!taxon) {output.textContent='No exact species match in this GBIF search.';return;}
      const rows=await speciesRecords(taxon.id.slice(5),signal);
      output.replaceChildren();
      add(output,'small',rows.length?'Sample from the past five calendar years · approximate public coordinates, not confirmed finds.':'No eligible recent coordinates in this sample.');
      for (const row of rows) recordLine(output,row);
      link(output,'Explore distribution',`species/${taxon.id.slice(5)}`);
    } catch {output.textContent='Could not reach GBIF. Check your connection and try again.';}
    finally {refresh.disabled=false;}
  }
  records.ontoggle=()=>{if (records.open && !output.textContent) update();};
  refresh.onclick=update;
  root.append(culturalLinks(name));
  return root;
}

export function worldShelf(state,save,sow) {
  const shelf=document.createElement('details');shelf.className='world-shelf';
  shelf.innerHTML=`<summary>World flora · live studies</summary>
    <p>Browse GBIF plant species, or look up public records within about 50 km of an area. Records are not proof of native range or a plant’s current presence.</p>
    <label>Plant name <input type="search" placeholder="e.g. Trillium grandiflorum" maxlength="100"></label>
    <div class="row"><button data-global>Search worldwide</button><button data-near>Near me</button><button data-library>My studies</button></div>
    <details><summary>Explore by coordinates</summary><div class="row">
      <label>Latitude <input type="number" step="any" min="-90" max="90" required></label>
      <label>Longitude <input type="number" step="any" min="-180" max="180" required></label>
      <button data-area>Search area</button></div></details>
    <small>Search sends the name and, for area searches, approximate bounds to GBIF. Near me requests a fresh location fix. Opening cultural references queries Wikipedia. Saving or planting keeps the public record shown, not your GPS fix.</small>
    <p aria-live="polite"></p><div data-results></div>
    <div class="row"><button data-prev hidden>Previous</button><button data-next hidden>Next</button></div>`;
  const get=q=>shelf.querySelector(q);
  const query=get('[type=search]'),results=get('[data-results]'),status=get('[aria-live]');
  const next=get('[data-next]'),prev=get('[data-prev]');
  let controller,request;
  const find=id=>state.studies?.find(s=>s.id===id);
  function display(items) {
    results.replaceChildren();
    for (const item of items) {
      const card=add(results,'details');
      add(card,'summary',item.name);
      card.append(speciesStudy(item,{regionalNotes:!!sow}));
      const actions=add(card,'div');actions.className='row';
      const keep=add(actions,'button',find(item.id)?'In journal':'Save study');
      keep.disabled=!!find(item.id);
      keep.onclick=()=>{
        if (find(item.id)) return;
        (state.studies??=[]).push({...item,seeds:0});
        if (!save()) {state.studies.pop();keep.textContent='Not saved · retry';return;}
        keep.disabled=true;keep.textContent='In journal';
        shelf.dispatchEvent(new Event('study-saved'));
      };
      if (sow) {
        const own=find(item.id)?.seeds;
        const plant=add(actions,'button',own?'Plant saved seed':`Use 1 regional seed · ${state.regionalSeeds||0} left`);
        plant.disabled=!own && !state.regionalSeeds;
        plant.onclick=()=>sow(item);
      }
    }
  }
  function reset() {
    controller?.abort();controller=new AbortController();
    prev.hidden=next.hidden=true;results.replaceChildren();
    return controller;
  }
  async function search(options,offset=0) {
    const active=reset();request=options;
    status.textContent='Looking up plants…';
    const timer=setTimeout(()=>active.abort(),15000);
    try {
      const page=await searchPlants({...options,offset,signal:active.signal});
      if (active!==controller || !shelf.isConnected) return;
      display(page.items);
      status.textContent=`${page.total.toLocaleString()} GBIF ${options.point?'records':'species matches'} before filtering · ${page.items.length} eligible species on this page.`;
      next.hidden=page.next===null;prev.hidden=offset===0;
      next.onclick=()=>search(request,page.next);
      prev.onclick=()=>search(request,Math.max(0,offset-20));
      if (offset) status.scrollIntoView({block:'nearest'});
    } catch {
      if (active===controller) status.textContent='GBIF unavailable. Try again or open My studies offline.';
    } finally {clearTimeout(timer);}
  }
  get('[data-library]').onclick=()=>{
    reset();const items=(state.studies||[]).filter(s=>isWorld(s.id));
    status.textContent=items.length?`${items.length} saved studies`:'No world studies saved yet.';display(items);
  };
  get('[data-global]').onclick=()=>search({query:query.value});
  query.onkeydown=e=>{if (e.key==='Enter') {e.preventDefault();get('[data-global]').click();}};
  get('[data-area]').onclick=()=>{
    const inputs=[...shelf.querySelectorAll('[type=number]')];
    if (!inputs.every(el=>el.reportValidity())) return;
    const [lat,lon]=inputs.map(el=>el.valueAsNumber);
    search({point:{lat,lon},query:query.value});
  };
  get('[data-near]').onclick=()=>{
    const active=reset();
    const local=()=>search({point:regionalArea(),query:query.value});
    // Do not reuse a previous search area when the player may have travelled.
    status.textContent='Finding your area…';
    const fail=()=>{
      if (active!==controller || !shelf.isConnected) return;
      setRegionalArea(null);
      status.textContent='Location unavailable. Enter coordinates or search worldwide.';
    };
    try {
      navigator.geolocation.getCurrentPosition(({coords,timestamp})=>{
        if (active!==controller || !shelf.isConnected) return;
        if (setRegionalArea(coords,timestamp)) local();else fail();
      },fail,{timeout:10000,maximumAge:0});
    } catch {fail();}
  };
  return shelf;
}
