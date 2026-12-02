import {setupLandscape,needsRotation} from './landscape.js?v=89902f8008e94c';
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
const savedSettings=read('settings')||{};
const settingNumber=(key,min,max,initial)=>Number.isFinite(savedSettings[key])?Math.min(max,Math.max(min,savedSettings[key])):initial;
const settings={music:settingNumber('music',0,1,1),effects:settingNumber('effects',0,1,1),speed:settingNumber('speed',1,1.5,1),edgeScroll:savedSettings.edgeScroll!==false};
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
  if(!unlocked||document.hidden||needsRotation())return;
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
  if(!unlocked||document.hidden||needsRotation()||!settings.effects)return;
  const url=asset(key);if(!url)return;
  if(audioContext?.state==='running'){
    const seq=generation,requested=performance.now(),buf=await sample(url);
    if(!buf||seq!==generation||document.hidden||needsRotation()||performance.now()-requested>500)return;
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
setupLandscape(()=>{
  if(document.hidden||needsRotation()){track?.pause();stopEffects()}
  else if(unlocked&&pendingMusic){music(pendingMusic.key,pendingMusic.gain);if(track?.paused)track.play().catch(()=>{})}
});
function element(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,callback,primary=false){const b=element('button',text,'ink-action'+(primary?' primary':''));b.type='button';b.addEventListener('click',callback);return b}
function close(){if(dialog.open)dialog.close()}
function panel(title,description,actions) {
  dialog.className='silk-menu';
  const heading=element('h2',title);heading.id='panel-title';
  const box=element('div','','choices');box.append(...actions);
  dialog.replaceChildren(heading,...(description?[element('p',description)]:[]),box);
  if(!dialog.open)dialog.showModal();
  box.querySelector('button:not([disabled])')?.focus({preventScroll:true});
}
dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close()}});
function slots(mode,armed='',noticeText=''){
  const fromTitle=state.scene===titleId;
  const heading=element('h2',fromTitle?'불러오기':'저장 · 불러오기');
  heading.id='panel-title';
  const grid=element('div','','record-rows');
  const hint=element('p',noticeText||(fromTitle?'이어 할 기록을 선택하세요.':''),'record-notice');
  hint.setAttribute('role','status');
  const back=button(fromTitle?'돌아가기':'닫기',close);
  back.className='field-plaque';
  const footer=element('footer');footer.append(hint,back);
  for(const key of ['auto',1,2,3]){
    const r=read(key),usable=valid(r);
    const label=key==='auto'?'자동 저장':'수동 저장 '+key;
    const kind=element('strong',label,'record-kind');
    const location=element('span',usable?sceneNames[r.state.scene]:'빈 슬롯','record-location');
    const stamp=element('time',usable?new Date(r.time).toLocaleString('ko-KR',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'');
    const restore=()=>{
      if(armed!=='load'+key){
        slots(mode,'load'+key,fromTitle?'같은 슬롯을 한 번 더 선택하면 이어서 시작합니다.':'현재 진행을 대신해 이 기록을 불러옵니다. 불러오기를 한 번 더 누르세요.');return;
      }
      const latest=read(key);
      if(valid(latest))go(latest.state.scene,structuredClone(latest.state));
      else slots(mode,'','이 기록을 읽을 수 없습니다.');
    };
    const row=element(fromTitle?'button':'div','','record-row');
    if(fromTitle){
      row.disabled=!usable;row.addEventListener('click',restore);row.dataset.action='load'+key;
      row.append(kind,location,stamp);
    }else{
      const info=element('div','','record-info');info.append(location,stamp);row.append(kind,info);
      if(key!=='auto'){
        const s=button(armed==='save'+key?'덮어쓰기 확인':usable?'저장':'저장하기',()=>{
          if(valid(read(key))&&armed!=='save'+key){slots(mode,'save'+key,'이 슬롯을 덮어쓸까요? 저장을 한 번 더 누르면 진행합니다.');return}
          if(write(key,record()))slots(mode,'','저장했습니다.');
        });
        s.dataset.action='save'+key;s.className='field-plaque';s.setAttribute('aria-label',label+' '+s.textContent);row.append(s);
      }
      if(usable){const l=button(armed==='load'+key?'불러오기 확인':'불러오기',restore);l.dataset.action='load'+key;l.className='field-plaque';l.setAttribute('aria-label',label+' '+l.textContent);row.append(l)}
    }
    grid.append(row);
  }
  dialog.className='records '+(fromTitle?'title-records':'field-records');
  const intro=element('p','직접 저장하려면 수동 슬롯을 선택하세요.','record-intro');
  dialog.replaceChildren(heading,...(fromTitle?[]:[intro]),grid,footer);
  const wasOpen=dialog.open;if(!wasOpen)dialog.showModal();
  const focusTo=armed?dialog.querySelector('[data-action="'+armed+'"]'):null;
  (focusTo||(!wasOpen&&grid.querySelector('button:not(:disabled)'))||back).focus({preventScroll:true});
}
function preferences(){
  const sheet=element('section','','pc-options-sheet'),head=element('header');
  const name=element('h2','설정');name.id='panel-title';
  head.append(name,element('small','OPTIONS'));sheet.append(head);
  const controls=new Map();
  const refresh=()=>{
    for(const [key,{input,output,minus,plus}] of controls){
      const speed=key==='speed',value=settings[key];
      input.value=String(speed?value:Math.round(value*100));
      const percent=(Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))*100;
      input.style.setProperty('--fill',percent+'%');
      output.textContent=speed?value.toFixed(2)+' 배':Math.round(value*100)+' %';
      input.setAttribute('aria-valuetext',output.textContent);minus.disabled=percent<=0;plus.disabled=percent>=100;
    }
  };
  const set=(key,value)=>{
    settings[key]=value;write('settings',settings);refresh();
    if(key==='music'&&track&&pendingMusic)track.volume=Math.min(1,pendingMusic.gain*value);
    if(key==='effects')sound('/Game/ThreeKingdoms/Audio/Blade',.35);
  };
  for(const [label,key] of [['배경 음악','music'],['효과음','effects'],['전투 속도','speed']]){
    const speed=key==='speed',row=element('div','','pc-option-row'),labelEl=element('label',label);
    const trackWrap=element('div','','pc-option-track'),output=element('output'),input=element('input');
    input.type='range';input.id='pc-range-'+key;labelEl.htmlFor=input.id;output.setAttribute('for',input.id);
    input.min=speed?'1':'0';input.max=speed?'1.5':'100';input.step=speed?'.25':'1';
    input.oninput=()=>set(key,Number(input.value)/(speed?1:100));
    const adjust=(sign)=>set(key,Math.max(speed?1:0,Math.min(speed?1.5:1,Math.round((settings[key]+sign*(speed?.25:.1))*100)/100)));
    const minus=button('−',()=>adjust(-1)),plus=button('＋',()=>adjust(1));
    minus.setAttribute('aria-label',label+' 줄이기');plus.setAttribute('aria-label',label+' 늘리기');
    trackWrap.append(output,input);row.append(labelEl,minus,trackWrap,plus);sheet.append(row);
    controls.set(key,{input,output,minus,plus});
  }
  refresh();sheet.append(element('p','초필살기와 대화는 원래 속도로 재생합니다.','pc-option-note'));
  const extras=element('div','','pc-option-extras'),coarse=matchMedia('(pointer:coarse)').matches;
  if(!coarse){
    const edgeLabel=()=> '가장자리 카메라 이동　'+(settings.edgeScroll?'켜짐':'꺼짐');
    const edge=button(edgeLabel(),()=>{settings.edgeScroll=!settings.edgeScroll;write('settings',settings);edge.textContent=edgeLabel();edge.setAttribute('aria-pressed',String(settings.edgeScroll))});
    edge.setAttribute('aria-pressed',String(settings.edgeScroll));extras.append(edge);
  }
  if(document.fullscreenEnabled){
    const screen=button(document.fullscreenElement?'전체 화면 해제':'전체 화면',async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
        screen.textContent=document.fullscreenElement?'전체 화면 해제':'전체 화면';
      }catch{toast('이 브라우저에서는 전체 화면을 사용할 수 없습니다.')}
    });extras.append(screen);
  }
  if(extras.childElementCount)sheet.append(extras);
  const reset=button('음량 · 속도 초기화',()=>{Object.assign(settings,{music:1,effects:1,speed:1});write('settings',settings);refresh();if(track&&pendingMusic)track.volume=Math.min(1,pendingMusic.gain)});
  const bottom=element('div','','pc-option-buttons');
  const leave=button('타이틀로',()=>panel('타이틀로 돌아갈까요?',sceneNames[state.scene],[button('계속하기',close,true),button('타이틀로',()=>go(titleId))]));
  bottom.append(reset,leave);sheet.append(element('p','음량과 전투 속도는 자동 저장됩니다.','pc-option-note'),bottom);
  const back=button('돌아가기  /  ESC',close,true);back.classList.add('pc-option-back');sheet.append(back);
  dialog.className='pc-options';dialog.replaceChildren(sheet);if(!dialog.open)dialog.showModal();
  back.focus({preventScroll:true});
}
function pauseMenu(){
  const actions=[button('계속하기',close,true),button('저장 · 불러오기',()=>slots('save')),button('설정',preferences),
    button('타이틀로',()=>panel('타이틀로 돌아갈까요?',sceneNames[state.scene],[button('계속하기',close,true),button('타이틀로',()=>go(titleId))]))];
  panel('메뉴',sceneNames[state.scene],actions);dialog.classList.add('pc-utility');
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
  buttons.append(button('게임 시작',start,true),button('저장 데이터 불러오기',()=>slots('load')));
  const frame=element('div','','title-frame');frame.append(buttons,element('small','체험판 · 광종 작전','title-edition'),element('small','클릭 / Enter 선택　 방향키 이동　 Esc 돌아가기','title-keys'));stage.append(img,frame);root.replaceChildren(stage);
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
  const ctx={root,asset,tex:asset,assetInfo,sound,music,go,openBattle:go,save,state,settings,pauseMenu,saveMenu:()=>slots('save'),settingsMenu:preferences,paused:()=>dialog.open||document.hidden||needsRotation(),
    manifest:media,setCleanup(fn){if(seq===generation)cleanup=fn},notify:toast};
  try{
    const module=battles.has(id)?await import('./battle.js?v=89902f8008e94c'):explore.has(id)?await import('./explore.js?v=89902f8008e94c'):await import('./story.js?v=89902f8008e94c');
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
    const response=await fetch('./media.json?v=89902f8008e94c');if(!response.ok)throw Error('media '+response.status);
    media=await response.json();
    for(const key of Object.keys(media)){const name=key.split('/').at(-1);assetAliases.set(name,assetAliases.has(name)?null:key)}
    document.documentElement.style.setProperty('--silk','url("'+asset(silk)+'")');
    document.documentElement.style.setProperty('--field-art','url("'+asset('/Game/ThreeKingdoms/ChapterZero/UI/BattleFieldStandard/T_FieldStandard')+'")');
    await go(titleId);
  }catch(error){console.error(error);const box=element('div','','load-error');box.append(element('p','게임 데이터를 불러오지 못했습니다.'),button('다시 연결',boot));root.replaceChildren(box)}
}
boot();
