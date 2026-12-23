import {gardenKey} from './profile.js';
import {isOriginal} from './moon.js';

export const hour=3600000;
export const bloom=48*hour;
export const leaf=12*hour;
const boost=6*hour, refill=4*hour, capacity=9;
export const stage=bed=>bed.growth>=bloom?2:bed.growth>=leaf?1:0;
const day=24*hour;
// Compressed garden days, not horticultural care instructions.
function profile(label,life,thirst,rest=false) {
  return {label,life:life*day,thirst:thirst*day,rest};
}
const annual=profile('Annual',18,6), biennial=profile('Biennial',36,5);
const wet=profile('Wetland perennial',120,3,true), fern=profile('Fern',150,4,true);
const perennial=profile('Perennial',100,6,true), tree=profile('Deciduous tree',300,8,true);
const general=profile('General garden profile',90,6);
const fictional=[biennial,annual,wet,wet,fern,profile('Annual',21,5)];
const local=new Map([
  ['Helianthus annuus',annual],['Senecio vulgaris',annual],['Papaver rhoeas',annual],['Lamium purpureum',annual],
  ['Campanula medium',biennial],['Digitalis purpurea',biennial],['Daucus carota',biennial],
  ['Typha latifolia',wet],['Iris versicolor',wet],['Nymphaea odorata',wet],['Athyrium filix-femina',fern],
  ['Taraxacum officinale',perennial],['Trifolium repens',perennial],['Bellis perennis',perennial],
  ['Asclepias syriaca',perennial],['Trillium grandiflorum',perennial],['Acer saccharum',tree],['Quercus alba',tree],
  ['Aloe vera',profile('Succulent',240,12)],['Lavandula angustifolia',profile('Woody perennial',180,9)]
]);
export function care(world,bed) {
  if (!bed.study) return fictional[bed.i];
  if (isOriginal(bed.study)) return general;
  return local.get(world.studies.find(s=>s.id===bed.study)?.name) || general;
}
export function condition(world,bed) {
  const {life,thirst,rest}=care(world,bed);
  const age=bed.age||0, dry=bed.dry||0;
  if (bed.dead) return 'Dead';
  if (world.mode==='evergreen') return '';
  if (age>=life-4*day) return 'Fading';
  if (rest && age%(28*day)>=24*day) return 'Dormant';
  if (dry>=thirst+day) return 'Withering';
  if (dry>=thirst) return 'Thirsty';
  return '';
}
export const ready=(world,bed)=>stage(bed)===2 && !condition(world,bed);

// Dryness and age run independently. Use the worse of the two, so watering
// restores a drought-stressed bloom without reversing its natural decline.
export function bloomColor(world,bed) {
  if (bed.growth!==bloom || bed.dead) return 0;
  if (world.mode==='evergreen') return 1;
  const {life,thirst,rest}=care(world,bed);
  const age=bed.age||0;
  if (rest && age%(28*day)>=24*day) return 0;
  const drought=((bed.dry||0)-thirst-day)/(3*day);
  const aging=(age-(life-4*day))/(4*day);
  return 1-Math.min(1,Math.max(0,drought,aging));
}
// Keep growth in the original 48-hour units so saved progress and stages still work.
export function bloomHours(bed) {
  return bed.study && bed.variant!==undefined ? 32+bed.variant%33 : 48;
}
const needsBoost=bed=>(bloom-bed.growth)*bloomHours(bed) > (bed.growthCarry||0)+96*(bed.water||0);
export function localDay(date=new Date()) {
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
}
export function canWater(world,bed,today=localDay()) {
  if (bed.wateredOn===today) return false;
  const status=condition(world,bed);
  if (['Dead','Dormant','Fading'].includes(status)) return false;
  return (world.mode!=='evergreen' && bed.dry>=day) || needsBoost(bed);
}
export function water(world,bed,save=()=>true) {
  const today=localDay();
  if (!world.drops || !canWater(world,bed,today)) return false;
  const previous={...bed};
  world.drops--;
  bed.wateredOn=today;
  bed.dry=0;
  if (needsBoost(bed)) bed.water=(bed.water||0)+boost;
  if (save()) return true;
  world.drops++;
  for (const key of ['wateredOn','dry','water']) {
    if (Object.hasOwn(previous,key)) bed[key]=previous[key];
    else delete bed[key];
  }
  return false;
}

export const pressTime=day;
export function vaseLife(world,stem) {
  if (!stem.study) return [11,10,13,17,15,16][stem.i]*day;
  const type=care(world,stem);
  return (type===wet?9:type===fern?15:type===annual?10:13)*day;
}
export function freshness(world,stem) {
  const portion=(stem.cutAge||0)/vaseLife(world,stem);
  if (portion>=1) return 'Dried';
  if (stem.drying) return 'Drying';
  return portion>=.62?'Withering':portion>=.31?'Open':'Fresh';
}
function grow(world,bed,duration,rate=1) {
  const extra=Math.min(bed.water||0,duration);
  const before=bed.growth;
  // Keep the integer remainder so frequent visits cannot delay a bloom.
  const hours=bloomHours(bed), units=(duration+extra)*48*rate+(bed.growthCarry||0);
  bed.growth=Math.min(bloom,before+Math.floor(units/hours));
  if (bed.growth<bloom && units%hours) bed.growthCarry=units%hours;
  else delete bed.growthCarry;
  if (before<bloom && bed.growth===bloom) {
    delete bed.pressed;
    delete bed.pollenUsed;
  }
  bed.water=bed.growth===bloom?0:(bed.water||0)-extra;
  const record=world.lineage?.[bed.record-1];
  if (record && before<bloom && bed.growth===bloom) record.blooms++;
}
export function advance(world,elapsed) {
  const rain=(world.rain||0)+elapsed;
  world.drops=Math.min(capacity,(world.drops||0)+Math.floor(rain/refill));
  world.rain=rain%refill;
  for (const item of world.petals||[]) item.drying=Math.max(0,item.drying-elapsed);
  const interval=world.mode==='botanical'?elapsed:Math.min(elapsed,3*day);
  for (const vase of world.cottage?.vases||[]) {
    for (const stem of vase||[]) {
      const life=vaseLife(world,stem);
      if (stem.drying) {
        stem.drying=Math.max(0,stem.drying-elapsed);
        if (!stem.drying) stem.cutAge=life;
      } else if (world.mode!=='evergreen') {
        const pause=Math.min(stem.freshWater||0,interval);
        stem.freshWater=(stem.freshWater||0)-pause;
        stem.cutAge=Math.min(life,(stem.cutAge||0)+interval-pause);
      }
    }
  }
  // Step long Botanical absences through dormancy rather than skipping cycles.
  for (let left=Math.min(interval,300*day);left>0;left-=day) advanceBeds(world,Math.min(left,day));
}
function advanceBeds(world,interval) {
  for (const bed of world.beds) {
    if (!bed || bed.dead) continue;
    if (world.mode==='evergreen') {grow(world,bed,interval);continue;}
    const {life,thirst,rest}=care(world,bed);
    const age=bed.age||0;
    bed.age=Math.min(life,age+interval);
    // A daily step can straddle a boundary. Credit the active portion on
    // either side of rest, stopping growth at the start of fading.
    const cycleStart=age-age%(28*day);
    const sleep=cycleStart+24*day, wake=cycleStart+28*day;
    let start=age, end=Math.min(bed.age,life-4*day);
    if (rest && age>=sleep) {
      start=wake;
      bed.dry=0;
      if (bed.age>=wake && bed.growth>=leaf) {bed.growth=leaf;delete bed.growthCarry;}
    } else if (rest) end=Math.min(end,sleep);
    if (end>start) {
      const dry=bed.dry||0;
      bed.dry=dry+(end-start);
      // Growth pauses at the first sign of thirst; four further days allow rescue.
      grow(world,bed,Math.min(end-start,Math.max(0,thirst-dry)));
      if (bed.dry>=thirst+4*day) {bed.dead='drought';continue;}
    }
    if (rest && age<sleep && bed.age>=sleep) bed.dry=0;
    if (bed.age===life) bed.dead='age';
  }
}

// Only plant growth runs in the foreground. Water lasts six hours of growing
// time, doubling the current rate rather than spending four times as slowly.
function foreground(world,start,end,walks) {
  let changed=false;
  for (const bed of world.beds) {
    if (!bed || bed.growth>=bloom || condition(world,bed)) continue;
    let from=Math.max(start,bed.at);
    if (from>=end) continue;
    for (const [a,b] of walks) {
      if (b<=from || a>=end) continue;
      if (a>from) grow(world,bed,a-from,.25);
      grow(world,bed,Math.min(end,b)-Math.max(from,a));
      from=Math.min(end,b);
    }
    if (end>from) grow(world,bed,end-from,.25);
    changed=true;
  }
  return changed;
}

// A shared last-visible heartbeat covers closed tabs and abrupt browser quits.
export function gardenClock(world,save) {
  const key=gardenKey('last-visible');
  let visible=false, lastVisible=0, since=0;
  const pending=[], walks=[];
  window.addEventListener('iris-walking',({detail:until})=>{
    if (!visible) return;
    const now=Date.now(), last=walks.at(-1);
    if (last && last[1]>=now) last[1]=Math.max(now,until);
    else if (until>now) walks.push([now,until]);
  });
  function mark(leaving=false,flush=false) {
    if (!visible) return;
    lastVisible=Date.now();
    const start=Math.max(since,world.lastAdvanced||0);
    if (lastVisible-start>=(flush?1:leaving?1000:60000)) {
      const intervals=walks.splice(0);
      if (!leaving && intervals.at(-1)?.[1]>lastVisible) walks.push([lastVisible,intervals.at(-1)[1]]);
      since=lastVisible;
      if (foreground(world,start,lastVisible,intervals)) {
        world.lastAdvanced=lastVisible;
        pending.push({beds:world.beds,now:lastVisible,previous:start,intervals});
        if (!leaving) window.dispatchEvent(new Event('garden-growth'));
      }
    }
    // Never acknowledge an interval in storage before its inventory is durable.
    if (pending.length && !save()) return;
    pending.length=0;
    try {
      localStorage.setItem(key,String(lastVisible));
      lastVisible=0; // Only use the in-memory fallback when a write failed.
    } catch { /* lastAdvanced still protects credited time. */ }
  }
  function leave() {mark(true);walks.length=0;visible=false;}
  function heartbeat() {
    try {return Number(localStorage.getItem(key));} catch {return null;}
  }
  function settle(now,previous) {
    const last=Math.max(previous,world.lastAdvanced||0);
    // Old saves used wall-clock age. Preserve their progress once on upgrade.
    let changed=false;
    for (const bed of world.beds) if (bed && bed.growth===undefined) {
      bed.growth=Math.min(bloom,Math.max(0,now-bed.at)*2);
      if (now-bed.at>=600000) bed.growth=Math.max(leaf,bed.growth);
      changed=true;
    }
    if (last>0 && now-last>=30000) {
      advance(world,now-last);
      world.lastAdvanced=now;
      changed=true;
    }
    if (changed) pending.push({beds:world.beds,now,previous:last});
    return changed;
  }
  function enter() {
    if (visible || document.hidden) return;
    visible=true;
    since=Date.now();
    const shared=heartbeat();
    if (shared===null) return;
    const changed=settle(Date.now(),Math.max(shared,lastVisible));
    mark();
    if (changed) window.dispatchEvent(new Event('garden-return'));
  }
  // save.js replaces the beds on a cross-tab load. Reconcile an outstanding
  // return against that snapshot, never retry the displaced inventory.
  window.addEventListener('garden-return',()=>{
    if (!pending.length || pending[0].beds===world.beds) return;
    const shared=heartbeat();
    for (const credit of pending.splice(0)) {
      const {now,previous,intervals}=credit;
      if (!intervals) settle(now,Math.max(shared,previous));
      else if (foreground(world,Math.max(previous,world.lastAdvanced||0),now,intervals)) {
        world.lastAdvanced=now;
        pending.push({...credit,beds:world.beds});
      }
    }
    if (visible) mark();
  });
  window.addEventListener('iris-before-water',()=>mark(false,true));
  setInterval(mark,10000);
  document.addEventListener('visibilitychange',()=>document.hidden?leave():enter());
  window.addEventListener('pagehide',leave);
  window.addEventListener('pageshow',event=>{if (!event.persisted) enter();});
  enter();
}
