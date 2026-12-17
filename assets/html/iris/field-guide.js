import {fieldTime, localFlora, metres} from './flora.js';

import {heritage, inspiration} from './heritage.js';
import {resting,gather} from './forage.js';
import {fibreFor} from './studio.js';
import {state, save, studySeeds} from './save.js';
import {growthForm,regionalByKey,regionalNote} from './regional.js';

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
  return `<details class="sources"><summary>Botanical inspiration${stories.length?' & regional stories':''}</summary>
    <p>${base.botanical}</p><a href="${base.url}" target="_blank" rel="noreferrer">${base.source} ↗</a>
    ${stories.map(ref=>`<h4>${ref.title} · fiction</h4><p>${ref.note}</p><a href="${ref.url}" target="_blank" rel="noreferrer">${ref.source} ↗</a>`).join('')}</details>`;
}

export function bookmarks(root) {
  if (state.studies?.length) {
    const shelf=add(root,'section','','panel');
    const materials=state.studies.filter(item=>fibreFor(item.id));
    if (materials.length) add(shelf,'h2','Fictional fibre plants');
    for (const item of materials) add(shelf,'p',`${item.name} · ${fibreFor(item.id).cloth} · Seeds ${item.seeds}`);
    const local=state.studies.filter(item=>typeof item.id==='number');
    if (local.length) add(shelf,'h2','Local flora · sketches');
    for (const item of local) {
      const row=add(shelf,'div','','row rule');
      if (item.thumbnail) add(row,'img','','thumb').src=item.thumbnail;
      add(row,'a',item.name,'button').href=`./sketch.html?flora=${item.id}`;
      if (item.photo) row.append(link(obs(item.photo.source),'Photo source ↗'));
      else row.append(link(obs(item.id),'Observation ↗'),` by ${item.credit || 'iNaturalist contributor'}`);
    }
    const collection=state.studies.filter(item=>regionalByKey.has(item.id));
    if (collection.length) {
      add(shelf,'h2','Regional garden · cultural notes');
      for (const item of collection) shelf.append(regionalNote(regionalByKey.get(item.id)));
    }
  }
  if (!state.flora?.length) return;
  const section = add(root,'section','','panel');
  add(section,'h2','Real flora · reading list');
  add(section,'p','Public records you bookmarked, not personal sightings or collectible seeds.','muted');
  for (const item of state.flora) {
    const row = add(section,'div','','row rule');
    row.append(link(obs(item.id),`${item.name} · ${item.date} ↗`));
    if (item.taxonId) row.append(link(taxon(item.taxonId),'Species guide ↗'));
    add(row,'button','Remove').onclick = () => {
      state.flora=state.flora.filter(e=>e.id!==item.id);
      save(); row.remove();
      if (!state.flora.length) section.remove();
    };
  }
}

function locationBand(row,point) {
  if (row.distance<500) return 'Within 500 m';
  const north=row.lat-point.lat;
  const east=((row.lon-point.lon+540)%360-180)*Math.cos(point.lat*Math.PI/180);
  const direction=['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(east,north)*4/Math.PI)+8)%8];
  return `Within ${Math.ceil(row.distance/1000)} km · ${direction}`;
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

function plantCard(grid,row,point,changed,reachable,notify,follow) {
  const card=add(grid,'article','','panel');
  card.tabIndex=-1;
  card.dataset.record=row.id;
  add(card,'small',`Real flora · ${locationBand(row,point)}`,'label');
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
  const tradition=regionalByKey.get(growthForm(row.name));
  if (tradition) {
    const context=add(card,'details','');
    add(context,'summary','Related garden inspiration · not a species identification');
    context.append(regionalNote(tradition));
  }
  const source=add(card,'p','');
  source.append(link(obs(row.id),`${row.name} · ${row.date} ↗`),` by ${row.credit || 'iNaturalist contributor'}`);
  if (row.taxonId) card.append(link(taxon(row.taxonId),'Species, photos & seasonality ↗'));
  add(card,'small','Past sighting, not a guaranteed find. Saved links can reveal the area.');
  const actions=add(card,'div','','row');
  if (follow) add(actions,'button','❀ Follow petals').onclick=follow;
  const {id,name,photo}=row;
  const findStudy=()=>state.studies?.find(item=>item.id===id);
  const collect=add(actions,'button','Collect seed');
  function update() {
    collect.disabled=resting(state,`l${id}`);
    collect.textContent=collect.disabled?'Regrowing · check back later':'Collect seed';
  }
  function claim() {
    const existing=findStudy();
    if (resting(state,`l${id}`)) return !!existing;
    if (!reachable(row)) {notify('Walk within 100 m with a fresh GPS signal to collect.');return false;}
    const item=existing || {id,name,photo:photo??null,strokes:[],guide:!!photo,seeds:0};
    if (!existing && !photo) item.credit=row.credit || '';
    const seeds=studySeeds(item);
    if (!existing) (state.studies??=[]).push(item);
    item.seeds=seeds+1;
    const reward=gather(state,`l${id}`,save);
    if (!reward) {
      item.seeds=seeds;
      if (!existing) state.studies.pop();
      return false;
    }
    update();changed();notify('+1 sketch seed · +1 regional seed'+reward.bonus);return true;
  }
  update();collect.onclick=claim;
  const reference=findStudy() || row;
  add(actions,'button',reference.photo?'Sketch from photo':'Sketch freehand').onclick=()=>{
    if (claim() || findStudy()) location.href=`./sketch.html?flora=${id}`;
  };
  const button=add(actions,'button','Save to journal','primary');
  button.disabled=!!saved(row);
  if (button.disabled) button.textContent='Saved in journal';
  button.onclick=()=>{
    state.flora ??= [];
    const {id,taxonId,name,date}=row;
    state.flora.push({id,taxonId,name,date});
    save(); button.disabled=true; button.textContent='Saved in journal';changed();
  };
}

export function fieldGuide(root,showFlora,tester,reachable,notify) {
  let sample=null, ranked=[], last=null, lastHour, tracked=null;
  function clear() {
    sample=last=tracked=null; ranked=[]; root.replaceChildren();
    root.dispatchEvent(new Event('flora-change'));
  }
  function refresh(point) {
    if (!sample) return;
    const clock=fieldTime(point);
    if (last && lastHour===clock.hour && metres(last,point)<35) return;
    last=point;lastHour=clock.hour;
    ranked=localFlora(sample.results,point);
    if (tracked) {
      tracked.distance=metres(point,tracked);
      if (tracked.distance>5000) tracked=null;
      else if (!ranked.some(row=>row.id===tracked.id || (tracked.taxonId && row.taxonId===tracked.taxonId))) ranked.push(tracked);
    }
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
    root.querySelectorAll('button').forEach((button,i)=>{
      if (saved(ranked[i])) button.textContent=`○ ${ranked[i].common || ranked[i].name}`;
    });
    root.dispatchEvent(new Event('flora-change'));
  }
  const available=()=>tester?ranked:ranked.filter(row=>!resting(state,`l${row.id}`));
  function reveal(rows,index=0) {
    if (!rows.length || !last) return;
    if (!tester) {
      const selected=rows[index];
      rows=rows.filter(row=>reachable(row) && !resting(state,`l${row.id}`));
      if (!rows.length) return notify('Walk within 100 m of the marker with a fresh GPS signal.');
      index=Math.max(0,rows.indexOf(selected));
    }
    const content=showFlora();
    const nav=add(content,'div','','row');
    if (rows.length>1) {
      add(nav,'button','← Previous').onclick=()=>reveal(rows,(index+rows.length-1)%rows.length);
      add(nav,'small',`${index+1} / ${rows.length}`);
      add(nav,'button','Next →').onclick=()=>reveal(rows,(index+1)%rows.length);
    }
    plantCard(content,rows[index],last,changed,reachable,notify,tester?()=>{
      tracked=rows[index];
      changed();
      content.closest('dialog').close();
    }:null);
    content.closest('dialog').scrollTop=0;
    content.querySelector('button:enabled')?.focus({preventScroll:true});
  }
  function featured() {
    if (tracked) return tracked;
    const rows=available();
    const fresh=rows.filter(row=>!saved(row));
    const pool=fresh.length?fresh:rows;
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
    untrack() {tracked=null;changed();},
    regrown:changed,
    get rows() {return available();},
    load(results,point) {
      sample={results,lat:point.lat,lon:point.lon};last=null;refresh(point);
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
