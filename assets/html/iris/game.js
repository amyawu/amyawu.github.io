import {plants, art, thumbnail, sketchKey, fictionalName, fictionLegend} from './plants.js';
import {state, save, backup, restore, plantStudy, plantSeed, studySeeds, storageInfo} from './save.js';
import {gardenId,gardenName,returnToPlay,unlockTester} from './profile.js';
import {moonSeed,isOriginal} from './moon.js';
import {atlas} from './atlas.js';
import {stage,bloom,bloomColor,bloomHours,hour,care,condition,ready,canWater,water,localDay} from './growth.js';
import {cottage,washedFlower} from './cottage.js';
import {drawStudy as paintStudy,pressedPalette,studyGenes,regionalThumbnail} from './sketch-growth.js';
import {laboratory} from './laboratory.js';
import {regional,regionalByKey,isRegional,isWorld,isHybrid,regionalGroups,setRegionalArea} from './regional.js';
import {speciesStudy,worldShelf} from './study-browser.js';
import {register,archive,herbarium,pressPetal,petalRange,plantLabel} from './herbarium.js';
import {fibreFor,fibreStems,drawFibre,fibreThumbnail,harvestFibre} from './studio.js';
import {gather,resting,clearExpired} from './forage.js';
import {walk} from './walk.js';
import {localOnlyEnabled,setLocalOnly} from './flora-feed.js';

import {bookmarks, journalCollections, moonSketchLink, updateMoonSketch, references, fictionalStudy, fieldNote} from './field-guide.js';
import {inspiration,folklorePattern} from './heritage.js';
import {icon, emptyPlot} from './illustrations.js';

const $ = selector => document.querySelector(selector);
const page = $('#page'), modal = $('dialog'), content = $('dialog section');
const zones = ['Lark Meadow','Mirror Pond','Alder Grove'];
const screens = {wander:'Wander', garden:'Garden', journal:'Journal', cottage:'Cottage', settings:'Settings'};
const title='IRIS · Identify, Record, Illustrate, Sow';
const names = Object.keys(screens);
if (state.tester) $('.brand').append(' · Tester');
$('nav').innerHTML = names.map(k => `<a href="#${k}">${icon(k)}<span>${screens[k]}</span></a>`).join('');

let route, cleanup, map, live, toastTimer;
function notify(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').textContent = '', 3600);
}
function dialog(html) {
  delete content.dataset.health;
  content.innerHTML = html;
  if (!modal.open) modal.showModal();
  content.querySelector('button,a')?.focus();
  keys.clear();
}
$('.close').onclick = () => modal.close();
function hash(value) {
  let h = state.seed;
  for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
// A new garden starts with regional seeds. From the following Monday, the
// latest weekly gift waits for the next visit, without stockpiling missed weeks.
function mondayGift() {
  const date=new Date();
  date.setDate(date.getDate()-(date.getDay()+6)%7);
  const monday=localDay(date);
  const previous=state.lastMonday;
  if (previous>=monday) return;
  state.lastMonday=monday;
  if (!previous && (!state.day || state.day>=monday)) {
    if (!save()) delete state.lastMonday;
    return;
  }
  const i=hash(`monday:${monday}`)%plants.length;
  const existing=state.entries[i];
  const entry=state.entries[i]??={first:Date.now(),seeds:0,kept:0,note:''};
  entry.seeds++;
  if (save()) notify(`Monday gift · +1 ${fictionalName(plants[i].name)} seed`);
  else {
    entry.seeds--;
    if (!existing) delete state.entries[i];
    if (previous) state.lastMonday=previous;else delete state.lastMonday;
  }
}
function climate() {
  const date = new Date(), hour = date.getHours();
  const day = localDay(date);
  const season = ['Winter','Spring','Summer','Autumn'][(Math.floor((date.getMonth()+1)/3)+(state.south?2:0))%4];
  const weather = live || ['Clear','Mist','Clear','Rain'][hash(day+Math.floor(hour/4))%4];
  const night = hour < 6 || hour >= 19;
  return {day,season,weather,night,seed:hash(day),label:`${season} · ${night?'Night':'Day'} · ${weather} (${live?'live':'simulated'})`};
}
const known = () => Object.keys(state.entries).map(Number);

const claimed = id => resting(state,id);
const sketch = i => `<a class="button" href="./sketch.html?id=${i}">Sketch</a>`;
function find({id,habitat,kind,clock,region='general',evidence,canCollect}) {
  if (claimed(id) || modal.open) return;
  const env = climate(), base = habitat*2;
  const odds = (env.night ? 12 : -12) + (env.weather==='Rain' ? 9 : 0) + (env.season==='Spring' ? -8 : 4);
  const roll = hash(env.day+env.season+env.weather+id) % 100;
  const i = kind ?? (clock ? fictionalStudy(base,hash(id+region+env.day)%100,clock,env.weather) :
    id==='i0' && !known().length ? 0 : base + Number(roll < 50+odds));
  const p = plants[i];
  const heading = clock ? `${clock.season} · ${clock.period} · Fictional` : `${zones[habitat]} · Fictional`;
  const title = region==='general' ? p.name : inspiration(region,i).title;
  const saved = state.entries[i] && (region==='general' || state.entries[i].regions?.includes(region));
  dialog(`<article class="panel"><small class="label">${heading}</small>${art(i)}
    <h2>${fictionalName(title)}</h2><i>${p.latin}</i><p>${p.note}</p>
    <p class="muted">${fieldNote(i)}</p><small>${fictionLegend}</small>
    <div class="row" id="discovery-actions"><button id="collect-seed">Collect seed</button>
      <button id="sketch-find">Sketch</button>
      <button class="primary" id="save-find" ${saved?'disabled':''}>${saved?'Saved in journal':'Save to journal'}</button></div>
    <p id="discovery-status" role="status"></p>${references(i,[region])}</article>`);
  modal.scrollTop=0;
  if (evidence) {
    const a=document.createElement('a');
    a.href=`https://www.inaturalist.org/observations/${evidence.id}`;
    a.target='_blank'; a.rel='noreferrer';
    a.textContent=`Local habitat inspiration: ${evidence.name} · iNaturalist ↗`;
    content.querySelector('article').append(a);
  }
  $('#collect-seed').onclick=()=>record(true);
  $('#save-find').onclick=()=>record(false);
  $('#sketch-find').onclick=()=>{
    if (record(true)) location.href=`./sketch.html?id=${i}`;
  };
  function record(collect) {
    if (claimed(id) || (canCollect && !canCollect())) {
      modal.close();
      notify('Collection unavailable. Check the marker and your travel status.');
      return;
    }
    const existing=state.entries[i];
    const entry=state.entries[i]??={first:Date.now(),seeds:0,kept:0,note:''};
    if (collect) entry.seeds++;
    const previous=entry.regions;
    if (region!=='general' && !previous?.includes(region)) entry.regions=[...(previous||[]),region];
    const reward=collect ? gather(state,id,save) : save();
    const status=$('#discovery-status');
    if (!reward) {
      if (collect) entry.seeds--;
      if (!existing) delete state.entries[i];
      else if (previous) entry.regions=previous;else delete entry.regions;
      status.textContent='Could not save. No reward spent. Try again.';
      return false;
    }
    if (!collect) {
      $('#save-find').disabled=true;
      $('#save-find').textContent='Saved in journal';
      status.textContent='Saved without collecting a seed.';
      return true;
    }
    status.textContent=`+1 seed · ${entry.seeds} in satchel · +1 regional seed${reward.bonus}`;
    $('#discovery-actions').innerHTML=`<a class="button primary" href="#garden">Plant in garden</a>${sketch(i)}<button id="resume">Keep exploring</button>`;
    $('#resume').onclick=()=>modal.close();
    $('#resume').focus();
    return true;
  }
}
function home() {
  page.innerHTML = `<img class="frontispiece" src="./iris.svg" alt="An Iris lorikeet perched on a flowering iris stem, drawn in ink"><h1>IRIS<small>Identify, Record, Illustrate, Sow</small></h1>`;
  if (location.pathname.startsWith('/assets/html/iris/')) page.insertAdjacentHTML('beforeend','<a class="back-demo" href="../../../demo/">← demo</a>');
}
let stick = [0,0];
function wander() {
  let fallback = null;
  function offline() {
    if (fallback) return;
    cleanupLive?.();
    map = null;
    stick = [0,0];
    if (!state.tester) {
      fallback=()=>{};
      page.innerHTML='<p>Walk needs a live map. Your garden and journal are still available offline. For the illustrated map, choose Tester in Settings.</p><button id="retry-live">Retry live map</button>';
    } else if (localOnlyEnabled()) {
      fallback=()=>{};
      page.innerHTML='<p>Local flora needs a live map.</p><button id="retry-live">Retry live map</button> <button id="play-offline">Explore fictional map instead</button>';
      $('#play-offline').onclick=()=>{
        fallback=illustratedMap();
        $('#retry-live').onclick=()=>render();
      };
    } else fallback = illustratedMap();
    $('#retry-live').onclick = () => render();
  }
  let cleanupLive;
  if (!navigator.onLine) offline();
  else cleanupLive = walk(page, {
    tester:!!state.tester,seed:state.seed,get day(){return state.day;},find,claimed,notify,offline,claims:()=>state.regrow,
        showFlora() {dialog('');return content;},
    weather:value=>{live=value;},
    controls(driver, pad) {
      map = driver;
      stick = [0,0];
      keys.clear();
      if (pad) bindStick(pad);
    }
  });
  const reconnect = () => { if (fallback) render(); };
  window.addEventListener('offline',offline);
  window.addEventListener('online',reconnect);
  return () => {
    window.removeEventListener('offline',offline);
    window.removeEventListener('online',reconnect);
    if (fallback) fallback(); else cleanupLive?.();
    map=null; stick=[0,0];
  };
}
function illustratedMap() {
  const env = climate();
  page.innerHTML = `<div class="row spread"><span>Live map unavailable · Offline illustration</span><button id="retry-live">Retry live map</button></div><div class="row spread"><strong id="zone"></strong><small>${env.label}</small></div>
    <div class="sheet"><canvas aria-label="Illustrated map. Use the arrow keys to explore and E to inspect."></canvas>
    <div class="stick" aria-hidden="true"><i></i></div><button class="primary" id="inspect">Inspect</button></div>
    <p class="hint muted">Tap a star · Move with stick or arrows · Inspect with A or E</p>
    <details><summary>Accessible paths</summary><p>Visit a nearby clearing without steering.</p><div class="row" id="paths"></div></details>`;
  const inspect = $('#inspect');
  map = atlas($('canvas'), {...env,start:state.position,claimed,onFind:find,onChange:h => $('#zone').textContent = zones[h]});
  inspect.onclick = () => map.inspect();
  zones.forEach((label,h) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { map.visit(h) || notify('All quiet here. New discoveries tomorrow.'); };
    $('#paths').append(b);
  });
  bindStick($('.stick'));
  return () => {state.position=map.position(); map.destroy(); map=null; stick=[0,0]; save();};
}
function bindStick(pad) {
  pad.onpointerdown = e => {pad.setPointerCapture(e.pointerId); move(e);};
  function move(e) {
    if (!pad.hasPointerCapture(e.pointerId)) return;
    const rect = pad.getBoundingClientRect();
    const x = e.clientX-rect.left-rect.width/2, y = e.clientY-rect.top-rect.height/2;
    const size = Math.max(30, Math.hypot(x,y));
    stick = [x/size,y/size];
    pad.firstElementChild.style.transform = `translate(${stick[0]*30}px,${stick[1]*30}px)`;
  }
  pad.onpointermove = move;
  pad.onlostpointercapture = () => {stick=[0,0];pad.firstElementChild.style.transform='';};
}

const stages = ['Sprout','In leaf','In bloom'];
function growing(b) {
  const status=condition(state,b);
  if (status==='Dead' || status==='Dormant') {
    const remains=status==='Dormant'?'M84 117L75 63L108 57L117 117M76 68L109 62M84 79L102 76M86 84L98 82M88 118Q99 134 111 118M96 124L91 131M105 123L110 131':
      'M98 117Q100 81 86 59Q73 37 59 56L57 66M58 55Q46 54 45 68L58 64L63 72L68 61ZM97 101Q126 94 131 62L139 53M126 80L146 74L151 82M96 97Q75 80 63 94L57 106Q76 91 88 103ZM94 79L104 64L102 53M126 113Q138 102 143 111ZM71 115L61 112L65 117';
    return `<svg viewBox="0 0 200 140" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M46 120Q104 111 155 120M66 123L93 122M114 123L132 124${remains}"/></svg>`;
  }
  const n = stage(b);
  const host=b.traits?.host;
  if (host?.i!==undefined && n===2) return washedFlower(host.i,bloomColor(state,b),host.region,b.traits.petals);
  if (b.study && host?.i===undefined) return `<canvas class="study-plant" width="392" height="280" role="img" aria-label="${isHybrid(b.study)?'Laboratory hybrid':isRegional(b.study)?'Regional garden study':'Plant grown from your sketch'}"></canvas>`;
  if (n === 2) return washedFlower(b.i,bloomColor(state,b),b.region);
  return `<svg viewBox="0 0 200 140" stroke="currentColor" stroke-width="1.2" fill="none"><path d="M56 120 Q97 113 148 119 M72 123 Q92 120 127 123 M96 118 Q104 90 98 74 C79 75 67 65 59 49 Q89 49 98 74 Q110 53 140 55 Q127 75 98 74 M97 74 L72 57 M99 74 L130 59 ${n?'M98 75 Q88 50 102 25 Q123 13 133 18 Q126 31 102 25 M94 48 Q59 52 55 19 Q86 23 94 48 M63 27 L94 48 M95 56 Q107 32 150 32 Q139 55 95 56 M96 55 L140 37':''}"/></svg>`;
}
function geneClipboard(sheet,bed,name,record) {
  sheet.ontoggle=async()=>{
    if (!sheet.open) return;
    sheet.ontoggle=null;
    const paper=sheet.querySelector('.gene-paper');
    const fibre=fibreFor(bed.study);
        const genes=fibre?{kind:fibre.cloth,seed:bed.variant,stems:fibreStems(bed)}:bed.study ? await studyGenes(bed,name) : {kind:'Fixed illustration'};
    const report={name,record:bed.record,generation:record.generation,parent:record.parent||null,
      bloomHours:bloomHours(bed),...genes};
    paper.innerHTML=`<strong></strong><dl></dl><details><summary>Raw traits</summary>
      <textarea readonly spellcheck="false" aria-label="Plant gene data"></textarea></details>
      <button type="button">Copy genes</button> <small role="status"></small>`;
    paper.querySelector('strong').textContent=`${plantLabel(state,bed)} · #${bed.record}`;
    const list=paper.querySelector('dl');
    function line(label,value) {
      const term=document.createElement('dt'), detail=document.createElement('dd');
      term.textContent=label;detail.textContent=value;list.append(term,detail);
    }
    line('Form',genes.kind);
    if (bed.study) line('Seed',genes.seed.toString(16).padStart(8,'0').toUpperCase());
    line('Lineage',`Gen ${record.generation}${record.parent?` · from #${record.parent}`:''}`);
    line('Bloom time',`${report.bloomHours} h unboosted`);
    if (fibre) line('Stems / petals',genes.stems);
    else if (genes.petals) line('Petal pigments',genes.petals.join(' × '));
    else if (bed.study) {
      line('Stem height',`${genes.height.toFixed(1)} drawing units`);
      line('Lean / bend',`${genes.lean.toFixed(1)} / ${genes.bend.toFixed(1)}`);
      if (genes.blades) line('Leaves',genes.blades.length);
      if (genes.tiers) line('Tiers',genes.tiers.length);
      if (genes.spikes) line('Spikes',genes.spikes);
      if (genes.waves) line('Vine turns',(genes.waves/2).toFixed(2));
      if (genes.plan) {
        const {tree,rosette,cactus,stems}=genes.plan;
        line(tree?'Branches':rosette?'Rosettes':cactus?'Pad pairs':'Stems',stems.length);
        if (!tree && !rosette && !cactus) stems.forEach((stem,i)=>{
          const petals=stem.whorls.flat().length;
          line(`Stem ${i+1}`,`${stem.florets.length?`${stem.florets.length} florets`:`${petals} petals`} · opens at ${Math.round(stem.opening*100)}%`);
        });
      }
      if (genes.heads) {
        line('Flower heads',genes.heads.length);
        line('Markings',genes.markings);
        for (const head of genes.heads) {
          const side=head.side===0?'Main':head.side<0?'Left':'Right';
          line(`${side} bud`,`${head.petals.length} petals · ${Math.round(head.tilt*180/Math.PI)}° · opens at ${Math.round(head.opening*100)}%`);
        }
      }
    }
    const raw=paper.querySelector('textarea');
    raw.value=JSON.stringify(report,null,2);
    const status=paper.querySelector('[role=status]');
    paper.querySelector('button').onclick=async()=>{
      try {await navigator.clipboard.writeText(raw.value);status.textContent='Copied.';}
      catch {
        raw.closest('details').open=true;raw.focus();raw.select();
        status.textContent='Select Copy to copy the highlighted report.';
      }
    };
  };
}

function regionalSeeds(index) {
  const shelf=document.createElement('details');
  shelf.innerHTML=`<summary>Choose a regional plant · ${regional.length} studies</summary>
    <p class="muted">Choose any plant, or sort by location. These are studies, not nearby sightings.</p>
    <button data-locate-study>Use my location</button> <small role="status"></small>
    <label>Plant and place <select></select></label><div></div><button data-sow-study>Plant study</button>`;
  const select=shelf.querySelector('select'),plant=shelf.querySelector('[data-sow-study]');
  const locate=shelf.querySelector('[data-locate-study]'),status=shelf.querySelector('small');
  function populate() {
    const groups=regionalGroups();
    select.replaceChildren();
    for (const [label,items] of groups) {
      const group=document.createElement('optgroup');group.label=label;
      for (const item of items) group.append(new Option(`${item.name} · ${item.place}`,item.key));
      select.append(group);
    }
    locate.textContent=groups.length>1?'Refresh location':'Use my location';
    status.textContent=groups.length>1?'Six closest traditions first, by approximate place.':'Optional · sort by place on this device.';
    select.onchange();
  }
  locate.onclick=()=>{
    locate.disabled=select.disabled=plant.disabled=true;
    status.textContent='Finding your area…';
    function finish(fix) {
      if (!shelf.isConnected || !modal.open) return;
      locate.disabled=select.disabled=false;
      if (setRegionalArea(fix?.coords,fix?.timestamp)) populate();
      else {
        status.textContent='Location unavailable. You can still choose any study.';
        select.onchange();
      }
    }
    try {
      navigator.geolocation.getCurrentPosition(finish,()=>finish(),{enableHighAccuracy:true,maximumAge:0,timeout:10000});
    } catch {finish();}
  };
  select.onchange=()=>{
    const item=state.studies?.find(s=>s.id===select.value);
    const saved=item?studySeeds(item):0;
    const count=state.regionalSeeds||0;
    plant.disabled=!saved && !count;
    shelf.querySelector('div').replaceChildren(speciesStudy({id:select.value}),
      saved?`${select.selectedOptions[0].text} seeds: ${saved} · Uses one`:count?`Regional seeds: ${count} · Uses one`:'Collect a seed in Wander to earn a regional seed.');
  };
  populate();
  function sow(candidate) {
    if (!modal.open || !shelf.isConnected || state.beds[index]) return;
    const studies=state.studies??=[];
    let item=studies.find(s=>s.id===candidate.id);
    const fresh=!item;
    if (fresh) {item={...candidate,seeds:0};studies.push(item);}
    if (!plantStudy(item,index,regionalThumbnail)) {if (fresh) studies.pop();return;}
    modal.close();garden();
  }
  plant.onclick=()=>sow({id:select.value,name:regionalByKey.get(select.value).name});
  content.append(shelf,worldShelf(state,save,sow));
}

function plot(index) {
  const b = state.beds[index];
  if (!b) {
    const seeds = known().filter(i => state.entries[i].seeds);
    const regionalStock=(state.regionalSeeds||0)+(state.studies||[]).filter(s=>isRegional(s.id)).reduce((n,s)=>n+studySeeds(s),0);
    const drafts=(state.studies||[]).filter(s=>typeof s.id==='number' && studySeeds(s) && !s.thumbnail);
    dialog(`<p class="label">Plot ${index+1}</p><h2>Plant a seed</h2><p>Each planting uses one seed.</p><div class="row">${seeds.map(i => `<button data-seed="${i}">${fictionalName(plants[i].name)} × ${state.entries[i].seeds}</button>`).join('') || (regionalStock || drafts.length?'':'<a class="button primary" href="#wander">Find seeds</a>')}</div>`);
    regionalSeeds(index);
    if (moonSeed(state).available || state.moonDraft) content.append(moonSketchLink(index));
    const studies=state.studies?.filter(item=>(item.thumbnail || fibreFor(item.id) || isHybrid(item.id)) && !isRegional(item.id) && studySeeds(item)) || [];
    if (studies.length) {
      if (!seeds.length) content.querySelector('.row').replaceChildren();
      for (const study of studies) {
        const button=document.createElement('button');
        const fibre=fibreFor(study.id);
        const label=fibre?fictionalName(study.name)+' · '+fibre.cloth:isOriginal(study.id)||isHybrid(study.id)?fictionalName(study.name):'✎ '+study.name;
        button.textContent=`${label} × ${studySeeds(study)}`;
        button.onclick=()=>{if (plantStudy(study,index,fibre?fibreThumbnail:isHybrid(study.id)?regionalThumbnail:undefined)) {modal.close();garden();}};
        content.querySelector('.row').append(button);
      }
    }
    for (const draft of drafts) {
      const link=document.createElement('a');
      link.className='button';
      link.href=`./sketch.html?flora=${draft.id}`;
      link.textContent=`Sketch ${draft.name} before planting →`;
      content.querySelector('.row').append(link);
    }
    const variants=document.createElement('details');
    variants.innerHTML='<summary>✦ Fantasy varieties</summary><p>Choose an unlocked pattern instead of the plain flower. Both use one seed from the same stock.</p><div class="row"></div>';
    for (const i of seeds) for (const region of state.entries[i].regions||[]) {
      if (!folklorePattern(region)) continue;
      const choice=document.createElement('button');
      choice.dataset.region=region;
      choice.textContent=fictionalName(inspiration(region,i).title);
      choice.onclick=()=>{if (plantSeed(i,index,region)) {modal.close();garden();}};
      variants.lastElementChild.append(choice);
    }
    if (variants.lastElementChild.childElementCount) content.append(variants);
    content.querySelectorAll('[data-seed]').forEach(btn => btn.onclick = () => {
      const i = Number(btn.dataset.seed);
      if (!plantSeed(i,index)) return;
      modal.close(); garden(); notify(`${fictionalName(plants[i].name)} has sprouted.`);
    });
    return;
  }
  const study=b.study && state.studies.find(item=>item.id===b.study);
  const record=register(state,b);
  const grown=ready(state,b), status=condition(state,b);
  const profile=care(state,b);
  const note={
    Thirsty:'The leaves are drooping. A drop of water will restart growth.',
    Withering:'The stems are folding. Water now to revive this plant.',
    Dormant:'The roots are alive. New shoots will return after a short rest.',
    Fading:'Its natural cycle is ending. Water cannot reverse aging.',
    Dead:b.dead==='age'?'Its life cycle is complete.':'The roots dried out.'
  }[status];

  const watering=canWater(state,b);
  const color=bloomColor(state,b);
  const regionalPlant=regionalByKey.get(b.study);
  const fibre=fibreFor(b.study);
  const original=isOriginal(b.study);
  const sketchLink=isHybrid(b.study)?'<a class="button" href="#laboratory">Experiment records</a>':original?`<a class="button" href="./sketch.html?original=${study.id}">View Pandora’s sketch</a>`:study && !isRegional(study.id) && !fibre?`<a class="button" href="./sketch.html?flora=${study.id}">Open sketch</a>`:'';
  const actions=study ? sketchLink : (grown ? `<button id="keep">Keep in herbarium</button>` : '')+sketch(b.i);
  const canPress=()=>!fibre && !b.pressed && bloomColor(state,b)>0;
  const [minPetals,maxPetals]=petalRange(b,state);
  const yieldLabel=maxPetals===0?'journal only':maxPetals===1?'1 dye petal':`${minPetals}–${maxPetals} dye petals`;
  const retireId=study?'lift':b.dead?'clear-bed':'retire';
  dialog(`${growing(b)}<h2></h2><p>${status||stages[stage(b)]} · Planted ${new Date(b.at).toLocaleDateString()}</p>
    ${note?`<p>${note}</p>`:''}
    ${fibre?`<p>${fibre.cloth} · ${fibreStems(b)} stems</p>${grown?`<button id="harvest-fibre">Harvest ${fibreStems(b)} sheets + ${fibreStems(b)} petals</button><a class="button" href="#cottage">Cut for a vase instead</a>`:''}`:grown?'<a class="button primary" href="#cottage">Make a bouquet</a>':''}
    ${!status && !grown?`<p>${Math.floor(b.growth/bloom*100)}% grown · ${b.water?`2× for up to ${Math.ceil(b.water/hour)} h`:`${bloomHours(b)} h at full speed from sprout to bloom`}</p>`:''}
    ${watering?`<button id="water" ${!state.drops?'disabled':''}>${icon('drop')} Water · ${state.drops||0} left</button><small id="water-result" role="alert"></small>`:b.wateredOn===localDay()?'<p class="muted">Watered today · resets at local midnight.</p>':''}
    <div class="row">${actions}
    ${canPress()?`<button id="press-petal">Press petal · ${yieldLabel}</button>`:''}
    ${state.tester && !status && !grown ? '<button id="preview-bloom" aria-pressed="false">Preview bloom</button>' : ''}

    ${!study && b.dead?'<button id="press">Press remains</button>':''}
    <button id="${retireId}" data-retire>${b.dead?'Clear plot':'Retire plant'}</button></div>
    ${state.tester?'<details class="gene-sheet"><summary>Gene clipboard</summary><div class="gene-paper">Reading traits…</div></details>':''}
    <details class="plant-care"><summary>Care &amp; plant history</summary>
      <p>${state.mode==='evergreen'?'Evergreen · no aging or thirst.':`Life cycle: ${profile.life/(24*hour)} garden days. Soil dries after ${profile.thirst/(24*hour)} days away.`}</p>
      <small>${profile.label} · #${b.record} · Generation ${record.generation}${record.parent?` · Parent #${record.parent}`:''}</small>
    </details>
    <p class="label">Move or swap with plot</p><div class="row">${state.beds.map((_,k) => `<button data-to="${k}" ${k===index?'disabled':''}>${k+1}</button>`).join('')}</div>`);
  const name=(study || plants[b.i]).name;
  const label=plantLabel(state,b);
  content.querySelector('h2').textContent=label;
  if (!study && state.entries[b.i].regions?.length) {
    content.insertAdjacentHTML('beforeend',references(b.i,state.entries[b.i].regions));
  }
  if (study && (isRegional(study.id) || typeof study.id==='number')) {
    const yieldNote=document.createElement('p');yieldNote.className='muted';
    yieldNote.textContent=isRegional(study.id)?'Study-grown · up to 2 dye petals over its lifetime.':'Field-grown · 6–10 dye petals per bloom.';
    content.querySelector('.plant-care').append(yieldNote);
  }
  if (original && study.latin) {
    const latin=document.createElement('i');latin.textContent=study.latin;
    content.querySelector('h2').after(latin);
  }
  if (study && !fibre && !original && !isHybrid(study.id)) {
    const note=document.createElement('details');
    const summary=document.createElement('summary');
    summary.textContent=regionalPlant?'Plant study':isWorld(study.id)?'World flora · sources':'Field sketch · sources';
    note.append(summary,speciesStudy(study));content.append(note);
  }
  if (fibre && grown) $('#harvest-fibre').onclick=()=>{
    if (!harvestFibre(state,b,save)) return;
    modal.close();garden();notify(`+${fibreStems(b)} ${fibre.cloth} · +${fibreStems(b)} petals · Cottage → Dye n' Stain`);
  };
  if (state.tester) geneClipboard(content.querySelector('.gene-sheet'),b,name,record);

  content.dataset.health=status;
  const current=()=>modal.open && state.beds[index]===b;
  function pressBloom(commit) {
    if (!current() || !canPress()) return false;
    const palette=pressedPalette(b,name,bloomColor(state,b));
    return pressPetal(state,b,commit,{palette});
  }
  function notifyPrint() {
    const n=state.petals.at(-1).loose;
    notify(n?`Print preserved · +${n} ${n===1?'petal':'petals'} for Dye n' Stain.`:'Print preserved · regional petal limit reached.');
  }
  const press=content.querySelector('#press-petal');
  if (press) press.onclick=()=>{
    if (!pressBloom(save)) return;
    modal.close();garden();notifyPrint();
  };
  const canvas=content.querySelector('.study-plant');
  if (study) drawStudy(canvas,b,color);
  const preview=content.querySelector('#preview-bloom');
  if (preview) preview.onclick=()=>{
    const show=preview.getAttribute('aria-pressed')==='false';
    preview.setAttribute('aria-pressed',String(show));
    preview.textContent=show?'Show current growth':'Preview bloom';
    const host=b.traits?.host;
    if (host?.i!==undefined) content.firstElementChild.outerHTML=show?washedFlower(host.i,1,host.region,b.traits.petals):growing(b);
    else if (study) drawStudy(canvas,b,color,show);
    else content.firstElementChild.outerHTML=show?washedFlower(b.i,1,b.region):growing(b);
  };
  if (watering) $('#water').onclick=()=>{
    if (!current()) return;
    window.dispatchEvent(new Event('iris-before-water'));
    if (!water(state,b,save)) {
      $('#water-result').textContent='Watering not saved. No drop spent.';
      return;
    }
    modal.close();garden();
    notify(status?'The leaves lift again.':b.water?'Watered · double growth for up to 6 hours.':'The soil is moist again.');
  };

  function confirmRemoval(keep) {
    if (!current()) return;
    const offer=canPress();
    const action=keep?(b.dead?'Press remains':'Keep in herbarium'):b.dead?'Clear plot':'Retire plant';
    dialog(`<p class="label">Plot ${index+1} · #${b.record}</p><h2></h2>
      <p>This permanently removes this plant and frees the plot. ${b.dead?'There’s a 15% chance of finding one seed of this plant.':'No seed is returned.'} You can’t undo this.</p>
      <p>${keep?'A specimen will be kept in your journal.':'Your journal and plant history stay intact.'}</p>
      ${fibre && grown?'<p>Cancel and harvest first to collect sheets and petals.</p>':''}
      <div class="row"><button id="cancel-retire">Cancel</button>
      ${offer?`<button id="press-retire">${maxPetals?'Press petal':'Save print'} &amp; ${keep?'keep in herbarium':'retire'}</button>`:''}
      <button id="confirm-retire">${action}${offer?' without a petal':''}</button></div>
      <p role="alert"></p>`);
    content.querySelector('h2').textContent=`${action}: ${label}?`;
    $('#cancel-retire').onclick=()=>plot(index);
    $('#confirm-retire').onclick=()=>finish(false);
    if (offer) $('#press-retire').onclick=()=>finish(true);

    // A planting gets one stable result, even after cancellation or a failed save.
    const recovered=b.dead && hash(`seed:${b.record}:${b.at}`)%100<15;
    const source=study||state.entries[b.i];
    // pressPetal rolls back its print if this single combined save fails.
    function commit() {
      const seeds=source.seeds,parents=source.parents;
      if (recovered) {
        source.seeds=(study?studySeeds(source):seeds)+1;
        source.parents=[...(parents||[]),b.record];
      }
      state.lineage[b.record-1]={...record};
      archive(state,b,b.dead==='drought'?'Drought':b.dead?'Natural death':keep?'Pressed':study?'Returned':'Cleared');
      if (keep) state.entries[b.i].kept++;
      state.beds[index]=null;
      if (save()) return true;
      state.beds[index]=b;
      if (recovered) {
        if (seeds===undefined) delete source.seeds;else source.seeds=seeds;
        if (parents===undefined) delete source.parents;else source.parents=parents;
      }
      if (keep) state.entries[b.i].kept--;
      state.lineage[b.record-1]=record;
      return false;
    }
    function finish(withPetal) {
      if (!current()) return;
      if (offer!==canPress()) return plot(index);
      if (!(withPetal?pressBloom(commit):commit())) {
        content.querySelector('[role=alert]').textContent='Could not save. Your plant is still in its plot.';
        return;
      }
      modal.close();garden();
      if (b.dead) notify(`${keep?'Remains pressed':'Plot cleared'} · ${recovered?`Found one ${label} seed`:'No seed found'}`);
      else if (withPetal) notifyPrint();
      else if (keep) notify('Pressed in your journal.');
    }
  }
  $('[data-retire]').onclick=()=>confirmRemoval(false);
  const keep=content.querySelector('#keep, #press');
  if (keep) keep.onclick=()=>confirmRemoval(true);
  content.querySelectorAll('[data-to]').forEach(btn => btn.onclick = () => {
    if (!current()) return;
    const k = Number(btn.dataset.to);
    [state.beds[k],state.beds[index]] = [b,state.beds[k]];
    if (!save()) {
      [state.beds[index],state.beds[k]] = [b,state.beds[index]];
      btn.textContent='Retry '+(k+1);return;
    }
    modal.close();garden();
  });

}
function drawStudy(canvas,bed,color,preview=false) {
  const study=state.studies.find(item=>item.id===bed.study);
  if (fibreFor(bed.study)) return drawFibre(canvas,bed,color,preview);
  return paintStudy(canvas,bed,color,preview,study.name);
}

function garden() {
  const collected=known().filter(i=>state.entries[i].seeds);
  const stock=collected.map(i=>`${fictionalName(plants[i].name)} × ${state.entries[i].seeds}`);
  let total=collected.reduce((n,i)=>n+state.entries[i].seeds,state.regionalSeeds||0);
  if (state.regionalSeeds) stock.push(`Regional × ${state.regionalSeeds}`);
  for (const item of state.studies||[]) {
    const count=studySeeds(item);
    total+=count;
    if (count) stock.push(`${fibreFor(item.id)||isOriginal(item.id)||isHybrid(item.id)?fictionalName(item.name):item.name} × ${count}`);
  }
  const open=state.beds.includes(null);
  const hint=!open?'Choose a plant to care for it.':total?'Select + to plant a seed.':moonSeed(state).available?'Select + to draw your own plant.':'Find seeds in Wander or come back Monday.';
  page.innerHTML = `<div class="row spread book-heading"><h1>My garden</h1><a class="button primary" href="#wander">${icon('wander')} Find seeds</a></div>
    <div class="garden-tools"><details class="stock"><summary>${icon('seed')} ${total} seed${total===1?'':'s'}</summary>
      <span></span><p>One free seed every Monday.</p><p>${fictionLegend}</p></details>
      <button id="rain">${icon('drop')} Rain ${state.drops||0} / 9</button></div>
    <p class="garden-hint muted">${hint}</p>
    <div class="beds">${state.beds.map((_,k) => `<button class="bed" data-plot="${k}"></button>`).join('')}</div>
    <div class="row garden-links"><a class="button" href="#cottage">${icon('cottage')} Cottage</a></div>`;
  $('.stock span').textContent=stock.join(' · ') || 'Empty satchel';
  $('#rain').onclick=()=>dialog(`<h2>Rain jar · ${state.drops||0} / 9</h2><p>Plants grow at full speed while you’re away or walking with GPS in Wander, and at ¼ speed otherwise. At full speed, sketches bloom in 32–64 hours and fictional seeds in 48 hours.</p><p>Collect a drop every 4 hours away. Use one drop per plant per day to revive it or boost growth for 6 hours. The limit resets at local midnight.</p><p>${modeNotes[state.mode||'gentle']}</p>`);
  refreshBeds();
}
function refreshBeds() {
  page.querySelectorAll('.bed').forEach((el,i) => {
    const b=state.beds[i];
    el.innerHTML=b?growing(b):emptyPlot(i);
    const name=b?plantLabel(state,b):'Plant a seed';
    el.setAttribute('aria-label',`Plot ${i+1}: ${name}`);
    if (b) {
      const status=condition(state,b);
      el.dataset.health=status;
      if (b.study) drawStudy(el.querySelector('.study-plant'),b,bloomColor(state,b));
      el.setAttribute('aria-label',`Plot ${i+1}: ${name} · ${status||stages[stage(b)]}`);
      el.append(`${name} · ${status||stages[stage(b)]}${!status && b.water?' · 2×':''}`);
      if (!status && stage(b)<2) el.insertAdjacentHTML('beforeend',`<progress value="${b.growth}" max="${bloom}" aria-label="Growth"></progress>`);
    }
    el.onclick=()=>plot(i);
  });
}
function journal() {
  page.innerHTML = `<div class="row spread book-heading"><h1>Journal <img class="journal-mark" src="./iris-icon.svg" width="32" height="32" alt=""></h1></div><div data-collection-items></div>`;
  const items=page.querySelector('[data-collection-items]');
  journalCollections(page);
  const research=worldShelf(state,save);
  research.dataset.collections='';
  items.before(research);
  let timer,signature;
  function lunarStatus() {
    const seed=moonSeed(state), full=!state.beds.includes(null);
    updateMoonSketch(page.querySelector('.moon-sketch'),seed);
    page.querySelector('[data-moon]').textContent=seed.nextLabel;
    for (const button of items.querySelectorAll('[data-regrow]')) {
      button.disabled=full || !seed.available;
      button.textContent=!seed.available?'Regrow next full moon':full?'Free a plot to regrow':'Grow a variation';
    }
    clearTimeout(timer);
    timer=setTimeout(lunarStatus,Math.min(2147483647,seed.next-Date.now()+100));
  }
  function refreshJournal() {
    // Keep the live search, cultural reader, filters and scroll position mounted.
    // Edits to a draft or room in another tab need not disturb the reading pane.
    const next=JSON.stringify([state.entries,state.studies?.map(s=>[s.id,s.name,s.seeds,s.thumbnail]),
      state.keepsakes,state.flora,state.petals,state.lineage,state.beds.map(b=>b && [b.record,b.dead,b.age])]);
    if (signature!==next) {
      signature=next;
      const y=window.scrollY;
      journalItems(items);
      page.querySelector('[data-view][aria-pressed=true]').click();
      window.scrollTo(0,y);
    }
    lunarStatus();
  }
  refreshJournal();
  research.addEventListener('study-saved',refreshJournal);
  page.addEventListener('keepsakes-checked',refreshJournal);
  window.addEventListener('garden-return',refreshJournal);
  document.addEventListener('visibilitychange',lunarStatus);
  return ()=>{
    clearTimeout(timer);
    page.removeEventListener('keepsakes-checked',refreshJournal);
    window.removeEventListener('garden-return',refreshJournal);
    document.removeEventListener('visibilitychange',lunarStatus);
  };
}
function journalItems(items) {
  const entries=known().sort((a,b)=>state.entries[b].first-state.entries[a].first);
  items.innerHTML='<div class="grid" data-collections="folklore"></div>';
  const grid=items.firstElementChild;
  if (!entries.length && !state.studies?.some(item=>!regionalByKey.has(item.id)) && !state.flora?.length && !state.keepsakes?.length) grid.innerHTML=`<section class="empty-journal" data-collections=""><img src="./iris.svg" alt=""><a href="#wander">Find your first plant in Wander →</a></section>`;
  for (const i of entries) {
    const p = plants[i], e = state.entries[i], card = document.createElement('article');
    card.className = 'panel entry';
    card.innerHTML = `<small>Fantasy · ${new Date(e.first).toLocaleDateString()} · ${zones[i>>1]}</small>${art(i)}<h3>${fictionalName(p.name)}</h3><small>Seeds ${e.seeds} · Pressed ${e.kept}</small><label><textarea class="fieldnote" placeholder="Your field notes…" maxlength="5000" aria-label="Notes on ${p.name}"></textarea></label><div class="row">${sketch(i)}</div>`;
    card.insertAdjacentHTML('beforeend',`<details class="species-study"><summary>About this plant</summary><p><i>${p.latin}</i></p><p>${p.note}</p><p class="muted">${fieldNote(i)}</p></details>${references(i,e.regions)}`);
    const note = card.querySelector('textarea');
    note.value=e.note;
    note.oninput=()=>{state.entries[i].note=note.value;save();};
    const preview=thumbnail(i);
    if (preview) {const img = new Image(); img.src=preview;img.alt='Your sketch';img.className='thumb';card.querySelector('.row').append(img);}
    try {if (JSON.parse(localStorage.getItem(sketchKey(i)))?.stamp) card.querySelector('.row').insertAdjacentHTML('beforeend','<span class="stamp" title="Study stamp">❧</span>');} catch {}
    grid.append(card);
  }
  bookmarks(items);
  const history=document.createElement('div');
  history.dataset.collections='';
  items.append(history);
  herbarium(history,state,save);
}
const modeNotes={
  gentle:'Growth and aging count up to three days per break. Four days of thirst can kill a plant.',
  botanical:'All time away counts, including long breaks. Plants can die of thirst or old age while you’re away.',
  evergreen:'Living plants grow without thirst or aging. Bouquets stay as they are until you choose to dry them.'
};
function settings() {
  page.innerHTML = `<h1>Settings</h1><section class="panel"><h3>Exploration mode</h3><p>Play and Tester have separate gardens, sketches and backups. Switching reloads this tab. Older gardens are in Play.</p>
      <p><label><input type="radio" name="exploration" value="play" ${state.tester?'':'checked'}> Play</label><br>Walk with GPS. Follow petals and listen for chimes. Tap a blip within 100 m to discover it.</p>
      <p><label><input type="radio" name="exploration" value="tester" ${state.tester?'checked':''}> Tester</label><br>Virtual controls, Kew Gardens, nearby plant names and full-colour bloom previews.</p></section>
      <section class="panel"><h3>Wander discoveries</h3>
      <label><input type="checkbox" data-only ${localOnlyEnabled()?'checked':''}> ❀ Local flora only</label>
      <p class="muted">By default, Wander shows local reports and ✦ fictional plants. Local flora only hides fictional finds and enables auto-discovery. On a live map, iNaturalist receives your rounded area and IP address.</p></section>
      <section class="panel"><h3>Garden pace</h3>
    ${Object.entries(modeNotes).map(([mode,text])=>`<p><label><input type="radio" name="pace" value="${mode}" ${(state.mode||'gentle')===mode?'checked':''}> ${mode[0].toUpperCase()+mode.slice(1)}</label><br><span class="muted">${text}</span></p>`).join('')}
    <small>Switch any time. This does not revive dead plants.</small></section><section class="panel"><h3>Field conditions</h3><p>${climate().label}</p><label><input type="checkbox" id="south" ${state.south?'checked':''}> Southern hemisphere seasons</label><p>Each collected spot regrows independently after 3–24 hours. Season, habitat, light and weather influence what you find. Wander never starts GPS automatically.</p></section>
    <section class="panel"><h3>${gardenName} backup</h3><p id="storage-info"></p><p>Saved only in this browser at this address. Private browsing, clearing site data or running out of space can lose progress. Export each garden separately before changing devices or browsers. Keep the JSON file somewhere safe; saved observation links and approximate GBIF record coordinates can suggest your area.</p><div class="row"><button id="export">Export backup</button><label>Import backup <input type="file" accept=".json" id="restore"></label></div><small id="backup-result" role="status"></small></section>
    <section class="panel"><h3>Tester controls</h3>Wander with arrows, WASD, tap or left stick. E or A inspects. On a controller use D-pad to focus controls, A to select, B to go back, shoulders to change sections. In the sketchbook, tracing and rewards are separate and optional.</section>`;
  $('[data-only]').onchange=event=>setLocalOnly(event.target.checked);
  page.querySelectorAll('[name=pace]').forEach(input=>input.onchange=()=>{state.mode=input.value;save();});
  page.querySelectorAll('[name=exploration]').forEach(input=>input.onchange=()=>{
    if (input.value==='play') {
      try {returnToPlay();} catch {
        $(`[name=exploration][value=${gardenId}]`).checked=true;
        notify('Cannot switch gardens. Enable browser storage and try again.');
      }
      return;
    }
    $('[name=exploration][value=play]').checked=true;
    dialog(`<h2>Unlock Tester</h2><form autocomplete="off">
      <label>Tester password <input type="password" required autocomplete="off"></label>
      <p role="alert"></p><div class="row"><button type="submit">Unlock</button>
      <button type="button">Cancel</button></div></form>`);
    const form=content.querySelector('form'),password=form.querySelector('input');
    const submit=form.querySelector('[type=submit]'),error=form.querySelector('[role=alert]');
    const stillOpen=()=>modal.open && form.isConnected;
    form.querySelector('[type=button]').onclick=()=>modal.close();
    modal.addEventListener('close',()=>form.remove(),{once:true});
    password.focus();
    form.onsubmit=async event=>{
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled=true;
      error.textContent='';
      const attempt=password.value;
      password.value='';
      try {
        if (await unlockTester(attempt,stillOpen)) return;
        error.textContent='Incorrect password. Try again.';
      } catch {
        error.textContent='Cannot unlock Tester. Use HTTPS or localhost and enable browser storage.';
      }
      submit.disabled=false;
      if (stillOpen()) password.focus();
    };
  });
  $('#south').onchange = e => {state.south=e.target.checked;save();render();};
  const info=$('#storage-info'),result=$('#backup-result');
  info.textContent=storageInfo();
  $('#export').onclick=()=>{
    try {
      result.textContent=backup()?'Check Downloads for the JSON file before clearing any data.':'Recovery copy only. Keep it for repair; it cannot be imported directly.';
      info.textContent=storageInfo();
    } catch {result.textContent='Unable to export. Check browser storage and download permissions.';}
  };
  $('#restore').onchange=async e=>{
    const file=e.target.files[0];
    if (!file) return;
    try {await restore(file);} catch (error) {
      result.textContent=error.message==='Wrong garden'?`This backup belongs to the other garden. Switch modes first. Older backups belong to Play.`:
        'Import failed. Choose a valid IRIS backup under 12 MB and check available storage.';
    } finally {e.target.value='';}
  };
}
const views = {home,wander,garden,journal,settings,
  laboratory:()=>laboratory(page,dialog,growing,drawStudy),
  cottage:()=>cottage(page,dialog,notify)
};
const keys = new Set();
function render() {
  cleanup?.(); cleanup=null; keys.clear(); live=null;
  modal.close();
  mondayGift();
  const day = climate().day;
  const expired=clearExpired(state);
  if (day!==state.day || expired.length) {state.day=day;state.claimed=[];save();}
  route = location.hash==='#walk' ? 'wander' : location.hash.slice(1);
  if (!Object.hasOwn(views,route)) route='home';
  document.title = route==='laboratory' ? 'Laboratory · IRIS' : screens[route] ? `${screens[route]} · IRIS` : title;
  document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current',a.hash===`#${route}`));
  document.body.dataset.screen = route;
  page.className = route==='wander'?'map':'';
  document.activeElement?.blur();
  page.replaceChildren();
  cleanup = views[route]();
  window.scrollTo(0,0);
}
window.onhashchange = render;
window.addEventListener('garden-growth',()=>{
  if (route==='garden') refreshBeds();
});
window.addEventListener('garden-return',()=>{if (route==='garden' || route==='cottage' || route==='laboratory') render();});
window.onpagehide = () => {if (map?.position) {state.position=map.position();save();}};
window.onpageshow = e => {if (e.persisted) render();};
function back() {
  if (modal.open) modal.close(); else location.hash='home';
}
window.onkeydown = e => {
  if (modal.open || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key==='Escape') back();
  if (route==='home' && e.key==='Enter' && document.activeElement===document.body) location.hash='wander';
  if (!map) return;
  if (e.key==='e' && !e.repeat) map.inspect();
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','s','w','d'].includes(e.key)) {keys.add(e.key);e.preventDefault();}
};
window.onkeyup = e => keys.delete(e.key);
window.onblur = () => {keys.clear();stick=[0,0];};
let previous = [], last=0;
function frame(now) {
  const pad = state.tester ? Array.from(navigator.getGamepads?.() || []).find(Boolean) : null;
  const pressed = pad?.buttons.map(b=>b.pressed) || [];
  const tap = n => pressed[n] && !previous[n];
  const axis = n => Math.abs(pad?.axes[n])>.2 ? pad.axes[n] : 0;
  const dx = axis(0)+stick[0]+Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a'));
  const dy = axis(1)+stick[1]+Number(keys.has('ArrowDown')||keys.has('s'))-Number(keys.has('ArrowUp')||keys.has('w'));
  if (tap(1)) back();
  else if (!modal.open && (tap(4)||tap(5))) location.hash=names[(names.indexOf(route)+(tap(4)?-1:1)+names.length)%names.length];
  else if ([12,13,14,15].some(tap)) {
    const controls = [...(modal.open?modal:document).querySelectorAll('button:enabled,a,input,summary,select,textarea')].filter(el=>el.getClientRects().length);
    const idx = controls.indexOf(document.activeElement);
    controls[idx<0?0:(idx+(tap(12)||tap(14)?-1:1)+controls.length)%controls.length]?.focus();
  } else if (tap(0)) {
    if (document.activeElement.matches('button,a,summary,input,select,textarea')) document.activeElement.click();
    else if (map) map.inspect();
    else if (route==='home') location.hash='wander';
    else page.querySelector('button,a')?.click();
  }
  previous = pressed;
  if (map && !modal.open) {
    if (dx||dy) document.activeElement.blur();
    map.update((now-last)/1000,dx,dy);
    $('#inspect').disabled=!map.nearby();
  }
  last=now;
  requestAnimationFrame(frame);
}
render();requestAnimationFrame(frame);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./offline.js').catch(() => notify('Offline reload unavailable in this browser.'));
}
let nextFullMoon=moonSeed(state).next;
setInterval(()=>{
  if (document.hidden || modal.open) return;
  if (Date.now()>=nextFullMoon) {
    const seed=moonSeed(state);
    nextFullMoon=seed.next;
    if (seed.available) notify('☾ Pandora’s seed has returned.');
  }
  const expired=clearExpired(state);
  if (expired.length) {save();window.dispatchEvent(new CustomEvent('iris-regrown',{detail:expired}));}
  if (state.day!==localDay()) {
    if (['garden','home'].includes(route)) return render();
    mondayGift();
  }
  if (map?.position) {state.position=map.position();save();}

},10000);
