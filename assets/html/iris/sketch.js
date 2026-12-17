import {plants, sketchKey} from './plants.js';

import {state as world, save, plantStudy, studySeeds, readDraft, unreadable} from './save.js';

const params=new URLSearchParams(location.search);
const study=world.studies?.find(item=>item.id===Number(params.get('flora')));
const requested = Number(params.get('id'));
const id = Number.isInteger(requested) && plants[requested] ? requested : 0;
const plant = study || plants[id];
const paper = document.querySelector('canvas');
const view = paper.getContext('2d');
const ink = document.createElement('canvas');
ink.width = paper.width;
ink.height = paper.height;
const pen = ink.getContext('2d');
pen.lineCap = pen.lineJoin = 'round';
const byId = id => document.getElementById(id);
const bonus = byId('bonus'), guide = byId('guide'), message = byId('message');
const key = sketchKey(id);
const flower = study ? null : new Path2D(plant.path);
byId('plate').textContent = study?'LOCAL FLORA':`SKETCHBOOK / 0${id+1}`;
byId('species').textContent = plant.name;
const intro=byId('intro');
document.title = `${plant.name} · IRIS`;
byId('save').download = `${plant.name}.png`;
const state = study || {strokes: [], rewards: false, guide: false, stamp: false};
const plantButton=byId('plant');
const credit=byId('credit');
function creditLink(label,href) {
  const a=document.createElement('a');
  a.textContent=label;a.href=href;a.target='_blank';a.rel='noreferrer';credit.append(a);
}
function photoReference({attribution,source,url,license}) {
  intro.textContent='Trace the photo or turn off the guide to draw below it.';
  const image=new Image();
  image.id='reference';
  image.alt=study.name;
  image.referrerPolicy='no-referrer';
  image.onerror=()=>{
    image.remove();guide.disabled=true;
    guide.checked=false;
    byId('paper').classList.remove('tracing');
    intro.textContent='Photo unavailable. You can still sketch freely.';
  };
  byId('paper').prepend(image);
  image.src=url;
  credit.textContent=attribution+' · ';
  const path=license==='cc0'?'publicdomain/zero/1.0':`licenses/${license.slice(3)}/4.0`;
  creditLink('Source ↗',`https://www.inaturalist.org/observations/${source}`);
  creditLink('License ↗',`https://creativecommons.org/${path}/`);
}
let damagedDraft=false;
if (study) {
  if (study.photo) photoReference(study.photo);
  else {
    intro.textContent='Sketch this plant freehand. Add ink to plant your sketch in the garden.';
    byId('sketch-options').hidden=true;
    guide.disabled=true;
    creditLink('Observation ↗',`https://www.inaturalist.org/observations/${study.id}`);
    credit.append(` by ${study.credit || 'iNaturalist contributor'}`);
  }
  bonus.parentElement.hidden=true;
  plantButton.hidden=false;
  plantButton.onclick=()=>{
    if (!world.beds.includes(null)) {location.href='./#garden';return;}
    if (plantStudy(study)) location.href='./#garden';
  };
} else {
  intro.textContent=`Draw freely or trace the specimen. ${plant.clue}`;
  try { Object.assign(state, readDraft(JSON.parse(localStorage.getItem(key)))); }
  catch {
    damagedDraft=true;
    byId('storage').textContent='Cannot read this draft. Saving paused. Download new ink as PNG and export a recovery copy in Settings.';
  }
}
function warn() { byId('storage').textContent = 'Draft not saved. Download a PNG before leaving.'; }
const preview = document.createElement('canvas');
preview.width = 196;
preview.height = 140;
function persist() {
  const ctx = preview.getContext('2d');
  ctx.clearRect(0, 0, preview.width, preview.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(ink, 0, 0, preview.width, preview.height);
  const visible=state.strokes.length && (!study || ctx.getImageData(0,0,preview.width,preview.height).data.some((v,i)=>i%4===3 && v));
  state.thumbnail = visible ? preview.toDataURL() : '';
  if (study) {
    settings();
    save();
    return;
  }
  if (unreadable || damagedDraft) return;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    byId('storage').textContent = '';
  } catch { warn(); }
}
const cursor = [490, 350];
let showCursor = false;
function display() {
  view.clearRect(0, 0, paper.width, paper.height);
  if (study) byId('paper').classList.toggle('tracing',guide.checked);
  else if (guide.checked) {
    view.strokeStyle = '#b4b4b4';
    view.lineWidth = 4;
    view.stroke(flower);
  }
  view.drawImage(ink, 0, 0);
  if (showCursor) {
    view.beginPath();
    view.arc(...cursor, erase ? 16 : 10, 0, Math.PI*2);
    view.lineWidth = 6;
    view.strokeStyle = 'white';
    view.stroke();
    view.lineWidth = 3;
    view.strokeStyle = '#333333';
    view.stroke();
  }
  byId('undo').disabled = !state.strokes.length;
  byId('redo').disabled = !undone.length;
}
function segment(a, b, erase) {
  pen.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
  pen.strokeStyle = '#111111';
  pen.lineWidth = erase ? 32 : 4;
  pen.beginPath();
  pen.moveTo(...a);
  // A zero-length path can be discarded instead of rendering a round cap.
  if (a===b) pen.lineTo(b[0]+0.1,b[1]);
  else pen.lineTo(...b);
  pen.stroke();
}
function replay() {
  pen.clearRect(0, 0, ink.width, ink.height);
  for (const {points, erase} of state.strokes) {
    points.forEach((p, i) => segment(points[i-1] || p, p, erase));
  }
  display();
}
const undone = [];
let erase = false, pointer = null;
function tool(value) {
  erase = value;
  display();
  byId('eraser').setAttribute('aria-pressed', value);
  byId('pencil').setAttribute('aria-pressed', !value);
}
byId('eraser').onclick = () => tool(true);
byId('pencil').onclick = () => tool(false);
function draw(source, position) {
  if (pointer === null) {
    pointer = source;
    undone.length = 0;
    state.strokes.push({erase, points: []});
  }
  if (pointer !== source) return;
  const p = position.map(Math.round);
  const stroke = state.strokes.at(-1);
  const last = stroke.points.at(-1);
  if (last && last[0] === p[0] && last[1] === p[1]) return;
  segment(stroke.points.at(-1) || p, p, stroke.erase);
  stroke.points.push(p);
  display();
}
function finish(source) {
  if (pointer === null || source !== pointer) return;
  pointer = null;
  persist();
}
function position(event) {
  const box = paper.getBoundingClientRect();
  return [(event.clientX-box.left)*ink.width/box.width,
          (event.clientY-box.top)*ink.height/box.height];
}
paper.onpointerdown = event => {
  if (pointer !== null || event.button !== 0) return;
  paper.setPointerCapture(event.pointerId);
  showCursor = false;
  draw(event.pointerId, position(event));
};
paper.onpointermove = event => {
  if (pointer === event.pointerId) draw(pointer, position(event));
};
paper.onlostpointercapture = event => finish(event.pointerId);
function transfer(from, to) {
  if (pointer !== null || !from.length) return;
  to.push(from.pop());
  replay();
  persist();
}
byId('undo').onclick = () => transfer(state.strokes, undone);
byId('redo').onclick = () => transfer(undone, state.strokes);

const keys = new Set();
paper.onkeydown = event => {
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight'].includes(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
  if (event.code === 'Space') {
    showCursor = true;
    draw('keys', cursor);
  }
};
paper.onkeyup = event => {
  keys.delete(event.code);
  if (event.code === 'Space') finish('keys');
};
paper.onfocus = () => { showCursor = paper.matches(':focus-visible'); display(); };
paper.onblur = () => { keys.clear(); finish('keys'); showCursor = false; display(); };
window.addEventListener('blur', () => { keys.clear(); finish(pointer); });
window.addEventListener('pagehide', () => finish(pointer));

let previous = 0, held = [];
function frame(time) {
  requestAnimationFrame(frame);
  const seconds = Math.min((time-previous)/1000, 0.05);
  previous = time;
  const pad = world.tester ? Array.from(navigator.getGamepads?.() ?? []).find(Boolean) : null;
  const buttons = pad?.buttons.map(b => b.pressed) ?? [];
  const tapped = n => buttons[n] && !held[n];
  if (document.hidden || typeof pointer === 'number') { held = buttons; return; }
  if (tapped(1)) document.querySelector('header a').click();
  if (tapped(2)) tool(!erase);
  if ([12,13,14,15].some(tapped)) {
    const items = [...document.querySelectorAll('input,button:enabled,a')].filter(el=>el.getClientRects().length);
    const i = items.indexOf(document.activeElement);
    items[i<0 ? 0 : (i+(tapped(12)||tapped(14)?-1:1)+items.length)%items.length].focus();
  }
  if (tapped(0) && document.activeElement.matches('input,button,a')) document.activeElement.click();
  if (tapped(4)) byId('undo').click();
  if (tapped(5)) byId('redo').click();
  held = buttons;
  if (!buttons[7]) finish('pad');
  if (!pad && !keys.size) return;
  const axis = n => Math.abs(pad?.axes[n]) > 0.18 ? pad.axes[n] : 0;
  const dx = keys.has('ArrowRight') - keys.has('ArrowLeft') || axis(0);
  const dy = keys.has('ArrowDown') - keys.has('ArrowUp') || axis(1);
  if (!dx && !dy && !buttons[7]) return;
  const slow = keys.has('ShiftLeft') || keys.has('ShiftRight') || buttons[6];
  const step = seconds * (slow ? 65 : 270) / Math.max(1, Math.hypot(dx,dy));
  cursor[0] = Math.max(0, Math.min(ink.width, cursor[0]+dx*step));
  cursor[1] = Math.max(0, Math.min(ink.height, cursor[1]+dy*step));
  showCursor = true;
  if (keys.has('Space')) draw('keys', cursor);
  else if (buttons[7]) draw('pad', cursor);
  else display();
}
requestAnimationFrame(frame);
byId('save').onclick = event => {
  const output = ink.cloneNode();
  const ctx = output.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, ink.width, ink.height);
  ctx.drawImage(ink, 0, 0);
  event.currentTarget.href = output.toDataURL();
};
guide.checked = !guide.disabled && state.guide;
guide.onchange = () => { state.guide = guide.checked; display(); persist(); };

// Compare ink only, never the visible tracing layer. A small mask allows a loose hand.
function mask(reference) {
  const sample = document.createElement('canvas');
  sample.width = 140;
  sample.height = 100;
  const ctx = sample.getContext('2d');
  ctx.scale(1/7, 1/7);
  if (reference) { ctx.lineWidth = 4; ctx.stroke(flower); }
  else ctx.drawImage(ink, 0, 0);
  const pixels = ctx.getImageData(0, 0, 140, 100).data;
  const marks = new Set();
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] > 25) marks.add((i-3)/4);
  }
  return marks;
}
// Fit the freehand drawing to the reference without distorting its proportions.
function align(points, model) {
  function bounds(set) {
    const xs = [...set].map(p=>p%140), ys = [...set].map(p=>Math.floor(p/140));
    const x = Math.min(...xs), y = Math.min(...ys);
    const w = Math.max(...xs)-x, h = Math.max(...ys)-y;
    return {x:x+w/2,y:y+h/2,size:Math.max(w,h)};
  }
  if (points.size < 30) return points;
  const a=bounds(points), b=bounds(model), scale=b.size/a.size;
  const result=new Set();
  for (const p of points) {
    const x = Math.round((p%140-a.x)*scale+b.x);
    const y = Math.round((Math.floor(p/140)-a.y)*scale+b.y);
    result.add(y*140+x);
  }
  return result;
}
function coverage(source, target) {
  const near = new Set();
  for (const p of target) {
    for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) {
      if (x*x + y*y <= 9 && p%140+x >= 0 && p%140+x < 140) near.add(p+x+140*y);
    }
  }
  return [...source].filter(p => near.has(p)).length / (source.size || 1);
}
function settings() {
  if (study) {
    const full=!world.beds.includes(null);
    const seeds=studySeeds(study);
    plantButton.disabled=!full && (!study.thumbnail || !seeds);
    plantButton.textContent=full?'View garden':'Plant in garden';
    message.textContent=!seeds?'No seeds left. Return to this marker after it regrows in 3–24 hours.':full?'Garden full · free a plot to plant this sketch.':`Seeds: ${seeds} · Planting uses one seed.`;
    return;
  }
  byId('award').hidden = !state.rewards || state.stamp;
  message.textContent = !state.rewards ? 'Free sketch · no scoring' : state.stamp ?
    `❧ ${plant.name} journal stamp earned` : `Sketch the ${plant.name} to earn a journal stamp.`;
}
bonus.checked = state.rewards;
bonus.onchange = () => { state.rewards = bonus.checked; settings(); persist(); };
byId('award').onclick = () => {
  if (!state.rewards || state.stamp) return;
  const model = mask(true), marks = mask(false);
  const drawing = guide.checked ? marks : align(marks, model);
  const a = coverage(drawing, model), b = coverage(model, drawing);
  if (2*a*b / (a+b || 1) >= 0.65) {
    state.stamp = true;
    persist();
    settings();
  } else message.textContent = 'Try following the main outlines. Your sketch is yours to keep.';
};
settings();
replay();
