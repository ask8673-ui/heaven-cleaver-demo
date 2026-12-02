import {scenarios,createBattle,paths,canHit,targets,techniques,affordable,pay,restHP,resolveHit,complete,nextTurn,dist,directions,key,at,blocked,facing} from './battle-rules.js?v=1ca7db63e3f270';
import {cartStep,missionAfter,aiDecision,playerDecision,applyStorm,stormIsDue,signatureLane,applySignature} from './battle-missions.js?v=1ca7db63e3f270';
import {BASE,createField} from './battle-field.js?v=1ca7db63e3f270';
import {battleDialogue} from './story-data.js?v=1ca7db63e3f270';
import {mountFlagPrelude} from './story.js?v=1ca7db63e3f270';
import {openPartyMenu,applyPartyStats,awardPartyTraining,partyRewardPatch} from './party.js?v=1ca7db63e3f270';
import {showBattleCutin,stampBattleCritical} from './battle-cutin.js?v=1ca7db63e3f270';
import {paintBattleHud} from './battle-hud-art.js?v=1ca7db63e3f270';

const css=new URL('./battle.css?v=1ca7db63e3f270',import.meta.url).href;
const commandArt=BASE+'CommandRing/T_CommandIconsPixel';
const skillGlyph={Skill:'連',Volley:'連',Suppress:'制',Counter:'反',Flying:'飛',Soul:'魂',Killing:'殺',Whirl:'破',Pin:'鎖',Rain:'落',Fire:'火',Wind:'風',Strategy:'地',Heal:'生',GrandFire:'天',Thunder:'雷',Renewal:'回',GreaterHeal:'養'};
const intro={enc:'encIntro',flank:'flankOpening',siege:'siegeOpening'};
function node(tag,cls='',value=''){const n=document.createElement(tag);if(cls)n.className=cls;if(value)n.textContent=value;return n;}
function button(label,fn,cls=''){const n=node('button',cls,label);n.type='button';n.onclick=fn;return n;}
function musicKey(type){return BASE+(type==='flank'||type==='siege'?'ChapterZero/Audio/GuangzongCampaign/S_GuangzongCampaign':'ChapterZero/S_SiegeTension');}
function allies(b){return b.units.filter(u=>!u.enemy&&u.partyRecord);}
function gainLevel(u){let xp=u.xp,level=u.level;while(xp>=100&&level<99){xp-=100;level++;}return {level,xp};}

export function mountBattle(ctx,scene){
 if(!document.querySelector('link[data-battle-ui]')){const link=node('link');link.rel='stylesheet';link.href=css;link.dataset.battleUi='';document.head.append(link);}
 const previous=ctx.state.battleSnapshot;
 const b=previous?.version===2&&previous.scene===scene?structuredClone(previous):createBattle(scene,ctx.state,applyPartyStats);
 const [,title,objective,next]=scenarios[scene];
 const view=node('section','bt');const board=node('canvas','bt-board');board.setAttribute('aria-label',title+' 전장');board.tabIndex=0;
 const hud=node('div','bt-hud'),top=node('header','bt-top'),name=node('div','bt-title',title),morale=node('div','bt-morale'),actions=node('div','bt-actions');
 const rail=node('div','bt-rail'),stats=node('div','bt-unit bt-ink'),hint=node('div','bt-hint'),cancel=button('취소',back,'bt-cancel');
 top.append(name,morale,actions);hud.append(top,rail,stats,hint,cancel);view.append(board,hud);ctx.root.replaceChildren(view);
 const field=createField(ctx,b,board);let mode='',skill=null,choicePage=0,ring=null,modal=null,locked=true,alive=true,raf=0,prevFrame=0,manualAuto=false,removeComic=null,dialogNext=null,modalKey=null,msg='',pumpRunning=false,pumpQueued=false;
 let currentRing=[],chosenCell=null;
 const vis={motion:{},hits:[],moves:new Map(),targets:[],targetCell:null};
 const u=()=>b.units[b.active];
 const active=()=>alive&&view.isConnected;
 const snap=()=>active()&&ctx.save({battleSnapshot:structuredClone(b)});
 const sound=(n,gain=.65)=>ctx.sound(BASE+'Audio/'+n,gain);
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const paused=()=>ctx.paused?.()||Boolean(view.querySelector('.bt-pop,dialog[open]'));
 async function wait(ms){let left=ms;while(active()&&(left>0||paused())){const start=performance.now();await sleep(Math.min(Math.max(12,left),70));if(!paused())left-=performance.now()-start;}return active();}
 const center=(instant=false)=>field.center(u(),instant);
 const clearRing=()=>{ring?.remove();ring=null;currentRing=[];};
 const notify=s=>{if(s){msg=s;hint.textContent=s;}};
 const boardLayout=new ResizeObserver(()=>{if(active()){field.size();alignRing();}});boardLayout.observe(board);
 function cleanup(){alive=false;boardLayout.disconnect();cancelAnimationFrame(raf);window.removeEventListener('keydown',keys);removeComic?.();modalKey?.();dialogNext=null;}
 ctx.setCleanup(cleanup);ctx.music?.(musicKey(b.type),.29);
 const partyPreview=()=>openPartyMenu(ctx,{members:allies(b),editable:false});
 const surrender=()=>popup('전투를 포기할까요?','이번 전투를 처음부터 다시 시도할 수 있습니다.',[['계속 싸우기',()=>{}],['전투 포기',()=>{b.result='defeat';conclude();} ]]);
 const info=button('전장',()=>popup(title,objective,[['장수 정보',partyPreview],['전투 포기',surrender],['전투로',()=>{}]]));
 const menu=button('메뉴',()=>ctx.pauseMenu());
 const auto=button('자동',()=>{manualAuto=!manualAuto;auto.textContent=manualAuto?'자동 해제':'자동';center();if(manualAuto&&!locked&&!modal){locked=true;clearRing();runPump();}});
 actions.append(info,auto,menu);
 function status(){
  const a=u();morale.replaceChildren();
  const pennant=(txt,n,foe)=>{const d=node('div','bt-pennant'+(foe?' foe':''),txt+' '+n),meter=node('span','bt-meter'),fill=node('i');fill.style.width=n+'%';meter.append(fill);d.append(meter);return d;};
  morale.append(pennant('아군사기',b.morale[0]),node('div','bt-round',b.round+'턴'),pennant('적군사기',b.morale[1],true));
  const order=[a,...b.units.filter(v=>v!==a&&v.hp>0&&!v.structure&&!v.sleeping).sort((x,y)=>(100-x.initiative)/Math.max(x.speed,1)-(100-y.initiative)/Math.max(y.speed,1)).slice(0,4)];
  paintBattleHud(ctx,rail,stats,order,a,b.type);
  cancel.hidden=locked||!['move','face','attack','skillTarget','skills','other'].includes(mode);
 }
 function popup(head,body,buttons){if(modal)return;const box=node('div','bt-pop'),panel=node('section'),opts=node('div','buttons');
  const close=()=>{box.remove();modal=null;modalKey=null;};modal=box;modalKey=close;
  for(const [i,[label,fn]] of buttons.entries())opts.append(button(label,()=>{close();fn();},i===buttons.length-1?'primary':''));
  panel.append(node('h2','',head),node('p','',body),opts);box.append(panel);view.append(box);
 }
 function drawRing(choices){
  clearRing();currentRing=choices;ring=node('div','bt-ring');ring.setAttribute('role','group');ring.setAttribute('aria-label',u().name+' 명령');
  for(const [i,c] of choices.entries()){
   const angle=-Math.PI/2+i*Math.PI*2/choices.length,btn=button('',()=>{if(!locked&&!modal&&!ctx.paused?.()&&!c.disabled)c.fn();},'bt-sector');
   btn.setAttribute('aria-label',c.label);btn.disabled=Boolean(c.disabled);
   const glyph=node('span',typeof c.icon==='number'?'bt-icon':'bt-glyph',typeof c.icon==='string'?c.icon:'');
   if(typeof c.icon==='number'){glyph.style.backgroundImage='url("'+ctx.asset(commandArt)+'")';glyph.style.backgroundPosition=((c.icon%3)*50)+'% '+(Math.floor(c.icon/3)*50)+'%';}
   btn.style.left=(50+Math.cos(angle)*47)+'%';btn.style.top=(50+Math.sin(angle)*47)+'%';btn.append(glyph,node('b','',c.label));ring.append(btn);
  }
  ring.onclick=e=>{if(e.target!==ring||locked||modal||ctx.paused?.())return;const r=ring.getBoundingClientRect(),x=(e.clientX-r.x)/r.width-.5,y=(e.clientY-r.y)/r.height-.5;
   if(Math.hypot(x,y)<.18)return;const c=choices[(Math.round((Math.atan2(y,x)+Math.PI/2)*choices.length/(Math.PI*2))+choices.length)%choices.length];if(!c.disabled)c.fn();};
  view.append(ring);alignRing();
 }
 function alignRing(){if(!ring)return;const [x,y]=field.screen(u().x,u().y-.25);
  const diameter=Math.max(108,Math.min(268,view.clientHeight*.49,view.clientWidth*.52));ring.style.setProperty('--ring-diameter',diameter+'px');ring.style.left=x+'px';ring.style.top=y+'px';}
 const c=(label,icon,fn,disabled=false)=>({label,icon,fn,disabled});
 function open(target='main',page=0){
  if(!active()||locked||b.result||modal)return;mode=target;choicePage=page;clearRing();chosenCell=null;
  vis.moves=new Map();vis.targets=[];vis.targetCell=null;skill=null;
  const a=u();field.size();if(target!=='browse')center(true);
  if(target==='main'){
   if(a.attacked)return open('other');
   notify('명령을 고르세요. 전장을 끌면 둘러볼 수 있습니다.');
   drawRing([c('공격','擊',()=>aim(null),a.tp<40||a.attacked),c('무예',0,()=>open('skills'),!techniques(a).length),c('차례 마침','終',()=>end('wait')),c('이동',7,()=>open('move'),a.moved||!paths(b,a).size),c('기타',2,()=>open('other'))]);
  }else if(target==='other'){
   notify(a.attacked?'공격을 마쳤습니다. 남은 행동을 고르세요.':'차례를 마칠 때의 행동을 고르세요.');
   drawRing([c('휴식 +'+restHP(a),4,()=>end('rest')),c('집중',3,()=>end('focus'),a.attacked||a.moved),c('방어',6,()=>end('guard'),a.tp<35),c('대기','待',()=>end('wait')),c('이동',7,()=>open('move'),a.moved||!paths(b,a).size),c('뒤로','返',()=>a.attacked?open('browse'):open())]);
  }else if(target==='skills'){
   const list=techniques(a),per=4,n=Math.max(1,Math.ceil(list.length/per)),choices=list.slice(page*per,(page+1)*per).map(s=>c(s.name.split(' · ').at(-1),s.job==='Bow'&&s.id==='Skill'?'貫':skillGlyph[s.id]||'術',()=>aim(s),!affordable(a,s)));
   choices.push(c('뒤로','返',()=>open()));if(n>1)choices.push(c('다음','次',()=>open('skills',(page+1)%n)));drawRing(choices);notify('무예를 고른 뒤 전장에서 대상을 눌러 주세요.');
  }else if(target==='move'){vis.moves=paths(b,a);notify('푸른 칸을 누르면 그곳으로 이동합니다. 한 칸당 TP 10을 씁니다.');}
  else if(target==='face'){drawRing(['북','동','남','서'].map((n,i)=>c(n+'쪽',['↑','→','↓','←'][i],()=>{a.face=i;b.awaitFace=false;snap();open();})));notify('이동 완료 · 바라볼 방향을 누르세요.');}
  else if(target==='browse')notify('싸울 장수를 누르면 명령이 열립니다.');
  status();
 }
 function aim(s){const a=u();if(s&&!affordable(a,s)||!s&&(a.attacked||a.tp<40))return;
  skill=s;mode=s?'skillTarget':'attack';clearRing();vis.moves=new Map();vis.targetCell=null;
  if(s?.shape==='Self'||s?.shape==='Allies'){perform(a,s);return;}
  vis.targets=b.units.filter(v=>canHit(b,a,v,s));
  notify((s?s.name+' · TP '+s.tp+(s.hp?' · HP '+s.hp:'')+(s.mp?' · MP '+s.mp:''):'일반 공격 · TP 40')+'  |  '+(vis.targets.length?(s?.power<0?'회복할 아군을 누르세요.':'공격할 적을 누르세요.'):'사거리 안에 대상이 없습니다. 취소해 이동하세요.'));status();
 }
 function back(){if(locked||modal||b.result)return;if(mode==='face'){b.awaitFace=false;snap();}if(mode==='skillTarget')open('skills');else if(mode==='main'||mode==='other'&&u().attacked)open('browse');else open();}
 async function walk(a,path){
  if(!path?.length)return;
  for(const [x,y] of path){if(!active())return;const from={x:a.x,y:a.y};a.face=facing(a,{x,y});a.x=x;a.y=y;
   vis.motion[a.id]={kind:'walk',start:performance.now(),duration:a.enemy||a.auto?65:105,...from};
   if(!a.enemy&&!a.auto)sound('TerrainFootsteps/S_Dirt1',.15);
   if(!await wait(a.enemy||a.auto?55:92))return;
  }a.tp=Math.max(0,a.tp-path.length*10);a.moved=true;
 }
 function ripple(v,from,text,crit=false,bow=false){
  const now=performance.now();vis.hits.push({time:now,x:v.x,y:v.y,from:{x:from.x,y:from.y},text,crit,bow});
  vis.motion[v.id]={kind:'hurt',start:now,duration:220};
  if(crit){const [x,y]=field.screen(v.x,v.y-.38),[fx,fy]=field.screen(from.x,from.y-.38);stampBattleCritical(view,ctx,x,y,Math.atan2(y-fy,x-fx));}
 }
 function pushAway(attacker,v){const d=directions[facing(attacker,v)],x=v.x+d[0],y=v.y+d[1];if(!v.structure&&!blocked(b,x,y)&&!at(b,x,y)){v.x=x;v.y=y;}}
 async function strike(a,target,s,free=false){
  if(!target||target.hp<=0||!active())return;
  const victims=targets(b,a,target,s);if(!victims.length)return;
  if(!free){pay(a,s);a.attacked=true;}if(a!==target)a.face=facing(a,target);
  if(s&&!a.enemy)await showBattleCutin(view,ctx,a,s);if(!active())return;
  if(s?.shape==='Self'){a.counter=s.id==='Counter';a.fierce=s.id==='Killing';ripple(a,a,s.name.split(' · ').at(-1));awardPartyTraining(b,a,s.id);return;}
  const bow=a.job==='Bow'&&s?.job!=='Strategist',mag=s?.job==='Strategist'||a.job==='Strategist';
  if(bow){sound('BowStringV3/S_BowDraw',.5);if(!await wait(75))return;}
  const hits=s?.hits||1;
  for(let n=0;n<hits&&active()&&victims.some(v=>v.hp>0);n++){
   vis.motion[a.id]={kind:'strike',start:performance.now(),duration:230};
   if(bow){sound('BowStringV3/S_BowRelease'+n%3,.70);if(!await wait(95))return;sound('BowImpactV3/S_ArrowContact'+n%3,.64);}
   else sound(s?.power<0?'Heal':mag||s?.id==='Suppress'?'Magic':'Blade',.66);
   let critical=false;
   for(const v of victims.filter(t=>t.hp>0)){
    if(s?.power<0){const before=v.hp;v.hp=Math.min(v.maxHP,v.hp-s.power);ripple(v,a,'+'+(v.hp-before));continue;}
    const {damage,crit}=resolveHit(b,a,v,s);critical||=crit;ripple(v,a,damage||'제압',crit,bow);
    if(n===hits-1&&v.hp>0&&['Flying','Wind'].includes(s?.id))pushAway(a,v);
   }
   if(critical){sound('Critical/S_WeaponTouch',.50);if(!await wait(95))return;sound('Critical/S_ReleaseThud',.53);}
   status();if(!await wait(n<hits-1?135:115))return;
  }
  if(!a.enemy)awardPartyTraining(b,a,s?.id||null);
  if(a.fierce)a.fierce=false;
  if(!free&&target.hp>0&&a.hp>0&&target.counter&&dist(a,target)===1){target.counter=false;await strike(target,a,null,true);}
 }
 async function perform(target,s){if(locked||!active())return;locked=true;clearRing();vis.targets=[];vis.moves=new Map();status();await strike(u(),target,s);
  if(!active())return;snap();if(await conclude())return;locked=false;open('other');}
 async function relocate(path){if(locked)return;locked=true;vis.moves=new Map();vis.targetCell=null;clearRing();await walk(u(),path);if(!active())return;
  b.awaitFace=true;snap();if(await conclude())return;locked=false;open('face');}
 function end(how){if(locked||modal)return;locked=true;clearRing();finishStance(u(),how);nextTurn(b);snap();runPump();}
 function finishStance(a,kind){
  if(kind==='rest'){const n=restHP(a);a.hp+=n;if(n){ripple(a,a,'+'+n);sound('Heal',.4);}}
  else if(kind==='focus')a.qi=Math.min(200,a.qi+Math.round(a.tp*.8));
  else if(kind==='guard')a.guarding=true;
  a.tp=0;b.awaitFace=false;
 }
 async function dialogue(key){
  const rows=battleDialogue[key];if(!rows?.length||!active())return;
  let i=b.dialog?.key===key?b.dialog.i:0;clearRing();
  const box=node('div','bt-dialog'),panel=node('section'),who=node('strong'),line=node('p'),foot=node('small','','눌러서 계속　›');
  const skip=button('건너뛰기',e=>{e.stopPropagation();step(true);},'bt-skip');box.append(skip,panel);panel.append(who,line,foot);view.append(box);modal=box;
  let resume;const done=new Promise(r=>resume=r);
  function draw(){const [speaker,text]=rows[i];who.textContent=typeof speaker==='number'?b.units[speaker]?.name||'':speaker;line.textContent=text;b.dialog={key,i};snap();
   if(key==='siegeOpening'&&(i===6||i===10)&&!b.events['siege'+i]){
    b.events['siege'+i]=true;const attacker=b.units[i===6?18:4];const targets=b.units.filter(v=>!v.enemy);
    if(i===6)for(const t of targets)t.hp=Math.max(1,Math.round(t.hp*.52));
    else for(const t of targets)t.hp=t.maxHP;
    ctx.sound(BASE+(i===6?'CombatVFX/HuangThunderV1/S_Strike':'CombatVFX/LiuHealingV1/S_Release'),.72);showBattleCutin(view,ctx,attacker,{id:i===6?'Thunder':'Renewal',name:i===6?'황천뢰':'회생결'});snap();
   }
  }
  function step(all=false){if(ctx.paused?.())return;if(!all&&++i<rows.length){draw();return;}
   if(key==='siegeOpening'){for(const t of b.units.filter(v=>!v.enemy))t.hp=t.maxHP;b.events.siege6=b.events.siege10=true;}
   b.dialog=null;box.remove();modal=null;modalKey=null;dialogNext=null;snap();resume();}
  panel.onclick=()=>step();dialogNext=()=>step();modalKey=()=>resume();draw();await done;
 }
 async function signature(a){
  field.center(a,true);const lane=signatureLane(b,a,v=>{const [x,y]=field.screen(v.x,v.y);return x>=0&&x<=view.clientWidth&&y>=0&&y<=view.clientHeight;});
  if(!lane.hits.length)return;
  await showBattleCutin(view,ctx,a,{id:'Ultimate',name:['쌍룡','청룡일섬','흑호'][a.id-42]});if(!active())return;
  const cue=['SkillV3/S_CinemaImpact','Audio/GuanSeverV1/S_GuanSweep','CombatVFX/ZhangTigerCinema/Audio/S_HeihuUserPierce'][a.id-42];ctx.sound(BASE+cue,.7);
  for(const [v,d] of applySignature(b,a,lane))ripple(v,a,d);
 }
 async function lightning(){
  if(!stormIsDue(b))return false;
  const boss=b.units[18];await showBattleCutin(view,ctx,boss,{id:'Thunder',name:'황천뢰'});if(!active())return false;
  ctx.sound(BASE+'CombatVFX/HuangThunderV1/S_Strike',.72);for(const [v,d] of applyStorm(b))ripple(v,boss,d);return true;
 }
 async function conclude(){
  const result=b.result||complete(b);if(!result)return false;b.result=result;locked=true;clearRing();vis.targets=[];vis.moves=new Map();snap();
  if(result==='victory'&&!b.events.ending){const key=b.type==='enc'?'encEnding':b.type==='flank'?'flankVictory':null;if(key)await dialogue(key);b.events.ending=true;snap();}
  if(active())resultScreen();return true;
 }
 function resultScreen(){
  if(view.querySelector('.bt-result'))return;
  const win=b.result==='victory';if(win)sound('S_BattleVictory',.55);
  const wrap=node('div','bt-result'),panel=node('article'),group=node('div','buttons'),roster=allies(b);
  const victoryArt=node('div','bt-result-character');victoryArt.style.backgroundImage='url("'+ctx.asset(BASE+'ChapterZero/Battle/T_HanVictory')+'")';
  const seal=node('h2','bt-result-seal',win?'승리':'패전');seal.style.setProperty('--stamp','url("'+ctx.asset(BASE+'ChapterZero/UI/BattleResultInk/T_BattleResultInk')+'")');seal.style.setProperty('--row',win?'top':'bottom');
  panel.append(victoryArt,seal,node('p','',title),node('div','summary','격파 '+b.units.filter(v=>v.enemy&&!v.structure&&v.hp<=0).length+'  ·  아군 생존 '+roster.filter(v=>v.hp>0).length+' / '+roster.length));
  for(const a of roster){panel.append(node('p','',a.name+'　격파 '+a.kills+'　Lv.'+(win?gainLevel(a).level:a.level)));}
  const restart=()=>{ctx.save({...b.preReward,battleSnapshot:null});ctx.go(scene);};
  group.append(button('이번 전투 다시 하기',restart));
  if(win){if(!b.events.rewarded){
   b.preReward=structuredClone({battleGrowth:ctx.state.battleGrowth??{},partyCareers:ctx.state.partyCareers??{},equipped:ctx.state.equipped,supplyItems:ctx.state.supplyItems});
   const growth={...ctx.state.battleGrowth};for(const a of roster)growth[a.art]=gainLevel(a);b.events.rewarded=true;
   ctx.save({battleGrowth:growth,...partyRewardPatch(b,ctx.state),battleSnapshot:structuredClone(b)});
  }
  group.append(button('장수 정보',()=>openPartyMenu(ctx,{members:roster,editable:true,canPromote:true})),button('이야기 계속　→',()=>{
   const patch={battleSnapshot:null};
   if(b.type==='siege')Object.assign(patch,{guangzongAssaultCleared:true,mainArmyJoined:true});ctx.save(patch);ctx.go(next);
  },'primary'));}else group.append(button('저장 불러오기',()=>ctx.pauseMenu()));
  panel.append(group);wrap.append(panel);view.append(wrap);modal=wrap;
 }
 async function pump(){
  locked=true;clearRing();vis.targets=[];vis.moves=new Map();
  while(active()){
   if(!await wait(0))return;if(await conclude())return;
   const ev=missionAfter(b);if(ev){if(battleDialogue[ev])await dialogue(ev);else notify(ev);snap();if(!active()||await conclude())return;}
   if(await lightning()){if(!active()||await conclude())return;nextTurn(b);snap();continue;}
   const a=u();status();if(!a.enemy&&!a.auto&&!manualAuto){locked=false;open(b.awaitFace?'face':a.attacked?'other':'main');snap();return;}
   if(dist(a,b.units[0])<9||!a.enemy)field.center(a);notify(a.name+'의 차례');if(!await wait(85))return;
   if(a.art===10){const before=b.events.wave1+':'+b.events.wave2,report=cartStep(b);notify(report);
    if(before!==b.events.wave1+':'+b.events.wave2){ctx.sound(BASE+'ChapterZero/'+(b.events.wave2?'S_EscortArcherShout':'S_EscortPursuitShout'),.65);if(!await wait(900))return;}}
   else{const decision=!a.enemy&&!a.auto?playerDecision(b,a):aiDecision(b,a);if(decision.signature)await signature(a);
    if(decision.path?.length)await walk(a,decision.path);
    const tech=decision.skill||null;
    if(active()&&decision.target&&(tech?affordable(a,tech):a.tp>=40)&&canHit(b,a,decision.target,tech))await strike(a,decision.target,tech);
    finishStance(a,a.hp<a.maxHP?'rest':'guard');}
   if(!active()||b.result)return;nextTurn(b);snap();if(!await wait(50))return;
  }
 }
 function runPump(){if(pumpRunning){pumpQueued=true;return;}pumpRunning=true;pump().finally(()=>{pumpRunning=false;if(pumpQueued&&active()&&!b.result){pumpQueued=false;runPump();}});}
 async function start(){
  field.size();center(true);status();
  if(b.result){await conclude();return;}
  if(b.type==='flag'&&!ctx.state.flagPreludeFinished){await new Promise(resolve=>{removeComic=mountFlagPrelude(ctx,resolve);});if(!active())return;}
  if(!b.events.intro){const opening=intro[b.type];if(opening)await dialogue(opening);if(!active())return;b.events.intro=true;snap();}
  if(b.dialog&&battleDialogue[b.dialog.key])await dialogue(b.dialog.key);
  if(b.type==='flag'&&!b.events.tutorial){await new Promise(resolve=>popup('첫 전투',objective+' 장수 주위의 이동을 누르고 푸른 칸을 고르세요. 방향을 정한 뒤 공격을 누르면 사거리 안의 적이 표시됩니다. 손가락으로 전장을 끌어 둘러볼 수 있습니다.',[['전투 시작',resolve]]));if(!active())return;b.events.tutorial=true;snap();}
  runPump();
 }
 function touch(x,y){if(locked||modal||ctx.paused?.()||b.result)return;const p=field.cell(x,y),actor=at(b,p.x,p.y)||at(b,p.x,p.y+1);
  if(mode==='move'){const steps=vis.moves.get(key(p.x,p.y));if(steps){relocate(steps);return;}notify('파랗게 표시된 빈 칸을 눌러 주세요.');return;}
  if(mode==='attack'||mode==='skillTarget'){
   const target=vis.targets.find(v=>v===at(b,p.x,p.y))||vis.targets.find(v=>v===at(b,p.x,p.y+1));
   if(target){perform(target,skill);return;}notify('표시된 대상 위를 눌러 주세요.');return;
  }
  if(actor===u()){open();return;}
  if(actor){notify(actor.name+'　체력 '+actor.hp+' / '+actor.maxHP+' · 사거리 '+actor.range);clearRing();mode='browse';return;}open('browse');
 }
 const fingers=new Map();let drag=false,lastSpan=0;
 const span=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
 board.onpointerdown=e=>{if(e.button!==0||modal||ctx.paused?.())return;board.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY});if(fingers.size===1)drag=false;else if(fingers.size===2){drag=true;lastSpan=span();}};
 board.onpointermove=e=>{const p=fingers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(fingers.size===2){const s=span();if(lastSpan>10)field.setZoom(field.zoom*s/lastSpan);lastSpan=s;return;}
  if(Math.hypot(p.x-p.x0,p.y-p.y0)>6)drag=true;if(drag){if(ring){clearRing();mode='browse';notify('장수를 눌러 명령을 여세요.');}field.pan(dx,dy);}};
 board.onpointerup=e=>{if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);if(drag)return;
  field.size();const rect=board.getBoundingClientRect();touch(e.clientX-rect.left,e.clientY-rect.top);};
 board.onpointercancel=e=>fingers.delete(e.pointerId);board.oncontextmenu=e=>{e.preventDefault();back();};
 board.onwheel=e=>{if(modal||ctx.paused?.())return;e.preventDefault();field.setZoom(field.zoom*(e.deltaY<0?1.1:1/1.1));};
 function keys(e){if(ctx.paused?.()||!active())return;if(dialogNext&&[' ','Enter'].includes(e.key)&&e.target.tagName!=='BUTTON'){e.preventDefault();dialogNext();return;}
  if(modal||e.defaultPrevented)return;if(e.key==='Escape'){e.preventDefault();back();}else if(e.key==='Home'){center(true);if(!locked)open();}}
 window.addEventListener('keydown',keys);
 function frame(t){if(!active())return;raf=requestAnimationFrame(frame);if(document.hidden||t-prevFrame<30)return;prevFrame=t;vis.hits=vis.hits.filter(h=>t-h.time<900);field.draw(t,vis);alignRing();}
 raf=requestAnimationFrame(frame);start();
}

