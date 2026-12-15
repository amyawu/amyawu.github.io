const W = 1080, H = 800, TAU = Math.PI * 2;
const {sin, cos, hypot} = Math;
const ink = '#191919', soft = '#737373', pale = '#c4c4c4';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Use the same scalloped shoreline for drawing and habitat changes.
function shore(a) {
  return 1 + .09 * sin(3*a + 1) + .06 * cos(5*a) + .025 * sin(9*a);
}
function water(x, y) {
  const u = (x-800)/151, v = (y-341)/119;
  return hypot(u,v) / shore(Math.atan2(v,u));
}
function woods(x,y) {
  return hypot((x-272)/169, (y-343)/152) + .06*sin(y/33) + .05*cos(x/22);
}
function habitat(x,y) {
  return water(x,y) < 1.16 ? 1 : woods(x,y) < 1 ? 2 : 0;
}
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const marks = [[574,417],[479,236],[635,117],[865,565],[569,657],[342,577],
  [156,654],[237,126],[691,318],[828,254],[906,379],[774,433],
  [176,291],[315,233],[363,389],[228,443]].map(([x,y],i) =>
    ({x,y,id:'i'+i.toString(36), habitat:habitat(x,y)}));
const labels = [[540,345,'Lark Meadow'],[800,355,'Mirror Pond'],[265,342,'Alder Grove']];

function line(c,x,y,u,v,width=.7,color=ink) {
  c.beginPath(); c.moveTo(x,y); c.lineTo(u,v);
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function oval(c,x,y,w,h,width=.8,color=ink,fill=null,angle=0) {
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,TAU);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (width) { c.strokeStyle=color; c.lineWidth=width; c.stroke(); }
}
function star(c,x,y,r) {
  c.beginPath();
  for (let i=0;i<8;i++) {
    const d = i%2 ? r*.26 : r;
    c.lineTo(x+cos(i*TAU/8)*d,y+sin(i*TAU/8)*d);
  }
  c.closePath(); c.fillStyle=ink; c.fill();
}

function landscape(seed,season,night) {
  const sheet = document.createElement('canvas');
  sheet.width=W*2; sheet.height=H*2;
  const c=sheet.getContext('2d'), rand=random(seed);
  const winter=season==='Winter', autumn=season==='Autumn';
  c.scale(2,2); c.lineCap=c.lineJoin='round';
  c.fillStyle='white'; c.fillRect(0,0,W,H);
  const stroke=(width,color,fill) => {
    if (fill) { c.fillStyle=fill; c.fill(); }
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  };
  const clear=(x,y) => labels.every(([u,v])=>hypot((x-u)/76,(y-v+5)/21)>1)
    && marks.every(m=>hypot(m.x-x,m.y-y)>17);

  // Nested survey lines, broken by gaps where the pen lifts.
  for (const [x,y,w,h] of [[40,40,215,151],[455,20,138,96],[976,105,181,116],
    [72,481,116,93],[530,497,96,64],[1002,715,220,164],[394,793,170,99]]) {
    const phase=rand()*TAU;
    for (let j=1;j<=10;j++) {
      c.beginPath();
      for (let i=0;i<=160;i++) {
        const a=i*TAU/160, r=(j+.5)*.1*(1+.12*sin(3*a+phase)+.06*cos(6*a))+.003*rand();
        const u=x+w*r*cos(a), v=y+h*r*sin(a);
        if (i===0 || !clear(u,v) || rand()<.025) c.moveTo(u,v);
        else c.lineTo(u,v);
      }
      stroke(j%5===0?.85:.52,j%5===0?'#bbbbbb':'#d7d7d7');
    }
  }

  const tracks = new Path2D('M 12 567 C 130 570 113 333 263 368 S 433 430 540 400 S 637 283 703 216 S 945 160 1080 246 M 263 368 C 322 240 381 156 478 215 S 581 304 703 216 M 540 400 C 520 505 692 530 782 520 S 924 584 891 800 M 75 800 Q 167 597 342 605 T 616 507 M 478 215 Q 551 161 570 0 M 342 605 Q 294 516 263 368');
  for (const [width,color] of [[15,soft],[13.6,'white'],[1,'#9e9e9e']]) {
    if (width===1) c.setLineDash([3,6,1,5]);
    c.strokeStyle=color; c.lineWidth=width; c.stroke(tracks);
  }
  c.setLineDash([]); c.lineWidth=23;
  const onPath=(x,y)=>c.isPointInStroke(tracks,x*2,y*2);
  const grass=[], trees=[];
  for (let i=0;i<3100;i++) {
    const x=rand()*W,y=rand()*H;
    if (!clear(x,y) || water(x,y)<1.04 || onPath(x,y)) continue;
    const grove=woods(x,y)<1.06;
    if ((grove || rand()<.036) && clear(x,y-22) && clear(x,y-40)
      && trees.every(t=>hypot(t.x-x,t.y-y)>(grove?23:43))) {
      trees.push({x,y});
    } else grass.push({x,y});
  }

  for (let j=4;j>=-3;j--) {
    c.beginPath();
    for (let i=0;i<=300;i++) {
      const a=i*TAU/300, r=shore(a)+j*.032+.005*rand();
      const x=800+151*r*cos(a),y=341+119*r*sin(a);
      if (j && (rand()<.09 || sin(a*6+j)<-.74)) c.moveTo(x,y);
      else c.lineTo(x,y);
    }
    if (!j) c.closePath();
    stroke(j?.65:1.35,j?'#b4b4b4':ink,j?null:'#f4f4f4');
  }
  for (let i=0;i<390;i++) {
    const x=630+340*rand(),y=200+280*rand(),d=water(x,y);
    if (!clear(x,y)) continue;
    if (d<.88) {
      line(c,x-6,y,x+rand()*12,y-.4,.55,'#a8a8a8');
      if (winter) line(c,x,y,x+6,y-5,.5,pale);
      else if (rand()<.09) {
        oval(c,x,y,5,2.3,.7,soft,'white',-.15);
        line(c,x,y,x+4,y-1,.65,soft);
        oval(c,x-5,y+4,3,1.6,.6,soft,'white');
      }
    } else if (Math.abs(d-1)<.085) {
      for (let k=-2;k<=2;k++) {
        const h=5+rand()*14;
        line(c,x+k,y,x+3*k,y-h,.75,ink);
        if (k%2) line(c,x+3*k,y-h,x+3*k+.5*k,y-h-4,2,ink);
      }
    }
  }

  for (const {x,y} of grass) {
    const lush=sin(x/44)+cos(y/31)+sin((x+y)/58);
    if (lush<-.7 || rand()<.35) {
      line(c,x,y,x+1.2,y-.5,.8,'#acacac'); continue;
    }
    const h=2+rand()*4;
    for (let k=-1;k<=1;k++) line(c,x+k,y,x+3*k+1,y-h*(.4+rand()),.65,soft);
    if (winter || rand()>(season==='Spring'?.31:.16)) continue;
    const u=x+rand()*6-3,v=y-h*2-3;
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x-2,v+5,u,v); stroke(.75,ink);
    oval(c,x+1,y-4,3,1,.6,ink,'white',-.65);
    if (autumn) {
      for (let k=0;k<4;k++) line(c,u,v+k*1.6,u+(k%2?2:-2),v+k*1.6-2,1.3);
    } else {
      for (let k=0;k<5;k++) {
        const a=k*TAU/5;
        oval(c,u+2*cos(a),v+2*sin(a),1.8,1.1,.6,ink,'white',a);
      }
      oval(c,u,v,1.1,1.1,0,ink,ink);
    }
  }

  // Draw from back to front so each crown hides the trunks behind it.
  for (const {x,y} of trees.sort((a,b)=>a.y-b.y)) {
    c.save(); c.translate(x,y);
    const size=.62+rand()*.58;
    c.scale(size,size); c.rotate((rand()-.5)*.14);
    for (let i=0;i<6;i++) line(c,-8+rand()*8,i-2,9+rand()*6,i-4,.6,soft);
    line(c,-1,0,0,-37,1.6); line(c,1.5,0,1,-22,1);
    if (rand()<.38) {
      for (let j=0;j<4;j++) {
        const w=14-j*2.6,b=-10-j*8;
        c.beginPath(); c.moveTo(0,b-20);
        for (let k=1;k<=6;k++) c.lineTo(-w*k/6+rand()*3,b-20+k*3.5);
        for (let k=-5;k<=6;k++) c.lineTo(w*k/6,b+rand()*3-1);
        for (let k=5;k>0;k--) c.lineTo(w*k/6-rand()*3,b-20+k*3.5);
        c.closePath(); stroke(1,ink,'white');
        for (let k=-4;k<=4;k++) line(c,k*w/7,b-1,k*w/10,b-4-rand()*5,.72,winter?pale:soft);
      }
    } else {
      if (!winter) {
        c.beginPath();
        for (let i=0;i<72;i++) {
          const a=i*TAU/72,r=15+rand()*3+1.6*sin(7*a)+1.3*sin(11*a);
          c.lineTo(r*cos(a),-29+r*1.12*sin(a));
        }
        c.closePath(); stroke(1,ink,autumn?'#f2f2f2':'#f9f9f9');
        for (let i=0;i<39;i++) {
          const a=rand()*3.9-.55,r=8+rand()*7,u=r*cos(a),v=-29+r*sin(a);
          c.beginPath(); c.moveTo(u-2,v); c.quadraticCurveTo(u,v+3,u+2,v-1); stroke(.75,soft);
        }
      }
      for (let k=0;k<7;k++) {
        const s=k%2?1:-1,u=s*(6+rand()*6),v=-21-k*3;
        line(c,0,v+10,u,v,1); line(c,u*.72,v+3,u*.6,v-4,.77);
        if (winter) line(c,u,v,u+s*3,v-5,.68);
      }
    }
    c.restore();
  }

  c.textAlign='center'; c.font='italic 17px Georgia, serif';
  for (const [x,y,name] of labels) {
    c.lineWidth=5; c.strokeStyle='white'; c.strokeText(name,x,y);
    c.fillStyle=ink; c.fillText(name,x,y);
    line(c,x-24,y+7,x-5,y+7,.65,soft); star(c,x,y+7,3);
    line(c,x+5,y+7,x+24,y+7,.65,soft);
  }
  if (night) { c.fillStyle='#4b4b4b14'; c.fillRect(0,0,W,H); }
  return sheet;
}

export function atlas(canvas, options) {
  const {start,seed,season,night,weather,claimed,onFind,onChange}=options;
  const c=canvas.getContext('2d'), sheet=landscape(seed,season,night);
  const rand=random(seed^0x7a31);
  const motes=Array.from({length:120},()=>[rand(),rand(),rand()]);
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x=clamp(start?.x ?? 540,25,W-25), y=clamp(start?.y ?? 400,25,H-25);
  let cx=x,cy=y,zone=habitat(x,y),time=0,target=null,burst=null,dead=false;
  let width=0,height=0,zoom=1,ratio=0;
  const taken=m=>claimed(m.id);
  function closest(u,v,r,includeTaken=false) {
    let best=null;
    for (const m of marks) {
      const d=hypot(u-m.x,v-m.y);
      if (d<=r && (includeTaken || !taken(m))) { best=m; r=d; }
    }
    return best;
  }
  function discover(m) {
    if (dead || !m || taken(m)) return false;
    if (!still) burst={...m,t:time};
        target=null;
    onFind({id:m.id,habitat:m.habitat});
    return true;
  }
  function inspect() { return discover(closest(x,y,48)); }
  function tap(e) {
    const box=canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const u=cx+((e.clientX-box.left)/box.width-.5)*width/zoom;
    const v=cy+((e.clientY-box.top)/box.height-.5)*height/zoom;
    const m=closest(u,v,Math.max(17,23/zoom),true);
    if (m && hypot(x-m.x,y-m.y)<=48 && discover(m)) return;
    target=m || {x:clamp(u,25,W-25),y:clamp(v,25,H-25)};
  }
  function resize() {
    width=canvas.clientWidth; height=canvas.clientHeight;
    ratio=Math.min(2,window.devicePixelRatio || 1);
    if (!width || !height || dead) return;
    canvas.width=Math.round(width*ratio); canvas.height=Math.round(height*ratio);
    zoom=Math.max(width/W,height/H,Math.min(width/460,height/340,1.45));
    draw();
  }
  function ambient() {
    for (let i=0;i<9;i++) {
      const t=(time*.43+i*.37)%1;
      const u=800+113*cos(i*2.3),v=342+82*sin(i*4);
      if (season!=='Winter' && Math.abs(v-350)>20) {
        c.globalAlpha=sin(t*Math.PI)*.65;
        oval(c,u,v,3+t*10,1+t*3,.8,soft);
      }
    }
    c.globalAlpha=1;
    if (weather==='Mist') {
      for (let i=0;i<8;i++) {
        const u=540+490*sin(time*.065+i*7),v=60+i*99;
        c.save(); c.translate(u,v); c.scale(4,1);
        const fog=c.createRadialGradient(0,0,0,0,0,96);
        fog.addColorStop(0,'#ffffffdf'); fog.addColorStop(1,'#ffffff00');
        c.fillStyle=fog; c.fillRect(-96,-96,192,192); c.restore();
      }
    }
    for (const [a,b,d] of motes) {
      const rain=weather==='Rain', snow=season==='Winter';
      const u=((a+time*(rain?-.07:.009))%1+1)%1*W+sin(time+b*50)*3;
      const v=(b+time*(rain?.46:snow?.035:.004)*(1+d))%1*H;
      c.globalAlpha=.25+.24*sin(time*2+d*40);
      if (rain) line(c,u,v,u-2,v+8+d*8,.85,'#646464');
      else if (snow) oval(c,u,v,1.8,1.8,.6,soft,'white');
      else if (night) star(c,u,v,2+d*3);
      else if (season==='Autumn') oval(c,u,v,3,1,.7,ink,soft,time+a);
      else if (d<.16) {
        const wing=1.4+Math.abs(sin(time*8+b))*2;
        for (const s of [-1,1]) oval(c,u+s*wing*.7,v,wing,1.5,.8,ink,'white',s*-.7);
      }
    }
    c.globalAlpha=1;
  }
  function draw() {
    if (dead || !width || !height) return;
    const hw=width/(2*zoom),hh=height/(2*zoom);
    cx=clamp(cx,hw,W-hw); cy=clamp(cy,hh,H-hh);
    c.save(); c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    c.lineCap=c.lineJoin='round';
    c.save(); c.translate(width/2,height/2); c.scale(zoom,zoom); c.translate(-cx,-cy);
    c.drawImage(sheet,0,0,W,H);
    ambient();
    if (target) {
      c.setLineDash([1,5]); line(c,x,y,target.x,target.y,1.3); c.setLineDash([]);
      oval(c,target.x,target.y,5,5,1);
    }
    for (const m of marks) {
      const {x:u,y:v}=m;
      if (taken(m)) {
        oval(c,u,v,5,5,.9,soft,'white');
        line(c,u-2,v,u,v+2); line(c,u,v+2,u+3,v-2);
      } else {
        const pulse=(time*.72+u*.01)%1,near=hypot(u-x,v-y)<=48;
        c.globalAlpha=1-pulse;
        oval(c,u,v,10+9*pulse,10+9*pulse,1,ink); c.globalAlpha=1;
        oval(c,u,v,9,9,near?1.6:.95,ink,'white'); star(c,u,v,7);
      }
    }
    if (burst) {
      const t=(time-burst.t)/.85;
      if (t>=1) burst=null;
      else {
        c.globalAlpha=1-t;
        for (let i=0;i<8;i++) star(c,burst.x+cos(i*TAU/8)*(10+22*t),burst.y+sin(i*TAU/8)*(10+22*t),4);
        c.globalAlpha=1;
      }
    }
    oval(c,x,y,6,6,6,'white','white'); oval(c,x,y,5.5,5.5,2.6,'black');
    c.restore();
    // A small marginal sun or crescent doubles as a time-of-day key.
    c.translate(width-26,26);
    oval(c,0,0,16,16,.7,pale,'white');
    oval(c,0,0,6,6,1,ink,night?ink:'white');
    if (night) { oval(c,3,-2,5.5,5.5,0,ink,'white'); star(c,6,-5,3); }
    else for (let i=0;i<12;i++) {
      const a=i*TAU/12,r=i%2?10:12;
      line(c,8*cos(a),8*sin(a),r*cos(a),r*sin(a),.9);
    }
    c.restore();
  }
  function update(dt,dx=0,dy=0) {
    if (dead) return;
    if (ratio!==Math.min(2,window.devicePixelRatio || 1)) resize();
    dt=clamp(dt,0,.1); if (!still) time+=dt;
    const step=dt*145, length=hypot(dx,dy);
    if (length>0) {
      target=null;
      x=clamp(x+dx*step/Math.max(1,length),25,W-25);
      y=clamp(y+dy*step/Math.max(1,length),25,H-25);
    } else if (target) {
      const d=hypot(target.x-x,target.y-y);
      const f=d?Math.min(1,step/d):1;
      x+=(target.x-x)*f; y+=(target.y-y)*f;
      if (f===1) { const dest=target; target=null; if (dest.id) discover(dest); }
    }
    const next=habitat(x,y);
    if (next!==zone) { zone=next; onChange(zone); }
    const ease=still ? 1 : 1-Math.exp(-dt*8);
    cx+=(x-cx)*ease; cy+=(y-cy)*ease;
    draw();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas); canvas.addEventListener('click',tap);
  resize(); onChange(zone);
  return {
    update,inspect,nearby:()=>!dead && !!closest(x,y,48),position:()=>({x,y}),
    visit(h) {
      const next=marks.find(m=>m.habitat===h && !taken(m));
      if (!next) return false;
      x=cx=next.x-20; y=cy=next.y;
      return discover(next);
    },
    destroy() {
      dead=true; observer.disconnect(); canvas.removeEventListener('click',tap);
      sheet.width=sheet.height=0;
    }
  };
}
