import {originalPlaces,studies} from './cultural-studies.js';
import {metres} from './flora.js';

// A place describes the cited tradition, not a native range or a GPS sighting.
export const regional = [
  {
    "key": "rosette", "name": "Common houseleek", "place": "Ireland",
    "note": "Irish folklore tells of placing houseleeks over doorways in the belief that they protected homes from lightning.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Sempervivum_tectorum#Folklore_and_herbalism"
  },
  {
    "key": "rose", "name": "Rose", "place": "Rose Valley, Bulgaria",
    "note": "Villages around Kazanlak reenact rose-picking rituals during the May and June harvest.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Rose_Valley,_Bulgaria"
  },
  {
    "key": "cherry", "name": "Cherry blossom", "place": "Japan",
    "note": "People follow the spring blossom forecast to plan hanami, gatherings to admire the flowering cherry trees.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Hanami"
  },
  {
    "key": "lily", "name": "Lily of the valley", "place": "France",
    "note": "Selling lily of the valley on May 1 is a Labour Day tradition known as La Fête du Muguet.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Lily_of_the_valley"
  },
  {
    "key": "dandelion", "name": "Dandelion", "place": "British Isles",
    "note": "The traditional drink dandelion and burdock was made from the fermented roots of both plants.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Dandelion_and_burdock"
  },
  {
    "key": "foxglove", "name": "Foxglove", "place": "Britain",
    "note": "One theory traces the English name to a belief that foxes wore the flowers on their paws to tread silently.",
    "source": "Woodland Trust", "url": "https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/foxglove/"
  },
  {
    "key": "orchid", "name": "Orchid", "place": "Turkey and the Levant",
    "note": "Traditional winter salep is a drink thickened with flour made from orchid tubers.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Salep"
  },
  {
    "key": "cactus", "name": "Prickly pear cactus", "place": "Mexico",
    "note": "In huevos con nopales, cooks pair the fleshy pads of the nopal cactus with eggs.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Nopal"
  },
  {
    "key": "hydrangea", "name": "Hydrangea", "place": "Japan",
    "note": "For Buddha’s birthday on April 8, celebrants pour amacha, a tea made from fermented hydrangea leaves, over small Buddha statues.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Amacha"
  },
  {
    "key": "willow", "name": "Willow", "place": "China",
    "note": "At Qingming, some families hang willow branches on gates or front doors to ward off wandering spirits.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Willow"
  },
  {
    "key": "bonsai", "name": "Bonsai", "place": "Japan",
    "note": "The Japanese art of growing and shaping miniature trees in containers developed from Chinese penjing.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Bonsai"
  },
  {
    "key": "lotus", "name": "Sacred lotus", "place": "India",
    "note": "In Hindu temples, devotees offer lotus flowers to Lakshmi.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Nelumbo_nucifera"
  },
  {
    "key": "tulip", "name": "Tulip", "place": "Ottawa, Ontario, Canada",
    "note": "Each May, the Canadian Tulip Festival brings visitors to Ottawa’s Commissioners Park to see hundreds of thousands of tulips.",
    "source": "Canadian Tulip Festival", "url": "https://tulipfestival.ca/"
  },
  {
    "key": "poppy", "name": "Poppy", "place": "Canada",
    "note": "The Royal Canadian Legion recommends wearing a remembrance poppy on the left lapel, close to the heart.",
    "source": "Royal Canadian Legion", "url": "https://www.legion.ca/remembrance/the-poppy/how-to-wear-a-poppy"
  },
  {
    "key": "marigold", "name": "Mexican marigold", "place": "Mexico",
    "note": "For Día de los Muertos, families decorate graveside altars with orange marigolds called cempasúchil.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Day_of_the_Dead"
  },
  {
    "key": "chrysanthemum", "name": "Chrysanthemum", "place": "China",
    "note": "Drinking chrysanthemum wine is a custom of the Double Ninth Festival, held on the ninth day of the ninth lunar month.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Double_Ninth_Festival"
  },
  {
    "key": "hibiscus", "name": "Roselle hibiscus", "place": "Senegal",
    "note": "Bissap, an infusion of deep red roselle calyces, is often served chilled.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Hibiscus_tea"
  },
  {
    "key": "daffodil", "name": "Daffodil", "place": "Wales",
    "note": "People wear daffodils as a symbol of Wales on St David’s Day.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Saint_David%27s_Day"
  },
  {
    "key": "camellia", "name": "Japanese camellia", "place": "Japan",
    "note": "Tsubaki oil from Japanese camellia seeds has a traditional use as hair oil.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Camellia_oil"
  },
  {
    "key": "sunflower", "name": "Sunflower", "place": "Ukraine",
    "note": "Ukrainians observing Orthodox Lent traditionally cooked with sunflower oil in place of butter or lard.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Common_sunflower"
  },
  {
    "key": "iris", "name": "Iris", "place": "Florence, Tuscany, Italy",
    "note": "For Florence’s annual international competition, irises from breeders worldwide grow for three years at the Giardino dell’Iris before judging.",
    "source": "Società Italiana dell’Iris", "url": "https://societaitalianairis.com/il-concorso/"
  },
  {
    "key": "lavender", "name": "Lavender", "place": "Carshalton, London, England",
    "note": "Carshalton Lavender opens its field for a July harvest weekend when visitors can pick their own lavender.",
    "source": "Carshalton Lavender", "url": "https://carshaltonlavender.org/annual-harvest/"
  },
  {
    "key": "fern", "name": "Silver fern", "place": "Aotearoa New Zealand",
    "note": "In Māori carving, the koru spiral evokes an unfurling silver fern frond and represents new life and growth.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Koru"
  },
  {
    "key": "vine", "name": "Grapevine", "place": "Eastern Mediterranean",
    "note": "Cooks roll grape leaves around rice, minced meat or both to make sarma.",
    "source": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Stuffed_leaves"
  }
];

for (const item of regional) [item.lat,item.lon]=originalPlaces[item.key];
regional.push(...studies);
export const regionalByKey=new Map(regional.map(item=>[item.key,item]));
// Only link unambiguous species; a shared drawing family isn't an identification.
export const taxa={
  rosette:'Sempervivum tectorum',lily:'Convallaria majalis',foxglove:'Digitalis purpurea',lotus:'Nelumbo nucifera',
  marigold:'Tagetes erecta',hibiscus:'Hibiscus sabdariffa',camellia:'Camellia japonica',sunflower:'Helianthus annuus',
  dogwood:'Cornus nuttallii',trillium:'Trillium grandiflorum',mayflower:'Epigaea repens',saguaro:'Carnegiea gigantea',
  columbine:'Aquilegia coerulea',californiapoppy:'Eschscholzia californica',ceibo:'Erythrina crista-galli',
  copihue:'Lapageria rosea',cantuta:'Cantua buxifolia',yellowelder:'Tecoma stans',prideofbarbados:'Caesalpinia pulcherrima',
  plumblossom:'Prunus mume',wisteria:'Wisteria floribunda',mossphlox:'Phlox subulata',nemophila:'Nemophila menziesii',
  rhododendron:'Rhododendron arboreum',sampaguita:'Jasminum sambac',goldenshower:'Cassia fistula',
  goldenwattle:'Acacia pycnantha',waratah:'Telopea speciosissima',kangaroopaw:'Anigozanthos manglesii',
  desertpea:'Swainsona formosa',pohutukawa:'Metrosideros excelsa',tagimoucia:'Medinilla waterhousei',
  kingprotea:'Protea cynaroides',boucle:'Ruizia boutoniana',yellowtrumpet:'Costus spectabilis',flamelily:'Gloriosa superba',
  argan:'Argania spinosa',cedar:'Cedrus libani',arfaj:'Rhanterium epapposum',cyclamen:'Cyclamen cyprium',
  anemone:'Anemone coronaria',cornflower:'Centaurea cyanus',rue:'Ruta graveolens',carnation:'Dianthus caryophyllus'
};
export const traditions=new Map(Object.entries(taxa).map(([key,name])=>[name.toLowerCase(),regionalByKey.get(key)]));
const names=new Map(regional.map(item=>[item.name.toLowerCase(),item.form||item.key]));
for (const [name,item] of traditions) names.set(name,item.form||item.key);

// Keep only a coarse area in this document, never the GPS fix or a journey log.
let area;
export const regionalArea=()=>area && {...area};
export const isWorld=id=>typeof id==='string' && id.startsWith('gbif:');
export const isRegional=id=>regionalByKey.has(id) || isWorld(id);
export const isHybrid=id=>typeof id==='string' && /^hybrid:[1-9]\d{0,8}$/.test(id);
// The rounded search centre is too coarse to establish a visit. Use the
// original fix once, keeping only matching catalogue IDs until it expires.
let nearbyKeys=new Set(), checkedAt=0;
export function nearbyTraditions({coords,timestamp}) {
  const {latitude:lat,longitude:lon,accuracy,speed}=coords;
  if (document.hidden || ![lat,lon,accuracy,timestamp].every(Number.isFinite) ||
      Math.abs(lat)>90 || Math.abs(lon)>180 || accuracy<0 || accuracy>40 ||
      Math.abs(Date.now()-timestamp)>20000 || speed>=5) return null;
  return regional.filter(item=>metres({lat,lon},item)+accuracy<=5000);
}
export const inRegion=item=>Math.abs(Date.now()-checkedAt)<=20000 && nearbyKeys.has(item.key);
export function setRegionalArea(coords,timestamp) {
  const nearby=coords && nearbyTraditions({coords,timestamp});
  nearbyKeys=new Set(nearby?.map(item=>item.key));
  checkedAt=timestamp||0;
  if (!coords) return false;
  const {latitude,longitude,accuracy}=coords;
  if (![latitude,longitude,accuracy].every(Number.isFinite) || Math.abs(latitude)>90 ||
      Math.abs(longitude)>180 || accuracy<0 || accuracy>50000) return false;
  area={lat:Math.round(latitude*10)/10,lon:Math.round(longitude*10)/10};
  return true;
}
export function regionalGroups() {
  const alphabetical=(a,b)=>a.name.localeCompare(b.name);
  if (!area) return [['All traditions',[...regional].sort(alphabetical)]];
  const ordered=regional.map(item=>({item,d:metres(area,item)}))
    .sort((a,b)=>a.d-b.d).map(row=>row.item);
  return [['Closest traditions',ordered.slice(0,6)],['Around the world',ordered.slice(6).sort(alphabetical)]];
}
const genera={
  rose:'rosa', cherry:'cerasus', lily:'convallaria', dandelion:'taraxacum', foxglove:'digitalis',
  orchid:'orchis dactylorhiza phalaenopsis cymbidium dendrobium cattleya vanda ophrys cypripedium platanthera epidendrum',
  rosette:'sempervivum echeveria aeonium haworthia graptopetalum agave aloe', cactus:'opuntia',
  hydrangea:'hydrangea', willow:'salix', lotus:'nelumbo nymphaea', tulip:'tulipa', poppy:'papaver eschscholzia',
  marigold:'tagetes', chrysanthemum:'chrysanthemum', hibiscus:'hibiscus', daffodil:'narcissus', camellia:'camellia',
  sunflower:'helianthus', iris:'iris', lavender:'lavandula',
  fern:'fern dryopteris athyrium polystichum pteridium asplenium adiantum nephrolepis matteuccia polypodium onoclea osmunda alsophila cyathea',
  vine:'vitis clematis hedera lathyrus passiflora ipomoea convolvulus parthenocissus wisteria',
  tree:'acer quercus ulmus ficus carpinus pinus juniperus betula fagus malus gleditsia celtis liquidambar populus'
};
const hybridForms=new Set(['flower',...Object.keys(genera),...names.values()]);
hybridForms.delete('fern');
export const canInherit=kind=>hybridForms.has(kind);
for (const [key,list] of Object.entries(genera)) for (const genus of list.split(' ')) names.set(genus,key);
export function growthForm(name) {
  const text=name.trim().toLowerCase();
  if (/^prunus (?:× ?)?(?:serrulata|avium|cerasus|yedoensis|subhirtella|sargentii|speciosa|pendula|campanulata|virginiana|serotina)\b/.test(text)) return 'cherry';
  if (text==='succulent') return 'rosette';
  const genus=text.split(/\s+/)[0];
  return names.get(text) || names.get(genus) || regionalByKey.get(genus)?.form || (regionalByKey.has(genus)?genus:'flower');
}

export function regionalNote(item) {
  const note=document.createElement('p');
  note.className='regional-note';
  const place=document.createElement('strong'), link=document.createElement('a');
  place.textContent=`${item.name} · ${item.place}`;
  link.href=item.url;link.rel='noreferrer';link.target='_blank';link.textContent=`${item.source} ↗`;
  const anchor=document.createElement('small');
  anchor.textContent=`Cultural reference point · ≈ ${item.lat.toFixed(2)}, ${item.lon.toFixed(2)} · not a sighting`;
  note.append(place,document.createElement('br'),item.note,' ',link,document.createElement('br'),anchor);
  return note;
}
