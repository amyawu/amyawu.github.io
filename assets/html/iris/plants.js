import {gardenKey} from './profile.js';

// Match Wander’s fictional seed marker without changing stored names or artwork keys.
export const fictionalName=name=>`✦ ${name}`;
export const fictionLegend='✦ Fictional plant · Some varieties are inspired by local culture.';

// Plate coordinates are also the sketchbook's native ink coordinates.
// Rotate relative petal studies into absolute points so Canvas needs no SVG transforms.
function whorl(x, y, count, petal, phase = 0) {
  return Array.from({length: count}, (_, i) => {
    const angle = phase + i * 2 * Math.PI / count;
    const c = Math.cos(angle), s = Math.sin(angle);
    return petal.replace(/(-?\d+) (-?\d+)/g, (_, u, v) =>
      `${Math.round(x + u*c - v*s)} ${Math.round(y + u*s + v*c)}`);
  }).join(' ');
}

export const plants = [
  // Meadow
  {
    name: 'Threadbell', latin: 'Filocampana nutans',
    clue: 'A single thread hangs below the scalloped bell.',
    note: 'On still mornings a drop of dew balances on the very end of the thread.',
    crook: `M460 610 Q520 450 436 240 Q380 60 560 110 Q610 130 600 188`,
    bell: `M600 188 C545 178 563 275 518 312 Q548 298 562 330 Q600 302 630 330 Q650 299 684 315 C636 274 660 181 600 188
      M600 188 Q577 232 562 330 M600 188 Q630 245 630 330 M597 321 L596 357`,
    foliage: `M480 474 Q330 482 270 308 Q429 328 480 474 Q399 389 302 334
      M471 560 Q492 412 712 398 Q635 539 471 560 Q549 473 671 416
      M469 611 Q526 445 443 238 Q393 72 558 115 Q599 130 595 178`,
    fringe: `M571 196 Q584 162 600 182 Q622 168 635 204 L615 193 L601 212 L589 192 Z
      M575 217 Q556 284 540 293 M622 210 Q644 276 658 298 M591 246 L587 282 M605 267 L609 301
      M525 310 Q540 335 562 330 M563 330 Q601 348 630 330 Q660 338 678 313
      M596 355 C577 370 602 386 602 366 Q602 361 596 355`,
    veins: `M360 370 Q352 350 331 330 M360 370 Q336 366 314 351 M404 403 Q393 366 370 348 M404 403 Q366 396 336 380
      M441 435 Q419 433 395 425 M441 435 L422 399 M532 501 Q546 469 568 449 M532 501 Q562 500 590 488
      M577 467 Q590 441 610 429 M577 467 Q614 466 640 450 M621 441 L661 431`,
          get path() {
            return [this.crook,this.bell,this.foliage,this.fringe,this.veins].join('\n      ');
          }
  },
  {
    name: 'Sunspindle', latin: 'Heliostella bifida',
    clue: 'Each sunray splits into two little pennants.',
    note: 'The rays fold together before rain, leaving just the button of seeds in view.',
    path: `M473 628 Q524 488 497 302 M482 628 Q534 484 505 302
      M503 536 C448 449 337 479 270 369 L315 391 L307 371 Q364 408 395 405 L375 388 Q481 414 503 536
      M503 536 Q457 453 319 403 M428 452 L391 420 M428 452 L371 438 M467 484 L442 444
      M511 465 Q552 341 634 348 L616 363 Q672 359 727 316 Q698 390 645 406 L659 409 Q594 422 560 445 L573 431 Z
      M512 465 Q547 407 638 385 L698 345 M561 419 L591 379 M589 402 L630 401
      M487 590 Q420 520 374 541 Q407 588 487 590 L400 552
      M543 244 C550 304 463 321 440 266 C416 199 526 171 543 244 Z
      ${whorl(491,251,13,`M-11 -49 C-36 -89 -27 -140 -15 -174 L1 -151 L16 -169 Q39 -106 11 -49 M0 -62 Q-9 -98 0 -132 M10 -84 L14 -112`)}
      ${whorl(491,251,12,'M-6 -35 Q0 -50 6 -35 Q0 -23 -6 -35')}
      ${whorl(491,251,7,'M-4 -18 Q0 -26 5 -18 L0 -13 Z',0.2)} M486 251 Q490 240 497 251 Q491 261 486 251`
  },
  // Pond
  {
    name: 'Tidecup', latin: 'Lacunella lunata',
    clue: 'Look for a crescent cut out of the floating pad.',
    note: 'Tiny pond skaters rest in the notch where the leaf meets its stem.',
    // Back to front, rooted at the same point as the cutting's stem.
    petals: [
      'C402 319 462 240 501 145 C564 253 573 331 490 422',
      'C367 357 397 290 349 194 C464 231 508 316 490 422',
      'C472 308 546 228 635 183 C605 292 633 368 490 422',
      'C352 412 328 300 258 248 C390 250 465 308 490 422',
      'C523 306 621 244 726 246 C647 318 627 416 490 422',
      'C359 429 310 353 217 342 C315 295 428 339 490 422',
      'C563 333 657 302 761 332 C671 353 630 430 490 422',
      'C422 421 389 387 363 347 C423 364 470 352 497 329 C533 357 575 352 616 341 C592 390 556 421 490 422'
    ].map(curve=>`M490 422 ${curve}Z`),
    veins:`M487 391 Q494 378 496 356 M466 394 Q448 383 426 374 M512 394 Q535 380 557 372
      M496 286 Q506 251 501 215 M399 312 Q367 289 333 281 M579 313 Q617 284 654 277`,
    get blossom() {return [...this.petals,this.veins].join(' ');},
    get path() {return `${this.blossom} ${this.pond}`;},
    pond:`M490 422 Q482 480 397 515 M490 422 Q505 487 397 515
      M485 452 C339 409 143 460 177 526 C206 585 384 577 453 563 L397 515 Q590 571 729 523 C819 481 643 425 492 452
      M397 515 Q304 527 213 510 M397 515 Q296 501 266 473 M397 515 L340 553 M397 515 L345 462 M397 515 Q514 471 690 475 M397 515 Q575 519 691 506
      M566 504 L638 490 M524 482 L582 461 M269 519 L239 535
      M125 540 Q144 561 208 563 M304 601 Q415 612 537 582 M564 565 Q746 562 810 516 M733 540 L774 530 M194 448 Q241 430 314 431`
  },
  {
    name: 'Whisperrush', latin: 'Susurraria duplex',
    clue: 'Two velvet spires lean away from one another.',
    note: 'A breeze sets the narrow blades scraping together long before the water ripples.',
    shoot: `M477 596 Q454 382 394 246 M486 596 Q462 380 402 243
      M394 252 C372 249 359 202 339 133 C332 107 360 94 370 119 L416 226 Q427 247 394 252 Z
      M348 108 L329 60 M356 105 L333 59 M350 133 Q369 211 392 236 M369 152 L380 176 M393 195 L404 225
      M357 144 L365 134 M367 169 L376 158 M376 193 L387 180 M385 216 L398 204 M395 234 L409 221
      M514 596 Q532 383 596 293 M525 596 Q541 388 606 296
      M593 298 Q572 288 587 258 L654 152 C673 129 698 151 682 178 L619 289 Q612 304 593 298 Z
      M670 144 L703 99 M677 145 L703 99 M601 278 L663 167 M612 284 L623 260 M636 237 L664 188
      M603 245 L617 250 M614 225 L628 232 M625 206 L638 211 M638 187 L650 193 M650 168 L663 175
      M499 601 Q417 347 211 293 Q390 395 477 600 M265 321 Q407 420 467 562
      M498 593 Q548 294 496 108 Q486 389 498 593 M498 550 L505 257
      M537 604 C575 443 683 344 797 336 Q653 399 557 602 M570 535 Q628 397 747 352
      M452 593 C401 498 321 455 225 479 Q330 476 428 596 M401 550 Q337 491 285 486
      M555 594 Q643 473 736 485 Q642 515 580 599 M597 565 L670 515`,
    // Gather the separate shoreline blades at one shared cut end.
    get cutting() {return `${this.shoot}
      M477 596 Q488 606 500 596 M486 596 L500 596 M514 596 L500 596 M525 596 Q512 606 500 596
      M428 596 Q467 610 500 596 M452 593 Q470 599 500 596 M537 604 L500 596 M557 602 L500 596
      M555 594 L500 596 M580 599 Q543 614 500 596`;},
    get path() {return `${this.shoot}
      M295 595 Q354 608 455 603 M528 609 Q695 610 715 585 M374 627 Q462 643 601 626 M631 619 L675 612`;}
  },
  // Grove
  {
    name: 'Scrollfern', latin: 'Volutifolia umbrata',
    clue: 'A tightly wound green scroll crowns the tallest frond.',
    note: 'The leaflets open in pairs from the foot of the stem up to the curl.',
    path: `M400 623 C417 428 566 343 530 167 C508 46 342 64 349 169 C355 257 474 232 464 160 C455 104 383 119 389 167 Q396 198 420 178 Q435 158 414 155
      M414 623 C438 430 585 344 545 161 C516 22 325 54 337 173 C349 280 492 236 474 155 C460 91 361 119 380 175 Q395 214 427 186 Q447 153 417 147 Q407 146 414 155
      M536 219 Q576 84 698 85 Q658 101 649 137 L639 128 Q630 158 603 171 L617 170 Q573 181 536 219 M546 206 Q591 135 661 100
      M545 275 Q632 185 763 212 Q713 218 686 246 L688 233 Q654 260 615 253 L625 260 Q584 254 545 275 M558 266 Q642 222 717 217
      M530 335 C603 272 719 286 781 349 Q733 329 679 345 L691 334 Q642 351 602 334 L609 344 Q574 325 530 335 M546 330 Q639 299 740 336
      M502 396 Q632 337 719 460 Q675 434 637 446 L646 436 Q603 443 578 419 L580 431 Q548 402 502 396 M519 396 Q610 381 684 438
      M466 468 Q575 424 645 558 Q607 532 577 533 L583 525 Q537 522 527 499 L526 510 Q495 476 466 468 M479 468 Q545 465 617 537
      M529 274 Q478 211 392 257 Q429 253 450 279 L450 270 Q477 292 529 274 L451 256
      M510 338 Q407 253 283 314 Q331 306 369 335 L364 323 Q403 356 444 341 L437 350 Q476 335 510 338 M494 333 Q420 305 327 310
      M480 401 Q344 332 222 417 Q267 402 318 420 L309 408 Q351 429 395 409 L389 422 Q441 392 480 401 M465 397 Q366 379 266 407
      M444 463 Q312 422 232 533 Q276 501 319 506 L310 497 Q355 502 385 479 L378 490 Z M434 463 Q350 458 268 509
      M417 533 Q326 500 291 606 Q323 579 358 577 L349 572 Q372 553 417 533 M399 533 Q354 539 315 584`
  },
  {
    name: 'Lanternpear', latin: 'Lucernula silvestris',
    clue: 'Papery ribs meet at the pointed tips of the hanging fruit.',
    note: 'In winter the husk wears away between the ribs, revealing a single round seed.',
    trunk: `M278 610 Q422 444 455 259 Q473 160 570 98 M294 616 Q440 441 465 261 Q481 163 575 105
      M451 279 Q362 230 231 284 Q273 339 364 320 Q419 312 451 279 Q344 266 254 290
      M308 280 L279 271 M308 280 L287 309 M356 276 L331 263 M356 276 L330 309 M401 276 L372 299
      M479 187 Q391 174 377 67 Q477 85 479 187 L404 96 M448 146 L421 137 M448 146 L442 111
      M498 159 Q630 105 757 198 Q620 261 498 159 Q606 187 729 194
      M563 171 L595 151 M563 171 L596 195 M617 181 L655 159 M617 181 L653 205 M678 189 L704 175`,
    fork: `M421 403 Q445 338 536 320 Q594 306 592 263 M416 392 Q456 324 533 311 Q583 302 585 263`,
    sprig: `M586 266 Q534 266 520 215 Q564 214 586 266 Q610 216 669 231 Q640 269 586 266 M533 223 L574 255 M602 255 L646 236`,
    stalk: `M589 267 Q632 284 644 338 M596 268 Q643 287 651 338`,
    fruit: `M644 330 Q624 346 590 342 L610 356 L576 378 Q626 374 646 351 Q667 378 711 375 L681 355 L698 343 Q666 348 651 330 Z
      M600 375 C486 458 620 532 646 578 C684 517 794 453 691 374
      M628 365 C539 430 633 528 646 578 C664 524 753 430 665 366 M646 352 Q627 445 646 578 Q670 442 646 352
      M580 406 Q556 444 596 484 M714 417 Q729 439 704 472 M609 397 Q597 430 610 459 M689 397 L695 425`,
    lowerLeaves: `M394 442 Q507 408 550 538 Q441 538 394 442 L529 523 M441 470 L472 466 M441 470 L460 502 M489 499 L507 486
      M359 484 Q245 461 214 356 Q334 364 359 484 L240 374 M315 443 L272 427 M315 443 L306 400 M278 409 L249 403`,
          get path() {
            return [this.trunk,this.fork,this.sprig,this.stalk,this.fruit,this.lowerLeaves].join('\n      ');
          }
  }
];

export function plateOutline(plant) {
  if (!plant.petals) return `<path d="${plant.path}"/>`;
  return plant.petals.map(d=>`<path d="${d}" fill="var(--paper,white)"/>`).join('')+
    `<path d="${plant.veins} ${plant.pond}"/>`;
}

// The sketch matcher reads alpha, so erase hidden lines rather than filling them white.
export function plateTracer(plant) {
  const petals=plant.petals?.map(d=>new Path2D(d))??[];
  const lines=new Path2D(plant.petals?plant.pond+' '+plant.veins:plant.path);
  return ctx=>{
    for (const petal of petals) {
      ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fill(petal);ctx.restore();
      ctx.stroke(petal);
    }
    ctx.stroke(lines);
  };
}

export function art(i) {
  const plant = plants[i] ?? plants[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 980 700" width="100%" role="img" aria-label="${plant.name}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${plateOutline(plant)}</svg>`;
}

export function sketchKey(i) {
  return gardenKey('sketch') + (Number(i) ? `.${i}` : '');
}

export function thumbnail(i) {
  try { return JSON.parse(localStorage.getItem(sketchKey(i)))?.thumbnail ?? ''; }
  catch { return ''; }
}
