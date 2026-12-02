import {scenarios,createBattle,paths,canHit,targets,techniques,affordable,pay,restHP,resolveHit,complete,nextTurn,dist,directions,key,at,blocked,facing} from './battle-rules.js?v=89902f8008e94c';
import {skillCatalog} from './battle-data.js?v=89902f8008e94c';
import {cartStep,missionAfter,aiDecision,playerDecision,applyStorm,stormIsDue,signatureLane,applySignature} from './battle-missions.js?v=89902f8008e94c';
import {BASE,createField} from './battle-field.js?v=89902f8008e94c';
import {battleDialogue} from './story-data.js?v=89902f8008e94c';
import {mountFlagPrelude} from './story.js?v=89902f8008e94c';
import {openPartyMenu,applyPartyStats,awardPartyTraining,partyRewardPatch} from './party.js?v=89902f8008e94c';
import {showBattleCutin,stampBattleCritical} from './battle-cutin.js?v=89902f8008e94c';
import {commandImage,nextInQueue,skillSchool,schoolNames,costLine,previewCost} from './battle-command-art.js?v=89902f8008e94c';
import {paintBattleHud,script,face,plate} from './battle-hud-art.js?v=89902f8008e94c';

const css=new URL('./battle.css?v=89902f8008e94c',import.meta.url).href;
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
 const mobile=matchMedia('(pointer:coarse)');view.classList.toggle('bt-touch',mobile.matches);
 const footer=node('div','bt-utility-menu'),guide=node('div','bt-guide'),tip=node('aside','bt-tip');footer.hidden=true;tip.hidden=true;guide.append(hint,cancel);hud.append(guide,footer);view.append(tip);
 const shortGoal={flag:'적 전멸 · 한진우 생존',enc:'지원 0 / 3턴 · 돌파 / 적 전멸',escort:'수레 호위 · 서쪽 여울목 도착',flank:'정악 격파 · 한진우 생존',siege:'장량 격파 · 한진우와 유비 생존'};
 const goal=node('div','bt-goal',shortGoal[b.type]);hud.append(goal);if(b.type==='flag'){name.replaceChildren(script(ctx,'objective',title));}
 const paper='/Game/ThreeKingdoms/WarCouncil/T_ImperialPaper';view.style.setProperty('--battle-paper','url("'+ctx.asset(paper)+'")');
 const field=createField(ctx,b,board);let mode='',skill=null,choicePage=0,ring=null,modal=null,locked=true,alive=true,raf=0,prevFrame=0,manualAuto=false,removeComic=null,dialogNext=null,modalKey=null,msg='',pumpRunning=false,pumpQueued=false;
 let currentRing=[],chosenCell=null,approaches=new Map(),visualTime=0,lastClock=performance.now();
 const vis={motion:{},hits:[],moves:new Map(),targets:[],targetCell:null};
 const u=()=>b.units[b.active];
 const moveShortcut=button('이동',()=>open('move'),'bt-move-shortcut');moveShortcut.hidden=true;guide.append(moveShortcut);
 const active=()=>alive&&view.isConnected;
 const snap=()=>active()&&ctx.save({battleSnapshot:structuredClone(b)});
 const sound=(n,gain=.65)=>ctx.sound(BASE+'Audio/'+n,gain);
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const paused=()=>ctx.paused?.()||Boolean(view.querySelector('.bt-pop,dialog[open]'));
 const playSpeed=()=>Math.max(1,Math.min(1.5,ctx.settings?.speed||1));
 async function wait(ms){let left=ms;while(active()&&(left>0||paused())){const start=performance.now();await sleep(Math.min(Math.max(12,left/playSpeed()),70));if(!paused())left-=(performance.now()-start)*playSpeed();}return active();}
 const center=(instant=false)=>field.center(u(),instant);
 const clearRing=()=>{ring?.remove();ring=null;currentRing=[];tip.hidden=true;};
 const notify=s=>{if(s){msg=s;hint.textContent=s;}};
 const boardLayout=new ResizeObserver(()=>{if(active()){field.size();alignRing();}});boardLayout.observe(board);
 function cleanup(){alive=false;boardLayout.disconnect();cancelAnimationFrame(raf);window.removeEventListener('keydown',keys);removeComic?.();modalKey?.();dialogNext=null;}
 ctx.setCleanup(cleanup);ctx.music?.(musicKey(b.type),.29);
 const partyPreview=()=>openPartyMenu(ctx,{members:allies(b),editable:false});
 const surrender=()=>popup('전투를 포기할까요?','이번 전투를 처음부터 다시 시도할 수 있습니다.',[['계속 싸우기',()=>{}],['전투 포기',()=>{b.result='defeat';conclude();} ]]);
 const info=button('전장',()=>popup(title,objective,[['장수 정보',partyPreview],['전투 포기',surrender],['전투로',()=>{}]]));
 info.replaceChildren(plate(ctx,'plaque'),script(ctx,'battlefield','전장'));info.setAttribute('aria-label','전장');
 const menu=button('메뉴',()=>{if(modal)return;footer.hidden=!footer.hidden;menu.setAttribute('aria-expanded',String(!footer.hidden));});
 menu.replaceChildren(plate(ctx,'plaque'),script(ctx,'menu','메뉴'));menu.setAttribute('aria-label','메뉴');menu.setAttribute('aria-expanded','false');
 function closeUtility(){footer.hidden=true;menu.setAttribute('aria-expanded','false');}
 const utility=(label,fn)=>button(label,()=>{closeUtility();fn();});
 footer.append(utility('저장 · 불러오기',()=>ctx.saveMenu?ctx.saveMenu():ctx.pauseMenu()),utility('장수 · 육성',partyPreview),
  utility('현재 장수 정보',()=>unitCard(u())),utility('설정',()=>ctx.settingsMenu?ctx.settingsMenu():ctx.pauseMenu()),utility('카메라 복귀',()=>center(true)),
  utility('확대　+',()=>field.setZoom(field.zoom*1.16)),utility('축소　−',()=>field.setZoom(field.zoom/1.16)));
 function unitCard(a){
  if(modal||ctx.paused?.())return;tip.hidden=true;closeUtility();
  const wrap=node('div','bt-pop bt-dossier'),panel=node('section'),left=face(ctx,a,b.type,true),bits=node('div','bt-dossier-detail');
  const side=a.enemy?1:0,m=b.morale[side],job={Sword:'검병',Spear:'창병',Bow:'궁병',Strategist:'책사'}[a.job]||a.job;
  left.classList.add('bt-dossier-face');const allegiance=a.enemy?'敵將　/　적장 정보':'武將　/　장수 정보';
  bits.append(node('h2','',a.name),node('p','',job+'　·　Lv.'+a.level),node('p','','체력 '+a.hp+' / '+a.maxHP+'　 마력 '+a.mp+' / '+(a.maxMP??a.mp)),
   node('p','','행동 TP '+a.tp+' / '+a.budget+'　 영력 '+a.qi+' / 200'),node('h3','','사기 '+m+'　·　'+(m>=75?'파죽지세':m>=55?'고양':m<30?'위기':'평정')),
   node('p','','공격 / 방어 보정　'+((m-50)*.4>=0?'+':'')+((m-50)*.4).toFixed(1)+'%'));
  const close=()=>{wrap.remove();modal=null;modalKey=null;};modal=wrap;modalKey=close;
  panel.append(node('header','',allegiance),left,bits,node('p','bt-dossier-attributes','기본 공격 '+a.attack+' · 방어 '+Math.round(a.armor*100)+'%　　민첩 '+a.agility+' · 치명타 '+(a.agility*.5).toFixed(1)+'% / 추가 피해 40%'),
   node('p','bt-dossier-note','아군 전사 시 사기 하락 · 적군 격파 시 상승'),button('닫기',close));
  wrap.onclick=e=>{if(e.target===wrap)close();};wrap.append(panel);view.append(wrap);panel.lastChild.focus({preventScroll:true});
 }
 const auto=button('자동',()=>{manualAuto=!manualAuto;auto.textContent=manualAuto?'자동 해제':'자동';center();if(manualAuto&&!locked&&!modal){locked=true;clearRing();runPump();}});
 auto.className='bt-auto';actions.append(info,auto,menu);auto.hidden=true;
 stats.tabIndex=0;stats.setAttribute('role','button');stats.setAttribute('aria-label','현재 장수 정보');stats.onclick=()=>unitCard(u());
 stats.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();unitCard(u());}};
 function status(){
  const a=u();morale.replaceChildren();if(b.type==='enc')goal.textContent=b.events.arrival?'서쪽 퇴로 돌파 / 적 전멸':'지원 '+Math.min(3,Math.min(...b.heroesTurns))+' / 3턴 · 돌파 / 적 전멸';
  function pennant(n,foe){const d=node('div','bt-pennant'+(foe?' foe':'')),meter=node('span','bt-meter'),fill=node('i');
   fill.style.width=n+'%';meter.append(fill);d.append(script(ctx,foe?'foe':'ally',foe?'적군 사기':'아군 사기'),node('b','',String(n)),meter);return d;}
  const badge=node('div','bt-round');badge.append(node('b','',String(b.round)),script(ctx,'turn','턴'));morale.append(pennant(b.morale[0],false),badge,pennant(b.morale[1],true));
  auto.hidden=!manualAuto;auto.textContent=manualAuto?'자동 중단':'자동';paintBattleHud(ctx,rail,stats,nextInQueue(b),a,b.type,unitCard);
  guide.hidden=!['move','sprint','face','attack','skillTarget','other'].includes(mode)&&!mobile.matches;moveShortcut.hidden=!mobile.matches||mode!=='main'||a.moved||locked;
  goal.hidden=!guide.hidden&&(mobile.matches||['attack','skillTarget','move','face'].includes(mode));
  cancel.hidden=locked||!['move','sprint','special','face','attack','skillTarget','skills','magic','school','other'].includes(mode);
 }
 function popup(head,body,buttons){if(modal)return;const box=node('div','bt-pop'),panel=node('section'),opts=node('div','buttons');
  const close=()=>{box.remove();modal=null;modalKey=null;};modal=box;modalKey=close;
  for(const [i,[label,fn]] of buttons.entries())opts.append(button(label,()=>{close();fn();},i===buttons.length-1?'primary':''));
  panel.append(node('h2','',head),node('p','',body),opts);box.append(panel);view.append(box);
 }
 function describe(choice,btn){if(!ring)return;tip.replaceChildren(node('strong','',choice.label),node('b','',choice.cost||''),node('p','',choice.detail||''));if(choice.preview)tip.append(node('small','',choice.preview));
  if(choice.disabled)tip.append(node('em','','지금은 이 명령을 사용할 수 없습니다.'));tip.hidden=false;
  const r=ring.getBoundingClientRect(),v=view.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;
  const right=r.right-v.left+22,left=r.left-v.left-tw-22,rx=right+tw<=v.width-10?right:left;
  tip.style.left=Math.max(8,Math.min(v.width-tw-8,rx))+'px';tip.style.top=Math.max(70,Math.min(v.height-th-12,r.y-v.y+r.height*.28))+'px';
 }
 function drawRing(choices){
  clearRing();currentRing=choices;ring=node('div','bt-ring');ring.setAttribute('role','group');ring.setAttribute('aria-label',u().name+' 명령');
  for(const [i,c] of choices.entries()){
   let angle=-Math.PI/2+i*Math.PI*2/choices.length;
   if(['skills','magic','school'].includes(mode)&&choices.length<=4)angle=(i===choices.length-1?90:choices.length===2?-90:-150+i*120/Math.max(1,choices.length-2))*Math.PI/180;
   const btn=button('',()=>{if(!locked&&!modal&&!ctx.paused?.()&&!c.disabled)c.fn();},'bt-sector');
   btn.setAttribute('aria-label',c.label);btn.setAttribute('aria-disabled',String(!!c.disabled));btn.dataset.disabled=String(!!c.disabled);
   btn.style.left=(50+Math.cos(angle)*47)+'%';btn.style.top=(50+Math.sin(angle)*43.5)+'%';
   btn.append(commandImage(ctx,c.icon),node('b','',c.caption||c.label));ring.append(btn);
   btn.onpointerenter=e=>{if(e.pointerType==='mouse')describe(c,btn);};btn.onpointerleave=()=>{tip.hidden=true;};
   btn.onfocus=()=>{if(!mobile.matches)describe(c,btn);};btn.onblur=()=>{tip.hidden=true;};
  }
  ring.onclick=e=>{if(e.target!==ring||locked||modal||ctx.paused?.())return;const r=ring.getBoundingClientRect(),x=(e.clientX-r.x)/r.width-.5,y=(e.clientY-r.y)/r.height-.5;
   if(Math.hypot(x,y)<.18)return;const c=choices[(Math.round((Math.atan2(y,x)+Math.PI/2)*choices.length/(Math.PI*2))+choices.length)%choices.length];if(!c.disabled)c.fn();};
  view.append(ring);alignRing();
 }
 function alignRing(){if(!ring)return;const dest=mode==='face'&&b.pendingMove?b.pendingMove.path.at(-1):null;const [x,y]=dest?field.screen(...dest):field.screen(u().x,u().y-.25);
  const diameter=mode==='face'&&!mobile.matches?Math.max(82,Math.min(115,view.clientWidth*.08)):mobile.matches?Math.max(150,Math.min(274,view.clientHeight*.51,view.clientWidth*.51)):Math.max(139,Math.min(220,view.clientHeight*.245));ring.style.setProperty('--ring-diameter',diameter+'px');ring.style.left=x+'px';ring.style.top=y+'px';}
 const c=(label,icon,fn,disabled=false,cost='',detail='',preview='')=>({label,icon,fn,disabled,cost,detail,preview});
 function planField(a){
  vis.moves=paths(b,a);approaches=new Map();if(a.attacked||a.tp<40){vis.targets=[];return;}
  for(const t of b.units.filter(v=>v.hp>0&&v.enemy!==a.enemy)){
   if(canHit(b,a,t)){approaches.set(t,[]);continue;}
   for(const path of vis.moves.values()){const [x,y]=path.at(-1);if(a.tp>=40+path.length*10&&canHit(b,a,t,null,{x,y})){approaches.set(t,path);break;}}
  }vis.targets=Array.from(approaches.keys());
 }
 const visibleTech=a=>techniques({...a,skills:skillCatalog.filter(s=>s.job===a.job||(s.job==='Strategist'&&a.partyRecord)).map(s=>s.id)});
 const afterDirection=()=>open(mobile.matches?'main':'field');

 function open(target='main',page=0){
  if(!active()||locked||b.result||modal)return;mode=target;choicePage=page;clearRing();chosenCell=null;
  vis.moves=new Map();vis.targets=[];vis.targetCell=null;vis.path=null;skill=null;
  const a=u();field.size();if(target!=='browse'&&!(target==='face'&&b.pendingMove))center(true);if(['main','skills','magic','school','other'].includes(target))planField(a);
  if(target==='main'){
   if(a.attacked)return open('other');planField(a);
   notify('명령을 고르세요. 전장을 끌면 둘러볼 수 있습니다.');
   const all=techniques(a),martial=all.filter(s=>s.job!=='Strategist'),spells=all.filter(s=>s.job==='Strategist'),counter=all.find(s=>s.id==='Counter');
   const controls=[c('무예',0,()=>open('skills'),!martial.length,'검술 · 궁술 · 초필살기','한자 아이콘을 골라 기술을 사용합니다.'),
    c('자동',1,()=>auto.click(),false,'자동 전투','현재 전투의 이동과 공격을 맡깁니다. 위쪽 중단 버튼으로 돌아옵니다.'),
    c('상태',2,()=>unitCard(a),false,(a.moved?'이동 완료':'이동 전')+' · 행동 선택','장수의 능력치와 사기를 확인합니다.'),
    c('집중',3,()=>end('focus'),a.moved||a.attacked,'영력 +'+Math.min(200-a.qi,Math.round(a.tp*.8))+' · 차례 종료','아직 행동하지 않았다면 남은 행동 TP를 영력으로 바꿉니다.'),
    c('휴식',4,()=>end('rest'),false,'체력 +'+restHP(a)+' · 차례 종료','남은 행동 TP에 비례해 체력을 회복합니다.')];
   const counterEntry=counter||visibleTech(a).find(s=>s.id==='Counter');if(counterEntry)controls.push(c('반격',5,()=>aim(counterEntry),!counter||!affordable(a,counterEntry),costLine(counterEntry),counter?counterEntry.desc:'무예 수련으로 반격을 습득할 수 있습니다.',counter?previewCost(a,counterEntry):''));
   controls.push(c('방어',6,()=>end('guard'),a.tp<35,'행동 TP 35 · 차례 종료','다음 차례까지 받는 피해를 줄입니다.'),
    a.moved?c('방향','↔',()=>open('face'),false,'TP 소모 없음','이 자리에서 바라볼 방향을 고르세요.'):c('특기',7,()=>open('special'),a.rooted||a.hp<=10,'이동 전 전용','질주 등 이동 명령을 사용합니다.'),
    c('술법',14,()=>open('magic'),!spells.length,'화공 · 풍공 · 지공 · 뇌공 · 회복','계열을 고른 뒤 사용할 술법을 선택합니다.'));
   if(mobile.matches){const ix=controls.findIndex(v=>v.label==='방향');if(ix>=0)controls[ix]=c('공격','擊',()=>aim(null),a.tp<40,'행동 TP 40','공격할 적을 고르세요.');}
   drawRing(controls);
  }else if(target==='field'){planField(a);notify('푸른 칸은 이동 · 붉은 칸은 공격 · 장수를 누르면 명령을 엽니다.');
  }else if(target==='other'){
   notify(a.attacked?'공격을 마쳤습니다. 남은 행동을 고르세요.':'차례를 마칠 때의 행동을 고르세요.');
   drawRing([c('휴식 +'+restHP(a),4,()=>end('rest')),c('집중',3,()=>end('focus'),a.attacked||a.moved),c('방어',6,()=>end('guard'),a.tp<35),c('대기','待',()=>end('wait')),c('이동',7,()=>open('move'),a.moved||!paths(b,a).size),c('뒤로','返',()=>a.attacked?open('browse'):open())]);
  }else if(target==='special'){
   drawRing([c('질주',7,()=>open('sprint'),a.moved||a.attacked||a.rooted||a.hp<=10,'HP 10 · 칸당 행동 TP 10','직선으로 두 칸 더 이동합니다. 도착할 방향을 고르면 이동합니다.'),c('돌아가기','返',()=>open())]);notify('이동 전에 사용할 특기를 고르세요.');
  }else if(target==='sprint'){vis.moves=sprintPaths(a);notify('질주 · 직선으로 이동할 칸을 누르세요. HP 10 · 한 칸당 TP 10');}
  else if(target==='magic'){
   const all=techniques(a).filter(s=>s.job==='Strategist');drawRing([0,1,4,2,3].map(ix=>c(schoolNames[ix],9+ix,()=>open('school',ix),!all.some(s=>skillSchool[s.id]===ix),'현재 마력 '+a.mp+' / '+(a.maxMP??a.mp),schoolNames[ix]+' 계열의 술법을 펼칩니다.')).concat(c('돌아가기','返',()=>open())));
  }else if(target==='skills'||target==='school'){
   const learned=techniques(a),list=(target==='school'?learned:visibleTech(a)).filter(s=>target==='school'?s.job==='Strategist'&&skillSchool[s.id]===page:s.job!=='Strategist'),per=8,n=target==='school'?1:Math.ceil(list.length/per),group=target==='school'?list:list.slice(page*per,(page+1)*per);
   const choices=group.map(s=>c(s.name.split(' · ').at(-1),s.job==='Strategist'?9+skillSchool[s.id]:s.job==='Bow'&&s.id==='Skill'?'貫':skillGlyph[s.id]||'術',()=>aim(s),!learned.some(l=>l.id===s.id)||!affordable(a,s),costLine(s),learned.some(l=>l.id===s.id)?s.desc:'무예 수련으로 이 기술을 습득할 수 있습니다.',previewCost(a,s)));
   if(n>1)choices.push(c('다음','次',()=>open('skills',(page+1)%n)));choices.push(c('돌아가기','返',()=>open(target==='school'?'magic':'main')));drawRing(choices);notify('기술을 고른 뒤 전장에서 대상을 눌러 주세요.');
  }else if(target==='move'){vis.moves=paths(b,a);notify('푸른 칸을 누르면 그곳으로 이동합니다. 한 칸당 TP 10을 씁니다.');}
  else if(target==='face'){const pending=b.pendingMove;
   if(pending){const [x,y]=pending.path.at(-1),q=field.screen(x,y),pad=mobile.matches?116:84;
    if(q[0]<pad||q[0]>view.clientWidth-pad||q[1]<pad||q[1]>view.clientHeight-pad)field.center({x,y,face:a.face},true);
    vis.path=pending.path;vis.targetCell={x,y};}
   drawRing(['북','동','남','서'].map((n,i)=>c(n+'쪽',['↑','→','↓','←'][i],()=>commitFacing(i))));ring.classList.add('bt-facing');notify((pending?'도착할 방향을 누르세요.　TP '+(pending.path.length*10)+(pending.sprint?' · HP 10':''):'바라볼 방향을 누르세요.'));}
  else if(target==='browse')notify('싸울 장수를 누르면 명령이 열립니다.');
  status();
 }
 function aim(s){const a=u();if(s&&!affordable(a,s)||!s&&(a.attacked||a.tp<40))return;
  skill=s;mode=s?'skillTarget':'attack';clearRing();vis.moves=new Map();vis.targetCell=null;
  if(s?.shape==='Self'||s?.shape==='Allies'){perform(a,s);return;}
  vis.targets=b.units.filter(v=>canHit(b,a,v,s));
  notify((s?s.name+' · TP '+s.tp+(s.hp?' · HP '+s.hp:'')+(s.mp?' · MP '+s.mp:''):'일반 공격 · TP 40')+'  |  '+(vis.targets.length?(s?.power<0?'회복할 아군을 누르세요.':'공격할 적을 누르세요.'):'사거리 안에 대상이 없습니다. 취소해 이동하세요.'));status();
 }
 function back(){if(locked||modal||b.result)return;if(mode==='face'){const sprint=b.pendingMove?.sprint;b.awaitFace=false;delete b.pendingMove;snap();open(sprint?'sprint':mobile.matches?'move':'field');return;}if(mode==='sprint'){open('special');return;}if(mode==='skillTarget')open(skill?.job==='Strategist'?'magic':'skills');else if(mode==='school')open('magic');else if(['main','other','move','attack','face'].includes(mode))open('field');else open();}
 async function walk(a,path){
  if(!path?.length)return;
  for(const [x,y] of path){if(!active())return;const from={x:a.x,y:a.y};a.face=facing(a,{x,y});a.x=x;a.y=y;
   vis.motion[a.id]={kind:'walk',start:visualTime,duration:a.enemy||a.auto?65:105,...from};
   if(!a.enemy&&!a.auto)sound('TerrainFootsteps/S_Dirt1',.15);
   if(!await wait(a.enemy||a.auto?55:92))return;
  }a.tp=Math.max(0,a.tp-path.length*10);a.moved=true;
 }
 function ripple(v,from,text,crit=false,bow=false){
  const now=visualTime;vis.hits.push({time:now,x:v.x,y:v.y,from:{x:from.x,y:from.y},text,crit,bow});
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
   vis.motion[a.id]={kind:'strike',start:visualTime,duration:230};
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
 function sprintPaths(a){
  if(a.hp<=10||a.attacked||a.moved||a.rooted)return new Map();
  const all=paths(b,a,Math.min(a.steps+2,Math.floor(a.tp/10)));
  for(const [k,path] of all){const [x,y]=path.at(-1);
   if(x!==a.x&&y!==a.y||path.some(([px,py])=>(x===a.x?px!==a.x:py!==a.y)||at(b,px,py)))all.delete(k);}
  return all;
 }
 function relocate(path){
  if(locked||!path?.length)return;b.pendingMove={path,sprint:mode==='sprint'};b.awaitFace=true;snap();open('face');
 }
 async function commitFacing(direction){if(locked)return;const a=u(),pending=b.pendingMove;
  if(pending){const end=pending.path.at(-1),live=(pending.sprint?sprintPaths(a):paths(b,a)).get(key(...end));if(!live){back();return;}
   locked=true;clearRing();vis.moves=new Map();vis.path=null;vis.targetCell=null;await walk(a,live);if(!active())return;
   if(pending.sprint)a.hp-=10;
  }
  a.face=direction;b.awaitFace=false;delete b.pendingMove;snap();if(await conclude())return;locked=false;afterDirection();
 }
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
  function draw(){const [speaker,text]=rows[i];panel.querySelector('.bt-talk-face')?.remove();
   const person=typeof speaker==='number'?b.units[speaker]:b.units.find(v=>v.name===speaker);
   if(person){const art=face(ctx,person,b.type,true);art.classList.add('bt-talk-face');panel.prepend(art);}panel.classList.toggle('with-face',Boolean(person));
   who.textContent=typeof speaker==='number'?b.units[speaker]?.name||'':speaker;line.textContent=text;b.dialog={key,i};snap();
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
  const all=b.units.filter(v=>!v.enemy),enemy=b.units.filter(v=>v.enemy&&!v.structure);
  const initialXP=a=>(b.preReward?.battleGrowth||ctx.state.battleGrowth||{})[a.art]?.xp||0;
  const xp=a=>Math.max(0,a.xp-(a.partyRecord?initialXP(a):0));
  const most=all.reduce((m,v)=>v.kills>m.kills||v.kills===m.kills&&xp(v)>xp(m)?v:m);
  const victoryArt=most.art===0?node('div','bt-result-character'):face(ctx,most,b.type,true);victoryArt.classList.add('bt-result-character');
  if(most.art===0)victoryArt.style.backgroundImage='url("'+ctx.asset(BASE+'ChapterZero/Battle/T_HanVictory')+'")';
  const seal=node('h2','bt-result-seal',win?'대승':'패전');seal.style.setProperty('--stamp','url("'+ctx.asset(BASE+'ChapterZero/UI/BattleResultInk/T_BattleResultInk')+'")');seal.style.setProperty('--row',win?'top':'bottom');
  const record=node('div','bt-record'),heading=node('div','bt-result-heading'),chapter=node('div');
  chapter.append(node('small','','제0장 · 광종'),node('h3','',title));heading.append(seal,chapter);
  const winReasons={flag:'큰 깃발 확보 · 적 전멸',enc:b.events.captain?'추격대장 격파 · 서쪽 퇴로 확보':'적 전멸 · 포위망 돌파',escort:b.units[3].x<=9?'수레 서쪽 출구 도착 · 호위 성공':'추격병 전멸 · 호위 성공',flank:'정악 격파 · 신호 북 정지',siege:'장량 격파 · 광종성 함락'};
  const lines={flag:'북 진지를 지키고 큰 깃발을 손에 넣었다.',enc:'유비 의용군의 지원으로 포위망을 돌파했다.',escort:'한진우와 동료들이 수레 행렬을 지켜냈다.',flank:'측면 진지를 제압했다. 본대가 진격할 길이 열렸다.',siege:'의용군과 관군이 광종성을 차지했다. 황천뢰도 멈췄다.'};
  const totals=node('div','bt-result-totals');for(const [label,value] of [['격파',String(all.reduce((n,t)=>n+t.kills,0)).padStart(2,'0')+' / '+String(enemy.length).padStart(2,'0')],['아군 생존',all.filter(v=>v.hp>0).length+' / '+all.length],['획득 EXP','+'+all.reduce((n,v)=>n+xp(v),0)]]){const col=node('div');col.append(node('small','',label),node('b','',value));totals.append(col);}
  const list=node('div','bt-result-roster');for(const a of roster){const row=node('div');row.append(node('b','',a.name),node('span','','격파 '+a.kills+'　 EXP +'+xp(a)+'　 Lv.'+String(win?gainLevel(a).level:a.level).padStart(2,'0')));list.append(row);}
  const mvp=node('div','bt-mvp');mvp.append(node('small','',win?'최고 전공':'이번 전투의 분전'),node('b','',most.name),node('small','','격파 수 우선 · 동률 시 획득 경험치'));
  const reason=win?winReasons[b.type]:b.units[0].hp<=0?'한진우 전투 불능':b.type==='escort'&&b.units[3].hp<=0?'수레 행렬 궤멸':b.type==='siege'&&b.units[4].hp<=0?'유비 전투 불능':'전투 중단';
  record.append(heading,node('h4','',win?'전공 기록':'전투 기록　/　재정비'),node('h3','',reason),node('p','',win?lines[b.type]:'전열을 정비하고 다시 도전하자.'),totals,list,mvp);panel.append(victoryArt,record);
  const restart=()=>{ctx.save({...b.preReward,battleSnapshot:null});ctx.go(scene);};
  group.append(button('이번 전투 다시 하기',restart));
  if(win){if(!b.events.rewarded){
   b.preReward=structuredClone({battleGrowth:ctx.state.battleGrowth??{},partyCareers:ctx.state.partyCareers??{},equipped:ctx.state.equipped,supplyItems:ctx.state.supplyItems});
   const growth={...ctx.state.battleGrowth};for(const a of roster)growth[a.art]=gainLevel(a);b.events.rewarded=true;
   ctx.save({battleGrowth:growth,...partyRewardPatch(b,ctx.state),battleSnapshot:structuredClone(b)});
  }
  group.append(button('장수 정보',()=>openPartyMenu(ctx,{members:roster,editable:true,canPromote:true})),button((b.type==='siege'?'월드맵으로':b.type==='flank'?'본군에 합류':'이야기 계속')+'　→',()=>{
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
   const a=u();status();if(!a.enemy&&!a.auto&&!manualAuto){locked=false;open(b.awaitFace?'face':a.attacked?'other':mobile.matches?'main':'field');snap();return;}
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
  if(b.type==='flag'&&!b.events.tutorial){await new Promise(resolve=>popup('첫 전투','푸른 칸을 누르면 이동합니다. 붉은 칸의 적을 누르면 다가가 공격합니다. 장수를 누르면 무예와 휴식 등 명령이 열립니다. 전장은 끌어서 둘러볼 수 있습니다.',[['전투 시작',resolve]]));if(!active())return;b.events.tutorial=true;snap();}
  runPump();
 }
 function touch(x,y){if(locked||modal||ctx.paused?.()||b.result)return;const p=field.cell(x,y),actor=at(b,p.x,p.y)||at(b,p.x,p.y+1);
  if(!footer.hidden){closeUtility();return;}
  if(mode==='field'||mode==='main'){
   const victim=at(b,p.x,p.y),path=vis.moves.get(key(p.x,p.y));if(approaches.has(victim)){const route=approaches.get(victim);if(!route.length){perform(victim,null);return;}
    (async()=>{locked=true;clearRing();vis.moves=new Map();vis.targets=[];await walk(u(),route);if(!active())return;locked=false;perform(victim,null);})();return;}
   if(path){relocate(path);return;}
  }
  if(mode==='move'||mode==='sprint'){const steps=vis.moves.get(key(p.x,p.y));if(steps){relocate(steps);return;}notify('파랗게 표시된 빈 칸을 눌러 주세요.');return;}
  if(mode==='attack'||mode==='skillTarget'){
   const target=vis.targets.find(v=>v===at(b,p.x,p.y))||vis.targets.find(v=>v===at(b,p.x,p.y+1));
   if(target){perform(target,skill);return;}notify('표시된 대상 위를 눌러 주세요.');return;
  }
  if(actor===u()){open();return;}
  if(actor&&mode==='field'){unitCard(actor);return;}
  if(actor){notify(actor.name+'　체력 '+actor.hp+' / '+actor.maxHP+' · 사거리 '+actor.range);clearRing();mode='browse';return;}open('browse');
 }
 const fingers=new Map();let drag=false,lastSpan=0,edgeX=0,edgeY=0;
 const span=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
 board.onpointerdown=e=>{if(e.button!==0||modal||ctx.paused?.())return;board.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY});if(fingers.size===1)drag=false;else if(fingers.size===2){drag=true;lastSpan=span();}};
 board.onpointermove=e=>{const p=fingers.get(e.pointerId);
  edgeX=edgeY=0;
  if(!p&&e.pointerType==='mouse'&&ctx.settings?.edgeScroll&&e.buttons===0){
    const r=board.getBoundingClientRect(),threshold=Math.min(24,r.height*.035);
    edgeX=e.clientX-r.left<threshold?1:r.right-e.clientX<threshold?-1:0;
    edgeY=e.clientY-r.top<threshold?1:r.bottom-e.clientY<threshold?-1:0;
  }
  if(!p){if(!locked&&!modal&&!ctx.paused?.()&&['field','move','sprint'].includes(mode)&&e.pointerType==='mouse'){
    const r=board.getBoundingClientRect(),cell=field.cell(e.clientX-r.left,e.clientY-r.top),path=vis.moves.get(key(cell.x,cell.y));
    vis.targetCell=path?cell:null;vis.path=path||null;board.style.cursor=path||at(b,cell.x,cell.y)?'pointer':'grab';
   }return;}const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(fingers.size===2){const s=span();if(lastSpan>10)field.setZoom(field.zoom*s/lastSpan);lastSpan=s;return;}
  if(Math.hypot(p.x-p.x0,p.y-p.y0)>6)drag=true;if(drag){if(ring){clearRing();mode='browse';notify('장수를 눌러 명령을 여세요.');}field.pan(dx,dy);}};
 board.onpointerup=e=>{if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);if(drag)return;
  field.size();const rect=board.getBoundingClientRect();touch(e.clientX-rect.left,e.clientY-rect.top);};
 board.onpointerleave=()=>{vis.targetCell=null;vis.path=null;edgeX=edgeY=0;};
 board.onpointercancel=e=>fingers.delete(e.pointerId);board.oncontextmenu=e=>{e.preventDefault();if(ctx.paused?.()||b.result)return;if(modal){if(modal.classList.contains('bt-dossier'))modalKey?.();return;}if(!footer.hidden){closeUtility();return;}const r=board.getBoundingClientRect(),p=field.cell(e.clientX-r.left,e.clientY-r.top),v=at(b,p.x,p.y)||at(b,p.x,p.y+1);if(v&&['field','browse'].includes(mode))unitCard(v);else back();};
 board.onwheel=e=>{if(modal||ctx.paused?.())return;e.preventDefault();field.setZoom(field.zoom*(e.deltaY<0?1.1:1/1.1));};
 function keys(e){if(ctx.paused?.()||!active())return;if(dialogNext&&[' ','Enter'].includes(e.key)&&e.target.tagName!=='BUTTON'){e.preventDefault();dialogNext();return;}
  if(e.key==='Escape'&&modal?.classList.contains('bt-dossier')){e.preventDefault();modalKey?.();return;}
  if(e.key==='Escape'&&!footer.hidden){e.preventDefault();closeUtility();return;}
  if(modal||e.defaultPrevented)return;if(e.key==='Escape'){e.preventDefault();back();}else if(e.key==='Home'){center(true);if(!locked)open();}}
 window.addEventListener('keydown',keys);
 function frame(t){if(!active())return;raf=requestAnimationFrame(frame);const dt=Math.min(80,Math.max(0,t-lastClock));lastClock=t;
  if(!paused()){
    visualTime+=dt*playSpeed();
    if(ctx.settings?.edgeScroll&&!locked&&!modal&&!ring&&footer.hidden&&!fingers.size&&(edgeX||edgeY))field.pan(edgeX*dt*.48,edgeY*dt*.48);
  }
  if(document.hidden||t-prevFrame<30)return;prevFrame=t;vis.hits=vis.hits.filter(h=>visualTime-h.time<900);field.draw(visualTime,vis);alignRing();}
 raf=requestAnimationFrame(frame);start();
}
