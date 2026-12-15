---
layout: page
title: demo
permalink: /demo/
description: Pop a bubble to open a project.
nav: true
nav_order: 4
search: false
---

<style>
  .demos { max-width: 760px; }
  .demo-card {
    border: 1px solid var(--global-divider-color);
    border-radius: 8px;
    background-color: var(--global-card-bg-color);
    padding: 1.1rem 1.25rem 1.2rem;
    margin-bottom: 1rem;
    transition: border-color 0.2s ease;
  }
  .demo-card:hover { border-color: var(--global-theme-color); }
  .demo-card .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.3rem 1rem;
  }
  .demo-card h3 { font-size: 1.15rem; font-weight: 600; margin: 0; }
  .demo-card .meta {
    color: var(--global-theme-color);
    font-weight: 500;
    font-size: 0.82rem;
    white-space: nowrap;
  }
  .demo-card h3 .expansion { display: block; font-size: 0.85rem; font-weight: 300; margin-top: 0.15rem; }
  .demo-card h3 .expansion b { color: var(--global-theme-color); font-weight: 700; }
  .demo-card p { font-weight: 300; margin: 0.6rem 0 0; }
  .demo-card ul { font-weight: 300; margin: 0.5rem 0 0; padding-left: 1.2rem; }
  .demo-card .actions { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: center; margin-top: 0.9rem; }
  .demo-card .btn-open {
    display: inline-block;
    background-color: var(--global-theme-color);
    color: #fff !important;
    font-weight: 600;
    padding: 0.45rem 1rem;
    border-radius: 6px;
    text-decoration: none;
  }
  .demo-card .btn-open:hover { filter: brightness(1.08); text-decoration: none; }
</style>

<style>
.demo-shelf {
  display: grid; grid-template-columns: repeat(5, minmax(0,1fr));
  row-gap: 1rem; margin: 1.5rem 0 2.5rem; padding: 0 1%;
  --size: clamp(86px, 12vw, 130px);
}
.demo-shelf .slot {
  position: relative; display: grid; justify-items: center; align-content: end;
  color: var(--global-text-color); text-align: center; text-decoration: none;
  padding-top: 2rem; outline-offset: 3px;
}
.demo-shelf .slot:hover strong, .demo-shelf .slot:focus-visible strong { text-decoration: underline; }
.demo-shelf .orb {
  position: relative; display: grid; place-items: center; width: var(--size); height: var(--size);
  color: var(--ink); margin-bottom: 38px; animation: shelf-drift 4s ease-in-out infinite alternate;
}
.demo-shelf .slot:nth-child(even) .orb { animation-delay: -3s; }
.demo-shelf .slot:nth-child(3) .orb { animation-delay: -1.5s; }
.demo-shelf .orb::before {
  content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1px solid currentColor;
  background: radial-gradient(ellipse 9% 5% at 28% 17%, white 40%, transparent 100%),
    radial-gradient(circle at 38% 28%, transparent 39%, currentColor 115%);
  box-shadow: inset 0 -3px 6px currentColor, 0 3px 9px #0001;
  opacity: .36; transition: opacity .2s, transform .2s;
}
.demo-shelf .slot:is(:hover,:focus-visible) .orb::before { opacity: .6; transform: scale(1.055); }
.demo-shelf svg { width: 68%; height: 68%; overflow: visible; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.demo-shelf .plank {
  width: calc(100% + 1px); height: 13px; position: relative; border-top: 4px solid #e5c49b;
  background: repeating-linear-gradient(177deg,#0000 0 3px,#65321118 4px 5px),#bc895e;
  box-shadow: inset 0 -2px #805437, 0 7px 8px -4px #30160940;
}
.demo-shelf .plank::before { content:''; position:absolute; bottom: 9px; left: 26%; width: 48%; height: 6px; border-radius: 50%; background: #39271530; filter: blur(2px); }
.demo-shelf strong { margin: 1rem 0 .25rem; font-size: .96rem; }
.demo-shelf small { font-size: .8rem; line-height: 1.35; padding: 0 .25rem; min-height: 2.7em; }
.demo-shelf .burst, .demo-shelf .impact { position: absolute; opacity: 0; pointer-events:none; }
.demo-shelf .burst { inset: -12%; border-radius: 50%; background: repeating-conic-gradient(currentColor 0deg 3deg,transparent 3deg 30deg); mask-image: radial-gradient(transparent 54%,black 55% 64%,transparent 65%); }
.demo-shelf .impact { width: 100%; height: 30px; bottom: 9px; left: 0; color: var(--ink); }
.demo-shelf .popped .orb { animation-play-state: paused; }
.demo-shelf .popped .orb::before { animation: shelf-pop .18s ease-out forwards; }
@keyframes shelf-drift { to { transform: translateY(-16px); } }
@keyframes shelf-pop { to { opacity:0; transform:scale(1.22); } }
@media (max-width: 720px) {
  .demo-shelf { grid-template-columns: repeat(6,minmax(0,1fr)); --size: min(25vw,115px); }
  .demo-shelf .slot { grid-column: span 2; }
  .demo-shelf .slot:nth-child(n+4) { grid-column: span 3; }
  .demo-shelf strong { font-size: .84rem; }
}
@media (prefers-reduced-motion: reduce) {
  .demo-shelf .orb, .demo-shelf .orb::before { animation:none; transition:none; }
}
</style>

<nav class="demo-shelf" aria-label="Launch a demo">
  <a class="slot" style="--ink:#c16429" href="https://amyawu.github.io/als-language-model-evaluation/">
    <span class="orb" aria-hidden="true"><span class="burst"></span>
      <svg class="mark" viewBox="0 0 48 48" style="transform-origin:bottom center"><defs><clipPath id="EMU-top"><path d="M0 0H48V11L0 31Z"/></clipPath><clipPath id="EMU-base"><path d="M0 37L48 17V48H0Z"/></clipPath></defs>
        <g clip-path="url(#EMU-top)"><path d="M15 35Q19 23 14 17L4 15L13 10Q17 3 25 6L29 3L28 8L34 7L30 12Q33 17 27 22L28 32"/><circle cx="19" cy="11" r="1.7" fill="currentColor" stroke="none"/></g>
        <g clip-path="url(#EMU-base)"><path d="M8 18H41V43H8ZM14 36H22M14 30H20M26 32L30 36L37 27"/></g>
        <path d="M2 33L46 15" stroke-width="2"/></svg>
    </span>
    <span class="plank" aria-hidden="true"><svg class="impact" viewBox="0 0 120 30"><path d="M30 26L14 22M35 20L25 9M90 26L106 22M85 20L95 9"/></svg></span>
    <strong>EMU</strong><small>Evaluate language models</small>
  </a>
  <a class="slot" style="--ink:#b64170" href="https://tokenprobe.cs.columbia.edu/">
    <span class="orb" aria-hidden="true"><span class="burst"></span>
      <svg class="mark" viewBox="0 0 48 48" style="transform-origin:bottom center"><circle cx="20" cy="20" r="15"/><path d="M31 31L43 43M13 25V21M20 25V13M27 25V17"/></svg>
    </span>
    <span class="plank" aria-hidden="true"><svg class="impact" viewBox="0 0 120 30"><path d="M30 26L14 22M35 20L25 9M90 26L106 22M85 20L95 9"/></svg></span>
    <strong>TokenProbe</strong><small>Watch token probabilities</small>
  </a>
  <a class="slot" style="--ink:#00a762" href="{{ '/assets/html/magpie/' | relative_url }}">
    <span class="orb" aria-hidden="true"><span class="burst"></span>
      <svg class="mark" viewBox="0 0 48 48" style="transform-origin:bottom center"><defs><clipPath id="MAGPIE-top"><path d="M0 0H48V11L0 31Z"/></clipPath><clipPath id="MAGPIE-base"><path d="M0 37L48 17V48H0Z"/></clipPath></defs>
        <g clip-path="url(#MAGPIE-top)"><path d="M4.5 15.8 L9.6 12.6 C11 8.8, 16.8 8.2, 19 11.8 C21 15, 24 16.6, 28 19 L44 32.6 L42.4 36.4 L30 28.6 C27 32.2, 20.2 33.2, 15.6 28.6 C12.6 25.6, 11.6 20.6, 10.4 18.2 Z" />
  <path d="M19 19.6 C23 22.2, 27 23.6, 31 25.2" />
  <path d="M15.8 23.4 C18 27, 22 28.2, 26.4 27.2" />
  <path d="M19.4 32.6 L18.4 39.4 M23.6 33 L24 39.4 M13 39.6 L30.6 39.6" />
  <circle cx="12.6" cy="13.4" r="1.7" fill="currentColor" stroke="none" /></g>
        <g clip-path="url(#MAGPIE-base)"><path d="M11 17V29A14 14 0 0 0 39 29V14H31V29A6 6 0 0 1 19 29V17ZM31 24H39M11 29H19"/></g>
        <path d="M2 33L46 15" stroke-width="2"/></svg>
    </span>
    <span class="plank" aria-hidden="true"><svg class="impact" viewBox="0 0 120 30"><path d="M30 26L14 22M35 20L25 9M90 26L106 22M85 20L95 9"/></svg></span>
    <strong>MAGPIE</strong><small>Simulate magnets</small>
  </a>
  <a class="slot" style="--ink:#3b5bdb" href="{{ '/assets/html/dove/' | relative_url }}">
    <span class="orb" aria-hidden="true"><span class="burst"></span>
      <svg class="mark" viewBox="0 0 48 48" style="transform-origin:bottom center"><defs><clipPath id="DOVE-top"><path d="M0 0H48V11L0 31Z"/></clipPath><clipPath id="DOVE-base"><path d="M0 37L48 17V48H0Z"/></clipPath></defs>
        <g clip-path="url(#DOVE-top)"><path d="M22 46 C 17.5 41, 14.6 36, 15 30.5 C 15.4 25.6, 17.4 21.6, 19.8 18.6 L 13.4 16.6 L 19.8 14.2 C 20.6 9.2, 24.6 6.2, 29 7 C 33.6 7.8, 35.6 12.4, 34.2 17 C 33 20.8, 33.8 25, 36.4 29.4 C 38.8 33.6, 40.2 39, 40.2 46"/><path d="M14.2 17.2 C 11.2 18.6, 8.2 21, 5.8 24.4" stroke-width="2"/><g fill="currentColor" stroke-width="1"><path d="M11.4 18.4 C 10.2 16.4, 10.8 14.4, 13.2 13.6 C 13.8 15.8, 13.2 17.4, 11.4 18.4 Z"/><path d="M9 20.6 C 7 20.4, 5.8 18.8, 6.2 16.8 C 8.2 17.2, 9.2 18.6, 9 20.6 Z"/><path d="M7.4 22.4 C 7.6 24.4, 6.6 26, 4.6 26.6 C 4.2 24.6, 5.2 23, 7.4 22.4 Z"/></g><circle cx="26.4" cy="13.4" r="2" fill="currentColor" stroke="none"/></g>
        <g clip-path="url(#DOVE-base)"><path d="M9 42V18H34L41 25V42ZM34 18V25H41M15 37L24 31L34 36"/><g fill="currentColor"><circle cx="15" cy="37" r="1.6"/><circle cx="24" cy="31" r="1.6"/><circle cx="34" cy="36" r="1.6"/></g></g>
        <path d="M2 33L46 15" stroke-width="2"/></svg>
    </span>
    <span class="plank" aria-hidden="true"><svg class="impact" viewBox="0 0 120 30"><path d="M30 26L14 22M35 20L25 9M90 26L106 22M85 20L95 9"/></svg></span>
    <strong>DOVE</strong><small>Map research papers</small>
  </a>
  <a class="slot" style="--ink:#7152b0" href="{{ '/assets/html/iris/' | relative_url }}">
    <span class="orb" aria-hidden="true"><span class="burst"></span>
      <svg class="mark" viewBox="0 0 48 48" style="transform-origin:bottom center"><defs><clipPath id="IRIS-top"><path d="M0 0H48V11L0 31Z"/></clipPath><clipPath id="IRIS-base"><path d="M0 37L48 17V48H0Z"/></clipPath></defs>
        <g clip-path="url(#IRIS-top)"><path d="M10 9C14 1 26 3 28 12C29 17 35 19 37 28L43 44L27 31C16 32 9 26 11 16"/>
  <path d="M10 9Q2 11 6 21Q7 16 14 14Q14 11 10 9ZM16 19Q26 16 34 29Q23 28 16 19ZM18 30L16 35M12 35H26"/>
  <circle cx="18.5" cy="10.5" r="1.8" fill="currentColor" stroke="none"/></g>
        <g clip-path="url(#IRIS-base)"><path d="M4 20Q14 17 24 23Q34 17 44 20V41Q34 38 24 44Q14 38 4 41ZM24 23V44M10 35L18 36"/><path d="M31 36Q30 27 39 26Q39 33 31 34Z" stroke-width="2.1"/></g>
        <path d="M2 33L46 15" stroke-width="2"/></svg>
    </span>
    <span class="plank" aria-hidden="true"><svg class="impact" viewBox="0 0 120 30"><path d="M30 26L14 22M35 20L25 9M90 26L106 22M85 20L95 9"/></svg></span>
    <strong>IRIS</strong><small>Keep a field journal</small>
  </a>
</nav>

<script>
(() => {
  const shelf = document.querySelector('.demo-shelf');
  let active, timer;
  function reset() {
    clearTimeout(timer);
    if (!active) return;
    active.querySelectorAll('svg, .burst').forEach(el => el.getAnimations().forEach(a => a.cancel()));
    active.classList.remove('popped');
    active = null;
  }
  window.addEventListener('pagehide', () => clearTimeout(timer));
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  shelf.addEventListener('click', event => {
    const slot = event.target.closest('a');
    if (!slot || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    if (active) return;
    active = slot;
    timer = setTimeout(() => location.assign(slot.href), 730);
    slot.classList.add('popped');
    const icon = slot.querySelector('.mark');
    const drop = slot.querySelector('.plank').getBoundingClientRect().top - icon.getBoundingClientRect().bottom;
    slot.querySelector('.burst').animate({opacity:[0,1,0], transform:['scale(.8)','scale(1.2)']}, 245);
    icon.animate([
      {transform:'none', easing:'ease-in'},
      {transform:`translateY(${drop}px)`, offset:.64},
      {transform:`translateY(${drop}px) scale(1.12,.82)`, offset:.7, easing:'ease-out'},
      {transform:`translateY(${drop-10}px) rotate(-4deg)`, offset:.84, easing:'ease-in'},
      {transform:`translateY(${drop}px)`}
    ], {duration:600, fill:'forwards'});
    slot.querySelector('.impact').animate({opacity:[0,1,0], transform:['scale(.55)','scale(1.1)']}, {delay:375,duration:260});
  });
})();
</script>

<details>
<summary>Project notes, paper &amp; code</summary>
<div class="demos">

<div class="demo-card">
  <div class="head">
    <h3>EMU <span class="expansion">languag<b>E</b> <b>M</b>odel eval<b>U</b>ation</span></h3>
    <span class="meta">IPAC&rsquo;26 · MOP6321</span>
  </div>
  <p>Can a language model turn an operator&rsquo;s request, like &ldquo;what&rsquo;s the vacuum pressure in arc 3?&rdquo;, into the exact control-system channel name? Try the two benchmark tasks from my paper with your own model:</p>
  <ul>
    <li><strong>PV name prediction:</strong> the model names the channel(s) for a query, with or without hints.</li>
    <li><strong>Token graph reconstruction:</strong> the model works out how naming pieces fit together, drawn as a graph.</li>
  </ul>
  <p>It runs entirely in your browser with your own API key (OpenAI, Anthropic, Google, Mistral and more) and keeps a history of your results. It comes with a made-up example dataset, or you can load your own.</p>
  <div class="actions">
    <a class="btn-open" href="https://amyawu.github.io/als-language-model-evaluation/">Open EMU</a>
    <a href="https://indico.jacow.org/event/95/contributions/12471/attachments/1330/8600/MOP6321_edited_version.pdf">Paper</a>
    <a href="https://github.com/amyawu/als-language-model-evaluation">Code</a>
  </div>
</div>

<div class="demo-card">
  <div class="head">
    <h3>TokenProbe <span class="expansion">Visualizing LLM learning in real time</span></h3>
    <span class="meta">Columbia University · 2024</span>
  </div>
  <p>Watch a language model learn from the examples in its prompt. TokenProbe shows how the model&rsquo;s token probabilities shift, example by example, as it picks up a pattern in context.</p>
  <p>Built in Dr. Vishal Misra&rsquo;s DNA Lab at Columbia with Charlie Kerfoot, Rashfique Rahman and Andrew Tang, as part of the Amazon Summer Undergraduate Research Experience (SURE).</p>
  <div class="actions">
    <a class="btn-open" href="https://tokenprobe.cs.columbia.edu/">Open TokenProbe</a>
  </div>
</div>

<div class="demo-card">
  <div class="head">
    <h3>MAGPIE <span class="expansion"><b>MAG</b>netostatic <b>P</b>lacement &amp; <b>I</b>nteraction <b>E</b>ngine</span></h3>
    <span class="meta">Runs in your browser</span>
  </div>
  <p>Design a made-up accelerator magnet (a dipole, quadrupole or sextupole) and follow it through the steps of a real magnet simulation:</p>
  <ul>
    <li><strong>CAD model:</strong> a 3D model of the iron and coils that you can rotate.</li>
    <li><strong>Mesh:</strong> the cross-section cut into a grid the solver can work with.</li>
    <li><strong>Solve:</strong> Amp&egrave;re&rsquo;s law for the magnetic field, including iron that saturates.</li>
    <li><strong>Field:</strong> flux lines, field strength and field quality (harmonics).</li>
  </ul>
  <p>Change the gap, poles, coils or current and the whole chain re-runs in a second or two.</p>
  <div class="actions">
    <a class="btn-open" href="{{ '/assets/html/magpie/' | relative_url }}">Open MAGPIE</a>
  </div>
</div>

<div class="demo-card">
  <div class="head">
    <h3>DOVE <span class="expansion"><b>D</b>ocument, <b>O</b>rganize, <b>V</b>isualize, <b>E</b>xplore</span></h3>
    <span class="meta">Runs in your browser</span>
  </div>
  <p>A quick way to map a new field from the papers you read. Add a paper and DOVE draws how it connects to the rest, grouped into themes:</p>
  <ul>
    <li><strong>Add papers</strong> by DOI (details and references fill in automatically), by dropping in a PDF, or by hand.</li>
    <li><strong>Pull out a paper&rsquo;s references:</strong> drop a PDF and each reference becomes a ball you can drag onto a theme. A log flags duplicates.</li>
    <li><strong>Copy a crash course:</strong> any paper gives a title, one-line summary and bullet points you can edit and copy.</li>
  </ul>
  <p>Nothing is stored: no account, no cookies, and your notes disappear when you close the tab unless you download them as Markdown files.</p>
  <div class="actions">
    <a class="btn-open" href="{{ '/assets/html/dove/' | relative_url }}">Open DOVE</a>
  </div>
</div>

<div class="demo-card">
  <div class="head">
    <h3>IRIS <span class="expansion"><b>I</b>dentify, <b>R</b>ecord, <b>I</b>llustrate, <b>S</b>ow</span></h3>
    <span class="meta">Runs in your browser</span>
  </div>
  <p>Explore nearby plant records or wander through Kew Gardens without GPS. Sketch a specimen, grow your drawing, and press colored petals in a personal field journal. Progress stays in this browser.</p>
  <div class="actions">
    <a class="btn-open" href="{{ '/assets/html/iris/' | relative_url }}">Open IRIS</a>
  </div>
</div>

</div>

</details>
