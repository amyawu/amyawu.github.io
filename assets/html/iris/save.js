import {plants, sketchKey} from './plants.js';
import {gardenClock,bloom,bloomHours} from './growth.js';
import {register,petalRange} from './herbarium.js';
import {normalizeStudio,validStudio,fibreFor,tintSite} from './studio.js';
import {regionalByKey,isRegional,isWorld,isHybrid,canInherit} from './regional.js';
import {validWorldStudy} from './world-flora.js';
import {isOriginal,moonSeed} from './moon.js';
import {folklorePattern} from './heritage.js';

export const vaseCapacity=10;
import {gardenId,gardenKey,gardenName} from './profile.js';
const key = gardenKey('world');
const slots = plants.map((_, i) => sketchKey(i));
const fresh = () => ({version:1, seed:crypto.getRandomValues(new Uint32Array(1))[0], south:false,
  entries:{}, regionalSeeds:3, beds:Array(6).fill(null), day:'', claimed:[], position:null});
const count = n => Number.isSafeInteger(n) && n >= 0;
const species = n => count(n) && n < plants.length;
const png = value => typeof value==='string' && /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(value);
function validDrawing(item) {
  return typeof item?.name==='string' && item.name.length<=48 && typeof item.latin==='string' && item.latin.length<=72 &&
    (!item.thumbnail || png(item.thumbnail)) && Array.isArray(item.strokes) && item.strokes.every(s=>
      typeof s?.erase==='boolean' && Array.isArray(s.points) && s.points.length && s.points.every(p=>
        Array.isArray(p) && p.length===2 && p.every(Number.isFinite)));
}
function validCross(item) {
  const {host,petals,trimmed=0}=item.traits;
  if (!count(trimmed) || trimmed>=6 || (trimmed && host?.study===undefined)) return false;
  if (!host && !petals) return true; // Original whole-plant hybrids.
  if (!host || !Array.isArray(petals) || petals.length!==2 ||
      !petals.every(c=>typeof c==='string' && /^#[a-f0-9]{6}$/i.test(c))) return false;
  if (host.study===undefined) return species(host.i) && host.i!==4 &&
    (host.region===undefined || !!folklorePattern(host.region));
  if (host.hue!==undefined && (!count(host.hue) || host.hue>=360)) return false;
  if (host.i!==undefined || !count(host.at) || (host.variant!==undefined && !count(host.variant)) ||
      typeof host.name!=='string') return false;
  if (isOriginal(host.study) || count(host.study)) return png(item.thumbnail);
  return isRegional(host.study) || !!fibreFor(host.study) || isHybrid(host.study);
}
function validStudy(item) {
  if (item?.seeds!==undefined && !count(item.seeds)) return false;
  const fibre=fibreFor(item?.id);
  if (fibre) return item.name===fibre.name && count(item.seeds);
  if (regionalByKey.has(item?.id)) return item.name===regionalByKey.get(item.id).name;
  if (isWorld(item?.id)) return validWorldStudy(item) && count(item.seeds);
  if (isOriginal(item?.id)) return validDrawing(item) && !!item.name.trim() && png(item.thumbnail) && count(item.seeds);
  if (isHybrid(item?.id)) return count(item.seeds) && typeof item.name==='string' && item.name.length<=64 &&
    Array.isArray(item.donors) && item.donors.length===2 && item.donors[0]!==item.donors[1] &&
    canInherit(item.traits?.kind) &&
    count(item.traits.hue) && item.traits.hue<360 && validCross(item);
  const photo=item?.photo;
  return count(item?.id) && item.id>0 && typeof item.name==='string' &&
    (photo===null ? typeof item.credit==='string' :
    count(photo?.source) && photo.source>0 && typeof photo.attribution==='string' &&
    ['cc0','cc-by','cc-by-sa','cc-by-nc'].includes(photo.license) &&
    /^https:\/\/(?:static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\/photos\/\d+\/medium\.(jpg|jpeg|png|webp)$/i.test(photo.url)) &&
    (!item.thumbnail || png(item.thumbnail)) && Array.isArray(item.strokes) &&
    item.strokes.every(s=>Array.isArray(s.points) && s.points.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite)));
}
function validHistory(s) {
  const history=s.lineage??[];
  const source=b=>b && (b.region===undefined || (folklorePattern(b.region) && s.entries[b.i]?.regions?.includes(b.region))) && (b.study!==undefined?s.studies?.some(item=>item.id===b.study):species(b.i) && s.entries[b.i]);
  const matches=(id,b)=>count(id) && id>0 && history[id-1] && (b.study?history[id-1].study===b.study:history[id-1].i===b.i && !history[id-1].study);
  const linked=b=>b.record===undefined || matches(b.record,b);
  const parents=(list,b)=>list===undefined || (Array.isArray(list) && list.every(id=>matches(id,b)));
  return ['gentle','botanical','evergreen'].includes(s.mode??'gentle') && Array.isArray(history) &&
    history.every((r,k)=>source(r) && count(r.at) && count(r.blooms) && count(r.cuts) && count(r.age??0) && count(r.ended??0) &&
      [undefined,'Pressed','Cleared','Returned','Drought','Natural death','Cut for vase'].includes(r.end) &&
      (r.parent===0?r.generation===1:matches(r.parent,r) && r.parent<=k && r.generation===history[r.parent-1].generation+1)) &&
    s.beds.every(b=>!b || (linked(b) && [undefined,true,false].includes(b.pressed))) && Object.entries(s.entries).every(([i,e])=>parents(e.parents,{i:Number(i)})) &&
    (s.studies||[]).every(item=>parents(item.parents,{study:item.id}) &&
      (!isHybrid(item.id) || item.donors.every(id=>count(id) && id>0 && id<=history.length))) &&
    (s.cottage?.vases||[]).every(v=>!v || v.every(b=>linked(b) && count(b.drying??0) && count(b.freshWater??0) &&
      [undefined,true,false].includes(b.pressed) && [undefined,true,false].includes(b.refreshed))) &&
    (s.petals===undefined || (Array.isArray(s.petals) && s.petals.every(p=>source(p) && linked(p) && count(p.at) && count(p.drying) && count(p.loose??0) && (p.loose??0)<=(p.picked??Math.max(5,petalRange(p)[1])) &&
              (p.picked===undefined || (isRegional(p.study) && count(p.picked) && p.picked<=2)) && typeof p.note==='string' &&
          (p.palette===undefined || (Array.isArray(p.palette) && p.palette.length===3 && p.palette.every(c=>typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c)))))));
}
function validFlower(s,b) {
  return b && (b.study!==undefined ? png(b.thumbnail) && s.studies?.some(item=>item.id===b.study &&
    (!isHybrid(b.study) || JSON.stringify(b.traits)===JSON.stringify(item.traits))) :
    species(b.i) && s.entries[b.i]);
}
function validate(s) {
  normalizeStudio(s.studio);
  const valid = s.version === 1 && (s.tester===undefined || typeof s.tester==='boolean') && count(s.seed) && typeof s.south === 'boolean' &&
    typeof s.day === 'string' && (s.lastMonday===undefined || (typeof s.lastMonday==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s.lastMonday))) && Array.isArray(s.claimed) && s.claimed.every(id => /^[wi][a-z0-9]+$/.test(id)) &&
    (!s.position || [s.position.x,s.position.y].every(Number.isFinite)) &&
    (s.lastAdvanced===undefined || count(s.lastAdvanced)) &&
    (s.keepsakes===undefined || (Array.isArray(s.keepsakes) && s.keepsakes.length<=regionalByKey.size &&
      new Set(s.keepsakes).size===s.keepsakes.length && s.keepsakes.every(id=>regionalByKey.has(id)))) &&
    (s.moonDraft===undefined || validDrawing(s.moonDraft)) &&
    (s.moonRegrown===undefined || isOriginal(s.moonRegrown)) &&
    (s.studies===undefined || (Array.isArray(s.studies) && s.studies.every(validStudy) &&
          new Set(s.studies.map(item=>item.id)).size===s.studies.length)) &&
    Array.isArray(s.beds) && s.beds.length === 6 && s.beds.every(b => b === null ||
      count(b.at) && (b.variant===undefined || count(b.variant)) && count(b.trimmed??0) && (b.trimmed??0)<6 && validFlower(s,b) && (b.study || typeof b.harvest==='string') &&
      (b.growth===undefined || (count(b.growth) && b.growth<=bloom)) && count(b.water??0) &&
      (b.growthCarry===undefined || (count(b.growthCarry) && b.growthCarry<bloomHours(b))) &&
      (b.pollenUsed===undefined || b.pollenUsed===true) &&
      (b.wateredOn===undefined || (typeof b.wateredOn==='string' && /^\d{4}-\d{2}-\d{2}$/.test(b.wateredOn))) &&
      count(b.age??0) && count(b.dry??0) && [undefined,'drought','age'].includes(b.dead)) &&
    validStudio(s.studio) && (s.regrow===undefined || (s.regrow && typeof s.regrow==='object' && !Array.isArray(s.regrow) && Object.entries(s.regrow).every(([id,t])=>/^[wil][a-z0-9]+$/.test(id) && count(t)))) &&
    count(s.fibreMisses??0) && (s.fibreMisses??0)<=2 && count(s.regionalSeeds??0) && count(s.drops??0) && (s.drops??0)<=9 && count(s.rain??0) &&
    (s.cottage===undefined || (['modern','country'].includes(s.cottage.style) &&
      ['living','office'].includes(s.cottage.room) && Array.isArray(s.cottage.vases) && s.cottage.vases.length===4 &&
      s.cottage.vases.every(v=>v===null || (Array.isArray(v) && v.length>=1 && v.length<=vaseCapacity && v.every(b=>validFlower(s,b) && count(b.cutAge??0) &&
              count(b.shoot??0) && (b.shoot??0)<6 && count(b.cycle??0) && count(b.variant??0) && count(b.at??0) && count(b.age??0)))))) &&
    s.entries && !Array.isArray(s.entries) && typeof s.entries === 'object' &&
    Object.entries(s.entries).every(([i,e]) => /^[0-5]$/.test(i) &&
      [e.first,e.seeds,e.kept].every(count) && typeof e.note === 'string');
  const validReferences = s.flora === undefined || (Array.isArray(s.flora) && s.flora.every(r=>
    count(r.id) && r.id>0 && (r.taxonId===null || count(r.taxonId)) && typeof r.name==='string' && typeof r.date==='string'));
  const validRegions = valid && Object.values(s.entries).every(e=>e.regions===undefined ||
    (Array.isArray(e.regions) && e.regions.length<=50 && e.regions.every(key=>typeof key==='string')));
  if (!valid || !validReferences || !validRegions || !validHistory(s)) throw Error('Invalid garden data');
  return s;
}
export let unreadable=false;
const warning=()=>document.querySelector('#warning, #storage');
function warn(message) {
  warning().textContent=message;
}
const fullMessage='Changes not saved. Export a backup in Settings before closing this tab. Check available browser storage.';
const largeMessage='Large local save. Export a backup in Settings soon; browser storage is limited.';
// Local storage quotas vary by browser and origin. Report an estimate, not free space.
export function storageInfo() {
  if (unreadable) return `${gardenName} save could not be read. Automatic writes are paused.`;
  try {
    const bytes=[key,...slots].reduce((n,k)=>n+2*(localStorage.getItem(k)?.length||0),0);
    const last=Number(localStorage.getItem(gardenKey('export')));
    return `${gardenName} · about ${(bytes/1024).toFixed(1)} KiB stored · ${last?'Last export requested '+new Date(last).toLocaleDateString():'No backup exported here yet'}`;
  } catch {return 'Browser storage is unavailable.';}
}
// Reject stale writes even when another tab's storage event is still queued.
let savedWorld;
function load() {
  try {
    const raw=localStorage.getItem(key);
    const world=raw===null?fresh():validate(JSON.parse(raw));
    savedWorld=raw;
    // All pre-sandbox saves belong to Play, even if virtual controls were enabled.
    world.tester=gardenId==='tester';
    unreadable=false;
    return world;
  } catch {
    unreadable=true;
    warn('Cannot read this garden. Saving paused to protect it. Open Settings to export a recovery copy or restore a backup.');
    return {...fresh(),tester:gardenId==='tester'};
  }
}
export const state = load();
tintSite(state);
for (const bed of state.beds) if (bed) register(state,bed);
window.addEventListener('storage',event=>{
  if (event.key!==key || !event.newValue || event.newValue===savedWorld) return;
  const latest=load();
  if (unreadable) return;
  // Preserve the open sketch's object reference when a different tab saves.
  for (const [i,item] of (latest.studies||[]).entries()) {
    const existing=state.studies?.find(old=>old.id===item.id);
    if (existing) {
      for (const field of Object.keys(existing)) if (!Object.hasOwn(item,field)) delete existing[field];
      latest.studies[i]=Object.assign(existing,item);
    }
  }
  for (const field of Object.keys(state)) if (!Object.hasOwn(latest,field)) delete state[field];
  Object.assign(state,latest);
  tintSite(state);
  window.dispatchEvent(new Event('garden-return'));
});
// History navigation can revive a snapshot from before the sketchbook saved.
window.addEventListener('pageshow',event=>{if (event.persisted) location.reload();});
const changedMessage='Garden changed in another tab. This edit was not saved. Check the latest version and retry.';
const invalidMessage='Changes not saved. The previous garden is safe. Reload before making more changes.';
gardenClock(state,save);
export function save() {
  if (unreadable) return false;
  try {validate(state);} catch {warn(invalidMessage);return false;}
  try {
    const raw=JSON.stringify(state);
    if (localStorage.getItem(key)!==savedWorld) {warn(changedMessage);return false;}
    localStorage.setItem(key,raw);
    savedWorld=raw;
    if (raw.length>=2*1024*1024) warn(largeMessage);
    else if ([largeMessage,fullMessage,changedMessage,invalidMessage].includes(warning().textContent)) warn('');
    return true;
  } catch {warn(fullMessage);return false;}
}
// Older sketches had no inventory; honor saved cuttings and one unused first sketch.
export function studySeeds(item) {
  if (item.seeds!==undefined) return item.seeds;
  if (item.parents?.length) return item.parents.length;
  return Number(!isRegional(item.id) && !state.lineage?.some(r=>r.study===item.id));
}
function sow(source,index,bed,regional=false) {
  const parent=source.parents?.shift();
  if (regional) state.regionalSeeds--; else source.seeds--;
  state.beds[index]=bed;
  register(state,bed,parent);
  if (save()) return true;
  if (regional) state.regionalSeeds++; else source.seeds++;
  if (parent) source.parents.unshift(parent);
  state.lineage.pop();
  state.beds[index]=null;
  return false;
}
export function plantSeed(i,index,region) {
  const entry=state.entries[i];
  if (!entry?.seeds || state.beds[index]!==null) return false;
  if (region!==undefined && (!folklorePattern(region) || !entry.regions?.includes(region))) return false;
  return sow(entry,index,{i,region,at:Date.now(),harvest:'',growth:0});
}
export function plantStudy(item,index=state.beds.indexOf(null),makeThumbnail) {
  if (state.beds[index]!==null || !state.studies?.includes(item)) return false;
  item.seeds=studySeeds(item);
  const regional=isRegional(item.id) && !item.seeds;
  if (!item.seeds && !(regional && state.regionalSeeds)) return false;
  const variant=crypto.getRandomValues(new Uint32Array(1))[0];
  const thumbnail=isHybrid(item.id) && item.thumbnail ? item.thumbnail :
      makeThumbnail?makeThumbnail(item,variant):item.thumbnail;
  if (!thumbnail) return false;
  const bed={study:item.id,thumbnail,variant,at:Date.now(),growth:0};
  if (isHybrid(item.id)) {
    bed.traits=item.traits;
    if (item.traits.trimmed) bed.trimmed=item.traits.trimmed;
  }
  return sow(item,index,bed,regional);
}
export function plantOriginal(draft,index=state.beds.indexOf(null)) {
  const seed=moonSeed(state);
  if (unreadable || !seed.available || state.beds[index]!==null || !validDrawing(draft) ||
      !draft.name.trim() || !draft.thumbnail || !draft.strokes.length) return false;
  const item={id:seed.id,name:draft.name.trim(),latin:draft.latin.trim(),strokes:structuredClone(draft.strokes),thumbnail:draft.thumbnail,seeds:1};
  const studies=state.studies??=[];
  studies.push(item);
  delete state.moonDraft;
  if (plantStudy(item,index)) return true;
  studies.pop();state.moonDraft=structuredClone(draft);
  return false;
}
// A regrowth spends this cycle, not a recovered seed or the pending sketch.
export function regrowOriginal(item) {
  const seed=moonSeed(state),index=state.beds.indexOf(null);
  if (unreadable || !seed.available || index<0 || !isOriginal(item?.id) || !state.studies?.includes(item)) return false;
  const previous=state.moonRegrown;
  state.moonRegrown=seed.id;
  const variant=crypto.getRandomValues(new Uint32Array(1))[0];
  if (sow({seeds:1},index,{study:item.id,thumbnail:item.thumbnail,variant,at:Date.now(),growth:0})) return true;
  if (previous===undefined) delete state.moonRegrown;else state.moonRegrown=previous;
  return false;
}
export function readDraft(d) {
  if (d===null) return null;
  const strokes=d.strokes.map(({points,erase})=>{
    if (!Array.isArray(points) || !points.length || !points.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite))) throw Error('Invalid stroke');
    return {points,erase:!!erase};
  });
  return {strokes,thumbnail:png(d.thumbnail)?d.thumbnail:'',stamp:!!d.stamp,rewards:!!d.rewards,guide:!!d.guide};
}
export function backup() {
  const drafts=slots.map(k=>localStorage.getItem(k));
  let data;
  try {
    if (!unreadable) data={garden:gardenId,world:state,sketches:drafts.map(raw=>readDraft(JSON.parse(raw)))};
  } catch { /* Keep the original draft strings for recovery. */ }
  const recovery=!data;
  if (recovery) data={garden:gardenId,rawWorld:localStorage.getItem(key),rawDrafts:drafts};
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download = `iris-${gardenId}-${recovery?'recovery':'journal'}.json`; a.click();
  if (!recovery) {
    try {localStorage.setItem(gardenKey('export'),String(Date.now()));} catch { /* Download was still requested. */ }
  }
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return !recovery;
}
export async function restore(file) {
  if (file.size > 12000000) throw Error('Backup too large');
  const {world, sketches, garden='play'} = JSON.parse(await file.text());
  if (garden!==gardenId) throw Error('Wrong garden');
  validate(world);
  world.tester=gardenId==='tester';
  if (!Array.isArray(sketches) || sketches.length !== slots.length) throw Error('Missing sketches');
  const drafts = sketches.map(d => {
    return d===null?null:JSON.stringify(readDraft(d));
  });
  if (!confirm(`Replace the ${gardenName} garden, notes and sketches? Export a backup first. The other garden will not change.`)) return;
  // Free space first, but never delete a value before its replacement succeeds.
  world.lastAdvanced=Date.now();
  const values=[JSON.stringify(world),...drafts];
  const changes=[key,...slots].map((k,i)=>{
    const before=localStorage.getItem(k),after=values[i];
    return {k,before,after,delta:(after?.length||0)-(before?.length||0)};
  }).filter(c=>c.before!==c.after).sort((a,b)=>a.delta-b.delta);
  const write=(k,v)=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
  const applied=[];
  try {
    for (const change of changes) {
      write(change.k,change.after);
      applied.push(change);
    }
  } catch (error) {
    for (const {k,before} of applied.reverse()) write(k,before);
    throw error;
  }
  try {localStorage.setItem(gardenKey('last-visible'),String(Date.now()));} catch { /* Optional heartbeat. */ }
  location.reload();
}
