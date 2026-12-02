import {art, originalSizes, sounds, storyRows, flagPrelude} from "./story-data.js?v=89902f8008e94c";

const opening = "Chapter00_IllustratedOpening";
const afterVictory = "Chapter00_AfterVictory";
const meeting = "Chapter00_2_FirstMeeting";
const night = "Chapter00_VolunteerNight";
const escort = "Chapter00_3_AfterEscort";
const commission = "Chapter00_4_EntrustedBanner";
const teahouse = "Chapter00_5_Teahouse";
const orders = "Chapter00_6_GuangzongOrders";
const mainArmy = "Chapter00_8_MainArmy";
const onward = {
  [opening]: "Chapter00_FlagBattle", [afterVictory]: "Chapter00_2_Encirclement",
  [meeting]: night, [night]: "Chapter00_3_Escort", [escort]: commission,
  [commission]: "Chapter00_Worldmap", [teahouse]: "Chapter00_ShiqiaoVillage",
  [orders]: "Chapter00_Worldmap", [mainArmy]: "Chapter00_Worldmap",
};
const speakers = ["한진우","황건군 장수","황건군 병사","노병","한진우","","유비","관우","장비","추격대장","???","장령","유복","의원","병사","정찰병","아이","???","설아","상인","호위","기루 주인"];
const expressions = ["Han_Neutral","Han_Wary","Han_Anger","Han_Resolve","Han_Confused","Han_Shock"];
const events = ["","Threat","Signal","Counter","Handover","FlagWest","DrumThird","WestwardMap","PursuitRing","BattleScars","Departure","Practice","PassCart","Homeward","CampReturn","MorningDeparture","EncounterCleanV2","DistractionCleanV2","Lock","Evidence","RescueCleanV2","HomewardCleanV2","OrdersTable","Reunion","HandoverRelease"];
const effects = ["Cloth","Sword","Catch","Hooves","WarDrum"];
const full = [0,0,1,1];
const ink = new Set([opening,afterVictory,meeting]);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(label, callback) {
  const b = element("button","",label);
  b.type = "button";
  b.addEventListener("click", ev => { ev.stopPropagation(); callback(); });
  return b;
}
function storyCSS() {
  if (!document.querySelector("link[data-story-ui]")) {
    const sheet = element("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("./story.css?v=89902f8008e94c",import.meta.url).href;
    sheet.dataset.storyUi = "";
    document.head.append(sheet);
  }
}
function painting(ctx, name, cls) {
  const img = element("img",cls);
  img.alt = "";
  img.draggable = false;
  img.src = ctx.asset(art[name]);
  return img;
}
function urlStyle(url) {
  return "url(" + JSON.stringify(url) + ")";
}
const plaqueAtlas="/Game/ThreeKingdoms/ChapterZero/UI/BattleFieldStandard/T_FieldStandard";
const flagLettering="/Game/ThreeKingdoms/ChapterZero/UI/FlagLettering/T_FlagLettering";
function slice(node,url,x,y,w,h,atlasW,atlasH) {
  Object.assign(node.style,{backgroundImage:urlStyle(url),backgroundSize:100*atlasW/w+"% "+100*atlasH/h+"%",
    backgroundPosition:100*x/(atlasW-w)+"% "+100*y/(atlasH-h)+"%"});
}
function paperFrame(ctx,host,woven=false) {
  const frame=element("span","story-paper");frame.setAttribute("aria-hidden","true");
  const xs=[54,264,1911,2121],ys=[125,157,569,601],url=ctx.asset(art.ManuscriptPanel);
  for(let y=0;y<3;y++)for(let x=0;x<3;x++){
    const cell=element("i");
    slice(cell,url,xs[x],ys[y],xs[x+1]-xs[x],ys[y+1]-ys[y],2173,724);frame.append(cell);
  }
  if(woven)frame.append(element("i","story-band top"),element("i","story-band bottom"));
  host.prepend(frame);
}
function saveLauncher(ctx,beforeOpen){
  const b=button("저장 · 불러오기",()=>{beforeOpen?.();if(ctx.saveMenu)ctx.saveMenu();else ctx.pauseMenu()});
  b.className="story-save";slice(b,ctx.asset(plaqueAtlas),16,690,709,168,1024,1024);return b;
}
function actionKey(label,key,onClick){
  const b=button(label,onClick);b.setAttribute("aria-label",label);
  if(key)b.append(element("kbd","",key));return b;
}
const touchStory=()=>matchMedia("(pointer:coarse)").matches;
function loc(id, scene) {
  if (id === mainArmy) return "廣宗  /  의용군 본군 · 총공격 준비";
  if (id === orders) return "廣宗  /  " + ["작전 천막","별동대의 임무","새벽 · 서쪽 보급로"][scene];
  if (id === teahouse) return "石橋村  /  " + (scene===6 ? "기루 앞 · 새 동료" : [3,4].includes(scene) ? "잠긴 장부 · 보관함" : scene===5 ? "복도" : "잠긴 장부");
  if (id === commission) return "廣宗  /  " + ["맡겨진 깃발 · 진지 귀환","저녁 · 임무 보고","의용군 별동대","첫 임무","다음 날 아침 · 출발"][scene];
  if (id === escort) return "廣宗  /  고갯길 밖 · 귀환로";
  if (id === night) return "廣宗  /  " + ["의용군의 밤 · 치료 천막","의용군의 밤 · 남매","모닥불 곁","달빛 아래 빈터","다음 날 아침","사흘 뒤 · 첫 임무","고갯길의 호위"][scene];
  if (id === meeting) return "廣宗  /  포위망 밖 산길";
  if (id === afterVictory && scene===1) return "廣宗  /  서쪽 전황";
  if (id === afterVictory && scene===2) return "廣宗  /  의용군 진지";
  if (id === afterVictory && scene===4) return "廣宗  /  서쪽 산길";
  return "廣宗  /  북 진지";
}
function caption(id, row) {
  const [speaker,,,words] = row;
  if (speaker===4) return ["한진우" + ([afterVictory,meeting].includes(id)?" · 속마음":""), "( "+words.trim().replace(/^\((.*)\)$/s,"$1").trim()+" )"];
  return [speakers[speaker] || "",words];
}

function portrait(name, sx, sy, scale, x, y=135, flip=false, uv=full) {
  return {name,sx,sy,scale,x,y,flip,uv};
}
function teaPortrait(who, right, face) {
  const x = right ? 1410 : 530;
  if (who===0) return portrait("HanTownClean",555,18,.70,x);
  if (who===11) return portrait(face ? "LingFocused" : "LingWarm",505,8,.90,x,135,right);
  if (who===12) return portrait("YubokWarm",480,27,.78,x,135,!right);
  const data = who===17||who===18 ? [face?"SeolaSerious":"SeolaWarm",face?520:535,0] :
    who===19 ? ["Merchant",600,18] : who===20 ? ["Bodyguard",515,10] : ["Proprietor",570,5];
  return portrait(...data,.78,x,135,((who===17||who===18)===right));
}
function scenePainting(id, line, index) {
  const [speaker,partner,han,, ,event,scene,face] = line;
  if (event) return {background:events[event],portraits:[]};
  let background = "DrumHill";
  if (id===teahouse) {
    const left = han>=100 ? han-100 : 0;
    return {background:scene===6 ? "Street" : [3,4].includes(scene) ? "Room" : "Hall",
      portraits:[[teaPortrait(left,false,face),speaker===left||(left===0&&speaker===4)],
        [teaPortrait(partner,true,face),speaker===partner||(partner===17&&speaker===18)]]};
  }
  if ([escort,meeting].includes(id)||(id===afterVictory&&scene===4)) background="ForestRoad";
  if (id===night) background=scene<=1?"TentNight":scene<=3?"CampNight":scene<=5?"VolunteerCamp":"ForestRoad";
  if (id===commission) background=scene===0?"VolunteerCamp":scene===4?"ForestRoad":"CommandTent";
  if (id===orders) background="OrdersTable";
  if (id===mainArmy) background="Reunion";
  const brothers = id===afterVictory&&scene===2;
  const hurtHan = (id===afterVictory&&scene===0&&index<=4)||(id===meeting&&index<=5);
  const hurtVet = (id===afterVictory&&scene===4&&index>=31&&index<=34)||(id===meeting&&index<=5);
  const hanImage = hurtHan?"HanAfterBattle":!han&&[teahouse,orders,mainArmy].includes(id)?"HanTownClean":expressions[Math.min(5,Math.max(0,han))];
  const left = brothers?portrait("LiuBust_ColorV2",800,50,.82,550,136):portrait(hanImage,555,18,.70,530);
  const right = {
    1:portrait("Officer",390,20,.91,1430,135,false,[.5,0,.5,1]),
    2:portrait("Guard",440,205,.70,1410),
    3:portrait(hurtVet?"VeteranInjured":"Veteran",470,77,.70,1410),
    6:portrait("LiuBust_ColorV2",800,50,.82,1430,135,true),
    7:portrait("GuanBust_DialogueV3",925,75,.82,1510),
    8:portrait("ZhangBust_DialogueV3",900,70,.82,1510),
    9:portrait("PursuitCaptain",245,45,1.10,1420,135,false,[0,0,.5,.5]),
    11:portrait(face===1?"LingFocused":"LingWarm",505,8,.90,1410),
    12:portrait("YubokWarm",480,27,.78,1410),
    18:portrait("SeolaWarm",500,20,.84,1410),
  }[partner];
  const portraits = [[left,speaker===0||speaker===4||(brothers&&speaker===6)]];
  if (right) portraits.push([right,speaker===partner||(speaker===10&&partner===11)||(speaker===3&&partner===12)]);
  return {background,portraits};
}
function drawPortrait(ctx, p, active) {
  const [width,height] = originalSizes[p.name];
  const [u,v,uw,vh] = p.uv;
  const w = width*uw*p.scale, h=height*vh*p.scale;
  const sx = p.flip ? width*uw-p.sx : p.sx;
  const box=element("div","story-portrait");
  Object.assign(box.style,{
    left:(p.x-sx*p.scale)/19.2+"%",top:(p.y-p.sy*p.scale)/10.8+"%",
    width:w/19.2+"%",height:h/10.8+"%",filter:active?"none":"brightness(.79)",
    transform:p.flip?"scaleX(-1)":"none",
  });
  const img=painting(ctx,p.name);
  Object.assign(img.style,{width:100/uw+"%",height:100/vh+"%",left:-100*u/uw+"%",top:-100*v/vh+"%"});
  box.append(img);
  return box;
}
function compose(ctx, stage, scene) {
  if (stage.dataset.background!==scene.background) {
    const bg=painting(ctx,scene.background,"story-background");
    stage.replaceChildren(bg);
    stage.dataset.background=scene.background;
  }
  const portraits=scene.portraits;
  const previous=[...stage.querySelectorAll(".story-portrait")];
  portraits.forEach(([portrait,active],index)=>{
    const signature=JSON.stringify(portrait);
    if (previous[index]?.dataset.portrait===signature) {
      previous[index].style.filter=active?"none":"brightness(.79)";
    } else {
      const box=drawPortrait(ctx,portrait,active);
      box.dataset.portrait=signature;
      if(previous[index]) previous[index].replaceWith(box); else stage.append(box);
    }
  });
  previous.slice(portraits.length).forEach(n=>n.remove());
}
function createStage(ctx) {
  const view=element("section","story-view");
  const stage=element("div","story-stage");
  view.append(stage);
  ctx.root.replaceChildren(view);
  return {view,stage};
}
function theme(ctx, id) {
  const key=[orders,mainArmy].includes(id)?"GuangzongCampaign":
    id===commission?"AssignedBanner":[meeting,night,escort,teahouse].includes(id)?"NarrativeStory":"SiegeTension";
  ctx.music?.(sounds[key],.52);
}
function showChronicle(ctx) {
  const {view,stage}=createStage(ctx);
  const map=painting(ctx,"LateHanMap","story-background chronicle-map");
  const city=painting(ctx,"GuangzongArrival","story-background chronicle-city");
  const seal=element("span","chronicle-seal","廣");
  const heading=element("div","chronicle-title");
  heading.append(element("small","","C H A P T E R   0"),element("strong","","세 번째 북소리"));
  const note=element("div","chronicle-note");
  const year=element("div","chronicle-year");
  year.append(element("small","","서기"),element("strong","","184년"));
  const desc=element("div","chronicle-copy");
  desc.append(element("p","","황건군이 반란을 일으켰지만, 관군이 반격에 나서면서 싸움의 흐름이 바뀌었다."),element("p","","대장 장각은 죽고 광종성은 포위됐다. 남은 황건군은 성을 빠져나갈 길을 찾고 있었다."));
  note.append(year,desc,element("small","chronicle-advance",touchStory()?"화면을 눌러 계속":"왼쪽 클릭으로 계속"));
  const label=element("div","chronicle-place");
  label.append(element("strong","","광종"),element("small","","廣宗"));
  const atlas=element("div","chronicle-atlas");
  const labels=element("div","chronicle-labels");
  for(const [name,x,y] of [["광종",65,34],["낙양",51,46],["장안",40,47]]){
    const place=element("span","",name);place.style.left=x+"%";place.style.top=y+"%";labels.append(place);
  }
  const trails=document.createElementNS("http://www.w3.org/2000/svg","svg");
  trails.setAttribute("viewBox","0 0 1920 1080");trails.setAttribute("preserveAspectRatio","none");trails.classList.add("chronicle-trails");
  for(const d of ["M1162 162C1235 129 1311 198 1315 275","M1498 253C1425 242 1442 322 1325 335","M1436 504C1444 463 1338 464 1306 394"]){
    const path=document.createElementNS(trails.namespaceURI,"path");path.setAttribute("d",d);path.setAttribute("pathLength","1");trails.append(path);
  }
  atlas.append(map,trails,seal,labels);stage.append(atlas,city);
  view.append(heading,note,label);
  view.append(saveLauncher(ctx,()=>persist()));
  let travel=-1, frame=0, finished=false, beat=0, last=performance.now(), elapsed=0;
  const saved=ctx.state.storyBookmark;
  if (saved?.scene==="Chapter00_ThirdDrum") {
    elapsed=Number(saved.elapsed)||0;
    travel=Number.isFinite(saved.travel)?saved.travel:-1;
    beat=elapsed>=5.2?2:elapsed>=3?1:0;
  }
  const persist=()=>ctx.save({storyBookmark:{scene:"Chapter00_ThirdDrum",elapsed,travel}});
  const advance=()=>{
    if (finished||!view.isConnected||paused(ctx))return;
    if (travel>=2.8) {finish();return;}
    if (travel<0 && elapsed>=7.4) {travel=0;ctx.sound(sounds.MapRush,.48);persist();}
  };
  function finish(){
    if(finished)return;
    finished=true;ctx.save({storyBookmark:null});ctx.go(opening);
  }
  const key=e=>{
    if(e.repeat||e.defaultPrevented||paused(ctx))return;
    if(e.key==="Escape"){e.preventDefault();persist();ctx.pauseMenu();return}
    if(["Enter"," "].includes(e.key)&&document.activeElement?.tagName!=="BUTTON"){e.preventDefault();advance();}
  };
  const tap=e=>{if(!e.target.closest("button"))advance();};
  document.addEventListener("keydown",key);view.addEventListener("click",tap);
  let arrival=false, cloth=false, steps=false;
  const tick=now=>{
    if(!view.isConnected||finished)return;
    const dt=Math.min((now-last)/1000,.2);last=now;
    if (!document.hidden && !paused(ctx)){
      elapsed+=dt;
      if(beat===0&&elapsed>=3){ctx.sound(sounds.WarDrum,.85);beat++;}
      if(beat===1&&elapsed>=5.2){ctx.sound(sounds.WarDrum,1);beat++;}
      heading.hidden=elapsed<2||elapsed>=6.8;seal.hidden=elapsed<3||travel>1.6;
      labels.hidden=elapsed<6.8||travel>=0;
      [...trails.children].forEach((path,i)=>path.style.strokeDashoffset=String(1-Math.max(0,Math.min(1,(elapsed-5.2)/1.35*3-i))));
      note.hidden=elapsed<7.4||travel>=0;label.hidden=travel<2.8;
      if(elapsed>=24.4&&travel<0)advance();
      if(travel>=0){
        travel+=dt;
        const k=Math.min(1,Math.max(0,(travel-.45)/2.65));const pan=Math.min(1,travel/1.1);
        atlas.style.transform="translate("+(-15*pan)+"%,"+(19*pan)+"%) scale("+Math.exp(Math.log(15)*k*k*(3-2*k))+")";
        city.style.opacity=Math.min(1,Math.max(0,(travel-2.15)/1.1));
        if(travel>=2.2&&!arrival){arrival=true;ctx.sound(sounds.GuangzongBattlefield,.72);ctx.music?.(sounds.SiegeTension,.55);}
        if(travel>=3.05&&!cloth){cloth=true;ctx.sound(sounds.Cloth,.21);}
        if(travel>=3.65&&!steps){steps=true;ctx.sound(sounds.Footsteps,.14);}
        if(travel>=12){finish();return;}
      }
    }
    frame=requestAnimationFrame(tick);
  };
  heading.hidden=note.hidden=label.hidden=seal.hidden=labels.hidden=true;
  frame=requestAnimationFrame(tick);
  ctx.setCleanup(()=>{cancelAnimationFrame(frame);document.removeEventListener("keydown",key);view.removeEventListener("click",tap);});
}

export function mountStory(ctx,id) {
  storyCSS();
  if(id==="Chapter00_ThirdDrum")return showChronicle(ctx);
  const rows=storyRows[id];
  if(!rows)throw new Error("알 수 없는 이야기 장면 "+id);
  const {view,stage}=createStage(ctx);
  const header=element("header","story-header");
  const location=element("span","story-location");
  const controls=element("nav","story-tools");
  controls.setAttribute("aria-label","이야기 조작");
  const textBox=element("div","story-caption "+(ink.has(id)?"manuscript":"dark"));
  if(ink.has(id))paperFrame(ctx,textBox,true);
  const name=element("strong","story-speaker");
  const words=element("div","story-words");
  const hint=element("small","story-continue",touchStory()?"눌러서 계속":"클릭 / SPACE");hint.append(element("i","","▼"));
  textBox.append(name,words,hint);
  header.append(location,controls); view.append(header,textBox);
  const bookmark=ctx.state.storyBookmark;
  const stageAtEntry=Number(ctx.state.teahouseStage)||0;
  const replay=id===teahouse&&(bookmark?.scene===id?bookmark.part==="replay":stageAtEntry>=3);
  const part=id!==teahouse?"":replay?"replay":stageAtEntry>=1?"investigation":"visit";
  const begin=part==="investigation"?50:0, end=part==="visit"?50:rows.length;
  let index=bookmark?.scene===id&&bookmark.part===part?Math.min(end-1,Math.max(begin,Number(bookmark.index)||0)):begin;
  let frame=0,last=performance.now(),elapsed=0,previousArt="",artElapsed=1,
    shown=0,message="",auto=false,hidden=false,dialog=null, finished=false,dirty=true,soundPlayed=false;
  let stageInfo,locationName;
  const autoButton=actionKey("자동","A",()=>{auto=!auto;autoButton.firstChild.nodeValue=auto&&touchStory()?"자동 켜짐":"자동";autoButton.lastChild.textContent=auto?"ON":"A";autoButton.setAttribute("aria-pressed",String(auto));});
  autoButton.setAttribute("aria-pressed","false");
  const exit=actionKey("나가기","",()=>ctx.pauseMenu());exit.className="story-touch-exit";
  const skipText={
    [mainArmy]:["본군 합류를 마치고 월드맵으로 갈까요?","본군 합류가 기록됩니다. 장비를 정비할 수 있습니다."],
    [orders]:["출전 지시를 마치고 월드맵으로 갈까요?","별동대의 임무가 기록됩니다."],
    [teahouse]:["이 구간을 마치고 마을로 돌아갈까요?","완료한 구간까지 진행이 저장됩니다."],
    [commission]:["대화를 마치고 월드맵으로 이동할까요?","세 사람과 수레 행렬은 석교촌으로 출발합니다."],
    [escort]:["다음 이야기로 이동할까요?","다음 이야기: 맡겨진 깃발"],
    [meeting]:["다음 이야기로 이동할까요?","다음 이야기: 의용군의 밤"],
    [night]:["이야기를 건너뛰고 호위 전투로 이동할까요?","다음 전투: 고갯길의 호위"],
    [afterVictory]:["이야기를 건너뛰고 전투로 이동할까요?","다음 장면: 포위망을 뚫어라!"],
    [opening]:["이야기를 건너뛰고 전투로 이동할까요?","다음 장면: 큰 깃발을 점령하라"]
  }[id];
  controls.append(actionKey("숨김","H",()=>hide(true)),autoButton,actionKey("기록","TAB",openLog),
    actionKey("건너뛰기","",()=>confirmBox(skipText[0],finish,skipText[1])),exit);
  const saveButton=saveLauncher(ctx);view.append(saveButton);
  function hide(value){hidden=value;header.hidden=value;textBox.hidden=value;saveButton.hidden=value;}
  function enter(){
    const row=rows[index];
    stageInfo=scenePainting(id,row,index);
    const transition=row[6]+"/"+row[5];
    if(previousArt!==transition){artElapsed=previousArt?0:1;previousArt=transition;}
    elapsed=0;last=performance.now();shown=0;soundPlayed=false;
    [name.textContent,message]=caption(id,row);
    name.hidden=!name.textContent;
    name.style.setProperty("--speaker-accent",[0,4].includes(row[0])?"#c96557":row[0]===3?"#c4aa6e":row[0]>=6&&row[0]<=8?"#9dc09f":"#b99450");
    words.textContent="";words.setAttribute("aria-label",message);
    locationName=loc(id,row[6]);location.textContent=locationName;
    textBox.classList.toggle("thought",row[0]===4);
    compose(ctx,stage,stageInfo);
    if(artElapsed===0 && typeof stage.animate==="function" && !matchMedia("(prefers-reduced-motion: reduce)").matches)stage.animate([{opacity:.32},{opacity:1}],{duration:280});
    hint.style.visibility="hidden";
    dirty=true;
    ctx.save({storyBookmark:{scene:id,index,part}});
    if(index+1<end){
      const next=scenePainting(id,rows[index+1],index+1);
      if(next.background!==stageInfo.background){ const preload=new Image(); preload.src=ctx.asset(art[next.background]);}
    }
  }
  function finish(){
    if(finished)return;
    const patch={storyBookmark:null};
    if(id===teahouse) {
      if(replay||part==="visit")Object.assign(patch,{villageArea:2,villagePos:[816,632]});
      if(!replay&&part==="visit")patch.teahouseStage=1;
      if(!replay&&part==="investigation")Object.assign(patch,{teahouseStage:3,seolaJoined:true,villageArea:0,villagePos:[1020,-190]});
    }
    if(id===orders)patch.guangzongOrdersSeen=true;
    if(id===mainArmy)Object.assign(patch,{guangzongOrdersSeen:true,mainArmyJoined:true,mapNode:0});
    if(ctx.save(patch)===false)return;
    finished=true;ctx.go(onward[id]);
  }
  function next(){
    if(dialog||finished)return;
    if(hidden){hide(false);return;}
    if(shown<message.length){shown=message.length;words.textContent=message;hint.style.visibility="visible";return;}
    if(rows[index][5]>0&&artElapsed<.6)return;
    if(id===afterVictory&&rows[index][4]===4&&(!soundPlayed||elapsed<1.07))return;
    if(index+1>=end){finish();return;}
    index++;enter();
  }
  function openPanel(label){
    if(dialog)return null;
    dialog=element("section","story-modal");
    dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-label",label);
    const card=element("section","story-card");if(label==="대화 기록")card.classList.add("log");paperFrame(ctx,card);dialog.append(card);view.append(dialog);
    card.append(element("h2","",label));
    return card;
  }
  function closePanel(){
    if(!dialog)return;
    dialog.remove();dialog=null;
    last=performance.now();
  }
  function confirmBox(label,confirmed,detail){
    const card=openPanel(label);
    if(!card)return;
    const actions=element("div","story-dialog-actions");
    card.append(element("p","story-destination",detail));
    const back=button("계속 보기",closePanel);
    actions.append(back,button("이동",()=>{closePanel();confirmed();}));
    card.append(actions);back.focus();
  }
  function openLog(){
    if(dialog){closePanel();return;}
    const card=openPanel("대화 기록");
    const log=element("div","story-log");
    for(let i=begin;i<=index;i++){
      const [who,line]=caption(id,rows[i]);
      const p=element("p");
      if(who)p.append(element("strong","",who));
      p.append(element("span","",line));log.append(p);
    }
    const close=button("닫기",closePanel);
    card.append(log,close);log.scrollTop=log.scrollHeight;close.focus();
  }
  function key(e){
    if(e.repeat||e.defaultPrevented||finished||paused(ctx))return;
    if(dialog){
      if(e.key==="Escape"||e.key==="Tab"&&dialog.getAttribute("aria-label")==="대화 기록"){e.preventDefault();closePanel();}
      return;
    }
    if(e.target?.tagName==="BUTTON"&&(e.key==="Enter"||e.key===" "))return;
    switch(e.key){
      case " ":case "Enter":e.preventDefault();next();break;
      case "h":case "H":e.preventDefault();hide(!hidden);break;
      case "a":case "A":e.preventDefault();autoButton.click();break;
      case "Tab":e.preventDefault();openLog();break;
      case "Escape":e.preventDefault();if(hidden)hide(false);else ctx.pauseMenu();break;
    }
  }
  view.addEventListener("click",e=>{if(!e.target.closest("button,.story-modal")&&!paused(ctx))next();});
  const tick=now=>{
    if(finished||!view.isConnected)return;
    const dt=Math.min(.16,(now-last)/1000);last=now;
    if(!document.hidden&&!hidden&&!dialog&&!paused(ctx)){
      artElapsed+=dt;elapsed+=dt;
      const row=rows[index];
      if(!soundPlayed&&row[4]>=0&&elapsed>=(row[4]===4?.32:.20)){
        soundPlayed=true;ctx.sound(sounds[effects[row[4]]],row[4]===3?.12:.24);
      }
      const count=Math.min(message.length,Math.floor(elapsed*34));
      if(shown<count||dirty){shown=Math.max(count,shown);words.textContent=message.slice(0,shown);dirty=false;}
      if(shown>=message.length)hint.style.visibility="visible";
      if(auto&&elapsed>message.length/34+Math.max(1.8,message.length*.04))next();
    }
    if(!finished)frame=requestAnimationFrame(tick);
  };
  theme(ctx,id);enter();
  frame=requestAnimationFrame(tick);document.addEventListener("keydown",key);
  ctx.setCleanup(()=>{finished=true;cancelAnimationFrame(frame);document.removeEventListener("keydown",key);});
}
function paused(ctx) {
  return !!(typeof ctx.paused==="function"?ctx.paused():ctx.paused) || !!document.querySelector("dialog[open]");
}

/** An overlay retains the calling battle and resumes its existing command flow. */
export function mountFlagPrelude(ctx,done) {
  storyCSS();
  const view=element("section","story-comic");
  view.setAttribute("aria-label","큰 깃발을 점령하라 · 전투 서막");
  const book=element("div","story-book");
  book.style.setProperty("--cover",urlStyle(ctx.asset(art.PreludeBookCover)));
  const paper=element("div","story-leaf"), title=element("div","story-book-title");
  title.setAttribute("aria-label","큰 깃발을 점령하라");title.setAttribute("role","img");
  const titleInk=element("i");slice(titleInk,ctx.asset(flagLettering),14,10,989,202,1024,1024);
  titleInk.style.maskImage=titleInk.style.backgroundImage;titleInk.style.maskSize=titleInk.style.backgroundSize;titleInk.style.maskPosition=titleInk.style.backgroundPosition;titleInk.style.backgroundImage="none";title.append(titleInk);
  const plate=element("div","story-plate");
  const picture=element("img","story-book-art");picture.alt="";picture.draggable=false;
  const jade=element("aside","story-jade");
  jade.append(element("small","","고유 능력 발현"),element("strong","","적응"),painting(ctx,"JadeSeal"));
  const strip=element("div","story-book-caption");
  strip.style.setProperty("--manuscript",urlStyle(ctx.asset(art.ManuscriptPanel)));
  const who=element("strong",""),text=element("p",""),hint=element("small","");
  strip.append(who,text,hint);plate.append(picture,jade);paper.append(title,plate,strip);
  book.append(paper);view.append(book,saveLauncher(ctx));ctx.root.append(view);
  let index=Number(ctx.state.flagPreludeLine)||0;
  index=Math.min(flagPrelude.length-1,Math.max(0,index));
  let closed=false,folding=false,foldFrame=0;
  const update=()=>{
    const [label,words,page,image]=flagPrelude[index];
    if(picture.dataset.name!==image){
      picture.dataset.name=image;picture.src=ctx.asset(art[image]);
    }
    who.textContent=label;who.hidden=!label;text.textContent=words;
    who.style.setProperty("--name-width",String(Math.max(144,Math.min(340,label.length*23+48))));
    who.classList.toggle("system",label==="시스템");hint.textContent=String(page+1).padStart(2,"0");
    title.style.visibility=page===0?"visible":"hidden";
    jade.hidden=!(image==="Page03"&&index>=6);
    ctx.save({flagPreludeLine:index});
  };
  const cleanup=()=>{closed=true;cancelAnimationFrame(foldFrame);document.removeEventListener("keydown",key,true);view.remove();};
  const advance=()=>{
    if(closed||folding||paused(ctx))return;
    if(index===flagPrelude.length-1){
      if(ctx.save({flagPreludeLine:0,flagPreludeFinished:true})===false)return;
      folding=true;
      if(matchMedia("(prefers-reduced-motion:reduce)").matches){cleanup();done();return}
      let fold=0,prev=performance.now();
      const animate=now=>{const dt=Math.min(40,now-prev);prev=now;
        if(!paused(ctx))fold+=dt;
        book.style.setProperty("--fold",String(Math.min(1,fold/340)));
        book.classList.add("closing");if(fold<355){foldFrame=requestAnimationFrame(animate);return}
        cleanup();done();
      };foldFrame=requestAnimationFrame(animate);return;
    }
    index++;update();
  };
  const key=e=>{
    if(closed||paused(ctx)||!view.isConnected)return;
    if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();ctx.pauseMenu();return}
    if(![" ","Enter"].includes(e.key)||e.target?.closest?.("button"))return;
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)advance();
  };
  view.addEventListener("click",e=>{e.stopPropagation();advance();});
  document.addEventListener("keydown",key,true);update();
  return cleanup;
}
