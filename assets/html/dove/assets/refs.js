/* Reference-list extraction: find the References section of a paper's text, split it into entries,
 * parse each into {authors, year, title, doi, raw}, and find duplicates. No dependencies; runs in
 * the browser (window.DoveRefs) and in Node (module.exports) for testing.
 */
(function (root) {
  'use strict';

  const DOI_RE = /\b(10\.\d{4,9}\/[^\s"<>,;]+[^\s"<>,;.)\]])/i;
  const HEADING_RE = /^\s*(?:[0-9IVX]+\.?\s*)?(references|bibliography|works cited|literature cited|references and notes|citations)\s*:?\s*$/i;
  const END_RE = /^\s*(?:[A-Z0-9]\.?\s+)?(appendix|appendices|supplementary (?:material|information)|acknowledg(?:e)?ments?|author biograph|about the authors?)\b/i;
  const MAX_YEAR = new Date().getFullYear() + 1;
  function firstYear(s) {
    for (const m of String(s).matchAll(/(?<![\d-])(1[89]\d\d|20\d\d)[a-z]?(?![\d-])/g)) if (+m[1] <= MAX_YEAR) return m;
    return null;
  }
  const JUNK_TITLE = /^(website|homepage|online|technical report|tech\.? rep|isbn|url|acm|ieee|springer|pages?|vol|in proceedings|retrieved|accessed|available)\b|^\W*$/i;

  function stripRunningText(lines, allLines) {
    // Lines that repeat (with digits masked) across the whole paper are headers/footers: drop them.
    const counts = new Map();
    const key = (l) => l.toLowerCase().replace(/\d+/g, '#').replace(/[^a-z#]+/g, '');  // OCR spacing varies
    (allLines || lines).forEach((l) => { const k = key(l); if (k.length > 3) counts.set(k, (counts.get(k) || 0) + 1); });
    return lines.filter((l) => {
      const t = l.trim();
      if (!t || /^=== page \d+ ===$/.test(t)) return false;
      if (/^[\d#:.\s-]{1,12}$/.test(t)) return false;          // bare page numbers like "27" or "182:28"
      return (counts.get(key(l)) || 0) < 3;
    });
  }

  function findSection(text) {
    const lines = String(text || '').split(/\r?\n/);
    let start = -1;
    lines.forEach((l, i) => { if (HEADING_RE.test(l)) start = i; });   // last heading wins (skips the TOC)
    if (start < 0) return null;
    let body = lines.slice(start + 1);
    const end = body.findIndex((l, i) => i > 3 && END_RE.test(l) && l.trim().length < 60);
    if (end > 0) body = body.slice(0, end);
    return stripRunningText(body, lines);
  }

  const NAME_START = /^(?:[A-Z][\p{L}'’`-]+(?:\s*,\s*|\s+)(?:[A-Z][\p{L}'’.-]*\.?\s*){1,3}[,.]|(?:[A-Z][\p{L}'’.-]*\.?\s+){1,3}[A-Z][\p{L}'’-]+\s*(?:,|\.|and\b)|[A-Z][\p{L}'’-]+\s+(?:et al\.?|and)\b|[A-Z]\.\s*[A-Z][\p{L}'’-]+[,.])/u;

  function splitEntries(lines) {
    const t = lines.join('\n');
    const bracket = (t.match(/^\s*\[\d{1,3}\]/gm) || []).length;
    const dotted = (t.match(/^\s*\d{1,3}\.\s*\S/gm) || []).length;
    let starts;
    if (bracket >= 3) starts = (l) => /^\s*\[\d{1,3}\]/.test(l);
    else if (dotted >= 3) starts = (l) => /^\s*\d{1,3}\.\s*\S/.test(l) && !/^\s*\d{1,3}\.\d/.test(l);
    else starts = (l, prev) => (prev === null || /[.)\]]\s*$|\d\s*$|\b(?:URL|doi)\b.*$/i.test(prev)) && NAME_START.test(l.trim());
    const out = []; let cur = null; let prev = null;
    for (const l of lines) {
      if (starts(l, prev) || cur === null) { if (cur) out.push(cur); cur = l.trim(); } else cur = join(cur, l.trim());
      prev = l.trim();
    }
    if (cur) out.push(cur);
    return { style: bracket >= 3 ? 'numbered [n]' : dotted >= 3 ? 'numbered n.' : 'author-year', entries: out };
  }

  function join(a, b) {
    if (/[a-z]-$/.test(a) && /^[a-z]/.test(b)) return a.slice(0, -1) + b;   // de-hyphenate
    if (/\/$/.test(a)) return a + b;                                          // URL wrapped after a slash
    return `${a} ${b}`;
  }

  function clean(s) { return String(s || '').replace(/\s+/g, ' ').replace(/^[\s,.;:]+|[\s,;:]+$/g, '').trim(); }

  function parseRef(raw) {
    const s = clean(raw).replace(/^\[\d{1,3}\]\s*|^\d{1,3}\.\s*/, '');
    const fixed = s.replace(/D0I/gi, 'DOI').replace(/doi\.0rg/gi, 'doi.org');
    const doiM = fixed.match(DOI_RE);
    const doi = doiM ? doiM[1].replace(/[.,;]+$/, '') : '';
    const yM = firstYear(s);
    const year = yM ? yM[1] : '';
    let authors = ''; let title = ''; let rest = '';
    const quoted = s.match(/[“"]([^”"]{8,})[”"]/);
    // author-year styles: "Authors. 2019. Title." / "Authors (2019). Title." / "2016. Title." (OCR may drop spaces)
    const ay = yM && yM.index < s.length * 0.6 && (yM.index === 0 || /[\s.,;(]/.test(s[yM.index - 1])) &&
      /^[a-z]?\)?\s*[.:,]/.test(s.slice(yM.index + 4));
    if (quoted) {
      title = quoted[1]; authors = s.slice(0, quoted.index); rest = s.slice(quoted.index + quoted[0].length);
    } else if (ay) {
      authors = s.slice(0, yM.index).replace(/[(\s.,]+$/, '');
      const after = s.slice(yM.index + yM[0].length).replace(/^[a-z]?[)\s.,:]+/, '');
      const m = after.match(/^(.{6,}?[^A-Z\s.])[.?!]\s*(?=[A-Z(\[]|In\b|$)/);
      title = m ? m[1] : after.split(/\.\s/)[0]; rest = after.slice(title.length);
    } else {
      // "A. Author, B. Author. Title. Venue, 2019." : the title is the first substantial chunk after the authors
      const parts = s.split(/(?<=[a-z]{2}|[)\]])\.\s*(?=[A-Z“"])/);
      authors = parts[0] || '';
      const k = parts.findIndex((p, i) => i > 0 && p.length >= 12 && !JUNK_TITLE.test(p.trim()));
      title = k > 0 ? parts[k] : (parts[1] || parts[0] || ''); rest = parts.slice(k > 0 ? k + 1 : 2).join('. ');
    }
    authors = clean(authors).replace(/\s*\(?$/, '');
    title = clean(title).replace(/^[“"]|[”"]$/g, '');
    title = title.replace(/\s*(?:https?:\/\/|www\.)\S*.*$/i, '');                             // trailing URL
    if (JUNK_TITLE.test(title) || title.length < 6) title = clean(s.replace(authors, '')).slice(0, 120);
    const firstAuthor = (authors.split(/\s*(?:;|\band\b|&)\s*|,\s*(?=[A-Z][\p{L}'’-]+\s)|,\s*(?=[A-Z]\.?\s*[A-Z])/u)[0] || '').trim();
    let surname;
    if (/^[A-Z][\p{L}'’-]+,\s*[A-Z]\./u.test(authors)) surname = authors.split(',')[0];              // "Smith, J."
    else surname = firstAuthor.replace(/^(?:[A-Z]\.\s*)+/, '').split(/[\s,]+/).filter((w) => w && !/^[A-Z]\.?$/.test(w)).pop() || '';
    surname = clean(surname).replace(/[.,]$/, '');
    if (!/^[\p{Lu}][\p{L}'’-]{1,30}$/u.test(surname)) surname = '';                             // not name-like (URL, venue...)
    return { raw: clean(raw), authors, surname, year, title, doi, venue: clean(rest).slice(0, 160) };
  }

  const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'into', 'via', 'using', 'its', 'their', 'this', 'that', 'are', 'of', 'on', 'in', 'to', 'a', 'an', 'at', 'by', 'or']);
  function tokens(s) { return new Set(String(s || '').toLowerCase().replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w))); }
  function similarity(a, b) {
    const A = tokens(a); const B = tokens(b);
    if (!A.size || !B.size) return 0;
    let n = 0; A.forEach((w) => { if (B.has(w)) n++; });
    return n / Math.min(A.size, B.size);   // overlap coefficient: tolerant of OCR-glued words in one copy
  }
  function sameWork(x, y) {
    if (x.doi && y.doi) return x.doi.toLowerCase() === y.doi.toLowerCase();
    if (x.surname && y.surname && x.surname.toLowerCase() !== y.surname.toLowerCase()) return false;
    if (x.year && y.year && x.year !== y.year) return false;
    const sim = similarity(x.title, y.title);
    return sim >= 0.85 && Math.min(tokens(x.title).size, tokens(y.title).size) >= 3;
  }

  function extract(text) {
    const lines = findSection(text);
    if (!lines) return { found: false, style: '', refs: [], duplicates: [] };
    const { style, entries } = splitEntries(lines);
    const refs = entries.map(parseRef).filter((r) => r.raw.length > 25 && (r.year || r.doi) && r.title.length > 5);
    refs.forEach((r, i) => { r.n = i + 1; });
    const duplicates = [];
    refs.forEach((r, i) => { for (let j = 0; j < i; j++) if (!refs[j].dupOf && sameWork(r, refs[j])) { r.dupOf = refs[j].n; duplicates.push([refs[j].n, r.n]); break; } });
    return { found: true, style, refs, duplicates };
  }

  const api = { extract, parseRef, findSection, splitEntries, similarity, sameWork, tokens };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DoveRefs = api;
})(typeof window !== 'undefined' ? window : globalThis);
