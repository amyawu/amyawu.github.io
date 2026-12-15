/* DOVE front end. Runs the same on GitHub Pages ("static": everything in memory, nothing stored,
 * no cookies) and under `python dove.py serve` ("local": notes saved as .md files in vault/).
 */
(() => {
  'use strict';

  // ------------------------------------------------------------------ helpers
  const $ = (s) => document.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return n;
  };
  const slug = (s, max = 60) => (String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, '')) || 'untitled';
  const truncate = (s, n) => { s = String(s || ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const normDoi = (d) => String(d || '').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:/i, '').toLowerCase();
  const DOI_RE = /\b(10\.\d{4,9}\/[^\s"<>,;]+[^\s"<>,;.)\]])/i;
  const PALETTE = ['#4c6ef5', '#12b886', '#f59f00', '#e64980', '#7950f2', '#15aabf', '#fd7e14', '#82c91e', '#be4bdb', '#228be6', '#fa5252', '#20c997', '#fab005', '#5c7cfa', '#868e96'];
  const ACCENT = '#3b5bdb';
  const STANCE = { supports: '#15803d', critical: '#b91c1c', challenges: '#b91c1c', steelman: '#d97706' };

  // ------------------------------------------------------------------ state (memory only)
  const S = {
    mode: 'static',          // 'local' when served by dove.py
    vault: { title: 'DOVE', subtitle: '', themes: [], claims: [] },
    notes: new Map(),        // id -> note
    texts: new Map(),        // id -> extracted PDF text (static mode, this tab only)
    pdfs: new Map(),         // id -> [{name, bytes}] (static mode, for the .zip)
    hidden: new Set(),       // hidden themes
    query: '',
    onlyNotes: false,
    showClaims: true,
    selected: null,
    dirty: false,
    llm: { url: 'http://127.0.0.1:8080', model: '', models: [], ok: false },
  };
  let cy = null;
  let editing = null;        // note id being edited, or null for new

  // ------------------------------------------------------------------ boot
  async function boot() {
    try {
      const r = await fetch('api/vault', { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
        const d = await r.json();
        if (d.open === false) { S.mode = 'local'; return showPicker(d); }   // never auto-open a vault
        S.mode = 'local';
        S.root = d.root || '';
        load(d);
        S.llm.models = d.llm?.models || [];
        S.llm.model = S.llm.models[0] || '';
        S.llm.ok = S.llm.models.length > 0;
        return start();
      }
    } catch (_) { /* not local */ }
    try {
      const r = await fetch('vault/bundle.json', { cache: 'no-store' });
      if (r.ok) { load(await r.json()); return start(); }
    } catch (_) { /* no bundle */ }
    try {
      const r = await fetch('vault/vault.json', { cache: 'no-store' });
      if (r.ok) S.vault = { ...S.vault, ...(await r.json()) };
    } catch (_) { /* empty */ }
    start();
  }

  function load(d) {
    S.vault = { ...S.vault, ...(d.vault || {}) };
    S.notes = new Map((d.notes || []).map((n) => [n.id, normalise(n)]));
  }

  function normalise(n) {
    for (const f of ['tags', 'refs', 'links', 'claims', 'pdfs', 'keypoints']) n[f] = Array.isArray(n[f]) ? n[f] : (n[f] ? [n[f]] : []);
    for (const f of ['title', 'authors', 'year', 'venue', 'doi', 'theme', 'status', 'summary', 'abstract', 'notes']) n[f] = n[f] == null ? '' : String(n[f]);
    return n;
  }

  function start() {
    $('#term').hidden = false;
    document.title = S.vault.title ? `${S.vault.title} · DOVE` : 'DOVE';
    $('#vaultTitle').textContent = S.vault.title || 'Untitled vault';
    $('#vaultSubtitle').textContent = S.vault.subtitle || '';
    const b = $('#modeBanner');
    b.hidden = false;
    if (S.mode === 'local') {
      b.className = 'banner local';
      b.textContent = `Saved locally as .md files in ${S.root || 'your vault folder'} · nothing is published`;
    } else {
      b.className = 'banner static';
      b.textContent = 'Browser-only: nothing is saved and no cookies are used. Download a .zip from the ⋯ menu to keep your notes.';
    }
    bindUI();
    rebuild();
    const id = decodeURIComponent((location.hash.match(/n=([^&]+)/) || [])[1] || '');
    if (id && S.notes.has(id)) select(id);
  }

  // ------------------------------------------------------------------ graph model
  function themeColor(label) {
    const t = S.vault.themes.find((x) => x.label === label);
    if (t && t.color) return t.color;
    const labels = allThemes();
    return PALETTE[Math.max(0, labels.indexOf(label)) % PALETTE.length];
  }
  function allThemes() {
    const seen = S.vault.themes.map((t) => t.label);
    for (const n of S.notes.values()) if (n.theme && !seen.includes(n.theme)) seen.push(n.theme);
    if ([...S.notes.values()].some((n) => !n.theme)) seen.push('');
    return seen;
  }

  function resolver() {
    const byDoi = new Map(); const byOa = new Map(); const byKey = new Map();
    for (const n of S.notes.values()) {
      if (n.doi) byDoi.set(normDoi(n.doi), n.id);
      if (n.openalex) byOa.set(String(n.openalex).replace(/^https?:\/\/openalex\.org\//, '').toUpperCase(), n.id);
      if (n.key) byKey.set(String(n.key), n.id);
    }
    return (ref) => {
      const r = String(ref || '').trim();
      if (!r) return null;
      if (S.notes.has(r)) return r;
      if (/^w\d+$/i.test(r.replace(/^(openalex:|https?:\/\/openalex\.org\/)/i, ''))) return byOa.get(r.replace(/^(openalex:|https?:\/\/openalex\.org\/)/i, '').toUpperCase()) || null;
      if (/10\.\d{4,9}\//.test(r)) return byDoi.get(normDoi(r.replace(/^doi:/i, ''))) || null;
      return byKey.get(r) || (S.notes.has(slug(r, 80)) ? slug(r, 80) : null);
    };
  }

  const WIKI = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;
  function edges() {
    const res = resolver();
    const out = []; const seen = new Set();
    const add = (s, t, type, extra = {}) => {
      if (!t || s === t) return;
      const k = `${s}|${t}|${type}|${extra.stance || ''}`;
      if (seen.has(k)) return;
      seen.add(k); out.push({ source: s, target: t, type, ...extra });
    };
    for (const n of S.notes.values()) {
      n.refs.forEach((r) => add(n.id, res(r), 'cites'));
      n.links.forEach((r) => add(n.id, res(r), 'link'));
      for (const txt of [n.summary, n.notes, n.keypoints.join('\n')]) for (const m of String(txt).matchAll(WIKI)) add(n.id, res(m[1].trim()), 'link');
      for (const c of n.claims) {
        const [cid, stance = 'supports'] = String(c).split(':');
        if (S.vault.claims.some((x) => x.id === cid)) add(n.id, `claim:${cid}`, 'claim', { stance });
      }
    }
    return out;
  }

  function visible(n) {
    if (S.hidden.has(n.theme || '')) return false;
    if (S.onlyNotes && !(n.notes || n.keypoints.length || n.summary)) return false;
    return true;
  }
  function matches(n, q) {
    if (!q) return true;
    const hay = [n.id, n.title, n.authors, n.year, n.venue, n.theme, n.tags.join(' '), n.summary, n.keypoints.join(' '), n.notes, n.abstract].join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }

  function shortLabel(n) {
    const a = String(n.authors || '').split(/,|;| and /)[0].trim().split(/\s+/).pop();
    if (a && n.year) return `${a} ${n.year}`;
    return truncate(n.title || n.id, 28);
  }

  // Deterministic layout: one cluster per theme, notes on a sunflower spiral inside it.
  let ZONES = new Map();       // theme -> {x, y, r}: drop targets
  function layoutPositions(nodes) {
    const groups = new Map();
    S.vault.themes.forEach((t) => { if (!S.hidden.has(t.label)) groups.set(t.label, []); });   // empty themes are drop targets too
    nodes.forEach((n) => { const k = n.theme || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); });
    const keys = [...groups.keys()].sort((a, b) => allThemes().indexOf(a) - allThemes().indexOf(b));
    const radii = keys.map((k) => 45 + 22 * Math.sqrt(groups.get(k).length));
    const ring = Math.max(250, radii.reduce((s, r) => s + r * 2.2, 0) / (2 * Math.PI));
    const pos = new Map(); const centers = new Map();
    keys.forEach((k, i) => {
      const ang = (2 * Math.PI * i) / keys.length - Math.PI / 2;
      const cx = keys.length === 1 ? 0 : ring * Math.cos(ang); const cyy = keys.length === 1 ? 0 : ring * Math.sin(ang);
      centers.set(k, { x: cx, y: cyy, r: radii[i] });
      groups.get(k).sort((a, b) => String(a.year).localeCompare(String(b.year)) || a.id.localeCompare(b.id)).forEach((n, j) => {
        const rr = 22 * Math.sqrt(j + 0.5); const th = j * 2.39996;
        pos.set(n.id, { x: cx + rr * Math.cos(th), y: cyy + rr * Math.sin(th) });
      });
    });
    ZONES = centers;
    return { pos, centers };
  }

  function rebuild(keepView = false) {
    const ns = [...S.notes.values()].filter(visible);
    const ids = new Set(ns.map((n) => n.id));
    const E = edges().filter((e) => ids.has(e.source) && (ids.has(e.target) || (e.type === 'claim' && S.showClaims)));
    const deg = new Map();
    E.forEach((e) => { if (e.type === 'cites') deg.set(e.target, (deg.get(e.target) || 0) + 1); });
    const { pos, centers } = layoutPositions(ns);
    const els = [];
    ns.forEach((n) => els.push({ group: 'nodes', position: pos.get(n.id), data: {
      id: n.id, label: shortLabel(n), color: themeColor(n.theme || ''), size: 12 + 6 * Math.sqrt(deg.get(n.id) || 0),
      mine: (n.notes || n.keypoints.length) ? 1 : 0, kind: n.type === 'topic' ? 'topic' : n.type === 'reference' ? 'ref' : 'pub', key: n.tags.includes('key') || n.status === 'key' ? 1 : 0,
    } }));
    if (S.showClaims) S.vault.claims.forEach((c, i) => {
      const a = (2 * Math.PI * i) / Math.max(1, S.vault.claims.length);
      els.push({ group: 'nodes', position: { x: 90 * Math.cos(a), y: 90 * Math.sin(a) }, data: { id: `claim:${c.id}`, label: `${c.id}: ${truncate(c.label, 40)}`, kind: 'claim', color: '#111', size: 34 } });
    });
    centers.forEach((c, k) => {
      els.push({ group: 'nodes', position: { x: c.x, y: c.y }, data: { id: `__z_${k}`, kind: 'zone', color: k ? themeColor(k) : '#8b949e', size: 2 * c.r + 24 }, selectable: false, grabbable: false });
      els.push({ group: 'nodes', position: { x: c.x, y: c.y - c.r - 26 }, data: { id: `__t_${k}`, label: k || 'Inbox (unsorted): drag balls onto a theme', kind: 'tlabel' }, selectable: false, grabbable: false });
    });
    E.forEach((e, i) => els.push({ group: 'edges', data: { id: `e${i}`, source: e.source, target: e.target, type: e.type, color: e.type === 'claim' ? (STANCE[e.stance] || '#888') : '' } }));

    const view = cy && keepView ? { zoom: cy.zoom(), pan: { ...cy.pan() } } : null;
    if (!cy) cy = cytoscape({ container: $('#cy'), elements: [], style: cyStyle(), layout: { name: 'preset' }, wheelSensitivity: 0.25, minZoom: 0.05, maxZoom: 4 });
    cy.elements().remove();
    cy.add(els);
    cy.layout({ name: 'preset' }).run();
    if (view) { cy.zoom(view.zoom); cy.pan(view.pan); } else cy.fit(cy.elements(), 30);
    if (!cy.__bound) {
      cy.on('tap', 'node', (ev) => { const id = ev.target.id(); if (id.startsWith('__')) return; select(id); });
      cy.on('dragfree', 'node[kind = "pub"], node[kind = "ref"], node[kind = "topic"]', (ev) => onDrop(ev.target.id(), ev.target.position()));
      cy.on('tap', (ev) => { if (ev.target === cy) clearSelection(); });
      cy.__bound = true;
    }
    $('#empty').hidden = S.notes.size > 0;
    renderThemes(); renderResults(); highlight(); renderInbox();
    if (S.selected) { if (S.notes.has(S.selected) || S.selected.startsWith('claim:')) renderDetails(S.selected); else clearSelection(); }
  }

  function cyStyle() {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const fg = dark ? '#d9dce1' : '#343a40';
    return [
      { selector: 'node', style: { 'background-color': 'data(color)', width: 'data(size)', height: 'data(size)', label: 'data(label)', 'font-size': 8, 'font-family': 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif', color: fg, 'text-valign': 'bottom', 'text-margin-y': 3, 'min-zoomed-font-size': 7, 'border-width': 0 } },
      { selector: 'node[mine = 1]', style: { 'border-width': 2.5, 'border-color': ACCENT, 'border-style': 'double' } },
      { selector: 'node[key = 1]', style: { 'border-width': 3, 'border-color': '#d4a017' } },
      { selector: 'node[kind = "topic"]', style: { shape: 'round-rectangle' } },
      { selector: 'node[kind = "ref"]', style: { 'background-opacity': 0.55, 'border-width': 1.5, 'border-color': 'data(color)' } },
      { selector: 'node[kind = "zone"]', style: { 'background-color': 'data(color)', 'background-opacity': 0.06, 'border-width': 1, 'border-style': 'dashed', 'border-color': 'data(color)', 'border-opacity': 0.5, label: '', events: 'no', 'z-index': 0, 'z-index-compare': 'manual' } },
      { selector: 'node[kind = "claim"]', style: { shape: 'diamond', 'font-weight': 'bold', 'font-size': 10, 'min-zoomed-font-size': 0, 'text-wrap': 'wrap', 'text-max-width': 140 } },
      { selector: 'node[kind = "tlabel"]', style: { 'background-opacity': 0, width: 1, height: 1, 'font-size': 16, 'font-weight': 'bold', color: dark ? '#9aa1ab' : '#6c757d', 'min-zoomed-font-size': 4, events: 'no', 'text-valign': 'center' } },
      { selector: 'edge', style: { width: 0.8, 'line-color': dark ? '#5c636e' : '#adb5bd', opacity: 0.45, 'curve-style': 'straight', 'target-arrow-shape': 'triangle', 'target-arrow-color': dark ? '#5c636e' : '#adb5bd', 'arrow-scale': 0.5 } },
      { selector: 'edge[type = "link"]', style: { 'line-color': ACCENT, 'target-arrow-color': ACCENT, width: 1.4, opacity: 0.8 } },
      { selector: 'edge[type = "claim"]', style: { 'line-color': 'data(color)', 'target-arrow-color': 'data(color)', width: 1.2, opacity: 0.55 } },
      { selector: '.faded', style: { opacity: 0.08, 'text-opacity': 0 } },
      { selector: 'node.hit', style: { 'border-width': 3, 'border-color': ACCENT, 'min-zoomed-font-size': 0 } },
      { selector: 'node:selected', style: { 'border-width': 4, 'border-color': ACCENT, 'min-zoomed-font-size': 0, 'font-size': 11, 'z-index': 99 } },
      { selector: 'edge.nb', style: { opacity: 1, width: 2 } },
    ];
  }

  function highlight() {
    if (!cy) return;
    cy.elements().removeClass('faded hit');
    if (!S.query) return;
    const hits = new Set([...S.notes.values()].filter((n) => visible(n) && matches(n, S.query)).map((n) => n.id));
    cy.nodes().forEach((nd) => { if (nd.data('kind') === 'tlabel' || nd.data('kind') === 'zone') return; if (hits.has(nd.id())) nd.addClass('hit'); else nd.addClass('faded'); });
    cy.edges().addClass('faded');
  }

  // ------------------------------------------------------------------ sidebar
  function renderThemes() {
    const ul = $('#themeList'); ul.textContent = '';
    const counts = new Map();
    for (const n of S.notes.values()) counts.set(n.theme || '', (counts.get(n.theme || '') || 0) + 1);
    allThemes().forEach((t) => {
      const cb = el('input', { type: 'checkbox', checked: !S.hidden.has(t) });
      cb.addEventListener('change', () => { cb.checked ? S.hidden.delete(t) : S.hidden.add(t); rebuild(); });
      ul.append(el('li', {}, el('label', {}, cb, el('span', { class: 'dot', style: `background:${themeColor(t)}` }), el('span', { text: t || 'Unsorted' }), el('span', { class: 'count', text: counts.get(t) || 0 }))));
    });
    $('#themeOptions').textContent = '';
    allThemes().filter(Boolean).forEach((t) => $('#themeOptions').append(el('option', { value: t })));
  }

  function renderResults() {
    const list = [...S.notes.values()].filter((n) => visible(n) && matches(n, S.query))
      .sort((a, b) => (b.notes || b.keypoints.length ? 1 : 0) - (a.notes || a.keypoints.length ? 1 : 0) || String(a.title).localeCompare(String(b.title)));
    $('#resultsTitle').textContent = S.query ? `Matches (${list.length})` : `Notes (${list.length})`;
    const ul = $('#results'); ul.textContent = '';
    list.slice(0, 200).forEach((n) => ul.append(el('li', { class: n.id === S.selected ? 'on' : '', onclick: () => select(n.id, true) },
      el('span', { class: 'dot', style: `background:${themeColor(n.theme || '')}` }), el('span', { text: truncate(n.title || n.id, 70) }), el('span', { class: 'muted small', text: n.year ? ` ${n.year}` : '' }))));
    if (list.length > 200) ul.append(el('li', { class: 'muted small', text: `…and ${list.length - 200} more; refine the search` }));
  }

  // ------------------------------------------------------------------ selection & details
  function select(id, center = false) {
    S.selected = id;
    history.replaceState(null, '', `#n=${encodeURIComponent(id)}`);
    if (cy) {
      cy.elements().unselect().removeClass('nb');
      const e = cy.getElementById(id);
      if (e.length) { e.select(); e.connectedEdges().addClass('nb'); if (center) cy.animate({ center: { eles: e }, zoom: Math.max(cy.zoom(), 1.2) }, { duration: 300 }); }
    }
    renderDetails(id); renderResults();
  }
  function clearSelection() {
    S.selected = null; history.replaceState(null, '', location.pathname + location.search);
    $('#details').hidden = true; if (cy) cy.elements().unselect().removeClass('nb'); renderResults();
  }

  function linkTo(id, text) {
    const n = S.notes.get(id);
    return el('a', { href: `#n=${encodeURIComponent(id)}`, onclick: (e) => { e.preventDefault(); select(id, true); }, text: text || (n ? truncate(n.title, 80) : id) });
  }
  function richText(text) { // plain text with [[wikilinks]] made clickable; never HTML
    const res = resolver(); const frag = document.createDocumentFragment(); let last = 0;
    for (const m of String(text).matchAll(WIKI)) {
      frag.append(text.slice(last, m.index));
      const id = res(m[1].trim());
      frag.append(id ? linkTo(id, m[2] || m[1]) : el('span', { class: 'broken', title: 'no such note yet', text: m[2] || m[1] }));
      last = m.index + m[0].length;
    }
    frag.append(String(text).slice(last));
    return frag;
  }

  function connections(id) {
    const E = edges();
    return {
      cites: E.filter((e) => e.source === id && e.type === 'cites' && S.notes.has(e.target)).map((e) => e.target),
      citedBy: E.filter((e) => e.target === id && e.type === 'cites').map((e) => e.source),
      links: [...new Set(E.filter((e) => e.type === 'link' && (e.source === id || e.target === id)).map((e) => (e.source === id ? e.target : e.source)))],
      claims: E.filter((e) => e.source === id && e.type === 'claim').map((e) => ({ id: e.target.slice(6), stance: e.stance })),
    };
  }

  function renderDetails(id) {
    const box = $('#detailsBody'); box.textContent = '';
    if (id.startsWith('claim:')) {
      const c = S.vault.claims.find((x) => `claim:${x.id}` === id);
      box.append(el('h3', { text: c ? `${c.id}: ${c.label}` : id }));
      const E = edges().filter((e) => e.target === id);
      for (const st of ['supports', 'critical', 'steelman']) {
        const ids = E.filter((e) => e.stance === st).map((e) => e.source);
        if (ids.length) box.append(el('h4', { style: `color:${STANCE[st]}`, text: `${st} (${ids.length})` }), el('ul', {}, ...ids.map((i) => el('li', {}, linkTo(i)))));
      }
      $('#details').hidden = false; return;
    }
    const n = S.notes.get(id); if (!n) return;
    box.append(el('h3', { text: n.title || n.id }));
    const meta = [n.authors, n.year, n.venue].filter(Boolean).join(' · ');
    if (meta) box.append(el('p', { class: 'meta', text: meta }));
    const badges = el('div', { class: 'badges' });
    if (n.theme) badges.append(el('span', { class: 'badge theme', style: `background:${themeColor(n.theme)}`, text: n.theme }));
    if (n.status) badges.append(el('span', { class: 'badge', text: n.status }));
    if (n.private) badges.append(el('span', { class: 'badge', text: 'private' }));
    if (n.grade) badges.append(el('span', { class: 'badge', text: `grade ${n.grade}` }));
    n.tags.forEach((t) => badges.append(el('span', { class: 'badge', text: `#${t}` })));
    box.append(badges);
    box.append(el('div', { class: 'row' },
      el('button', { class: 'btn', onclick: () => openEditor(n.id), text: 'Edit' }),
      n.doi ? el('a', { class: 'btn', href: `https://doi.org/${normDoi(n.doi)}`, target: '_blank', rel: 'noopener noreferrer', text: 'DOI ↗' }) : (n.url ? el('a', { class: 'btn', href: n.url, target: '_blank', rel: 'noopener noreferrer', text: 'Link ↗' }) : null),
      ...(S.mode === 'local' ? n.pdfs.map((p, i) => el('a', { class: 'btn', href: `api/pdf?id=${encodeURIComponent(n.id)}&i=${i}`, target: '_blank', rel: 'noopener', text: n.pdfs.length > 1 ? `PDF ${i + 1}` : 'PDF' })) : []),
      (S.mode === 'local' ? n.pdfs.length : S.texts.has(n.id)) ? el('button', { class: 'btn', title: "Pull this paper's reference list into the Inbox", onclick: () => extractFromNote(n.id), text: '⇣ References' }) : null,
      el('button', { class: 'btn danger', onclick: () => removeNote(n.id), text: 'Delete' })));

    // crash course: next to the graph, selectable text box + copy
    const cc = el('section', { class: 'crash' });
    const ta = el('textarea', { class: 'crash-text', rows: 12, spellcheck: 'true', 'aria-label': 'Crash-course notes (editable before copying)' });
    ta.value = crashCourse(n);
    const status = el('span', { class: 'muted small' });
    const edited = el('span', { class: 'crash-edited', hidden: true, text: 'edited' });
    ta.addEventListener('input', () => { edited.hidden = false; status.textContent = ''; });
    cc.append(el('h4', {}, 'Crash course ', edited), el('p', { class: 'muted small crash-hint', text: 'Edit freely, then copy. Edits here don’t change the note; Reset brings back the generated text.' }), ta, el('div', { class: 'row' },
      el('button', { class: 'btn primary', onclick: () => copyText(ta.value, status), text: 'Copy' }),
      el('button', { class: 'btn', onclick: () => { ta.focus(); ta.select(); }, text: 'Select all' }),
      el('button', { class: 'btn', title: 'Draft with your local model (runs on this computer)', onclick: () => llmDraft(n, ta, status), text: 'Draft with local LLM' }),
      el('button', { class: 'btn', title: 'Back to the version built from your notes', onclick: () => { ta.value = crashCourse(n); status.textContent = ''; edited.hidden = true; }, text: 'Reset' }),
      status));
    box.append(cc);

    if (n.summary) box.append(el('p', { class: 'summary' }, richText(n.summary)));
    if (n.keypoints.length) box.append(el('h4', { text: 'Key points' }), el('ul', {}, ...n.keypoints.map((k) => el('li', {}, richText(k)))));
    if (n.notes) box.append(el('h4', { text: 'Notes' }), el('div', { class: 'notes' }, richText(n.notes)));
    if (n.abstract) box.append(el('details', {}, el('summary', { text: 'Abstract' }), el('p', { class: 'abstract', text: n.abstract })));
    const c = connections(id);
    if (c.claims.length) box.append(el('h4', { text: 'Claims' }), el('ul', {}, ...c.claims.map((x) => el('li', {}, el('span', { style: `color:${STANCE[x.stance] || '#888'}`, text: `${x.stance} ` }), el('a', { href: '#', onclick: (e) => { e.preventDefault(); select(`claim:${x.id}`, true); }, text: x.id })))));
    for (const [k, title] of [['links', 'Linked notes'], ['cites', 'Cites (in this vault)'], ['citedBy', 'Cited by (in this vault)']]) {
      if (c[k].length) box.append(el('h4', { text: `${title} (${c[k].length})` }), el('ul', {}, ...c[k].slice(0, 60).map((i) => el('li', {}, linkTo(i)))));
    }
    const outside = n.refs.length - c.cites.length;
    if (outside > 0) box.append(el('p', { class: 'muted small', text: `${outside} more reference(s) not in this vault yet.` }));
    box.append(el('p', { class: 'muted small', text: `id: ${n.id}${n.path ? ` · ${n.path}` : ''} · link to it with [[${n.id}]]` }));
    $('#details').hidden = false; $('#details').scrollTop = 0;
  }

  // ------------------------------------------------------------------ crash course
  function sentences(text) {
    return String(text || '').replace(/\s+/g, ' ').match(/[^.!?]+(?:[.!?](?=\s|$)|$)/g)?.map((s) => s.trim()).filter((s) => s.length > 25) || [];
  }
  function authorsShort(a) {
    const parts = String(a || '').split(/\s*[,;]\s*|\s+and\s+/).filter(Boolean);
    return parts.length > 3 ? `${parts.slice(0, 2).join(', ')} et al.` : parts.join(', ');
  }
  function stripLinks(s) { return String(s).replace(WIKI, (_, a, b) => b || a); }

  function crashCourse(n) {
    const L = [`# ${n.title || n.id}`];
    const sub = [authorsShort(n.authors), n.year, n.venue].filter(Boolean).join(' · ');
    if (sub) L.push(`_${sub}_`);
    L.push('');
    const one = n.summary || sentences(n.abstract)[0];
    if (one) L.push(`**In one line:** ${stripLinks(one)}`, '');
    let pts = n.keypoints.map(stripLinks);
    if (!pts.length) pts = sentences(n.abstract).slice(n.summary ? 0 : 1, 5);
    if (!pts.length && n.notes) pts = n.notes.split('\n').map((l) => l.replace(/^[-*#\s]+/, '').trim()).filter((l) => l.length > 15).slice(0, 5).map(stripLinks);
    if (pts.length) L.push('**Key points**', ...pts.map((p) => `- ${p}`), '');
    const c = connections(n.id);
    const nm = (i) => { const x = S.notes.get(i); if (!x) return i; const sl = shortLabel(x); return sl === truncate(x.title || x.id, 28) ? truncate(x.title, 60) : `${sl}: ${truncate(x.title, 60)}`; };
    const conn = [];
    if (c.claims.length) conn.push(`- Claims: ${c.claims.map((x) => `${x.stance} ${x.id}`).join(', ')}`);
    if (c.links.length) conn.push(`- Related: ${c.links.slice(0, 5).map(nm).join('; ')}`);
    if (c.cites.length) conn.push(`- Builds on: ${c.cites.slice(0, 5).map(nm).join('; ')}`);
    if (c.citedBy.length) conn.push(`- Cited by: ${c.citedBy.slice(0, 5).map(nm).join('; ')}`);
    if (conn.length) L.push('**Connections**', ...conn, '');
    if (n.citation && !pts.length) L.push(`**Cited as:** ${n.citation}`, '');
    const src = n.doi ? `https://doi.org/${normDoi(n.doi)}` : n.url;
    if (src) L.push(`**Source:** ${src}`);
    if (!one && !pts.length && !n.citation) L.push('_(No summary, key points or abstract yet: click Edit to add some, or Draft with local LLM.)_');
    return L.join('\n').trim() + '\n';
  }

  async function copyText(text, status) {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied.';
    } catch (_) { // clipboard API blocked (e.g. non-secure context): fall back to selection copy
      const ta = el('textarea', { style: 'position:fixed;left:-9999px' }); ta.value = text; document.body.append(ta); ta.select();
      status.textContent = document.execCommand('copy') ? 'Copied.' : 'Copy blocked by the browser: use Select all, then Ctrl+C.';
      ta.remove();
    }
    setTimeout(() => { if (status.textContent === 'Copied.') status.textContent = ''; }, 2000);
  }

  // ------------------------------------------------------------------ local LLM
  const CRASH_PROMPT = `Write a crash-course note on ONE publication for a student skimming a new field.
Use only the material given. Output plain markdown in exactly this shape:

# <title>
<one-line subtitle: what it is, who, when>

- <4-7 bullets: the question, the approach, the key result with its numbers, the main limitation, why it matters>

Rules: no preamble, no closing remarks, no invented numbers or citations. If the material is thin, write fewer bullets.`;

  function material(n) {
    const parts = [`Title: ${n.title}`, `Authors: ${n.authors}`, `Year: ${n.year}`, `Venue: ${n.venue}`];
    if (n.summary) parts.push(`Summary:\n${n.summary}`);
    if (n.abstract) parts.push(`Abstract:\n${n.abstract}`);
    if (n.keypoints.length) parts.push(`Reader's key points:\n${n.keypoints.map((k) => `- ${k}`).join('\n')}`);
    if (n.notes) parts.push(`Notes:\n${n.notes}`);
    let t = S.texts.get(n.id) || '';
    if (t.length > 24000) t = `${t.slice(0, 16800)}\n[...]\n${t.slice(-7200)}`;
    if (t) parts.push(`Full text (may contain OCR errors):\n${t}`);
    return parts.join('\n\n');
  }

  // Static (Pages) mode: the browser talks straight to a model server on this computer (OpenAI-style API).
  function withRules(messages) {
    const rules = (S.vault.rules || '').trim();
    if (!rules) return messages;
    const head = `House rules (always follow):\n${rules}`;
    return messages[0]?.role === 'system'
      ? [{ role: 'system', content: `${head}\n\n${messages[0].content}` }, ...messages.slice(1)]
      : [{ role: 'system', content: head }, ...messages];
  }
  async function directChat(messages, json, temperature = 0.2) {
    const body = { model: S.llm.model, stream: false, temperature, messages: withRules(messages), chat_template_kwargs: { enable_thinking: false } };
    if (json) body.response_format = { type: 'json_object' };
    const r = await fetch(`${S.llm.url}/v1/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`model server HTTP ${r.status}`);
    return (await r.json()).choices?.[0]?.message?.content || '';
  }

  async function llmDraft(n, ta, status) {
    status.textContent = 'Drafting… (a local model can take 10–90 s)';
    try {
      let text, model;
      if (S.mode === 'local') {
        const r = await fetch('api/llm', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dove': '1' }, body: JSON.stringify({ note: n, model: S.llm.model }) });
        const d = await r.json(); if (d.error) throw new Error(d.error); ({ text, model } = d);
      } else {
        if (!S.llm.ok) { status.textContent = 'Connect a local model first (⚙ Settings).'; openSettings(); return; }
        text = await directChat([{ role: 'system', content: CRASH_PROMPT }, { role: 'user', content: material(n) }], false); model = S.llm.model;
      }
      ta.value = `${text.trim()}\n\n_(AI draft by ${model}: check it against the source.)_\n`;
      ta.dispatchEvent(new Event('input'));   // shows the 'edited' label
      status.textContent = 'Draft ready. Copy, or Reset to go back.';
    } catch (e) { status.textContent = `LLM failed: ${e.message}`; }
  }

  async function testLLM() {
    const st = $('#llmStatus'); const sel = $('#setModel');
    S.llm.url = $('#setLlmUrl').value.trim().replace(/\/+$/, '') || 'http://127.0.0.1:8080';
    st.textContent = 'Connecting…';
    try {
      let models;
      if (S.mode === 'local') { const d = await (await fetch('api/vault', { cache: 'no-store' })).json(); models = d.llm?.models || []; }
      else { const d = await (await fetch(`${S.llm.url}/v1/models`, { credentials: 'omit', referrerPolicy: 'no-referrer' })).json(); models = (d.data || []).map((m) => m.id.split(/[\\/]/).pop().replace(/\.gguf$/, '')).filter((m) => !/embed/i.test(m)); }
      S.llm.models = models; S.llm.ok = models.length > 0;
      sel.textContent = ''; models.forEach((m) => sel.append(el('option', { value: m, text: m })));
      if (models.includes(S.llm.model)) sel.value = S.llm.model; else S.llm.model = models[0] || '';
      st.textContent = models.length ? `Connected: ${models.join(', ')}` : 'No model server found. Start it with start_llm.cmd (see README: Local AI).';
    } catch (e) {
      S.llm.ok = false;
      st.textContent = S.mode === 'local' ? 'Could not reach the program.' : 'Could not reach a model server at that address. Is llama-server running?';
    }
  }

  // ------------------------------------------------------------------ editing
  function openEditor(id) {
    editing = id; const n = id ? S.notes.get(id) : null;
    const f = $('#editForm');
    f.reset();
    $('#editTitle').textContent = id ? 'Edit note' : (openEditor.topic ? 'New topic note' : 'Add publication');
    $('#addSources').hidden = !!id || openEditor.topic;
    $('#addStatus').textContent = ''; $('#doiInput').value = '';
    pendingPdf = null; pendingText = ''; pendingRefs = []; pendingOa = '';
    if (n) {
      for (const k of ['title', 'authors', 'year', 'venue', 'doi', 'theme', 'status', 'summary', 'notes', 'abstract']) f.elements[k].value = n[k] || '';
      f.elements.tags.value = n.tags.join(', ');
      f.elements.keypoints.value = n.keypoints.join('\n');
      f.elements.private.checked = !!n.private;
    }
    $('#editDlg').showModal();
  }

  let pendingPdf = null; let pendingText = ''; let pendingRefs = []; let pendingOa = '';

  async function saveEditor() {
    const f = $('#editForm');
    const v = (k) => f.elements[k].value.trim();
    const old = editing ? S.notes.get(editing) : null;
    const n = normalise({ ...(old || {}),
      type: old?.type || (openEditor.topic ? 'topic' : 'publication'),
      title: v('title'), authors: v('authors'), year: v('year'), venue: v('venue'), doi: normDoi(v('doi')) || '', theme: v('theme'), status: v('status'),
      tags: v('tags').split(',').map((t) => t.trim()).filter(Boolean), summary: v('summary'), notes: f.elements.notes.value.trim(), abstract: f.elements.abstract.value.trim(),
      keypoints: f.elements.keypoints.value.split('\n').map((l) => l.replace(/^[-*]\s+/, '').trim()).filter(Boolean),
      private: f.elements.private.checked || undefined,
    });
    if (!old) {
      n.refs = pendingRefs; if (pendingOa) n.openalex = pendingOa; n.added = new Date().toISOString().slice(0, 10);
      let id = slug(n.authors && n.year ? `${shortLabel(n)} ${n.title.split(/\s+/).slice(0, 3).join(' ')}` : n.title, 60); let i = 2; const base = id;
      while (S.notes.has(id)) id = `${base}-${i++}`;
      n.id = id;
    }
    if (n.theme && !S.vault.themes.some((t) => t.label === n.theme)) S.vault.themes.push({ label: n.theme, color: PALETTE[S.vault.themes.length % PALETTE.length] });
    try {
      if (S.mode === 'local') {
        if (pendingPdf) {
          const r = await fetch(`api/pdf?id=${encodeURIComponent(n.id)}&name=${encodeURIComponent(pendingPdf.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Dove': '1' }, body: pendingPdf.bytes });
          const d = await r.json(); if (d.pdf) n.pdfs = [...n.pdfs, d.pdf];
        }
        await api('PUT', 'api/vault', { themes: S.vault.themes });
        const saved = normalise(await api('PUT', 'api/note', n));
        if (old && saved.id !== old.id) S.notes.delete(old.id);
        S.notes.set(saved.id, saved);
      } else {
        S.notes.set(n.id, n); S.dirty = true;
        if (pendingPdf) { S.pdfs.set(n.id, [...(S.pdfs.get(n.id) || []), pendingPdf]); }
        if (pendingText) S.texts.set(n.id, pendingText);
      }
    } catch (e) { alert(`Save failed: ${e.message}`); return; }
    $('#editDlg').close(); rebuild(true); select(n.id, true);
  }

  async function api(method, url, body) {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'X-Dove': '1' }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(d.error || `HTTP ${r.status}`);
    return d;
  }

  async function removeNote(id) {
    const n = S.notes.get(id);
    if (!confirm(`Delete “${truncate(n.title, 80)}”?${S.mode === 'local' ? ' This deletes its .md file.' : ''}`)) return;
    if (S.mode === 'local') { try { await api('DELETE', `api/note?id=${encodeURIComponent(id)}`); } catch (e) { alert(e.message); return; } } else S.dirty = true;
    S.notes.delete(id); S.texts.delete(id); S.pdfs.delete(id); clearSelection(); rebuild(true);
  }

  // ------------------------------------------------------------------ add: DOI (OpenAlex) and PDF
  async function lookupDoi(doi) {
    const st = $('#addStatus'); doi = normDoi(doi);
    if (!/^10\.\d{4,9}\//.test(doi)) { st.textContent = 'That does not look like a DOI (10.xxxx/…).'; return; }
    st.textContent = `Looking up ${doi}…`;
    try {
      const r = await fetch(`https://api.openalex.org/works/doi:${encodeURIComponent(doi)}`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error(r.status === 404 ? 'not found in OpenAlex' : `HTTP ${r.status}`);
      const w = await r.json(); const f = $('#editForm');
      const set = (k, val) => { if (val && !f.elements[k].value) f.elements[k].value = val; };
      set('title', w.display_name || w.title);
      set('authors', (w.authorships || []).map((a) => a.author?.display_name).filter(Boolean).slice(0, 8).join(', ') + ((w.authorships || []).length > 8 ? ', et al.' : ''));
      set('year', w.publication_year ? String(w.publication_year) : '');
      set('venue', w.primary_location?.source?.display_name || '');
      set('doi', doi);
      set('theme', w.primary_topic?.subfield?.display_name || w.primary_topic?.field?.display_name || '');
      const inv = w.abstract_inverted_index;
      if (inv) { const words = []; for (const [word, idx] of Object.entries(inv)) idx.forEach((i) => { words[i] = word; }); set('abstract', words.join(' ')); if (f.elements.abstract.value) f.querySelector('details').open = true; }
      pendingRefs = (w.referenced_works || []).map((u) => u.replace('https://openalex.org/', ''));
      pendingOa = String(w.id || '').replace('https://openalex.org/', '');
      const inVault = pendingRefs.filter((x) => resolver()(x)).length;
      st.textContent = `Found. ${pendingRefs.length} references (${inVault} already in this vault).${inv ? '' : ' No abstract in OpenAlex.'}`;
    } catch (e) { st.textContent = `Lookup failed: ${e.message}. You can still fill the fields by hand.`; }
  }

  let pdfjs = null;
  async function readPdf(file) {
    const st = $('#addStatus');
    st.textContent = `Reading ${file.name}…`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    pendingPdf = { name: file.name, bytes };
    try {
      if (!pdfjs) { pdfjs = await import('./lib/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = 'assets/lib/pdfjs/pdf.worker.min.mjs'; }
      const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const tc = await (await doc.getPage(i)).getTextContent();
        pages.push(`=== page ${i} ===\n${tc.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('')}`);
      }
      pendingText = pages.join('\n');
      const meta = await doc.getMetadata().catch(() => ({}));
      const f = $('#editForm');
      const title = meta?.info?.Title && !/\.pdf$|untitled|microsoft word/i.test(meta.info.Title) ? meta.info.Title : '';
      if (title && !f.elements.title.value) f.elements.title.value = title.replace(/\s+-\s+[\w.-]+\.pdf$/i, '');
      const chars = pendingText.replace(/=== page \d+ ===/g, '').trim().length;
      const doi = (pendingText.slice(0, 20000).match(DOI_RE) || [])[1];
      if (doi) { $('#doiInput').value = doi; }
      st.textContent = chars < 200
        ? `${file.name}: ${doc.numPages} pages but no text layer (scanned or "Print to PDF").${S.mode === 'local' ? ' The local app will OCR it after you save.' : ' Run DOVE locally to OCR it.'}`
        : `${file.name}: ${doc.numPages} pages, ${chars.toLocaleString()} characters of text.${doi ? ` Found DOI ${doi}: click Look up.` : ''}`;
      if (!f.elements.title.value && chars >= 200) f.elements.title.value = pendingText.split('\n').map((l) => l.trim()).find((l) => l.length > 15 && !/^=== page/.test(l) && !/arxiv|proceedings|journal|vol\.|copyright/i.test(l)) || '';
    } catch (e) { st.textContent = `${file.name} attached, but its text couldn't be read here (${e.message}).`; }
  }

  // ------------------------------------------------------------------ .zip export (store-only, no dependencies)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(); const chunks = []; const central = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name); const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data; const crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      chunks.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, x) => s + x.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...chunks, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
  function fm(v) {
    const q = (s) => { s = String(s); return (s === '' || /[:#[\]{},"'\n]|^\s|\s$|^[-?!&*|>%@`]/.test(s) || s === 'true' || s === 'false' || s === 'null') ? JSON.stringify(s) : s; };
    return Array.isArray(v) ? `[${v.map(q).join(', ')}]` : (typeof v === 'boolean' ? String(v) : q(v));
  }
  const FIELDS = ['id', 'type', 'title', 'authors', 'year', 'venue', 'doi', 'url', 'openalex', 'theme', 'tags', 'status', 'refs', 'links', 'claims', 'pdfs', 'private', 'added'];
  function noteMd(n) {
    const keys = [...FIELDS.filter((k) => k in n), ...Object.keys(n).filter((k) => !FIELDS.includes(k) && !['summary', 'keypoints', 'abstract', 'notes', 'path'].includes(k)).sort()];
    const L = ['---'];
    for (const k of keys) { const v = n[k]; if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length && k !== 'tags')) continue; L.push(`${k}: ${fm(v)}`); }
    L.push('---', '');
    if (n.summary) L.push(n.summary.trim(), '');
    if (n.keypoints.length) L.push('## Key points', '', ...n.keypoints.map((k) => `- ${k}`), '');
    if (n.abstract) L.push('## Abstract', '', n.abstract.trim(), '');
    if (n.notes) L.push('## Notes', '', n.notes.trim(), '');
    return `${L.join('\n').trim()}\n`;
  }
  function downloadZip() {
    const root = slug(S.vault.title || 'vault');
    const files = [{ name: `${root}/vault.json`, data: `${JSON.stringify({ title: S.vault.title, subtitle: S.vault.subtitle, publish: false, themes: S.vault.themes, claims: S.vault.claims }, null, 2)}\n` },
      { name: `${root}/.gitignore`, data: '# Never commit or publish:\npapers/\n.dove/\nbundle.json\n' }];
    for (const n of S.notes.values()) {
      const pdfs = (S.pdfs.get(n.id) || []).map((p) => ({ name: `${root}/papers/${slug(p.name.replace(/\.pdf$/i, ''))}.pdf`, data: p.bytes }));
      const copy = { ...n }; delete copy.path;
      if (pdfs.length) copy.pdfs = [...n.pdfs, ...pdfs.map((p) => p.name.slice(root.length + 1))];
      files.push({ name: `${root}/notes/${n.theme ? slug(n.theme) : '_unsorted'}/${n.id}.md`, data: noteMd(normalise(copy)) }, ...pdfs);
    }
    files.push({ name: `${root}/README.md`, data: `# ${S.vault.title}\n\n${S.vault.subtitle || ''}\n\nNotes exported from DOVE on ${new Date().toISOString().slice(0, 10)}. This folder is a DOVE vault: each note is a markdown file in notes/<theme>/. Open it in Obsidian, or run \`python dove.py serve --vault <this folder>\` from the DOVE program.\n` });
    const a = el('a', { href: URL.createObjectURL(zip(files)), download: `${root}.zip` });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    S.dirty = false;
  }

  // ------------------------------------------------------------------ settings
  function openSettings() {
    $('#setTitle').value = S.vault.title || ''; $('#setSubtitle').value = S.vault.subtitle || ''; $('#setLlmUrl').value = S.llm.url;
    $('#setLlmUrl').closest('label').hidden = S.mode === 'local';
    $('#switchRow').hidden = S.mode !== 'local'; $('#vaultPath').textContent = S.root || '';
    $('#llmHelp').textContent = S.mode === 'local'
      ? 'The program talks to a model server on this computer (llama.cpp’s llama-server). Your text never leaves the machine.'
      : 'This page can use a model server running on your own computer (llama.cpp’s llama-server). Your text goes to it, not to any website.';
    $('#setRules').value = S.vault.rules || '';
    const sel = $('#setModel'); sel.textContent = ''; S.llm.models.forEach((m) => sel.append(el('option', { value: m, text: m }))); if (S.llm.model) sel.value = S.llm.model;
    $('#llmStatus').textContent = S.llm.ok ? `Connected: ${S.llm.models.length} model(s).` : '';
    $('#settingsDlg').showModal();
  }
  async function closeSettings() {
    S.llm.model = $('#setModel').value || S.llm.model;
    const rules = $('#setRules').value.trim();
    if (rules !== (S.vault.rules || '')) {
      S.vault.rules = rules;
      if (S.mode === 'local') { try { await api('PUT', 'api/vault', { rules }); } catch (e) { alert(e.message); } } else S.dirty = true;
    }
    const t = $('#setTitle').value.trim(); const s = $('#setSubtitle').value.trim();
    if (t !== S.vault.title || s !== S.vault.subtitle) {
      S.vault.title = t || 'DOVE'; S.vault.subtitle = s;
      if (S.mode === 'local') { try { await api('PUT', 'api/vault', { title: S.vault.title, subtitle: S.vault.subtitle }); } catch (e) { alert(e.message); } } else S.dirty = true;
      document.title = S.vault.title; $('#vaultTitle').textContent = S.vault.title; $('#vaultSubtitle').textContent = S.vault.subtitle;
    }
  }

  // ------------------------------------------------------------------ terminal-style log
  const LOG = [];
  function log(level, ...parts) {
    const ts = new Date().toTimeString().slice(0, 8);
    const sym = { info: '›', ok: '✓', warn: '⚠', err: '✗' }[level] || '›';
    const line = el('div', { class: `term-line ${level}` }, el('span', { class: 'ts', text: `${ts} ` }), el('span', { class: 'lv', text: `${sym} ` }));
    for (const p of parts) {
      if (p && p.id && S.notes.has(p.id)) line.append(linkTo(p.id, p.text || truncate(S.notes.get(p.id).title, 60)));
      else if (p && p.undo) line.append(' ', el('a', { href: '#', class: 'undo', text: '[undo]', onclick: (e) => { e.preventDefault(); p.undo(); e.target.remove(); } }));
      else if (p && p.nodeType) line.append(p);
      else line.append(String(p ?? ''));
    }
    const body = $('#termBody'); body.append(line); LOG.push(line);
    while (LOG.length > 500) LOG.shift().remove();
    body.scrollTop = body.scrollHeight;
    $('#term').classList.remove('collapsed'); $('#termToggle').textContent = 'Hide';
  }
  function renderInbox() {
    const n = [...S.notes.values()].filter((x) => !x.theme).length;
    $('#inboxInfo').textContent = n ? `${n} in Inbox` : 'Inbox empty';
    $('#autoSort').disabled = !n;
  }

  // ------------------------------------------------------------------ themes: drag to file, + theme
  function zoneAt(p) {
    let best = null;
    ZONES.forEach((z, k) => { const d = Math.hypot(p.x - z.x, p.y - z.y); if (d <= z.r + 30 && (!best || d < best.d)) best = { k, d }; });
    return best ? best.k : null;
  }
  function onDrop(id, p) {
    const n = S.notes.get(id); if (!n) return;
    let k = zoneAt(p);
    if (k === null) {
      const name = (prompt(`New theme for “${truncate(n.title, 60)}”:\n(Cancel to put it back)`) || '').trim();
      if (!name) { rebuild(true); return; }
      k = name;
    }
    if (k === (n.theme || '')) { rebuild(true); return; }
    setTheme([id], k, 'moved');
  }
  async function setTheme(ids, theme, how) {
    const before = ids.map((i) => [i, S.notes.get(i).theme || '', S.notes.get(i).status]);
    for (const i of ids) { const n = S.notes.get(i); n.theme = theme; if (theme && n.status === 'inbox') n.status = ''; n.tags = n.tags.filter((t) => t !== 'inbox' || !theme); }
    await ensureTheme(theme);
    await persist(ids.map((i) => S.notes.get(i)));
    rebuild(true);
    const undo = async () => {
      for (const [i, th, st] of before) { const n = S.notes.get(i); if (!n) continue; n.theme = th; n.status = st; if (!th && !n.tags.includes('inbox') && st === 'inbox') n.tags.push('inbox'); }
      await persist(before.map(([i]) => S.notes.get(i)).filter(Boolean)); rebuild(true); log('info', `undid: ${ids.length} note(s) back where they were`);
    };
    if (ids.length === 1) log('ok', `${how} `, { id: ids[0] }, ` → ${theme || 'Inbox'}`, { undo });
    else log('ok', `${how} ${ids.length} notes → ${theme || 'Inbox'}`, { undo });
  }
  async function ensureTheme(label) {
    if (!label || S.vault.themes.some((t) => t.label === label)) return;
    S.vault.themes.push({ label, color: PALETTE[S.vault.themes.length % PALETTE.length] });
    if (S.mode === 'local') { try { await api('PUT', 'api/vault', { themes: S.vault.themes }); } catch (e) { log('err', `couldn't save theme: ${e.message}`); } } else S.dirty = true;
    log('info', `new theme “${label}”`);
  }
  async function persist(notes) {
    if (!notes.length) return;
    if (S.mode === 'local') {
      try { (await api('PUT', 'api/notes', notes)).forEach((x) => S.notes.set(x.id, normalise(x))); } catch (e) { log('err', `save failed: ${e.message}`); }
    } else S.dirty = true;
  }
  async function addTheme() {
    const name = (prompt('Name of the new theme:') || '').trim();
    if (!name) return;
    if (S.vault.themes.some((t) => t.label === name)) { log('warn', `theme “${name}” already exists`); return; }
    await ensureTheme(name); rebuild(true);
  }

  // ------------------------------------------------------------------ references from a PDF
  function surnameOf(n) { return String(n.authors || '').split(/,|;| and /)[0].trim().split(/\s+/).pop() || ''; }
  function asRef(n) { return { title: n.title, year: String(n.year || ''), doi: normDoi(n.doi), surname: surnameOf(n) }; }
  function uniqueId(base) { let id = slug(base, 60); const b = id; let i = 2; while (S.notes.has(id)) id = `${b}-${i++}`; return id; }

  async function pdfjsText(bytes) {
    if (!pdfjs) { pdfjs = await import('./lib/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = 'assets/lib/pdfjs/pdf.worker.min.mjs'; }
    const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      pages.push(`=== page ${i} ===\n${tc.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('')}`);
    }
    const meta = await doc.getMetadata().catch(() => ({}));
    return { text: pages.join('\n'), pages: doc.numPages, title: meta?.info?.Title || '' };
  }

  async function waitForServerText(id) {
    for (;;) {
      const st = (await (await fetch(`api/job?id=${encodeURIComponent(id)}`)).json()).status;
      if (st === 'done') break;
      if (st.startsWith('error')) throw new Error(st);
      $('#inboxInfo').textContent = `OCR: ${st}…`;
      await new Promise((r) => setTimeout(r, 2000));
    }
    return (await (await fetch(`api/text?id=${encodeURIComponent(id)}`)).json()).text || '';
  }

  async function importRefsFromFile(file) {
    log('info', `reading ${file.name}…`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    let info;
    try { info = await pdfjsText(bytes); } catch (e) { log('err', `couldn't open ${file.name}: ${e.message}`); return; }
    let text = info.text;
    const doi = (text.slice(0, 20000).match(DOI_RE) || [])[1];
    const guessTitle = (info.title && !/\.pdf$|untitled|microsoft word/i.test(info.title) ? info.title.replace(/\s+-\s+[\w.-]+\.pdf$/i, '') : '') ||
      text.split('\n').map((l) => l.trim()).find((l) => l.length > 15 && !/^=== page|arxiv|proceedings|journal|copyright/i.test(l)) || file.name.replace(/\.pdf$/i, '');
    // the source paper: reuse a matching note, or create one
    let src = [...S.notes.values()].find((n) => (doi && normDoi(n.doi) === normDoi(doi)) || DoveRefs.similarity(n.title, guessTitle) >= 0.9);
    if (src) log('info', 'source paper is already in the vault: ', { id: src.id });
    else {
      src = normalise({ id: uniqueId(guessTitle.split(/\s+/).slice(0, 5).join(' ')), type: 'publication', title: guessTitle, doi: doi ? normDoi(doi) : '', theme: '', status: 'reading', tags: [], added: new Date().toISOString().slice(0, 10) });
      S.notes.set(src.id, src);
      log('ok', 'added source paper ', { id: src.id }, doi ? ` (DOI ${doi}: use Edit → Look up for full details)` : '');
    }
    const chars = text.replace(/=== page \d+ ===/g, '').trim().length;
    if (S.mode === 'local') {
      const r = await fetch(`api/pdf?id=${encodeURIComponent(src.id)}&name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Dove': '1' }, body: bytes });
      const d = await r.json(); if (d.pdf && !src.pdfs.includes(d.pdf)) src.pdfs.push(d.pdf);
      if (chars < 500 * Math.max(1, info.pages / 4)) {
        log('warn', `${file.name} has little or no text layer (scanned or “Print to PDF”): running OCR on ${info.pages} pages; this can take a few minutes…`);
        try { text = await waitForServerText(src.id); } catch (e) { log('err', `OCR failed: ${e.message}`); }
      }
    } else {
      S.texts.set(src.id, text); S.pdfs.set(src.id, [{ name: file.name, bytes }]);
      if (chars < 200) { log('err', `${file.name} has no text layer (scanned or “Print to PDF”). The browser can't OCR it: run DOVE on your computer for that.`); await persist([src]); rebuild(true); return; }
    }
    await importRefs(src, text);
  }

  async function extractFromNote(id) {
    const n = S.notes.get(id);
    let text = S.texts.get(id) || '';
    if (!text && S.mode === 'local') text = (await (await fetch(`api/text?id=${encodeURIComponent(id)}`)).json()).text || '';
    if (!text) { log('err', 'no extracted text for ', { id }, ' yet (OCR may still be running)'); return; }
    await importRefs(n, text);
  }

  async function importRefs(src, text) {
    const res = DoveRefs.extract(text);
    if (!res.found) { log('err', 'no “References” / “Bibliography” heading found in ', { id: src.id }); await persist([src]); rebuild(true); return; }
    log('info', `found ${res.refs.length} references (${res.style} style) in `, { id: src.id });
    for (const [a, b] of res.duplicates) {
      const x = res.refs[a - 1]; const y = res.refs[b - 1];
      log('warn', `duplicate in this paper's reference list: #${a} and #${b} are the same work: “${truncate(x.title, 70)}” (${x.year}${y.year !== x.year ? ` / ${y.year}` : ''}); kept one ball`);
    }
    const existing = [...S.notes.values()].filter((n) => n.id !== src.id);
    const created = []; let linked = 0;
    for (const r of res.refs) {
      if (r.dupOf) continue;
      const match = existing.find((n) => DoveRefs.sameWork(asRef(n), r));
      let id;
      if (match) {
        id = match.id; linked++;
        log('warn', `#${r.n} is already in the vault as `, { id: match.id }, ': linked to it, no duplicate ball made');
      } else {
        id = uniqueId(`${r.surname || 'ref'} ${r.year} ${r.title.split(/\s+/).slice(0, 3).join(' ')}`);
        const n = normalise({ id, type: 'reference', title: r.title, authors: r.authors, year: r.year, doi: r.doi, venue: r.venue, theme: '', status: 'inbox', tags: ['inbox'], citation: r.raw, added: new Date().toISOString().slice(0, 10) });
        S.notes.set(id, n); created.push(n); existing.push(n);
      }
      if (!src.refs.includes(id)) src.refs.push(id);
    }
    await persist([src, ...created]);
    rebuild(true);
    log('ok', `${created.length} new reference balls in the Inbox, ${linked} linked to existing notes, ${res.duplicates.length} duplicate(s) merged. Drag balls onto themes, or auto-sort.`);
    const weak = created.filter((n) => !n.year || n.title.length < 12).length;
    if (weak) log('warn', `${weak} reference(s) parsed poorly (often OCR damage): check their titles before sorting`);
  }

  // ------------------------------------------------------------------ auto-sort with the local model
  async function chatLLM(messages, format) {
    if (S.mode === 'local') {
      const d = await api('POST', 'api/chat', { messages, format, model: S.llm.model });
      return d.text;
    }
    if (!S.llm.ok) throw new Error('connect a local model first (⚙ Settings)');
    return directChat(messages, !!format, 0.1);
  }

  async function autoSort() {
    const inbox = [...S.notes.values()].filter((n) => !n.theme);
    if (!inbox.length) return;
    const btn = $('#autoSort'); btn.disabled = true;
    log('info', `asking the local model to sort ${inbox.length} Inbox notes into themes…`);
    let done = 0;
    try {
      for (let i = 0; i < inbox.length; i += 40) {
        const batch = inbox.slice(i, i + 40);
        const themes = S.vault.themes.map((t) => t.label);
        const prompt = `Existing themes: ${themes.length ? themes.map((t) => `"${t}"`).join(', ') : '(none yet)'}.
Assign each numbered publication to exactly ONE research theme. Prefer an existing theme. Only if none fits, invent a short new theme (2–5 words). Keep the total number of themes at or under ${Math.max(6, themes.length + 3)}.
Reply with JSON only: {"assign": {"1": "<theme>", "2": "<theme>", ...}}

${batch.map((n, j) => `${j + 1}. ${n.title}${n.year ? ` (${n.year})` : ''}${n.venue ? `. ${truncate(n.venue, 80)}` : ''}`).join('\n')}`;
        const raw = await chatLLM([{ role: 'system', content: 'You organise a researcher\'s reading list into themes. Output JSON only.' }, { role: 'user', content: prompt }], 'json');
        let assign;
        try { assign = JSON.parse(raw).assign || {}; } catch (_) { log('err', `model reply wasn't valid JSON; skipped ${batch.length} notes`); continue; }
        const groups = new Map();
        batch.forEach((n, j) => { const th = String(assign[j + 1] || assign[String(j + 1)] || '').trim().slice(0, 60); if (th) { if (!groups.has(th)) groups.set(th, []); groups.get(th).push(n.id); } });
        for (const [th, ids] of groups) { await setTheme(ids, th, 'AI filed'); done += ids.length; }
      }
      log('ok', `auto-sort done: ${done}/${inbox.length} filed. Drag any ball to correct it; every move has [undo].`);
    } catch (e) { log('err', `auto-sort failed: ${e.message}`); }
    btn.disabled = false; renderInbox();
  }

  // ------------------------------------------------------------------ vault picker (local only)
  async function showPicker(info) {
    const dlg = $('#pickDlg'); const msg = $('#pickMsg');
    document.title = 'DOVE · choose a vault'; $('#vaultTitle').textContent = 'No vault open'; $('#vaultSubtitle').textContent = '';
    const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dove': '1' }, body: JSON.stringify(body) }); const d = await r.json(); if (!r.ok || d.error) throw new Error(d.error || `HTTP ${r.status}`); return d; };
    const open = async (path) => { try { await post('api/open', { path }); location.hash = ''; location.reload(); } catch (e) { msg.textContent = e.message; } };
    let cur = info.start;
    async function browse(path) {
      msg.textContent = '';
      let d;
      try { d = await (await fetch(`api/browse?path=${encodeURIComponent(path)}`)).json(); } catch (e) { msg.textContent = e.message; return; }
      if (d.error) { msg.textContent = d.error; return; }
      cur = d.path; $('#pickPath').value = d.path; $('#pickUp').disabled = !d.parent;
      $('#pickHere').textContent = '';
      $('#pickHere').append(d.is_vault ? el('span', {}, '📒 This folder is a vault. ', el('button', { class: 'btn primary', onclick: () => open(d.path), text: 'Open it' })) : el('span', { class: 'muted', text: 'Folders here (📒 = vault):' }));
      const ul = $('#pickList'); ul.textContent = '';
      d.dirs.forEach((x) => ul.append(el('li', { class: x.is_vault ? 'vault' : '' },
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); browse(x.path); }, text: `${x.is_vault ? '📒' : '📁'} ${x.name}` }),
        x.is_vault ? el('button', { class: 'btn', onclick: () => open(x.path), text: 'Open' }) : null)));
      if (!d.dirs.length) ul.append(el('li', { class: 'muted small', text: '(no sub-folders)' }));
      browse.up = d.parent;
    }
    $('#pickGo').onclick = () => browse($('#pickPath').value.trim());
    $('#pickPath').onkeydown = (e) => { if (e.key === 'Enter') browse(e.target.value.trim()); };
    $('#pickUp').onclick = () => browse.up && browse(browse.up);
    $('#pickDemo').onclick = () => open(info.demo);
    $('#newBtn').onclick = async () => {
      try { await post('api/create', { parent: cur, title: $('#newTitle').value, subtitle: $('#newSub').value }); location.hash = ''; location.reload(); } catch (e) { msg.textContent = e.message; }
    };
    dlg.addEventListener('cancel', (e) => e.preventDefault());   // can't dismiss without choosing
    dlg.showModal();
    await browse(cur);
  }

  // ------------------------------------------------------------------ UI wiring
  function bindUI() {
    $('#addBtn').addEventListener('click', () => { openEditor.topic = false; openEditor(null); });
    $('#topicBtn').addEventListener('click', () => { openEditor.topic = true; openEditor(null); });
    $('#refsBtn').addEventListener('click', () => $('#refsInput').click());
    $('#refsInput').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importRefsFromFile(f); });
    $('#cy').addEventListener('dragover', (e) => e.preventDefault());
    $('#cy').addEventListener('drop', (e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find((x) => /pdf$/i.test(x.type) || /\.pdf$/i.test(x.name)); if (f) importRefsFromFile(f); });
    $('#themeAdd').addEventListener('click', addTheme);
    $('#autoSort').addEventListener('click', autoSort);
    $('#termClear').addEventListener('click', () => { $('#termBody').textContent = ''; LOG.length = 0; });
    $('#termToggle').addEventListener('click', () => { const c = $('#term').classList.toggle('collapsed'); $('#termToggle').textContent = c ? 'Show' : 'Hide'; });
    // ⋯ menu: close after choosing an item, or when clicking elsewhere
    document.querySelectorAll('details.menu').forEach((m) => m.addEventListener('click', (e) => { if (e.target.closest('.menu-item')) m.open = false; }));
    document.addEventListener('click', (e) => document.querySelectorAll('details.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; }));
    $('#zipBtn').addEventListener('click', downloadZip);
    $('#settingsBtn').addEventListener('click', openSettings);
    $('#settingsDlg').addEventListener('close', closeSettings);
    $('#llmTest').addEventListener('click', testLLM);
    $('#switchVault').addEventListener('click', async () => {
      if (!confirm('Close this vault and choose another? (Everything is already saved.)')) return;
      await fetch('api/close', { method: 'POST', headers: { 'X-Dove': '1' } }); location.hash = ''; location.reload();
    });
    $('#closeDetails').addEventListener('click', clearSelection);
    $('#fitBtn').addEventListener('click', () => cy && cy.fit(cy.elements(), 30));
    $('#themesAll').addEventListener('click', () => { S.hidden.clear(); rebuild(); });
    $('#themesNone').addEventListener('click', () => { allThemes().forEach((t) => S.hidden.add(t)); rebuild(); });
    $('#onlyNotes').addEventListener('change', (e) => { S.onlyNotes = e.target.checked; rebuild(); });
    $('#showClaims').addEventListener('change', (e) => { S.showClaims = e.target.checked; rebuild(true); });
    $('#search').addEventListener('input', debounce((e) => { S.query = e.target.value.trim(); renderResults(); highlight(); }, 120));
    $('#doiBtn').addEventListener('click', () => lookupDoi($('#doiInput').value));
    $('#doiInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lookupDoi(e.target.value); } });
    $('#editForm').addEventListener('submit', (e) => { if (e.submitter?.value === 'save') { e.preventDefault(); saveEditor(); } });
    const drop = $('#pdfDrop'); const input = $('#pdfInput');
    input.addEventListener('change', () => input.files[0] && readPdf(input.files[0]));
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) readPdf(f); });
    window.addEventListener('beforeunload', (e) => { if (S.mode === 'static' && S.dirty) { e.preventDefault(); e.returnValue = ''; } });
    window.addEventListener('resize', debounce(() => cy && cy.resize(), 150));
  }

  boot();
})();
