import {plants,fictionalName} from './plants.js';
import {pressTime} from './growth.js';
import {isRegional,isWorld} from './regional.js';
import {isOriginal} from './moon.js';
import {inspiration} from './heritage.js';

// One-based numbers are permanent journal references, independent of plot or vase.
export function register(world,bed,parent=0) {
  const records=world.lineage??=[];
  if (bed.record) return records[bed.record-1];
  const plant=bed.study?{study:bed.study}:{i:bed.i,region:bed.region};
  const record={...plant,parent,generation:parent?records[parent-1].generation+1:1,
    at:bed.at,blooms:bed.growth>=48*3600000?1:0,cuts:0};
  bed.record=records.push(record);
  return record;
}

export function archive(world,bed,ending) {
  const record=register(world,bed);
  record.end=ending;
  record.age=bed.age||0;
  record.ended=Date.now();
}
export function plantName(world,b) {
  if (!b.study && b.region) return inspiration(b.region,b.i).title;
  return b.study?world.studies.find(s=>s.id===b.study).name:plants[b.i].name;
}
export function plantLabel(world,b) {
  const name=plantName(world,b);
  // Numeric studies are observations; non-regional string IDs are fibres or originals.
  return !b.study || (typeof b.study==='string' && !isRegional(b.study)) ? fictionalName(name) : name;
}
const paletteIndex=id=>isWorld(id)||isOriginal(id)?Number(id.slice(5)):typeof id==='string'?id.charCodeAt(0)+id.length:id;
export const sketchHue=id=>[279,339,213,20,164][paletteIndex(id)%5];
export const washes=[
  ['#7952bc','#b78bf0',48], ['#b75e13','#f4b82e',48],
  ['#b53e77','#f08fac',55], ['#823e24','#c3733c',38],
  ['#236658','#80ae4c',54], ['#376c45','#e56527',51]
];
const shapes=[
  'M49 97Q17 90 19 31L29 19L42 24L54 12L68 22L80 19Q85 76 49 97Z',
  'M49 97Q16 45 36 7L49 22L63 5Q83 57 49 97Z',
  'M49 97Q1 63 50 5Q96 63 49 97Z',
  'M49 97Q24 63 36 17Q48 -3 62 17Q70 64 49 97Z',
  'M49 97Q11 69 21 35L30 45Q23 25 54 5Q76 23 67 46L78 35Q82 72 49 97Z',
  'M49 97C40 70 5 48 27 19Q50 0 73 19C93 48 61 70 49 97Z'
];
// Local observations have numeric study IDs; regional studies use string keys.
export function petalRange(plant,world) {
  if (typeof plant.study==='number') return [6,10];
  if (!isRegional(plant.study)) return [3,5];
  // A cutting shares its parent's record. Spent petals still count toward the cap.
  const picked=plant.record ? (world?.petals||[]).reduce((n,p)=>
    p.record===plant.record ? n+(p.picked??2) : n,0) : 0;
  const remaining=Math.max(0,2-picked);
  return [Math.min(1,remaining),remaining];
}

export function pressPetal(world,plant,save,{drying=pressTime,palette,yieldCount}={}) {
  if (plant.pressed) return false;
  const specimen=plant.study?{study:plant.study}:{i:plant.i,region:plant.region};
  const [min,max]=petalRange(plant,world);
  const loose=yieldCount??(min+Math.floor(Math.random()*(max-min+1)));
  const previousPetals=world.petals, previousPressed=plant.pressed;
  const print={...specimen,record:plant.record,at:Date.now(),drying,note:'',palette,loose};
  if (isRegional(plant.study)) print.picked=loose;
  (world.petals??=[]).push(print);
  // Splitting a bloom between pots and vases must not multiply its dye yield.
  // Fibre stems are individually harvested for one petal each instead.
  const cycle=plant.cycle??world.lineage?.[plant.record-1]?.blooms;
  const siblings=[];
  if (plant.record && cycle!==undefined && yieldCount===undefined && !isRegional(plant.study)) {
    const bed=world.beds.find(b=>b?.record===plant.record);
    if (bed && bed!==plant && !bed.pressed && world.lineage[bed.record-1].blooms===cycle) siblings.push(bed);
    for (const stem of (world.cottage?.vases||[]).flat()) {
      if (stem?.record===plant.record && stem.cycle===cycle && stem!==plant && !stem.pressed) siblings.push(stem);
    }
  }
  for (const b of siblings) b.pressed=true;
  plant.pressed=true;
  if (save()) return true;
  for (const b of siblings) delete b.pressed;
  if (previousPetals) previousPetals.pop(); else delete world.petals;
  if (previousPressed===undefined) delete plant.pressed; else plant.pressed=previousPressed;
  return false;
}

function petalArt(item,index) {
  const hue=sketchHue(item.study);
  const [ink,wash,tip]=item.palette ?? (item.study?[`hsl(${hue} 55% 34%)`,`hsl(${hue} 68% 61%)`]:washes[item.i]);
  const id=`pressed-${index}`;
  const shape=shapes[item.study?paletteIndex(item.study)%shapes.length:item.i];
  return `<svg class="petal-print" viewBox="0 0 100 110" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="1.2">
    ${item.palette?`<defs><linearGradient id="${id}" x2="0" y1="1" y2="0"><stop stop-color="${wash}"/><stop offset="1" stop-color="${tip}"/></linearGradient></defs>`:''}
    <path d="${shape}" fill="${item.palette?`url(#${id})`:wash}" fill-opacity="${item.palette?1:.74}"/><path d="M49 98Q56 54 49 26M50 89Q47 58 34 38M50 88Q56 61 65 39M51 71L42 48M52 73L59 54" opacity=".7"/>
    <path d="M30 31Q21 54 41 75" stroke="white" stroke-width="3" opacity=".32"/></svg>`;
}
const date=t=>new Date(t).toLocaleDateString();
export function herbarium(page,world,save) {
  const ledger=document.createElement('details');
  const generations=[];
  function openRecord(id) {
    ledger.open=true;
    generations[id-1].focus();
  }
  if (world.petals?.length) {
    const shelf=document.createElement('section');
    shelf.className='panel';
    shelf.innerHTML='<h2>Petal press</h2><div class="grid"></div>';
    for (const [index,item] of [...world.petals].reverse().entries()) {
      const card=document.createElement('article');
      card.className='pressed-petal';
      const left=Math.ceil(item.drying/3600000);
      card.innerHTML=`${petalArt(item,index)}<h3></h3><small>${left?`Drying · ${left} h away left`:'Pressed'} · ${date(item.at)} · ${item.loose||0} dye petals</small>
        <input maxlength="240" placeholder="A memory…" aria-label="Petal memory">`;
      const title=card.querySelector('h3');
      title.textContent=plantLabel(world,item);
      if (item.record) {
        const link=document.createElement('button');
        link.textContent=`#${item.record} · Generation ${world.lineage[item.record-1].generation}`;
        link.onclick=()=>openRecord(item.record);
        title.after(link);
      }
      const note=card.querySelector('input');
      const offset=world.petals.length-1-index;
      note.value=item.note;note.oninput=()=>{world.petals[offset].note=note.value;save();};
      shelf.querySelector('.grid').append(card);
    }
    page.append(shelf);
  }
  if (!world.lineage?.length) return;
  ledger.className='panel lineage';
  ledger.innerHTML=`<summary>Plant lineage · ${world.lineage.length}</summary>`;
  world.lineage.forEach((r,index)=>{
    const id=index+1, bed=world.beds.find(b=>b?.record===id);
    const line=document.createElement('article');
    line.id=`plant-${id}`;
    const age=Math.floor((bed?.age??r.age??0)/86400000);
    const status=bed?.dead==='age'?'Natural death':bed?.dead==='drought'?'Drought':r.end||'Growing';
    line.innerHTML=`<h3></h3><small>Generation ${r.generation} · ${date(r.at)} · ${status}${r.ended?' '+date(r.ended):''}</small>
      <p>${age} garden days · Blooms ${r.blooms} · Cuttings ${r.cuts}</p>`;
    line.querySelector('h3').textContent=`#${id} · ${plantLabel(world,r)}`;
    if (r.parent) {
      const parent=document.createElement('button');
      parent.textContent=`↑ Parent #${r.parent}`;
      parent.onclick=()=>openRecord(r.parent);
      line.append(parent);
    }
    line.tabIndex=-1;generations.push(line);
  });
  for (let i=generations.length-1;i>=0;i--) ledger.append(generations[i]);
  page.append(ledger);
}
