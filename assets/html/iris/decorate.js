import {areas,areaSize,sizes,sheets,studio,roll,blend,pigment,dyeSize,fibres,tile,tintSite,tintRoom,glyphs} from './studio.js';
import {roomArt,ledges,finishKey} from './cottage-art.js';
import {icon} from './illustrations.js';

const sections={living:'Living room',office:'Office',garden:'Garden',icons:'Icons',pages:'Pages'};
const defaults={living:'table',office:'desk',garden:'garden',icons:'icon-wander',pages:'site'};
function swatch(f) {
  const marks={reed:'M1 4H19M6 1V7M12 0V3M14 6V9M0 8H20',flax:'M0 1H6M7 1H9M0 5H2M3 5H9M1 2V8M5 0V4M5 6V8',tuft:'M2 4q2 -4 4 0t4 0M7 9q2 -3 4 0M0 12q2 -3 4 0'};
  const step={reed:19,flax:8,tuft:13}[f.id];
  return `<svg width="64" viewBox="0 0 76 48" aria-hidden="true" stroke="currentColor" fill="none">
    <defs><pattern id="sample-${f.id}" width="${step}" height="${f.id==='reed'?9:step}" patternUnits="userSpaceOnUse"><path d="${marks[f.id]}" opacity=".45"/></pattern></defs>
    <path d="M9 8H68V39H9Z" fill="#fffaf0"/><path d="M9 8H68V39H9Z" fill="url(#sample-${f.id})"/>
    <path d="M13 5V8M19 4V8M25 5V8M58 39V43M62 39V42M8 12H4M8 18H5M68 34H72"/></svg>`;
}
const bottle=color=>`<svg viewBox="0 0 40 48" width="38" aria-hidden="true" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="white">
  <path d="M13 4H27L26 12H14ZM12 11H28V15H12ZM15 15V20Q5 23 5 31V41Q6 45 12 45H28Q35 45 35 40V31Q35 22 25 20V15Z"/>
  <path fill="${color}" stroke="none" d="M7 29Q15 25 21 29T33 29V40Q33 43 28 43H12Q7 43 7 40Z"/><path d="M10 31V37" stroke="white" stroke-linecap="round"/></svg>`;
function mortar(color,active) {
  return `<svg class="mortar ${active?'grinding':''}" viewBox="0 0 260 156" aria-hidden="true" fill="white" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M67 143Q130 146 192 143M56 143H43M201 143H212" stroke-width="1"/>
    <path d="M101 122L95 138Q125 145 166 138L159 122Z"/>
    <ellipse cx="130" cy="85" rx="67" ry="16"/><ellipse data-wash cx="130" cy="86" rx="60" ry="10" fill="${color}"/>
    <path data-wash fill="${color}" d="M120 91Q86 96 84 66Q114 60 120 91ZM121 91Q99 58 124 50Q146 74 121 91Z"/>
    <g data-pestle><path d="M117 94Q108 85 127 73L181 17C198 1 218 22 201 37L151 82Q148 99 117 94Z"/><path d="M186 22Q193 16 198 23M129 74L142 84" stroke-width="1.4"/></g>
    <path d="M63 85Q133 108 197 85C191 150 73 151 63 85Z"/><path d="M75 95Q81 111 97 117M104 120L110 122M67 93Q132 115 193 93" stroke-width="1.3"/>
    ${[[39,73],[73,42],[109,22],[221,68],[212,107],[54,118],[152,32]].map(([x,y],i)=>`<g transform="translate(${x} ${y}) scale(${.65+i%3*.22})"><path class="glint" style="--lag:${i*.095}s" d="M0 -12Q1 0 9 0Q1 0 0 12Q-1 0 -9 0Q-1 0 0 -12Z" fill="currentColor" stroke-width="1"/></g>`).join('')}
  </svg>`;
}
function roomPreview(style,room) {
  const vases=ledges[room].map(([x,y],i)=>`<path data-surface="vase${(room==='office'?2:0)+i}" transform="translate(${x} ${y})" d="M-14 -49Q0 -52 14 -49L10 -38C31 -22 18 -2 12 -1Q0 1 -12 -1C-23 -6 -27 -24 -10 -38ZM-10 -38H10"/>`);
  return roomArt(style,room).replace('</svg>',vases.join('')+'</svg>');
}
function scene(group,world,surfaces) {
  if (ledges[group]) return roomPreview(world.cottage.style,group);
  const keys=group==='icons'?['bird',...glyphs.map(k=>`icon-${k}`)]:group==='garden'?
    ['garden','satchel','rain','plot0','plot1','plot2','plot3','plot4','plot5']:
    ['site','home','header','journal','entries','menus','buttons'];
  return `<div class="mini ${group}">${keys.map(key=>{
    const surface=group!=='icons' && surfaces[key];
    const picture=key==='bird'?'<img width="30" src="./iris-icon.svg" alt="">':key.startsWith('icon-')?icon(key.slice(5)):
      icon(({rain:'drop',satchel:'seed',journal:'journal',header:'wander',entries:'sketch',home:'cottage',site:'meadow',buttons:'controls',menus:'settings'})[key]||'garden');
    return `<button data-pick="${key}" aria-label="${areas[key][0]}" ${surface?`style="background-image:url(${tile(surface,true)})"`:''}>${picture}${group==='icons'?'':areas[key][0]}</button>`;
  }).join('')}</div>`;
}

export function workshop(world,save,dialog,draw,name,mode) {
  if (!world.studio) {studio(world);if (!save()) {delete world.studio;return;}}
  let s=world.studio;
  let group=world.cottage.room,target=defaults[group],size='normal',preview=true;
    const mix=[];
  function matchBottle(p) {
    if (!p) return;
    size=dyeSize(p);
    if (areaSize(target)===size) return;
    group=size==='site'?'pages':world.cottage.room;
    target=({site:'site',normal:defaults[group],large:'floor',detail:group==='office'?'vase2':'vase0'})[size];
  }
  matchBottle(s.paints[s.selected]);
  const root=document.querySelector('dialog section');
  const get=selector=>root.querySelector(selector);
  const cost=(kind=size)=>({detail:3,normal:s.cost,large:15,site:30})[kind];
  function commit(change,message,animated=false) {
    if (s!==world.studio) return;
    const previous=structuredClone(s),counts=world.petals?.map(p=>p.loose);
    change();
    if (!save()) {
      // A first grind can introduce selected, which a shallow merge would leave behind.
      world.studio=s=previous;
      world.petals?.forEach((p,i)=>p.loose=counts[i]);
      render('Could not save. Materials returned.');return;
    }
    tintSite(world);draw();render(message,animated);
  }
  function render(message='',animated=false) {
    dialog(`<div class="craft"><div class="craft-tabs">${[['maker',"Dye n' Stain"],['place','Decorate']].map(([id,label])=>`<button data-mode="${id}" aria-pressed="${mode===id}">${label}</button>`).join('')}</div>
      <div class="craft-body"></div><small role="status">${message}</small></div>`);
    for (const b of root.querySelectorAll('[data-mode]')) b.onclick=()=>{
      if (mode==='maker' && b.dataset.mode==='place') matchBottle(s.paints[s.selected]);
      mode=b.dataset.mode;size=areaSize(target);preview=true;render();
    };
    if (mode==='maker') maker(animated);else decorate();
    const selected=get('.swatches [aria-pressed=true][data-bottle]');
    if (selected) selected.scrollIntoView({block:'nearest'});
    root.closest('dialog').scrollTop=0;
  }
  function maker(animated) {
    const petals=(world.petals||[]).filter(p=>p.loose);
    const total=petals.reduce((sum,p)=>sum+p.loose,0),price=cost();
    if (animated) mix.length=0;
    mix.splice(price);
    const last=s.paints.at(-1);
    const groups=new Map();
    for (const p of petals) {
      const color=pigment(p);
      if (!groups.has(color)) groups.set(color,{p,amount:0});
      groups.get(color).amount+=p.loose;
    }
    get('.craft-body').innerHTML=`${mortar(animated?last.color:blend(mix),animated)}
          <div data-recipe role="status"></div>
      <div class="label">${total} dye petals · ${s.paints.length} bottles</div>
      <div class="swatches petal-row"></div>
      <div class="mix-tools"><button data-undo>Undo</button><button data-clear>Clear</button><button data-fill>Fill</button></div>
      <div class="craft-sizes">${Object.entries(sizes).map(([id,label])=>`<button data-size="${id}" aria-pressed="${size===id}">${label}<small>${cost(id)}</small></button>`).join('')}</div>
      <button class="primary" data-grind disabled>Grind &amp; bottle · ${price} petals</button>
      <div class="swatches">${s.paints.map((p,i)=>`<button data-use="${dyeSize(p)}" data-bottle="${i}" aria-pressed="${s.selected===i}" aria-label="Use ${sizes[dyeSize(p)]} dye ${p.color} · bottle ${i+1}">${bottle(p.color)}${sizes[dyeSize(p)]}</button>`).join('')}</div>
      <details><summary>How to mix</summary>Tap once per petal. Each count shows petals in the bowl / owned. Fill uses the last colour first, then older petals. A smaller bottle keeps only the first petals that fit. Only grinding spends them.</details>`;
    if (!total) get('.petal-row').textContent='Press a flower or harvest fibres to begin.';
    for (const [color,group] of groups) {
      const b=document.createElement('button');b.dataset.pigment=color;
      group.button=b;b.title=name(group.p);
      b.innerHTML=`<svg width="29" viewBox="0 0 34 36" aria-hidden="true"><path fill="${color}" stroke="currentColor" d="M7 32C-5 13 13 1 28 3Q35 26 7 32ZM7 32L21 14"/></svg><span></span>`;
      b.onclick=()=>{mix.push(color);update();};get('.petal-row').append(b);
    }
    const bowl=get('.mortar'),grind=get('[data-grind]');
    const count=color=>mix.filter(c=>c===color).length;
    function update(showResult=false) {
      const color=showResult?last.color:blend(mix);
      bowl.querySelectorAll('[data-wash]').forEach(el=>el.setAttribute('fill',color));
      if (!showResult) bowl.classList.remove('grinding');
      get('[data-recipe]').textContent=showResult?`Bottled · ${color}`:
        `${mix.length} / ${price} petals · ${mix.length?color:'Tap a petal to mix'}`;
      for (const [c,{p,amount,button}] of groups) {
        const n=count(c);
        button.querySelector('span').textContent=`${n}/${amount}`;
        button.setAttribute('aria-label',`Add ${name(p)} ${c} · ${n} of ${amount} in mortar`);
        button.setAttribute('aria-pressed',String(n>0));
        button.disabled=n>=amount || mix.length>=price;
      }
      get('[data-undo]').disabled=get('[data-clear]').disabled=!mix.length;
      get('[data-fill]').disabled=mix.length>=Math.min(total,price);
      grind.disabled=mix.length!==price;
    }
    get('[data-undo]').onclick=()=>{mix.pop();update();};
    get('[data-clear]').onclick=()=>{mix.length=0;update();};
    // Allocate the oldest prints of each requested colour, leaving the prints intact.
    function allocate(fill=false) {
      const remaining=new Map(Array.from(groups.keys(),c=>[c,count(c)]));
      const used=[];
      for (const p of petals) {
        const c=pigment(p),n=Math.min(p.loose,remaining.get(c));
        remaining.set(c,remaining.get(c)-n);
        if (n) used.push([p,n]);
        if (fill) for (let i=n;i<p.loose && mix.length<price;i++) mix.push(c);
      }
      return used;
    }
    get('[data-fill]').onclick=()=>{
      const c=mix.at(-1);
      if (c) while (mix.length<price && count(c)<groups.get(c).amount) mix.push(c);
      allocate(true);update();
    };
    update(animated);
    for (const b of root.querySelectorAll('[data-size]')) b.onclick=()=>{size=b.dataset.size;render();};
    for (const b of root.querySelectorAll('[data-use]')) b.onclick=()=>{
      const index=Number(b.dataset.bottle);
      matchBottle(s.paints[index]);mode='place';preview=true;
      commit(()=>{s.selected=index;},'Bottle selected');
    };
    grind.onclick=()=>{
      const used=allocate();
      if (mix.length!==price || used.reduce((sum,[,n])=>sum+n,0)!==price) return;
      commit(()=>{
        for (const [p,n] of used) p.loose-=n;
        s.selected=s.paints.length;
        s.paints.push({size,color:blend(mix)});if (size==='normal') s.cost=roll();
      },`${sizes[size]} dye bottled`,true);
    };
  }
  function decorate() {
    size=areaSize(target);
    const key=finishKey(group,target),paper=s.surfaces[key],need=sheets(size);
    const paints=s.paints.map((p,index)=>({p,index})).filter(({p})=>dyeSize(p)===size);
    const selected=s.paints[s.selected];
    const trying=preview && paper && selected && dyeSize(selected)===size;
    const surfaces=trying?{...s.surfaces,[key]:{...paper,color:selected.color}}:s.surfaces;
    get('.craft-body').innerHTML=`<div class="craft-groups">${Object.entries(sections).map(([k,label])=>`<button data-group="${k}" aria-pressed="${k===group}">${label}</button>`).join('')}</div>
      <div class="scene">${scene(group,world,surfaces)}</div>
      <select data-target aria-label="Choose a surface"></select>
      ${trying?`<div class="preview-actions"><small>Preview · ${selected.color}</small><button class="primary" data-confirm-dye>${paper.color?'Replace':'Confirm'} dye · 1 bottle</button><button data-cancel-dye>Cancel</button></div>`:''}
      <div class="label">${need} sheet${need===1?'':'s'} · ${sizes[size]} dye · ${paints.length?`${paints.length} ready`:`${cost()} petals`}</div>
      <h3>1 · Texture</h3><div class="swatches cloth">${fibres.map(f=>`<button data-place-cloth="${f.id}" ${paper||!(s.stock[f.id]>=need)?'disabled':''} ${paper?.id===f.id?'data-installed':''}>${swatch(f)}${f.cloth}<small>× ${s.stock[f.id]||0}</small></button>`).join('')}</div>
      ${paper?`<button data-strip>${paper.gift?'Lift free copy (no sheets)':target==='site'?'Reset background':'Lift texture'}</button>`:!fibres.some(f=>s.stock[f.id]>=need)?'<small>Grow Paperwhorl, Loomstar or Cloudboll for sheets.</small>':''}
      <h3>2 · Dye</h3><div class="swatches">${paints.map(({p,index},i)=>`<button data-paint="${i}" data-bottle="${index}" aria-pressed="${s.selected===index}" aria-label="Preview ${p.color} dye · bottle ${index+1}" ${paper?'':'disabled'}>${bottle(p.color)}</button>`).join('')}<button data-mix>+ Mix ${sizes[size].toLowerCase()} dye</button></div>`;
    const sceneRoot=get('.scene');tintRoom(sceneRoot,surfaces,group,'sample');
    if (trying && target==='site') {
      sceneRoot.dataset.previewSite='';
      document.documentElement.style.setProperty('--site-preview',`url(${tile(surfaces.site,true)})`);
    }
    if (trying && group==='icons') {
      const glyph=target==='bird'?'bird':target.slice(5);
      const image=get(`[data-pick="${target}"] :is(svg,img)`);
      image.style.background=`center / contain no-repeat url(${tile(surfaces[key],false,glyph)})`;
      image.style.filter='none';
    }
    const select=get('[data-target]');
    const keys=new Set();
    for (const el of sceneRoot.querySelectorAll('[data-surface],[data-pick]')) {
      const key=el.dataset.surface||el.dataset.pick;
      keys.add(key);el.classList.toggle('chosen',key===target);
      el.onclick=()=>{target=key;render();};
    }
    for (const key of keys) select.add(new Option(areas[key][0],key,false,key===target));
    select.onchange=()=>{target=select.value;render();};
    for (const b of root.querySelectorAll('[data-group]')) b.onclick=()=>{group=b.dataset.group;target=defaults[group];render();};
    get('[data-mix]').onclick=()=>{mode='maker';render();};
    for (const f of fibres) get(`[data-place-cloth="${f.id}"]`).onclick=()=>{
      if (s.surfaces[key] || !(s.stock[f.id]>=need)) return;
      commit(()=>{s.stock[f.id]-=need;s.surfaces[key]={id:f.id,sheets:need};},`${f.cloth} placed`);
    };
    if (paper) get('[data-strip]').onclick=()=>{
      if (paper.color && !confirm('Lift the texture and wash away its dye?')) return;
      commit(()=>{
        if (!paper.gift) s.stock[paper.id]=(s.stock[paper.id]||0)+(paper.sheets||1);
        delete s.surfaces[key];
      },paper.gift?'Free copy lifted':'Texture returned');
    };
    paints.forEach(({index},i)=>get(`[data-paint="${i}"]`).onclick=()=>{
      preview=true;
      commit(()=>{s.selected=index;},'Preview only · no dye used');
    });
    if (trying) {
      get('[data-cancel-dye]').onclick=()=>{preview=false;render('Preview cancelled');};
      get('[data-confirm-dye]').onclick=()=>{
        if (s.surfaces[key]!==paper || s.paints[s.selected]!==selected) return;
        commit(()=>{
          paper.color=selected.color;
          s.paints.splice(s.selected,1);s.selected=null;
        },`${areas[target][0]} dyed`);
      };
    }
  }
  render();
}
