---
layout: page
title: demo
permalink: /demo/
description: Interactive tools from my research that you can try in your browser.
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

</div>
