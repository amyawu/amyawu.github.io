// Plant architecture is rolled once, never during painting. Distances are in the
// same 196 × 140 drawing space as the player's planted thumbnail.
const tau=2*Math.PI;
const unit=n=>Math.max(0,Math.min(1,n));
const series=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const trees=['cherry','willow','bonsai','tree'];
const spikes=['foxglove','lily'];
const flowers={
  // Petals per whorl, layers, width, hue
  rose:[6,9,4,.68,345],camellia:[5,8,3,.79,350],lotus:[7,10,3,.38,327],
  chrysanthemum:[12,18,3,.24,42],marigold:[9,13,3,.42,30],dandelion:[18,26,2,.15,50],
  poppy:[4,6,1,.92,5],hibiscus:[5,5,1,.85,350],daffodil:[6,6,1,.45,53],
  orchid:[5,5,1,.64,297],tulip:[3,5,1,.65,334],hydrangea:[4,4,1,.79,232],
  cherry:[5,5,1,.6,340],lily:[1,1,1,1,90],foxglove:[1,1,1,1,315],cactus:[7,9,1,.45,32]
};
export const formHue=kind=>flowers[kind]?.[4];
export const leafy=kind=>['tree','bonsai','willow','rosette','fern','vine'].includes(kind);

export function architecture(kind,random,shape) {
  const between=(a,b)=>a+random()*(b-a);
  const integer=(a,b)=>Math.floor(between(a,b+1));
  const tree=trees.includes(kind), rosette=kind==='rosette', cactus=kind==='cactus';
  if (!tree && !rosette && !flowers[kind]) return null;
  const count=tree?integer(4,6):rosette?integer(1,3):cactus?integer(2,4):
    kind==='hydrangea'?integer(1,3):spikes.includes(kind)?integer(1,3):integer(1,5);
  const [min,max,layers,width]=flowers[kind] || [6,9,3,.43];
  const stems=series(count,i=>{
    const side=count===1?0:i*2/(count-1)-1;
    const length=shape.height*(1.07-.3*Math.abs(side))*between(.88,1.1);
    const spread=tree?53:count>3?58:46;
    const x=side*spread+shape.lean*(1-.67*Math.abs(side))*.6+between(-4,4);
    const height=tree?length+11:rosette?between(10,21):cactus?length*.78:length;
    const size=rosette?(i?between(14,22):32):tree?between(12,19):count===1?28:count<=3?between(17,22):between(12,17);
    const whorls=series(layers,layer=>{
      const n=integer(min,max);
      return series(n,j=>({angle:tau*(j+layer*.46+between(-.07,.07))/n,
        reach:between(.81,1.03)*(1-layer*.19),width:width*between(.79,1.14),skew:between(-.19,.19)}));
    });
    const clusters=kind==='hydrangea'?integer(11,17):kind==='cherry'?integer(3,5):kind==='lily'?integer(4,5):kind==='foxglove'?integer(5,8):0;
    const florets=series(clusters,j=>({angle:j*2.4+random()*.4,offset:Math.sqrt(j/clusters),scale:between(.73,1.13)}));
    const maxHeight=spikes.includes(kind)?66:kind==='tulip'?67:82;
    const tilt=between(-.32,.32), bend=shape.bend*.4+between(-12,12);
    const opening=between(.55,.82), leafSide=random()<.5?-1:1;
    const direction=kind==='lily' && Math.abs(x)>30 ? -Math.sign(x) : leafSide;
    return {x,height:Math.min(maxHeight,height),size,whorls,florets,tilt,bend,opening,leafSide,direction};
  });
  return {stems,tree,rosette,cactus};
}

export function paintBotanical(ctx,shape,t,colors,seedHead,pendants,petals=colors) {
  const {kind,plan,lean,bend,leaves}=shape;
  const {ink,base,tip,wash}=colors;
  const {stems,tree,rosette,cactus}=plan;
  const green=ctx.strokeStyle, leaf=ctx.fillStyle;
  const scale=.16+.84*Math.sqrt(t);
  ctx.save();ctx.translate(98,121);ctx.scale(scale,scale);
  ctx.lineWidth=2.3/Math.sqrt(scale);
  function path(d,fill) {
    const p=new Path2D(d);
    if (fill) {ctx.fillStyle=fill;ctx.fill(p);}
    ctx.stroke(p);
  }
  function oval(x,y,w,h,fill,angle=0) {
    ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,tau);ctx.fillStyle=fill;ctx.fill();ctx.stroke();
  }
  function at(x,y,angle,s,paint) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);paint();ctx.restore();
  }
  // Keep hanging ink out of the cached stem. The attachment includes any
  // branch tilt and scale, but gravity determines the hanging part's angle.
  function suspend(x,y,angle,size,length,paint) {
    if (!pendants) return at(x,y,angle,size,paint);
    const m=ctx.getTransform(), anchor=m.transformPoint({x,y});
    const scale=size*Math.hypot(m.a,m.b)/2;
    const stroke=ctx.strokeStyle,width=ctx.lineWidth;
    pendants.push({x:anchor.x/2,y:anchor.y/2,length:length*scale,
      draw(target,turn) {
        const source=ctx;
        ctx=target;
        ctx.save();
        try {
          ctx.lineWidth=width;ctx.strokeStyle=stroke;
          ctx.rotate(angle+turn);ctx.scale(scale,scale);
          paint();
        } finally {ctx.restore();ctx=source;}
      }
    });
  }
  function blossom(stem,r) {
    ctx.strokeStyle=ink;
    const rings=stem.whorls;
    if (kind==='dandelion' && seedHead) {
      ctx.lineWidth=1.1;
      for (const p of rings[0]) at(0,0,p.angle,p.reach,()=>{
        path(`M0 0V${-r}m-3 2l3 -3l3 3`);
      });
      oval(0,0,3,3,base);
      oval(0,0,1.5,1.5,tip);return;
    }
    if (kind==='tulip') {
      for (const [i,p] of rings[0].entries()) {
        const a=i?Math.ceil(i/2)*(i%2?1:-1)*.31:0;
        at(0,0,a,p.reach,()=>path(`M0 0Q${-r} -3 ${r*p.skew} ${-r*1.6}Q${r} -4 0 0Z`,i%2?petals.tip:petals.base));
      }
      return;
    }
    const pointed=rosette || kind==='lotus' || kind==='daffodil';
    const round=kind==='rose'||kind==='camellia';
    ctx.lineWidth=r>12?1.6:1.1;
    rings.forEach((ring,k)=>ring.forEach((p,j)=>{
      const a=kind==='orchid'?[0,1.24,-1.24,2.46,-2.46][j]+p.skew:p.angle;
      const h=r*p.reach*(kind==='orchid' && (j===1||j===2)?1.25:1);
      const w=h*p.width, dx=h*p.skew;
      at(0,0,a,1,()=>{
        const d=pointed?`M0 0Q${-w} ${-.44*h} ${dx} ${-h}Q${w} ${-.44*h} 0 0Z`:
          `M0 0C${-w} ${-h*.4} ${-w} ${-h} ${dx} ${-h}C${w} ${-h} ${w} ${-h*.4} ${round?w*.3:0} 0Z`;
        path(d,(j+k)%3===0?petals.base:petals.tip);
      });
    }));
    if (rosette) return;
    if (kind==='orchid') {
      path(`M0 0C${-r*.15} ${r*.6} ${-r*.69} ${r*.67} ${-r*.31} ${r}Q0 ${r*.85} ${r*.31} ${r}C${r*.69} ${r*.67} ${r*.15} ${r*.6} 0 0Z`,petals.base);
      oval(0,r*.46,r*.1,r*.18,wash(42,81,65));
    }
    if (kind==='hibiscus') {path(`M0 0L${r*.36} ${-r}`);oval(r*.36,-r,2,2,wash(44,80,54));}
    const disk=kind==='daffodil' ? .39 : kind==='poppy' ? .26 : .13;
    oval(0,0,r*disk,r*disk,kind==='poppy'?ink:round?base:wash(43,80,60));
    if (round) path(`M0 0q3 -3 4 0q0 6 -8 2`);
  }
  function cluster(stem,r) {
    const heads=stem.florets.map(f=>({x:Math.cos(f.angle)*f.offset*r,y:Math.sin(f.angle)*f.offset*r,f}));
    // Paint the stalks first so they never run across the front petals.
    ctx.save();ctx.lineWidth=1.2;
    for (const {x,y} of heads) path(`M0 0L${x} ${y}`);
    ctx.restore();
    for (const {x,y,f} of heads) at(x,y,f.angle,f.scale,()=>blossom(stem,r*(tree ? .58 : .33)));
  }
  function spray(stem,open) {
    const lily=kind==='lily';
    const n=stem.florets.length;
    const direction=stem.direction;
    // A cut lily bows forward under the bells. Use the same projected arch
    // for the ink and every attachment, including the outermost bell.
    const bow=lily && plan.cutting;
    const controlX=bow?12:6, tipX=bow?46:52, tipY=bow?5:-26;
    if (lily) path(`M0 0Q${direction*controlX} -48 ${direction*tipX} ${tipY}`);
    else path('M0 0V-43');
    stem.florets.forEach((f,i)=>{
      const u=i/(n-1), side=lily?direction:i%2?1:-1;
      const x=lily?side*(2*controlX*u*(1-u)+tipX*u*u):0;
      const y=lily?-96*u*(1-u)+tipY*u*u:-43*u;
      const size=unit(open*1.8-u*.7)*f.scale*(1-.35*u);
      if (!size) return;
      path(`M${x} ${y}q${side*6} -2 ${side*7} 5`);
      suspend(x+side*7,y+5,lily?0:-side*.61,size,lily?12:18,()=>{
        ctx.lineWidth=1.7;ctx.strokeStyle=ink;
        if (lily) path('M0 0C-6 0 -4 6 -7 10L-3 9L0 12L3 9L7 10C4 6 6 0 0 0Z',petals.base);
        else {
          path('M-7 15Q-6 -2 0 0Q6 -2 7 15Q0 21 -7 15Z',petals.tip);
          oval(0,14,7,4,petals.base);ctx.lineWidth=1;
          for (const x of [-3,0,3]) oval(x,14+x%2,.6,.6,ink);
        }
      });
    });
  }
  const trunkX=lean*.45;
  const bark=colors.bark;
  if (plan.twig) {
    ctx.save();ctx.strokeStyle=bark;ctx.lineWidth=3;
    path(`M0 0Q${bend*.35} -20 ${trunkX} -42`);
    ctx.restore();
  } else if (tree) {
    path(`M-9 0Q${bend} -12 ${trunkX-4} -42L${trunkX+4} -42Q${bend+8} -12 9 0Z`,wash(27,34,69));
    if (kind==='bonsai') path('M-33 -4H33L26 9H-26ZM-36 -7H36V-3H-36Z',wash(23,30,70));
  }
  for (const [i,stem] of stems.entries()) {
    const {x,size,tilt,leafSide}=stem;
    const h=stem.height;
    const open=unit((t-stem.opening)/(1-stem.opening));
    if (rosette) {
      if (plan.cutting) path('M0 0V-31');
      const offset=i?(i%2?-1:1)*31:0;
      at(offset,i?-h:-31,tilt,1,()=>blossom(stem,size));continue;
    }
    if (tree) {
      if (plan.twig) {
        ctx.save();ctx.strokeStyle=bark;
        path(`M${trunkX} -41Q${x*.7} ${-h+15} ${x} ${-h}`);
        ctx.restore();
      } else path(`M${trunkX} -41Q${x} -39 ${x} ${-h}`);
      if (kind==='willow') {
        ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle=ink;
        for (const [j,p] of stem.whorls[0].slice(0,4).entries()) {
          const dx=(j-1.5)*size*.42, drop=(h-9)*p.reach*(.64+j*.11);
          suspend(x,-h,0,1,drop,()=>{
            path(`M0 0q${dx*1.6} -13 ${dx} ${drop}`);
            if (plan.racemes) {
              for (let k=1;k<=6;k++) {
                const u=k/6;
                oval(dx*u*(3.2-2.2*u),-26*u*(1-u)+drop*u*u,3-u,3.6-u,k%2?base:tip,p.skew);
              }
            } else oval(dx,drop,1.8,5,base,p.skew);
          });
        }
        ctx.restore();
      } else if (kind==='cherry') {
        at(x,-h,tilt,.25+.75*open,()=>cluster(stem,size));
      } else {
        ctx.save();ctx.strokeStyle=ink;
        for (const [j,p] of stem.whorls[0].slice(0,4).entries()) {
          oval(x+size*.61*Math.cos(p.angle*2),-h+size*.36*Math.sin(p.angle*2),size*.75*p.reach,size*.48,j%2?base:tip,p.skew);
        }
        ctx.restore();
      }
      continue;
    }
    if (cactus) {
      oval(x*.46,-h*.46,14,Math.hypot(x,h)*.49,leaf,Math.atan2(x,h));
      oval(x,-h,13,19,leaf,tilt);
      for (const p of stem.whorls[0]) oval(x+7*Math.sin(p.angle),-h+12*Math.cos(p.angle),.6,.6,green);
      if (open) at(x+18*Math.sin(tilt),-h-18*Math.cos(tilt),tilt,open,()=>blossom(stem,9));
      continue;
    }
    const root=x*.24, control=x*.48+stem.bend;
    path(`M${root} 0Q${control} ${-h/2} ${x} ${-h}`);
    for (const side of stems.length>3?[Math.sign(x)||leafSide]:[leafSide,-leafSide]) {
      const u=side===leafSide ? .23 : .43;
      const dx=side*(13+leaves[side<0?0:1]*22);
      at(root*(1-u)**2+2*control*u*(1-u)+x*u*u,-h*u,0,.4+.6*unit(t*3),()=>{
        path(`M0 0Q${dx*.18} -14 ${dx} -15Q${dx*.74} 0 0 0Z`,leaf);
      });
    }
    if (t<.33) continue;
    at(x,-h,tilt,1,()=>{
      if (!open) {oval(0,-5,4,7,leaf);return;}
      if (spikes.includes(kind)) {
        const fit=kind==='lily' ? (stems.length>1 ? .66 : .9) : 1;
        ctx.scale(fit,fit);spray(stem,open);
      }
      else if (kind==='hydrangea') cluster(stem,size*(.32+.68*open));
      else blossom(stem,size*(.32+.68*open));
    });
  }
  ctx.restore();
}
