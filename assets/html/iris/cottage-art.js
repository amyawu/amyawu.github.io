const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');

// Only these parts occur in both rooms (including style-specific artwork).
export const sharedParts=['wall','floor','trim','door','glass','mat','window'];
export const finishKey=(room,part)=>sharedParts.includes(part)?`${room}-${part}`:part;

// Vase bases in the same coordinates as the furniture below.
export const ledges={living:[[180,310],[460,270]],office:[[123,263],[510,300]]};

function countryOffice() {
  const books=repeat(7,i=>`<g transform="translate(${i*13} ${i%3*4})"><rect data-surface="books" width="12" height="${48-i%3*4}" rx="1"/><path data-surface="books" d="M2 6h8m-8 3h8M2 ${41-i%3*4}h8"/></g>`);
  return `<g class="study">
    <path data-surface="shelf" d="M50 64H196V371H50ZM60 74H186V360H60ZM60 133H186V141H60ZM60 263H186V270H60ZM60 326H186V333H60Z"/>
    <path data-surface="shelf" d="M43 54H203L198 64H48ZM52 371H68L62 383H53ZM178 371H195L194 383H184Z"/>
    <g transform="translate(63 85)">${books}</g><g transform="translate(184 278) scale(-1 1)">${books}</g>
    <path data-surface="books" d="M157 89L168 86L182 129L171 132ZM64 325V312H92V325ZM66 312V300H94V312ZM64 300V288H92V300ZM70 294H86M66 318H90M68 340H117V357H68ZM127 340H177V357H127ZM87 347H98M146 347H158"/>
    <rect data-surface="board" x="224" y="65" width="231" height="120" rx="7"/><rect data-surface="board" x="230" y="71" width="219" height="108"/>
    <g transform="rotate(-7 275 121)"><path data-surface="board" d="M243 85H304V167H243ZM274 152Q268 125 287 99M276 124Q249 123 255 103Q275 106 276 124M273 141Q275 120 295 120Q292 139 273 141M252 158H274"/><circle data-surface="board" cx="273" cy="89" r="2" fill="black"/></g>
    <g transform="rotate(5 341 119)"><path data-surface="board" d="M319 80H376V155H319ZM345 146Q352 131 348 117M348 118C327 128 328 105 341 110C327 97 351 87 350 105C364 91 376 115 356 114C372 125 350 133 348 118M348 141Q344 127 330 129Q335 142 348 141"/><circle data-surface="board" cx="349" cy="85" r="2" fill="black"/></g>
    <path data-surface="board" d="M386 87H438V119H386ZM395 98H427M395 104H421M395 110H430M381 132H425V167H381ZM387 141H415M387 147H407M387 153H417"/>
    <circle data-surface="clock" cx="517" cy="107" r="36"/><circle data-surface="clock" cx="517" cy="107" r="31"/><path fill="none" d="M517 81v4M517 129v4M490 107h5M539 107h5M501 96L517 107L533 87"/>
    <path data-surface="desk" d="M216 300H567V311H216ZM226 311H240V393H226ZM446 311H555V385H446ZM454 317H547V343H454ZM454 350H547V377H454ZM490 327h20v4h-20ZM490 360h20v4h-20Z"/>
    <path data-surface="taskLight" d="M235 300Q241 287 266 295L272 300ZM251 294L224 235L276 200L279 205L231 237L256 294ZM273 204l13 10M267 230Q272 201 296 210L313 222L281 244Z"/><circle data-surface="taskLight" cx="228" cy="236" r="5"/><circle data-surface="taskLight" cx="277" cy="203" r="4"/>
    <path data-surface="stationery" d="M300 300L313 280Q333 276 353 286Q370 275 395 280L409 300ZM353 286V300M316 286l22 2m-24 3 18 2M365 288l24 -3M365 293l29 -3M421 275L416 245M430 276L437 239M434 271L447 253M411 269H444L440 300H416Z"/>
    <path data-surface="chair" d="M352 359H366V399H352ZM359 395L301 411H316L359 402L401 411H416L366 395ZM350 400L344 420H352L362 401Z"/><circle data-surface="chair" cx="309" cy="415" r="5"/><circle data-surface="chair" cx="408" cy="415" r="5"/><circle data-surface="chair" cx="348" cy="425" r="5"/>
    <rect data-surface="chair" x="292" y="342" width="134" height="20" rx="10"/><path data-surface="chair" d="M340 343L334 309H381L377 343Z"/>
    <rect data-surface="chair" x="304" y="254" width="108" height="81" rx="24"/><rect x="311" y="261" width="94" height="67" rx="15" fill="none" stroke-dasharray="3 4"/>
    <path d="M320 294Q355 289 395 294M355 268V319" fill="none"/>
  </g>`;
}

function countryLiving() {
  return `<g class="lounge">
    <path data-surface="lamp" d="M368 149V349M373 149V349M340 352Q368 337 399 352L401 358H339ZM334 155L348 95H393L409 155ZM351 155L357 96M387 96L392 155M397 156V180"/><circle data-surface="lamp" cx="397" cy="182" r="3"/>
    <path data-surface="art" d="M451 62H545V141H451ZM457 68H539V135H457ZM458 119L482 93L497 108L510 87L538 118M464 126Q495 115 533 126"/><circle data-surface="art" cx="476" cy="83" r="7"/>
    <g transform="translate(85 59)"><rect data-surface="window" width="225" height="139" rx="15"/><rect data-surface="window" x="7" y="7" width="211" height="125"/>
      <circle data-surface="window" cx="155" cy="41" r="16"/><path data-surface="window" d="M8 84Q76 38 143 86Q185 61 217 79V132H8ZM8 103Q90 61 217 110V132H8Z"/>
      <path fill="none" d="M53 132Q58 108 42 73M55 109Q44 88 27 92Q36 105 55 109M52 101Q59 74 74 72Q74 93 52 101M185 132L192 99M189 116Q170 101 168 108Q171 118 189 116M111 8V132M8 65H217"/>
      <path data-surface="curtains" d="M-17 -4H240M-7 -3Q-8 50 18 86Q0 109 -5 150L36 145Q40 116 25 85Q53 39 43 -3ZM4 1Q9 63 21 84M27 91L17 142M225 -3Q236 51 205 86Q218 105 232 148L194 146Q176 117 198 85Q164 45 176 -3ZM193 7Q198 66 202 79M201 94L211 138"/></g>
    <ellipse data-surface="rug" cx="345" cy="393" rx="246" ry="42"/><ellipse cx="345" cy="393" rx="232" ry="36" fill="none" stroke-dasharray="4 5"/>
    <path data-surface="sofa" d="M51 283Q42 238 77 227Q185 212 303 224Q345 228 339 289V349H57ZM57 339V370H69L73 339M321 341V370H333V341"/>
      <path data-surface="sofa" d="M66 284Q127 266 189 282V328H67ZM189 282Q277 270 329 285V328H189ZM59 278Q28 251 31 308L38 352H344L357 300Q357 263 324 278L314 324H73Z"/><path data-surface="cushions" d="M88 250L126 239L140 282L96 289ZM263 230L312 243L301 291L251 279Z"/>
      <path data-surface="table" d="M92 310H267L285 330H74ZM74 330H285V337H74ZM91 337L85 399H95L103 337M260 337L268 399H278L272 337"/>
          <ellipse data-surface="cup" cx="117" cy="318" rx="23" ry="4"/><path data-surface="cup" d="M105 299Q105 319 117 318Q130 318 130 299ZM130 303C145 296 141 314 128 311M114 293Q106 289 115 280M121 292Q116 288 123 284"/>
    <path data-surface="sideboard" d="M379 270H551V280H379ZM389 281H541V361H389ZM397 362V380H408V362M522 362V380H532V362M465 281V360M448 310v13M481 310v13"/>
    <path data-surface="sideboard" d="M399 289H440V351H399ZM490 289H530V351H490Z"/>
    <g fill="none" stroke-width="1">${repeat(10,i=>`<path d="M${395+i*14} 355l4 -4M${113+i*14} 333l3 -2"/>`)}</g>
  </g>`;
}

function country(room) {
  return `
    <path d="M9 348Q367 344 791 348M9 339H790M7 31Q410 35 792 31" fill="none"/>
    <g stroke-width=".85">${repeat(14,i=>`<path d="M${i*61} 349l${(i-6)*11} 94"/>`)}<path d="M0 384H800M0 424H800"/></g>
    <path data-surface="trim" d="M8 10H792V30H8ZM26 32V341H44V32M577 32V340H594V32M30 45l3 126m-2 60 2 81M581 84l3 110M53 17Q244 27 452 18M44 88L105 31H128L44 111ZM577 69L539 31H520L577 88Z"/>
    ${room==='office'?countryOffice():countryLiving()}
    <path data-surface="door" d="M609 349V101Q680 20 751 101V349ZM618 349V105Q680 37 742 105V349Z"/>
    <path data-surface="glass" d="M632 120H728V215H632ZM680 120V215M632 166H728M633 271H727V334H633Z"/><circle data-surface="glass" cx="632" cy="244" r="5" fill="#171717"/>
    <path data-surface="mat" d="M623 359H741L759 378H606ZM627 365H738M622 370H744"/>
  `;
}

function skyline(room) {
  return `<g stroke="#929292" stroke-width="1.2">
    <circle data-surface="window" cx="${room==='office'?495:284}" cy="${room==='office'?55:90}" r="${room==='office'?20:27}"/>
    <path data-surface="window" d="M16 177Q98 112 190 160T365 142Q427 106 578 157V338H16Z"/>
    <path data-surface="window" d="M16 216H45V158H92V192H123V115H137V104H155V115H167V207H193V173H235V219H275V149H328V185H355V129H394V200H424V162H467V201H508V109H549V183H578V338H16ZM146 104V79M384 129V111"/>
    ${repeat(5,i=>`<path d="M132 ${125+i*11}h26M284 ${159+i*11}h34M518 ${120+i*11}h21"/>`)}
    <path data-surface="window" d="M16 242H106V203H151V232H212V194H258V228H319V212H376V244H429V221H485V181H520V225H578V338H16Z"/>
  </g>`;
}

function modernLiving() {
  return `<g class="lounge">
    <path data-surface="wall" d="M388 24H584V341H388Z"/>
    <path data-surface="art" d="M418 55H554V151H418Z"/><circle data-surface="art" cx="508" cy="95" r="26" fill="#ececec"/>
    <path data-surface="art" d="M428 141V113a40 40 0 0 1 80 0V141ZM466 141Q487 98 544 98V141Z"/>
    <path data-surface="sideboard" d="M365 270H566V321H365ZM365 277H566M505 277V321"/>
    <g stroke-width="1">${repeat(20,i=>`<path d="M${374+i*6.5} 282v34"/>`)}</g>
    <path data-surface="lamp" d="M69 24V97M122 24V65"/><circle data-surface="lamp" cx="69" cy="118" r="21"/><circle data-surface="lamp" cx="122" cy="79" r="14"/>
    <path data-surface="rug" d="M70 345H474L553 421H12Z" fill="#f6f6f6"/>
    <path d="M408 345L470 421M423 345L488 421M438 345L506 421"/>
    <path d="M46 328H359V355H46Z" fill="#292929"/>
    ${repeat(3,i=>`<rect data-surface="sofa" x="${39+i*106}" y="232" width="106" height="75" rx="13"/>`)}
    <path data-surface="sofa" d="M37 288H342V344H37Z"/>
    <rect data-surface="sofa" x="21" y="267" width="43" height="77" rx="9"/>
    <rect data-surface="sofa" x="64" y="287" width="190" height="29" rx="8"/>
    <rect data-surface="sofa" x="254" y="287" width="118" height="96" rx="12"/>
    <path d="M254 351Q254 362 266 362H360Q372 362 372 351" fill="none"/>
    <rect data-surface="cushions" x="280" y="252" width="65" height="35" rx="17" fill="#eee"/>
    <path data-surface="table" d="M160 331L146 387Q180 399 214 387L200 331Z"/>
    <ellipse data-surface="table" cx="180" cy="319" rx="93" ry="16"/><ellipse data-surface="table" cx="180" cy="312" rx="93" ry="16"/>
  </g>`;
}

function modernOffice() {
  return `<g class="study">
    <path data-surface="wall" d="M16 24H214V341H16Z"/>
    <path data-surface="shelf" d="M40 131H191V138H40ZM40 263H191V270H40Z"/>
    <path data-surface="books" d="M53 131V78H68V131ZM68 131V69H78V131ZM78 131V81H91V131ZM110 131L92 83L105 78L123 126Z"/>
    <circle data-surface="books" cx="158" cy="110" r="21"/><circle data-surface="books" cx="158" cy="110" r="11"/>
    <path data-surface="taskLight" d="M345 24V87M457 24V87M268 87H534V96H268Z"/>
    <path data-surface="desk" d="M201 300H572V310H201ZM214 310H224V391H214ZM548 310H558V391H548ZM331 251H373V290H331ZM304 290H400V296H304Z"/>
    <rect x="235" y="136" width="234" height="127" rx="6" fill="#292929"/>
    <rect data-surface="board" x="241" y="142" width="222" height="115" rx="2"/>
    <path d="M241 158H463M408 158V257M419 174H450M419 182H439M419 211H452M419 219H445M419 227H435M250 150h2m5 0h2m5 0h2"/>
    <g transform="translate(324 205)">
      ${repeat(6,i=>`<path data-surface="board" transform="rotate(${60*i})" d="M0 0C-32 -48 32 -48 0 0Z"/>`)}
      <circle data-surface="board" r="6"/>
    </g>
    <rect data-surface="stationery" x="260" y="295" width="129" height="5" rx="2"/>
    <path data-surface="stationery" d="M413 300Q420 282 438 300Z"/>
    <path data-surface="chair" d="M332 352H346V405H332ZM339 396L273 414H297L339 406L386 414H405L346 396Z"/>
    <circle data-surface="chair" cx="284" cy="420" r="5"/><circle data-surface="chair" cx="395" cy="420" r="5"/>
    <path d="M268 350V315H285M412 350V315H395" fill="none" stroke-width="5"/>
    <rect data-surface="chair" x="265" y="345" width="150" height="17" rx="8"/>
    <path data-surface="chair" d="M275 289Q271 272 290 272H390Q409 272 405 289L389 340Q340 354 291 340Z"/>
    <path d="M290 288H390M295 299H385M300 310H380M305 321H375M310 332H370"/>
  </g>`;
}

function modern(room) {
  return `<path d="M8 341H792M8 16H792M8 24H792M16 24V341M578 24V341"/>
    <path stroke="#aaa" d="M172 342L87 444M421 342L438 444M664 342L743 444M8 393H792"/>
    ${skyline(room)}
    <path data-surface="trim" d="M16 332H578V341H16ZM201 24H207V332H201ZM384 24H390V332H384Z"/>
    ${room==='office'?modernOffice():modernLiving()}
    <path data-surface="door" d="M603 341V42H759V341ZM611 333V50H751V333Z"/>
    <path d="M641 129L704 66M668 119L707 80M674 297L728 243M614 322H748" stroke="#aaa"/>
    <path data-surface="door" d="M622 162H628V246H622ZM593 342H770V349H593Z"/>
  `;
}

export function roomArt(style,room) {
  return `<svg viewBox="0 0 800 450" class="interior" aria-hidden="true" fill="white" stroke="#181818" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
    <path data-surface="wall" stroke="none" fill="transparent" d="M8 16H792V342H8Z"/>
    <path data-surface="floor" stroke="none" fill="transparent" d="M8 342H792V444H8Z"/>
    ${style==='modern'?modern(room):country(room)}
  </svg>`;
}
