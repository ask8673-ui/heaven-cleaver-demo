import { EXPLORE } from './explore-data.js?v=58d2d5f5a1eee4';
import { mountVillage } from './explore-village.js?v=58d2d5f5a1eee4';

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
    const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./explore.css?v=58d2d5f5a1eee4',import.meta.url);link.dataset.hcExplore='';document.head.append(link);
  }
}
export function mountExplore(ctx,sceneId) {
  stylesheet();
  const root=el('section','xp-scene');
  root.setAttribute('aria-label',sceneId===WORLD?'광종 인근 월드맵':'석교촌 마을 탐험');
  ctx.root.replaceChildren(root);
  root.dataset.view=sceneId===WORLD?'world':'village';
  root.style.setProperty('--xp-paper','url('+ctx.asset('/Game/ThreeKingdoms/Dialogue/T_ManuscriptPanel')+')');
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
    brief(label,title,detail){this.briefNode.replaceChildren();el('small','',this.briefNode,label);el('strong','',this.briefNode,title);el('span','',this.briefNode,detail);},
    dialog(name,lines,done){
      if(!lines.length)return;
      this.paused=true;this.dialogNode.hidden=false;let i=0;
      const render=()=>{this.dialogNode.replaceChildren();el('strong','',this.dialogNode,name);el('p','',this.dialogNode,lines[i]);el('small','',this.dialogNode,i+1<lines.length?'계속  ›':'닫기  ◆');};
      this.advance=()=>{if(++i<lines.length){render();return;}this.advance=null;this.paused=false;this.dialogNode.hidden=true;done?.();};
      this.dialogNode.onclick=()=>this.advance?.();render();this.dialogNode.focus({preventScroll:true});
    }
  };
  scene.tags=el('div','xp-maplabels',root);
  scene.heading=el('div','xp-title',root);
  scene.tools=el('div','xp-tools',root);
  scene.guide=el('button','xp-guide',root);scene.guide.hidden=true;
  scene.briefNode=el('div','xp-brief',root);scene.actions=el('div','xp-actions',root);
  scene.zoomBar=el('div','xp-zoom',root);scene.zoomBar.hidden=true;
  scene.toastNode=el('div','xp-toast',root);scene.toastNode.hidden=true;scene.toastNode.setAttribute('role','status');
  scene.dialogNode=el('div','xp-dialog',root);scene.dialogNode.hidden=true;scene.dialogNode.tabIndex=0;scene.dialogNode.setAttribute('role','button');
  ctx.music?.(sceneId===WORLD?'/Game/ThreeKingdoms/ChapterZero/DialogueOpening/EntrustedBanner/S_AssignedBanner':'/Game/ThreeKingdoms/ChapterZero/Audio/GuangzongCampaign/S_GuangzongCampaign',sceneId===WORLD ? .32 : .52);
  btn(scene.tools,'장수',()=>openParty(scene));
  btn(scene.tools,'메뉴',async()=>{if(!scene.leaving && await scene.commit(scene.checkpoint?.()||{})){scene.keys.clear();ctx.pauseMenu();}});
  const mode=sceneId===WORLD?world(scene):mountVillage(scene);
  let frame=0,prev=performance.now();
  const tick=now=>{
    if(abort.signal.aborted)return;
    const box=root.getBoundingClientRect(), w=box.width,h=box.height;
    if(w>0&&h>0){
      const dpr=Math.min(window.devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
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
    if(!root.isConnected||scene.leaving||ctx.paused?.())return;
    if(scene.advance&&(e.key===' '||e.key==='Enter'||e.key==='Escape')){e.preventDefault();if(!e.repeat)scene.advance();return;}

    if(scene.paused)return;
    if(e.key.toLowerCase()==='j'){e.preventDefault();if(!e.repeat)openParty(scene);return;}
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D'].includes(e.key)){e.preventDefault();scene.keys.add(e.key.toLowerCase());}
    if(e.key==='Enter'&&!e.repeat&&(e.target===canvas||e.target===document.body||e.target===root))mode.interact?.();
  },{signal:abort.signal});
  window.addEventListener('keyup',e=>scene.keys.delete(e.key.toLowerCase()),{signal:abort.signal});
  window.addEventListener('blur',()=>scene.keys.clear(),{signal:abort.signal});
  ctx.setCleanup(()=>{abort.abort();cancelAnimationFrame(frame);scene.keys.clear();mode.dispose?.();});
  frame=requestAnimationFrame(tick);
}

async function openParty(s){
  if(s.leaving||s.paused||s.ctx.paused?.())return;
  s.paused=true;s.keys.clear();
  const restore=()=>{Object.assign(s.state,s.ctx.state);s.paused=false;};
  try {
    const {openPartyMenu}=await import('./party.js?v=58d2d5f5a1eee4');
    if(s.signal.aborted)return;
    if(!s.state.mapStatusSeen)await s.commit({mapStatusSeen:true});
    openPartyMenu(s.ctx,{members:['한진우','유복','장령',...(s.state.seolaJoined?['설아']:[])],editable:true,onClose:restore});
  }catch(error){restore();console.error(error);s.toast('장수 정보를 열지 못했습니다. 다시 시도해 주세요.');}
}
function world(s){
  const names=[s.state.mainArmyJoined?'의용군 본군':'의용군 진지','석교촌','고갯길 · 여울목',s.state.mainArmyJoined||s.state.guangzongAssaultCleared?'광종성':'정악의 측면 진지'];
  let node=s.state.mapNode??0,selected=(s.state.guangzongOrdersSeen||s.state.mainArmyJoined||node===3)?3:1;
  const front=Boolean(s.state.mainArmyJoined||s.state.guangzongOrdersSeen);
  let travel=null,zoom=1,pan=[0,0],mapRect=[0,0,1,1],pointer=null,arriving=false;
  s.heading.textContent='광종 인근';el('small','',s.heading,'廣宗');s.zoomBar.hidden=false;
  const handles=names.map((n,i)=>btn(s.tags,n,()=>select(i)));
  handles[3].setAttribute('aria-disabled',String(!front));
  function help(){s.guide.hidden=false;s.guide.textContent=s.state.mapStatusSeen?'행군할 거점의 이름을 누르세요.　×':'장수를 눌러 동료의 상태를 확인하세요.　×';}
  btn(s.tools,'안내',help);s.guide.onclick=()=>{s.guide.hidden=true;void s.commit({mapGuideDismissed:true});};
  if(!s.state.mapGuideDismissed&&!s.state.mapStatusSeen)help();
  function setZoom(n){zoom=clamp(n,1,1.6);if(zoom===1)pan=[0,0];}
  btn(s.zoomBar,'+',()=>setZoom(zoom+.1));btn(s.zoomBar,'−',()=>setZoom(zoom-.1));btn(s.zoomBar,'원위치',()=>setZoom(1));
  function select(i){
    if(travel||s.leaving||s.paused)return;
    selected=i;update();
    if(i===1||i===3)departure();
  }
  function update(){
    handles.forEach((a,i)=>a.setAttribute('aria-current',String(selected===i)));
    const cleared=s.state.guangzongAssaultCleared;
    const detail=cleared?'장량을 격파했습니다. 이번 광종 작전은 끝났습니다.':selected===3?(front?(s.state.mainArmyJoined?'본대와 함께 광종성 총공격에 합류합니다.':'정악의 측면 진지를 기습합니다.'):'석교촌에서 별동대의 임무를 받은 뒤 이동할 수 있습니다.'):selected===1?(node===1?'석교촌에 도착했습니다. 마을을 살펴보세요.':'유비의 부탁을 받고 석교촌으로 향합니다.'):selected===2?'수레 행렬을 구해낸 길입니다. 임무를 완료했습니다.':'현재 위치와 진행 상황을 확인합니다.';
    s.brief(cleared?'작전 완료':selected===3&&!front?'잠김':selected===node?'현 위치':'다음 목적지',names[selected],detail);s.actions.replaceChildren();
    if((selected===1||selected===3)&&!(selected===3&&(!front||cleared)))btn(s.actions,node===selected?(selected===1?'마을 들어가기':'전투 시작'):names[selected]+(selected===1||s.state.mainArmyJoined?'으로 출발':'로 출발'),departure,'xp-main');
  }
  function departure(){
    if(travel||s.paused||s.leaving)return;
    if(selected===3&&(!front||s.state.guangzongAssaultCleared)){s.toast(s.state.guangzongAssaultCleared?'광종성 함락 · 이번 작전을 마쳤습니다.':'먼저 석교촌에서 별동대의 임무를 받으세요.');return;}
    if(node===selected){transition(selected);return;}
    travel={start:[7,0,0,11][node]??7,end:selected===1?0:11,t:0,duration:selected===1?4:6};s.actions.replaceChildren();s.guide.hidden=true;
    s.brief('행군 중',names[selected],'목적지로 이동 중');
  }
  function transition(n){
    if(n===1)return s.travel(VILLAGE,{mapNode:1,mapGuideDismissed:true,villageArea:0,villagePos:[0,2475],outsideReturn:[0,2475]});
    return s.travel(s.state.mainArmyJoined?'Chapter00_9_GuangzongAssault':'Chapter00_7_GuangzongFlank',{mapNode:3,mapGuideDismissed:true});
  }
  function pt(normal){return [mapRect[0]+normal[0]*mapRect[2],mapRect[1]+normal[1]*mapRect[3]];}
  function location(index){const i=Math.min(10,Math.floor(index)),f=index-i;return pt([PATH[i][0]+(PATH[i+1][0]-PATH[i][0])*f,PATH[i][1]+(PATH[i+1][1]-PATH[i][1])*f]);}
  async function arrive(){
    arriving=true;
    if(await s.commit({mapNode:selected,mapGuideDismissed:true})){
      node=selected;travel=null;
      if(node===1||s.state.mainArmyJoined)await transition(node);else{s.toast('정악의 측면 진지에 도착했습니다. 다시 누르면 전투에 들어갑니다.');update();}
    }else{travel=null;update();}
    arriving=false;
  }
  const opts={signal:s.signal};
  s.canvas.addEventListener('wheel',e=>{if(!travel&&!s.paused){e.preventDefault();setZoom(zoom-Math.sign(e.deltaY)*.1);}},{signal:s.signal,passive:false});
  s.canvas.addEventListener('pointerdown',e=>{if(travel)return;pointer=[e.clientX,e.clientY];s.canvas.setPointerCapture(e.pointerId);},opts);
  s.canvas.addEventListener('pointermove',e=>{if(pointer&&!s.paused){pan[0]+=e.clientX-pointer[0];pan[1]+=e.clientY-pointer[1];pointer=[e.clientX,e.clientY];}},opts);
  for(const evt of ['pointercancel','pointerup'])s.canvas.addEventListener(evt,()=>pointer=null,opts);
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
      const [x,y]=pt(NODES[i]),label=handles[i];label.hidden=x<0||x>w||y<0||y>h;
      if(!label.hidden){const half=label.offsetWidth/2+3;label.style.left=clamp(x,half,w-half)+'px';label.style.top=y+'px';}
      g.save();g.translate(x,y);g.rotate(Math.PI/4);g.fillStyle=selected===i?'#982c22':'#28332d';g.fillRect(-4,-4,8,8);g.strokeStyle='#efe0b1';g.strokeRect(-4,-4,8,8);g.restore();
    }
    let idx=[7,0,0,11][node]??7;
    if(travel){travel.t=Math.min(travel.duration,travel.t+dt);idx=travel.start+(travel.end-travel.start)*travel.t/travel.duration;if(travel.t>=travel.duration&&!arriving)void arrive();}
    const [x,y]=location(idx);const ht=clamp(52*base,25,66);s.sprite('mapHan'+(travel?Math.floor(s.time/.16)%4:3),x,y-4,ht,travel?.end>travel?.start);
    g.fillStyle='#b83f32';g.fillRect(x-ht*.46,y-ht-6,ht*.40,ht*.31);g.font='bold '+Math.max(9,ht*.24)+'px serif';g.fillStyle='#fff0ce';g.fillText('韓',x-ht*.39,y-ht-6+ht*.25);
  },interact:departure};
}

