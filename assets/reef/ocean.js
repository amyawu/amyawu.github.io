(() => {
  'use strict';

  // One travelling surface drives the divider, reflected strokes and buoyancy.
  function waterline(nav, ocean, reduced) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    line.setAttribute('class', 'sea-line');
    line.setAttribute('aria-hidden', 'true');
    line.setAttribute('focusable', 'false');
    line.innerHTML = '<path class="sea-sky"/><path class="sea-crest"/><path class="sea-reading" pathLength="1"/>';
    nav.append(line);
    const [sky, crest, reading] = line.children;
    const spray = document.createElementNS(line.namespaceURI, 'g');
    spray.setAttribute('class', 'sea-spray');
    line.append(spray);
    const ripples = ocean.querySelectorAll('.hab-shimmer path');
    const labels = [];
    let time = 0, last = 0, frame = 0, width = 0, gutter = 0, surfaceY = 0;
    const impulses = [], drops = [];
    let previousPoint, lastCrossing = -Infinity;

    function disturb(x, force) {
      if (impulses.length >= 10) impulses.shift();
      impulses.push({x, force, at: time});
    }

    // Use the same coordinates and clock as the visible crest. Interpolate
    // across skipped pointer samples so a quick stroke lands at the waterline.
    function cross(event) {
      if (!frame || !event.isPrimary || event.pointerType === 'touch' || event.buttons) {
        previousPoint = null;
        return;
      }
      const x = event.clientX, y = event.clientY, stamp = event.timeStamp;
      const start = previousPoint;
      previousPoint = {x, y, stamp, id: event.pointerId};
      if (!start || start.id !== event.pointerId || (x === start.x && y === start.y) || time - lastCrossing < .09) return;
      if (Math.min(y, start.y) > surfaceY + 9 || Math.max(y, start.y) < surfaceY - 9) return;
      const from = start.y - surfaceY - elevation(start.x, time);
      const to = y - surfaceY - elevation(x, time);
      if ((from < 0) === (to < 0)) return;
      // Bisect long diagonal strokes against the curved surface, not a chord.
      let low = 0, high = 1;
      while ((high - low) * Math.abs(x - start.x) > 1) {
        const mid = (low + high) / 2;
        const distance = start.y + mid * (y - start.y) - surfaceY - elevation(start.x + mid * (x - start.x), time);
        if ((distance < 0) === (from < 0)) low = mid;
        else high = mid;
      }
      const hit = start.x + (x - start.x) * (low + high) / 2;
      const dt = Math.max(8, stamp - start.stamp);
      const speed = Math.min(1, Math.abs(y - start.y) / dt / 1.15);
      const drift = Math.max(-65, Math.min(65, (x - start.x) * 260 / dt));
      const entering = to >= 0;
      lastCrossing = time;
      disturb(hit, (entering ? 1 : -1) * (3.8 + 4 * speed));
      const count = (entering ? 2 : 3) + Math.round(3 * speed);
      for (let i = 0; i < count && drops.length < 15; i++) {
        const sign = i % 2 ? 1 : -1;
        const node = document.createElementNS(line.namespaceURI, 'ellipse');
        spray.append(node);
        drops.push({node, at: time, x: hit + sign * (2 + Math.random() * 5), y: elevation(hit, time),
          vx: drift + sign * (24 + Math.random() * 60),
          vy: (entering ? 98 : 125) + 46 * speed + Math.random() * 46,
          radius: 1.2 + Math.random() * 1.45});
      }
    }
    window.addEventListener('pointermove', cross, {passive: true});
    for (const type of ['pointerleave', 'pointercancel', 'pointerdown']) {
      document.documentElement.addEventListener(type, () => { previousPoint = null; });
    }
    window.addEventListener('blur', () => { previousPoint = null; });

    function drawDrops() {
      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i];
        const age = time - drop.at;
        const x = drop.x + age * drop.vx;
        const y = drop.y - age * drop.vy + 530 * age * age;
        const vy = 1060 * age - drop.vy;
        if (vy > 0 && y >= elevation(x, time)) {
          disturb(x, drop.radius * .62);
          drop.node.remove();
          drops.splice(i, 1);
          continue;
        }
        const stretch = 1 + Math.abs(vy) / 560;
        drop.node.setAttribute('rx', drop.radius / stretch);
        drop.node.setAttribute('ry', drop.radius * stretch);
        drop.node.setAttribute('transform', `translate(${x} ${9 + y}) rotate(${-Math.atan2(drop.vx, vy) * 180 / Math.PI})`);
      }
    }
    for (const link of nav.querySelectorAll('a.nav-link, a.navbar-brand.title')) {
      const word = document.createElement('span');
      word.className = 'sea-word';
      word.append(...link.childNodes);
      link.append(word);
      const label = {link, word};
      labels.push(label);
      const ripple = () => {
        if (frame) disturb(label.x, 2.4);
      };
      link.addEventListener('pointerenter', ripple);
      link.addEventListener('focus', ripple);
    }

    // Long swells travel faster than ripples. A brief wave packet spreads in
    // both directions from a link, decaying rather than restarting the swell.
    function elevation(x, t) {
      let y = 2.4 * Math.sin(x * .014 - t * .83) + 1.25 * Math.sin(x * .031 + t * 1.21)
            + .55 * Math.sin(x * .068 - t * 1.81);
      for (const pulse of impulses) {
        const age = t - pulse.at;
        if (age < 0) continue;
        const r = Math.abs(x - pulse.x) - 115 * age;
        if (Math.abs(r) > 125) continue;
        y += pulse.force * Math.cos(r * .089) * Math.exp(-age * 2.25 - r * r / 2200) * Math.min(1, age * 18);
      }
      return Math.max(-8, Math.min(8, y));
    }
    function draw(moving) {
      while (impulses.length && time - impulses[0].at > 2.6) impulses.shift();
      drawDrops();
      let d = '';
      for (let x = 0; x <= width + 6; x += 6) {
        d += `${x ? 'L' : 'M'}${x} ${(9 + elevation(x, time)).toFixed(2)}`;
      }
      sky.setAttribute('d', `${d}L${width + 6} 0H0Z`);
      crest.setAttribute('d', d);
      reading.setAttribute('d', d);
      for (const {word, x} of labels) {
        const lift = elevation(x, time) * .46;
        const tilt = (elevation(x + 18, time) - elevation(x - 18, time)) * .23;
        word.style.transform = moving ? `translateY(${lift.toFixed(2)}px) rotate(${tilt.toFixed(2)}deg)` : '';
      }
      // Short, broken reflections recede in perspective below the crest.
      ripples.forEach((path, side) => {
        let strokes = '';
        for (let row = 0; row < 3; row++) {
          const start = [0, 24, 4][row], end = [226, 177, 114][row];
          for (let u = start; u < end; u += 4) {
            const x = (side ? width : 0) + (side ? -1 : 1) * u * gutter / 240;
            const y = 12 + row * 16 + elevation(x, time - row * .62) * 1.45
                    + 2.4 * Math.sin(u * .095 + time * 1.4 + row * 3);
            strokes += `${u === start ? 'M' : 'L'}${u} ${y.toFixed(2)}`;
          }
        }
        path.setAttribute('d', strokes);
      });
    }
    function tick(now) {
      if (now - last >= 32) {
        time += Math.min(80, now - last) / 1000;
        last = now;
        draw(true);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      const moving = !document.hidden && !reduced.matches && !ocean.hidden && width >= 1080 &&
        !ocean.classList.contains('is-static') && !forced.matches;
      cancelAnimationFrame(frame);
      frame = 0;
      previousPoint = null;
      if (!moving) {
        lastCrossing = -Infinity;
        impulses.length = drops.length = 0;
        spray.replaceChildren();
      }
      draw(moving);
      if (moving) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }
    function resize(w, g) {
      width = w; gutter = g;
      surfaceY = line.getBoundingClientRect().top + 9;
      for (const label of labels) {
        const rect = label.link.getBoundingClientRect();
        label.x = rect.left + rect.width / 2;
      }
      sync();
    }
    const forced = matchMedia('(forced-colors: active)');
    forced.addEventListener('change', () => resize(width, gutter));
    reduced.addEventListener('change', sync);
    document.fonts.ready.then(() => resize(width, gutter));
    return {resize, sync, progress: fraction => reading.setAttribute('stroke-dasharray', `${fraction} 1`)};
  }

  // Temporary impulses layer over the existing sway and ascent, without moving hit boxes.
  function currents(ocean, reduced) {
    const active = new Map();
    const layers = Array.from(ocean.querySelectorAll('.hab-far, .hab-reef'), reef => {
      const plants = reef.querySelectorAll('g');
      if (reef.classList.contains('hab-far')) return {reef, plants};
      const floor = reef.querySelector(':scope > path');
      const length = floor.getTotalLength();
      return {reef, plants,
        bed: Array.from({length: 48}, (_, i) => floor.getPointAtLength(length * i / 47))};
    });
    let start, end, frame, lastDust = 0, margin = 0;
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      start = end = null;
      for (const animation of active.values()) animation.cancel();
      active.clear();
      ocean.querySelectorAll('.sea-silt').forEach(grain => grain.remove());
    }
    function animate(node, frames, duration) {
      const animation = node.animate(frames, {duration, easing: 'ease-out'});
      active.set(node, animation);
      animation.onfinish = () => {
        active.delete(node);
        if (node.classList.contains('sea-silt')) node.remove();
      };
    }
    function sweep(now) {
      frame = 0;
      const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
      const length = Math.hypot(dx, dy);
      const power = Math.min(1, length / Math.max(12, end.timeStamp - start.timeStamp));
      const {clientX: x, clientY: y} = start;
      start = end;
      if (!length) return;
      // Distance to the whole stroke, so a quick pass cannot skip a thin stem.
      function distance(cx, cy) {
        const t = Math.max(0, Math.min(1, ((cx-x)*dx + (cy-y)*dy) / (length*length)));
        return Math.hypot(cx-x-t*dx, cy-y-t*dy);
      }
      const push = (dx || dy) > 0 ? 1 : -1;
      for (const {reef, plants, bed} of layers) {
        const r = reef.getBoundingClientRect();
        if (Math.max(y, y + dy) < r.top || Math.max(x, x + dx) < r.left || Math.min(x, x + dx) > r.right) continue;
        for (const plant of plants) {
          if (active.has(plant)) continue;
          const b = plant.getBoundingClientRect();
          const near = [0.16, .34, .5, .7, .88].some(t => distance(b.left + b.width / 2, b.top + b.height * t) < Math.max(18, b.width * .52));
          if (near) {
            const angle = push * (3 + power * 7);
            animate(plant, {rotate: ['0deg', `${angle}deg`, `${-angle * .32}deg`, `${angle * .1}deg`, '0deg']}, 1150);
          }
        }
        if (!bed || now - lastDust < 105 || y + Math.max(0, dy) < r.top + .75 * r.height) continue;
        const p = bed.find(p => distance(r.left + p.x * r.width / 240, r.top + p.y * r.height / 320) < 10);
        if (!p) continue;
        lastDust = now;
        for (let i = 0; i < 4; i++) {
          const grain = document.createElementNS(reef.namespaceURI, 'circle');
          grain.setAttribute('class', 'sea-silt');
          grain.setAttribute('cx', p.x + Math.random() * 14 - 7);
          grain.setAttribute('cy', p.y);
          grain.setAttribute('r', .7 + Math.random() * 1.1);
          reef.append(grain);
          const drift = push * (6 + Math.random() * 23);
          animate(grain, {translate: ['0px 0px', `${drift / 2}px -${9 + Math.random() * 26}px`, `${drift}px 2px`],
            opacity: [.85, .5, 0]}, 650 + Math.random() * 550);
        }
      }
    }
    window.addEventListener('pointermove', e => {
      if (!e.isPrimary || e.buttons || e.pointerType === 'touch' || ocean.hidden || reduced.matches ||
          ocean.classList.contains('is-static') || innerWidth < 1080 || document.hidden) {
        start = null;
        cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      if (!start || start.pointerId !== e.pointerId || e.timeStamp - start.timeStamp > 180) start = e;
      end = e;
      if (Math.min(start.clientX, e.clientX) > margin && Math.max(start.clientX, e.clientX) < innerWidth - margin) {
        start = e;
        return;
      }
      const bubble = e.target.closest('.sea-bubble');
      if (bubble && !bubble.matches(':focus,.sea-held,.sea-pressed')) {
        const face = bubble.firstElementChild;
        if (!active.has(face)) {
          const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
          const scale = 8 / Math.max(8, Math.hypot(dx, dy));
          if (dx || dy) animate(face, {translate: ['0px 0px', `${dx*scale}px ${dy*scale}px`, `${-dx*scale*.25}px ${-dy*scale*.25}px`, '0px 0px']}, 640);
        }
      }
      if (!frame) frame = requestAnimationFrame(sweep);
    }, {passive: true});
    reduced.addEventListener('change', clear);
    document.addEventListener('visibilitychange', clear);
    document.documentElement.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
    return {clear, resize(gutter) { margin = gutter + 24; clear(); }};
  }

  function mount() {
    const ocean = document.getElementById('ocean');
    const links = ocean?.querySelector('#sea-links')?.content;
    if (!links || ocean.querySelector('.sea-rail')) return;

    const root = document.documentElement;
    const container = document.querySelector('body > .container');
    const navbar = document.querySelector('header .navbar, body > .navbar');
    const footer = document.querySelector('body > footer, footer');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const pause = ocean.querySelector('.sea-motion');
    const surface = navbar && waterline(navbar, ocean, reduced);
    const current = currents(ocean, reduced);
    function setStill(still) {
      if (still) current.clear();
      ocean.classList.toggle('is-static', still);
      pause.setAttribute('aria-pressed', String(still));
      pause.title = still ? 'Resume underwater motion' : 'Pause underwater motion';
    }
    try { setStill(localStorage.getItem('ocean-still') === 'yes'); } catch { setStill(false); }
    pause.addEventListener('click', () => {
      const still = !ocean.classList.contains('is-static');
      setStill(still);
      surface?.sync();
      try { localStorage.setItem('ocean-still', still ? 'yes' : 'no'); } catch { /* Optional preference. */ }
    });
    const colors = ['#c16429', '#b64170', '#00a762', '#3b5bdb', '#7152b0'];
    const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
    const px = n => `${n}px`;
    const make = (tag, name, parent) => {
      const node = document.createElement(tag);
      node.className = name;
      parent.append(node);
      return node;
    };
    const status = make('span', 'sea-status', ocean);
    status.setAttribute('role', 'status');
    status.setAttribute('aria-atomic', 'true');
    const rails = ['left', 'right'].map(side => ({
      node: make('div', `sea-rail sea-rail-${side}`, ocean),
      bubbles: [], stars: []
    }));
    const tip = make('span', 'sea-tip', ocean);
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    let shown, pending, navigating = false;

    function positionTip() {
      if (!shown) return;
      const { node, rail } = shown;
      if (!node.offsetWidth) return hideTip();
      const box = node.getBoundingClientRect();
      const bounds = rail.node.getBoundingClientRect();
      const width = Math.min(bounds.width, 236);
      tip.style.width = px(width);
      tip.style.left = px(bounds.left - ocean.getBoundingClientRect().left + (bounds.width - width) / 2);
      const y = box.top - bounds.top;
      const height = tip.offsetHeight;
      const below = y + box.height + 6;
      const above = y - height - 6;
      tip.style.top = px(clamp(below + height <= bounds.height ? below : above, 0, bounds.height - height));
    }

    function hideTip() {
      tip.hidden = true;
      shown = null;
    }

    function showTip(item) {
      shown = item;
      tip.textContent = item.message || item.label;
      tip.hidden = false;
      positionTip();
    }

    function describe(item) {
      const { node, count, goal, label } = item;
      const left = goal - count;
      item.message = left ? `${label} · ${left} ${count ? 'more ' : ''}${left === 1 ? 'press' : 'presses'} to open` : `Opening ${label}`;
      node.setAttribute('aria-label', item.message);
      node.style.setProperty('--charge', count / goal);
      if (shown === item) showTip(item);
    }

    function reset() {
      if (!pending) return;
      pending.count = 0;
      pending.node.classList.remove('sea-popping', 'sea-held');
      describe(pending);
      pending = null;
      status.textContent = '';
    }

    function press(item) {
      if (navigating) return;
      if (pending !== item) reset();
      pending = item;
      item.node.classList.add('sea-held');
      if (!reduced.matches && !ocean.classList.contains('is-static')) {
        item.node.querySelector('.sea-pearl').animate?.({scale:['1 1','.91 1.08','1.05 .96','1 1']}, 310);
      }
      item.count++;
      describe(item);
      showTip(item);
      status.textContent = item.message;
      if (item.count < item.goal) return;

      navigating = true;
      item.node.classList.add('sea-popping');
      // Dispatch the supplied link in this document, not the inert template document.
      const link = document.importNode(item.source, false);
      const follow = () => {
        link.click();
        if (link.hasAttribute('data-cv') && link.pathname === location.pathname) {
          navigating = false;
          reset();
          hideTip();
        }
      };
      if (reduced.matches || ocean.classList.contains('is-static') || link.target) follow();
      else setTimeout(follow, 165);
    }

    function bind(item) {
      const { node } = item;
      node.addEventListener('focus', () => showTip(item));
      node.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'touch') showTip(item);
      });
      node.addEventListener('pointerleave', () => {
        if (shown === item && !node.matches(':focus')) hideTip();
      });
      node.addEventListener('blur', () => {
        if (shown === item) hideTip();
        if (pending === item && !navigating) reset();
      });
    }

    // Sample once per visit, never while scrolling or focusing a control.
    function scatter(selector) {
      const items = Array.from(links.querySelectorAll(selector));
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    }
    const position = () => ({
      order: Math.random(), phase: Math.random(), speed: Math.random(),
      candidates: Array.from({length: 28}, () => [Math.random(), Math.random()])
    });
    scatter('a[data-demo][href], a[data-cv][href]').forEach((source, i) => {
      const rail = rails[i % 2];
      const node = make('button', 'sea-bubble', rail.node);
      node.type = 'button';
      const face = make('span', 'sea-pearl', node);
      face.setAttribute('aria-hidden', 'true');
      const copy = source.cloneNode(true);
      const glyph = copy.querySelector('svg, img');
      if (glyph) face.append(glyph);
      const label = copy.textContent.trim() + (source.hasAttribute('data-cv') ? ' · CV' : '');
      if (!glyph) face.textContent = label.slice(0, 2);
      const item = { node, rail, source, label, count: 0, goal: 2 + Math.floor(Math.random() * 4),
        ...position(), size: 44 + Math.random() * 11, sway: Math.random() * 2 - 1 };
      rail.bubbles.push(item);
      describe(item);
      bind(item);
      // Touch browsers can defer :active until after a finger has lifted.
      node.addEventListener('pointerdown', e => {
        if (e.isPrimary && e.button === 0) node.classList.add('sea-pressed');
      });
      const release = () => node.classList.remove('sea-pressed');
      node.addEventListener('pointerup', release);
      node.addEventListener('pointercancel', release);
      node.addEventListener('pointerleave', release);
      node.addEventListener('keydown', e => {
        if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      });
      node.addEventListener('click', () => press(item));
    });

    scatter('a[data-paper][href]').forEach((source, i) => {
      const rail = rails[(i + 1) % 2];
      const node = document.importNode(source, false);
      node.classList.add('sea-star');
      const label = source.textContent.trim();
      node.setAttribute('aria-label', label);
      node.style.setProperty('--spark', colors[i % colors.length]);
      node.style.setProperty('--period', `${4.8 + Math.random() * 4}s`);
      node.style.setProperty('--offset', `${-Math.random() * 9}s`);
      rail.node.append(node);
      const item = { node, label, rail, size: 44, ...position() };
      rail.stars.push(item);
      bind(item);
    });

    window.addEventListener('pageshow', e => {
      if (!e.persisted) return;
      navigating = false;
      reset();
      hideTip();
    });
    document.addEventListener('pointerdown', e => {
      if (pending && !pending.node.contains(e.target) && !navigating) reset();
      if (shown && !shown.node.contains(e.target)) hideTip();
    }, { passive: true });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      hideTip();
      if (!navigating) reset();
    });

    // Reserve each entire ascent, not just the bubble's initial circle. Stars and
    // bubbles share the same water, even when one animation stops on focus.
    function arrange(items, width, height, scale) {
      const paths = [];
      for (const item of items) {
        const size = Math.min(width, item.size);
        const rise = item.source ? Math.min(height - size, height * scale * (.65 + item.speed * .35)) : 0;
        const sway = item.source ? Math.min((width - size) / 2, 15) * item.sway : 0;
        const w = size + 2 * Math.abs(sway), h = size + rise;
        let spot;
        for (const [u, v] of item.candidates) {
          const x = (width - w) * u, y = (height - h) * v;
          if (paths.every(p => x > p.x + p.w + 8 || x + w + 8 < p.x ||
                               y > p.y + p.h + 8 || y + h + 8 < p.y)) {
            spot = {item, x, y, w, h, size, rise, sway};
            break;
          }
        }
        if (!spot) return null;
        paths.push(spot);
      }
      return paths;
    }

    function place(rail, side, width, height) {
      const room = height - (side ? 88 : 56);
      const all = [...rail.bubbles, ...rail.stars];
      all.forEach(({node}) => { node.hidden = true; });
      if (width < 44 || room < 112) return;
      let paths;
      for (const scale of [.43, .29, .17, .08]) {
        paths = arrange(all, width, room, scale);
        if (paths) break;
      }
      // In tight margins mix the two kinds vertically; keep at least 44px per
      // control. The ordinary links are always available in the main content.
      if (!paths) {
        const n = Math.min(all.length, Math.floor(room / 56));
        const count = Math.ceil(n * rail.bubbles.length / all.length);
        const items = [...rail.bubbles.slice(0, count), ...rail.stars.slice(0, n - count)];
        const step = room / items.length;
        paths = items.sort((a,b) => a.order - b.order).map((item,i) => {
          const size = Math.min(item.size, width, step - 8);
          const rise = item.source ? (step - size - 6) * .85 : 0;
          const [u,v] = item.candidates[0];
          return {item, size, x: (width - size) * u, y: i * step + (step - size - rise - 6) * v,
                  w: size, h: size + rise, rise, sway: 0};
        });
      }
      const fishY = height * (side ? .45 : .31);
      let fishClear = true;
      for (const {item, x, y, w, h, size, rise, sway} of paths) {
        const {node} = item;
        node.hidden = false;
        const left = x + Math.abs(sway);
        node.style.left = px(side ? width - size - left : left);
        node.style.top = px(12 + y + rise);
        if (x < width * .82 && x + w > width * .58 && y < fishY + 24 &&
            y + h > fishY - 36 - height * .03) fishClear = false;
        if (!item.source) continue;
        // Aim for 3–5 px/s, with a slow minimum cycle in cramped gutters.
        const period = Math.max(12, rise / (3 + 2 * item.speed));
        node.style.setProperty('--drift', `${6 + item.phase * 4}s`);
        node.style.width = node.style.height = px(size);
        node.style.setProperty('--rise', px(-rise));
        node.style.setProperty('--sway', px(sway));
        node.style.setProperty('--period', `${period}s`);
        node.style.setProperty('--offset', `${-period * item.phase}s`);
      }
      ocean.querySelectorAll('.hab-fish')[side].style.visibility = fishClear ? '' : 'hidden';
    }

    let frame, previous = '';
    function measure() {
      frame = 0;
      const w = root.clientWidth, h = root.clientHeight;
      const box = container?.getBoundingClientRect();
      const gutter = Math.max(0, Math.min((w - 930) / 2 - 20,
        box?.width ? Math.min(box.left, w - box.right) - 4 : Infinity));
      const top = clamp(navbar?.getBoundingClientRect().bottom || 0, 0, h);
      const bottom = footer?.offsetHeight ? clamp(h - footer.getBoundingClientRect().top, 0, h - top) : 0;
      const range = root.scrollHeight - h;
      const depth = range > 1 ? clamp(window.scrollY / range, 0, 1) : .32;
      ocean.style.setProperty('--depth', depth.toFixed(4));
      surface?.progress(range > 1 ? depth : 0);
      ocean.hidden = gutter < 44 || h - top - bottom < 185;
      const geometry = [w, gutter, top, bottom, h].join(':');
      if (geometry === previous) return;
      previous = geometry;
      ocean.style.setProperty('--gutter', px(gutter));
      ocean.style.setProperty('--sea-top', px(top));
      ocean.style.setProperty('--sea-bottom', px(bottom));
      current.resize(gutter);
      surface?.resize(w, gutter);
      rails.forEach((rail, i) => place(rail, i, gutter, h - top - bottom));
      positionTip();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    function visibility() {
      ocean.classList.toggle('is-paused', document.hidden);
      surface?.sync();
      if (!document.hidden) schedule();
    }
    // Set the hit boxes before the resized frame paints, not one frame later.
    const observer = new ResizeObserver(measure);
    [root, document.body, navbar, footer, container].forEach(el => el && observer.observe(el));
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', schedule, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    ocean.classList.toggle('is-paused', document.hidden);
    measure();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
