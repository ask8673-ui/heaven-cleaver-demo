const root = document.querySelector('#game');
const dialog = document.querySelector('#panel');
const notice = document.querySelector('#notice');
const titleId = 'Title_HeavenCleaver';
const firstId = 'Chapter00_ThirdDrum';
const sceneNames = {
  Title_HeavenCleaver:'타이틀',Chapter00_ThirdDrum:'광종 진입',Chapter00_IllustratedOpening:'북 진지의 위기',
  Chapter00_FlagBattle:'큰 깃발을 점령하라',Chapter00_AfterVictory:'승리 후',Chapter00_2_Encirclement:'포위망을 뚫어라',
  Chapter00_2_FirstMeeting:'첫 만남',Chapter00_VolunteerNight:'의용군의 밤',Chapter00_3_Escort:'고갯길의 호위',
  Chapter00_3_AfterEscort:'함께 돌아가는 길',Chapter00_4_EntrustedBanner:'맡겨진 깃발',Chapter00_Worldmap:'광종 인근',
  Chapter00_ShiqiaoVillage:'석교촌',Chapter00_5_Teahouse:'석교촌 기루',Chapter00_6_GuangzongOrders:'출전 지시',
  Chapter00_7_GuangzongFlank:'정악의 측면 진지',Chapter00_8_MainArmy:'의용군 본군에 합류',Chapter00_9_GuangzongAssault:'장량의 광종성'
};
const battles = new Set(['Chapter00_FlagBattle','Chapter00_2_Encirclement','Chapter00_3_Escort','Chapter00_7_GuangzongFlank','Chapter00_9_GuangzongAssault']);
const explore = new Set(['Chapter00_Worldmap','Chapter00_ShiqiaoVillage']);
const prefix='heaven-cleaver.web.v1.';
const settings=Object.assign({music:.65,effects:.85},read('settings'));
let state={scene:titleId}, media={}, cleanup, generation=0, toastTimer, pendingMusic, track, trackKey, unlocked=false;
const playingSounds=new Set();
const decodedSounds=new Map();
let audioContext;
const assetAliases=new Map();
function read(key) {
  try {return JSON.parse(localStorage.getItem(prefix+key))} catch {return null}
}
function write(key,value) {
  try {localStorage.setItem(prefix+key,JSON.stringify(value));return true}
  catch {toast('브라우저가 게임 기록을 저장하지 못했습니다. 저장 공간과 사이트 권한을 확인해 주세요.');return false}
}
function toast(words) {
  notice.textContent=words;notice.classList.add('visible');clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>notice.classList.remove('visible'),3500);
}
function record(){return {format:1,time:Date.now(),state}}
function valid(record){return record?.format===1 && record.state && Object.hasOwn(sceneNames,record.state.scene) && record.state.scene!==titleId}
function save(patch) {
  const previous={...state};Object.assign(state,patch);
  if(state.scene===titleId || write('auto',record()))return true;
  for(const key of Object.keys(state))delete state[key];
  Object.assign(state,previous);return false;
}
function assetKey(value) {
  if (!value) return '';
  const key=String(value).replace(/\.[^/]+$/,'');
  return media[key]?key:assetAliases.get(key)||'';
}
function asset(key) {const rec=media[assetKey(key)];return rec?rec[0]:''}
function assetInfo(key){const rec=media[assetKey(key)];return rec?{url:rec[0],width:rec[1],height:rec[2]}:null}
function audio(key,volume,loop) {
  const url=asset(key);if(!url)return null;
  const player=new Audio(url);player.loop=loop;player.volume=Math.max(0,Math.min(1,volume));
  player.play().catch(()=>{});return player;
}
function stopMusic(){if(track){track.pause();track.removeAttribute('src');track.load();}track=null;trackKey='';pendingMusic=null}
function music(key,gain=.7) {
  if(!key){stopMusic();return}
  pendingMusic={key,gain};
  if(!unlocked)return;
  if(track && key===trackKey){track.volume=Math.min(1,Math.max(0,gain*settings.music));return}
  stopMusic();pendingMusic={key,gain};track=audio(key,gain*settings.music,true);trackKey=key;
}
function sample(url){
  if(!decodedSounds.has(url)){
    const data=fetch(url).then(r=>{if(!r.ok)throw Error('Audio '+r.status);return r.arrayBuffer()})
      .then(bytes=>audioContext.decodeAudioData(bytes)).catch(()=>{decodedSounds.delete(url);return null});
    decodedSounds.set(url,data);
    if(decodedSounds.size>44)decodedSounds.delete(decodedSounds.keys().next().value);
  }
  return decodedSounds.get(url);
}
function stopEffects(){for(const s of playingSounds){if(s.pause)s.pause();else try{s.stop()}catch{}}playingSounds.clear()}
async function sound(key,gain=.85){
  if(!unlocked||document.hidden||!settings.effects)return;
  const url=asset(key);if(!url)return;
  if(audioContext?.state==='running'){
    const seq=generation,requested=performance.now(),buf=await sample(url);
    if(!buf||seq!==generation||document.hidden||performance.now()-requested>500)return;
    const source=audioContext.createBufferSource(),level=audioContext.createGain();
    source.buffer=buf;level.gain.value=Math.min(1,Math.max(0,gain*settings.effects));
    source.connect(level).connect(audioContext.destination);source.onended=()=>{playingSounds.delete(source);source.disconnect();level.disconnect()};
    playingSounds.add(source);source.start();return;
  }
  const player=audio(key,gain*settings.effects,false);if(!player)return;playingSounds.add(player);
  const release=()=>playingSounds.delete(player);player.onended=release;player.onerror=release;
}
function unlock(){
  try{const AudioAPI=window.AudioContext||window.webkitAudioContext;if(!audioContext&&AudioAPI)audioContext=new AudioAPI();
    if(audioContext?.state==='suspended')audioContext.resume().catch(()=>{});}catch{}
  if(!unlocked){unlocked=true;if(pendingMusic)music(pendingMusic.key,pendingMusic.gain)}
}
window.addEventListener('pointerdown',unlock,{capture:true});
window.addEventListener('keydown',unlock,{capture:true});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){track?.pause();stopEffects()}
  else if(track && unlocked)track.play().catch(()=>{});
});
function element(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,callback,primary=false){const b=element('button',text,'ink-action'+(primary?' primary':''));b.type='button';b.addEventListener('click',callback);return b}
function close(){if(dialog.open)dialog.close()}
function panel(title,description,actions) {
  const heading=element('h2',title);heading.id='panel-title';
  const box=element('div','','choices');box.append(...actions);
  dialog.replaceChildren(heading,...(description?[element('p',description)]:[]),box);
  if(!dialog.open)dialog.showModal();
  box.querySelector('button:not([disabled])')?.focus({preventScroll:true});
}
dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close()}});
function slots(mode) {
  const load=mode==='load';
  const controls=[];
  for(const key of (load?['auto',1,2,3]:[1,2,3])){
    const r=read(key);const usable=valid(r);const name=key==='auto'?'자동 저장':'기록 '+key;
    const label=name+' · '+(usable?sceneNames[r.state.scene]+' · '+new Date(r.time).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'빈자리');
    const commit=()=>{if(load){close();go(r.state.scene,structuredClone(r.state))}else if(write(key,record())){close();toast('게임을 저장했습니다.')}};
    const b=button(label,()=>{if((!load && usable)||(load&&state.scene!==titleId)){panel(load?'기록을 불러올까요?':'기록을 덮어쓸까요?',label,[button(load?'불러오기':'저장',commit,true),button('돌아가기',()=>slots(mode))])}else commit()});
    b.disabled=load&&!usable;if(b.disabled)b.classList.add('muted');controls.push(b);
  }
  controls.push(button('돌아가기',()=>state.scene===titleId?close():pauseMenu()));
  panel(load?'저장 데이터 불러오기':'게임 저장','',controls);
}
function preferences(){
  const rows=[['배경음','music'],['효과음','effects']].map(([name,key])=>{
    const l=element('label',name),input=element('input');input.type='range';input.min=0;input.max=100;input.value=Math.round(settings[key]*100);
    input.addEventListener('input',()=>{settings[key]=Number(input.value)/100;write('settings',settings);if(track&&pendingMusic)track.volume=Math.min(1,pendingMusic.gain*settings.music)});
    l.append(input);return l;
  });
  panel('설정','',[...rows,button('돌아가기',pauseMenu)]);
}
function pauseMenu(){
  const actions=[button('계속하기',close,true),button('게임 저장',()=>slots('save')),button('불러오기',()=>slots('load')),button('설정',preferences)];
  if(document.fullscreenEnabled)actions.push(button(document.fullscreenElement?'전체 화면 해제':'전체 화면',async()=>{try {if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('이 브라우저에서는 전체 화면을 사용할 수 없습니다.')}close()}));
  actions.push(button('타이틀로',()=>{close();go(titleId)}));
  panel('전령함',sceneNames[state.scene]||'',actions);
}
const titleArt='/Game/ThreeKingdoms/Title/T_HeavenCleaver';
const titleMusic='/Game/ThreeKingdoms/Title/S_TitleOverture';
const titleFx='/Game/ThreeKingdoms/Title/S_TitleReveal';
const silk='/Game/ThreeKingdoms/ChapterZero/UI/T_DragonSilk';
function title(){
  const stage=element('section','','title-screen');
  const img=element('img','','keyart');img.src=asset(titleArt);img.alt='삼국지 · 하늘을 베는 자';img.fetchPriority='high';
  const buttons=element('nav','','title-actions');buttons.setAttribute('aria-label','타이틀 메뉴');
  const start=()=>{close();go(firstId,{scene:firstId})};
  buttons.append(button('게임 시작',()=>valid(read('auto'))?panel('새 여정을 시작할까요?','자동 저장이 첫 장면으로 바뀝니다. 직접 저장한 기록은 불러올 수 있습니다.',[button('시작',start,true),button('돌아가기',close)]):start(),true),button('저장 데이터 불러오기',()=>slots('load')));
  stage.append(img,buttons,element('small','체험판 · 광종 작전','title-edition'));root.replaceChildren(stage);
  music(titleMusic,.55);
  const fx=setTimeout(()=>sound(titleFx,.45),550);
  const key=e=>{if(dialog.open)return;const all=[...buttons.children];if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();all[document.activeElement===all[0]?1:0].focus()}else if(e.key==='Enter' && !buttons.contains(document.activeElement)){e.preventDefault();all[0].click()}};
  document.addEventListener('keydown',key);cleanup=()=>{clearTimeout(fx);document.removeEventListener('keydown',key)};
}
async function go(id,replacement=null) {
  if(!Object.hasOwn(sceneNames,id)){toast('이 장소로 이동할 수 없습니다.');return false}
  const seq=++generation;
  close();cleanup?.();cleanup=null;
  stopMusic();stopEffects();
  if(replacement)state=replacement;
  state.scene=id;
  root.replaceChildren(element('div','장면을 여는 중…','loading'));
  if(id===titleId){title();return true}
  if(battles.has(id)&&audioContext){
    for(const key of Object.keys(media)){
      if(/\/BowStringV3\/|\/BowImpactV3\/|\/Critical\/|\/Audio\/Blade$/.test(key))sample(asset(key));
    }
  }
  write('auto',record());
  const ctx={root,asset,tex:asset,assetInfo,sound,music,go,openBattle:go,save,state,settings,pauseMenu,paused:()=>dialog.open||document.hidden,
    manifest:media,setCleanup(fn){if(seq===generation)cleanup=fn},notify:toast};
  try{
    const module=battles.has(id)?await import('./battle.js?v=58d2d5f5a1eee4'):explore.has(id)?await import('./explore.js?v=58d2d5f5a1eee4'):await import('./story.js?v=58d2d5f5a1eee4');
    if(seq!==generation)return false;
    root.replaceChildren();
    await (module.mountBattle||module.mountExplore||module.mountStory)(ctx,id);
  }catch(error){
    if(seq!==generation)return false;
    console.error(error);
    const block=element('div','','load-error');
    block.append(element('p','장면을 열지 못했습니다. 연결을 확인하고 다시 시도해 주세요.'),button('다시 열기',()=>go(id),true),button('타이틀로',()=>go(titleId)));
    root.replaceChildren(block);
    return false;
  }
  return true;
}
async function boot(){
  try{
    const response=await fetch('./media.json?v=58d2d5f5a1eee4');if(!response.ok)throw Error('media '+response.status);
    media=await response.json();
    for(const key of Object.keys(media)){const name=key.split('/').at(-1);assetAliases.set(name,assetAliases.has(name)?null:key)}
    document.documentElement.style.setProperty('--silk','url("'+asset(silk)+'")');await go(titleId);
  }catch(error){console.error(error);const box=element('div','','load-error');box.append(element('p','게임 데이터를 불러오지 못했습니다.'),button('다시 연결',boot));root.replaceChildren(box)}
}
boot();
