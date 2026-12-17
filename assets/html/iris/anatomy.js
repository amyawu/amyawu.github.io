// NC State Extension Plant Toolbox. Links are attribution, not data endpoints.
// Drawing parameters describe a representative flowering shoot, not diagnostic
// limits. In particular, ray counts and the number of flowers shown are sampled.
const profiles=new Map();
// HSL bounds are illustration choices based on each linked Flower Description,
// not measured colours. They constrain both ends of the full-colour petal wash.
function species(name,drawing,pigment,traits) {
  const key=name.toLowerCase();
  profiles.set(key,{
    source:`https://plants.ces.ncsu.edu/plants/${key.replace(' ','-')}/`,
    traits:{'Life cycle':'Herbaceous perennial',...traits},drawing:{...drawing,pigment}
  });
}

species('Trillium grandiflorum',{parts:3,width:.78,foliage:'whorl'},
  {h:[330,350],s:[20,48],l:[91,99]}, {
  'Growth habit':'Upright woodland wildflower',Stem:'Stout, smooth, green to reddish green',
  'Leaf shape':'Broadly ovate, nearly stalkless leaf-like bracts','Leaf arrangement':'One whorl of three bracts','Leaf margin':'Entire',
  Inflorescence:'Solitary flower on an erect or leaning stalk above the whorl',Symmetry:'Radial',Petals:'3 broad white petals overlapping at the base, aging pink',
  Fruit:'Six-parted berry-like capsule',Reproduction:'Ant-dispersed seeds; also propagated by division',
  Seasonality:'April–May bloom in North Carolina',Habitat:'Rich forests and moist slopes'
});

species('Sanguinaria canadensis',{parts:8,maxParts:12,width:.34,foliage:'single',lobed:true},
  {h:[40,60],s:[0,12],l:[95,100]}, {
  'Growth habit':'Rhizomatous spring wildflower',Stem:'Underground rhizome with blood-red sap',
  'Leaf shape':'Rounded with 5–9 palmate lobes','Leaf arrangement':'Single basal leaf per flowering shoot','Leaf margin':'Lobed with blunt teeth',
  Inflorescence:'Solitary flower',Symmetry:'Radial',Petals:'Usually 8–12 white petals; counts vary',
  Fruit:'Elongated capsule',Reproduction:'Seeds and spreading rhizomes',Seasonality:'March–April bloom; leaf persists into summer',Habitat:'Shaded woodland'
});

species('Claytonia virginica',{parts:5,width:.53,foliage:'pair',narrow:true,cluster:3},
  {h:[326,346],s:[40,72],l:[80,99]}, {
  'Growth habit':'Low spring wildflower',Stem:'Thin, smooth and somewhat succulent',
  'Leaf shape':'Grass-like, linear to lanceolate','Leaf arrangement':'Opposite pair on the stem; some basal leaves','Leaf margin':'Entire',
  Inflorescence:'Loose terminal cluster',Symmetry:'Radial',Petals:'5 white to pink petals with darker pink stripes',
  Fruit:'Oval capsule enclosed by two sepals',Reproduction:'Seed or division',Seasonality:'Spring bloom',Habitat:'Moist woodland'
});

species('Geranium maculatum',{parts:5,width:.65,foliage:'pair',lobed:true,cluster:3},
  {h:[280,338],s:[42,68],l:[65,89]}, {
  'Growth habit':'Clumping woodland herb',Stem:'Round, hairy, green or reddish',
  'Leaf shape':'Palmately divided','Leaf arrangement':'Basal leaves and opposite stem leaves','Leaf margin':'Lobed and serrate',
  Inflorescence:'Clusters of 2–5 upward-facing flowers',Symmetry:'Radial',Petals:'5 pink to lilac petals with fine nectar guides',
  Fruit:'Beaked capsule',Reproduction:'Seed or division',Seasonality:'Spring to early summer bloom',Habitat:'Moist, nutrient-rich woods'
});

species('Phlox divaricata',{parts:5,width:.6,foliage:'opposite',narrow:true,cluster:5,notched:true},
  {h:[215,282],s:[45,75],l:[60,87]}, {
  'Growth habit':'Low, spreading clumps',Stem:'Hairy and sticky',
  'Leaf shape':'Lanceolate to elliptic','Leaf arrangement':'Opposite',
  Inflorescence:'Loose terminal clusters',Symmetry:'Radial',Petals:'Lilac, rose or blue fused tube ending in 5 flat, notched lobes',
  Fruit:'Capsule',Reproduction:'Seed, layering or division',Seasonality:'Spring bloom',Habitat:'Moist, shaded forest floor'
});

species('Asclepias syriaca',{parts:5,width:.48,foliage:'opposite',cluster:13},
  {h:[276,340],s:[22,44],l:[64,85]}, {
  'Growth habit':'Upright, colony-forming herb',Stem:'Contains milky sap',
  'Leaf shape':'Thick, oblong blades with downy undersides','Leaf arrangement':'Opposite',
  Inflorescence:'Domed umbels in leaf axils, up to 100 flowers each',Symmetry:'Radial',Petals:'5 reflexed pink to lavender petals per flower',
  Fruit:'Inflated, prickly follicle',Reproduction:'Seed or root cuttings',Seasonality:'Summer bloom',Habitat:'Sunny, well-drained open ground'
});

species('Bellis perennis',{parts:20,maxParts:28,width:.13,foliage:'rosette',disc:'yellow'},
  {h:[335,360],s:[52,80],l:[52,99]}, {
  'Growth habit':'Low, rhizomatous rosette',Stem:'Short, leafless flowering stalk',
  'Leaf shape':'Spoon-shaped to obovate','Leaf arrangement':'Basal rosette','Leaf margin':'Toothed or lobed',
  Inflorescence:'Single composite head per stalk',Symmetry:'Radial head',Petals:'Petal-like white, pink or red ray florets around yellow disc florets',
  Fruit:'Achene',Reproduction:'Seed or division',Seasonality:'Spring to summer bloom',Habitat:'Cool, moist, fertile ground'
});

species('Coreopsis lanceolata',{parts:8,width:.39,foliage:'opposite',narrow:true,disc:'yellow',notched:true},
  {h:[44,56],s:[82,100],l:[48,70]}, {
  'Growth habit':'Upright prairie wildflower',Stem:'Smooth, round and green',
  'Leaf shape':'Linear to lance-shaped','Leaf arrangement':'Opposite','Leaf margin':'Entire or occasionally lobed',
  Inflorescence:'Composite head on a long stalk',Symmetry:'Radial head',Petals:'Often 8 notched yellow ray florets around yellow disc florets',
  Fruit:'Cypsela (dry, one-seeded fruit)',Reproduction:'Seed or division',Seasonality:'April–June bloom',Habitat:'Prairies, glades, fields and roadsides'
});

species('Rudbeckia hirta',{parts:10,maxParts:20,width:.21,foliage:'alternate',disc:'dark'},
  {h:[5,48],s:[78,100],l:[46,65]}, {
  'Life cycle':'Biennial or short-lived perennial','Growth habit':'Upright, sometimes branching',Stem:'Grooved and bristly',
  'Leaf shape':'Lanceolate, ovate or spoon-shaped','Leaf arrangement':'Alternate','Leaf margin':'Entire to serrate',
  Inflorescence:'Composite head with a dark domed disc',Symmetry:'Radial head',Petals:'10–20 yellow-orange to reddish ray florets',
  Reproduction:'Seed',Seasonality:'May–July bloom; seeds mature in late summer',Habitat:'Sunny fields and meadows'
});

species('Echinacea purpurea',{parts:12,maxParts:18,width:.18,foliage:'alternate',disc:'cone'},
  {h:[275,328],s:[40,73],l:[54,81]}, {
  'Growth habit':'Tall, upright herb',Stem:'Stiff, light green with purple streaks',
  'Leaf shape':'Rough, ovate to lanceolate','Leaf arrangement':'Alternate','Leaf margin':'Entire to toothed',
  Inflorescence:'Single composite head atop each flowering stem',Symmetry:'Radial head',Petals:'Drooping pink-purple ray florets around a spiny brown cone of disc florets',
  Fruit:'Small four-sided achene',Reproduction:'Seed, division or root cuttings',Seasonality:'Summer bloom',Habitat:'Sunny, well-drained sites'
});

export function anatomyFor(scientificName) {
  if (typeof scientificName==='string') return profiles.get(scientificName.trim().replace(/\s+/g,' ').toLowerCase());
}
