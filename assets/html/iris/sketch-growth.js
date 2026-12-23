import {bloom,leaf} from './growth.js';
import {plants,plateTracer} from './plants.js';
import {isOriginal} from './moon.js';
import {sketchHue,washes} from './herbarium.js';
import {growthForm,regionalByKey,isWorld,isRegional,isHybrid,traditions,taxa} from './regional.js';
import {anatomyFor} from './anatomy.js';
import {folklorePattern} from './heritage.js';
import {architecture,formHue,leafy,paintBotanical} from './botanical.js';
import {blend,drawFibre,fibreFor,fibreStems} from './studio.js';
import {lowerStem,shootWarp,rasterWarp,pendantSwing} from './cutting-motion.js';

const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const tau=2*Math.PI;
const shapes=new WeakMap();

// Read the planted ink, not the editable draft or reference photo. This also
// works for old gardens and respects erasing, without storing a second image.
function measure(image,variant,matchPetals) {
  const ctx=document.createElement('canvas').getContext('2d');
  const w=196,h=140;
  ctx.drawImage(image,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const rows=[];
  for (let y=0;y<h;y++) {
    const xs=[];
    for (let x=0;x<w;x++) if (pixels[(y*w+x)*4+3]>12) xs.push(x);
    if (xs.length) rows.push({y,xs,left:xs[0],right:xs.at(-1)});
  }
  if (rows.length<5) return null;
  const top=rows[0].y, height=rows.at(-1).y-top;
  const left=Math.min(...rows.map(r=>r.left)), right=Math.max(...rows.map(r=>r.right));
  const width=Math.max(1,right-left);
  // A narrow waist below a broad crown usually marks the start of the stem.
  // If there is no waist, treat the whole sketch as a flower head.
  const neck=rows.find((r,i)=>r.y>top+height*.28 && r.y<top+height*.78 && i+2<rows.length &&
    rows.slice(i,i+3).every(line=>line.right-line.left<Math.max(4,width*.1)));
  const crown=neck ? rows.filter(r=>r.y<neck.y) : rows;
  const x0=Math.min(...crown.map(r=>r.left)), x1=Math.max(...crown.map(r=>r.right));
  const cx=(x0+x1)/2, cy=(top+crown.at(-1).y)/2;
  const root=rows.at(-1), foot=(root.left+root.right)/2;
  const base=neck ? rows.filter(r=>r.y>=neck.y) : [];
  const reach=side=>Math.max(0,...base.map(r=>side*((side<0?r.left:r.right)-foot)))/height;

  const ink={
    lean:clamp((cx-foot)/height*70,-26,26),
    bend:neck ? clamp(((neck.left+neck.right)/2-(cx+foot)/2)/height*80,-17,17) : 0,
    leaves:neck ? [reach(-1),reach(1)] : [.28,.36],
    petals:[]
  };
  if (!matchPetals) return ink;

  // Sample the outline around the crown. Count distinct lobes, suppressing
  // tiny undulations from pencil jitter and filling gaps in open contours.
  const radii=Array(48).fill(0);
  for (const {y,xs} of crown) for (const x of xs) {
    const angle=Math.atan2(x-cx,cy-y);
    const bin=Math.round(angle*48/tau+48)%48;
    radii[bin]=Math.max(radii[bin],Math.hypot(x-cx,y-cy));
  }
  const at=i=>radii[(i+48)%48];
  const smooth=radii.map((r,i)=>(at(i-1)+2*r+at(i+1))/4);
  const max=Math.max(...smooth,1);
  const peaks=[];
  smooth.forEach((r,i)=>{
    if (r>max*.45 && r>smooth[(i+47)%48] && r>=smooth[(i+1)%48] &&
        r-Math.min(smooth[(i+45)%48],smooth[(i+3)%48])>max*.09 &&
        peaks.every(p=>Math.min(Math.abs(p-i),48-Math.abs(p-i))>=4)) peaks.push(i);
  });
  ink.petals=matchFlower(crown,cx,cy,max,peaks,smooth,variant);
  return ink;
}

// Use the same curves in the small matching canvas and the final illustration.
function petalPath({length,width,roundness,skew,notched},radius) {
  const tip=radius*length, side=width*tip;
  const p=new Path2D();
  p.moveTo(0,0);
  if (notched) {
    p.quadraticCurveTo(-side,-tip*.7,-side*.66,-tip);
    p.lineTo(0,-tip*.84);
    p.lineTo(side*.66,-tip);
    p.quadraticCurveTo(side,-tip*.7,0,0);
    return p;
  }
  p.bezierCurveTo(-side*(1-skew),-tip*.38,-side*roundness,-tip,0,-tip);
  p.bezierCurveTo(side*roundness,-tip,side*(1+skew),-tip*.38,0,0);
  return p;
}

function matchFlower(crown,cx,cy,max,peaks,outline,variant) {
  // Compare soft ink masks, not exact pixels: a shaky line a couple of pixels
  // away should score better than an unrelated curve. Mix in this planting's seed.
  const size=56, radius=25, ink=new Float32Array(size*size);
  let seed=2166136261^variant;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for (const {y,xs} of crown) for (const x of xs) {
    const u=Math.round(28+(x-cx)*radius/max), v=Math.round(28+(y-cy)*radius/max);
    seed=Math.imul(seed^(u+v*size),16777619);
    for (let j=-2;j<=2;j++) for (let i=-2;i<=2;i++) {
      if (u+i<0 || u+i>=size || v+j<0 || v+j>=size) continue;
      const k=(v+j)*size+u+i;
      ink[k]=Math.max(ink[k],1-(i*i+j*j)/6);
    }
  }
  const total=ink.reduce((s,n)=>s+n,0);
  const buffer=document.createElement('canvas');
  buffer.width=buffer.height=size;
  const ctx=buffer.getContext('2d',{willReadFrequently:true});
  ctx.translate(28,28);
  ctx.lineWidth=2.2;
  const count=peaks.length>=3 ? Math.min(peaks.length,9) : 5;
  let best,high=-Infinity;
  for (let trial=0;trial<36;trial++) {
    const n=trial<20 ? count : clamp(count+(trial%2?1:-1),3,9);
    const phase=(peaks[0]||0)*tau/48+(random()-.5)*tau/n*(trial<20 ? .28 : 1);
    const width=(.43+random()*.44)*Math.tan(Math.PI/n);
    const roundness=.36+random()*.95;
    const petals=[];
    ctx.clearRect(-28,-28,size,size);
    for (let i=0;i<n;i++) {
      const angle=phase+tau*(i+.16*(random()-.5))/n;
      const bin=Math.round(angle*48/tau+48)%48;
      const length=clamp(.22+.78*outline[bin]/max+(random()-.5)*.12,.48,1);
      const petal={angle,length,width:width*(.87+.26*random()),roundness,skew:(random()-.5)*.45};
      petals.push(petal);
      ctx.save();ctx.rotate(angle);ctx.stroke(petalPath(petal,radius));ctx.restore();
    }
    const mask=ctx.getImageData(0,0,size,size).data;
    let overlap=0, area=0;
    for (let k=0;k<ink.length;k++) {
      const a=mask[k*4+3]/255;
      overlap+=a*ink[k];
      area+=a;
    }
    const score=2*overlap/(total+area)-(n===count ? 0 : .035);
    if (score>high) {best=petals;high=score;}
  }
  return best;
}

const fallback={lean:0,bend:4,leaves:[.28,.36],petals:Array.from({length:5},(_,i)=>({
  angle:i*tau/5,length:1,width:.48,roundness:1,skew:0
}))};


function shootLeaves({foliage,narrow,lobed},first,random) {
  const blades=[];
  function blade(side,u,rise,length=1) {
    blades.push({side,u,rise,length:length*(.88+random()*.24),
      width:narrow?.09:.23+random()*.08,lobed});
  }
  function pair(u,rise,length) {
    blade(first,u,rise,length);
    blade(-first,u,rise,length);
  }
  switch (foliage) {
    case 'whorl':
      pair(.56,.2);
      blade(first,.56,-1.2,.72);
      break;
    case 'single': blade(first,0,1.1); break;
    case 'rosette':
      pair(0,.12);
      pair(0,.65,.83);
      pair(0,1.5,.65);
      break;
    case 'pair': pair(.33,.56); break;
    case 'opposite': pair(.16,.35); pair(.46,.32); break;
    case 'alternate':
      for (let i=0;i<4;i++) blade(i%2?-first:first,.12+i*.14,.42,1.2-i*.12);
      break;
  }
  return blades;
}

// A cluster belongs to one shoot, including when cut for a vase.
function shootHeads({parts,maxParts=parts,width,cluster=1,notched},angle,random) {
  return Array.from({length:cluster},(_,i)=>{
    const count=parts+Math.floor(random()*(maxParts-parts+1));
    // Reserve the last flower for the centre; pack dense umbels in two rings.
    const outer=Math.min(9,cluster-1), inner=i>=outer;
    const ring=inner?cluster-1-outer:outer;
    const a=tau*(inner?i-outer:i)/Math.max(1,ring)+angle+(cluster===3?Math.PI/2:0);
    const reach=i===cluster-1?0:inner?13:29;
    const size=cluster===1?.94:cluster===3?.56:cluster===5?.42:.23;
    return {side:0,dx:Math.sin(a)*reach,dy:Math.cos(a)*reach*.7,
      size:size*(.9+random()*.1),tilt:angle+random()*.25,facing:.82+random()*.18,
      start:.36+random()*.1,opening:.66+random()*.13,budWidth:.8,budHeight:1.4,tip:angle,
      petals:Array.from({length:count},(_,j)=>({angle:tau*(j+random()*.06)/count,
        width:width*(.9+random()*.2),length:.9+random()*.1,roundness:.85+random()*.25,
        skew:random()*.2-.1,notched}))};
  });
}

// An invented name is a label, not a species identification.
function studyStyle(bed,name='') {
  if (isHybrid(bed.study)) return {kind:bed.traits.kind,model:bed.traits};
  const key=isOriginal(bed.study)?'':name.trim().replace(/\s+/g,' ').toLowerCase();
  const model=regionalByKey.get(bed.study) || traditions.get(key);
  const drawing=anatomyFor(taxa[model?.key] ?? key)?.drawing;
  return {kind:growthForm(key),model,drawing};
}

// Each planting gets its own proportions. Never roll new traits during painting.
function generate(image,bed,name) {
  const variant=bed.variant ?? bed.at ?? 0;
  let seed=Math.imul(variant,2654435761)>>>0;
  // Separate studies that share a drawing family without rerolling legacy plants.
  if (isWorld(bed.study) || regionalByKey.get(bed.study)?.form) {
    for (const ch of bed.study) seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
  }
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {kind,model,drawing}=studyStyle(bed,name);
  const ink=(image && measure(image,variant,kind==='flower' && !drawing)) || fallback;
  const lean=clamp(ink.lean+(random()-.5)*24,-29,29), bend=ink.bend+(random()-.5)*26;
  const leaves=ink.leaves.map(width=>clamp(width*(.65+random()*.7),.08,.58));
  const angle=(random()-.5)*.95, spread=.73+random()*.44;

  if (drawing) {
    const height=62+random()*17, first=random()<.5?-1:1;
    const blades=shootLeaves(drawing,first,random);
    const heads=shootHeads(drawing,angle,random);
    return {kind,lean,bend:bend*.45,leaves,angle,spread,height,blades,heads,model,drawing,
      markings:drawing.disc?0:.7};
  }
  let petals=ink.petals;
  if (kind==='sunflower' || kind==='iris') {
    const iris=kind==='iris', count=iris?6:13+Math.floor(random()*8);
    petals=Array.from({length:count},(_,i)=>({
      angle:iris ? [-.7,.7,0,-2.19,2.19,Math.PI][i] : tau*i/count,
      length:(iris && i<2 ? .67 : .81)+random()*.18,
      width:(iris ? (i<3 ? .38 : .56) : .21)*(.8+random()*.4),
      roundness:.65+random()*.65, skew:random()*.4-.2
    }));
  }
  const tiers=Array.from({length:4+Math.floor(random()*6)},()=>.68+random()*.55);
  const height=kind==='fern'||kind==='vine'?65+random()*23:56+random()*25;
  const plan=architecture(kind,random,{height,lean,bend});
  if (plan) {
    if (kind==='willow' && model?.hue!==undefined) plan.racemes=true;
    return {kind,height,lean,bend,leaves,plan,model};
  }
  const count=1+Math.floor(random()*6), first=random()<.5?1:-1;
  const blades=Array.from({length:count},(_,i)=>({
    side:first*(i%2?-1:1), u:.12+.4*(i+random()*.45)/count,
    length:.62+random()*.54, rise:.21+random()*.69, curl:random()*.5-.16, width:.18+random()*.29
  }));
  const roll=random();
  const branches=bed.variant===undefined || roll<.33 ? [] : roll<.57 ? [first] : roll<.8 ? [-1,1] :
    roll<.92 ? [-1,1,first*2] : [-2,-1,1,2];
  const heads=[...branches,0].map(side=>({
    side, reach:(branches.length>2?28:39)+random()*9, drop:(Math.abs(side)>1?25:8)+random()*12,
    size:side ? .46+random()*.18 : .79+random()*.21,
    tilt:side?side*(.16+random()*.65):angle, facing:.56+random()*.44,
    budWidth:.43+random()*.69, budHeight:1.05+random()*.95, tip:random()*.8-.4,
    start:.35+random()*.12+(side ? .12 : 0), opening:.65+random()*.11+(side ? .13 : 0),
    petals:petals.map(p=>({...p,angle:p.angle+(random()-.5)*.16,
      width:p.width*(.76+random()*.48),length:clamp(p.length*(.82+random()*.36),.4,1),
      skew:p.skew+(random()-.5)*.34}))
  }));
  const markings=random(), waves=1.7+random()*2.4, curl=first*(.5+random()*.6);
  return {kind,lean,bend,leaves,angle,spread,tiers,height,blades,heads,markings,waves,curl,model};
}

function bloomPaint(bed,{kind,model:study,drawing},color) {
  const seed=Math.imul(bed.variant ?? bed.at ?? 0,2246822519)>>>0;
  const wash=(h,s,l)=>`hsl(${h} ${s*color}% ${100-(100-l)*color}%)`;
  if (bed.traits?.petals) {
    const ink=`hsl(${bed.traits.hue} ${50*color}% ${9+26*color}%)`;
    const pigment=blend(bed.traits.petals);
    const base='#'+pigment.slice(1).match(/../g).map(c=>
      Math.round(255-(255-parseInt(c,16))*color).toString(16).padStart(2,'0')).join('');
    return {ink,base,tip:base,wash};
  }
  if (drawing?.pigment) {
    const {h,s,l}=drawing.pigment;
    const sample=([min,max],bits)=>min+bits%(max-min+1);
    const hue=sample(h,seed), saturation=sample(s,seed>>>8), light=sample(l,seed>>>16);
    const ink=`hsl(${hue} ${Math.min(saturation,50)*color}% ${9+26*color}%)`;
    const base=wash(hue,saturation,light);
    const tip=wash(hue,saturation,Math.round((light+l[1])/2));
    return {ink,base,tip,wash};
  }
  if (kind==='lily' && !isHybrid(bed.study)) {
    const base=wash(70,35,96);
    return {ink:`hsl(90 ${50*color}% ${9+26*color}%)`,base,tip:base,wash};
  }
  const hue=isOriginal(bed.study) ? seed%360 : study?.hue!==undefined ? study.hue+(seed%19-9) :
    (formHue(kind) ?? {sunflower:43,lavender:267,iris:257}[kind] ?? sketchHue(bed.study))+(seed%49-24);
  const foliage=leafy(kind) && study?.hue===undefined;
  const ink=foliage?`hsl(138 ${34*color}% ${9+19*color}%)`:`hsl(${hue} ${50*color}% ${9+26*color}%)`;
  const base=study?.pale?wash(hue,39,94):foliage?wash(122,32,78):wash(hue,55+(seed>>>8)%35,53+(seed>>>16)%22);
  const tip=study?.pale?wash(hue,30,99):foliage || kind==='lavender'?base:wash(hue+(seed>>>24)%39-19,72,78+(seed>>>12)%16);
  return {ink,base,tip,wash,bark:color?'#76553b':'#171717'};
}

// Freeze pigments, not a reference to a plant that may later recover or disappear.
export function pressedPalette(bed,name,color) {
  const ctx=document.createElement('canvas').getContext('2d');
  const {ink,base,tip}=bloomPaint(bed,studyStyle(bed,name),color);
  // Study washes already include fading. Only SVG washes need alpha compositing.
  if (bed.study) return [ink,base,tip].map(paint=>{
    ctx.fillStyle=paint;
    return ctx.fillStyle;
  });
  const [top,mid]=folklorePattern(bed.region) || washes[bed.i];
  return [top,mid,top].map((paint,i)=>{
    ctx.fillStyle=i?'white':'#171717';
    ctx.fillRect(0,0,1,1);
    ctx.globalAlpha=color;
    ctx.fillStyle=paint;
    ctx.fillRect(0,0,1,1);
    ctx.globalAlpha=1;
    return '#'+Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('');
  });
}

function paint(canvas,shape,growth,bed,color,padding=0,pendants) {
  const {kind,lean,bend,leaves,tiers,spread,angle,blades,heads,markings}=shape;
  // A cross supplies petal fills only. Keep the original ink, centre, bark and foliage.
  const colors=bloomPaint(recipe(bed),shape,color);
  const {ink,base,wash}=colors;
  const petals=bed.traits?.petals?bloomPaint(bed,shape,color):colors;
  const ctx=canvas.getContext('2d');
  const zoom=canvas.width/(196+2*padding);
  ctx.setTransform(zoom,0,0,canvas.height/(140+2*padding),zoom*padding,zoom*padding);
  ctx.clearRect(-padding,-padding,196+2*padding,140+2*padding);
  ctx.lineWidth=padding?2.6:3.5;
  ctx.lineCap=ctx.lineJoin='round';
  // Mix back to paper and ink, not gray-filled petals, as the bloom wilts.
  ctx.strokeStyle=`hsl(138 ${34*color}% ${9+19*color}%)`;
  ctx.fillStyle=wash(122,32,78);
  const draw=(path,fill=false)=>{
    const line=new Path2D(path);
    if (fill) ctx.fill(line);
    ctx.stroke(line);
  };
  const t=clamp(growth/bloom), unfurl=clamp(growth/leaf);
  if (shape.plan) {
    paintBotanical(ctx,shape,t,colors,bed.growth===bloom && bed.age>=6*24*3600000,pendants,petals);
    return;
  }
  const height=20+(shape.height-20)*Math.sqrt(t), x=98+lean*t, y=122-height;
  const mid=(98+x)/2+bend*t;
  if (kind==='fern' || kind==='vine') {
    ctx.strokeStyle=ink;
    ctx.fillStyle=base;
    const vine=kind==='vine';
    const spine=u=>98*(1-u)**2+2*mid*u*(1-u)+x*u*u+
      (vine?14*shape.curl*Math.sin(u*Math.PI*shape.waves)*unfurl:0);
    const stem=new Path2D();
    for (let i=0;i<=48;i++) stem.lineTo(spine(i/48),122-height*i/48);
    ctx.stroke(stem);
    ctx.lineWidth=2.6;
    tiers.forEach((size,i)=>{
      const u=(i+1)/(tiers.length+1);
      const reach=clamp((t-u*.78)*5)*size*(1-u*.52);
      if (!reach) return;
      for (const side of vine?[i%2?1:-1]:[-1,1]) {
        ctx.save();ctx.translate(spine(u),122-height*u);
        ctx.rotate(side*(size-.94)*.82);
        ctx.scale(side*reach*(.7+leaves[side<0?0:1]),reach);
        if (vine) {
          draw('M0 0Q16 -2 22 -14C31 -30 44 -12 32 -11Q27 -11 30 -16');
          draw('M3 -2Q9 -30 26 -26Q25 -5 3 -2Z',true);
        } else draw('M0 0Q14 -15 35 -15Q20 1 0 0Z',true);
        ctx.restore();
      }
    });
    ctx.save();ctx.translate(spine(1),y);ctx.rotate(angle);
    ctx.scale(Math.sign(shape.curl)*spread,.6+.4*t);
    if (vine) draw('M0 0C-2 -28 25 -24 19 -10C15 -2 6 -8 12 -13');
    else {
      const curl=1-t;
      draw(`M0 0C0 -28 ${8+17*curl} -24 ${16-4*curl} ${-23+13*curl}Q${9-5*curl} ${-9+7*curl} 0 0Z`,true);
    }
    ctx.restore();
    return;
  }
  draw(`M98 122Q${mid} ${122-height/2} ${x} ${y}`);
  const stemX=u=>98*(1-u)**2+2*mid*u*(1-u)+x*u*u;
  for (const [i,blade] of blades.entries()) {
    const {side,u,length,rise,curl,width}=blade;
    const size=clamp((t-i*.065)*4+(i===0 ? .38 : 0));
    if (!size) continue;
    if (shape.drawing) {
      const reach=length*size*(34+leaves[side<0?0:1]*22);
      ctx.save();
      ctx.translate(stemX(u),122-height*u);
      ctx.rotate(Math.atan2(-rise,side));
      ctx.scale(reach/40,reach/40);
      ctx.lineWidth=2.4;
      if (blade.lobed) {
        draw('M0 0L11 0');
        draw('M11 0Q5 -22 17 -12Q23 -28 28 -10Q52 0 28 10Q23 28 17 12Q5 22 11 0Z',true);
      } else {
        const w=width*40;
        draw(`M0 0C10 ${-w} 27 ${-w} 40 0C27 ${w} 10 ${w} 0 0Z`,true);
      }
      ctx.lineWidth=1.2;
      draw('M0 0H32');
      ctx.restore();
      continue;
    }
    const dx=side*length*size*(20+leaves[side<0?0:1]*39);
    const dy=Math.min(height*(1-u)*.65,Math.abs(dx)*rise);
    ctx.save();
    ctx.translate(stemX(u),122-height*u);
    ctx.lineWidth=2+size;
    draw(`M0 0Q${dx*(.5-width)} ${-dy*(1+curl)} ${dx} ${-dy}Q${dx*(.5+width)} ${dy*(.24-curl)} 0 0Z`,true);
    ctx.restore();
  }
  if (t<.35) return;
  if (kind!=='lavender') {
    const cluster=shape.drawing?.cluster;
    if (cluster) {
      ctx.save();ctx.lineWidth=1.8;
      for (const head of heads) {
        const progress=clamp((t-head.start)/(head.opening-head.start));
        if (progress) draw(`M${stemX(.64)} ${122-height*.64}L${x+head.dx*progress} ${y+head.dy*progress}`);
      }
      ctx.restore();
    }
    for (const head of heads) {
      if (t<head.start) continue;
      const progress=clamp((t-head.start)/(head.opening-head.start));
      const open=clamp((t-head.opening)/(1-head.opening));
      const origin=heads.length>3?0:.58, reach=head.side*head.reach*progress;
      const hx=head.side?clamp(stemX(origin)+(x-stemX(origin))*progress+reach,24,172):x;
      const hy=head.side?122-height*origin-progress*(height*(1-origin)-head.drop):y;
      if (head.side) {
        const root=stemX(origin)+(origin?0:reach*.23);
        const control=origin?hx:(root+hx)/2+bend*.4;
        draw(`M${root} ${122-height*origin}Q${control} ${origin?122-height*origin:(122+hy)/2} ${hx} ${hy}`);
      }
      ctx.save();
      ctx.translate(hx+(head.dx??0)*progress,hy+(head.dy??0)*progress);
      ctx.rotate(head.tilt);
      ctx.scale(head.size,head.size);
      paintHead(head,progress,open);
      ctx.restore();
    }
    return;
  }
  if (t<.48) return;
  ctx.save();
  ctx.translate(x,y);
  ctx.lineWidth=2.2;
  const rise=clamp((t-.48)/.52);
  const spikes=shape.spikes??lavenderSpikes(shape);
  for (const branch of spikes) {
    const length=branch ? 15*tiers[branch+1] : 28;
    const dx=branch*spread*25*rise;
    ctx.save();
    if (branch) {
      const u=1-20/height;
      draw(`M${stemX(u)-x} 20Q${dx*.85} 22 ${dx} 0`);
    }
    ctx.translate(dx,0);
    ctx.rotate(branch ? branch*.32 : angle);
    draw(`M0 0V${-length*rise}`);
    ctx.strokeStyle=ink;
    ctx.fillStyle=petals.base;
    const count=branch ? 3 : tiers.length;
    for (let i=0;i<count;i++) {
      const u=i/count, scale=clamp((rise-u)*count)*tiers[i]*(1-.42*u);
      if (!scale) continue;
      for (const side of [-1,1]) {

        ctx.save();ctx.translate(0,-length*u);ctx.scale(side*scale,scale);
        draw('M0 0C-1 -10 12 -10 8 -4Q6 0 0 0Z',true);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();

  function paintHead(head,progress,open) {
    if (!open) {
      const w=(3+10*progress)*head.budWidth, h=(3+10*progress)*head.budHeight;
      const end=w*head.tip;
      draw(`M0 0C${-w} -2 ${-w} ${-h*.8} ${end} ${-h}Q${w*1.5} ${-h*.42} 0 0Z`,true);
      ctx.lineWidth=1.7;
      draw(`M0 0Q${w*.4} ${-h*.42} ${end} ${-h}`);
      return;
    }
    ctx.strokeStyle=ink;
    const radius=10+22*open;
    ctx.scale(spread,head.facing);
    const disc=shape.drawing?.disc;
    if (kind==='sunflower' || disc) ctx.lineWidth=2.2;
    const tint=ctx.createRadialGradient(0,0,4,0,0,radius);
    tint.addColorStop(0,petals.base);
    tint.addColorStop(1,petals.tip);
    ctx.fillStyle=tint;
    for (const petal of head.petals) {
      ctx.save();ctx.rotate(petal.angle);
      const path=petalPath(petal,radius);
      ctx.fill(path);ctx.stroke(path);
      if (markings>.55 && kind!=='sunflower') {
        const reach=radius*petal.length;
        ctx.clip(path);ctx.lineWidth=1.3;ctx.globalAlpha=.55;
        if (markings>.8) {
          ctx.fillStyle=ink;
          for (const [a,b] of [[0,.55],[-.1,.44],[.12,.39]]) {
            ctx.beginPath();ctx.arc(a*reach,-b*reach,1,0,tau);ctx.fill();
          }
        } else draw(`M0 0Q${reach*petal.skew} ${-reach*.38} 0 ${-reach*.7}`);
      }
      ctx.restore();
    }
    if (disc) {
      ctx.fillStyle=disc==='yellow'?wash(44,90,57):wash(24,53,30);
      const cone=disc==='cone';
      ctx.beginPath();
      ctx.ellipse(0,cone?-radius*.15:0,radius*.35,radius*(cone?.5:.35),0,0,tau);
      ctx.fill();ctx.stroke();
      return;
    }
    const sunflower=kind==='sunflower';
    ctx.fillStyle=sunflower?wash(27,52,38):wash(42,88,66);
    ctx.beginPath();ctx.arc(0,0,sunflower?radius*.45:3+open*3,0,tau);ctx.fill();ctx.stroke();
  }
}

export function regionalThumbnail(item,variant) {
  const canvas=document.createElement('canvas');
  canvas.width=196;canvas.height=140;
  const bed={study:item.id,variant,growth:bloom,traits:item.traits};
  const host=bed.traits?.host;
  if (host?.i!==undefined) {
    const ctx=canvas.getContext('2d');ctx.scale(.2,.2);ctx.lineWidth=4;
    plateTracer(plants[host.i])(ctx);
  } else if (fibreFor(host?.study)) drawFibre(canvas,{...host,growth:bloom,trimmed:item.traits.trimmed},0);
  else {
    const shape=generate(null,recipe(bed),host?.name??item.name);
    paint(canvas,remainingShape(shape,item.traits?.trimmed),bloom,bed,0);
  }
  return canvas.toDataURL();
}

// The pollen donor must not change the seed stream used for branches and leaves.
function recipe(bed) {
  const host=bed.traits?.host;
  if (!host) return bed;
  return isHybrid(host.study)?{...host,traits:{kind:bed.traits.kind,hue:host.hue??bed.traits.hue}}:host;
}
function studyShape(bed,name) {
  const cached=shapes.get(bed);
  if (cached && (!name || cached.name===name)) return cached.shape;
  let shape;
  const source=recipe(bed), label=source.name??name;
  if (isRegional(source.study) || isHybrid(source.study)) shape=generate(null,source,label);
  else {
    const image=new Image();
    image.src=bed.thumbnail;
    shape=image.decode().then(()=>generate(image,source,label),()=>generate(null,source,label));
  }
  shapes.set(bed,{name,shape});
  return shape;
}

const lavenderSpikes=shape=>shape.tiers.length<6?[Math.sign(shape.curl),0]:[-1,1,0];

// A spray is one cutting, not a separate cutting for each floret. Keep the
// original genes intact and take side shoots before the central flower.
function shoots(shape) {
  if (shape.plan) return shape.plan.stems;
  if (shape.drawing || ['fern','vine'].includes(shape.kind)) return null;
  return shape.kind==='lavender'?lavenderSpikes(shape):shape.heads;
}
export async function availableStems(bed,name) {
  if (!bed.study || bed.traits?.host?.i!==undefined) return 1;
  if (fibreFor(recipe(bed).study)) return fibreStems({...bed,...recipe(bed)});
  const parts=shoots(await studyShape(bed,name));
  return Math.max(0,(parts?.length??1)-(bed.trimmed||0));
}
function remainingShape(shape,trimmed) {
  if (!trimmed) return shape;
  const parts=shoots(shape)?.slice(trimmed);
  if (!parts?.length) return shape;
  if (shape.plan) return {...shape,plan:{...shape.plan,stems:parts}};
  return shape.kind==='lavender'?{...shape,spikes:parts}:{...shape,heads:parts};
}

function cuttingShape(shape,shoot) {
  const {plan,heads}=shape;
  if (shape.drawing) return shape;
  if (shoot!==undefined && shape.kind==='lavender') return {...shape,spikes:[0]};
  if (!plan) {
    if (!heads || heads.length<2) return shape;
    const head=heads[shoot]??heads.find(h=>!h.side)??heads[0];
    return {...shape,heads:[{...head,side:0}]};
  }
  if (plan.tree) {
    const twig=plan.stems[shoot]?[plan.stems[shoot]]:plan.stems.slice(0,3);
    const stems=twig.map((s,i)=>({...s,
      x:shape.lean*.5+[0,-18,18][i],height:[86,67,56][i]+s.tilt*9,size:s.size*.83}));
    return {...shape,lean:shape.lean*.5,height:86,plan:{...plan,twig:true,stems}};
  }
  const stem=plan.stems[shoot]??plan.stems.reduce((a,b)=>a.size>=b.size?a:b);
  return {...shape,plan:{...plan,cutting:true,stems:[{...stem,x:0,height:plan.rosette?31:stem.height}]}};
}
export async function drawCutting(canvas,bed,name,dx,dy,scale,color,bend=0) {
  const fibre=fibreFor(recipe(bed).study);
  const shape=fibre?{lean:0,height:95}:cuttingShape(await studyShape(bed,name),bed.shoot);
  // Turn the spray toward the open side of the vase, with the bells in
  // front of the stalk. cuttingShape owns this stem, not the garden plant.
  if (shape.kind==='lily' && shape.plan?.cutting) {
    const spray=shape.plan.stems[0];
    spray.direction=Math.sign(dx)||spray.direction;
    spray.tilt=spray.tilt*.2-Math.atan2(dx,dy)-bend;
  }
  const flower=document.createElement('canvas');
  // Tall blooms can extend beyond the journal's 196 × 140 illustration.
  // Keep their root fixed while reserving room above and beside the shoot.
  const padding=fibre?0:32, rootX=98+padding, rootY=122+padding;
  flower.width=392+4*padding;flower.height=280+4*padding;
  const pendants=[];
  if (fibre) drawFibre(flower,{...bed,...recipe(bed)},color,false,true);
  else paint(flower,shape,bloom,bed,color,padding,pendants);
  const stems=shape.plan?.stems;
  const single=stems?.length===1?stems[0]:null;
  const x=single?.x ?? shape.lean, y=single?.height ?? shape.height;
  const tall=['lily','foxglove','lavender','tulip'].includes(shape.kind);
  const reach=Math.hypot(dx,dy);
  const size=Math.min(scale*(tall ? .78 : .9),reach*(bend ? .7 : 1)/Math.hypot(x,y));
  const extra=Math.max(0,reach-size*Math.hypot(x,y));
  const ctx=canvas.getContext('2d');
  const lean=-Math.atan2(x,y), direction=Math.atan2(dx,dy);
  let warpInk;
  const warpFor=m=>shootWarp(m,rootX,rootY,Math.max(48,Math.hypot(x,y)),lean,direction+bend+(m.rotation??0));
  function pose(motion) {
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(2,0,0,2,300,404);
    ctx.rotate(direction);
    const links=motion && lowerStem(extra,bend,motion);
    const [tipX,tipY]=links?links.at(-1):[extra*Math.sin(bend)/2,-extra*(1+Math.cos(bend))/2];
    ctx.lineWidth=2.6*size;ctx.lineCap='round';ctx.strokeStyle=color?'#326342':'#171717';
    if (color && shape.plan?.twig) ctx.strokeStyle='#76553b';
    ctx.beginPath();ctx.moveTo(0,3);
    if (links) for (const point of links) ctx.lineTo(...point);
    else ctx.quadraticCurveTo(0,-extra/2,tipX,tipY);
    ctx.stroke();
    ctx.translate(tipX,tipY);ctx.rotate(bend+lean);ctx.scale(size,size);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-2);ctx.lineWidth=2.6;ctx.stroke();
    const warp=motion && warpFor(motion);
    if (motion) {
      warpInk??=rasterWarp(flower);
      ctx.drawImage(warpInk(warp),-rootX-24,-rootY-24);
    } else ctx.drawImage(flower,-rootX,-rootY,flower.width/2,flower.height/2);
    if (!pendants.length) return;
    const rotation=motion?.rotation??(parseFloat(canvas.parentElement?.style.rotate)||0);
    pendants.forEach((part,i)=>{
      const [u,v]=warp ? warp(part.x,part.y) : [part.x,part.y];
      ctx.save();ctx.translate(u-rootX,v-rootY);
      part.draw(ctx,(motion?.swings?.[i]??0)-direction-bend-lean-rotation);
      ctx.restore();
    });
  }
  if (pendants.length) pose.prepare=poses=>{
    // Simulate at the same fixed rate as the branch, even on slow devices.
    const swing=pendants.map(p=>pendantSwing(p.length));
    for (const m of poses) if (m) {
      const warp=warpFor(m), outer=direction+m.rotation, a=outer+bend+lean;
      const [tx,ty]=lowerStem(extra,bend,m).at(-1);
      const base=(tx*Math.cos(outer)-ty*Math.sin(outer))/size;
      m.swings=pendants.map((p,i)=>{
        const [u,v]=warp(p.x,p.y);
        return swing[i](base+(u-rootX)*Math.cos(a)-(v-rootY)*Math.sin(a));
      });
    }
  };
  pose(null);
  canvas.dataset.ready='true';
  return pose;
}

export async function studyGenes(bed,name) {
  const host=bed.traits?.host;
  if (host?.i!==undefined || fibreFor(host?.study)) return {kind:host.name??plants[host.i].name,
    seed:host.variant??bed.variant,petals:bed.traits.petals};
  const shape=await studyShape(bed,name);
  const {kind,lean,bend,height,blades,heads,tiers,markings,spread,angle,waves,curl,leaves}=shape;
  const {ink,base,tip}=bloomPaint(bed,shape,1);
  const seed=(recipe(bed).variant ?? recipe(bed).at ?? 0)>>>0;
  const traits={seed,kind,height,lean,bend,spread,pigment:{ink,base,tip}};
  if (shape.plan) return {...traits,leaves,plan:shape.plan};
  if (kind==='fern' || kind==='vine') {
    return {...traits,tiers,leaves,angle,curl,...(kind==='vine'?{waves}:{})};
  }
  if (kind==='lavender') return {...traits,blades,tiers,angle,spikes:tiers.length<6?2:3};
  return {...traits,blades,heads,markings:kind==='sunflower'||markings<=.55?'Plain':markings>.8?'Freckles':'Veins'};
}

export async function drawStudy(canvas,bed,color,preview=false,name='') {
  if (!canvas) return;
  if (fibreFor(recipe(bed).study)) return drawFibre(canvas,{...bed,...recipe(bed)},color,preview);
  const shape=await studyShape(bed,name);
  paint(canvas,remainingShape(shape,bed.trimmed),preview?bloom:bed.growth,bed,preview?1:color);
}
