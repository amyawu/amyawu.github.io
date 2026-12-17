import {metres,reportedArea} from './flora.js';

const windRange=150, chimeRange=65, fadeRange=22, arrivalRange=10;
const species=row=>row.taxonId ?? row.name;
const cue=row=>row.fictional ? row.id : species(row);

// A repeatable pentatonic voice, independent of observation order and location.
function voice(key) {
  let hash=0;
  for (const ch of String(key)) hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
  const scale=[329.63,392,440,523.25,587.33,659.25,783.99,880];
  const pitch=scale[hash%scale.length];
  const brightness=.009+.014*((hash>>>3)%17)/16;
  const overtone=2.5+((hash>>>7)%97)/100;
  return [[pitch,.093,4.6],[pitch*2.01,brightness,2.1],[pitch*overtone,.006,1.2]];
}

// Only use the rounded marker shown on the map, never the original observation.
export function proximity(point,guide,found=new Set(),fictional=()=>[]) {
  let distance=Infinity, windDistance=Infinity, target=null;
  const arrivals=[];
  const precise=(point?.error ?? 0)<=arrivalRange;
  if (point) for (const row of guide.tracking?[guide.featured()]:[...guide.rows,...fictional(point)]) {
    if (!row) continue;
    const d=metres(point,reportedArea(row)), key=cue(row);
    windDistance=Math.min(windDistance,d);
    if (found.has(key)) continue;
    if (d<=arrivalRange && precise) {
      found.add(key);
      arrivals.push(row);
    } else if (d<distance && !(row.fictional && !target?.fictional && distance<=chimeRange)) {
      distance=d;
      target=row;
    }
  }
  return {point,target,distance,windDistance,arrivals,precise};
}

// Generate both layers locally. Slow gusts swell the lower band, while shorter,
// irregular bursts in the high band suggest individual leaves turning over.
export function soundscape(ctx,volume,heard=new Set(),showNames=true) {
  const gain=(level,output)=>{
    const node=ctx.createGain();
    node.gain.value=level;
    node.connect(output);
    return node;
  };
  const master=gain(0,ctx.destination), air=gain(.22,master);
  const setVolume=value=>master.gain.setTargetAtTime(value,ctx.currentTime,.09);
  setVolume(volume);
  const noise=ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate);
  for (let channel=0;channel<2;channel++) {
    const samples=noise.getChannelData(channel);
    for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
  }
  function breeze(frequency,level,rate,leaves) {
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
    source.buffer=noise;source.loop=true;source.playbackRate.value=rate;
    filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=leaves?1.1:.85;
    const wind=gain(level,air);
    source.connect(filter).connect(wind);
    const swell=(hz,depth,param)=>{
      const wave=ctx.createOscillator();wave.frequency.value=hz;
      wave.connect(gain(depth,param));wave.start();
    };
    swell(.046,level*.14,wind.gain);
    swell(leaves ? .21 : .077,level*.09,wind.gain);
    if (leaves) swell(1.6,level*.05,wind.gain);
    swell(leaves ? .09 : .033,frequency*.12,filter.frequency);
    source.start(0,Math.random()*5);
  }
  breeze(270,.14,.87,false);
  breeze(1950,.019,1.04,true);

  let active=null, bells, previous=0, wind=0;
  function ring(key) {
    const start=ctx.currentTime;
    for (const [frequency,level,decay] of voice(key)) {
      const tone=ctx.createOscillator(), envelope=gain(0,bells);
      tone.frequency.value=frequency;
      envelope.gain.setValueAtTime(0,start);
      envelope.gain.linearRampToValueAtTime(level,start+.04);
      envelope.gain.exponentialRampToValueAtTime(.00001,start+decay);
      tone.connect(envelope);tone.start(start);tone.stop(start+decay+.01);
    }
  }
  function update({point,target,distance,windDistance,precise}) {
    const now=ctx.currentTime;
    const breezeLevel=Math.max(0,1-windDistance/windRange);
    if (breezeLevel!==wind) {
      air.gain.setTargetAtTime(.22+.78*breezeLevel,now,1.6);
      wind=breezeLevel;
    }
    const key=target && distance<=chimeRange ? cue(target) : null;
    // Give the previous voice its own fade; a new species must not revive its tail.
    if (key!==active) {
      bells?.gain.setTargetAtTime(0,now,point ? .34 : .08);
      bells=key===null ? null : gain(0,master);
      active=key;
      previous=0;
    }

    if (bells) {
      const approach=Math.min(1,(chimeRange-distance)/(chimeRange-fadeRange));
      const fade=precise ? Math.min(1,(distance-arrivalRange)/(fadeRange-arrivalRange)) : 1;
      const level=(.32+.68*approach)*fade;
      if (level!==previous) {
        bells.gain.setTargetAtTime(level,now,previous ? .35 : .08);
        previous=level;
      }
      if (!heard.has(active)) {
        heard.add(active);
        ring(species(target));
      }
    }
    if (!point) return 'Wind · waiting for GPS';
    if (!Number.isFinite(windDistance)) return 'Quiet wind · no local records';
    if (bells) return showNames ? `Wind + chimes · ${target.common || target.name}` : 'Wind + chimes';
    if (windDistance<=arrivalRange) return 'Wind · at flora marker';
    return breezeLevel ? 'Wind · nearby flora' : 'Quiet wind';
  }
  return {update,setVolume};
}

export function listening(root,guide,currentPoint,notify,fictional) {
  const button=root.querySelector('button'), slider=root.querySelector('input');
  const status=root.querySelector('span');
  const Audio=window.AudioContext || window.webkitAudioContext;
  const found=new Set(), heard=new Set();
  const notice=root.parentElement.querySelector('[data-arrival]');
  let context,mix,timer,hideTimer;
  function dismiss() {
    clearTimeout(hideTimer);
    notice.hidden=true;
  }
  notice.querySelector('button').onclick=dismiss;
  function announce(rows) {
    dismiss();
    const names=rows.slice(0,2).map(row=>row.common || row.name).join(' · ');
    const label=rows.some(row=>row.fictional) ? '✦ fictional marker' : 'reported area';
    notice.querySelector('span').textContent=`Reached ${names}${rows.length>2 ? ` + ${rows.length-2} more` : ''} · ${label}`;
    notice.hidden=false;
    notice.getAnimations().forEach(animation=>animation.cancel());
    hideTimer=setTimeout(()=>{
      if (notice.matches(':focus-within') || !notice.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return dismiss();
      const fade=notice.animate({opacity:[1,0]},650);
      fade.onfinish=dismiss;
    },5000);
  }
  const volume=()=>Number(slider.value)/100;
  slider.oninput=()=>mix?.setVolume(volume());
  slider.onkeydown=event=>{if (event.key.startsWith('Arrow')) event.stopPropagation();};
  function tick() {
    if (!mix) return;
    const nearby=proximity(currentPoint(),guide,found,fictional);
    const text=mix.update(nearby);
    if (nearby.arrivals.length) announce(nearby.arrivals);
    if (text!==status.textContent) status.textContent=text;
  }
  function stop() {
    clearInterval(timer);
    dismiss();
    const old=context;
    context=mix=null;
    old?.close().catch(()=>{});
    button.setAttribute('aria-pressed','false');
    slider.hidden=true;status.textContent='';
  }
  button.onclick=async()=>{
    if (context) {stop();return;}
    if (!Audio) return notify('Audio is unavailable in this browser.');
    let audio;
    try {
      audio=context=new Audio();
      button.setAttribute('aria-pressed','true');
      slider.hidden=false;
      await audio.resume();
      if (context!==audio) return;
      mix=soundscape(audio,volume(),heard,guide.tester);
      tick();timer=setInterval(tick,250);
    } catch {
      if (audio && audio!==context) return;
      stop();notify('Could not start audio. Tap Listen to retry.');
    }
  };
  return {stop,update:tick,endWalk(){stop();found.clear();heard.clear();},
    regrown(ids) {
      for (const id of ids) if (id.startsWith('wf')) {found.delete(id);heard.delete(id);}
      for (const row of guide.rows) if (ids.includes(`l${row.id}`)) {
        found.delete(species(row));heard.delete(species(row));
      }
    }
  };
}
