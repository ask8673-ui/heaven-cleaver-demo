import {commandGlyphs,elementPixels} from './battle-symbols.js?v=89902f8008e94c';

const atlas='/Game/ThreeKingdoms/CommandRing/T_CommandIconsPixel';
const heart='/Game/ThreeKingdoms/CommandRing/T_RestHeart';
const elements=['#ef7849','#83d4bd','#cabaed','#abdd89','#cead72','#bccada'];
function tiny(size,paint){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.className='bt-pixel-symbol';canvas.ariaHidden='true';
 paint(canvas.getContext('2d'));return canvas;
}
export function commandImage(ctx,icon){
 if(typeof icon==='number'&&icon>=9&&icon<=14){
  const ix=icon-9,pattern=elementPixels[ix],hue=elements[ix];return tiny(18,g=>{
   for(let i=0;i<pattern.length;i++){const v=+pattern[i];if(!v)continue;
    g.fillStyle=['','#302c27',hue,hue,'#fff0ce'][v];g.fillRect(i%16+1,Math.floor(i/16)+1,1,1);
    if(v===2){g.fillStyle='#0005';g.fillRect(i%16+1,Math.floor(i/16)+1,1,1);}
   }
  });
 }
 if(commandGlyphs[icon])return tiny(25,g=>{
  const rows=commandGlyphs[icon];for(const offset of [1,0]){g.fillStyle=offset?'#241b15':'#f4deb0';
   rows.forEach((row,y)=>{for(let x=0;x<24;x++)if(row&(1<<x))g.fillRect(x+offset,y+offset,1,1);});}
 });
 const el=document.createElement('span');el.ariaHidden='true';
 if(typeof icon==='number'&&icon<9){el.className='bt-icon';el.style.backgroundImage='url("'+ctx.asset(icon===4?heart:atlas)+'")';
  if(icon===4)el.style.backgroundSize='100% 100%';else el.style.backgroundPosition=((icon%3)*50)+'% '+(Math.floor(icon/3)*50)+'%';
 }else {el.className='bt-glyph';el.textContent=icon;}
 return el;
}
export function nextInQueue(b,count=5){
 const valid=b.units.filter(v=>v.hp>0&&!v.structure&&!v.sleeping&&!(b.type==='siege'&&v.id===4&&b.round<=5));
 const points=new Map(valid.map(v=>[v.id,v.initiative])),out=[b.units[b.active]];let active=out[0];
 while(out.length<count&&valid.length){
  if(points.has(active.id))points.set(active.id,Math.max(0,points.get(active.id)-100));
  const time=Math.max(0,Math.min(...valid.map(v=>Math.ceil((100-points.get(v.id))/Math.max(1,v.speed)))));
  for(const v of valid)points.set(v.id,points.get(v.id)+time*v.speed);
  active=valid.reduce((a,v)=>points.get(v.id)>points.get(a.id)?v:a);out.push(active);
 }
 return out;
}
export const skillSchool={Fire:0,GrandFire:0,Wind:1,Thunder:2,Heal:3,GreaterHeal:3,Renewal:3,Strategy:4};
export const schoolNames=['화공','풍공','뇌공','회복','지공'];
export function costLine(s){return ['TP '+s.tp,s.hp?'HP '+s.hp:'',s.mp?'MP '+s.mp:'',s.reach&&s.reach<100?'사거리 '+s.reach:s.reach>=100?'전장 전체':''].filter(Boolean).join(' · ');}
export function previewCost(u,s){const reserve=Math.min(u.qi,s.tp);return '행동 TP '+u.tp+' → '+Math.max(0,u.tp-s.tp+reserve)+'  /  영력 '+u.qi+' → '+(u.qi-reserve)+'\nHP '+u.hp+' → '+(u.hp-s.hp)+'  /  MP '+u.mp+' → '+(u.mp-s.mp);}
