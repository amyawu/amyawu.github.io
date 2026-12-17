const backbone = 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c';
const pageSize = 20;
const positive = n => Number.isSafeInteger(n) && n > 0;
const coordinate = (n, bound) => Number.isFinite(n) && Math.abs(n) <= bound;
const rounded = n => Number(n.toFixed(2));
const label = s => typeof s === 'string' && s.length <= 100 && /^[\p{L}\p{M} .,’'()&-]*$/u.test(s);

function validDate(s) {
  if (s === '') return true;
  if (typeof s !== 'string' || !/^[1-9]\d{3}(?:-\d\d-\d\d)?$/.test(s)) return false;
  if (s.length === 4) return true;
  const date = new Date(s);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(s);
}

function validRecord(r) {
  return !!r && positive(r.key) && coordinate(r.lat,90) && coordinate(r.lon,180) &&
    r.lat === rounded(r.lat) && r.lon === rounded(r.lon) && validDate(r.date) && label(r.country);
}

export function validWorldStudy(item) {
  return typeof item?.id === 'string' && /^gbif:[1-9]\d{0,15}$/.test(item.id) && positive(Number(item.id.slice(5))) &&
    typeof item.name === 'string' && item.name.length <= 100 &&
    /^×?\p{Lu}[\p{L}\p{M}-]+ (?:× ?)?\p{Ll}[\p{L}\p{M}-]+$/u.test(item.name) && label(item.family) &&
    (item.record === undefined || validRecord(item.record)) &&
    (item.seeds === undefined || (Number.isSafeInteger(item.seeds) && item.seeds >= 0));
}

async function search(resource, params, signal) {
  const response = await fetch(`https://api.gbif.org/v1/${resource}/search?${params}`, {
    signal, cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'
  });
  if (!response.ok) throw new Error(`GBIF search failed (HTTP ${response.status})`);
  const page = await response.json();
  if (!Array.isArray(page?.results) || !Number.isSafeInteger(page.count) || page.count < 0) {
    throw new Error('Invalid GBIF search response');
  }
  return page;
}

const radians = Math.PI / 180;
const radiusKm = 50;
const radius = radiusKm / 6371;

function nearby(params, point) {
  if (!coordinate(point.lat,90) || !coordinate(point.lon,180)) throw new RangeError('Invalid search point');
  const lat = rounded(point.lat), lon = rounded(point.lon);
  const span = radius / radians;
  params.set('decimalLatitude', `${Math.max(-90,lat-span)},${Math.min(90,lat+span)}`);
  // A cap containing a pole spans all longitudes. GBIF unions repeated ranges.
  if (Math.abs(lat) + span < 90) {
    const width = Math.asin(Math.sin(radius) / Math.cos(lat*radians)) / radians;
    const west = lon-width, east = lon+width;
    params.append('decimalLongitude', `${Math.max(-180,west)},${Math.min(180,east)}`);
    if (west < -180) params.append('decimalLongitude', `${west+360},180`);
    if (east > 180) params.append('decimalLongitude', `-180,${east-360}`);
  }
  return row => {
    const dLat = (row.decimalLatitude-lat)*radians;
    const dLon = (row.decimalLongitude-lon)*radians;
    return Math.sin(dLat/2)**2 + Math.cos(lat*radians)*Math.cos(row.decimalLatitude*radians)*Math.sin(dLon/2)**2 <= Math.sin(radius/2)**2;
  };
}

function occurrences(offset, limit) {
  return new URLSearchParams({taxonKey:6, hasCoordinate:true, hasGeospatialIssue:false,
    occurrenceStatus:'PRESENT', offset, limit});
}

function publicRecord(row) {
  if (row?.kingdomKey !== 6 || row.taxonRank !== 'SPECIES' || !positive(row.speciesKey) ||
      !['PRESENT','DETECTED'].includes(row.occurrenceStatus) || row.hasGeospatialIssue ||
      !coordinate(row.decimalLatitude,90) || !coordinate(row.decimalLongitude,180) ||
      row.coordinateUncertaintyInMeters > radiusKm*1000 || (row.decimalLatitude === 0 && row.decimalLongitude === 0) ||
      row.informationWithheld || row.dataGeneralizations || row.sensitive || row.isSensitive ||
      /obscured|private/i.test(row.geoprivacy) ||
      ['VU','EN','CR','EW','EX'].includes(row.iucnRedListCategory) ||
      row.issues?.some(issue => /ZERO_COORDINATE|COORDINATE_(INVALID|OUT_OF_RANGE|REPROJECTED_SUSPICIOUS)|COUNTRY_COORDINATE_MISMATCH|SENSITIVE/.test(issue)) ||
      row.cultivated || row.isCultivated || row.captive ||
      [row.establishmentMeans, row.degreeOfEstablishment, row.occurrenceRemarks,
        row['http://unknown.org/captive_cultivated'], row.captive_cultivated, row.captiveCultivated]
        .some(value => /cultivat|captive|managed|planted|domestic|^true$/i.test(value))) return null;

  const year = String(row.year ?? '');
  const day = row.eventDate?.slice(0,10);
  const date = day?.length === 10 && validDate(day) ? day : validDate(year) ? year : '';
  const record = {key:row.key, lat:rounded(row.decimalLatitude), lon:rounded(row.decimalLongitude),
    date, country:row.country ?? row.countryCode ?? ''};
  return validRecord(record) ? record : null;
}

export async function searchPlants({query='', point=null, offset=0, signal} = {}) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw new RangeError('Invalid search offset');
  const params = point === null ? new URLSearchParams({datasetKey:backbone, higherTaxonKey:6,
    rank:'SPECIES', status:'ACCEPTED', offset, limit:pageSize}) : occurrences(offset,pageSize);
  const within = point === null ? null : nearby(params,point);
  if (query.trim()) params.set('q',query.trim());
  const page = await search(within ? 'occurrence' : 'species',params,signal);
  const taxa = new Map();
  for (const row of page.results) {
    let item;
    if (within) {
      const record = publicRecord(row);
      if (!record || !within(row)) continue;
      item = {id:`gbif:${row.speciesKey}`, name:row.species, family:row.family ?? '', record};
    } else {
      if (row?.datasetKey !== backbone || row.kingdomKey !== 6 || row.rank !== 'SPECIES' ||
          row.taxonomicStatus !== 'ACCEPTED' || !positive(row.key)) continue;
      item = {id:`gbif:${row.key}`, name:row.canonicalName, family:row.family ?? ''};
    }
    if (validWorldStudy(item) && !taxa.has(item.id)) taxa.set(item.id,item);
  }
  // Advance over raw hits, including duplicates and records excluded locally.
  const end = offset + page.results.length;
  // GBIF caps deep paging. A narrower name or area query can reach other matches.
  const next = !page.endOfRecords && end > offset && end < page.count && end+pageSize<=100000 ? end : null;
  return {items:[...taxa.values()], next, total:page.count};
}

export async function speciesRecords(key, signal) {
  if (typeof key === 'string' && /^[1-9]\d{0,15}$/.test(key)) key = Number(key);
  if (!positive(key)) throw new RangeError('Invalid GBIF species key');
  const today = new Date().toISOString().slice(0,10);
  const start = String(Number(today.slice(0,4))-4);
  const params = occurrences(0,50);
  params.set('speciesKey',key);
  params.set('eventDate',`${start}-01-01,${today}`);
  const page = await search('occurrence',params,signal);
  const records = new Map();
  for (const row of page.results) {
    if (row?.speciesKey !== key) continue;
    const record = publicRecord(row);
    if (record && record.date >= start && record.date <= today) records.set(record.key,record);
  }
  return [...records.values()].sort((a,b) => b.date.localeCompare(a.date)).slice(0,5);
}
