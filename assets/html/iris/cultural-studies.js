// Coordinates represent a tradition or a representative city, never a specimen.
export const originalPlaces={
  rosette:[53.35,-6.26],rose:[42.62,25.39],cherry:[35.01,135.77],lily:[48.86,2.35],
  dandelion:[53.48,-2.24],foxglove:[51.45,-2.59],orchid:[37.58,36.93],cactus:[19.43,-99.13],
  hydrangea:[35.32,139.55],willow:[30.25,120.15],bonsai:[35.93,139.63],lotus:[25.32,82.97],
  tulip:[45.4,-75.71],poppy:[45.42,-75.69],marigold:[17.06,-96.73],chrysanthemum:[34.8,114.31],
  hibiscus:[14.72,-17.47],daffodil:[51.88,-5.27],camellia:[34.75,139.36],sunflower:[50.45,30.52],
  iris:[43.76,11.27],lavender:[51.36,-0.16],fern:[-38.14,176.25],vine:[38.42,27.14]
};
const wiki=page=>`https://en.wikipedia.org/wiki/${page}`;
const emblem=wiki('Floral_emblem');
const national=wiki('List_of_national_flowers');
const states=wiki('List_of_U.S._state_and_territory_flowers');
const canada=province=>`https://www.canada.ca/en/canadian-heritage/services/provincial-territorial-symbols-canada/${province}.html`;
const japan='https://www.japan-guide.com/e/e2423.html';
const australia='https://www.anbg.gov.au/emblems/';
const publishers={
  'www.canada.ca':'Canadian Heritage','www.gov.za':'South African Government',
  'www.anbg.gov.au':'Australian National Botanic Gardens','www.japan-guide.com':'Japan Guide',
  'www.doc.govt.nz':'Department of Conservation','jis.gov.jm':'Jamaica Information Service',
  'en.wikipedia.org':'Wikipedia'
};
// Stable save ID, common name, place, latitude, longitude, illustration family,
// hue, cultural note, citation, optional pale wash. Families are not taxonomy.
export const studies=[
  ['dogwood','Pacific dogwood','British Columbia, Canada',48.43,-123.37,'cherry',52,'British Columbia adopted the white-flowering Pacific dogwood as its floral emblem in 1956.',canada('british-columbia'),true],
  ['prairiecrocus','Prairie crocus','Manitoba, Canada',49.9,-97.14,'tulip',270,'Schoolchildren chose the prairie crocus as Manitoba’s floral emblem.',canada('manitoba')],
  ['trillium','White trillium','Ontario, Canada',43.65,-79.38,'flower',55,'Ontario adopted this three-petalled woodland flower as its emblem in 1937.',canada('ontario'),true],
  ['violet','Purple violet','New Brunswick, Canada',45.96,-66.64,'flower',266,'New Brunswick chose the purple violet as its provincial flower.',canada('new-brunswick')],
  ['mayflower','Mayflower','Nova Scotia, Canada',44.65,-63.57,'flower',338,'Nova Scotia formally recognized this fragrant spring emblem in 1901.',canada('nova-scotia'),true],
  ['forgetmenot','Alpine forget-me-not','Alaska, USA',58.3,-134.42,'flower',213,'Alaska chose the forget-me-not as its territorial flower in 1917.',states],
  ['saguaro','Saguaro blossom','Arizona, USA',32.22,-110.97,'cactus',48,'The white blossom of the saguaro cactus is Arizona’s state flower.',states,true],
  ['columbine','Colorado blue columbine','Colorado, USA',39.74,-104.99,'iris',241,'Colorado chose the blue-and-white mountain wildflower as its state flower in 1899.',states],
  ['californiapoppy','California poppy','California, USA',38.58,-121.49,'poppy',31,'California adopted the golden California poppy as its state flower in 1903.',states],
  ['bluebonnet','Texas bluebonnet','Texas, USA',30.27,-97.74,'lavender',230,'Texas first adopted the bluebonnet in 1901 and later extended the designation to other bluebonnets.',states],
  ['ceibo','Ceibo','Argentina',-34.6,-58.38,'cherry',356,'The scarlet blossoms of the ceibo tree are Argentina’s national flower.',emblem],
  ['copihue','Copihue','Chile',-38.74,-72.59,'foxglove',348,'Chile’s national flower grows on a climber with hanging bell-shaped blooms.',emblem],
  ['cantuta','Cantuta','Peru',-13.53,-71.97,'foxglove',8,'The name of this Peruvian floral emblem comes from the Quechua word qantu.',emblem],
  ['lignumvitae','Lignum vitae','Jamaica',17.97,-76.79,'cherry',235,'Jamaica’s national flower grows on the lignum vitae tree.', 'https://jis.gov.jm/information/symbols/'],
  ['yellowelder','Yellow elder','The Bahamas',25.04,-77.35,'daffodil',49,'The golden trumpet-shaped yellow elder is the national flower of The Bahamas.',emblem],
  ['prideofbarbados','Pride of Barbados','Barbados',13.1,-59.62,'hibiscus',18,'Barbados recognizes this fiery orange-red blossom as its national flower.',emblem],

  ['plumblossom','Plum blossom','Taiwan',25.03,121.57,'cherry',338,'The plum blossom, Taiwan’s floral emblem, symbolizes resilience in winter.',emblem],
  ['wisteria','Japanese wisteria','Kameido, Japan',35.7,139.82,'willow',275,'Visitors gather at Kameido Shrine in spring to see the hanging wisteria blossoms.',japan],
  ['mossphlox','Moss phlox','Mount Fuji, Japan',35.44,138.6,'flower',318,'The Fuji Shibazakura Festival celebrates carpets of pink moss phlox.',japan],
  ['nemophila','Baby blue eyes','Hitachinaka, Japan',36.4,140.6,'poppy',211,'Visitors to Hitachi Seaside Park in spring can see hills covered with blue nemophila.',japan],
  ['rhododendron','Tree rhododendron','Nepal',28.21,83.99,'hydrangea',352,'Rhododendron arboreum is Nepal’s national flower.',emblem],
  ['shapla','Shapla water lily','Bangladesh',23.81,90.41,'lotus',245,'The water lily, known as shapla, is Bangladesh’s national flower.',emblem,true],
  ['sampaguita','Sampaguita','Philippines',14.6,120.98,'camellia',48,'Sampaguita, the Philippine national flower, is woven into garlands.',emblem,true],
  ['rafflesia','Giant rafflesia','Sumatra, Indonesia',-3.8,102.27,'hibiscus',12,'Indonesia recognizes Rafflesia arnoldii as puspa langka, its rare floral emblem.',emblem],
  ['frangipani','Frangipani','Laos',17.98,102.63,'flower',45,'The frangipani, known as champa, is a national symbol of Laos.',emblem,true],
  ['goldenshower','Golden shower tree','Thailand',13.76,100.5,'willow',51,'Ratchaphruek, the golden shower tree, bears Thailand’s national flower.',emblem],
  ['goldenwattle','Golden wattle','Australia',-35.28,149.13,'dandelion',49,'The golden wattle is Australia’s national floral emblem.',australia],
  ['waratah','Waratah','New South Wales, Australia',-33.87,151.21,'chrysanthemum',352,'New South Wales chose the waratah as its floral emblem.',australia],
  ['kangaroopaw','Red and green kangaroo paw','Western Australia',-31.95,115.86,'foxglove',5,'The red and green kangaroo paw represents Western Australia.',australia],
  ['desertpea','Sturt’s desert pea','South Australia',-34.93,138.6,'orchid',358,'South Australia’s floral emblem is Sturt’s desert pea.',australia],
  ['pohutukawa','Pōhutukawa','Aotearoa New Zealand',-36.85,174.76,'cherry',355,'Crimson December flowers earned pōhutukawa the name New Zealand Christmas tree.','https://www.doc.govt.nz/nature/native-plants/pohutukawa/'],
  ['tagimoucia','Tagimoucia','Taveuni, Fiji',-16.83,179.97,'foxglove',347,'A Fijian legend tells of a young woman’s tears becoming red and white flowers.',wiki('Medinilla_waterhousei')],

  ['kingprotea','King protea','South Africa',-33.93,18.42,'lotus',338,'South Africa’s national flower is known for its enormous flower heads.','https://www.gov.za/about-sa/national-flower'],
  ['boucle','Boucle d’oreille','Mauritius',-20.46,57.32,'hibiscus',355,'The hanging red flower called boucle d’oreille is a national symbol of Mauritius.',national],
  ['yellowtrumpet','Yellow trumpet','Nigeria',9.08,7.4,'daffodil',52,'Costus spectabilis, the yellow trumpet, is Nigeria’s national flower.',national],
  ['flamelily','Flame lily','Zimbabwe',-17.83,31.03,'iris',12,'Zimbabwe’s national flower is Gloriosa superba, the flame lily.',national],
  ['jasmine','Jasmine','Tunisia',36.81,10.18,'flower',55,'Jasmine is a floral symbol of Tunisia.',national,true],
  ['argan','Argan','Morocco',30.43,-9.6,'tree',82,'In Morocco, argan oil accompanies breakfast bread and couscous.',wiki('Argan_oil')],
  ['cedar','Lebanon cedar','Lebanon',34.25,36.01,'tree',142,'A green cedar occupies the centre of Lebanon’s flag.',wiki('Flag_of_Lebanon')],
  ['arfaj','Arfaj','Kuwait',29.38,47.98,'dandelion',49,'This yellow-flowering desert shrub is Kuwait’s national flower.',wiki('Rhanterium_epapposum')],
  ['cyclamen','Cyprus cyclamen','Cyprus',34.92,32.88,'orchid',326,'Cyclamen cyprium is endemic to Cyprus and serves as its national flower.',wiki('Cyclamen_cyprium'),true],
  ['anemone','Crown anemone','Israel',31.45,34.6,'poppy',356,'The red anemone, known as calanit, was chosen as Israel’s national flower in 2013.',national],
  ['cornflower','Cornflower','Estonia',59.44,24.75,'chrysanthemum',222,'Estonia’s floral emblem, the cornflower, has traditionally been associated with bread.',wiki('Centaurea_cyanus')],
  ['thistle','Thistle','Scotland',55.95,-3.19,'dandelion',288,'The thistle has been a Scottish emblem since medieval times.',wiki('Thistle')],
  ['rue','Common rue','Lithuania',54.69,25.28,'flower',56,'Rue traditionally represented maidenhood in Lithuanian weddings.',wiki('Ruta_graveolens')],
  ['carnation','Red carnation','Portugal',38.72,-9.14,'rose',354,'Flowers distributed during the 1974 uprising gave the Carnation Revolution its name.',wiki('Carnation_Revolution')],
  ['leek','Leek','Wales',51.48,-3.18,'hydrangea',278,'The leek is a Welsh emblem worn on St David’s Day.',wiki('Leek')],
  ['peony','Peony','Romania',44.43,26.1,'rose',342,'Romania chose the peony as its national flower.',national]
].map(([key,name,place,lat,lon,form,hue,note,url,pale=false])=>({
  key,name,place,lat,lon,form,hue,note,url,pale,source:publishers[new URL(url).hostname]
}));
