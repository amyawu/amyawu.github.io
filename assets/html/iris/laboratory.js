import {state,save} from './save.js';
import {ready,condition,bloomColor} from './growth.js';
import {plantName,plantLabel} from './herbarium.js';
import {isOriginal} from './moon.js';
import {growthForm,isHybrid,canInherit} from './regional.js';
import {pressedPalette} from './sketch-growth.js';
import {blend,fibrePalette} from './studio.js';
import {workshop} from './decorate.js';
import {household} from './cottage.js';
import {leafy} from './botanical.js';

const forms=['lily','sunflower','lotus','lavender','fern','cherry'];
function form(b) {
  if (!b.study) return forms[b.i];
  if (isHybrid(b.study)) return b.traits.kind;
  return isOriginal(b.study)?'flower':growthForm(plantName(state,b));
}
function unavailable(b) {
  if (!b) return 'Empty';
  if (!ready(state,b)) return condition(state,b)||'Growing';
  if (!canInherit(form(b)) || leafy(form(b))) return 'No petals';
  return b.pollenUsed?'Pollen used':'';
}
function pigment(b) {
  if (b.traits?.petals) return blend(b.traits.petals);
  return (fibrePalette(b.study)||pressedPalette(b,plantName(state,b),1))[1];
}
function hue(hex) {
  const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  const max=Math.max(r,g,b), range=max-Math.min(r,g,b);
  if (!range) return Math.floor(Math.random()*360);
  const sector=max===r?(g-b)/range:max===g?2+(b-r)/range:4+(r-g)/range;
  return (Math.round(sector*60)+360)%360;
}
function cross(pair) {
  if (!pair[0] || !pair[1] || pair[0].record===pair[1].record ||
      pair.some(b=>!state.beds.includes(b) || unavailable(b))) return null;
  const studies=state.studies??[];
  const serial=studies.reduce((n,s)=>isHybrid(s.id)?Math.max(n,Number(s.id.slice(7))):n,0)+1;
  const [parent]=pair, kind=form(parent), petals=pair.map(pigment);
  // Carry only the original drawing recipe, never a chain of parent plants.
  const host=parent.traits?.host ?? (parent.study ?
    {study:parent.study,name:plantName(state,parent),variant:parent.variant,at:parent.at,hue:parent.traits?.hue} :
    {i:parent.i,region:parent.region});
  const item={id:`hybrid:${serial}`,name:`Hybrid ${String(serial).padStart(2,'0')}`,
    seeds:1,donors:pair.map(b=>b.record),traits:{kind,host,petals,hue:hue(blend(petals))}};
  if (parent.trimmed) item.traits.trimmed=parent.trimmed;
  if (typeof host.study==='number' || isOriginal(host.study)) item.thumbnail=parent.thumbnail;
  const fresh=!state.studies;
  state.studies=studies;
  studies.push(item);
  for (const b of pair) b.pollenUsed=true;
  if (save()) return item;
  for (const b of pair) delete b.pollenUsed;
  studies.pop();
  if (fresh) delete state.studies;
  return null;
}

const scope=`<path d="M20 97Q18 90 29 88H80Q90 89 90 97Z M34 88C85 80 84 33 54 32L58 23C99 27 99 71 71 88 M25 62H62V66H25Z M32 67Q43 76 54 67 M40 65V71 M41 14L54 19L41 49L28 44Z M43 14L46 7L56 11L53 18 M43 6L60 13 M33 47L30 54L36 56L39 49 M26 43L43 50 M38 20L51 25 M29 59H47 M25 93H51"/><circle cx="69" cy="40" r="9" fill="var(--paper)"/><circle cx="69" cy="40" r="4"/>`;
const flask=`<path d="M10 96H33 M17 96V13Q17 10 20 13V96 M18 33H61 M47 31V36H63V31Z M18 71H83 M34 74L29 96 M76 74L81 96 M42 96V92H68V96Z M49 91V88H61V91 M49 12V41L34 63Q31 70 39 70H71Q79 70 76 63L61 41V12 M47 12Q43 8 48 8H62Q67 8 63 12Z M63 49H68 M65 54H71 M69 59H73"/><path class="brew" d="M41 55Q47 52 55 55T69 55L76 65Q77 70 70 70H39Q33 70 34 65Z"/><circle cx="51" cy="62" r="2"/><circle cx="57" cy="50" r="1.5"/><circle cx="53" cy="43" r="1"/><path class="lab-flame" d="M55 87Q46 85 55 74Q64 84 55 87Z"/>`;
const mortar=`<path d="M17 61C17 95 84 95 84 61M35 86L32 94Q49 99 69 94L66 86 M52 59L78 25C84 18 94 26 88 33L61 60 M52 55Q14 52 14 60C14 67 86 68 87 60Q87 56 68 55 M24 61Q35 53 48 61 M30 57Q9 48 13 29Q36 35 36 56 M21 40L35 57 M35 52Q32 32 55 26Q56 46 35 52L48 34 M23 70Q27 78 37 80 M81 32L84 29"/>`;
function tool(id,title,art) {
  return `<button data-${id}><svg viewBox="0 0 110 105" aria-hidden="true">${art}</svg><span>${title}</span></button>`;
}
function describe(item) {
  return item.donors.map(id=>`${plantName(state,state.lineage[id-1])} #${id}`).join(' × ');
}
export function laboratory(page,dialog,growing,drawStudy) {
  page.innerHTML=`<section class="laboratory">
    <div class="row spread"><h1>Laboratory</h1><a href="#cottage">← Cottage</a></div>
    <div class="lab-table">${tool('inspect','Inspect',scope)}${tool('cross','Cross-pollinate',flask)}${tool('dye',"Dye n’ Stain",mortar)}
      <svg class="bench" viewBox="0 0 330 20" aria-hidden="true"><path d="M12 1L2 9V13H328V9L318 1 M2 9H328 M14 13V20 M25 13V19 M305 13V19 M316 13V20 M40 5H91 M235 4H281 M289 4H297"/></svg>
    </div>
    <div class="wells"><button></button>×<button></button></div>
    <p role="status"></p><div class="lab-plots"></div>
    <div class="row spread rule"><a href="#garden">Garden →</a><small>Once per bloom</small></div>
    <details><summary>Experiment records</summary><div></div></details></section>`;
  const root=page.firstElementChild, get=s=>root.querySelector(s);
  const wells=[...root.querySelectorAll('.wells button')], mix=get('[data-cross]'), status=get('[role=status]');
  const pair=[null,null];
  const plots=state.beds.map((_,i)=>{
    const button=document.createElement('button');
    button.dataset.plot=i;
    button.onclick=()=>{
      const b=state.beds[i];
      if (unavailable(b)) return refresh();
      if (pair.includes(b)) pair[pair.indexOf(b)]=null;
      else if (pair.includes(null)) pair[pair.indexOf(null)]=b;
      update();
    };
    get('.lab-plots').append(button);
    return button;
  });
  function update() {
    const samples=pair.filter(Boolean);
    wells.forEach((well,i)=>{
      const b=pair[i];
      well.disabled=!b;
      well.textContent=b?`${plantName(state,b)} ×`:i?'Pollen donor':'Base flower';
      well.setAttribute('aria-label',b?`Remove ${plantName(state,b)} from plot ${state.beds.indexOf(b)+1}`:well.textContent);
      well.style.setProperty('--sample',b?pigment(b):'transparent');
      well.onclick=()=>{pair[i]=null;update();};
    });
    plots.forEach((button,i)=>{
      const b=state.beds[i], chosen=!!b && pair.includes(b);
      button.disabled=!!unavailable(b) || (samples.length===2 && !chosen);
      const label=chosen?(pair.indexOf(b)?'Pollen donor':'Base flower'):unavailable(b)||'Ready';
      button.querySelector('small').textContent=label;
      button.setAttribute('aria-label',`Plot ${i+1} · ${b?plantLabel(state,b):''} · ${label}`);
      button.setAttribute('aria-pressed',String(chosen));
    });
    mix.disabled=samples.length!==2;
    mix.style.setProperty('--sample',samples.length?blend(samples.map(pigment)):'transparent');
    status.textContent=!mix.disabled?'Tap the flask to cross just the petals.':pair[0]?'Choose a pollen donor for the petals.':'Pick a bloom to keep its shape.';
  }
  function refresh() {
    pair.forEach((b,i)=>{if (!state.beds.includes(b) || unavailable(b)) pair[i]=null;});
    plots.forEach((button,i)=>{
      const b=state.beds[i];
      button.innerHTML=(b?growing(b):'<svg class="lab-soil" viewBox="0 0 100 70" aria-hidden="true"><path d="M18 57Q50 53 82 57M33 60H43M61 60H69"/></svg>')+'<span></span><small></small>';
      button.querySelector('span').textContent=b?plantName(state,b):`Plot ${i+1}`;

      const canvas=button.querySelector('canvas');
      if (canvas) drawStudy(canvas,b,bloomColor(state,b));
    });
    update();
  }
  function records() {
    const list=get('details div');
    list.replaceChildren();
    for (const item of (state.studies||[]).filter(s=>isHybrid(s.id)).reverse()) {
      const row=document.createElement('p');
      row.textContent=`✦ ${item.name} · ${item.traits.petals?'Petal cross':item.traits.kind} · Seeds ${item.seeds}`;
      row.style.borderLeft=`5px solid hsl(${item.traits.hue} 60% 65%)`;
      const parents=document.createElement('div');
      parents.className='muted';parents.textContent=describe(item);
      row.append(parents);list.append(row);
    }
    if (!list.childElementCount) list.textContent='Your first cross will appear here.';
  }
  get('[data-inspect]').onclick=()=>{
    if (!pair.some(Boolean)) return dialog('<h2>Microscope</h2><p>Select a healthy bloom to inspect its pollen. Both parents stay in the Garden.</p>');
    dialog('<h2>Pollen slide</h2><div class="lab-slide"></div><p>Both parents stay in the Garden.</p>');
    for (const b of pair.filter(Boolean)) {
      const sample=document.createElement('div');
      sample.style.setProperty('--sample',pigment(b));
      sample.textContent=`${plantName(state,b)} · ${b===pair[0]?'Base flower':'Pollen donor'}`;
      document.querySelector('.lab-slide').append(sample);
    }
  };
  get('[data-dye]').onclick=()=>{
    household();
    workshop(state,save,dialog,refresh,b=>plantLabel(state,b),'maker');
  };
  mix.onclick=()=>{
    const item=cross(pair);
    refresh();
    if (!item) {status.textContent='No seed saved. Check your blooms and try again.';return;}
    records();
    dialog(`<small class="label">One seed collected</small><h2>✦ ${item.name}</h2><p class="lab-parents"></p><p class="petal-result"></p>
      <p>${state.beds.includes(null)?'Plant it in an empty plot.':'Stored until a Garden plot opens.'}</p><a class="button primary" href="#garden">Go to Garden</a>`);
    document.querySelector('.lab-parents').textContent=describe(item);
        document.querySelector('.petal-result').textContent=`${plantName(state,state.lineage[item.donors[0]-1])} shape · mixed petal colour`;
  };
  refresh();records();
  window.addEventListener('garden-growth',refresh);
  return ()=>window.removeEventListener('garden-growth',refresh);
}
