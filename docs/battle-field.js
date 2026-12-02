import {frames} from './battle-frames.js?v=89902f8008e94c';
import {siegeProps} from './battle-data.js?v=89902f8008e94c';
import {mapProps} from './battle-props.js?v=89902f8008e94c';


export const BASE='/Game/ThreeKingdoms/';
const B=BASE+'ChapterZero/Battle/';
const FLAG=BASE+'Environment/FlagV2/T_';
const FLANK=BASE+'Environment/BattleMaps20261115/Jeongak/T_';
const SIEGE=B+'GuangzongAssault/SiegeV1/T_';
const MOTION=B+'GuangzongAssault/MotionV1/T_';
const names=['Han','Veteran','Commander','Soldier','Liu','Guan','Zhang','Sword','Archer','Shield'];
const assaultNames=['ZhangLiang','DongZhuo','CaoCao','ImperialCaptain','ImperialSpear','ImperialShield','ImperialArcher'];
export function actorFrame(u,t,motion) {
 const group=u.face===0?2:u.face===2?1:0;
 let flip=u.face===3, pose=u.guarding?4:Math.sin(t*.002+u.id)>.62?1:0;
 if(motion?.kind==='walk')pose=[2,0,3,0][Math.floor(t/110)%4];
 if(motion?.kind==='strike')pose=motion.frac<.28?5:motion.frac<.65?6:8;
 if(motion?.kind==='hurt')pose=9;
 if(u.art<10){
  if(u.art===1&&pose===1&&group!==1)pose=2;
  if(u.art===2&&group===0&&pose===3)pose=8;
  return [B+'EmbersStyle/T_'+names[u.art],group*10+pose,flip];
 }
 if(u.art===10)return [BASE+'ChapterZero/Escort/T_CartPuller_Concept_v1',-1,u.face===1];
 if(u.art===11){
  const view=['Up','Right','Down','Left'][u.face];
  const prefix=BASE+'ChapterZero/Escort/T_Ling_';
  if(motion?.kind==='strike')return [prefix+'Attack_'+view+(motion.frac<.55?'_Draw':'_Release'),-1,false];
  return [prefix+'Idle_'+view,-1,false];
 }
 if(u.art===12){
  if(motion?.kind==='strike')return [B+'Seola/T_SeolaTwinAttack',group*6+Math.min(5,Math.floor(motion.frac*6)),flip];
  if(!motion)return [B+'Seola/T_SeolaIdleGrounded',group*3+Math.floor(t/500)%3,flip];
  return [B+'Seola/T_SeolaBattleV2',group*10+pose,flip];
 }
 if(u.art<=19)return [MOTION+assaultNames[u.art-13]+'_Core',group*10+pose,flip];
 return [SIEGE+({20:'RitualPillar',21:'WallBreach',22:'GateClosed'})[u.art],-1,false];
}
function props(b){
 if(b.type==='siege')return siegeProps.filter(r=>r[0]!=='RitualPillar').map(([n,x,y,w,z])=>({n,x,y,w:w/120,z:z/146,base:SIEGE}));
 return (mapProps[b.type]||[]).map(([n,x,y,h])=>({n,x,y,h:h/137,base:['BreachGate','CommandPavilion','SignalGong','FieldStandard','ArrowStand','GrainCart','GrainAwning','SplinterRack','GateDebris','CommandMat','SignalApron','GrainSpill'].includes(n)?FLANK:FLAG}));
}
export function createField(ctx,b,canvas){
 const g=canvas.getContext('2d',{alpha:false});const images=new Map(),outlines=new WeakMap(),patterns=new Map(),art=props(b);
 let w=0,h=0,sx=60,sy=46,dpr=1,zoom=1;
 const touchUI=matchMedia('(pointer:coarse)'),start=b.units[b.active];let anchorX=.5,anchorY=.51;let cx=start.x,cy=start.y,fx=cx,fy=cy;
 function image(path){
  if(!images.has(path)){const url=ctx.asset(path);if(!url)return null;const img=new Image();images.set(path,img);img.src=url;}
  const img=images.get(path);return img.complete&&img.naturalWidth?img:null;
 }
 function size(){
  const box=canvas.getBoundingClientRect();w=box.width;h=box.height;dpr=Math.min(devicePixelRatio||1,2);
  const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const touch=touchUI.matches||w<650;
  sx=Math.max(36,Math.min(w/(w<650?10:touch?14.5:17),h/(touch?6.8:9.1)))*zoom;sy=sx*(touch?.78:.88);
  anchorY=touch?.51:.465;if(touch)anchorX=.5;
 }
 function screen(x,y){return [(x-cx)*sx+w*anchorX,(y-cy)*sy+h*anchorY];}
 function cell(x,y){return {x:Math.round((x-w*anchorX)/sx+cx),y:Math.round((y-h*anchorY)/sy+cy)};}
 function pan(dx,dy){cx=fx=Math.max(b.bounds[0]-1,Math.min(b.bounds[2]+1,cx-dx/sx));cy=fy=Math.max(b.bounds[1]-1,Math.min(b.bounds[3]+1,cy-dy/sy));}
 function center(u,instant=false){if(!touchUI.matches&&w>=650)anchorX=u.face===3?.615:.385;fx=u.x;fy=u.y;if(instant){cx=fx;cy=fy;}}
 function setZoom(value){zoom=Math.max(.58,Math.min(1.8,value));size();}
 function put(img,x,y,wid,hei){if(img)g.drawImage(img,x,y,wid,hei);}
 function fillTex(name,color,left,top,right,bottom){
  const path=FLAG+name,img=image(path);g.fillStyle=color;
  if(img){let pat=patterns.get(path);if(!pat){pat=g.createPattern(img,'repeat');patterns.set(path,pat);}
   const origin=screen(0,0);pat.setTransform(new DOMMatrix().translate(origin[0],origin[1]).scale(sx*4.8/img.width,sy*4.8/img.height));g.fillStyle=pat;}
  g.fillRect(left,top,right-left,bottom-top);
 }
 const groundBounds={flag:[0,0,32,27],enc:[-1,2,55,42],escort:[-1,1,55,43],flank:[-2,-2,35,30],siege:[-2,-1,66,50]};
 const ground=new Image();ground.src=new URL('./explore-media/battle-ground-'+b.type+'.webp',import.meta.url).href;
 function terrain(){
  const [l,t,r,z]=groundBounds[b.type],p=screen(l,t),end=screen(r,z);
  if(!ground.complete||!ground.naturalWidth||p[0]>0||p[1]>0||end[0]<w||end[1]<h)fillTex('EarthPacked','#795c39',0,0,w,h);
  if(ground.complete&&ground.naturalWidth)g.drawImage(ground,p[0],p[1],end[0]-p[0],end[1]-p[1]);
 }
 function tile(x,y,color){const [px,py]=screen(x,y);g.fillStyle=color;g.fillRect(px-sx*.488,py-sy*.488,sx*.976,sy*.976);}
 function prop(p){
  if(b.type==='siege'&&(p.n==='GateClosed'&&b.gateOpen||p.n==='WallBreach'&&b.breachOpen))return;
  const img=image(p.base+p.n);if(!img)return;const [x,y]=screen(p.x,p.y);
  const hei=p.h!=null?p.h*sx:(p.w*sx*img.height/img.width),wid=p.w!=null?p.w*sx:hei*img.width/img.height;
  if(x+wid<0||x-wid>w||y+hei<0||y-hei>h)return;
  put(img,x-wid*.5,y-hei-(p.z||0)*sy,wid,hei);
 }
 function unit(u,t,visual){
  if(u.art>=21)return;
  const a=visual.motion?.[u.id],frac=a?Math.min(1,(t-a.start)/a.duration):1,motion=frac<1?{kind:a.kind,frac}:null;
  const x=u.x+(motion?.kind==='walk'?(a.x-u.x)*(1-frac):0),y=u.y+(motion?.kind==='walk'?(a.y-u.y)*(1-frac):0);
  const [px,py]=screen(x,y);if(px<-sx*2||px>w+sx*2||py<-sy*2||py>h+sy*3)return;
  g.fillStyle='rgba(39,29,16,.44)';g.beginPath();g.ellipse(px,py+sy*.25,sx*.29,sy*.10,0,0,Math.PI*2);g.fill();

  const [id,index,flip]=actorFrame(u,t,motion),img=image(id);let top=py-sy*.9;
  if(img){
   let tx=0,ty=0,tw=img.width,th=img.height,fx=.5,fy=1,height;
   const table=frames[id],f=table?.frames[index];
   if(f){const [x,y,w,h,footX,footY,ppu]=f;fx=(footX-x)/w;fy=(footY-y)/h;
    tx=x/table.size[0]*img.width;ty=y/table.size[1]*img.height;tw=w/table.size[0]*img.width;th=h/table.size[1]*img.height;
    height=h/Math.max(1,ppu)*sx/63;
   }else height=sx*(u.art===10?1.25:u.art===20?1.7:1.03);
   const width=height*tw/th;g.save();g.translate(px,py+sy*.32);if(flip)g.scale(-1,1);
   if(motion?.kind==='hurt')g.rotate((u.face===3?-1:1)*Math.sin(frac*Math.PI)*.11);
   g.imageSmoothingEnabled=false;
   if(u.id===b.active&&!motion){
    const shift=Math.max(1,Math.round(sx*.025));const cache=outlines.get(img)||new Map();outlines.set(img,cache);
    const k=tx+','+ty+','+tw+','+th;let outline=cache.get(k);
    if(!outline){outline=document.createElement('canvas');outline.width=Math.ceil(tw);outline.height=Math.ceil(th);const og=outline.getContext('2d');
     og.drawImage(img,tx,ty,tw,th,0,0,outline.width,outline.height);og.globalCompositeOperation='source-in';og.fillStyle='#f13950';og.fillRect(0,0,outline.width,outline.height);cache.set(k,outline);}
    for(const [dx,dy] of [[-shift,0],[shift,0],[0,-shift],[0,shift]])g.drawImage(outline,-fx*width+dx,-fy*height+dy,width,height);
   }
   g.drawImage(img,tx,ty,tw,th,-fx*width,-fy*height,width,height);g.restore();
   top=py+sy*.32-fy*height;
  }
  if(u.name==='장량'||u.art===10||u.art===20){g.fillStyle='rgba(23,23,18,.83)';g.font='bold '+Math.max(10,sx*.15)+'px HeavenBody,sans-serif';g.textAlign='center';const ww=g.measureText(u.name).width+8;g.fillRect(px-ww/2,top-21,ww,15);g.fillStyle='#fff2cf';g.fillText(u.name,px,top-10);}
  const bar=Math.min(45,Math.max(19,sx*.56));g.fillStyle='#261c17';g.fillRect(px-bar/2-1,top-5,bar+2,4.4);g.fillStyle=u.enemy?'#ee907c':'#b9dfaf';g.fillRect(px-bar/2,top-4,bar*u.hp/u.maxHP,2.5);
 }
 function draw(now,visual){
  size();cx+=(fx-cx)*.20;cy+=(fy-cy)*.20;g.setTransform(dpr,0,0,dpr,0,0);g.imageSmoothingEnabled=true;terrain();
  for(const p of visual.moves?.values()||[]){const end=p.at(-1);tile(...end,'rgba(171,200,211,.41)');}
  for(const v of visual.targets||[])tile(v.x,v.y,'rgba(212,72,55,.43)');
  if(visual.path&&visual.targetCell)for(const [x,y] of visual.path)tile(x,y,'rgba(239,215,155,.24)');
  if(visual.targetCell)tile(visual.targetCell.x,visual.targetCell.y,'rgba(255,226,152,.50)');
  const actors=[...art.map(p=>({y:p.y,paint:()=>prop(p)})),...b.units.filter(u=>u.hp>0).map(u=>({y:u.y+.03,paint:()=>unit(u,now,visual)}))];
  actors.sort((a,b)=>a.y-b.y);for(const a of actors)a.paint();
  for(const hit of visual.hits){const a=(now-hit.time)/850;if(a<0||a>1)continue;
   const [x,y]=screen(hit.x,hit.y),origin=screen(hit.from.x,hit.from.y);g.save();
   if(hit.bow&&a<.20){g.strokeStyle='#f6dda2';g.lineWidth=2;g.beginPath();const k=a/.2;const px=origin[0]+(x-origin[0])*k,py=origin[1]+(y-origin[1])*k-sy*.35;g.moveTo(px,py);g.lineTo(px-(x-origin[0])*.13,py-(y-origin[1])*.13);g.stroke();}
   if(a<.28){g.strokeStyle=hit.crit?'#fff7cc':'#edd6a4';g.lineWidth=hit.crit?3:1.5;g.globalAlpha=1-a/.28;g.beginPath();const sign=origin[0]<x?1:-1;g.moveTo(x-sx*.35*sign,y);g.lineTo(x+sx*.44*sign,y-sy*.82);g.stroke();}
   g.globalAlpha=Math.max(0,1-a*a);g.textAlign='center';g.font='bold '+Math.round(Math.max(15,sx*(hit.crit?.41:.31)))+'px HeavenBrush,serif';g.lineWidth=3;g.strokeStyle='#291a15';g.fillStyle=hit.crit?'#ffdf8c':'#fff4d8';const label=String(hit.text);
   const hy=y-sy*(.64+.6*a);g.strokeText(label,x,hy);g.fillText(label,x,hy);g.restore();
  }
 }
 return {draw,screen,cell,pan,center,setZoom,get zoom(){return zoom},size};
}
