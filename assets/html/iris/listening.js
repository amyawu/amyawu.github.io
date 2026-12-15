import {metres,reportedArea} from './flora.js';

// Zero beyond 500 m. Don't imply greater precision inside the map's arrival ring.
export function proximity(point,guide) {
  if (!point) return 0;
  const rows=guide.tracking?[guide.featured()]:guide.rows;
  let closest=500;
  for (const row of rows) closest=Math.min(closest,metres(point,reportedArea(row)));
  return Math.min(1,(500-closest)/435);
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
  const master=gain(0,ctx.destination), bells=gain(0,master);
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
    filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=leaves?1.4:.75;
    const wind=gain(level,master);
    source.connect(filter).connect(wind);
    const swell=(hz,depth,param)=>{
      const wave=ctx.createOscillator();wave.frequency.value=hz;
      wave.connect(gain(depth,param));wave.start();
    };
    swell(.083,level*.38,wind.gain);
    swell(leaves ? .47 : .139,level*.23,wind.gain);
    if (leaves) {
      swell(3.7,level*.19,wind.gain);
      swell(7.13,level*.13,wind.gain);
    }
    swell(leaves ? .23 : .057,frequency*.35,filter.frequency);
    source.start(0,Math.random()*5);
  }
  breeze(360,.19,.87,false);
  breeze(3300,.042,1.04,true);

  const scale=[523.25,587.33,659.25,783.99,880,1046.5];
  let last=-1, next=0, previous=0;
  function ring(now,near) {
    const count=near>.76?3:near>.38?2:1;
    last=(last+1+Math.floor(Math.random()*3))%scale.length;
    for (let i=0;i<count;i++) {
      const frequency=scale[(last+i*2)%scale.length];
      const start=now+.04+i*(.36+Math.random()*.15);
      // Slightly inharmonic partials, with the bright attack dying away first.
      for (const [ratio,level,decay] of [[1,.15,4.6],[2.01,.033,2.1],[2.73,.016,.8],[4.15,.008,.35]]) {
        const tone=ctx.createOscillator(), envelope=gain(0,bells);
        tone.frequency.value=frequency*ratio;
        envelope.gain.setValueAtTime(0,start);
        envelope.gain.linearRampToValueAtTime(level/(1+i*.4),start+.018);
        envelope.gain.exponentialRampToValueAtTime(.00001,start+decay);
        tone.connect(envelope);tone.start(start);tone.stop(start+decay+.01);
      }
    }
  }
  function update(near) {
    const now=ctx.currentTime;
    if (near!==previous) {
      const level=near ? .16+.84*near : 0;
      bells.gain.setTargetAtTime(level,now,near && previous ? .25 : .045);
      if (!previous || (near>=.75 && previous<.75)) next=Math.min(next,now+.6);
      previous=near;
    }
    if (near && now>=next) {
      ring(now,near);
      next=now+3.8+(1-near)*5+Math.random()*1.6;
    }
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
    const point=currentPoint();
    const near=proximity(point,guide);
    mix.update(near);
    const text=!point?'Wind · waiting for GPS':near?'Wind + chimes':guide.rows.length?'Wind · no blip within 500 m':'Wind · no local records';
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
