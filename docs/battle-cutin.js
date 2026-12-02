// Eye crops, timing and ink rectangles from BattleImpactPresentation, EncirclementUltimate and CombatImpactInk.
const han='/Game/ThreeKingdoms/ChapterZero/Battle/T_HanEyeCutin';
const ling='/Game/ThreeKingdoms/ChapterZero/Battle/T_LingEyeCutin';
const liu='/Game/ThreeKingdoms/Chapter99/T_LiuDragonEyeCutin';
const brothers='/Game/ThreeKingdoms/ChapterZero/Encirclement/T_BrotherEyes';
const thunder='/Game/ThreeKingdoms/CombatVFX/HuangThunderV1/T_ZhangLiangEye';
const critical='/Game/ThreeKingdoms/ChapterZero/UI/CombatImpactInk/T_CombatImpactInk';
const letter={
  han:'/Game/ThreeKingdoms/ChapterZero/UI/HanCalligraphy20261114/T_ChainCalligraphy',
  ling:'/Game/ThreeKingdoms/ChapterZero/UI/LingCalligraphy20261129/T_VolleyCalligraphy',
  liu:'/Game/ThreeKingdoms/ChapterZero/UI/LiuCalligraphy/T_TwinDragon',
  cure:'/Game/ThreeKingdoms/ChapterZero/UI/LiuHealingCalligraphy/T_LiuHealingCalligraphy',
  guan:'/Game/ThreeKingdoms/ChapterZero/UI/GuanCalligraphy20261115/T_GuanCalligraphy',
  zhang:'/Game/ThreeKingdoms/ChapterZero/Battle/ZhangTigerBreak/T_BlackTigerTitle'
};
const images=new Map(), tinted=new WeakMap();
function get(ctx,key){
  const url=ctx.asset(key);
  if(!url)return Promise.resolve(null);
  if(!images.has(url)){
    const img=new Image();img.src=url;
    images.set(url,img.decode().then(()=>img).catch(()=>{images.delete(url);return null}));
  }
  return images.get(url);
}
function tint(img){
  if(tinted.has(img))return tinted.get(img);
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const g=c.getContext('2d');g.drawImage(img,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#fff1d3';g.fillRect(0,0,c.width,c.height);tinted.set(img,c);return c;
}
function select(u,s){
  if(!u || !s || typeof s==='string')return;
  const name=s.name||'';
  if(u.art===13 && (s.id==='Thunder'||name.includes('황천뢰')))return [thunder,.29,.404,null,'황천뢰 · 黃天雷'];
  if(u.art===4&&(/Renewal|Ultimate/.test(s.id)||/회생결|쌍룡/.test(name))){
    const cure=s.id==='Renewal'||name.includes('회생결');return [liu,.22,.40,cure?letter.cure:letter.liu];
  }
  if([5,6].includes(u.art) && (s.id==='Ultimate'||/흑호|일섬|一閃/.test(name)))return [brothers,u.art===5?.06:.56,.36,u.art===5?letter.guan:letter.zhang];
  if(!u.enemy&&u.art===0&&['Skill','Suppress'].includes(s.id))return [han,.29,.42,s.id==='Skill'?letter.han:null,name];
  if(!u.enemy&&u.art===11&&s.job==='Bow')return [ling,.29,.42,name==='연환시'?letter.ling:null,name];
}
const ease=(v,l,r)=>{const t=Math.min(1,Math.max(0,(v-l)/(r-l)));return t*t*(3-2*t)};
const top=[8,-5,13,-12,5,-16,9,-6,3],bottom=[-8,10,-4,16,-10,6,-14,12,-3];
function band(g,pad,open,slide,fill){
  g.beginPath();
  for(let i=0;i<=8;i++){const x=30+1540*i/8+slide,y=410-110*i/8-(108*open+pad)+top[i]*open;if(i===0)g.moveTo(x,y);else g.lineTo(x,y)}
  for(let i=8;i>=0;i--){g.lineTo(30+1540*i/8+slide,410-110*i/8+108*open+pad+bottom[i]*open)}
  g.closePath();if(fill){g.fillStyle=fill;g.fill()}else g.clip();
}
export async function showBattleCutin(root,ctx,u,skill){
  const preset=select(u,skill);if(!preset)return;
  const [key,v,h,label,text]=preset;
  const [face,ink]=await Promise.all([get(ctx,key),label?get(ctx,label):null]);if(!face||!root.isConnected)return;
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:40;pointer-events:none';
  root.append(canvas);
  const g=canvas.getContext('2d');if(!g){canvas.remove();return}
  let t=0,previous=performance.now();
  await new Promise(resolve=>{
    function frame(now){
      if(!root.isConnected||t>=.84){canvas.remove();resolve();return}
      if(!ctx.paused())t+=Math.min(.09,(now-previous)/1000);
      previous=now;
      const w=root.clientWidth,hg=root.clientHeight,dpr=Math.min(devicePixelRatio,2);
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(hg*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(hg*dpr)}
      g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
      const sc=Math.min(w/1920,hg/1080);
      g.setTransform(dpr*sc,0,0,dpr*sc,(w-1920*sc)*dpr/2,(hg-1080*sc)*dpr/2);
      const open=ease(t,.055,.17),out=ease(t,.60,.84),slide=-180*(1-open)+260*out;
      g.globalAlpha=1-out;
      if(open>0){
        band(g,22,open,slide,'#ab3525');band(g,14,open,slide,'#1b1617');band(g,7,open,slide,'#f6e7ca');g.save();band(g,0,open,slide);
        // Sample the horizontal UV strip along the authored diagonal.
        g.transform(1,-110/1540,0,1,30+slide,410);
        g.drawImage(face,face.naturalWidth*.02,face.naturalHeight*v,face.naturalWidth*.96,face.naturalHeight*h,0,-118*open,1540,236*open);
        g.restore();
      }
      if(t>.15){
        g.globalAlpha=(1-out)*ease(t,.15,.24);
        if(ink){const width=([5,6].includes(u.art)?660:760)*(1+.08*(1-ease(t,.18,.29)));g.drawImage(tint(ink),1560-width+slide,445,width,width*ink.height/ink.width)}
        else if(text){g.fillStyle='#171918';g.fillRect(1150+slide,459,435,66);g.font='40px HCDisplay,serif';g.fillStyle='#fff2db';g.fillText(text,1180+slide,507,388)}
      }
      g.globalAlpha=1;requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
export async function stampBattleCritical(root,ctx,x,y,direction=0){
  const img=await get(ctx,critical);if(!img||!root.isConnected)return;
  const canvas=document.createElement('canvas');canvas.width=276;canvas.height=178;canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('2d');if(!g)return;g.drawImage(tint(img),4,332,262,166,5,3,262,166);
  const size=Math.min(66,Math.max(30,root.clientHeight*.052));
  const left=Math.max(0,Math.min(root.clientWidth-size,x+(Math.cos(direction)<0?-size-3:10)));
  canvas.style.cssText='position:absolute;z-index:20;pointer-events:none;filter:drop-shadow(2px 2px 0 #852f22);width:'+size+'px;left:'+left+'px;top:'+Math.max(0,y-size*.76)+'px';
  root.append(canvas);
  const anim=canvas.animate([{opacity:0,transform:'scale(1.26)'},{opacity:1,transform:'scale(1)',offset:.16},{opacity:1,offset:.72},{opacity:0,transform:'translateY(-5px)'}],{duration:780,delay:65,fill:'both'});
  anim.pause();let age=0,previous=performance.now();
  function tick(now){if(!root.isConnected||age>=845){anim.cancel();canvas.remove();return;}
    if(!ctx.paused())age+=Math.max(0,Math.min(80,now-previous));previous=now;anim.currentTime=age;requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
}
