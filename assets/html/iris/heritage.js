// Visual references only. A match says nothing about a visitor or a plant's native range.
// Each window is [south, north, west, east], not an administrative boundary.
const regions = new Map([
  ['kew', {
    windows: [[51.42, 51.59, -0.36, 0.03]],
    motif: 'London’s Great Pagoda at Kew has eighty dragons on its tiered roofs.',
    source: 'The Guardian — Dragons return to Kew Gardens pagoda',
    url: 'https://www.theguardian.com/science/2018/jul/10/dragons-return-kew-gardens-pagoda-200-year-absence',
    variants: [
      ['Eaves Threadbell', 'Eight little snouts peek over the bell’s rim to watch a single drop fall.'],
      ['Roofwheel Sunspindle', 'The split rays lift at the corners like the eaves of a tiny golden roof.'],
      ['Dragonpond Tidecup', 'Each tier of petals sheds rain into the open jaws of the tier below.'],
      ['Roofguard Whisperrush', 'Two velvet dragons lean out from opposite corners of a roof of blades.'],
      ['Tailcurl Scrollfern', 'A row of green roof dragons shares one long tail that curls above the frond.'],
      ['Tenfold Lanternpear', 'Ten papery roofs nest inside the husk, the smallest just big enough to shelter the seed.'],
    ],
  }],
  ['carolinas', {
    // Interior NC, the Piedmont, central SC and selected coastal areas.
    windows: [
      [35.4, 36.45, -82.6, -77.2], [34.9, 35.4, -81.9, -78.4],
      [33.75, 34.9, -81.8, -79.4], [34.7, 34.95, -82.55, -81.8],
      [32.72, 33.3, -80.3, -79.91], [34.12, 34.4, -78.1, -77.87],
      [35.2, 35.3, -75.7, -75.52], [35.82, 36.05, -75.72, -75.55],
    ],
    motif: 'North Carolina lighthouse daymarks include Cape Hatteras spirals, Bodie Island bands and Cape Lookout checks.',
    source: 'National Park Service — Cape Hatteras Light Station',
    url: 'https://www.nps.gov/caha/planyourvisit/chls.htm',
    variants: [
      ['Hatteras Threadbell', 'A dark stripe winds down the white bell and spins free as a thread.'],
      ['Lookout Sunspindle', 'Each forked ray carries one dark check and one bright one.'],
      ['Bodie Tidecup', 'Broad black and white bands on the cup double in the still water.'],
      ['Daymark Whisperrush', 'One spire wears bands and the other a spiral, so a moth can tell them apart at noon.'],
      ['Shoalstripe Scrollfern', 'A white stripe climbs the dark stem and coils twice inside the fiddlehead.'],
      ['Checkerlight Lanternpear', 'Alternate squares of husk turn clear, letting a checkerboard of light fall on the path.'],
    ],
  }],
  ['kanagawa', {
    // Tokyo and Yokohama, Kyoto and Osaka, Nagoya, and the Fuji area.
    windows: [
      [35.43, 35.88, 139.35, 139.78], [34.65, 35.12, 135.48, 135.88],
      [35.05, 35.32, 136.83, 137.1], [35.25, 35.6, 138.55, 139.2],
    ],
    motif: 'In Hokusai’s woodblock print The Great Wave off Kanagawa, a curling wave towers over three boats and distant Mount Fuji.',
    source: 'Wikipedia — The Great Wave off Kanagawa',
    url: 'https://en.wikipedia.org/wiki/The_Great_Wave_off_Kanagawa',
    variants: [
      ['Foamtip Threadbell', 'White hooks of foam curl under the blue bell, almost touching its dangling thread.'],
      ['Breakwater Sunspindle', 'Each split ray breaks into two smaller waves around a still, snow-white peak.'],
      ['Threeboat Tidecup', 'Three boat-shaped petals ride the swell at the notch of the pad.'],
      ['Far Peak Whisperrush', 'The leaning spires frame a tiny white triangle on the farthest blade.'],
      ['Cresting Scrollfern', 'Pale leaflets reach down from the crest of an ink-blue curl.'],
      ['Deep Blue Lanternpear', 'A wave sweeps across the husk, leaving the seed visible as a distant peak beneath its arch.'],
    ],
  }],
  ['agra', {
    windows: [[27.1, 27.28, 77.91, 78.13]],
    motif: 'At the Taj Mahal in Agra, four minarets frame the domed marble mausoleum.',
    source: 'Wikipedia — Taj Mahal',
    url: 'https://en.wikipedia.org/wiki/Taj_Mahal',
    variants: [
      ['Marble Threadbell', 'Four slender stamens stand around an inverted white dome and its silver thread.'],
      ['Fourpoint Sunspindle', 'Four rays rise above the rest, marking the corners of a square around the round heart.'],
      ['Mirrorcourt Tidecup', 'Four upright buds and a domed bloom make a second flower in the water below.'],
      ['Twinbank Whisperrush', 'Two pairs of spires stand on opposite banks around a low mound of pearl moss.'],
      ['Ivory Scrollfern', 'Four pale leaflets stand straight while the tip arches over them.'],
      ['Mooncourt Lanternpear', 'Four ivory ribs cast long shadows across the fruit’s round marble glow.'],
    ],
  }],
  ['sydney', {
    windows: [[-34.01, -33.75, 150.93, 151.25]],
    motif: 'Jørn Utzon designed the roof shells of Sydney Opera House as sections of a single sphere.',
    source: 'Sydney Opera House — The spherical solution',
    url: 'https://www.sydneyoperahouse.com/our-story/the-spherical-solution',
    variants: [
      ['Shellchime Threadbell', 'Curved white panels slide past one another when the thread catches a sea breeze.'],
      ['Harbour Sunspindle', 'The rays fold inward after sunset to rebuild a hollow ball.'],
      ['Shellfleet Tidecup', 'A fleet of curved petals parts at the bow to make room for the pad’s notch.'],
      ['Windroof Whisperrush', 'Two shell-shaped sheaths lean apart to let the velvet spires through.'],
      ['Roundcut Scrollfern', 'Every leaflet cups the same invisible globe, from the broad base to the tiny curl.'],
      ['Pearlroof Lanternpear', 'The husk opens in sweeping white shells that fit back together around a light.'],
    ],
  }],
]);

// Same index order as plants.js. These are shape comparisons, not identifications.
const botany = [
  ['Canterbury bells', 'Campanula medium', 'The broad bell-shaped flowers flare at the rim.', 'campanula-medium'],
  ['Common sunflower', 'Helianthus annuus', 'Ray florets surround a crowded centre of tiny disc florets.', 'helianthus-annuus'],
  ['Water lilies', 'Nymphaea', 'Rounded floating leaves and layered flowers meet at the water’s surface.', 'nymphaea'],
  ['Broadleaf cattail', 'Typha latifolia', 'Long flat leaves rise beside dense brown cylindrical flower spikes.', 'typha-latifolia'],
  ['Lady fern', 'Athyrium filix-femina', 'Young fronds unfurl from tightly coiled fiddleheads.', 'athyrium-filix-femina'],
  ['Ground cherries', 'Physalis', 'The calyx expands into a papery husk around the fruit.', 'physalis'],
];

// Fictional watercolour and repeat motifs, keyed only by unlocked story IDs.
const patterns=new Map([
  ['kew',['#854631','#d58b39','M0 28Q16 31 32 10Q48 31 64 28']],
  ['carolinas',['#303946','#9ba8b6','M-16 48L16 0M16 48L48 0M48 48L80 0']],
  ['kanagawa',['#274985','#6ab3cb','M0 28C22 28 22 3 41 10Q57 17 41 22Q36 15 32 22Q45 34 64 28']],
  ['agra',['#967564','#ead6b3','M0 40Q0 20 32 5Q64 20 64 40M32 5V0']],
  ['sydney',['#50787d','#abd7ce','M0 40Q2 11 48 6Q24 22 32 40Q40 13 64 12']]
]);
export const folklorePattern=key=>patterns.get(key);

export function heritage(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return 'general';
  for (const [key, region] of regions) {
    if (region.windows.some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e)) {
      return key;
    }
  }
  return 'general';
}

export function inspiration(key, i) {
  if (!Number.isInteger(i) || i < 0 || i >= botany.length) {
    return { title: '', note: '', source: '', url: '', botanical: '', botanicalUrl: '' };
  }
  const [name, latin, feature, slug] = botany[i];
  const botanical = `${name} (${latin}) — ${feature}`;
  const botanicalUrl = `https://plants.ces.ncsu.edu/plants/${slug}/`;
  const region = regions.get(key);
  if (!region) {
    return { title: name, note: feature, source: 'NC State Extension — Plant Toolbox', url: botanicalUrl, botanical, botanicalUrl };
  }
  const [title, story] = region.variants[i];
  const note = `${region.motif} Fictional variant: ${story}`;
  return { title, note, source: region.source, url: region.url, botanical, botanicalUrl };
}
