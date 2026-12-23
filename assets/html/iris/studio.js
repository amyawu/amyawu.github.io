import {iconWash} from './illustrations.js';
import {sharedParts,finishKey} from './cottage-art.js';
import {bloom,leaf,ready} from './growth.js';
import {washes,sketchHue,pressPetal} from './herbarium.js';

export const fibres=[
  {id:'reed',name:'Paperwhorl',cloth:'Papyrus'},
  {id:'flax',name:'Loomstar',cloth:'Woven linen'},
  {id:'tuft',name:'Cloudboll',cloth:'Cotton'}
];
export const fibreFor=id=>fibres.find(f=>f.id===id);
export const fibreStems=bed=>Math.max(0,3+((bed.variant??0)>>>8)%3-(bed.trimmed||0));
export const sizes={detail:'Detail',normal:'Furniture',large:'Large',site:'Site'};
export const dyeSize=p=>p.size??(p.site?'site':'normal');
export const areas={
  site:['IRIS background','site','html'],garden:['Garden','large','body[data-screen="garden"]'],
  satchel:['Seed satchel','detail','.stock'],rain:['Rain jar','detail','#rain'],
  header:['Navigation','large','body > header'],journal:['Journal paper','large','body[data-screen="journal"]'],
  entries:['Journal cards','normal','.panel'],home:['Title page','large','body[data-screen="home"]'],
  menus:['Dialog paper','normal','dialog'],buttons:['Buttons','normal','body button:not(.primary,.bed,.vase,.close,.craft button),.button:not(.primary)'],
  bird:['Lorikeet','detail','.brand img,.journal-mark,header img[src$="iris-icon.svg"],[data-pick="bird"] img'],
  table:['Coffee table'],sideboard:['Sideboard'],shelf:['Bookshelf'],desk:['Desk'],sofa:['Sofa','large'],
  chair:['Chair'],cushions:['Cushions','detail'],lamp:['Lamp'],art:['Picture','detail'],window:['Window'],
  curtains:['Curtains'],rug:['Rug','large'],cup:['Teacup','detail'],trim:['Trim'],door:['Garden door'],
  glass:['Door panels','detail'],mat:['Doormat','detail'],floor:['Floor','large'],wall:['Walls','large'],
  board:['Display'],books:['Books','detail'],clock:['Clock','detail'],taskLight:['Desk light'],stationery:['Desk set','detail']
};
for (let i=0;i<6;i++) areas[`plot${i}`]=[`Plot ${i+1}`,'normal',`.bed[data-plot="${i}"]`];
for (let i=0;i<4;i++) areas[`vase${i}`]=[`Vase ${i+1}`,'detail'];
export const glyphs=['wander','garden','journal','cottage','settings','sketch','drop','seed','walk','controls','meadow','pond','grove','shop','laboratory','bakery'];
for (const name of glyphs) areas[`icon-${name}`]=[name[0].toUpperCase()+name.slice(1),'detail',`[data-glyph="${name}"]`];
for (const part of sharedParts) for (const room of ['living','office']) areas[finishKey(room,part)]=areas[part];
export const areaSize=key=>areas[key][1]||'normal';
export const sheets=size=>({detail:1,normal:1,large:2,site:3})[size];
const hex=c=>typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c);
const count=n=>Number.isSafeInteger(n) && n>=0;
export const roll=()=>5+Math.floor(Math.random()*6);
const record=value=>value && typeof value==='object' && !Array.isArray(value);
function validFinish(key,p) {
  return Object.hasOwn(areas,key) && fibreFor(p?.id) && (p.color===undefined || hex(p.color)) &&
    (p.sheets===undefined || p.sheets===sheets(areaSize(key))) &&
    (p.gift===undefined || (p.gift===true && sharedParts.some(part=>key===finishKey('office',part))));
}
// Older failed grinds could leave a selection pointing past the restored inventory.
export function normalizeStudio(s) {
  if (Array.isArray(s?.paints) && s.selected!=null && (!count(s.selected) || s.selected>=s.paints.length)) {
    delete s.selected;
  }
  return s;
}
export function validStudio(s) {
  return s===undefined || !!(s && count(s.cost) && s.cost>=5 && s.cost<=10 &&
    record(s.stock) && Object.entries(s.stock).every(([id,n])=>fibreFor(id) && count(n)) &&
    Array.isArray(s.paints) && s.paints.every(p=>hex(p?.color) && (p.size===undefined?typeof p.site==='boolean':Object.hasOwn(sizes,p.size))) &&
    (s.selected===undefined || s.selected===null || (count(s.selected) && s.selected<s.paints.length)) &&
    record(s.surfaces) && Object.entries(s.surfaces).every(([key,p])=>validFinish(key,p)) &&
    sharedParts.every(part=>!s.surfaces[part] || (!s.surfaces[finishKey('living',part)] && !s.surfaces[finishKey('office',part)])));
}
function splitFinishes(surfaces) {
  // Keep the old look twice, but only the original installation refunds sheets.
  for (const part of sharedParts) if (surfaces[part]) {
    surfaces[finishKey('living',part)]=surfaces[part];
    surfaces[finishKey('office',part)]={...surfaces[part],gift:true};
    delete surfaces[part];
  }
}
export function studio(world) {
  return world.studio??={stock:{},paints:[],surfaces:{},cost:roll()};
}

export function drawFibre(canvas,bed,color,preview=false,cutting=false) {
  if (!canvas) return;
  if (preview) color=1;
  const c=canvas.getContext('2d'), t=preview?1:bed.growth/bloom;
  c.setTransform(canvas.width/196,0,0,canvas.height/140,0,0);c.clearRect(0,0,196,140);
  c.lineWidth=1.6;c.lineCap='round';c.lineJoin='round';c.strokeStyle=color?'#38563b':'#191919';
  function path(d,fill) {
    const p=new Path2D(d);
    if (fill) {c.fillStyle=fill;c.fill(p);}
    c.stroke(p);
  }
  const leafColor=color?'#b4c59e':'white';
  const stems=cutting?1:fibreStems(bed);
  const petal=bed.traits?.petals && color ? `color-mix(in srgb, ${blend(bed.traits.petals)} ${color*100}%, white)` : null;
  canvas.dataset.stems=stems;
  for (let i=0;i<stems;i++) {
    const side=stems===1?0:2*i/(stems-1)-1;
    c.save();c.translate(98,123);c.rotate(side*(.47+.12*(stems-3)));
    const h=(19+76*Math.sqrt(t))*(1-.23*Math.abs(side)-(stems>3 && i%2 ? .12 : 0)), bend=(bed.variant%15)-7;
    path(`M0 0Q${bend} ${-h/2} 0 ${-h}`);
    c.translate(0,-h);
    const size=(.36+.64*t)*3/Math.max(3,stems);
        c.scale(size,size);
    path('M0 12Q-21 10 -23 -7Q-4 -6 0 12M0 12Q19 7 21 -10Q4 -7 0 12',leafColor);
    if (t>.45) {
      const open=(t-.45)/.55;c.scale(open,open);

      if (bed.study==='reed') {
        for (let i=-6;i<=6;i++) {c.save();c.rotate(i*.25);path(`M0 0Q-4 -15 0 ${-20-Math.abs(i%3)*4}Q4 -14 0 0`,petal??leafColor);c.restore();}
      } else if (bed.study==='flax') {
        for (let i=0;i<5;i++) {c.rotate(Math.PI*2/5);path('M0 0C-23 -24 23 -24 0 0Z',petal??(color?'#a1b7df':'white'));}
      } else path('M0 4C-24 8 -26 -13 -13 -13C-14 -31 13 -30 13 -13C30 -8 19 9 0 4ZM0 4Q-7 -7 -13 -13M0 4Q5 -9 13 -13',petal??(color?'#fff5df':'white'));
    }
    c.restore();
  }
  if (!cutting) path('M73 124Q92 121 123 124');
  canvas.dataset.ready='true';
}
export function fibreThumbnail(item,variant) {
  const canvas=document.createElement('canvas');canvas.width=196;canvas.height=140;
  drawFibre(canvas,{study:item.id,variant,growth:bloom},0);return canvas.toDataURL();
}
export function fibrePalette(id) {
  return {reed:['#38563b','#95b075','#d3dfae'],flax:['#344b7d','#809fdc','#c4d6f5'],tuft:['#785e42','#e6c595','#fff5df']}[id];
}
export function harvestFibre(world,bed,save) {
  if (!world.beds.includes(bed) || !fibreFor(bed.study) || !ready(world,bed)) return false;
  const {stock}=studio(world);
  const stems=fibreStems(bed);
  const palette=fibrePalette(bed.study);
  stock[bed.study]=(stock[bed.study]||0)+stems;bed.growth=leaf;
  if (pressPetal(world,bed,save,{palette,yieldCount:stems})) return true;
  stock[bed.study]-=stems;bed.growth=bloom;return false;
}

// Rebuild a small repeatable paper tile from the recipe, never store image data in the save.
const tiles=new Map();
export function tile(surface,site=false,glyph='') {
  const key=`${surface.id}:${surface.color}:${site}:${glyph}`;
  if (tiles.has(key)) return tiles.get(key);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
  const c=canvas.getContext('2d');let seed=127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.fillStyle='#fffcf5';c.fillRect(0,0,192,192);
  if (surface.color) {
    c.fillStyle=surface.color;c.globalAlpha=site ? .055 : glyph ? .56 : .23;c.fillRect(0,0,192,192);
    // Overlapping wet washes and darker tide lines wrap across tile edges.
    for (let i=0;i<25;i++) {
      const x=random()*192,y=random()*192,r=15+random()*46;
      c.globalAlpha=(site?.045:.18)*random();
      for (const dx of [-192,0,192]) for (const dy of [-192,0,192]) {
        const u=x+dx,v=y+dy;
        const wash=c.createRadialGradient(u,v,0,u,v,r);
        for (const [at,a] of [[0,'cc'],[.76,'56'],[.89,'bd'],[1,'00']]) wash.addColorStop(at,surface.color+a);
        c.fillStyle=wash;c.fillRect(u-r,v-r,r*2,r*2);
      }
    }
  }
  c.fillStyle='#65492b';
  for (let i=0;i<1800;i++) {
    c.globalAlpha=random()*(site?.055:.13);
    const x=random()*192,y=random()*192;
    if (surface.id==='reed') c.fillRect(x,y,1,random()*32);
    else if (surface.id==='flax') c.fillRect(Math.floor(x/4)*4,Math.floor(y/4)*4,i%2?4:1,i%2?1:4);
    else c.fillRect(x,y,1+random(),1+random());
  }
  const url=glyph?iconWash(glyph,canvas):canvas.toDataURL();
  if (tiles.size>=48) tiles.delete(tiles.keys().next().value);
  tiles.set(key,url);return url;
}

let applied;
export function tintSite(world) {
  const surfaces=world.studio?.surfaces||{};
  splitFinishes(surfaces);
  const signature=JSON.stringify(surfaces);
  if (applied===signature) return;
  applied=signature;
  document.documentElement.style.backgroundImage=surfaces.site?`url(${tile(surfaces.site,true)})`:'';
  const style=document.getElementById('iris-washes')||document.head.appendChild(document.createElement('style'));
  style.id='iris-washes';
  const rules=[];
  for (const [key,paper] of Object.entries(surfaces)) {
    const selector=areas[key]?.[2];
    if (!selector || key==='site') continue;
    const glyph=key==='bird'?'bird':key.startsWith('icon-')?key.slice(5):'';
    const url=tile(paper,!glyph,glyph);
    rules.push(`${selector}{background-image:url(${url});${glyph?'background-size:contain;background-repeat:no-repeat;background-position:center;filter:none;':''}}`);
  }
  style.textContent=rules.join('\n');
}
export function tintRoom(root,surfaces,room,prefix='wash') {
  if (!surfaces) return;
  const keys=new Set([...root.querySelectorAll('[data-surface]')].map(el=>el.dataset.surface));
  for (const key of keys) {
    const paper=surfaces[finishKey(room,key)];
    if (!paper) continue;
    const parts=root.querySelectorAll(`[data-surface="${key}"]`);
    const id=`${prefix}-${key}`;
    parts[0].ownerSVGElement.insertAdjacentHTML('afterbegin',`<defs><pattern id="${id}" width="96" height="96" patternUnits="userSpaceOnUse"><image href="${tile(paper)}" width="96" height="96"/></pattern></defs>`);
    parts.forEach(part=>part.setAttribute('fill',`url(#${id})`));
  }
}

export function pigment(p) {
  if (p.palette) return p.palette[1];
  if (!p.study) return washes[p.i][1];
  const c=document.createElement('canvas').getContext('2d');
  c.fillStyle=`hsl(${sketchHue(p.study)} 68% 61%)`;return c.fillStyle;
}
// Average optical density rather than light: overlapping washes absorb colour.
export function blend(colors) {
  if (!colors.length) return '#ffffff';
  return '#'+[1,3,5].map(i=>{
    const sum=colors.reduce((n,c)=>n+Math.log1p(parseInt(c.slice(i,i+2),16)),0);
    return Math.round(Math.expm1(sum/colors.length)).toString(16).padStart(2,'0');
  }).join('');
}
