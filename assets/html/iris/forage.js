import {hour} from './growth.js';
import {fictionalName} from './plants.js';
import {fibres} from './studio.js';

export const resting=(world,id)=>(world.regrow?.[id]||0)>Date.now();
export function clearExpired(world) {
  const expired=Object.keys(world.regrow||{}).filter(id=>!resting(world,id));
  if (expired.length) {
    world.regrow={...world.regrow};
    for (const id of expired) delete world.regrow[id];
  }
  return expired;
}

// All rewards and the next appearance belong to the same successful collection.
export function gather(world,id,save) {
  if (resting(world,id)) return null;
  const timers=world.regrow={...world.regrow};
  timers[id]=Date.now()+3*hour+Math.floor(Math.random()*21*hour);
  world.regionalSeeds=(world.regionalSeeds||0)+1;
  const attempts=world.fibreMisses??0;
  const firstFibre=!world.studies?.some(s=>fibres.some(f=>f.id===s.id));
  let item,created=false;
  if (Math.random()<1/3 || (firstFibre && attempts>=2)) {
    const fibre=fibres[Math.floor(Math.random()*fibres.length)];
    const studies=world.studies??=[];
    item=studies.find(s=>s.id===fibre.id);
    if (!item) {
      item={id:fibre.id,name:fibre.name,seeds:0};studies.push(item);created=true;
    }
    item.seeds++;
    world.fibreMisses=0;
  } else if (firstFibre) world.fibreMisses=attempts+1;
  if (save()) return {bonus:item?` · +1 ${fictionalName(item.name)} fibre seed`:''};
  if (item) item.seeds--;
  if (created) world.studies.pop();
  world.fibreMisses=attempts;
  world.regionalSeeds--;delete timers[id];
  return null;
}
