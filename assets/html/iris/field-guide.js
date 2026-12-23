import {fieldTime, localFlora, metres} from './flora.js';

import {heritage, inspiration} from './heritage.js';
import {fictionalName} from './plants.js';
import {isOriginal,moonSeed} from './moon.js';
import {icon} from './illustrations.js';
import {resting,gather} from './forage.js';
import {fibreFor} from './studio.js';
import {state, save, studySeeds, regrowOriginal} from './save.js';
import {isWorld,isHybrid,regionalByKey,nearbyTraditions} from './regional.js';
import {speciesStudy} from './study-browser.js';
import {regionalThumbnail} from './sketch-growth.js';

const labels = ['Meadow','Wetland','Woodland'];
const obs = id => `https://www.inaturalist.org/observations/${id}`;
const taxon = id => `https://www.inaturalist.org/taxa/${id}`;
function link(url, text) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noreferrer';
  a.textContent = text;
  return a;
}
function add(parent, tag, text, className='') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  parent.append(el);
  return el;
}

// These strings come only from the bundled, curated reference catalogue.
export function references(i, regions=[]) {
  const base = inspiration('general',i);
  const stories = regions.map(key=>inspiration(key,i)).filter(ref=>ref.url!==base.url);
  return `<details class="sources"><summary>Real inspiration${stories.length?' & fantasy varieties':''}</summary>
    <p>${base.botanical}</p><a href="${base.url}" target="_blank" rel="noreferrer">${base.source} ↗</a>
    ${stories.map(ref=>`<h4>${fictionalName(ref.title)}</h4><p><b>Fictional variant:</b> ${ref.story}</p>
      <p><b>Real inspiration:</b> ${ref.motif} <a href="${ref.url}" target="_blank" rel="noreferrer">${ref.source} ↗</a></p>`).join('')}</details>`;
}

export function updateMoonSketch(link,seed) {
  const draft=state.moonDraft;
  const started=draft && (draft.strokes.length || draft.name.trim() || draft.latin.trim());
  link.dataset.draft=String(!!started);
  const title=started && draft.name.trim() || 'Pandora’s sketch';
  const action=started?'Continue sketch':'Draw a plant';
  link.querySelector('strong').textContent=title;
  link.querySelector('.moon-action').textContent=action;
  link.querySelector('.moon-status').textContent=seed.available?'1 seed ready':'Plant next full moon';
  const preview=link.querySelector('img');
  preview.hidden=!draft?.thumbnail;
  if (draft?.thumbnail && preview.getAttribute('src')!==draft.thumbnail) preview.src=draft.thumbnail;
  link.querySelector('svg').style.display=draft?.thumbnail?'none':'';
}

export function moonSketchLink(index) {
  const link=document.createElement('a');
  link.className='moon-sketch';
  link.href='./sketch.html?free'+(index===undefined?'':`#plot-${index+1}`);
  link.innerHTML=`${icon('pandora')}<img alt="" hidden><span><strong></strong><span class="moon-status muted"></span></span><span class="moon-action"></span>`;
  updateMoonSketch(link,moonSeed(state));
  return link;
}

// Only call with a fresh browser fix, never a map centre, search or sighting.
export function collectKeepsakes(fix,notify) {
  const nearby=nearbyTraditions(fix);
  if (!nearby) return 'Wait for a better GPS fix while stopped.';
  if (!nearby.length) return 'No cultural landmarks within 5 km.';
  const previous=state.keepsakes;
  const found=nearby.filter(item=>!previous?.includes(item.key));
  if (!found.length) return 'Nearby keepsakes already saved.';
  // Catalogue order avoids storing a sequence of visits in the garden backup.
  state.keepsakes=[...(previous||[]),...found.map(item=>item.key)].sort();
  if (!save()) {
    if (previous) state.keepsakes=previous;else delete state.keepsakes;
    return 'Keepsakes not saved. Try again.';
  }
  const message=found.length===1?`Saved ${found[0].name}.`:`Saved ${found.length} keepsakes.`;
  notify?.(message);
  return message;
}

// Collections are views of the same records, never extra seeds or duplicate sketches.
export function journalCollections(root) {
  const items=root.querySelector('[data-collection-items]');
  const filters=add(root,'div','','row collection-filter');
  filters.setAttribute('role','group');filters.setAttribute('aria-label','Journal collections');
  const hint=add(root,'p','','muted');hint.setAttribute('role','status');
  const visit=add(root,'div');
  const check=add(visit,'button','Save nearby keepsakes');
  const result=add(visit,'p','','muted');result.setAttribute('role','status');
  items.addEventListener('keepsakes-checked',()=>{
    result.textContent='Keepsake removed.';
    check.focus({preventScroll:true});
  });
  check.onclick=()=>{
    check.disabled=true;
    result.textContent='Checking your location…';
    const finish=fix=>{
      if (!check.isConnected) return;
      check.disabled=false;
      if (visit.hidden) {result.textContent='';return;}
      result.textContent=fix?collectKeepsakes(fix):'Location unavailable. Allow location access and try again.';
      root.dispatchEvent(new Event('keepsakes-checked'));
    };
    if (!navigator.geolocation) return finish();
    navigator.geolocation.getCurrentPosition(finish,()=>finish(),{enableHighAccuracy:true,maximumAge:0,timeout:12000});
  };
  const moon=add(root,'p','','muted');moon.dataset.moon='';
  const sketch=moonSketchLink();
  sketch.dataset.collections='moon';
  items.before(filters,sketch,hint,moon,visit);
  const empty=add(root,'div','','collection-empty');
  empty.hidden=true;
  const suggestions={
    local:['journal','Find a plant in Wander →','#wander'],

    folklore:['meadow','Look for stars in Wander →','#wander']
  };
  const views=[
    ['all','All',''],
    ['local','Field','Sketch the real plants you found in Wander.'],
    ['cultural','Culture','Find keepsakes within 5 km. Save the place, not your GPS coordinates.'],
    ['folklore','✦ Fantasy','Plants invented for IRIS, sometimes inspired by real places and traditions.'],
    ['moon','✦ Pandora','Draw anytime. Each full moon gives you one seed to plant a sketch or grow a variation.']
  ];
  for (const [key,label,description] of views) {
    const button=add(filters,'button',label);
    button.dataset.view=key;
    button.setAttribute('aria-pressed',String(key==='all'));
    button.onclick=()=>{
      for (const b of filters.children) b.setAttribute('aria-pressed',String(b===button));
      for (const block of root.querySelectorAll('[data-collections]')) {
        block.hidden=key!=='all' && !block.dataset.collections.split(' ').includes(key);
      }
      hint.textContent=description;hint.hidden=!description;
      moon.hidden=key!=='moon';
      visit.hidden=key!=='cultural';
      empty.hidden=!suggestions[key] || !!items.querySelector(`[data-collections~="${key}"]:not(.grid), [data-collections~="${key}"] .entry`);
      if (!empty.hidden) {
        const [glyph,text,href]=suggestions[key];
        empty.innerHTML=icon(glyph);
        if (href) add(empty,'a',text).href=href;else add(empty,'p',text);
      }
    };
  }
  hint.hidden=true;
}

export function bookmarks(root) {
  const studies=state.studies||[];
  function shelf(title,collections) {
    const section=add(root,'section','','panel');
    section.dataset.collections=collections;
    add(section,'h2',title);
    return section;
  }
  for (const item of studies.filter(item=>typeof item.id==='number')) {
    const section=shelf('Field sketch','local');
    const row=add(section,'div','','row rule');
    if (item.thumbnail) add(row,'img','','thumb').src=item.thumbnail;
    add(row,'a',item.name,'button').href=`./sketch.html?flora=${item.id}`;
    if (item.photo) row.append(link(obs(item.photo.source),'Photo source ↗'));
    else row.append(link(obs(item.id),'Observation ↗'),` by ${item.credit || 'iNaturalist contributor'}`);
    section.append(speciesStudy(item,{regionalNotes:false}));
  }
  if (state.keepsakes?.length) {
    const section=shelf('Place keepsakes','cultural');
    for (const key of state.keepsakes) {
      const item=regionalByKey.get(key);
      const entry=add(section,'details','','species-study');
      entry.dataset.keepsake=key;
      add(entry,'summary',`${item.place} · ${item.name}`);
      const {lat,lon}=item;
      const stamp=add(entry,'img','','place-stamp');stamp.alt='';
      entry.ontoggle=()=>{
        if (entry.open && !stamp.src) stamp.src=regionalThumbnail({id:key,name:item.name},1);
      };
      const note=add(entry,'p',item.note+' ','regional-note');
      note.append(link(item.url,item.source+' ↗'));
      const map=link(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=13/${lat}/${lon}`,'View cultural reference point on map ↗');
      map.setAttribute('aria-label',`Show ${item.place} on OpenStreetMap`);
      entry.append(map,speciesStudy({id:key,name:item.name},{regionalNotes:false}));
      add(entry,'button','Forget place').onclick=()=>{
        if (!confirm(`Remove the ${item.name} keepsake from your journal?`)) return;
        const previous=state.keepsakes;
        state.keepsakes=previous.filter(id=>id!==key);
        if (!save()) {state.keepsakes=previous;return;}
        root.dispatchEvent(new Event('keepsakes-checked',{bubbles:true}));
      };
    }
  }
  for (const item of studies.filter(item=>isWorld(item.id))) {
    const entry=add(root,'details','','species-study');
    entry.dataset.collections='';
    add(entry,'summary','World flora · '+item.name);
    entry.append(speciesStudy(item,{regionalNotes:false}));
  }
  const materials=studies.filter(item=>fibreFor(item.id));
  if (materials.length) {
    const section=shelf('✦ Fantasy · fibre plants','folklore');
    for (const item of materials) add(section,'p',`${fictionalName(item.name)} · ${fibreFor(item.id).cloth} · Seeds ${item.seeds}`);
  }
  const hybrids=studies.filter(item=>isHybrid(item.id));
  if (hybrids.length) {
    const section=shelf('✦ Laboratory hybrids','folklore');
    for (const item of hybrids) add(section,'p',`${fictionalName(item.name)} · Seeds ${item.seeds}`);
    add(section,'a','Experiment records').href='#laboratory';
  }
  const originals=studies.filter(item=>isOriginal(item.id));
  if (originals.length) {
    const section=shelf('✦ Pandora’s garden','moon');
    for (const item of originals) {
      const row=add(section,'div','','row rule');
      const ink=add(row,'img','','thumb');ink.src=item.thumbnail;ink.alt='Pandora’s sketch';
      add(row,'a',fictionalName(item.name),'button').href=`./sketch.html?original=${item.id}`;
      if (item.latin) add(row,'i',item.latin);
      const regrow=add(row,'button','Grow a variation');
      regrow.dataset.regrow=item.id;
      regrow.onclick=()=>{
        if (!moonSeed(state).available || !state.beds.includes(null)) return;
        if (!confirm(`Grow a new variation of ✦ ${item.name}? This uses Pandora’s seed. Your current sketch stays saved.`)) return;
        if (regrowOriginal(item)) location.hash='garden';
        else regrow.textContent='Not saved · retry';
      };
    }
  }
  if (!state.flora?.length) return;
  const section = add(root,'section','','panel');
  section.dataset.collections='';
  add(section,'h2','Real flora · reading list');
  add(section,'p','Public records you bookmarked, not personal sightings or collectible seeds.','muted');
  for (const item of state.flora) {
    const row = add(section,'div','','row rule');
    row.append(link(obs(item.id),`${item.name} · ${item.date} ↗`));
    if (item.taxonId) row.append(link(taxon(item.taxonId),'Species guide ↗'));
    row.append(speciesStudy(item,{regionalNotes:false}));
    add(row,'button','Remove').onclick = () => {
      const previous=state.flora;
      state.flora=previous.filter(e=>e.id!==item.id);
      if (!save()) {state.flora=previous;return;}
      row.remove();
      if (!state.flora.length) section.remove();
    };
  }
}

function locationBand(row,point) {
  const distance=metres(row,point);
  if (distance<500) return 'Within 500 m';
  const north=row.lat-point.lat;
  const east=((row.lon-point.lon+540)%360-180)*Math.cos(point.lat*Math.PI/180);
  const direction=['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(east,north)*4/Math.PI)+8)%8];
  return `Within ${Math.ceil(distance/1000)} km · ${direction}`;
}

function saved(row) {
  return state.flora?.some(item=>item.id===row.id || (row.taxonId && item.taxonId===row.taxonId));
}
function photograph(parent,row) {
  const photo=row.photo;
  const placeholder=add(parent,'span',photo?'Loading photo…':'Photo unavailable','muted');
  if (!photo) return;
  const image=new Image();
  image.alt=row.name;
  image.referrerPolicy='no-referrer';
  image.onload=()=>placeholder.replaceWith(image);
  image.onerror=()=>{placeholder.textContent='Photo unavailable';};
  image.src=photo.url;
}

function cooling(row) {
  return resting(state,row.spot) || row.legacy.some(key=>resting(state,key));
}

function plantCard(grid,row,currentPoint,changed,reachable,notify,follow,current) {
  const card=add(grid,'article','','panel');
  card.tabIndex=-1;
  card.dataset.record=row.id;
  const label=add(card,'small','','label');
  const figure=add(card,'figure','');
  photograph(figure,row);
  if (row.photo) {
    const {source,attribution,license}=row.photo;
    const caption=add(figure,'figcaption',attribution+' · ');
    if (source!==row.id) caption.append(link(obs(source),'Photo source ↗'),' · ');
    const path=license==='cc0'?'publicdomain/zero/1.0':`licenses/${license.slice(3)}/4.0`;
    caption.append(link(`https://creativecommons.org/${path}/`,'License ↗'));
  }
  add(card,'h3',row.common||row.name);
  if (row.common) add(card,'i',row.name);
  if (row.habitat) {
    const habitat=add(card,'p',row.habitat+' ');
    habitat.append(link(row.habitatUrl,'Habitat source ↗'));
  }
  add(card,'p',row.summary,'muted');
  card.append(speciesStudy(row));
  const source=add(card,'p','');
  source.append(link(obs(row.id),`${row.name} · ${row.date} ↗`),` by ${row.credit || 'iNaturalist contributor'}`);
  if (row.taxonId) card.append(link(taxon(row.taxonId),'Species, photos & seasonality ↗'));
  add(card,'small','Past sighting, not a guaranteed find. Saved links can reveal the area.');
  const actions=add(card,'div','','row');
  const followButton=follow && add(actions,'button','❀ Follow petals');
  if (followButton) followButton.onclick=follow;
  const {id,name,photo}=row;
  const findStudy=()=>state.studies?.find(item=>item.id===id);
  const collect=add(actions,'button','Collect seed');
  function update() {
    const latest=current(row), point=currentPoint();
    const stale=!latest;
    const regrowing=latest && cooling(latest);
    label.textContent=latest && point ? `Real flora · ${locationBand(latest,point)}` : 'Real flora';
    collect.disabled=stale || regrowing || !reachable(latest);
    collect.textContent=stale?'Report changed · reopen marker':regrowing?'Regrowing · check back later':
      collect.disabled?'Walk within 100 m with a fresh GPS signal':'Collect seed';
    button.disabled=stale || !!saved(row);
    button.textContent=saved(row)?'Saved in journal':'Save to journal';
    sketch.disabled=stale || (collect.disabled && !findStudy());
    if (followButton) followButton.disabled=stale;
  }
  function claim() {
    const existing=findStudy();
    // Later pages can add legacy cooldown IDs without replacing the nearest report.
    const latest=current(row);
    if (!latest) {update();return false;}
    if (cooling(latest)) {update();return !!existing;}
    if (!reachable(latest)) {update();notify('Walk within 100 m with a fresh GPS signal to collect.');return false;}
    const item=existing || {id,name,photo:photo??null,strokes:[],guide:!!photo,seeds:0};
    if (!existing && !photo) item.credit=row.credit || '';
    const seeds=studySeeds(item);
    if (!existing) (state.studies??=[]).push(item);
    item.seeds=seeds+1;
    const reward=gather(state,latest.spot,save);
    if (!reward) {
      item.seeds=seeds;
      if (!existing) state.studies.pop();
      return false;
    }
    changed();notify('+1 sketch seed · +1 regional seed'+reward.bonus);return true;
  }
  collect.onclick=claim;
  const reference=findStudy() || row;
  const sketch=add(actions,'button',reference.photo?'Sketch from photo':'Sketch freehand');
  sketch.onclick=()=>{
    if (current(row) && (claim() || findStudy())) location.href=`./sketch.html?flora=${id}`;
  };
  const button=add(actions,'button','Save to journal','primary');
  button.onclick=()=>{
    if (!current(row) || saved(row)) return;
    state.flora ??= [];
    const {id,taxonId,name,date}=row;
    state.flora.push({id,taxonId,name,date});
    if (!save()) {state.flora.pop();notify('Could not save this bookmark. Try again.');return;}
    changed();
  };
  update();
  return update;
}

export function fieldGuide(root,showFlora,tester,reachable,notify,currentPoint) {
  let sample=null, ranked=[], last=null, lastHour, tracked=null, updateCard;
  const fresh=()=>sample && Date.now()<sample.expires;
  const current=row=>fresh() && ranked.find(r=>r.id===row.id && r.spot===row.spot);
  let followSpot=null;
  function clear(renewing=false) {
    if (!renewing) followSpot=null;
    sample=last=tracked=null; ranked=[]; root.replaceChildren();
    changed();
  }
  function refresh(point) {
    if (!sample) return;
    if (!fresh()) return clear(true);
    const clock=fieldTime(point);
    if (last && lastHour===clock.hour && metres(last,point)<35) {
      // Accuracy and reach can change even when the ranking is unchanged.
      updateCard?.();
      return;
    }
    last=point;lastHour=clock.hour;
    ranked=localFlora(sample.results,point);
    tracked=ranked.find(row=>row.spot===followSpot) || null;
    ranked.sort((a,b)=>a.distance-b.distance || b.score-a.score);
    root.replaceChildren();
    if (!tester) return changed();
    if (!ranked.length) root.textContent='No eligible public plant records nearby. Searching again as you move.';
    else {
      for (const [index,row] of ranked.slice(0,3).entries()) {
        add(root,'button',`${saved(row)?'○':'❀'} ${row.common || row.name}`).onclick=()=>reveal(ranked,index);
      }
    }
    changed();
  }
  function changed() {
    updateCard?.();
    root.querySelectorAll('button').forEach((button,i)=>{
      button.textContent=`${saved(ranked[i])?'○':'❀'} ${ranked[i].common || ranked[i].name}`;
    });
    root.dispatchEvent(new Event('flora-change'));
  }
  const available=()=>!fresh()?[]:tester?ranked:ranked.filter(row=>!cooling(row));
  function reveal(rows,index=0) {
    if (!rows.length || !last) return;
    const selected=current(rows[index]);
    rows=rows.map(current).filter(row=>row && (tester || (reachable(row) && !cooling(row))));
    if (!rows.length) return notify('Walk within 100 m of the marker with a fresh GPS signal.');
    index=Math.max(0,rows.indexOf(selected));
    const content=showFlora();
    const nav=add(content,'div','','row');
    if (rows.length>1) {
      add(nav,'button','← Previous').onclick=()=>reveal(rows,(index+rows.length-1)%rows.length);
      add(nav,'small',`${index+1} / ${rows.length}`);
      add(nav,'button','Next →').onclick=()=>reveal(rows,(index+1)%rows.length);
    }
    updateCard=plantCard(content,rows[index],currentPoint,changed,reachable,notify,tester?()=>{
      tracked=current(rows[index]);
      followSpot=tracked?.spot;
      changed();
      content.closest('dialog').close();
    }:null,current);
    content.closest('dialog').scrollTop=0;
    content.querySelector('button:enabled')?.focus({preventScroll:true});
  }
  function featured() {
    if (tracked && fresh()) return tracked;
    const rows=available();
    const unsaved=rows.filter(row=>!saved(row));
    const pool=unsaved.length?unsaved:rows;
    return pool.find(row=>row.photo) ?? pool[0];
  }
  function inspect() {
    const row=featured();
    if (!row) return;
    if (tracked) reveal([tracked]);
    else reveal(ranked,ranked.indexOf(row));
  }
  function preview(button) {
    const row=featured();
    button.hidden=!row;
    if (!row) {button.replaceChildren();delete button.dataset.key;return;}
    const key=`${row.id}:${row.photo?.url}:${!!saved(row)}`;
    if (button.dataset.key===key) return;
    button.dataset.key=key;
    button.replaceChildren();
    photograph(button,row);
    const title=add(button,'span',`${saved(row)?'○':'❀'} ${row.common||row.name}`);
    if (row.common) add(title,'i',row.name);
    if (row.photo) add(title,'small',row.photo.attribution);
    add(title,'small','','flora-range');
    button.onclick=inspect;
  }
  return {tester,clear,refresh,reveal,saved,preview,inspect,featured,
    get tracking() {return !!tracked;},
    untrack() {followSpot=tracked=null;changed();},
    regrown:changed,
    audioIds(ids) {
      return ranked.filter(row=>ids.includes(row.spot) || row.legacy.some(id=>ids.includes(id)))
        .map(row=>`l${row.id}`);
    },
    get rows() {return available();},
    get hasReports() {return !!fresh() && ranked.length>0;},
    load(results,point,expires) {
      sample={results,expires};last=null;refresh(point);
    },
    encounter(item, point, fixed=false) {
      if (!point) return item;
      refresh(point);
      const clock=fieldTime(point), region=heritage(point.lat,point.lon);
      // Nearby habitat analogies influence, but never monopolise, fictional finds.
      const seed=parseInt(item.id.slice(-3),36);
      const candidates=ranked.filter(row=>row.affinity!==null && row.distance<750 &&
        (row.affinity===item.habitat || (!fixed && seed%3!==0))).slice(0,4);
      const match=candidates.length ? candidates[seed%candidates.length] : null;
      return {...item,clock,region,habitat:match?.affinity??item.habitat,
        evidence:tester && match ? {id:match.id,name:match.name} : null};
    }
  };
}

// Relative weights, not exclusions. The order matches the six fictional plates.
const rhythms = [
  ['spring','morning','Mist','Dew gathers in the bell on misty spring mornings.'],
  ['summer','afternoon','Clear','Its rays spread on clear summer afternoons.'],
  ['summer','morning','Clear','Warm, bright mornings open its floating petals.'],
  ['autumn','evening','Rain','The seed heads whisper at rainy autumn dusk.'],
  ['spring','morning','Rain','Look for new coils after spring rain in the shade.'],
  ['autumn','night','Mist','Papery lanterns catch the mist on autumn nights.']
];
export function fictionalStudy(base,roll,clock,weather) {
  const weight=([season,period,sky])=>1+2*Number(clock.season===season)+Number(clock.period===period)+Number(sky===weather);
  const a=weight(rhythms[base]), b=weight(rhythms[base+1]);
  return base + Number(roll>=100*a/(a+b));
}
export function fieldNote(i) {
  return `${labels[i>>1]} · ${rhythms[i][3]}`;
}
