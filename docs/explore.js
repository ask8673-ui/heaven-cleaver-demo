import { EXPLORE } from './explore-data.js?v=89902f8008e94c';
import { mountVillage } from './explore-village.js?v=89902f8008e94c';
import { initExploreHUD,lettering,textNode,paintButton,title,nodeSign,objective,speech } from './explore-hud.js?v=89902f8008e94c';

const WORLD = 'Chapter00_Worldmap';
const VILLAGE = 'Chapter00_ShiqiaoVillage';
const PATH = [[.205,.486],[.245,.492],[.30,.486],[.38,.462],[.464,.447],[.548,.429],[.616,.398],[.681,.375],[.7,.32],[.73,.267],[.775,.215],[.825,.17]];
const NODES = [PATH[7],PATH[0],[.493,.674],PATH[11]];
export const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export function el(tag, cls, parent, text) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  if(parent) parent.append(node);
  return node;
}
export function btn(parent,label,call,cls=''){
  const b=el('button',cls,parent,label);
  b.type='button';
  b.onclick=call;
  return b;
}
function stylesheet(){
  if(!document.querySelector('link[data-hc-explore]')){
    const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./explore.css?v=89902f8008e94c',import.meta.url);link.dataset.hcExplore='';document.head.append(link);
  }
}
export function mountExplore(ctx,sceneId) {
  stylesheet();
  const root=el('section','xp-scene');
  root.setAttribute('aria-label',sceneId===WORLD?'광종 인근 월드맵':'석교촌 마을 탐험');
  ctx.root.replaceChildren(root);
  root.dataset.view=sceneId===WORLD?'world':'village';
  const canvas=el('canvas','',root);
  const g=canvas.getContext('2d');
  const abort=new AbortController();
  const scene={
    root,ctx,canvas,g,signal:abort.signal,state:{...ctx.state},width:1,height:1,time:0,paused:false,leaving:false,
    images:new Map(),keys:new Set(),
    toast(text){this.toastNode.textContent=text;this.toastNode.hidden=false;this.toastUntil=performance.now()+2900;},
    getImage(path){
      if(!path)return null;
      if(!this.images.has(path)){
        const img=new Image();img.decoding='async';img.src=path;this.images.set(path,img);
      }
      const img=this.images.get(path);
      return img.complete&&img.naturalWidth?img:null;
    },
    image(key){return this.getImage(ctx.asset(key));},
    sprite(name,x,y,height,flip=false){
      const s=EXPLORE.sprites[name];
      if(!s||height<1)return;
      const im=this.image(s.key);
      if(!im)return;
      const [u,v,w,h]=s.uv, width=s.aspect*height;
      g.save();g.translate(x,y);if(flip)g.scale(-1,1);
      g.drawImage(im,u*im.naturalWidth,v*im.naturalHeight,w*im.naturalWidth,h*im.naturalHeight,-width*s.foot[0],-height*s.foot[1],width,height);
      g.restore();
    },
    async commit(patch){
      try{
        const r=await ctx.save(patch);
        if(r===false)throw Error('save');
        Object.assign(this.state,patch);return true;
      }catch{this.toast('진행을 저장하지 못했습니다. 다시 시도해 주세요.');return false;}
    },
    async travel(id,patch={}){
      if(this.leaving)return;
      this.leaving=true;
      if(await this.commit(patch)){
        if(abort.signal.aborted)return;
        try{await ctx.go(id);}
        catch{this.toast('다음 장면을 열지 못했습니다. 다시 시도해 주세요.');}
      }
      this.leaving=false;
    },
    button(parent,name,fn,style){return btn(parent,name,fn,style);},
    touch:matchMedia('(pointer:coarse)').matches,
    brief(label,name,detail,act){objective(this,label,name,detail,act);},
    dialog(name,lines,done){speech(this,name,lines,done);},
    toolbar(label,fn,width){return paintButton(btn(this.tools,label,fn),label,'plaque',width);}
  };
  initExploreHUD(scene);
  scene.tags=el('div','xp-maplabels',root);
  scene.heading=el('div','xp-title',root);
  scene.tools=el('div','xp-tools',root);
  scene.guide=el('button','xp-guide xp-stroke',root);scene.guide.hidden=true;
  scene.briefNode=el(sceneId===WORLD?'section':'button','xp-brief',root);scene.actions=el('div','xp-actions',root);
  scene.zoomBar=el('div','xp-zoom',root);scene.zoomBar.hidden=true;
  scene.toastNode=el('div','xp-toast xp-stroke xp-silk',root);scene.toastNode.hidden=true;scene.toastNode.setAttribute('role','status');
  scene.dialogNode=el('div','xp-dialog xp-stroke xp-silk',root);scene.dialogNode.hidden=true;scene.dialogNode.tabIndex=0;scene.dialogNode.setAttribute('role','button');
  ctx.music?.(sceneId===WORLD?'/Game/ThreeKingdoms/ChapterZero/DialogueOpening/EntrustedBanner/S_AssignedBanner':'/Game/ThreeKingdoms/ChapterZero/Audio/GuangzongCampaign/S_GuangzongCampaign',sceneId===WORLD ? .32 : .52);
  const openPanel=async fn=>{if(!scene.leaving&&await scene.commit(scene.checkpoint?.()||{})){scene.keys.clear();fn();}};
  scene.toolbar('장수',()=>openParty(scene),120);
  scene.toolbar('설정',()=>openPanel(ctx.settingsMenu||ctx.pauseMenu),110);
  const mode=sceneId===WORLD?world(scene):mountVillage(scene);
  btn(scene.tools,'저장 · 불러오기',()=>openPanel(ctx.saveMenu||ctx.pauseMenu),'xp-save xp-plaque');
  root.addEventListener('click',e=>{if(scene.advance&&e.target===canvas)scene.advance();},{signal:abort.signal});
  let frame=0,prev=performance.now();
  const tick=now=>{
    if(abort.signal.aborted)return;
    const box=root.getBoundingClientRect(), w=box.width,h=box.height;
    if(w>0&&h>0){
      const dpr=Math.min(window.devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
      if(scene.width!==w||scene.height!==h){
        scene.unit=scene.touch||w<h?clamp(Math.min(w/(w<h?640:1330),h/730),.50,1.15):Math.min(w/1600,h/900);
        root.style.setProperty('--u',scene.unit+'px');
      }
      scene.width=w;scene.height=h;g.setTransform(dpr,0,0,dpr,0,0);
      const dt=clamp((now-prev)/1000,0,.09);
      const paused=scene.paused||scene.leaving||document.hidden||ctx.paused?.();
      if(!paused)scene.time+=dt;
      mode.frame(paused?0:dt);
      if(!scene.toastNode.hidden&&now>=scene.toastUntil)scene.toastNode.hidden=true;
    }
    prev=now;frame=requestAnimationFrame(tick);
  };
  window.addEventListener('keydown',e=>{
    if(!root.isConnected||scene.leaving||scene.partyOpen||ctx.paused?.())return;
    if(scene.advance&&(e.key===' '||e.key==='Enter'||e.key==='Escape')){e.preventDefault();if(!e.repeat)(e.key==='Escape'?scene.endSpeech:scene.advance)();return;}
    if(e.key.toLowerCase()==='j'){e.preventDefault();if(!e.repeat)openParty(scene);return;}
    if(scene.paused)return;
    if(e.key==='Escape'){e.preventDefault();if(!e.repeat)mode.escape?.();return;}
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D'].includes(e.key)){e.preventDefault();scene.keys.add(e.key.toLowerCase());}
    if(e.key==='Enter'&&!e.repeat&&(e.target===canvas||e.target===document.body||e.target===root))mode.interact?.();
  },{signal:abort.signal});
  window.addEventListener('keyup',e=>scene.keys.delete(e.key.toLowerCase()),{signal:abort.signal});
  window.addEventListener('blur',()=>scene.keys.clear(),{signal:abort.signal});
  ctx.setCleanup(()=>{abort.abort();cancelAnimationFrame(frame);scene.keys.clear();mode.dispose?.();});
  frame=requestAnimationFrame(tick);
}

async function openParty(s){
  if(s.leaving||s.partyOpen||s.root.dataset.marching==='true'||s.paused&&!s.advance||s.ctx.paused?.())return;
  s.partyOpen=true;s.paused=true;s.keys.clear();s.stopWalk?.();
  const restore=()=>{Object.assign(s.state,s.ctx.state);s.partyOpen=false;s.paused=!!s.advance;s.onPartyClose?.();};
  try {
    const {openPartyMenu}=await import('./party.js?v=89902f8008e94c');
    if(s.signal.aborted)return;
    if(!s.state.mapStatusSeen)await s.commit({mapStatusSeen:true});
    openPartyMenu(s.ctx,{members:['한진우','유복','장령',...(s.state.seolaJoined?['설아']:[])],editable:true,onClose:restore});
  }catch(error){restore();console.error(error);s.toast('장수 정보를 열지 못했습니다. 다시 시도해 주세요.');}
}
function world(s){
  const names=[s.state.mainArmyJoined?'의용군 본군':'의용군 진지','석교촌','고갯길 · 여울목',s.state.mainArmyJoined||s.state.guangzongAssaultCleared?'광종성':'정악의 측면 진지'];
  let node=s.state.mapNode??0,selected=(s.state.guangzongOrdersSeen||s.state.mainArmyJoined||node===3)?3:1;
  const front=Boolean(s.state.mainArmyJoined||s.state.guangzongOrdersSeen);
  let travel=null,zoom=1,pan=[0,0],mapRect=[0,0,1,1],pointer=null,arriving=false,hover=-1,hoverAge=0;
  title(s,'광종 인근');s.zoomBar.hidden=false;
  const handles=names.map((n,i)=>btn(s.tags,n,()=>select(i)));
  const surname=el('span','xp-surname-label xp-stroke',s.tags);surname.append(lettering('현 위치',51,19));
  handles[3].dataset.locked=String(!front);
  function markHover(i){
    if(i===hover||travel||s.leaving||s.paused)return;
    const briefChanged=!front&&(i===3||hover===3);hover=i;hoverAge=0;
    if(briefChanged)update();
  }
  handles.forEach((h,i)=>{
    h.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')markHover(i);},{signal:s.signal});
    h.addEventListener('pointerleave',()=>markHover(-1),{signal:s.signal});
  });
  function help(){s.guide.hidden=false;s.guide.replaceChildren(textNode('',s.state.mapStatusSeen?'행군할 거점의 이름을 누르세요.':s.touch?'장수를 눌러 동료 상태를 확인하세요.':'[J]를 눌러 동료 상태를 확인하세요.'),textNode('xp-dismiss','×'));s.guide.setAttribute('aria-label','안내 닫기');}
  s.toolbar('안내',help,95);s.guide.onclick=()=>{s.guide.hidden=true;void s.commit({mapGuideDismissed:true});};
  s.onPartyClose=()=>{if(!s.guide.hidden)help();};
  if(!s.state.mapGuideDismissed&&!s.state.mapStatusSeen)help();
  function setZoom(n){zoom=clamp(n,1,1.6);if(zoom===1)pan=[0,0];}
  btn(s.zoomBar,'+',()=>setZoom(zoom+.1),'xp-slash');btn(s.zoomBar,'−',()=>setZoom(zoom-.1),'xp-slash');btn(s.zoomBar,'원위치',()=>setZoom(1),'xp-slash');
  function select(i){
    if(travel||s.leaving||s.paused)return;
    selected=i;update();
    if(i===1||i===3)departure();
  }
  function update(){
    const cleared=s.state.guangzongAssaultCleared,brief=hover===3&&!front?3:selected;
    handles.forEach((a,i)=>{
      const done=i===2||i===3&&cleared,next=i===(front?3:1)&&!cleared&&(travel||node!==i);
      nodeSign(a,names[i],next?'목적지':done?'완료':'',i===3&&!front?'locked':node===i&&!travel?'current':done?'done':'');
      a.setAttribute('aria-current',String(selected===i));
    });
    const detail=cleared?'장량을 격파했습니다. 이번 광종 작전은 끝났습니다.':brief===3?(front?(s.state.mainArmyJoined?'본대와 함께 광종성 총공격에 합류합니다.':'정악의 측면 진지를 기습합니다.'):'석교촌에서 별동대의 임무를 받은 뒤 이동할 수 있습니다.'):brief===1?(node===1?'석교촌에 도착했습니다. 마을을 살펴보세요.':'유비의 부탁을 받고 석교촌으로 향합니다.'):brief===2?'수레 행렬을 구해낸 길입니다. 임무를 완료했습니다.':'현재 위치와 진행 상황을 확인합니다.';
    s.brief(cleared?'작전 완료':brief===2?'완료':brief===3&&!front?'잠김':brief===node?'현 위치':'다음 목적지',cleared?'광종성':names[brief],detail);s.actions.replaceChildren();
    if(brief===1||brief===3){
      const allowed=brief===1||front&&!cleared,depart=allowed&&node!==brief;
      const label=depart?'출발':brief===1?'마을 입장':cleared?'작전 완료':!front?'이동 불가':s.state.mainArmyJoined?'공성전 출전':'진지 공격';
      const access=depart?names[brief]+(brief===1||s.state.mainArmyJoined?'으로 출발':'로 출발'):label;
      const button=btn(s.actions,access,departure,'xp-main xp-stroke');button.setAttribute('aria-label',access);
      button.replaceChildren(...(depart?[lettering(names[selected],126,37)]:[]),lettering(label,depart?64:186,36));button.disabled=!allowed;
      if(allowed)button.append(textNode('xp-forward','→'));
    }
  }
  function departure(){
    if(travel||s.paused||s.leaving)return;
    if(selected===3&&(!front||s.state.guangzongAssaultCleared)){s.toast(s.state.guangzongAssaultCleared?'광종성 함락 · 이번 작전을 마쳤습니다.':'먼저 석교촌에서 별동대의 임무를 받으세요.');return;}
    if(node===selected){transition(selected);return;}
    travel={start:[7,0,0,11][node]??7,end:selected===1?0:11,t:0,duration:selected===1?4:6};s.actions.replaceChildren();s.guide.hidden=true;s.zoomBar.hidden=true;s.root.dataset.marching='true';
    s.brief('행군 중',names[selected],'목적지로 이동 중');
    const track=el('span','xp-travel-meter',s.briefNode);travel.progress=el('i','',track);
  }
  function transition(n){
    if(n===1)return s.travel(VILLAGE,{mapNode:1,mapGuideDismissed:true,villageArea:0,villagePos:[0,2475],outsideReturn:[0,2475]});
    return s.travel(s.state.mainArmyJoined?'Chapter00_9_GuangzongAssault':'Chapter00_7_GuangzongFlank',{mapNode:3,mapGuideDismissed:true});
  }
  function pt(normal){return [mapRect[0]+normal[0]*mapRect[2],mapRect[1]+normal[1]*mapRect[3]];}
  function location(index){const i=Math.min(10,Math.floor(index)),f=index-i;return pt([PATH[i][0]+(PATH[i+1][0]-PATH[i][0])*f,PATH[i][1]+(PATH[i+1][1]-PATH[i][1])*f]);}
  async function arrive(){
    arriving=true;s.zoomBar.hidden=false;
    if(await s.commit({mapNode:selected,mapGuideDismissed:true})){
      node=selected;travel=null;
      if(node===1||s.state.mainArmyJoined)await transition(node);else{s.toast('정악의 측면 진지에 도착했습니다. 다시 누르면 전투에 들어갑니다.');update();}
    }else{travel=null;update();}
    arriving=false;delete s.root.dataset.marching;
  }
  const opts={signal:s.signal};
  s.canvas.addEventListener('wheel',e=>{if(!travel&&!s.paused){e.preventDefault();setZoom(zoom-Math.sign(e.deltaY)*.1);}},{signal:s.signal,passive:false});
  function siteAt(e){
    const box=s.canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top,scale=mapRect[2]/1600;
    return NODES.findIndex((location,i)=>{const [cx,cy]=pt(location);return Math.abs(x-cx)<(i===1?150:112)*scale&&Math.abs(y-cy)<74*scale;});
  }
  s.canvas.addEventListener('pointerdown',e=>{if(travel||s.paused||s.ctx.paused?.())return;pointer={x:e.clientX,y:e.clientY,start:[e.clientX,e.clientY],id:e.pointerId,drag:false};s.canvas.setPointerCapture(e.pointerId);},opts);
  s.canvas.addEventListener('pointermove',e=>{
    if(!pointer){if(e.pointerType!=='touch')markHover(siteAt(e));return;}
    if(pointer.id!==e.pointerId||s.paused)return;
    if(Math.hypot(e.clientX-pointer.start[0],e.clientY-pointer.start[1])>(e.pointerType==='touch'?12:5))pointer.drag=true;
    if(pointer.drag){pan[0]+=e.clientX-pointer.x;pan[1]+=e.clientY-pointer.y;pointer.x=e.clientX;pointer.y=e.clientY;markHover(-1);}
  },opts);
  s.canvas.addEventListener('pointerup',e=>{const done=pointer;pointer=null;if(!done||done.id!==e.pointerId||done.drag||s.ctx.paused?.())return;const i=siteAt(e);if(i>=0)select(i);},opts);
  s.canvas.addEventListener('pointercancel',()=>pointer=null,opts);
  s.canvas.addEventListener('pointerleave',()=>{if(!pointer)markHover(-1);},opts);
  update();
  return {frame(dt){
    const {width:w,height:h,g}=s,portrait=w<h;
    const base=portrait?Math.min(w/1180,h/900):Math.max(w/1600,h/900),mw=1600*base*zoom,mh=900*base*zoom;
    if(s.keys.has('arrowleft')||s.keys.has('a'))pan[0]+=dt*360;if(s.keys.has('arrowright')||s.keys.has('d'))pan[0]-=dt*360;
    if(s.keys.has('arrowup')||s.keys.has('w'))pan[1]+=dt*360;if(s.keys.has('arrowdown')||s.keys.has('s'))pan[1]-=dt*360;
    const limitX=Math.max(0,(mw-w)/2),limitY=Math.max(0,(mh-h)/2);
    pan=[clamp(pan[0],-limitX,limitX),clamp(pan[1],-limitY,limitY)];
    mapRect=[(w-mw)/2+pan[0],(h-mh)/2+pan[1],mw,mh];
    const im=s.image(EXPLORE.sprites.map.key);
    if(im){
      if(portrait){const fill=Math.max(w/im.width,h/im.height);g.drawImage(im,(w-im.width*fill)/2,(h-im.height*fill)/2,im.width*fill,im.height*fill);g.fillStyle='rgba(21,30,27,.72)';g.fillRect(0,0,w,h);}
      g.drawImage(im,...mapRect);
      if(portrait){g.fillStyle='#ba9f66';g.fillRect(0,mapRect[1]-1,w,1);g.fillRect(0,mapRect[1]+mh,w,1);}
    }
    g.lineJoin='round';g.lineCap='round';g.beginPath();PATH.slice(0,front?12:8).forEach((p,i)=>{const [x,y]=pt(p);if(i)g.lineTo(x,y);else g.moveTo(x,y);});g.strokeStyle='#382a1ce0';g.lineWidth=3;g.stroke();g.lineWidth=1.1;g.strokeStyle='#d2b980';g.stroke();
    for(let i=0;i<NODES.length;i++){
      const [x,terrainY]=pt(NODES[i]),label=handles[i];let y=terrainY;label.hidden=x<0||x>w||y<0||y>h;
      if(s.touch&&i===3&&!label.hidden){const top=s.tools.getBoundingClientRect(),map=s.root.getBoundingClientRect();if(x>=top.left-map.left&&x<=top.right-map.left)y=Math.max(y,top.bottom-map.top+11*s.unit);}
      if(!label.hidden){const half=label.offsetWidth/2+3;label.style.left=clamp(x,half,w-half)+'px';label.style.top=(y+19*s.unit)+'px';}
      g.save();g.translate(x,y);g.scale(s.unit,s.unit);g.lineWidth=2;g.strokeStyle=i===3&&!front?'#8f886f':i===2?'#829c7e':'#e6c594';
      const path=(coords,fill)=>{g.beginPath();coords.forEach(([xx,yy],j)=>j?g.lineTo(xx,yy):g.moveTo(xx,yy));if(fill){g.fillStyle=fill;g.fill();}g.stroke();};
      if(i===0||i===3&&front&&!s.state.guangzongAssaultCleared){path([[-11,3],[0,-10],[11,3],[-11,3]]);path([[0,-2],[0,10]]);}
      else if(i===1){path([[0,-12],[12,0],[0,12],[-12,0],[0,-12]],'#9b4240');g.strokeStyle='#ffebd2';path([[-5,2],[-5,-3],[0,-7],[5,-3],[5,2],[-5,2]]);}
      else if(i===2){for(const yy of [-7,0,7])path([[-11,yy],[11,yy]]);for(const xx of [-5,5])path([[xx,-10],[xx,10]]);}
      else if(!front){path([[-8,0],[-8,9],[8,9],[8,0]]);path([[-6,0],[-6,-8],[6,-8],[6,0]]);}
      else {path([[0,-13],[13,0],[0,13],[-13,0],[0,-13]]);path([[-16,-15],[16,-15]]);path([[-16,15],[16,15]]);}
      g.restore();
    }
    let idx=[7,0,0,11][node]??7;
    if(!travel){
      hoverAge+=dt;
      const reveal=clamp((hoverAge-.45)/.32,0,1),route=hover===1?0:hover===3&&front?11:null;
      if(s.state.guangzongAssaultCleared||route!==null&&reveal>0){
        const start=s.state.guangzongAssaultCleared?0:idx,end=s.state.guangzongAssaultCleared?11:start+(route-start)*reveal;
        g.beginPath();for(let k=0;k<=64;k++){const [px,py]=location(start+(end-start)*k/64);if(k)g.lineTo(px,py);else g.moveTo(px,py);}g.strokeStyle='#eac27a';g.lineWidth=2.7*s.unit;g.stroke();
      }
    }
    if(travel){travel.t=Math.min(travel.duration,travel.t+dt);const f=travel.t/travel.duration;idx=travel.start+(travel.end-travel.start)*f;travel.progress.style.width=(f*100)+'%';
      g.beginPath();for(let k=0;k<=64;k++){const [px,py]=location(travel.start+(idx-travel.start)*k/64);if(k)g.lineTo(px,py);else g.moveTo(px,py);}g.strokeStyle='#eac27a';g.lineWidth=2.4*s.unit;g.stroke();if(f>=1&&!arriving)void arrive();}
    const [x,y]=location(idx),u=s.unit;const ht=48*u;s.sprite('mapHan'+(travel?Math.floor(s.time/.16)%4:3),x,y,ht,travel?.end>travel?.start);
    const px=x-31*u,py=y-72*u;surname.style.left=(px+16*u)+'px';surname.style.top=(py-4*u)+'px';
    surname.hidden=x<0||x>w||y<0||y>h;
    g.save();g.translate(px,py);g.scale(u,u);g.strokeStyle='#dfbb79';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(0,42);g.stroke();
    const flutter=Math.sin(s.time*3.4);g.beginPath();g.moveTo(1,2);g.lineTo(34,4+flutter);g.lineTo(29,32+flutter);g.lineTo(1,30);g.closePath();g.fillStyle='#923640';g.fill();g.stroke();
    g.font='20px serif';g.fillStyle='#ffefd1';g.fillText('韓',5,25);g.restore();
  },interact:departure,escape(){
    if(travel)return;
    const dialog=el('dialog','xp-return',s.root);dialog.setAttribute('aria-label','타이틀로 돌아갈까요?');
    el('h2','xp-slash',dialog,'타이틀로 돌아갈까요?');el('p','',dialog,'현재 위치와 튜토리얼 진행은 저장됩니다.');el('p','',dialog,'동료의 성장 기록은 그대로 유지됩니다.');
    const actions=el('div','',dialog);btn(actions,'돌아가기',async()=>{dialog.close();await s.travel('Title_HeavenCleaver');},'xp-slash');btn(actions,'취소',()=>dialog.close(),'xp-slash');
    s.paused=true;s.keys.clear();dialog.addEventListener('close',()=>{s.paused=false;dialog.remove();},{once:true});dialog.showModal();
  }};
}
