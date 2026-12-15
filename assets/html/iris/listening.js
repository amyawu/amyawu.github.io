import {metres,reportedArea} from './flora.js';

const windRange=150, chimeRange=65, arrivalRange=10;

// Only use the rounded marker shown on the map, never the original observation.
export function proximity(point,guide) {
  let distance=Infinity, area=null;
  if (point) for (const row of guide.tracking?[guide.featured()]:guide.rows) {
    if (!row) continue;
    const marker=reportedArea(row), d=metres(point,marker);
    if (d<distance) {distance=d;area=marker;}
  }
  return {point,area,distance};
}

// Generate both layers locally. Slow gusts swell the lower band, while shorter,
// irregular bursts in the high band suggest individual leaves turning over.
export function soundscape(ctx,volume) {
  const gain=(level,output)=>{
    const node=ctx.createGain();
    node.gain.value=level;
    node.connect(output);
    return node;
  };
  const master=gain(0,ctx.destination), air=gain(.22,master), bells=gain(0,master);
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

  const scale=[523.25,587.33,659.25,783.99,880];
  let last=-1, next=0, previous=0, wind=0, visited=null;
  function ring(frequency,arrival=false) {
    const start=ctx.currentTime+.04;
    // A single, lower bell with a long, consonant tail marks arrival.
    const partials=arrival ? [[1,.106,7],[2,.04,5],[3,.017,3]] : [[1,.093,4.6],[2.01,.015,2.1],[2.73,.005,.9]];
    for (const [ratio,level,decay] of partials) {
      const tone=ctx.createOscillator(), envelope=gain(0,arrival?master:bells);
      tone.frequency.value=frequency*ratio;
      envelope.gain.setValueAtTime(0,start);
      envelope.gain.linearRampToValueAtTime(level,start+(arrival ? .08 : .04));
      envelope.gain.exponentialRampToValueAtTime(.00001,start+decay);
      tone.connect(envelope);tone.start(start);tone.stop(start+decay+.01);
    }
  }
  function update({point,area,distance}) {
    const now=ctx.currentTime;
    const breezeLevel=Math.max(0,1-distance/windRange);
    if (breezeLevel!==wind) {
      air.gain.setTargetAtTime(.22+.78*breezeLevel,now,1.6);
      wind=breezeLevel;
    }
    // Keep the latch through GPS loss, feed refreshes and small position jumps.
    const error=point?.error ?? 0;
    if (visited && point && metres(point,visited)>35+error) visited=null;
    const here=area && visited && metres(area,visited)===0;
    const arrived=distance<=arrivalRange && error<=arrivalRange;
    if (arrived && !here) {
      visited=area;
      ring(392,true);
    }
    const near=arrived || here ? 0 : Math.min(1,Math.max(0,(chimeRange-distance)/(chimeRange-arrivalRange)));
    if (near!==previous) {
      bells.gain.setTargetAtTime(near ? .08+.92*near : 0,now,near && previous ? .35 : .08);
      previous=near;
    }
    if (near && now>=next) {
      last=(last+1+Math.floor(Math.random()*3))%scale.length;
      ring(scale[last]);
      next=now+4.5+(1-near)*4+Math.random()*1.5;
    }
    if (!point) return 'Wind · waiting for GPS';
    if (!area) return 'Quiet wind · no local records';
    if (arrived || here) return 'Wind · at flora marker';
    if (near) return 'Wind + chimes';
    return breezeLevel ? 'Wind · nearby flora' : 'Quiet wind';
  }
  return {update,setVolume};
}

export function listening(root,guide,currentPoint,notify) {
  const button=root.querySelector('button'), slider=root.querySelector('input');
  const status=root.querySelector('span');
  const Audio=window.AudioContext || window.webkitAudioContext;
  let context,mix,timer;
  const volume=()=>Number(slider.value)/100;
  slider.oninput=()=>mix?.setVolume(volume());
  slider.onkeydown=event=>{if (event.key.startsWith('Arrow')) event.stopPropagation();};
  function tick() {
    const text=mix.update(proximity(currentPoint(),guide));
    if (text!==status.textContent) status.textContent=text;
  }
  function stop() {
    clearInterval(timer);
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
      mix=soundscape(audio,volume());
      tick();timer=setInterval(tick,250);
    } catch {
      if (audio && audio!==context) return;
      stop();notify('Could not start audio. Tap Listen to retry.');
    }
  };
  return {stop};
}
