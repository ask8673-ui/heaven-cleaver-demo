const gate=document.getElementById('orientation-gate');
const fallback=gate.querySelector('p');
const media=matchMedia('(orientation: portrait)');
const handheld=()=>navigator.maxTouchPoints>0 || matchMedia('(pointer: coarse)').matches;
export const needsRotation=()=>media.matches && handheld();
let requested=false;
let inFlight=false;

async function lockOnGesture() {
  if(!handheld()||inFlight)return;
  requested=true;
  inFlight=true;
  try{
    const target=document.documentElement;
    if(!document.fullscreenElement && document.fullscreenEnabled){
      try{await target.requestFullscreen({navigationUI:'hide'})}catch{}
    }
    if(typeof screen.orientation?.lock==='function')await screen.orientation.lock('landscape');
  }catch{}finally{
    inFlight=false;
    if(needsRotation())fallback.textContent='휴대폰의 자동 회전을 켠 뒤 가로로 돌려 주세요.';
  }
}
export function setupLandscape(onVisibilityChange){
  const game=document.getElementById('game');
  const sync=()=>{
    const blocked=needsRotation();
    game.inert=blocked;
    if(blocked&&!gate.open)gate.showModal();
    if(!blocked&&gate.open)gate.close();
    onVisibilityChange();
  };
  gate.addEventListener('cancel',e=>e.preventDefault());
  gate.querySelector('button').addEventListener('click',lockOnGesture);
  // Existing map and book listeners include global keyboard shortcuts.
  for(const event of ['keydown','keyup','pointerdown','pointerup','touchstart','touchend','click']){
    window.addEventListener(event,e=>{
      if(needsRotation() && !gate.contains(e.target)){e.preventDefault();e.stopImmediatePropagation()}
      else if(needsRotation() && /^(keydown|keyup)$/.test(e.type) && !['Enter',' ','Tab'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation()}
    },{capture:true,passive:false});
  }
  // Keep keyboard activation on the gate from reaching document-level game shortcuts.
  for(const type of ['keydown','keyup','pointerdown','pointerup','click']){
    gate.addEventListener(type,event=>event.stopPropagation());
  }
  window.addEventListener('click',()=>{if(!requested&&!needsRotation())lockOnGesture()},{capture:true});
  media.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
}
