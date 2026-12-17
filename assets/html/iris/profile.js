// Pin the storage namespace for the lifetime of this document. A mode change
// reloads the page, so an open sketch or a second tab keeps writing to its own garden.
const modeKey='irisexplorer.active-garden.v1';
function activeGarden() {
  try {return sessionStorage.getItem(modeKey)==='tester'?'tester':'play';}
  catch {return 'play';}
}
export const gardenId=activeGarden();
export const gardenName=gardenId==='tester'?'Tester':'Play';
export const gardenKey=name=>`irisexplorer.${gardenId==='tester'?'tester.':''}${name}.v1`;
export function switchGarden(next) {
  if (next===gardenId) return;
  sessionStorage.setItem(modeKey,next);
  location.reload();
}
