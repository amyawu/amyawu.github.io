import {bloom,leaf} from './growth.js';
import {sketchHue} from './herbarium.js';

const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const tau=2*Math.PI;
const shapes=new WeakMap();

// Read the planted ink, not the editable draft or reference photo. This also
// works for old gardens and respects erasing, without storing a second image.
function measure(image,variant,kind) {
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
  const petals=kind==='flower' ? matchFlower(crown,cx,cy,max,peaks,smooth,variant) : [];
  return {
    lean:clamp((cx-foot)/height*70,-26,26),
    bend:neck ? clamp(((neck.left+neck.right)/2-(cx+foot)/2)/height*80,-17,17) : 0,
    leaves:neck ? [reach(-1),reach(1)] : [.28,.36],
    petals
  };
}

// Use the same curves in the small matching canvas and the final illustration.
function petalPath({length,width,roundness,skew},radius) {
  const tip=radius*length, side=width*tip;
  const p=new Path2D();
  p.moveTo(0,0);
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

function growthForm(name) {
  const genus=name.trim().split(/\s+/)[0].toLowerCase();
  if (['helianthus','sunflower'].includes(genus)) return 'sunflower';
  if (genus==='iris') return 'iris';
  if (['lavandula','lavender'].includes(genus)) return 'lavender';
  if (['fern','dryopteris','athyrium','polystichum','pteridium','asplenium','adiantum','nephrolepis','matteuccia','polypodium','onoclea','osmunda'].includes(genus)) return 'fern';
  if (['vitis','clematis','hedera','lathyrus','passiflora','ipomoea','convolvulus','parthenocissus','wisteria','vine'].includes(genus)) return 'vine';
  return 'flower';
}

// Each planting gets its own proportions. Never roll new traits during painting.
function generate(image,bed,name) {
  const variant=bed.variant ?? bed.at ?? 0;
  let seed=Math.imul(variant,2654435761)>>>0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const kind=growthForm(name);
  const ink=(image && measure(image,variant,kind)) || fallback;
  const lean=ink.lean+(random()-.5)*12, bend=ink.bend+(random()-.5)*16;
  const leaves=ink.leaves.map(width=>width*(.8+random()*.4));
  const angle=(random()-.5)*.5, spread=.82+random()*.32;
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
  const tiers=Array.from({length:5+Math.floor(random()*4)},()=>.75+random()*.45);
  return {kind,lean,bend,leaves,angle,spread,petals,tiers,hueShift:random()*32-16};
}

function paint(canvas,shape,growth,hue,color) {
  const {kind,lean,bend,leaves,petals,tiers,spread,angle}=shape;
  hue=({sunflower:43,lavender:267,iris:257}[kind] ?? hue)+shape.hueShift;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/196,0,0,canvas.height/140,0,0);
  ctx.clearRect(0,0,196,140);
  ctx.lineWidth=3.5;
  ctx.lineCap=ctx.lineJoin='round';
  // Mix back to paper and ink, not gray-filled petals, as the bloom wilts.
  const wash=(h,s,l)=>`hsl(${h} ${s*color}% ${100-(100-l)*color}%)`;
  ctx.strokeStyle=`hsl(138 ${34*color}% ${9+19*color}%)`;
  ctx.fillStyle=wash(122,32,78);
  const draw=(path,fill=false)=>{
    const line=new Path2D(path);
    if (fill) ctx.fill(line);
    ctx.stroke(line);
  };
  const t=clamp(growth/bloom), unfurl=clamp(growth/leaf), open=clamp((t-.72)/.28);
  const height=20+62*Math.sqrt(t), x=98+lean*t, y=122-height;
  const mid=(98+x)/2+bend*t;
  if (kind==='fern' || kind==='vine') {
    const vine=kind==='vine';
    const spine=u=>98*(1-u)**2+2*mid*u*(1-u)+x*u*u+(vine?12*spread*Math.sin(u*tau*1.5)*unfurl:0);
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
        ctx.scale(side*reach*(.7+leaves[side<0?0:1]),reach);
        if (vine) {
          draw('M0 0Q16 -2 22 -14C31 -30 44 -12 32 -11Q27 -11 30 -16');
          draw('M3 -2Q9 -30 26 -26Q25 -5 3 -2Z',true);
        } else draw('M0 0Q14 -15 35 -15Q20 1 0 0Z',true);
        ctx.restore();
      }
    });
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.scale(spread,.6+.4*t);
    if (vine) draw('M0 0C-2 -28 25 -24 19 -10C15 -2 6 -8 12 -13');
    else {
      const curl=1-t;
      draw(`M0 0C0 -28 ${8+17*curl} -24 ${16-4*curl} ${-23+13*curl}Q${9-5*curl} ${-9+7*curl} 0 0Z`,true);
    }
    ctx.restore();
    return;
  }
  draw(`M98 122Q${mid} ${122-height/2} ${x} ${y}`);
  for (const [i,reach] of leaves.entries()) {
    const u=1-unfurl*(i ? .76 : .61);
    const origin=98*(1-u)**2+2*mid*u*(1-u)+x*u*u;
    const dx=(i?1:-1)*(13+unfurl*(10+clamp(reach,0,.65)*40));
    const dy=9+unfurl*(i?18:12);
    ctx.save();
    ctx.translate(origin,122-height*u);
    draw(`M0 0Q${dx*.13} ${-dy} ${dx} ${-dy}Q${dx*.84} 0 0 0Z`,true);
    ctx.restore();
  }
  if (t<.48) return;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  if (kind==='lavender') {
    ctx.lineWidth=2.2;
    const rise=clamp((t-.48)/.52);
    for (const branch of [-1,1,0]) {
      const length=branch ? 13*tiers[branch+1] : 30;
      const dx=branch*spread*24*rise;
      ctx.save();
      if (branch) draw(`M${(mid-x)*.48} 23Q${dx*.85} 22 ${dx} 0`);
      ctx.translate(dx,0);
      ctx.rotate(branch*.32);
      draw(`M0 0V${-length*rise}`);
      ctx.strokeStyle=`hsl(${hue} ${50*color}% ${9+26*color}%)`;
      ctx.fillStyle=wash(hue,65,76);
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
  } else if (open<.18) {
    const size=4+9*clamp((t-.48)/.27);
    draw(`M0 0Q${-size} ${-size*.62} 0 ${-size*1.45}Q${size} ${-size*.62} 0 0Z`,true);
  } else {
    ctx.strokeStyle=`hsl(${hue} ${50*color}% ${9+26*color}%)`;
    const radius=10+22*open;
    ctx.scale(spread,1);
    if (kind==='sunflower') ctx.lineWidth=2.2;
    const tint=ctx.createRadialGradient(0,0,4,0,0,radius);
    tint.addColorStop(0,wash(hue,65,64));
    tint.addColorStop(1,wash(hue,72,88));
    ctx.fillStyle=tint;
    for (const petal of petals) {
      ctx.save();ctx.rotate(petal.angle);
      const path=petalPath(petal,radius);
      ctx.fill(path);ctx.stroke(path);
      ctx.restore();
    }
    const sunflower=kind==='sunflower';
    ctx.fillStyle=sunflower?wash(27,52,38):wash(42,88,66);
    ctx.beginPath();ctx.arc(0,0,sunflower?radius*.45:3+open*3,0,tau);ctx.fill();ctx.stroke();
  }
  ctx.restore();
}

export async function drawStudy(canvas,bed,color,preview=false,name='') {
  if (!canvas) return;
  if (!shapes.has(bed)) {
    const image=new Image();
    image.src=bed.thumbnail;
    shapes.set(bed,image.decode().then(()=>generate(image,bed,name),()=>generate(null,bed,name)));
  }
  const shape=await shapes.get(bed);
  paint(canvas,shape,preview?bloom:bed.growth,sketchHue(bed.study),preview?0:color);
}
