// Pin the storage namespace for the lifetime of this document. A mode change
// reloads the page, so an open sketch or a second tab keeps writing to its own garden.
const unlockKey='irisexplorer.tester-unlocked.v2';
function activeGarden() {
  try {return sessionStorage.getItem(unlockKey)==='yes'?'tester':'play';}
  catch {return 'play';}
}
export const gardenId=activeGarden();
export const gardenName=gardenId==='tester'?'Tester':'Play';
export const gardenKey=name=>`irisexplorer.${gardenId==='tester'?'tester.':''}${name}.v1`;

// Back/forward can restore a document from before this tab switched gardens.
window.addEventListener('pageshow',event=>{
  if (event.persisted && activeGarden()!==gardenId) location.reload();
});

export function returnToPlay() {
  sessionStorage.removeItem(unlockKey);
  location.reload();
}

export async function unlockTester(password,stillOpen) {
  const salt=Uint8Array.from(atob('wKRuwZKCtWEqBD1V91iEJg=='),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},key,256);
  if (btoa(String.fromCharCode(...new Uint8Array(bits)))!=='i6Fdjw//dq/Z1uqO95ttGxYc00HaTygA0ege9nr/HHI=' || !stillOpen()) return false;
  sessionStorage.setItem(unlockKey,'yes');
  location.reload();
  return true;
}
