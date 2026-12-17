// Jean Meeus, Astronomical Algorithms, 2nd ed., ch. 49 (tables 49.A and 49.C).
// Modern estimates: within a minute of all 25 USNO full moons in 2026–27
// (published to the minute). Fixed TT−UTC = 32.184 s + 37 s (TAI−UTC since
// 2017); historical and future leap-second changes are not modeled.
const day=86400000, unixJD=2440587.5, epoch=2451550.09765, month=29.530588853;
const sin=degrees=>Math.sin(degrees*Math.PI/180);

function fullMoon(n) {
  // Lunation zero starts at the January 2000 new moon; full phases are half-integers.
  const k=n+0.5, t=k/1236.85, t2=t*t, t3=t2*t, t4=t3*t;
  const mean=epoch+month*k+0.0001337*t2-0.000000150*t3+0.00000000073*t4;
  const e=1-0.002516*t-0.0000074*t2;
  const sun=2.5534+29.10535670*k-0.0000014*t2-0.00000011*t3;
  const moon=201.5643+385.81693528*k+0.0107582*t2+0.00001238*t3-0.000000058*t4;
  const f=160.7108+390.67050284*k-0.0016118*t2-0.00000227*t3+0.000000011*t4;
  const node=124.7746-1.56375580*k+0.0020672*t2+0.00000215*t3;
  const correction=
    -0.40614*sin(moon)+0.17302*e*sin(sun)+0.01614*sin(2*moon)+0.01043*sin(2*f)
    +0.00734*e*sin(moon-sun)-0.00515*e*sin(moon+sun)+0.00209*e*e*sin(2*sun)
    -0.00111*sin(moon-2*f)-0.00057*sin(moon+2*f)+0.00056*e*sin(2*moon+sun)
    -0.00042*sin(3*moon)+0.00042*e*sin(sun+2*f)+0.00038*e*sin(sun-2*f)
    -0.00024*e*sin(2*moon-sun)-0.00017*sin(node)-0.00007*sin(moon+2*sun)
    +0.00004*sin(2*moon-2*f)+0.00004*sin(3*sun)+0.00003*sin(moon+sun-2*f)
    +0.00003*sin(2*moon+2*f)-0.00003*sin(moon+sun+2*f)+0.00003*sin(moon-sun+2*f)
    -0.00002*sin(moon-sun-2*f)-0.00002*sin(3*moon+sun)+0.00002*sin(4*moon);
  const planetary=
    0.000325*sin(299.77+0.107408*k-0.009173*t2)+0.000165*sin(251.88+0.016321*k)
    +0.000164*sin(251.83+26.651886*k)+0.000126*sin(349.42+36.412478*k)
    +0.000110*sin(84.66+18.206239*k)+0.000062*sin(141.74+53.303771*k)
    +0.000060*sin(207.14+2.453732*k)+0.000056*sin(154.84+7.306860*k)
    +0.000047*sin(34.52+27.261239*k)+0.000042*sin(207.19+0.121824*k)
    +0.000040*sin(291.34+1.844379*k)+0.000037*sin(161.72+24.198154*k)
    +0.000035*sin(239.56+25.513099*k)+0.000023*sin(331.55+3.592518*k);
  return Math.round((mean-unixJD+correction+planetary)*day-69184);
}

export const isOriginal=id=>typeof id==='string' && /^moon:[1-9]\d{0,7}$/.test(id);

// The permanent journal entry is also the receipt, even after retirement.
export function moonSeed(world) {
  const {id,next}=moonCycle();
  const spent=key=>isOriginal(key) && Number(key.slice(5))>=id;
  const used=spent(world.moonRegrown) || world.studies?.some(item=>spent(item.id));
  const when=new Date(next).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const nextLabel=`Next full moon: ${when}`;
  return {id:`moon:${id}`,available:!used,next,nextLabel,label:`${used?'Pandora’s seed used':'Pandora’s seed ready'} · ${nextLabel}`};
}

// UTC epoch milliseconds, full <= now < next. Offset keeps pre-2000 IDs positive.
export function moonCycle(now=Date.now()) {
  // Start at the nearest mean full moon, then compare the corrected instant.
  const n=Math.floor((now/day+unixJD-epoch)/month);
  const phase=fullMoon(n), id=1000000+n;
  return now<phase ? {id:id-1,full:fullMoon(n-1),next:phase}
                   : {id,full:phase,next:fullMoon(n+1)};
}
