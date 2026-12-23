// Fixed-step, damped joints. The first three links run from the rim to the
// cutting, the rest through the shoot. Angles are relative to its resting pose.
const lower=3, upper=7, dt=1/60;
// Distances are fractions of the arrangement width. Approximate the crown
// and lower foliage separately so a short cutting can brush a taller one.
function envelope(body,rotation,lift) {
  const {base,angle,bend,length,radius}=body;
  return [.64,1].map((t,i)=>{
    const a=angle+rotation+bend*t*.8;
    return {x:base+length*t*Math.sin(a),y:lift+length*t*Math.cos(a),r:radius*(i?1:.68)};
  });
}

function overlap(a,b) {
  let depth=0;
  for (const p of a) for (const q of b) {
    depth=Math.max(depth,p.r+q.r-Math.hypot(p.x-q.x,p.y-q.y));
  }
  return depth;
}

// Balance the stems' elastic return against the space their neighbours need.
// Solve from the seats each time so a reopened vase has the same equilibrium.
export function bouquetRest(bodies) {
  const turns=bodies.map(()=>0);
  for (let pass=0;pass<32;pass++) {
    const shapes=bodies.map((s,i)=>envelope(s,turns[i],0));
    const change=turns.map(a=>-.09*a);
    for (let i=0;i<bodies.length;i++) for (let j=0;j<i;j++) {
      const a=bodies[i],b=bodies[j];
      // Front and back rows can overlap in projection without touching.
      const gap=a.row===b.row ? 0 : .085;
      const pressure=overlap(shapes[i],shapes[j])-gap;
      if (pressure<=0) continue;
      const push=.24*pressure*Math.sign(a.base-b.base);
      change[i]+=push/a.mass;
      change[j]-=push/b.mass;
    }
    for (const [i,s] of bodies.entries()) {
      const side=Math.sign(s.base), lean=Math.abs(s.angle+s.bend);
      const limit=Math.max(.66,lean);
      turns[i]=side*Math.max(-Math.min(.17,Math.abs(s.angle)*.85),
        Math.min(.17,limit-lean,side*(turns[i]+change[i])));
    }
  }
  return turns;
}

export function bouquetMotion(bodies,firstNew,rest=bouquetRest(bodies)) {
  const landing=17,stagger=8;
  // Each arrival redistributes only the load already in the vase.
  const balances=[bouquetRest(bodies.slice(0,firstNew))];
  for (let i=firstNew+1;i<bodies.length;i++) balances.push(bouquetRest(bodies.slice(0,i)));
  balances.push(rest);
  const stems=bodies.map((body,i)=>({
    ...body,start:i<firstNew ? -Infinity : (i-firstNew)*stagger,
    shifts:balances.slice(1).map((turns,j)=>(turns[i]??0)-(balances[j][i]??0)),
    rests:balances.map(turns=>envelope(body,turns[i]??0,0)),tilt:0,spin:0,frames:[]
  }));
  // Projected leaves may already overlap across front/back rows. Only
  // compression beyond that resting clearance transmits force.
  const pairs=[];
  for (const a of stems) for (const b of stems) {
    if (a.base<b.base) pairs.push({a,b,clearance:a.rests.map((shape,j)=>overlap(shape,b.rests[j]))});
  }
  // Approach from the open side rather than sweeping a new bloom through
  // a taller neighbour. Prefer a near-vertical entry when equally clear.
  for (const [i,s] of stems.entries()) {
    s.entry=0;
    if (i<firstNew) continue;
    let best=Infinity;
    for (const entry of [-s.angle*.58,0,-.16,.16,-.32,.32]) {
      let cost=.025*Math.abs(entry+s.angle*.58);
      for (const t of [0,.35,.7]) {
        const shape=envelope(s,entry*(1-t)**2*(1+2*t),.175*(1-t*t));
        for (let j=0;j<i;j++) cost+=overlap(shape,stems[j].rests[i-firstNew]);
      }
      if (cost<best) {best=cost;s.entry=entry;}
    }
  }
  const end=landing+stagger*(stems.length-firstNew-1)+80;
  for (let frame=0;frame<=end;frame++) {
    for (const [i,s] of stems.entries()) {
      const age=frame-s.start,t=Math.max(0,Math.min(1,age/landing));
      s.active=age>=0;
      s.airborne=age<landing;
      s.guide=s.entry*(1-t)**2*(1+2*t)+(balances[0][i]??0);
      s.shifts.forEach((shift,j)=>{
        const u=Math.max(0,Math.min(1,(frame-j*stagger)/(landing+10)));
        s.guide+=shift*u*u*(3-2*u);
      });
      // The cut end slides into the neck and stays seated. Only the
      // unsupported part carries downward momentum past the stop.
      s.lift=.175*(1-t*t);
      s.shape=envelope(s,s.guide+s.tilt,s.lift);
      s.push=0;
    }
    const stage=Math.min(balances.length-1,1+Math.floor(frame/stagger));
    for (const {a,b,clearance} of pairs) {
      if (!a.active || !b.active) continue;
      const compression=overlap(a.shape,b.shape)-clearance[stage];
      if (compression<=0) continue;
      const impulse=Math.min(.35,compression*5);
      a.push-=impulse/a.mass;
      b.push+=impulse/b.mass;
    }
    for (const s of stems) {
      const impact=Number(frame===s.start+landing);
      s.spin+=s.push+impact*Math.sin(s.angle+s.bend)*1.6;
      s.spin-=(135*s.tilt+17*s.spin)*dt;
      s.tilt+=s.spin*dt;
      s.frames.push({visible:s.active,airborne:s.airborne,impact,nudge:s.push,
        lift:s.lift,rotation:s.guide+s.tilt});
    }
  }
  return stems.map(s=>s.frames);
}

export function cuttingMotion(angle,bend,incoming,mass=1) {
  const gravity=9.81, load=mass*Math.sin(angle+bend);
  const joints=Array.from({length:lower+upper},(_,i)=>({
    position:incoming ? -bend*.32*(i+1)/(lower+upper) : 0, speed:0
  }));
  // Opposite leaves, a bud and the lighter outer petals don't share a frequency.
  const tips=[21,25,15,31].map(rate=>({rate,position:0,speed:0}));
  function spring(joint,target,rate) {
    joint.speed+=((target-joint.position)*rate*rate-12*joint.speed)*dt;
    joint.position+=joint.speed*dt;
    return joint.position;
  }
  return (airborne,impact,nudge)=>{
    let parent=0;
    const angles=joints.map((joint,i)=>{
      const height=(i+1)/joints.length;
      const torque=gravity*load*height;
      // Impact travels up the cutting; the unsupported crown keeps moving
      // after the vase has caught the base, even on near-vertical stems.
      joint.speed+=height*(impact*gravity*.68*load+nudge);
      // Flexible upper internodes lag the stiffer lower ones. The restoring
      // force is measured about the gravity-loaded pose, not a straight rod.
      const target=.52*parent-(airborne ? torque*.019 : 0);
      parent=spring(joint,target,30-15*height);
      return parent;
    });
    const edges=tips.map((tip,i)=>{
      tip.speed+=gravity*(impact*.13+nudge*.06)*(i===2 ? .72*mass : 1);
      const support=angles[i===2?8:i===3?9:4+i];
      return spring(tip,(airborne?-.03:0)+support*(i===0?-.34:.34),tip.rate);
    });
    return {angles,edges};
  };
}

// Advance along each piece of the original curve without stretching it.
export function lowerStem(length,bend,motion) {
  let x=0,y=0;
  const points=[];
  for (let i=0;i<lower;i++) {
    const t=(i+.5)/lower, a=motion.angles[i];
    const dx=t*Math.sin(bend), dy=-(1-t+t*Math.cos(bend));
    x+=(dx*Math.cos(a)-dy*Math.sin(a))*length/lower;
    y+=(dy*Math.cos(a)+dx*Math.sin(a))*length/lower;
    points.push([x,y]);
  }
  return points;
}

// Skin each point to its two closest joints. A shared deformation field keeps
// veins attached to leaves and repeated outline, wash and motif paths aligned.
export function shootWarp(motion,rootX,rootY,height,lean,gravityAngle) {
  const {angles,edges}=motion;
  const c=Math.cos(lean),s=Math.sin(lean),gX=Math.sin(gravityAngle),gY=Math.cos(gravityAngle);
  const joints=[{x:0,y:0,a:angles[lower-1]}];
  for (let i=0;i<upper;i++) {
    const prev=joints[i], a=angles[lower+i];
    joints.push({x:prev.x+Math.sin(a)/upper,y:prev.y-Math.cos(a)/upper,a});
  }
  return (x,y)=>{
    const u=(x-rootX)/height,v=(y-rootY)/height;
    const across=u*c-v*s, up=-u*s-v*c;
    const i=Math.max(0,Math.min(upper-1,Math.floor(up*upper)));
    const t=up*upper-i, p=joints[i], q=joints[i+1];
    const a=p.a+(q.a-p.a)*Math.max(0,Math.min(1,t));
    const crown=Math.max(0,Math.min(1,(up-.48)*3));
    const reach=Math.min(1,Math.abs(across)*2.8);
    const leaf=edges[across<0?0:1]*reach;
    const petal=edges[3]*Math.min(1,reach+Math.max(0,up-.82)*4);
    const sag=(1-crown)*leaf+crown*(edges[2]+petal);
    const dx=p.x+(q.x-p.x)*t+across*Math.cos(a)+sag*gX;
    const dy=p.y+(q.y-p.y)*t+across*Math.sin(a)+sag*gY;
    return [rootX+height*(dx*c+dy*s),rootY+height*(dy*c-dx*s)];
  };
}

// Place a rigid link about its original hinge, translated by its parent.
function pivot(x,y,[px,py],angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return (u,v)=>[px+(u-x)*c-(v-y)*s,py+(u-x)*s+(v-y)*c];
}

function draw(path,map) {
  return path.replace(/(\d+) (\d+)/g,(_,u,v)=>map(+u,+v).map(n=>n.toFixed(1)).join(' '));
}

// Smaller bells recover faster than long trailing branches. Limit the
// deflection at the joint so a sharp landing cannot invert a floret.
export function pendantSwing(length) {
  const reach=Math.max(10,length*.65), rate=Math.min(28,Math.sqrt(5600/reach));
  let lastX,velocity=0,swing=0,speed=0;
  return x=>{
    const next=(x-(lastX??x))/dt;
    speed+=(next-velocity)/reach-(rate*rate*Math.sin(swing)+13*speed)*dt;
    swing+=speed*dt;
    if (Math.abs(swing)>.58) {swing=Math.sign(swing)*.58;speed=0;}
    lastX=x;velocity=next;
    return swing;
  };
}

// Horizontal acceleration of the hook drives a pendulum. Include the
// moving connector and vase rotation, measured in the original plate units.
function pendulum(x,y,bend,side,length) {
  let swing=0,spin=0,lastX,velocity=0;
  return (motion,outer,plate,hook)=>{
    if (!motion) return -plate;
    const [dx,dy]=lowerStem(188,bend,motion).at(-1);
    const worldX=(side*dx*Math.cos(outer)-dy*Math.sin(outer))/.72
      +(hook[0]-x)*Math.cos(plate)-(hook[1]-y)*Math.sin(plate);
    const next=(worldX-(lastX??worldX))/dt;
    spin+=(next-velocity)/length-(23100/length*Math.sin(swing)+13*spin)*dt;
    swing+=spin*dt;
    lastX=worldX;
    velocity=next;
    return swing-plate;
  };
}

export function threadbellPath(plant,[x,y,degrees],angle,bend,mass=1) {
  const lean=degrees*Math.PI/180, hang=pendulum(x,y,bend,1,125);
  return (motion,rotation=0)=>{
    const outer=angle+rotation, plate=outer+bend+lean;
    const stem=motion ? shootWarp(motion,x,y,530,lean,outer+bend) : (u,v)=>[u,v];
    // The crook turns toward the viewer under load. Shorten its apparent
    // reach and lower the hook, keeping both outlines and the bell attached.
    const load=Math.min(.85,.51*mass)*(1-(motion?.openFork??0));
    const c=Math.cos(plate),s=Math.sin(plate);
    const crook=(u,v)=>{
      const [px,py]=stem(u,v);
      if (v>=238) return [px,py];
      const arm=Math.max(0,u-440), shift=arm*load;
      // Keep the crown rounded as the hanging end bends downward.
      const drop=shift*.36*Math.max(0,(v-115)/73);
      return [px-shift*c+drop*s,py+shift*s+drop*c];
    };
    const hook=crook(600,188);
    const bell=pivot(600,188,hook,hang(motion,outer,plate,hook));
    return [draw(plant.crook,crook),draw(plant.bell,bell),draw(plant.foliage,crook),
      draw(plant.fringe,bell),draw(plant.veins,stem)].join(' ');
  };
}

// Lanternpear doubles back down the plate: height cannot identify which
// joint supports a point. Follow the fork, leaf node and stalk in order.
export function lanternPath(plant,anchor,angle,bend) {
  const [x,y,degrees]=anchor, lean=degrees*Math.PI/180, side=bend<0?-1:1;
  const hang=pendulum(x,y,bend,side,165);
  let flex=0,speed=0;
  return (motion,rotation=0)=>{
    const outer=side*(angle+rotation), gravity=outer+side*bend, plate=gravity+lean;
    const local=motion && {angles:motion.angles.map(a=>side*a),edges:motion.edges};
    const trunk=local ? shootWarp(local,x,y,530,lean,gravity) : (u,v)=>[u,v];
    const base=trunk(418,397), parent=local?.angles[6]??0;
    // The second link carries the load a little later than the first.
    speed+=((parent-flex)*380-12*speed)*dt;
    flex+=speed*dt;
    // The loaded fork turns out of the drawing plane. Foreshorten its
    // horizontal reach in world space, not the fruit or the leaf blades.
    const reach=.32+.68*(motion?.openFork??0);
    const c=Math.cos(plate),s=Math.sin(plate);
    function project([u,v]) {
      const shift=((u-base[0])*c-(v-base[1])*s)*(reach-1);
      return [u+shift*c,v-shift*s];
    }
    const first=pivot(418,397,base,parent+.14);
    const second=pivot(535,316,first(535,316),flex+.28);
    const node=project(second(589,266));
    const leaves=pivot(589,266,node,flex+(local?.edges[1]??0));
    const stalk=pivot(589,266,node,flex+.72-.58*(motion?.openFork??0)-plate);
    const hook=stalk(647,338);
    const fruit=pivot(647,338,hook,hang(motion,outer,plate,hook));
    const rear=[draw(plant.trunk,trunk),draw(plant.fork,(u,v)=>project(u>536?second(u,v):first(u,v))),
      draw(plant.sprig,leaves),draw(plant.stalk,stalk),draw(plant.lowerLeaves,trunk)].join(' ');
    return {rear,fruit:draw(plant.fruit,fruit)};
  };
}

// The ink plates use absolute M/L/Q/C coordinate pairs. Bind once, always
// deform from the original coordinates, and restore the exact path at rest.
export function inkWarp(group) {
  const layers=[...group.querySelectorAll(':scope > path, :scope > g[data-ink="petals"] > path')].map(bindPath);
  return warp=>{for (const layer of layers) layer(warp);};
}

function bindPath(path) {
  const original=path.getAttribute('d');
  const parts=original.split(/(-?\d+\s+-?\d+)/g);
  const points=[];
  for (let i=1;i<parts.length;i+=2) points.push(parts[i].split(/\s+/).map(Number));
  return warp=>{
    if (warp) points.forEach(([x,y],i)=>{
      const [px,py]=warp(x,y);
      parts[2*i+1]=`${px.toFixed(1)} ${py.toFixed(1)}`;
    });
    path.setAttribute('d',warp?parts.join(''):original);
  };
}

// Sketches have no editable path data. Sample their 2× ink through a small
// inverse mesh during motion only. Padding leaves room for moving petal tips.
export function rasterWarp(source) {
  const {width,height}=source;
  const pixels=new Uint32Array(source.getContext('2d').getImageData(0,0,width,height).data.buffer);
  const canvas=document.createElement('canvas');
  const w=canvas.width=width/2+48, h=canvas.height=height/2+48;
  const ctx=canvas.getContext('2d'), image=ctx.createImageData(w,h);
  const out=new Uint32Array(image.data.buffer);
  const step=8;
  return warp=>{
    let above;
    for (let row=0;row<h+step;row+=step) {
      const below=[];
      for (let col=0;col<w+step;col+=step) {
        const x=col-24,y=row-24;
        let u=x,v=y;
        for (let pass=0;pass<2;pass++) {
          const [px,py]=warp(u,v);
          u+=x-px;v+=y-py;
        }
        below.push([2*u,2*v]);
      }
      if (above) for (let y=row-step;y<Math.min(row,h);y++) {
        const t=(y-row+step)/step;
        let u=0,v=0;
        for (let j=0;j<below.length;j++) {
          const right=above[j][0]*(1-t)+below[j][0]*t;
          const bottom=above[j][1]*(1-t)+below[j][1]*t;
          const du=(right-u)/step,dv=(bottom-v)/step;
          if (j) for (let x=(j-1)*step;x<Math.min(j*step,w);x++) {
            out[y*w+x]=u>=0 && u<width && v>=0 && v<height ? pixels[(v|0)*width+(u|0)] : 0;
            u+=du;v+=dv;
          }
          u=right;v=bottom;
        }
      }
      above=below;
    }
    ctx.putImageData(image,0,0);
    return canvas;
  };
}
