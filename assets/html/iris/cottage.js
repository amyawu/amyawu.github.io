import {state,save} from './save.js';
import {ready as canCut,leaf,bloom,hour,pressTime,vaseLife,freshness} from './growth.js';
import {washes,sketchHue,plantName} from './herbarium.js';
import {art,plants} from './plants.js';
import {roomArt,ledges} from './cottage-art.js';

const spots=['Living room · coffee table','Living room · sideboard','Office · bookshelf','Office · desk'];
const flowerName=b=>plantName(state,b);
const stem=b=>b.study?`<img src="${b.thumbnail}" alt="Your sketch">`:art(b.i);

let washId=0;
function cutStem(b) {
  if (b.study) {
    // The transparent ink thumbnail doubles as a mask; the saved sketch stays untouched.
    const hue=sketchHue(b.study);
    return `<span class="cut-sketch" role="img" aria-label="Your sketch" style="--hue:${hue};mask-image:url(${b.thumbnail})"></span>`;
  }
  return washedFlower(b.i);
}

export function washedFlower(i,color=1) {
  const [top,petals,split]=washes[i];
  const base=i===5?'#b33d19':'#356344';
  const id=`wash-${++washId}`;
  const plant=plants[i];
  return `<svg viewBox="0 0 980 700" role="img" aria-label="${plant.name}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="${split-8}%" stop-color="${petals}"/><stop offset="${split+8}%" stop-color="${base}"/></linearGradient></defs>
    ${color<1?`<path d="${plant.path}" stroke="currentColor" fill="none" opacity="${1-color}"/>`:''}
    <path d="${plant.path}" opacity="${color}" stroke="url(#${id})" fill="url(#${id})" fill-opacity=".48"/>
  </svg>`;
}

function arrangement(flowers,cut=true) {
  const stems=flowers?.map((b,i)=>`<span data-freshness="${cut?freshness(state,b):''}" style="transform:rotate(${(i-(flowers.length-1)/2)*31}deg)">${cut?cutStem(b):stem(b)}</span>`).join('')||'';
  return `<span class="arrangement">${stems}<svg viewBox="0 0 120 120" aria-hidden="true" fill="white" stroke="currentColor" stroke-width="1.8">${flowers?'<path fill="none" d="M60 80Q58 65 60 55M58 80Q54 69 49 65M63 80Q65 70 71 63"/>':''}<path d="M47 78Q60 75 73 78L70 86C85 97 78 115 71 117Q60 120 49 117C40 111 38 97 50 86ZM50 85Q60 88 70 85M47 99Q46 106 51 111"/>${flowers?'':'<path d="M54 100H66M60 94V106"/>'}</svg></span>`;
}
export function cottage(page,dialog,notify) {
  const house=state.cottage??={style:'country',room:'living',vases:[null,null,null,null]};
  const modal=document.querySelector('dialog');
  const content=modal.querySelector('section');
  function update() {save();modal.close();draw();}
  function draw() {
    const offset=house.room==='living'?0:2;
    page.innerHTML=`<div class="row spread"><h1>My cottage</h1><div class="row"><button data-style="country" aria-pressed="${house.style==='country'}">Country</button><button data-style="modern" aria-pressed="${house.style==='modern'}">Modern</button></div></div>
      <div class="room">${roomArt(house.style,house.room)}
        ${ledges[house.room].map(([x,y],i)=>`<button class="vase" data-slot="${offset+i}" style="left:${x/800*100}%;bottom:${(450-y)/450*100}%">${arrangement(house.vases[offset+i])}</button>`).join('')}
        <a class="garden-door" href="#garden" aria-label="Open garden door"><span>Garden ↗</span></a>
      </div>
      <div class="row rooms"><button data-room="living" aria-pressed="${!offset}">Living room</button><button data-room="office" aria-pressed="${!!offset}">Office</button></div>
      <p class="muted">Tap a vase to arrange flowers.</p>`;
    page.querySelectorAll('[data-style]').forEach(el=>el.onclick=()=>{house.style=el.dataset.style;update();});
    page.querySelectorAll('[data-room]').forEach(el=>el.onclick=()=>{house.room=el.dataset.room;update();});
    page.querySelectorAll('[data-slot]').forEach(el=>{
      const index=Number(el.dataset.slot), flowers=house.vases[index];
      el.setAttribute('aria-label',`${spots[index]}: ${flowers?flowers.map(flowerName).join(', '):'Make bouquet'}`);
      el.onclick=()=>flowers?display(index):arrange(index);
    });
  }
  function display(index) {
    const vase=house.vases[index];
    const living=vase.filter(b=>!['Dried','Drying'].includes(freshness(state,b)));
    const refreshable=living.filter(b=>!b.refreshed);
    dialog(`<h2>${spots[index]}</h2>${arrangement(vase)}<div class="vase-stems"></div>
      <p class="muted">Petals dry in your journal over 24 hours away.</p>
      <div class="row">${refreshable.length && state.mode!=='evergreen'?`<button data-refresh ${!state.drops?'disabled':''}>Fresh water · 1 drop (+2 days)</button>`:''}
      ${living.length?'<button data-dry>Dry bouquet · 24 h</button>':''}<a href="#journal">Journal ↗</a></div>
      <small>Move or swap</small><div class="row">${spots.map((name,i)=>i===index?'':`<button data-place="${i}">${name}</button>`).join('')}</div>
      <button data-clear>Clear vase</button>`);
    for (const b of vase) {
      const row=document.createElement('div');row.className='row';
      const name=document.createElement('span'),button=document.createElement('button');
      const stage=freshness(state,b);
      const left=Math.ceil((vaseLife(state,b)-(b.cutAge||0)+(b.freshWater||0))/(24*hour));
      const timing=b.drying?` · ${Math.ceil(b.drying/hour)} h left`:stage==='Dried' || state.mode==='evergreen'?'':` · ${left} d left`;
      name.textContent=`${flowerName(b)} · ${stage}${timing}`;
      button.textContent=b.pressed?'In journal':'Press petal';
      button.disabled=!!b.pressed;
      button.onclick=()=>{
        const specimen=b.study?{study:b.study}:{i:b.i};
        (state.petals??=[]).push({...specimen,record:b.record,at:Date.now(),drying:stage==='Dried'?0:b.drying||pressTime,note:''});
        b.pressed=true;
        if (!save()) {state.petals.pop();b.pressed=false;return;}
        display(index);
      };
      row.append(name,button);content.querySelector('.vase-stems').append(row);
    }
    const refresh=content.querySelector('[data-refresh]');
    if (refresh) refresh.onclick=()=>{
      if (!state.drops) return;
      state.drops--;
      for (const b of refreshable) {b.freshWater=48*hour;b.refreshed=true;}
      save();display(index);
    };
    const dry=content.querySelector('[data-dry]');
    if (dry) dry.onclick=()=>{
      for (const b of living) b.drying=pressTime;
      save();display(index);
    };
    content.querySelectorAll('[data-place]').forEach(el=>el.onclick=()=>{
      const to=Number(el.dataset.place);
      [house.vases[index],house.vases[to]]=[house.vases[to],house.vases[index]];
      house.room=to<2?'living':'office';update();
    });
    content.querySelector('[data-clear]').onclick=()=>{
      if (!confirm('Discard this bouquet? The garden plants will keep growing.')) return;
      house.vases[index]=null;update();
    };
  }
  function arrange(index) {
    const ready=state.beds.filter(b=>b && canCut(state,b));
    if (!ready.length) {
      dialog('<h2>An empty vase</h2><p>Choose a healthy bloom. Thirsty plants need water first.</p><a class="button" href="#garden">Open garden door</a>');return;
    }
    dialog(`<h2>Make a bouquet</h2><div data-preview></div><p>Choose up to three blooms. Cut plants regrow from leaf.</p><div class="row flower-picker"></div><button class="primary" data-cut disabled>Cut & place</button>`);
    const chosen=new Set(), cut=content.querySelector('[data-cut]');
    function refresh() {
      content.querySelector('[data-preview]').innerHTML=arrangement([...chosen],false);
      cut.disabled=!chosen.size;
      content.querySelectorAll('[data-stem]').forEach((button,i)=>{
        const active=chosen.has(ready[i]);
        button.setAttribute('aria-pressed',active);
        button.disabled=!active && chosen.size===3;
      });
    }
    for (const bed of ready) {
      const button=document.createElement('button');
      button.dataset.stem=state.beds.indexOf(bed);
      button.innerHTML=stem(bed);
      button.append(flowerName(bed));
      button.onclick=()=>{if (!chosen.delete(bed)) chosen.add(bed);refresh();};
      content.querySelector('.flower-picker').append(button);
    }
    cut.onclick=()=>{
      const flowers=[...chosen];
      house.vases[index]=flowers.map(b=>({record:b.record,...(b.study?{study:b.study,thumbnail:b.thumbnail}:{i:b.i})}));
      for (const bed of flowers) {bed.growth=leaf;state.lineage[bed.record-1].cuts++;}
      if (!save()) {
        house.vases[index]=null;
        for (const bed of flowers) {bed.growth=bloom;state.lineage[bed.record-1].cuts--;}
        return;
      }
      modal.close();draw();notify('Bouquet placed. Your plants will regrow.');
    };
    refresh();
  }
  draw();
}
