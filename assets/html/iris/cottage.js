import {state,save,vaseCapacity} from './save.js';
import {drawCutting,pressedPalette} from './sketch-growth.js';
import {growthForm} from './regional.js';
import {ready as canCut,leaf,bloom,hour,pressTime,vaseLife,freshness} from './growth.js';
import {washes,sketchHue,plantName,pressPetal} from './herbarium.js';
import {art,plants} from './plants.js';
import {roomArt,ledges} from './cottage-art.js';

const spots=['Living room · coffee table','Living room · sideboard','Office · bookshelf','Office · desk'];
const flowerName=b=>plantName(state,b);
const stem=b=>b.study?`<img src="${b.thumbnail}" alt="${typeof b.study==='string'?'Regional garden study':'Your sketch'}">`:art(b.i);

let washId=0;
function cutStem(b) {
  if (b.study) {
    // Older cuttings only saved the drawing, not the planting's seed.
    const hue=sketchHue(b.study);
    return `<span class="cut-sketch" role="img" aria-label="${typeof b.study==='string'?'Regional garden study':'Your sketch'}" style="--hue:${hue};mask-image:url(${b.thumbnail})"></span>`;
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

function layout(flowers) {
  const n=flowers.length, back=Math.min(n,5);
  const slots=Array.from({length:n},(_,i)=>{
    const front=i>=back, count=front?n-back:back;
    const u=count===1?0:2*(front?i-back:i)/(count-1)-1;
    const width=Math.min((count-1)*26,front?68:84);
    const height=front?64:n>5?106:94;
    return {dx:u*width,dy:height-u*u*width*.52,scale:front ? .72 : n>5 ? .83 : 1};
  });
  // Keep the saved order for the individual controls; only sort the display.
  const placed=Array(n);
  const ranked=flowers.map((flower,index)=>{
    const kind=flower.study?growthForm(flowerName(flower)):'';
    const priority=['fern','vine','willow'].includes(kind)?0:['lily','lavender','foxglove'].includes(kind)?2:1;
    return {flower,index,priority};
  }).sort((a,b)=>b.priority-a.priority);
  const order=slots.map((_,i)=>i).sort((a,b)=>slots[b].dy-slots[a].dy);
  order.forEach((slot,i)=>{placed[slot]={...slots[slot],...ranked[i]};});
  return placed;
}

function arrangement(flowers,cut=true) {
  const stems=layout(flowers||[]).map(({flower:b,index,dx,dy,scale})=>{
    const generated=b.study && (b.at!==undefined || b.variant!==undefined);
    const transform=generated?'':`rotate(${Math.atan2(dx,dy)}rad) scale(${Math.min(scale,Math.hypot(dx,dy)/95)})`;
    const image=generated?`<canvas width="600" height="600" data-index="${index}" data-x="${dx}" data-y="${dy}" data-scale="${scale}" aria-hidden="true"></canvas>`:cut?cutStem(b):stem(b);
    return `<span data-freshness="${cut?freshness(state,b):''}" style="transform:${transform}">${image}</span>`;
  }).join('');
  return `<span class="arrangement">${stems}<svg viewBox="0 0 120 120" aria-hidden="true" fill="white" stroke="currentColor" stroke-width="1.8"><path d="M47 78Q60 75 73 78L70 86C85 97 78 115 71 117Q60 120 49 117C40 111 38 97 50 86ZM50 85Q60 88 70 85M47 99Q46 106 51 111"/>${flowers?'':'<path d="M54 100H66M60 94V106"/>'}</svg></span>`;
}
function paintArrangement(root,flowers,color=1) {
  for (const canvas of root.querySelectorAll('.arrangement canvas')) {
    const {index,x,y,scale}=canvas.dataset;
    const flower=flowers[index];
    drawCutting(canvas,flower,flowerName(flower),Number(x),Number(y),Number(scale),color);
  }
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
      paintArrangement(el,flowers);
      el.setAttribute('aria-label',`${spots[index]}: ${flowers?flowers.map(flowerName).join(', '):'Make bouquet'}`);
      el.onclick=()=>flowers?display(index):arrange(index);
    });
  }
  function display(index) {
    const vase=house.vases[index];
    const living=vase.filter(b=>!['Dried','Drying'].includes(freshness(state,b)));
    const refreshable=living.filter(b=>!b.refreshed);
    dialog(`<h2>${spots[index]}</h2>${arrangement(vase)}
      <p>${vase.length} / ${vaseCapacity} cuttings</p>
      ${vase.length<vaseCapacity?'<button data-add>Add cuttings</button>':''}<div class="vase-stems"></div>
      <p class="muted">Petals dry in your journal over 24 hours away.</p>
      <div class="row">${refreshable.length && state.mode!=='evergreen'?`<button data-refresh ${!state.drops?'disabled':''}>Fresh water · 1 drop (+2 days)</button>`:''}
      ${living.length?'<button data-dry>Dry bouquet · 24 h</button>':''}<a href="#journal">Journal ↗</a></div>
      <small>Move or swap</small><div class="row">${spots.map((name,i)=>i===index?'':`<button data-place="${i}">${name}</button>`).join('')}</div>
      <button data-clear>Clear vase</button>`);
    paintArrangement(content,vase);
    const add=content.querySelector('[data-add]');
    if (add) add.onclick=()=>arrange(index);
    for (const [position,b] of vase.entries()) {
      const row=document.createElement('div');row.className='row';
      const name=document.createElement('span'),button=document.createElement('button');
      const stage=freshness(state,b);
      const left=Math.ceil((vaseLife(state,b)-(b.cutAge||0)+(b.freshWater||0))/(24*hour));
      const timing=b.drying?` · ${Math.ceil(b.drying/hour)} h left`:stage==='Dried' || state.mode==='evergreen'?'':` · ${left} d left`;
      name.textContent=`${flowerName(b)} · ${stage}${timing}`;
      button.textContent=b.pressed?'In journal':'Press petal';
      button.disabled=!!b.pressed;
      button.onclick=()=>{
        const drying=stage==='Dried'?0:b.drying||pressTime;
        const palette=b.study && b.at!==undefined ? pressedPalette(b,flowerName(b),1) : undefined;
        if (pressPetal(state,b,save,{drying,palette})) display(index);
      };
      const remove=document.createElement('button');
      remove.textContent='Remove';remove.dataset.remove=position;
      remove.setAttribute('aria-label',`Remove ${flowerName(b)} · cutting ${position+1}`);
      remove.onclick=()=>{
        if (!confirm(`Remove ${flowerName(b)} from this vase?`)) return;
        const remaining=vase.filter((_,i)=>i!==position);
        house.vases[index]=remaining.length?remaining:null;
        if (!save()) {house.vases[index]=vase;return;}
        draw();
        if (remaining.length) display(index);else modal.close();
      };
      row.append(name,button,remove);content.querySelector('.vase-stems').append(row);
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
    const previous=house.vases[index], existing=previous||[];
    const capacity=vaseCapacity-existing.length;
    if (capacity<=0) return;
    const ready=state.beds.filter(b=>b && canCut(state,b));
    if (!ready.length) {
      dialog('<h2>No blooms ready</h2><p>Wait for regrowth or water thirsty plants. Your vase stays as it is.</p><a class="button" href="#garden">Open garden door</a>');return;
    }
    dialog(`<h2>${previous?'Add cuttings':'Make a bouquet'}</h2><div data-preview></div><p data-count role="status"></p><p>Cut plants regrow from leaf.</p><div class="row flower-picker"></div><button class="primary" data-cut disabled>Cut & place</button>`);
    const chosen=new Set(), cut=content.querySelector('[data-cut]');
    function refresh() {
      const preview=[...existing,...chosen];
      content.querySelector('[data-count]').textContent=`${preview.length} / ${vaseCapacity} cuttings`;
      content.querySelector('[data-preview]').innerHTML=arrangement(preview,false);
      paintArrangement(content,preview,0);
      cut.disabled=!chosen.size;
      content.querySelectorAll('[data-stem]').forEach((button,i)=>{
        const active=chosen.has(ready[i]);
        button.setAttribute('aria-pressed',active);
        button.disabled=!active && chosen.size>=capacity;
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
      if (!flowers.length || flowers.length>capacity || previous!==house.vases[index] ||
          flowers.some(b=>!state.beds.includes(b) || !canCut(state,b))) return;
      const additions=flowers.map(b=>({record:b.record,pressed:b.pressed,...(b.study?
        {study:b.study,thumbnail:b.thumbnail,variant:b.variant,at:b.at,age:b.age,growth:bloom}:{i:b.i})}));
      house.vases[index]=existing.concat(additions);
      for (const bed of flowers) {bed.growth=leaf;state.lineage[bed.record-1].cuts++;}
      if (!save()) {
        house.vases[index]=previous;
        for (const bed of flowers) {bed.growth=bloom;state.lineage[bed.record-1].cuts--;}
        return;
      }
      modal.close();draw();notify('Bouquet placed. Your plants will regrow.');
    };
    refresh();
  }
  draw();
}
