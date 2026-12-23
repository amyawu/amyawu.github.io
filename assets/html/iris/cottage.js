import {state,save,vaseCapacity} from './save.js';
import {availableStems,drawCutting,drawStudy,pressedPalette} from './sketch-growth.js';
import {regional,regionalByKey} from './regional.js';
import {ready as canCut,bloom,hour,pressTime,vaseLife,freshness} from './growth.js';
import {archive,washes,sketchHue,plantName,plantLabel,pressPetal,petalRange} from './herbarium.js';
import {plants,plateOutline} from './plants.js';

import {folklorePattern,inspiration} from './heritage.js';
import {blend,tintRoom,drawFibre,fibreFor,fibrePalette,fibreStems} from './studio.js';
import {workshop} from './decorate.js';
import {roomArt,ledges} from './cottage-art.js';
import {icon} from './illustrations.js';
import {bouquetRest,bouquetMotion,cuttingMotion,lowerStem,shootWarp,inkWarp,lanternPath,threadbellPath} from './cutting-motion.js';

const spots=['Living room · coffee table','Living room · sideboard','Office · bookshelf','Office · desk'];
const flowerName=b=>regionalByKey.get(b.study)?.name??plantName(state,b);
const flowerLabel=b=>regionalByKey.get(b.study)?.name??plantLabel(state,b);

function randomBouquet(size,previous) {
  const total=regional.length+plants.length;
  const pick=limit=>Math.floor(Math.random()*limit);
  const ids=Array.from({length:size||1+pick(vaseCapacity)},()=>pick(total));
  const signature=()=>[...ids].sort((a,b)=>a-b).join(',');
  // A different placement of the same species still counts as the same bouquet.
  if (signature()===previous) ids[0]=(ids[0]+1+pick(total-1))%total;
  const flowers=ids.map(i=>i<plants.length?{i}:{
    study:regional[i-plants.length].key,variant:crypto.getRandomValues(new Uint32Array(1))[0],growth:bloom
  });
  return {flowers,signature:signature()};
}
function plate(b) {
  const host=b.traits?.host;
  return host?.i===undefined?b:{...b,...host,study:undefined};
}
function flowerIcon(button,bed) {
  bed=plate(bed);
  if (!bed.study) {
    button.innerHTML=washedFlower(bed.i,1,bed.region,bed.traits?.petals);
    button.firstChild.setAttribute('aria-hidden','true');
    return;
  }
  const canvas=document.createElement('canvas');
  canvas.width=196;canvas.height=140;
  button.append(canvas);
  if (fibreFor(bed.study)) drawFibre(canvas,bed,1);
  else drawStudy(canvas,bed,1,false,flowerName(bed));
}

let washId=0;
// Base coordinates and natural lean in each original 980 × 700 plate.
const anchors=[[465,610,-7],[478,628,-2],[490,422,0],[500,596,0],[407,623,-10],[286,613,-31]];
function cuttingPose(i,bend,motion) {
  const [x,y,angle]=anchors[i];
  const length=plants[i].blossom ? 286 : 188;
  const links=motion && lowerStem(length,bend,motion).map(([x,y])=>[500+x,672+y]);
  const [tipX,tipY]=links ? links.at(-1) : [500+length*Math.sin(bend)/2,672-length*(1+Math.cos(bend))/2];
  const size=plants[i].blossom ? .8 : .72;
  const side=plants[i].fork && bend<0 ? -1 : 1;
  return {
    stem:links ? `M500 672 L${links.join(' ')}` : `M500 672 Q500 ${672-length/2} ${tipX} ${tipY}`,
    head:`translate(${tipX} ${tipY}) rotate(${side*angle+bend*180/Math.PI}) scale(${side*size} ${size}) translate(${-x} ${-y})`
  };
}
function cutStem(b,bend) {
  if (b.study) {
    // Older cuttings only saved the drawing, not the planting's seed.
    const hue=sketchHue(b.study);
    return `<span class="cut-sketch" role="img" aria-label="${typeof b.study==='string'?'Regional garden study':'Your sketch'}" style="--hue:${hue};mask-image:url(${b.thumbnail})"></span>`;
  }
  const plant=plants[b.i];
  const path=plant.blossom ?? plant.cutting ?? plant.path;
  const pose=cuttingPose(b.i,bend);

  return `<svg viewBox="0 0 1000 700" role="img" aria-label="${flowerLabel(b)}" stroke-linejoin="round" stroke-linecap="round">
    <path d="${pose.stem}" fill="none" stroke="#356344" stroke-width="12"/>
    <g transform="${pose.head}">
      ${cuttingWash(b,path)}
    </g></svg>`;
}

// The plates are pen drawings: closing every open curve paints wedges across
// stems and veins. Select silhouettes separately from their detail strokes.
function cuttingLayers(i,path,petalsOnly=false) {
  const parts=path.match(/M[^M]+/g);
  const pick=(...indices)=>indices.map(j=>parts[j]).join(' ');
  const head=new Set();
  let leaves='',petals='',detail='';
  if (i===0) {
    for (const j of [1,2,3,4,8,9,10,11,12,13,14,15]) head.add(j);
    // The final quadratic on each leaf is its midrib, not its edge.
    leaves=[5,6].map(j=>parts[j].slice(0,parts[j].lastIndexOf('Q'))).join(' ');
    petals=petalsOnly?pick(1):pick(1,8,15);
    if (petalsOnly) detail=pick(8,15);
  } else if (i===1) {
    for (let j=12;j<parts.length;j++) head.add(j);
    leaves=pick(2,7,11);
    petals=pick(...(petalsOnly?[]:[12]),...Array.from({length:13},(_,j)=>13+3*j));
    if (petalsOnly) detail=pick(12);

  } else if (i===3) {
    for (let j=2;j<26;j++) if (j!==13 && j!==14) head.add(j);
    leaves=pick(26,28,30,32,34);
    petals=pick(2,15);
  } else if (i===4) {
    leaves=pick(2,4,6,8,10,12,13,15,17,19);
  } else if (i===5) {
    // The hanging husk is drawn separately, in front of these leaves.
    leaves=pick(2,8,11,19,24,28);
  }
  return {leaves,petals,detail,stem:parts.filter((_,j)=>!head.has(j)).join(' '),
    bloom:parts.filter((_,j)=>head.has(j)).join(' ')};
}

function cuttingWash(b,path,garden=false) {
  const pattern=folklorePattern(b.region);
  const [outline,pigment,motif]=pattern || washes[b.i];
  const id=`wash-${++washId}`;
  const plant=plants[b.i];
  const mixed=b.traits?.petals && blend(b.traits.petals);
  const wash=colour=>`color-mix(in srgb, ${colour} 38%, var(--paper))`;
  const original=wash(pigment);
  // Tidecup's overlapping petals need opaque washes, including on the front cup.
  const recolour=plant.petals && mixed && mixed!==pigment;
  const ink=recolour?`color-mix(in srgb, ${mixed} 62%, black)`:outline;
  const tint=plant.petals?wash(mixed||pigment):mixed||original;
  const tile=pattern?`<defs><pattern id="${id}" width="64" height="48" patternUnits="userSpaceOnUse"><path d="${motif}" stroke="${ink}" stroke-width="5" fill="none"/></pattern></defs>`:'';
  const leaf=b.i===4?tint:'color-mix(in srgb, #72a67a 34%, var(--paper))';
  if (plant.petals) {
    // Opaque front petals cover the hidden edges of the petals behind them.
    const petals=plant.petals.map(d=>`<path d="${d}"/>`).join('');
    return `${tile}<g data-ink="petals" stroke="${ink}" fill="${tint}">${petals}</g>
      ${pattern?`<path d="${plant.petals.join(' ')}" fill="url(#${id})" stroke="none"/>`:''}
      <path data-ink="bloom" d="${plant.veins}" fill="none" stroke="${ink}"/>`;
  }
  const layers=cuttingLayers(b.i,plant.fruit?path.replace(plant.fruit,''):path,!!mixed);
  const line=(key,stroke,fill='none')=>layers[key]?`<path data-ink="${key}" d="${layers[key]}" stroke="${stroke}" fill="${fill}"/>`:'';
  if (plant.fruit) {
    if (!garden) return `${tile}<path data-ink="leaves" data-tint="${tint}" fill="${leaf}" stroke="none"/>${line('stem','#356344')}`;
    const husk=plant.fruit.split('M',3).join('M')+'Z';
    return `${tile}${line('leaves','none',leaf)}${line('stem','#356344')}
      <path data-ink="petals" d="${husk}" fill="${tint}" stroke="none"/>
      ${pattern?`<path d="${husk}" fill="url(#${id})" stroke="none"/>`:''}
      <path d="${plant.fruit}" fill="none" stroke="${pattern?ink:'#b33d19'}"/>`;
  }
  return `${tile}${line('leaves','none',leaf)}${line('stem',b.i===4?ink:'#356344')}
    ${line('detail','none',original)}${line('petals','none',tint)}${line('bloom',ink)}
    ${pattern?line(b.i===4?'leaves':'petals','none',`url(#${id})`)+line('detail','none',`url(#${id})`):''}`;
}

export function washedFlower(i,color=1,region,cross) {
  const title=folklorePattern(region)?inspiration(region,i).title:plants[i].name;
  const plant=plants[i];
  const drawing=layeredFlower(i,plant,color,region,cross);
  return `<svg viewBox="0 0 980 700" role="img" aria-label="${title}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`;
}

// Use the same petal silhouettes as the vase. Only the garden includes Tidecup's pad.
function layeredFlower(i,plant,color,region,cross) {
  const path=plant.blossom??plant.path;
  let pond='';
  if (plant.blossom) {
    const water=plant.pond, pad=water.match(/M[^M]+/g)[2];
    pond=`<path data-ink="pad" d="${pad}" fill="color-mix(in srgb, #72a67a 34%, var(--paper))"/>
      <path data-ink="water" d="${water}" fill="none" stroke="#356344"/>`;
  }
  const ink=color<1?`<g stroke="currentColor" fill="none" opacity="${1-color}">${plateOutline(plant)}</g>`:'';
  return `${ink}<g opacity="${color}">${pond}${cuttingWash({i,region,traits:{petals:cross}},path,true)}</g>`;
}


// Fill the vase progressively. A new cutting must not re-sort existing stems
// across the neck or change their size, even when starting the front layer.
// The neck braces the stem. Spread the outer stems at the rim without
// adding a second full outward tilt to the flower above it.
// Third coordinate is the seat across the mouth, in percent of vase artwork.
const slots=[[-17,94,-2],[20,84,2],[-39,76,-5.6],[42,76,5.6],[2,107,.65],
  [-16,61,-3.8],[17,54,3.8],[-34,61,-7.4],[35,59,7.4],[-2,63,-.65]];
function cutting(b,index,mode) {
  const stage=mode==='surprise'?'':freshness(state,b);
  b=plate(b);
  const [dx,dy]=slots[index], scale=index<5 ? 1 : .72;
  const generated=b.study && (b.at!==undefined || b.variant!==undefined);
  const age=({Open:.08,Withering:.32,Drying:.4,Dried:.48})[stage]??0;
  const weight=b.study ? .105 : [.10,.14,.12,.05,.07,.15][b.i];
  const angle=Math.atan2(dx,dy);
  const side=Math.sign(dx) || (index%2 ? -1 : 1);
  const bend=side*Math.min(weight+age*.75,.66+age*.5-Math.abs(angle));
  const transform=generated?'':`rotate(${angle}rad) scale(${Math.min(scale,Math.hypot(dx,dy)/95)})`;
  const image=generated?`<canvas width="600" height="600" data-index="${index}" data-x="${dx}" data-y="${dy}" data-scale="${scale}" data-bend="${bend}" aria-hidden="true"></canvas>`:cutStem(b,bend);
  return `<span data-cutting="${index}" data-angle="${angle}" data-bend="${bend}" data-freshness="${stage}" style="transform:${transform};translate:${slots[index][2]}% 0">${image}</span>`;
}

function arrangement(flowers,mode='vase') {
  const stems=(flowers||[]).map((b,index)=>cutting(b,index,mode)).join('');
  return `<span class="arrangement">${stems}<svg viewBox="0 0 120 120" aria-hidden="true" fill="white" stroke="currentColor" stroke-width="1.8"><path d="M47 78Q60 75 73 78L70 86C85 97 78 115 71 117Q60 120 49 117C40 111 38 97 50 86ZM50 85Q60 88 70 85M47 99Q46 106 51 111"/>${flowers?'':'<path d="M54 100H66M60 94V106"/>'}</svg></span>`;
}
const painters=new WeakMap(), retargets=new WeakMap();
async function paintArrangement(root,flowers,firstNew) {
  flowers=(flowers||[]).map(plate);
  const vase=root.querySelector('.arrangement');
  const moving=firstNew!==undefined && vase.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stems=[...vase.querySelectorAll('[data-cutting]')];
  if (moving) for (const el of stems) {
    if (Number(el.dataset.cutting)>=firstNew) el.style.opacity='0';
  }
  const drawings=Array.from(vase.querySelectorAll('canvas'),canvas=>{
    if (!painters.has(canvas)) {
      const {index,x,y,scale,bend}=canvas.dataset;
      const flower=flowers[index];
      painters.set(canvas,drawCutting(canvas,flower,flowerName(flower),Number(x),Number(y),Number(scale),1,Number(bend)));
    }
    return painters.get(canvas);
  });
  const bodies=stems.map((el,i)=>{
    const [x,y,seat]=slots[i], flower=flowers[i];
    const scale=Math.min(i<5?1:.72,Math.hypot(x,y)/95);
    const radius=flower.study ? .115 : [.105,.135,.15,.07,.11,.145][flower.i];
    const length=flower.study ? Math.hypot(x,y)/200 : scale*(flower.i===2?.455:.48);
    // Relative mass: stem plus projected head area. A closed bell carries
    // more weight than a spray of open petals of the same width.
    const density=flower.study ? 1 : [1.5,1,.8,.85,.7,1.2][flower.i];
    const mass=.6+34*density*(radius*scale)**2;
    return {base:seat/100,angle:Number(el.dataset.angle),bend:Number(el.dataset.bend),
      row:i<5?0:1,length,radius:radius*scale,mass};
  });
  const rest=bouquetRest(bodies);
  for (const [i,el] of stems.entries()) {
    el.style.rotate=`${rest[i]}rad`;
    el.dataset.mass=bodies[i].mass;
    if (retargets.has(el)) retargets.get(el)(rest[i]);
    else if (hangingPath(flowers[i]) && el.querySelector('svg')) restHanging(el,flowers[i]);
  }
  const poses=await Promise.all(drawings);
  if (!vase.isConnected) return;
  if (!moving) {
    for (const pose of poses) if (pose?.prepare) pose(null);
    return;
  }
  const tracks=bouquetMotion(bodies,firstNew,rest);
  let canvasIndex=0;
  for (const el of stems) {
    const index=Number(el.dataset.cutting);
    const pose=el.querySelector('canvas') ? poses[canvasIndex++] : null;
    if (!el.isConnected || el.getAnimations().length) continue;
    el.style.opacity='';
    settle(el,flowers[index],index>=firstNew,tracks[index],pose);
  }
}

// Keep the heavy fruit in front of the fork. Reuse the same ink, wash and
// motif, with a paper silhouette behind the husk to occlude crossing leaves.
function paintLantern(head,{rear,fruit}) {
  let front=head.querySelector('[data-husk]');
  const layers=head.querySelectorAll(':scope > path');
  if (!front) {
    front=document.createElementNS(head.namespaceURI,'g');
    front.setAttribute('data-husk','');
    const pattern=head.querySelector('pattern');
    const color=layers[0].hasAttribute('data-ink');
    const stroke=color ? pattern?.firstElementChild.getAttribute('stroke')??'#b33d19' : 'currentColor';
    front.innerHTML=`<path fill="${layers[0].dataset.tint??'var(--paper)'}" stroke="none"/>
      <path fill="none" stroke="${stroke}"/>${pattern?`<path fill="url(#${pattern.id})" stroke="none"/>`:''}`;
    head.append(front);
  }
  const outline=fruit.split('M',3);
  front.firstChild.setAttribute('d',`M${outline[1]}M${outline[2]}Z`);
  for (const layer of layers) {
    layer.setAttribute('d',layer.dataset.ink==='leaves'?cuttingLayers(5,rear).leaves:rear);
  }
  front.children[1].setAttribute('d',fruit);
  if (front.children[2]) front.children[2].setAttribute('d',front.firstChild.getAttribute('d'));
}

function hangingPath(flower) {
  const plant=plants[flower.i];
  return plant?.fork ? lanternPath : plant?.bell ? threadbellPath : null;
}

function paintHanging(head,ink) {
  if (typeof ink!=='string') return paintLantern(head,ink);
  const layers=cuttingLayers(0,ink,!!head.querySelector('[data-ink="detail"]'));
  for (const layer of head.querySelectorAll(':scope > path')) layer.setAttribute('d',layers[layer.dataset.ink]??ink);
}

function restHanging(el,flower) {
  const angle=Number(el.dataset.angle)+parseFloat(el.style.rotate);
  const path=hangingPath(flower)(plants[flower.i],anchors[flower.i],angle,Number(el.dataset.bend),Number(el.dataset.mass))();
  paintHanging(el.querySelector('svg > g'),path);
}

function settle(el,flower,incoming,track,paint) {
  const index=Number(el.dataset.cutting), angle=Number(el.dataset.angle), bend=Number(el.dataset.bend);
  if (!incoming && !track.some(step=>step.nudge || step.rotation!==track[0].rotation)) return;
  const stem=el.querySelector('svg > path'), head=el.querySelector('svg > g');
  const plant=plants[flower.i];
  const hanging=head && hangingPath(flower);
  const mass=Number(el.dataset.mass);
  const drawHead=hanging && hanging(plant,anchors[flower.i],angle,bend,mass);
  const warpInk=head && !hanging && inkWarp(head);
  const flex=paint || (stem && (motion=>{
    const pose=cuttingPose(flower.i,bend,motion);
    stem.setAttribute('d',pose.stem);
    head.setAttribute('transform',pose.head);
    if (hanging) {
      if (!motion) restHanging(el,flower);
      else paintHanging(head,motion.ink);
      return;
    }
    const [x,y,lean]=anchors[flower.i];
    warpInk(motion && shootWarp(motion,x,y,flower.i===2?290:530,lean*Math.PI/180,angle+bend+motion.rotation));
  }));
  const frames=[], poses=[], dt=1/60;
  const advance=cuttingMotion(angle,bend,incoming,mass);
  let forkAge=0;
  for (const {visible,lift,rotation,airborne,impact,nudge} of track) {
    frames.push({opacity:visible?1:0,translate:`${slots[index][2]}% ${-100*lift/.7}%`,rotate:`${rotation}rad`});
    const pose=visible ? advance(airborne,impact,nudge) : null;
    if (pose) pose.rotation=rotation;
    if (hanging && pose) {
      if (incoming) {
        const t=Math.max(0,forkAge-.1)/Math.sqrt(mass);
        pose.openFork=Math.exp(-6*t)*(Math.cos(8*t)+.75*Math.sin(8*t));
        forkAge+=dt;
      }
      pose.ink=drawHead(pose,rotation);
    }
    poses.push(pose);
  }
  paint?.prepare?.(poses);
  const anim=el.animate(frames,{duration:(frames.length-1)*1000*dt});
  if (!flex) return;
  // A rapid addition changes the destination of a drop already in progress.
  // Blend the new support angle into its remaining frames without replaying it.
  retargets.set(el,target=>{
    const delta=target-track.at(-1).rotation;
    if (Math.abs(delta)<.0001) return;
    const start=Math.floor(Number(anim.currentTime)/(1000*dt));
    const duration=Math.max(1,Math.min(27,frames.length-1-start));
    const redraw=hanging && hanging(plant,anchors[flower.i],angle,bend,mass);
    track.forEach((step,i)=>{
      const t=Math.max(0,Math.min(1,(i-start)/duration));
      step.rotation+=delta*t*t*(3-2*t);
      frames[i].rotate=`${step.rotation}rad`;
      if (poses[i]) poses[i].rotation=step.rotation;
      if (redraw && poses[i]) poses[i].ink=redraw(poses[i],step.rotation);
    });
    paint?.prepare?.(poses);
    anim.effect.setKeyframes(frames);
  });
  let last=-1;
  function update() {
    if (!el.isConnected) return;
    const sample=Math.round(Number(anim.currentTime)/(1000*dt));
    if (anim.playState==='finished' || anim.playState==='idle') {
      retargets.delete(el);
      flex(null);
      return;
    }
    if (sample!==last && poses[sample]) {
      const pose=poses[sample];
      const moving=!!pose.ink || !!pose.swings || pose.angles.some(a=>Math.abs(a)>.002) || pose.edges.some(a=>Math.abs(a)>.002);
      if (moving || last>=0) flex(moving ? pose : null);
      last=moving ? sample : -1;
    }
    requestAnimationFrame(update);
  }
  update();
}

export function household() {
  return state.cottage??={style:'country',room:'living',vases:[null,null,null,null]};
}

export function cottage(page,dialog,notify) {
  const house=household();
  const modal=document.querySelector('dialog');
  const content=modal.querySelector('section');
  function update(changes) {
    const previous={...house};
    Object.assign(house,changes);
    if (!save()) {Object.assign(house,previous);return;}
    modal.close();draw();
  }
  function draw(placedSlot,firstNew) {
    const offset=house.room==='living'?0:2;
    page.innerHTML=`<div class="row spread"><h1>My cottage</h1><div class="row"><button data-style="country" aria-pressed="${house.style==='country'}">Country</button><button data-style="modern" aria-pressed="${house.style==='modern'}">Modern</button></div></div>
      <div class="room">${roomArt(house.style,house.room)}
        ${ledges[house.room].map(([x,y],i)=>`<button class="vase" data-slot="${offset+i}" style="left:${x/800*100}%;bottom:${(450-y)/450*100}%">${arrangement(house.vases[offset+i])}</button>`).join('')}
        <a class="garden-door" href="#garden" aria-label="Open garden door"><span>Garden ↗</span></a>
      </div>
      <div class="rooms"><button data-room="living" aria-pressed="${!offset}">Living room</button><button data-room="office" aria-pressed="${!!offset}">Office</button></div>
      <div class="cottage-tools"><button data-studio>Dye n' Stain</button><button data-decorate>Decorate</button>
        <a class="button lab-link" href="#laboratory">${icon('laboratory')} Laboratory</a>
        ${state.tester?'<button data-surprise>Surprise bouquet</button>':''}</div>
      <p class="muted">Tap a vase to arrange flowers.</p>
      <section class="cottage-plans" aria-label="Planned activities">
        <h2 class="label">Coming soon</h2>
        <details><summary>${icon('shop')} Shop</summary>
          <ul><li>Browse today’s stock</li><li>Buy supplies</li><li>Sell a bouquet</li></ul></details>

        <details><summary>${icon('bakery')} Bakery</summary>
          <ul><li>Browse recipes</li><li>Bake with fantasy ingredients</li><li>Display a bake in the cottage</li></ul></details>
      </section>`;
    for (const vase of page.querySelectorAll('.vase')) {
      vase.querySelector('.arrangement > svg path').dataset.surface=`vase${vase.dataset.slot}`;
    }
    tintRoom(page,state.studio?.surfaces,house.room);
    const open=mode=>workshop(state,save,dialog,draw,flowerLabel,mode);
    page.querySelector('[data-studio]').onclick=()=>open('maker');
    page.querySelector('[data-decorate]').onclick=()=>open('place');
    if (state.tester) page.querySelector('[data-surprise]').onclick=surprise;
    page.querySelectorAll('[data-style]').forEach(el=>el.onclick=()=>update({style:el.dataset.style}));
    page.querySelectorAll('[data-room]').forEach(el=>el.onclick=()=>update({room:el.dataset.room}));
    page.querySelectorAll('[data-slot]').forEach(el=>{
      const index=Number(el.dataset.slot), flowers=house.vases[index];
      paintArrangement(el,flowers,index===placedSlot ? firstNew : undefined);
      el.setAttribute('aria-label',`${spots[index]}: ${flowers?flowers.map(flowerLabel).join(', '):'Make bouquet'}`);
      el.onclick=()=>flowers?display(index):arrange(index);
    });
  }
  let lastMix;
  function surprise() {
    dialog(`<h2>Surprise bouquet</h2><div data-study-preview></div>
      <p role="status" data-recipe></p>
      <div class="row"><label>Cuttings <select data-size><option value="0">Random</option>${Array.from({length:vaseCapacity},(_,i)=>`<option>${i+1}</option>`).join('')}</select></label>
      <button data-reroll>Generate another</button></div>
      <p class="muted">✦ Fictional plant · Preview only. Your garden and vases stay as they are.</p>`);
    const size=content.querySelector('[data-size]');
    const preview=content.querySelector('[data-study-preview]');
    function generate() {
      const {flowers,signature}=randomBouquet(Number(size.value),lastMix);
      lastMix=signature;
      preview.innerHTML=arrangement(flowers,'surprise');
      paintArrangement(preview,flowers);
      const counts=new Map();
      for (const name of flowers.map(flowerLabel)) counts.set(name,(counts.get(name)||0)+1);
      content.querySelector('[data-recipe]').textContent=Array.from(counts,([name,n])=>`${n} × ${name}`).join(' · ');
    }
    size.onchange=generate;
    content.querySelector('[data-reroll]').onclick=generate;
    generate();
  }
  function display(index) {
    const vase=house.vases[index];
    const alive=b=>!['Dried','Drying'].includes(freshness(state,b));
    const living=vase.filter(alive);
    const refreshable=living.filter(b=>!b.refreshed);
    dialog(`<h2>${spots[index]}</h2>${arrangement(vase)}
      <p>${vase.length} / ${vaseCapacity} cuttings</p>
      ${vase.length<vaseCapacity?'<button data-add>Add cuttings</button>':''}<div class="vase-stems"></div>
      <p class="muted">Press once per bloom for a journal print. Local flora give 6–10 dye petals, ✦ fictional blooms 3–5. Regional plants give up to 2 in total, including garden presses.</p>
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
      name.textContent=`${flowerLabel(b)} · ${stage}${timing}`;
      button.textContent=b.pressed?'In journal':petalRange(b,state)[1]?'Press petal':'Journal print only';
      button.disabled=!!b.pressed;
      button.onclick=()=>{
        const drying=stage==='Dried'?0:b.drying||pressTime;
        const fibre=fibreFor(b.study);
        const palette=fibre ? fibrePalette(b.study) : b.region || (b.study && b.at!==undefined) ? pressedPalette(b,flowerName(b),1) : undefined;
        if (pressPetal(state,b,save,{drying,palette,yieldCount:fibre?(b.shoot===undefined?fibreStems(b):1):undefined})) display(index);
      };
      const remove=document.createElement('button');
      remove.textContent='Remove';remove.dataset.remove=position;
      remove.setAttribute('aria-label',`Remove ${flowerLabel(b)} · cutting ${position+1}`);
      remove.onclick=()=>{
        if (!confirm(`Remove ${flowerLabel(b)} from this vase?`)) return;
        const remaining=vase.filter((_,i)=>i!==position);
        house.vases[index]=remaining.length?remaining:null;
        if (!save()) {house.vases[index]=vase;return;}
        draw();
        if (remaining.length) display(index);else modal.close();
      };
      row.append(name,button,remove);content.querySelector('.vase-stems').append(row);
    }
    function treat(changes,cost=0) {
      if (state.cottage!==house || house.vases[index]!==vase) return;
      const stems=vase.filter(b=>alive(b) && (!cost || !b.refreshed));
      if (!stems.length || (cost && (!state.drops || state.mode==='evergreen'))) return display(index);
      house.vases[index]=vase.map(b=>stems.includes(b)?{...b,...changes}:b);
      if (cost) state.drops-=cost;
      if (!save()) {
        house.vases[index]=vase;
        if (cost) state.drops+=cost;
        return;
      }
      display(index);
    }
    const refresh=content.querySelector('[data-refresh]');
    if (refresh) refresh.onclick=()=>treat({freshWater:48*hour,refreshed:true},1);
    const dry=content.querySelector('[data-dry]');
    if (dry) dry.onclick=()=>treat({drying:pressTime});
    content.querySelectorAll('[data-place]').forEach(el=>el.onclick=()=>{
      const to=Number(el.dataset.place);
      const vases=house.vases.slice();
      [vases[index],vases[to]]=[vases[to],vases[index]];
      update({vases,room:to<2?'living':'office'});
    });
    content.querySelector('[data-clear]').onclick=()=>{
      if (!confirm('Discard this bouquet? The garden plants will keep growing.')) return;
      const vases=house.vases.slice();
      vases[index]=null;update({vases});
    };
  }
  async function arrange(index) {
    const previous=house.vases[index], existing=previous||[];
    const capacity=vaseCapacity-existing.length;
    if (capacity<=0) return;
    const ready=state.beds.filter(b=>b && canCut(state,b));
    if (!ready.length) {
      dialog('<h2>No blooms ready</h2><p>Grow a plant to full bloom or water a thirsty one.</p><a class="button" href="#garden">Open garden door</a>');return;
    }
    dialog(`<h2>${previous?'Add cuttings':'Make a bouquet'}</h2><div data-preview></div><p data-count role="status"></p>
      <p>Tap to add a stem. Cutting is permanent. The last stem frees its plot.${ready.some(b=>fibreFor(b.study))?' Cut fibre stems give no sheets.':''}</p>
      <div class="row flower-picker"></div><div class="row"><button data-undo-cut disabled>Undo</button><button class="primary" data-cut disabled>Cut & place</button></div>`);
    const picker=content.querySelector('.flower-picker');
    const available=await Promise.all(ready.map(b=>availableStems(b,flowerName(b))));
    if (!modal.open || !picker.isConnected) return;
    const chosen=[], counts=ready.map(()=>0), cut=content.querySelector('[data-cut]'), undo=content.querySelector('[data-undo-cut]');
    function cuttingFor({i,shoot}) {
      const b=ready[i];
      return {record:b.record,pressed:b.pressed,cycle:state.lineage[b.record-1].blooms,...(b.study?
        {study:b.study,thumbnail:b.thumbnail,variant:b.variant,traits:b.traits,at:b.at,age:b.age,growth:bloom,shoot}:{i:b.i,region:b.region})};
    }
    function refresh(added=false) {
      const preview=existing.concat(chosen.map(cuttingFor));
      content.querySelector('[data-count]').textContent=`${preview.length} / ${vaseCapacity} cuttings`;
      const tray=content.querySelector('[data-preview]');
      if (added) {
        // Keep earlier drops running if the player selects several plants quickly.
        tray.querySelector('.arrangement > svg').insertAdjacentHTML('beforebegin',cutting(preview.at(-1),preview.length-1,'picker'));
      } else tray.innerHTML=arrangement(preview,'picker');
      paintArrangement(content,preview,added ? preview.length-1 : undefined);
      cut.disabled=undo.disabled=!chosen.length;
      picker.querySelectorAll('[data-stem]').forEach((button,i)=>{
        const left=available[i]-counts[i];
        button.toggleAttribute('data-selected',counts[i]>0);
        button.querySelector('.stem-count').textContent=counts[i]?`+${counts[i]} · ${left} left`:`${left} left`;
        button.setAttribute('aria-label',`${flowerLabel(ready[i])}, plot ${Number(button.dataset.stem)+1}, ${counts[i]} added, ${left} left`);
        button.disabled=!left || chosen.length>=capacity;
      });
    }
    undo.onclick=()=>{counts[chosen.pop().i]--;refresh();};
    for (const [i,bed] of ready.entries()) {
      const button=document.createElement('button');
      button.dataset.stem=state.beds.indexOf(bed);
      flowerIcon(button,bed);
      const label=document.createElement('span');label.className='stem-count';
      button.append(flowerLabel(bed),label);
      button.onclick=()=>{
        if (counts[i]>=available[i] || chosen.length>=capacity) return;
        chosen.push({i,shoot:(bed.trimmed||0)+counts[i]});
        counts[i]++;
        refresh(true);
      };
      picker.append(button);
    }
    cut.onclick=()=>{
      if (!chosen.length || chosen.length>capacity || house!==state.cottage || previous!==house.vases[index] ||
          ready.some((b,i)=>counts[i] && (!state.beds.includes(b) || !canCut(state,b) || counts[i]>available[i]))) return;
      const beds=state.beds, lineage=state.lineage;
      house.vases[index]=existing.concat(chosen.map(cuttingFor));
      state.beds=beds.slice();state.lineage=lineage.slice();
      for (const [i,bed] of ready.entries()) {
        if (!counts[i]) continue;
        const plot=beds.indexOf(bed), id=bed.record-1;
        state.lineage[id]={...lineage[id],cuts:lineage[id].cuts+counts[i]};
        if (counts[i]===available[i]) {
          archive(state,bed,'Cut for vase');
          state.beds[plot]=null;
        } else state.beds[plot]={...bed,trimmed:(bed.trimmed||0)+counts[i]};
      }
      if (!save()) {
        house.vases[index]=previous;state.beds=beds;state.lineage=lineage;
        content.querySelector('[data-count]').textContent='Could not save. No stems were cut.';
        return;
      }
      modal.close();draw(index,existing.length);notify('Bouquet placed.');
    };
    refresh();
  }
  draw();
}
