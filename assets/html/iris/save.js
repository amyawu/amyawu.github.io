import {plants, sketchKey} from './plants.js';
import {gardenClock,bloom} from './growth.js';
import {register} from './herbarium.js';
import {regionalByKey} from './regional.js';

export const vaseCapacity=10;
const key = 'irisexplorer.world.v1';
const slots = plants.map((_, i) => sketchKey(i));
const fresh = () => ({version:1, seed:crypto.getRandomValues(new Uint32Array(1))[0], south:false,
  entries:{}, beds:Array(6).fill(null), day:'', claimed:[], position:null});
const count = n => Number.isSafeInteger(n) && n >= 0;
const species = n => count(n) && n < plants.length;
const png = value => typeof value==='string' && /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(value);
function validStudy(item) {
  if (regionalByKey.has(item?.id)) return item.name===regionalByKey.get(item.id).name;
  const photo=item?.photo;
  return count(item?.id) && item.id>0 && typeof item.name==='string' &&
    count(photo?.source) && photo.source>0 && typeof photo.attribution==='string' &&
    ['cc0','cc-by','cc-by-sa','cc-by-nc'].includes(photo.license) &&
    /^https:\/\/(?:static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\/photos\/\d+\/medium\.(jpg|jpeg|png|webp)$/i.test(photo.url) &&
    (!item.thumbnail || png(item.thumbnail)) && Array.isArray(item.strokes) &&
    item.strokes.every(s=>Array.isArray(s.points) && s.points.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite)));
}
function validHistory(s) {
  const history=s.lineage??[];
  const source=b=>b && (b.study!==undefined?s.studies?.some(item=>item.id===b.study):species(b.i) && s.entries[b.i]);
  const matches=(id,b)=>count(id) && id>0 && history[id-1] && (b.study?history[id-1].study===b.study:history[id-1].i===b.i && !history[id-1].study);
  const linked=b=>b.record===undefined || matches(b.record,b);
  const parents=(list,b)=>list===undefined || (Array.isArray(list) && list.every(id=>matches(id,b)));
  return ['gentle','botanical','evergreen'].includes(s.mode??'gentle') && Array.isArray(history) &&
    history.every((r,k)=>source(r) && count(r.at) && count(r.blooms) && count(r.cuts) && count(r.age??0) && count(r.ended??0) &&
      [undefined,'Pressed','Cleared','Returned','Drought','Natural death'].includes(r.end) &&
      (r.parent===0?r.generation===1:matches(r.parent,r) && r.parent<=k && r.generation===history[r.parent-1].generation+1)) &&
    s.beds.every(b=>!b || (linked(b) && [undefined,true,false].includes(b.pressed))) && Object.entries(s.entries).every(([i,e])=>parents(e.parents,{i:Number(i)})) &&
    (s.studies||[]).every(item=>parents(item.parents,{study:item.id})) &&
    (s.cottage?.vases||[]).every(v=>!v || v.every(b=>linked(b) && count(b.drying??0) && count(b.freshWater??0) &&
      [undefined,true,false].includes(b.pressed) && [undefined,true,false].includes(b.refreshed))) &&
    (s.petals===undefined || (Array.isArray(s.petals) && s.petals.every(p=>source(p) && linked(p) && count(p.at) && count(p.drying) && typeof p.note==='string' &&
          (p.palette===undefined || (Array.isArray(p.palette) && p.palette.length===3 && p.palette.every(c=>typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c)))))));
}
function validFlower(s,b) {
  return b && (b.study!==undefined ? png(b.thumbnail) && s.studies?.some(item=>item.id===b.study) :
    species(b.i) && s.entries[b.i]);
}
function validate(s) {
  const valid = s.version === 1 && (s.tester===undefined || typeof s.tester==='boolean') && count(s.seed) && typeof s.south === 'boolean' &&
    typeof s.day === 'string' && Array.isArray(s.claimed) && s.claimed.every(id => /^[wi][a-z0-9]+$/.test(id)) &&
    (!s.position || [s.position.x,s.position.y].every(Number.isFinite)) &&
    (s.studies===undefined || (Array.isArray(s.studies) && s.studies.every(validStudy))) &&
    Array.isArray(s.beds) && s.beds.length === 6 && s.beds.every(b => b === null ||
      count(b.at) && (b.variant===undefined || count(b.variant)) && validFlower(s,b) && (b.study || typeof b.harvest==='string') &&
      (b.growth===undefined || (count(b.growth) && b.growth<=bloom)) && count(b.water??0) &&
      count(b.age??0) && count(b.dry??0) && [undefined,'drought','age'].includes(b.dead)) &&
    count(s.drops??0) && (s.drops??0)<=9 && count(s.rain??0) &&
    (s.cottage===undefined || (['modern','country'].includes(s.cottage.style) &&
      ['living','office'].includes(s.cottage.room) && Array.isArray(s.cottage.vases) && s.cottage.vases.length===4 &&
      s.cottage.vases.every(v=>v===null || (Array.isArray(v) && v.length>=1 && v.length<=vaseCapacity && v.every(b=>validFlower(s,b) && count(b.cutAge??0) &&
              count(b.variant??0) && count(b.at??0) && count(b.age??0)))))) &&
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
function warn() {
  document.querySelector('#warning, #storage').textContent = 'Could not save locally. Check browser storage before leaving.';
}
function load() {
  try {const raw = localStorage.getItem(key); return raw ? validate(JSON.parse(raw)) : fresh();}
  catch {warn(); return fresh();}
}
export const state = load();
for (const bed of state.beds) if (bed) register(state,bed);
window.addEventListener('storage',event=>{
  if (event.key!==key || !event.newValue) return;
  const latest=load();
  // Preserve the open sketch's object reference when a different tab saves.
  for (const [i,item] of (latest.studies||[]).entries()) {
    const existing=state.studies?.find(old=>old.id===item.id);
    if (existing) latest.studies[i]=Object.assign(existing,item);
  }
  Object.assign(state,latest);
  window.dispatchEvent(new Event('garden-return'));
});
gardenClock(state,save);
// History navigation can revive a snapshot from before the sketchbook saved.
window.addEventListener('pageshow',event=>{if (event.persisted) location.reload();});
export function save() {
  try {localStorage.setItem(key, JSON.stringify(state));return true;}
  catch {warn();return false;}
}
export function plantStudy(item,index=state.beds.indexOf(null),makeThumbnail) {
  if (state.beds[index]!==null) return false;
  const variant=crypto.getRandomValues(new Uint32Array(1))[0];
  const thumbnail=makeThumbnail?makeThumbnail(item,variant):item.thumbnail;
  if (!thumbnail) return false;
  state.beds[index]={study:item.id,thumbnail,variant,at:Date.now(),growth:0};
  const parent=item.parents?.shift();
  register(state,state.beds[index],parent);
  if (save()) return true;
  if (parent) item.parents.unshift(parent);
  state.lineage.pop();
  state.beds[index]=null;
  return false;
}
export function backup() {
  const sketches = slots.map(k => JSON.parse(localStorage.getItem(k)));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({world:state, sketches})],{type:'application/json'}));
  a.download = 'iris-journal.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export async function restore(file) {
  if (file.size > 12000000) throw Error('Backup too large');
  const {world, sketches} = JSON.parse(await file.text());
  validate(world);
  if (!Array.isArray(sketches) || sketches.length !== slots.length) throw Error('Missing sketches');
  const drafts = sketches.map(d => {
    if (d === null) return null;
    const strokes = d.strokes.map(({points,erase}) => {
      if (!points.length || !points.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) throw Error('Invalid stroke');
      return {points,erase:!!erase};
    });
    const thumbnail = png(d.thumbnail) ? d.thumbnail : '';
    return JSON.stringify({strokes,thumbnail,stamp:!!d.stamp,rewards:!!d.rewards,guide:!!d.guide});
  });
  if (!confirm('Replace this browser’s garden, notes and sketches? Export a backup first if you want to keep them.')) return;
  const keys = [key,...slots], previous = keys.map(k => localStorage.getItem(k));
  function replace(values) {
    keys.forEach(k => localStorage.removeItem(k));
    values.forEach((v,i) => {if (v !== null) localStorage.setItem(keys[i],v);});
  }
  try {replace([JSON.stringify(world),...drafts]);}
  catch (error) {replace(previous); throw error;}
  Object.assign(state,world);
  location.reload();
}
