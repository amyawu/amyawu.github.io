const wiki = 'https://en.wikipedia.org';
const culturalHeading = /\b(?:cultures?|cultural|uses?|usage|ethnobotany|ethnobotanical|folklore|folk|traditions?|traditional|myths?|mythology|legends?|symbols?|symbolism|symbolic|emblems?|history|historical|religion|religious|rituals?|ceremonies|festivals?|art|literature|poetry|cuisine|culinary|medicine|medicinal|human interactions?)\b/i;

function source(label, href) {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

export function culturalLinks(scientificName) {
  const name = typeof scientificName === 'string' ? scientificName.trim() : '';
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Cultural references';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const sources = document.createElement('div');
  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.textContent = 'Refresh';
  details.append(summary, status, sources, refresh);

  if (!name) {
    status.textContent = 'No scientific name available for lookup.';
    refresh.hidden = true;
    return details;
  }

  async function load() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    sources.replaceChildren();
    status.textContent = 'Checking English Wikipedia…';
    const params = new URLSearchParams({
      action: 'parse', page: name, prop: 'tocdata', redirects: '1',
      format: 'json', formatversion: '2', origin: '*'
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`${wiki}/w/api.php?${params}`, {
        credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Wikipedia request failed');
      const {parse, error} = await response.json();
      if (error?.code === 'missingtitle') {
        status.textContent = `No English Wikipedia article found for ${name}.`;
        return;
      }
      if (error || typeof parse?.title !== 'string' || !parse.title) {
        throw new Error('Invalid Wikipedia response');
      }

      const article = `${wiki}/wiki/${encodeURIComponent(parse.title.replaceAll(' ', '_'))}`;
      sources.append(source(`English Wikipedia: ${parse.title}`, article));
      const list = document.createElement('ul');
      // MediaWiki's tocdata replaces the deprecated prop=sections response.
      for (const {line, anchor} of parse.tocdata?.sections ?? parse.sections ?? []) {
        if (typeof anchor !== 'string' || !anchor || typeof line !== 'string') continue;
        const label = line.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&').trim();
        if (!culturalHeading.test(label)) continue;
        const item = document.createElement('li');
        item.append(source(label, `${article}#${encodeURIComponent(anchor)}`));
        list.append(item);
      }
      if (list.childElementCount) {
        status.textContent = 'Potentially relevant sections:';
        sources.append(list);
      } else {
        status.textContent = 'No matching cultural section headings found.';
      }
    } catch {
      status.textContent = 'Could not load Wikipedia sections. Check your connection and refresh.';
    } finally {
      clearTimeout(timer);
      refresh.disabled = false;
    }
  }

  let requested = false;
  details.addEventListener('toggle', () => {
    if (details.open && !requested) {
      requested = true;
      load();
    }
  });
  refresh.addEventListener('click', load);
  return details;
}
