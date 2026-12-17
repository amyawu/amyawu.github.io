// Pen drawings share a 48-unit square so labels and icon silhouettes line up.
const strokes = {
  cottage:'M3 23L23 4L45 23M8 20L9 42H39L40 20M31 11V6H37L38 17M18 42L18 29Q24 23 29 29V42M25 35h1M20 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  drop:'M24 4C22 14 10 23 10 30A14 14 0 0 0 38 30C38 21 27 13 24 4ZM16 31Q16 37 23 38',
  wander:'M22 5C8 6 1 21 7 33S29 48 39 37S43 7 25 5L22 5ZM23 5V1M25 43V47M5 24H1M43 23H47M33 13L27 27L15 35L21 20ZM21 20L27 27 M13 11L15 14M36 34L39 37M35 10L33 13M9 35L12 33',
  garden:'M11 26L37 25L38 30L10 31ZM13 31L17 43Q24 46 32 43L35 30M18 34L20 41M24 26Q27 16 17 10M24 19Q29 12 35 10M21 16Q8 19 6 5Q20 4 21 16ZM27 16Q26 5 42 4Q40 19 27 16ZM24 24Q20 17 11 22Q17 27 24 24M30 36L31 33',
  journal:'M8 8Q17 4 36 5L40 38L15 44Q8 44 9 38ZM15 44L12 8M9 38L38 33M11 41L38 36M30 36L31 46L27 43L25 46L25 37M24 29Q22 20 29 12M24 24Q15 22 17 15Q24 15 24 24ZM24 27Q25 20 33 20Q33 27 24 27ZM26 16Q24 10 31 9Q33 14 26 16Z',
  sketch:'M6 41Q13 18 26 7Q34 0 42 5Q43 13 36 20L29 22L33 23Q27 33 11 32M8 37Q20 19 35 10M15 28L19 17M21 22L29 19M25 18L28 10M14 40Q19 36 23 39T33 39T43 40M10 44Q18 41 27 44',
  shared:'M4 16L23 5L44 17V38L5 39ZM5 17L24 30L44 17M5 38L18 26M43 37L30 26M24 24C5 15 23 9 24 16C27 9 41 15 24 24ZM9 35L14 31M32 12L38 16',
  settings:'M20 6L21 2H27L29 8L33 10L38 7L42 12L39 17L41 20L46 21V27L40 29L38 33L41 38L36 42L31 39L27 41L26 46H20L19 40L15 38L10 41L6 36L9 31L7 27L2 26L3 20L8 18L10 14L7 10L12 6L16 9L20 6ZM23 15C10 16 13 35 25 33C38 31 34 14 23 15ZM20 11L23 10M12 28Q14 34 18 35',
  walk:'M29 7A4 4 0 1 0 21 7A4 4 0 1 0 29 7M11 27L15 17L24 14L31 22L40 23M24 15L21 27L30 32L33 44M21 27L16 38L6 41M10 44L16 41M35 44H38',
  controls:'M17 12Q23 14 31 12Q41 10 44 32C45 44 36 38 31 31L17 31C7 43 1 40 4 28Q7 10 17 12ZM14 18V26M10 22H18M30 24A1.5 1.5 0 1 0 33 24A1.5 1.5 0 1 0 30 24M35 19A1.5 1.5 0 1 0 38 19A1.5 1.5 0 1 0 35 19M22 27H26',
  seed:'M23 35C8 34 10 18 28 7Q46 29 23 35ZM15 28Q17 20 25 14M21 38Q25 41 23 46M7 43L13 42M30 42H40',

  meadow:'M4 39Q22 35 44 39M23 37L24 17C13 21 13 10 21 12C18 3 29 3 27 12C35 6 38 17 30 17C36 25 24 26 24 17M23 34Q20 24 10 25Q12 34 23 34M24 36Q28 27 36 28Q32 35 24 36M8 36L5 31M38 36L43 28',
  pond:'M3 33Q23 26 45 33Q29 39 3 33M10 40L21 39M27 42H39M26 31Q24 13 15 12M15 32L12 18M32 30L35 13M33 17Q30 6 36 5Q41 5 37 17ZM12 20Q4 7 10 7Q13 6 15 18ZM21 26L17 21',
  grove:'M15 4L6 20L11 19L3 30L14 29L15 40M16 30L25 30L19 19L24 20L15 4M32 10L24 23L29 22L23 33L33 32V40M35 32H44L37 22H41L32 10M5 42Q22 38 43 41M15 32V16'
};
// Only wash enclosed shapes. Filling the entire ink path would join open
// strokes (stems, legs and hatching) with straight lines across the drawing.
const contour=(name,...indices)=>{
  const paths=strokes[name].split(/(?=M)/);
  return indices.map(i=>paths[i]+'Z').join('');
};
const interiors={
  bird:'M10 9C14 1 26 3 28 12C29 17 35 19 37 28L43 44L27 31C16 32 9 26 11 16Q7 16 6 21Q2 11 10 9Z',
  cottage:'M8 18.25L23 4L31 10.9V6H37L38 17H37.9L40 18.7V20L39 42H9L8 20Z'+contour('cottage',5),
  drop:contour('drop',0),wander:contour('wander',0),
  garden:contour('garden',0,1,5,6,7),journal:contour('journal',0)+ 'M25 42L30 41L31 46L27 43L25 46Z',
  sketch:contour('sketch',0),settings:contour('settings',0,1),
  walk:contour('walk',0),controls:contour('controls',0),seed:contour('seed',0),
  meadow:contour('meadow',1,2,3,4),pond:contour('pond',0,6,7),
  grove:'M15 4L6 20L11 19L3 30L25 30L19 19L24 20ZM32 10L24 23L29 22L23 33L44 32L37 22H41Z'
};
export function iconWash(name,texture) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=texture.width;
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/48,canvas.height/48);
  ctx.clip(new Path2D(interiors[name]),'evenodd');
  ctx.drawImage(texture,0,0,48,48);
  return canvas.toDataURL();
}

export function icon(name) {
  return `<svg class="glyph" data-glyph="${name}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${strokes[name]}"/></svg>`;
}

export function emptyPlot(index) {
  const details = [
    'M31 62Q25 49 20 50Q22 60 31 62Q28 48 33 44Q38 52 31 62M31 62Q37 52 43 54Q38 62 31 62',
    'M132 65L134 48Q118 51 125 42Q133 30 143 42Q150 49 134 48L138 65M130 43H131M136 40H137M139 45H140M122 66L119 57M122 66L126 59',
    'M30 62Q46 48 31 38Q19 29 11 41Q4 53 18 62ZM22 61L21 49Q29 49 31 43Q20 41 21 49Q18 41 14 45Q15 49 21 49',
    'M122 66Q123 49 139 52Q154 60 141 66ZM126 62Q133 55 139 62M144 63L150 53M117 66L111 55M117 66L118 57',
    'M32 63L24 40M29 50Q14 54 15 44Q23 43 29 50M28 47Q27 36 36 35Q38 43 28 47M24 41Q16 38 20 32Q26 32 24 41',
    'M125 60Q123 49 136 46Q146 47 147 57Q147 65 138 65Q129 64 132 55Q135 49 141 56Q142 61 137 60M137 66H116Q106 65 112 58L109 52M115 58L117 52'
  ];
  return `<svg class="plot-art" viewBox="0 0 164 104" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
    <path fill="#f5f5f5" d="M12 71Q7 83 30 88Q106 104 144 85Q163 74 148 66Z"/>
    <path fill="#fff" d="M14 68C38 51 142 53 151 69C162 87 17 91 12 74Z"/>
    <path d="M26 74L35 72M52 74L57 72M44 79H48M130 75L138 74M39 66L44 65M114 69L118 68M105 77H112M21 84L23 80M24 86L27 82M32 87L34 84M43 89L44 86M142 85L145 80"/>
    <path d="${details[index]}" fill="#fff"/>
    <g class="plant-plus"><circle cx="82" cy="46" r="20" fill="#fff"/><path d="M82 36V56M72 46H92" stroke-width="2"/></g>
  </svg>`;
}
