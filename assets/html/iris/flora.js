const months = 'January February March April May June July August September October November December'.split(' ');
const radians = Math.PI / 180;
const positiveId = value => Number.isSafeInteger(value) && value > 0;
const text = value => typeof value === 'string' ? value.trim() : '';

function validPoint(point) {
  return Number.isFinite(point?.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lon) && Math.abs(point.lon) <= 180;
}

export function reportedArea(row) {
  return {lat:Math.round(row.lat*1000)/1000,lon:Math.round(row.lon*1000)/1000};
}

// Stable across observation replacements. Hash the public map cell, never the walker.
function spotKey(row) {
  const {lat,lon}=reportedArea(row);
  const {taxon}=row.record;
  const species=positiveId(taxon.id) ? taxon.id : text(taxon.name);
  let hash=14695981039346656037n;
  for (const ch of `${species}:${lat}:${lon}`) {
    hash=BigInt.asUintN(64,(hash ^ BigInt(ch.codePointAt(0)))*1099511628211n);
  }
  return 'ls'+hash.toString(16).padStart(16,'0');
}

export function metres(a, b) {
  const x = Math.sin((a.lat - b.lat) * radians / 2);
  const y = Math.sin((a.lon - b.lon) * radians / 2);
  const h = x*x + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * y*y;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function solarDate(point, now) {
  return new Date(now.getTime() + point.lon * 240000);
}

function periodAt(hour) {
  if (hour < 5 || hour >= 21) return 'night';
  if (hour < 12) return 'morning';
  return hour < 17 ? 'afternoon' : 'evening';
}

/**
 * {lat, lon} in degrees and an instant -> {month: 1..12, hour: 0..23,
 * period: 'morning'|'afternoon'|'evening'|'night', season: string, night: boolean}.
 * Mean solar time (UTC + longitude/15 hours), not civil time or actual daylight.
 * Seasons are meteorological labels; 'tropical' implies no wet/dry prediction.
 */
export function fieldTime(point, now = new Date()) {
  if (!validPoint(point) || !Number.isFinite(now?.getTime?.())) throw new RangeError('Invalid point or date');
  const local = solarDate(point, now);
  const month = local.getUTCMonth() + 1, hour = local.getUTCHours();
  const period = periodAt(hour);
  const quarter = Math.floor(month / 3) + (point.lat < 0 ? 2 : 0);
  const season = Math.abs(point.lat) <= 23.44 ? 'tropical' :
    ['winter', 'spring', 'summer', 'autumn'][quarter % 4];
  return {month, hour, period, season, night: period === 'night'};
}

// Exact species only. Affinity is a game analogy, not a site classification.
const habitats = new Map([
  ['Taraxacum officinale', [0, 'Look in sunny lawns and grassy verges.']],
  ['Trifolium repens', [0, 'Check short grass in lawns and pastures.']],
  ['Bellis perennis', [0, 'Look among low grasses in open lawns.']],
  ['Asclepias syriaca', [0, 'Check sunny fields and meadow edges.']],
  ['Typha latifolia', [1, 'Look along the shallow margins of ponds and marshes.']],
  ['Iris versicolor', [1, 'Check wet meadows and marshy shorelines.']],

  ['Trillium grandiflorum', [2, 'Look on rich, shaded deciduous woodland floors.']],
  ['Acer saccharum', [2, 'Look in moist, well-drained hardwood woods.']],
  ['Quercus alba', [2, 'Check well-drained upland woods.']]
]);

function coordinates(record) {
  const geo = record.geojson;
  if (geo != null) {
    if ((geo.type && geo.type !== 'Point') || !Array.isArray(geo.coordinates)) return null;
    const [lon, lat] = geo.coordinates;
    return {lat, lon};
  }
  const parts = text(record.location).split(',');
  if (parts.length !== 2 || !parts.every(part => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(part.trim()))) return null;
  return {lat: Number(parts[0]), lon: Number(parts[1])};
}

function publicPlant(record) {
  const taxon = record?.taxon;
  if (!positiveId(record?.id) || !text(taxon?.name) || record.captive || record.cultivated ||
      record.obscured || record.private_location || record.private_geojson || record.sensitive ||
      taxon.sensitive || taxon.threatened || taxon.endangered || taxon.is_active === false) return false;
  if (taxon.iconic_taxon_name ? taxon.iconic_taxon_name !== 'Plantae' : taxon.iconic_taxon_id !== 47126) return false;
  if (taxon.rank != null && taxon.rank !== 'species') return false;
  const status = taxon.conservation_status;
  if (status && text(status.status ?? status).toLowerCase() !== 'lc') return false;
  return [record.geoprivacy, record.taxon_geoprivacy, taxon.geoprivacy, status?.geoprivacy]
    .every(value => value == null || value === 'open');
}

// Map the calendar onto one leap year so Dec 31 and Jan 1 are adjacent.
function calendarDay(date) {
  return Date.UTC(2000, date.getUTCMonth(), date.getUTCDate()) / 86400000;
}

function observation(record, point, today) {
  if (!publicPlant(record)) return null;
  const position = coordinates(record);
  if (!validPoint(position)) return null;
  const distance = metres(point, position);
  if (distance > 5000) return null;
  const date = text(record.observed_on);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = new Date(date);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;
  const gap = Math.abs(calendarDay(day) - today);
  const timing = Math.exp(-Math.min(gap, 366 - gap) / 35);
  // Never interpret a date alone or an unzoned wall clock as a solar hour.
  const stamp = text(record.time_observed_at);
  const instant = /T\d\d:\d\d.*(?:Z|[+-]\d\d:?\d\d)$/i.test(stamp) ? Date.parse(stamp) : NaN;
  const hour = Number.isFinite(instant) ? solarDate(position, new Date(instant)).getUTCHours() : null;
  return {record, ...position, distance, date, month: months[day.getUTCMonth()], timing, hour};
}

function note(map, key, value) {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
}

function repeated(map) {
  return [...map].filter(([, values]) => values.size >= 2)
    .sort((a, b) => b[1].size - a[1].size).slice(0, 3)
    .map(([key, values]) => `${key} (${values.size})`).join(', ');
}

// iNaturalist v1 controlled attribute 12: Flowers and Fruits.
const phases = new Map([[13, 'Flowers'], [14, 'Fruits or seeds'], [15, 'Flower buds'], [21, 'No flowers or fruits']]);

function photoReference(rows) {
  for (const {record} of rows) {
    if (!Array.isArray(record.photos)) continue;
    for (const photo of record.photos) {
      const license=photo?.license_code;
      if (!['cc0','cc-by','cc-by-sa','cc-by-nc'].includes(license) || !text(photo.attribution)) continue;
      const url=text(photo.url);
      if (!/^https:\/\/(?:static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\/photos\/\d+\/square\.(jpg|jpeg|png|webp)$/i.test(url)) continue;
      return {url:url.replace('/square.', '/medium.'), attribution:text(photo.attribution), license, source:record.id};
    }
  }
  return null;
}

function describe(rows, current) {
  rows.sort((a, b) => a.distance - b.distance || a.record.id - b.record.id);
  const {record, date, distance, lat, lon} = rows[0];
  const spot=spotKey(rows[0]);
  const legacy=rows.filter(row=>spotKey(row)===spot).map(row=>`l${row.record.id}`);
  const name = text(record.taxon.name);
  const [affinity, habitat] = habitats.get(name) ?? [null, ''];
  const habitatUrl = habitat ? `https://plants.ces.ncsu.edu/plants/${name.toLowerCase().replaceAll(' ', '-')}/` : '';
  const years = new Map(), periods = new Map(), annotations = new Map(), days = new Map();
  for (const row of rows) {
    note(years, row.month, row.date.slice(0, 4));
    let timeBonus = 0;
    if (row.hour !== null) {
      note(periods, periodAt(row.hour), row.date);
      const gap = Math.abs(current.hour - row.hour);
      timeBonus = Math.max(0, 1 - Math.min(gap, 24 - gap) / 6);
    }
    const evidence = 2 * row.timing + 0.5 * timeBonus;
    days.set(row.date, Math.max(days.get(row.date) ?? 0, evidence));
    if (!Array.isArray(row.record.annotations)) continue;
    for (const item of row.record.annotations) {
      const phase = phases.get(item?.controlled_value_id);
      if (phase && item.controlled_attribute_id === 12 && !(item.vote_score < 0)) {
        note(annotations, phase, row.month);
      }
    }
  }
  const summary = [`${rows.length} local ${rows.length === 1 ? 'record' : 'records'} on ${days.size} ${days.size === 1 ? 'date' : 'dates'}.`];
  const recurring = repeated(years), times = repeated(periods);
  if (recurring) summary.push(`Repeated months (years): ${recurring}.`);
  if (times) summary.push(`Solar periods (dates): ${times}.`);
  for (const [phase, seen] of annotations) summary.push(`${phase} annotated in ${months.filter(m => seen.has(m)).join(', ')}.`);
  summary.push('Record timing reflects observer effort, not a bloom or availability forecast.');
  // One contribution per date; dampen high-volume sites and observer bursts.
  const mean = [...days.values()].reduce((sum, value) => sum + value, 0) / days.size;
  const score = mean + Math.log2(1 + days.size) + 1 - distance / 5000;
  return {
    spot, legacy, name, common: text(record.taxon.preferred_common_name),
    taxonId: positiveId(record.taxon.id) ? record.taxon.id : null,
    id: record.id, credit: text(record.user?.login), date, summary: summary.join(' '),
    habitat, habitatUrl, affinity, distance, lat, lon, score, photo:photoReference(rows)
  };
}

/**
 * Raw iNaturalist v1 observations + {lat, lon} -> descending score array:
 * {name, common, taxonId: number|null, id, credit, date, summary, habitat,
 *  habitatUrl, affinity: 0|1|2|null, distance, lat, lon, score}.
 * Nearest public record supplies observation ID, login, observed_on, metres
 * and coordinates (internal distance use only; never display raw points).
 * Missing strings are ''. Group by taxon ID, falling back to scientific name.
 * Uses supplied privacy, conservation, plant and captive flags only; cannot
 * detect unflagged sensitive sites or verify IDs, positional accuracy or effort.
 * Calendar comparisons use observed_on; only zoned timestamps inform periods.
 * Scores are relative to this sample, not probabilities or abundance estimates.
 */
export function localFlora(results, point, now = new Date()) {
  if (!Array.isArray(results) || !validPoint(point) || !Number.isFinite(now?.getTime?.())) return [];
  const current = fieldTime(point, now), today = calendarDay(solarDate(point, now));
  const groups = new Map(), seen = new Set();
  for (const record of results) {
    if (seen.has(record?.id)) continue;
    const row = observation(record, point, today);
    if (!row) continue;
    seen.add(record.id);
    const key = positiveId(record.taxon.id) ? record.taxon.id : text(record.taxon.name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()].map(rows => describe(rows, current))
    .sort((a, b) => b.score - a.score || a.distance - b.distance || a.id - b.id);
}
