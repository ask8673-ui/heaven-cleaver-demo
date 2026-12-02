import { EXPLORE as D } from './explore-data.js?v=89902f8008e94c';
import { createRiverSurface,RIVER_BOUNDS } from './explore-river.js?v=89902f8008e94c';
import { title,venueSign,textNode,paintButton } from './explore-hud.js?v=89902f8008e94c';

const WORLD='Chapter00_Worldmap', TEA='Chapter00_5_Teahouse', ORDERS='Chapter00_6_GuangzongOrders';
const START=[0,2475], HALL_ENTRY=[816,632], CHESTS=[[-1690,-330],[1680,-330],[-300,-1020],[-1660,625]];
const LOOT=[7,8,9,21];
const FLOOR_OUTLINE=[[.085,.492],[.122,.456],[.305,.456],[.314,.497],[.665,.505],[.705,.492],[.724,.456],[.875,.456],[.875,.465],[.747,.465],[.746,.73],[.776,.895],[.93,.895],[.944,.968],[.076,.968],[.084,.893],[.223,.89],[.254,.668],[.253,.514],[.089,.524]];
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const pos=c=>[c.x,c.y];
const contact=(kind,name,x,y)=>({kind,name,x,y,lines:[]});
const pad = (x,y,w,h)=>[x-w/2,y-h,x+w/2,y+15];

function bank(x,south){
  const mag=Math.abs(x),relief=smooth(190,600,mag);
  const bend=smooth(250,1350,mag)*(48+45*Math.sin(x*.00175));
  return south ? 1065+bend+relief*(61*Math.sin(x*.0033+1)+28*Math.sin(x*.0074))+254*(1-smooth(180,1210,mag))+825+195*(1-smooth(180,1600,mag)) : 725+bend+relief*(22*Math.sin(x*.0047)+12*Math.sin(x*.0091));
}
const onDeck=(x,y)=>Math.abs(x)<=130&&y>=610&&y<=2490;
function insideHall(x,y){
  const u=x/1600,v=y/800;let inside=false;
  for(let i=0,j=FLOOR_OUTLINE.length-1;i<FLOOR_OUTLINE.length;j=i++){
    const [ax,ay]=FLOOR_OUTLINE[i],[bx,by]=FLOOR_OUTLINE[j];
    if((ay>v)!==(by>v)&&u<(bx-ax)*(v-ay)/(by-ay)+ax)inside=!inside;
  }
  return inside;
}
export function villageLayout(area,stage){
  const people=(area===2?D.hall:area===1?D.inn:D.residents).map(c=>({...c,kind:'person'}));
  let props=area===0?D.outsideProps:area===1?D.innProps:[];
  const blocks=props.filter(p=>p[4]>0).map(([x,y,,w,h])=>pad(x,y,w,h));
  if(area===0){
    people.push(contact('inn','객잔',-1250,-330),contact('hall','기루',1020,-330),contact('exit','월드맵',0,2670));
    CHESTS.forEach(([x,y],i)=>{people.push({...contact('chest','상자',x,y),art:'Chest',index:i});blocks.push([x-85,y-65,x+85,y+65]);});
    blocks.push([-515,-695,-265,-450],[-900,30,-540,220],[-1765,480,-1515,510],[-1225,505,-1005,535],[1450,308,1510,360],[-1005,670,-935,720]);
    [-335,-162,162,335].forEach(x=>blocks.push([x-38,515,x+38,554]));
  }else if(area===1){people.push(contact('outside','마을로 나가기',0,460));}
  else{
    for(const c of people){
      if(c.art==='npc8'){c.name=stage>=3?'설아':'???';c.kind=stage===1?'person':'story';}
      if(c.art==='npc9')c.kind='story';
    }
    people.push(contact('outside','마을로 나가기',816,756));
  }
  return {people,props,blocks};
}
export function isWalkable(area,layout,x,y){
  if(area===0){
    if(Math.abs(x)>1840||y< -1280||y>2760)return false;
    if(Math.abs(x)>130&&Math.abs(x)<=172&&y>680&&y<2420)return false;
    if(y>=bank(x,false)&&y<=bank(x,true)&&!onDeck(x,y))return false;
  }else if(area===2){if(!insideHall(x,y))return false;}
  else if(Math.abs(x)>800||Math.abs(y)>520)return false;
  if(layout.blocks.some(([x0,y0,x1,y1])=>x>x0&&x<x1&&y>y0&&y<y1))return false;
  const radius=area===2?18:65;
  return !layout.people.some(c=>(c.kind==='person'||c.kind==='story')&&(c.x-x)**2+(c.y-y)**2<radius**2);
}
// Shortest reachable approach around buildings and rails. Never cut across a river or a blocked corner.
export function villagePath(area,layout,start,target,who){
  const step=area===2?18:55,tolerance=who?(area===2?108:178):step*1.15;
  const segment=(a,b)=>{
    const n=Math.max(1,Math.ceil(dist(a,b)/(step*.48)));
    for(let j=1;j<=n;j++)if(!isWalkable(area,layout,a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n))return false;
    return true;
  };
  if(who&&dist(start,target)<=tolerance)return [];
  if(!who&&segment(start,target))return [target];
  const origin=start.map(v=>Math.round(v/step));
  let first=null,best=Infinity;
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
    const pt=[(origin[0]+x)*step,(origin[1]+y)*step],d=dist(start,pt);
    if(d<best&&segment(start,pt)){best=d;first=pt;}
  }
  if(!first)return null;
  const queue=[first],parents=[-1],seen=new Set([first.join(',')]);
  const steps=[[0,-1],[-1,0],[1,0],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
  let goal=-1,near=Infinity;
  for(let i=0;i<queue.length&&i<12000;i++){
    const pt=queue[i],distance=dist(pt,target);
    if(distance<near){goal=i;near=distance;}
    if(distance<=tolerance)break;
    for(const [dx,dy] of steps){
      const next=[pt[0]+dx*step,pt[1]+dy*step],key=next.join(',');
      if(seen.has(key)||!isWalkable(area,layout,next[0],next[1]))continue;
      if(dx&&dy&&!segment(pt,next))continue;
      seen.add(key);queue.push(next);parents.push(i);
    }
  }
  if(goal<0||near>(who?tolerance:step*3))return null;
  const raw=[];
  while(goal>=0){raw.push(queue[goal]);goal=parents[goal];}raw.reverse();
  if(!who&&segment(raw.at(-1),target))raw.push(target);
  const path=[];
  for(let i=0,prev=start;i<raw.length;){
    let j=i;
    while(j+1<raw.length&&segment(prev,raw[j+1]))j++;
    prev=raw[j];if(dist(prev,path.at(-1)||start)>1)path.push(prev);i=j+1;
  }
  return path;
}

export function mountVillage(s){
  const {g}=s;
  let area=clamp(Number(s.state.villageArea)||0,0,2), layout=villageLayout(area,s.state.teahouseStage||0);
  let hero=s.state.villagePos?.slice()||(area===2?HALL_ENTRY.slice():area===1?[0,400]:START.slice());
  let outside=s.state.outsideReturn?.slice()||[1020,-190],camera=hero.slice();
  let path=[],pending=null,direction=s.state.villageFacing||'North',mirrored=!!s.state.villageMirrored,stepDistance=0,ended=false,saving=false,changing=false,lastSize=null;
  let cameraBlend=area===0&&onDeck(...hero)?clamp(s.state.villageBridgeBlend||0,0,1):0,bridgeHeading=cameraBlend?Math.sign(s.state.villageBridgeHeading||-1):0;
  let interactions=[], hudNear=null, actionTarget=null, dirty=false, moveAt=0, lastCheckpoint=0, moving=false;
  const ground=new URL('./explore-media/village-ground.webp',import.meta.url).href;
  const deck=new URL('./explore-media/bridge-deck.webp',import.meta.url).href;
  const waterLight=new URL('./explore-media/river-light.webp',import.meta.url).href,riverSurface=createRiverSurface();
  const opts={signal:s.signal};
  const helpers={
    checkpoint(){return {villageArea:area,villagePos:hero.map(Math.round),outsideReturn:outside.map(Math.round),villageFacing:direction,villageMirrored:mirrored,villageBridgeBlend:cameraBlend,villageBridgeHeading:bridgeHeading};},
    canMove(x,y){return isWalkable(area,layout,x,y);}
  };
  s.checkpoint=helpers.checkpoint;
  s.stopWalk=()=>{path=[];pending=null;moving=false;};
  s.zoomBar.hidden=true;s.guide.hidden=true;
  const accessButton=s.button(s.actions,'다가가기',()=>{if(hudNear)routeContact(hudNear);});
  accessButton.className='xp-near';accessButton.hidden=true;
  const leaveButton=s.toolbar(area===0?'월드맵':'마을로',()=>{if(!s.paused){if(area===0)routeContact(layout.people.find(c=>c.kind==='exit'));else changeArea(0);}},126);
  const ambient=document.createElement('aside');ambient.className='xp-ambient xp-stroke xp-silk';ambient.hidden=true;s.root.append(ambient);
  let hovered=null;
  const labelOf=c=>c?.kind==='outside'?'마을로':c?.name==='???'?'낯선 여인':c?.name||'';
  function nextObjective(){
    const stage=s.state.teahouseStage||0,locallyDone=stage>=3;
    if(s.state.guangzongAssaultCleared)return [null,'광종 작전 완료'];
    if(!area)return [layout.people.find(c=>c.kind===(locallyDone?'exit':'hall')), !locallyDone?'기루에서 이야기를 듣기':!s.state.guangzongOrdersSeen?'마을 밖으로 나아가기':s.state.mainArmyJoined?'월드맵에서 광종성으로 이동':'월드맵에서 정악의 측면 진지로 이동'];
    if(area===1||locallyDone)return [layout.people.find(c=>c.kind==='outside'),locallyDone?'마을로 나가 돌다리 건너기':'마을로 돌아가 기루에 들어가기'];
    const merchant=stage===1;
    return [layout.people.find(c=>c.art===(merchant?'npc9':'npc8')),merchant?'운송 의뢰를 확인하기':'표시된 인물에게 말 걸기'];
  }
  function refresh(){
    title(s,'석교촌',['','객잔','기루'][area]);
    const [goal,text]=nextObjective();actionTarget=goal;
    s.brief(goal?'다음 이야기':'완료',goal?labelOf(goal):text,goal?text:'',goal?()=>routeContact(goal):null);
    const current=area===0?'월드맵':'마을로';
    paintButton(leaveButton,current,'plaque',126);
    hudNear=null;accessButton.hidden=true;hovered=null;
    s.tags.replaceChildren();
    const labelContacts=layout.people.filter(c=>['inn','hall','exit','outside','story'].includes(c.kind));
    interactions=labelContacts.map(c=>{
      const b=s.button(s.tags,labelOf(c),()=>routeContact(c));venueSign(b,c,c===goal);return {c,b};
    });
  }
  function changeArea(next){
    area=next;layout=villageLayout(area,s.state.teahouseStage||0);
    hero=next===0?outside.slice():next===2?HALL_ENTRY.slice():[0,400];camera=hero.slice();path=[];pending=null;cameraBlend=0;bridgeHeading=0;dirty=false;
    refresh();void s.commit(helpers.checkpoint());
  }
  async function chest(c){
    if(!s.state.seolaJoined){s.dialog('한진우',['상자에 자물쇠가 걸려 있다.']);return;}
    const opened=s.state.chests||0;
    if(opened&(1<<c.index)){s.toast('이미 열어 본 상자입니다.');return;}
    if(changing)return;
    changing=true;
    const loot=D.equipment.find(i=>i.id===LOOT[c.index]);
    const ok=await s.commit({...helpers.checkpoint(),chests:opened|(1<<c.index),supplyItems:[...(s.state.supplyItems||[3,4,11,11,11]),loot.id]});
    changing=false;
    if(ok&&!ended)s.dialog('한진우',['설아가 자물쇠를 풀었다.\n'+loot.name+' 획득!\n'+loot.description+'\n군수물품에서 장착할 수 있다.']);
  }
  function interact(c){
    if(!c||s.paused||s.leaving||changing||ended)return;
    path=[];pending=null;moving=false;
    if(c.kind==='inn'||c.kind==='hall'){outside=hero.slice();changeArea(c.kind==='inn'?1:2);return;}
    if(c.kind==='outside'){changeArea(0);return;}
    if(c.kind==='exit'){
      const next=(s.state.teahouseStage||0)>=3&&!s.state.guangzongOrdersSeen?ORDERS:WORLD;
      void s.travel(next,{...helpers.checkpoint(),mapNode:1});return;
    }
    if(c.kind==='story'){void s.travel(TEA,helpers.checkpoint());return;}
    if(c.kind==='chest'){void chest(c);return;}
    s.dialog(c.name,c.lines);
  }
  function route(target,c=null){
    if(!target||s.paused||changing||s.leaving||ended)return;
    const next=villagePath(area,layout,hero,target,c);
    if(next===null){s.toast('그곳으로는 갈 수 없습니다.');return;}
    path=next;pending=c;if(!path.length&&pending)interact(pending);
  }
  function routeContact(c){if(c)route(pos(c),c);}
  function soundStep(){
    const [x,y]=hero;let surface='Wood';
    if(!area){
      const plaza=Math.max(Math.abs(x+25)-475,Math.abs(y+175)-248);
      if(onDeck(x,y)||plaza<8||Math.max(Math.abs(x+1210)-445,Math.abs(y+354)-75)<8||Math.max(Math.abs(x-1110)-385,Math.abs(y+255)-180)<8)surface='Stone';
      else surface=(Math.abs(x)<175||Math.abs(y+180)<130)?'Dirt':'Grass';
    }
    s.ctx.sound('/Game/ThreeKingdoms/Audio/TerrainFootsteps/S_'+surface+(Math.floor(stepDistance/49)%4+1));
  }
  function advance(dx,dy){
    const delta=Math.hypot(dx,dy);if(delta<.001)return;
    if(Math.abs(dx)>Math.abs(dy)*1.2){direction='Side';mirrored=dx>0;}else{direction=dy>0?'Front':'North';mirrored=false;}
    const before=Math.floor(stepDistance/49);stepDistance+=delta;hero[0]+=dx;hero[1]+=dy;
    if(Math.floor(stepDistance/49)>before)soundStep();
    dirty=true;moveAt=s.time;moving=true;
  }
  function updateMovement(dt){
    moving=false;if(!dt||changing)return;
    let dx=Number(s.keys.has('d')||s.keys.has('arrowright'))-Number(s.keys.has('a')||s.keys.has('arrowleft'));
    let dy=Number(s.keys.has('s')||s.keys.has('arrowdown'))-Number(s.keys.has('w')||s.keys.has('arrowup'));
    const speed=area===2?162:245;
    if(dx||dy){
      path=[];pending=null;const amount=Math.hypot(dx,dy);dx=dx*speed*dt/amount;dy=dy*speed*dt/amount;
      if(helpers.canMove(hero[0]+dx,hero[1]+dy))advance(dx,dy);
      else if(dx&&helpers.canMove(hero[0]+dx,hero[1]))advance(dx,0);else if(dy&&helpers.canMove(hero[0],hero[1]+dy))advance(0,dy);
    }else{
      let distance=speed*dt;
      while(path.length&&distance>.001){
        const [px,py]=path[0],total=dist(hero,path[0]);
        if(total<.01){path.shift();continue;}
        const step=Math.min(total,distance);
        advance((px-hero[0])*step/total,(py-hero[1])*step/total);distance-=step;
        if(total<=step+.001)path.shift();
      }
      if(!path.length&&pending){const c=pending;pending=null;interact(c);}
    }
    if(dirty&&!moving&&!s.leaving&&!s.paused&&!saving&&s.time-moveAt>.4&&s.time-lastCheckpoint>.7){
      dirty=false;saving=true;lastCheckpoint=s.time;void s.commit(helpers.checkpoint()).finally(()=>saving=false);
    }
  }
  function basis(){
    const w=s.width,h=s.height;
    if(area===2){
      const scale=Math.min(w/1600,h/800);
      return {cX:w/2,cY:h/2,ox:800,oy:400,kx:scale,ky:scale,k:0};
    }
    if(area===1){
      const scale=Math.min(w/1870,h/1310);
      return {cX:w/2,cY:h*.53,ox:0,oy:-20,kx:scale,ky:scale*.84,k:0};
    }
    const scale=Math.max(w/2350,h/1430);
    const angle=bridgeHeading>0?Math.PI*smooth(0,1,cameraBlend):0;
    return {cX:w/2,cY:h*(.56+cameraBlend*.17),ox:camera[0],oy:camera[1],kx:scale*(1+cameraBlend*.34),ky:scale*(.766-cameraBlend*.16),k:.00009+cameraBlend*.00072,cos:Math.cos(angle),sin:Math.sin(angle)};
  }
  function project(p,x,y){
    const cos=p.cos??1,sin=p.sin||0,wx=x-p.ox,wy=y-p.oy,dy=wy*cos-wx*sin,den=1-dy*p.k;
    if(den<.04)return [-99999,99999,0];
    return [p.cX+(wx*cos+wy*sin)*p.kx/den,p.cY+dy*p.ky/den,1/den];
  }
  function inverse(p,x,y){
    const sy=y-p.cY, divisor=p.ky+sy*p.k;
    if(divisor<.005)return null;
    const dy=sy/divisor,dx=(x-p.cX)*(1-dy*p.k)/p.kx,cos=p.cos??1,sin=p.sin||0;
    return [p.ox+dx*cos-dy*sin,p.oy+dy*cos+dx*sin];
  }
  function drawFloor(im,bounds,p,rowHeight,bridge=false){
    if(!im)return;
    const [left,top,ww,hh]=bounds;
    const bottom=s.height+(bridge?120:0);
    // Turning on the way back uses the same projected ground and sprite positions.
    if(p.cos<.9999){
      const row=bridge?5:8;
      for(let sy=0;sy<bottom;sy+=row){
        const mid=sy+row/2,anchor=inverse(p,p.cX,mid);
        if(!anchor)continue;
        const z=1+(mid-p.cY)*p.k/p.ky;
        const a=p.kx*z*p.cos,c=p.kx*z*p.sin,b=-p.ky*z*z*p.sin,d=p.ky*z*z*p.cos;
        const yoff=bridge?92*Math.sin(Math.PI*clamp((anchor[1]-610)/1880,0,1))**2*p.kx*.5*z:0;
        g.save();g.beginPath();g.rect(0,sy-yoff,s.width,row+1);g.clip();
        g.transform(a,b,c,d,p.cX-a*anchor[0]-c*anchor[1],mid-yoff-b*anchor[0]-d*anchor[1]);g.drawImage(im,left,top,ww,hh);g.restore();
      }
      return;
    }
    for(let sy=0;sy<bottom;sy+=rowHeight){
      const a=inverse(p,0,sy),b=inverse(p,0,sy+rowHeight);
      if(!a||!b||b[1]<=top||a[1]>=top+hh)continue;
      const y0=clamp(a[1],top,top+hh),y1=clamp(b[1],top,top+hh);if(y1<=y0)continue;
      const p0=project(p,left,y0),p1=project(p,left+ww,y1);
      const yoff=bridge?92*Math.sin((y0-610)/1880*Math.PI)**2*p.kx*.50*p0[2]:0;
      g.drawImage(im,0,(y0-top)*im.height/hh,im.width,Math.max(.03,(y1-y0)*im.height/hh),p0[0],p0[1]-yoff,Math.max(1,p1[0]-p0[0]),p1[1]-p0[1]+1.15);
    }
  }
  function beam(p,x,y0,y1,high,light){
    const a=project(p,x,y0),b=project(p,x,y1);
    if(!a[2]||!b[2]||Math.min(a[1],b[1])>s.height+130||Math.max(a[1],b[1])< -40)return;
    const v0=92*Math.sin((y0-610)/1880*Math.PI)**2,v1=92*Math.sin((y1-610)/1880*Math.PI)**2;
    const ay=a[1]-(high+v0*.50)*p.kx*a[2],by=b[1]-(high+v1*.5)*p.kx*b[2];
    g.strokeStyle=light;g.lineWidth=Math.max(1,p.kx*a[2]*(high?8:20));g.beginPath();g.moveTo(a[0],ay);g.lineTo(b[0],by);g.stroke();
  }
  function bridge(p){
    drawFloor(s.getImage(deck),[-172,610,344,1880],p,3,true);
    for(let i=0;i<28;i++){
      const y=610+i*(1880/28),end=610+(i+1)*(1880/28);
      for(const x of [-155,155]){
        beam(p,x,y,end,4,'#464535');beam(p,x,y,end,20,'#817c61');
        if(i%3===0){
          const [sx,sy,z]=project(p,x,y);if(!z)continue;
          const wh=Math.max(1,p.kx*z*20),rise=92*Math.sin((y-610)*Math.PI/1880)**2*p.kx*.5*z;
          g.fillStyle='#585747';g.fillRect(sx-wh/2,sy-rise-wh*1.65,wh,wh*1.68);g.fillStyle='#a39779';g.fillRect(sx-wh*.6,sy-rise-wh*1.8,wh*1.2,wh*.34);
        }
      }
    }
  }
  function drawTerrain(p){
    const {width:w,height:h}=s;
    if(area===2){
      g.fillStyle='#211a16';g.fillRect(0,0,w,h);
      const img=s.image(D.sprites.evening.key),a=project(p,0,0);if(img)g.drawImage(img,a[0],a[1],1600*p.kx,800*p.ky);return;
    }
    if(area===1){
      g.fillStyle='#271f1a';g.fillRect(0,0,w,h);
      const a=project(p,-950,-700),im=s.image(D.sprites.woodFloor.key);
      if(im){const [u,v,iw,ih]=D.sprites.woodFloor.uv;
        for(let y=-700;y<700;y+=400)for(let x=-950;x<950;x+=400){const [sx,sy]=project(p,x,y);g.drawImage(im,u*im.width,v*im.height,iw*im.width,ih*im.height,sx,sy,400*p.kx+1,400*p.ky+1);}
      }return;
    }
    g.fillStyle='#a8b5af';g.fillRect(0,0,w,h);
    if(cameraBlend>.005){
      const sky=s.image(D.sprites.mountains.key);
      if(sky){const crop=bridgeHeading>0?sky.width*.27:0;g.drawImage(sky,crop,0,sky.width-crop,sky.height*.72,0,-h*.12,w,h*.78);}
    }
    drawFloor(s.getImage(ground),[-2750,-2350,5500,5750],p,cameraBlend>.06?4:7);
    if(camera[1]>-900){const lights=riverSurface(s.getImage(waterLight),s.time);drawFloor(lights,RIVER_BOUNDS,p,cameraBlend>.06?4:7);}
    bridge(p);
  }
  let picks=[];
  function drawThings(p){
    const all=[];
    for(const [x,y,name,width] of layout.props)all.push({x,y,name,width,shadow:true});
    if(!area){for(const [x,y,name,height] of D.plants)all.push({x,y,name,height,shadow:true});}
    for(const c of layout.people){
      const breath=c.art==='npc8'?[0,1,2,1][Math.floor(s.time/.75)%4]:0;
      if(c.art)all.push({x:c.x,y:c.y,name:breath?'npc8Breath'+breath:c.art,height:c.kind==='chest'?84:area===2?(breath?122*997/987:122):150,c});
    }
    const n=direction==='Side'?10:8,frame=Math.floor((stepDistance%98)/98*n)%n;
    const facing=p.cos<0&&direction!=='Side'?(direction==='North'?'Front':'North'):direction;
    all.push({x:hero[0],y:hero[1],name:moving?'run'+facing+frame:'idle'+facing,height:area===2?145:172,player:true});
    all.sort((a,b)=>(a.y-b.y)*(p.cos??1)-(a.x-b.x)*(p.sin||0));
    picks=[];
    for(const obj of all){
      const sp=D.sprites[obj.name];if(!sp)continue;
      const [sx,sy,z]=project(p,obj.x,obj.y);if(z<=0)continue;
      if(obj.shadow&&cameraBlend>.03&&z>1.65&&sy>s.height*.92)continue;
      const h=(obj.height||obj.width/sp.aspect)*p.kx*z;
      if(sx+h*sp.aspect<0||sx-h*sp.aspect>s.width||sy< -10||sy-h>s.height)continue;
      let foot=sy;
      if(obj.player&&!area&&onDeck(obj.x,obj.y))foot-=92*Math.sin((obj.y-610)/1880*Math.PI)**2*p.kx*.5*z;
      if(obj.shadow||obj.player||obj.c){g.fillStyle='#221a1340';g.beginPath();g.ellipse(sx,foot-1,Math.max(2,Math.min(obj.width*p.kx*z*.38||h*.2,h*.48)),Math.max(1,h*.044),0,0,Math.PI*2);g.fill();}
      s.sprite(obj.name,sx,foot,h,obj.player&&mirrored);
      if(obj.c){
        picks.push({c:obj.c,x:sx,y:foot,w:Math.max(28,h*sp.aspect),h:Math.max(25,h)});
      }
    }
    if(cameraBlend>.05&&!area&&bridgeHeading<0){
      const lx=s.width*.143,ly=s.height*.045,reach=Math.hypot(s.width,s.height)*.75;
      const glow=g.createRadialGradient(lx,ly,0,lx,ly,s.width*.57);glow.addColorStop(0,'rgba(255,222,147,'+(cameraBlend*.26)+')');glow.addColorStop(.42,'rgba(248,194,97,'+(cameraBlend*.10)+')');glow.addColorStop(1,'rgba(255,218,133,0)');
      g.fillStyle=glow;g.fillRect(0,0,s.width,s.height);
      const shaft=g.createRadialGradient(lx,ly,0,lx,ly,reach);shaft.addColorStop(0,'rgba(255,231,161,'+(.12*cameraBlend)+')');shaft.addColorStop(1,'rgba(255,231,161,0)');g.fillStyle=shaft;
      for(const angle of [.23,.36,.74]){g.beginPath();g.moveTo(lx,ly);g.lineTo(lx+reach*Math.cos(angle),ly+reach*Math.sin(angle));g.lineTo(lx+reach*Math.cos(angle+.06),ly+reach*Math.sin(angle+.06));g.fill();}
      for(let i=0;i<15;i++){const t=s.time*(.11+i%4*.02)+i*2.39;g.fillStyle='rgba(255,230,164,'+(.20*(.5+.5*Math.sin(t))*cameraBlend)+')';g.beginPath();g.arc(((i*.173+t*.015)%1)*s.width,(.25+((i*.19-t*.016)%1+1)%1*.72)*s.height,1.3*(s.height/600),0,Math.PI*2);g.fill();}
    }
    if(s.state.seolaJoined&&!area){g.fillStyle='rgba(137,58,26,.10)';g.fillRect(0,0,s.width,s.height);}
    if(path.length){
      const [x,y,z]=project(p,...path.at(-1));if(z&&y>50&&y<s.height-16){const u=s.unit;g.strokeStyle='#d9b77b';g.lineWidth=Math.max(1,1.5*u);g.beginPath();g.moveTo(x-8*u,y);g.lineTo(x,y-5*u);g.lineTo(x+8*u,y);g.lineTo(x,y+5*u);g.closePath();g.stroke();}
    }
    let targetVisible=false;
    for(const {c,b} of interactions){
      const [x,foot,z]=project(p,c.x,c.y),u=s.unit,exit=c.kind==='outside'||c.kind==='exit',door=c.kind==='hall'||c.kind==='inn';
      const hh=43*u,toolbar=(s.touch?80:78)*u;
      let y=foot-hh-12*u-(exit?0:(area===2?122:180)*p.kx*z);
      if(door&&y<toolbar&&foot>toolbar)y=Math.max(toolbar,foot-hh);
      b.hidden=z<=0||x<16*u||x>s.width-16*u||y<toolbar||y+hh>s.height-6*u||c.kind==='exit'&&cameraBlend>.1||c.kind==='story'&&c!==actionTarget&&c!==hovered;
      if(!b.hidden){const margin=b.offsetWidth/2+8*u;b.style.left=clamp(x,margin,s.width-margin)+'px';b.style.top=y+'px';if(c===actionTarget)targetVisible=true;}
    }
    if(s.compass&&actionTarget){
      const [x,y,z]=project(p,actionTarget.x,actionTarget.y);const angle=targetVisible?0:z?Math.atan2(y-s.height*.5,x-s.width*.5):Math.PI*.5;
      s.compass.style.transform='rotate('+angle+'rad)';
    }
    const passers=layout.people.filter(c=>c.kind==='person'&&c.lines.length),person=passers[Math.floor(s.time/8)%passers.length];
    const show=person&&s.time%8<3.8&&!s.paused&&dist(hero,pos(person))<(area===2?295:950);
    if(show){
      const [sx,foot,z]=project(p,person.x,person.y),sy=foot-155*p.kx*z;
      ambient.hidden=z<=0||sx<0||sx>s.width||sy<65*s.unit||sy>s.height;
      if(!ambient.hidden){
        if(ambient.dataset.speaker!==person.name){ambient.dataset.speaker=person.name;ambient.replaceChildren(textNode('xp-speaker xp-stroke',person.name,'strong'),textNode('xp-speech-body',person.lines[0],'p'),textNode('xp-tail',''));}
        const half=ambient.offsetWidth*.5+8,hh=ambient.offsetHeight;
        ambient.style.left=clamp(sx,half,s.width-half)+'px';ambient.style.top=clamp(sy-13*s.unit,hh+67*s.unit,s.height-133*s.unit)+'px';
      }
    }else ambient.hidden=true;
    if(hudNear){
      const b=picks.find(v=>v.c===hudNear);
      if(b){accessButton.style.left=b.x+'px';accessButton.style.top=(b.y+2)+'px';accessButton.style.width=Math.max(36,b.w)+'px';accessButton.style.height=Math.max(38,b.h)+'px';}
    }
  }
  function tap(x,y){
    if(s.paused||s.leaving||changing)return;
    for(let i=picks.length-1;i>=0;i--){
      const pick=picks[i];
      if(Math.abs(x-pick.x)<pick.w*.53&&y>=pick.y-pick.h-5&&y<=pick.y+8){routeContact(pick.c);return;}
    }
    const point=inverse(basis(),x,y);if(point)route(point);
  }
  let down=null;
  s.canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const a=s.canvas.getBoundingClientRect(),x=e.clientX-a.left,y=e.clientY-a.top;
    hovered=picks.findLast?.(v=>Math.abs(x-v.x)<=v.w*.53&&y>=v.y-v.h&&y<=v.y+8)?.c;
  },opts);
  s.canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY,e.pointerId];s.canvas.setPointerCapture(e.pointerId);},{signal:s.signal});
  s.canvas.addEventListener('pointerup',e=>{if(down&&down[2]===e.pointerId&&dist(down,[e.clientX,e.clientY])<20){const a=s.canvas.getBoundingClientRect();tap(e.clientX-a.left,e.clientY-a.top);}down=null;},opts);
  s.canvas.addEventListener('pointercancel',()=>down=null,opts);
  function suspend(){
    down=null;s.keys.clear();
    if(!s.leaving&&!changing&&!ended)void s.commit(helpers.checkpoint());
  }
  window.addEventListener('pagehide',suspend,opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();},opts);
  window.addEventListener('orientationchange',suspend,opts);
  screen.orientation?.addEventListener?.('change',suspend,opts);
  refresh();
  return {frame(dt){
    updateMovement(dt);
    const crossing=area===0&&onDeck(hero[0],hero[1]);
    const heading=moving&&direction!=='Side'?(direction==='North'?-1:1):0;
    if(!cameraBlend&&heading)bridgeHeading=heading;
    const blend=crossing&&bridgeHeading&&(!heading||heading===bridgeHeading)?smooth(625,1100,hero[1])*(1-smooth(2120,2480,hero[1])):0;
    const turnRate=bridgeHeading>0 ? .85 : 1.6;
    cameraBlend+=clamp(blend-cameraBlend,-dt*turnRate,dt*turnRate);
    if(!crossing&&!cameraBlend)bridgeHeading=0;
    const factor=lastSize?1-Math.exp(-dt*7):1;
    const target=[clamp(hero[0],-1070,1070),clamp(hero[1],-1040,2510)];
    camera[0]+=(target[0]-camera[0])*factor;camera[1]+=(target[1]-camera[1])*factor;
    lastSize=s.width;
    const p=basis();drawTerrain(p);drawThings(p);
    let closest=null,best=area===2?108:180;
    for(const c of layout.people){const distance=dist(hero,pos(c));if(distance<best){closest=c;best=distance;}}
    if(closest!==hudNear){hudNear=closest;accessButton.hidden=!closest?.art;if(closest?.art)accessButton.textContent=closest.kind==='chest'?'상자 열기':closest.name+' · 대화';}
  },interact(){if(hudNear)interact(hudNear);else if(actionTarget)routeContact(actionTarget);},escape:s.stopWalk,dispose(){ended=true;path=[];pending=null;}};
}
