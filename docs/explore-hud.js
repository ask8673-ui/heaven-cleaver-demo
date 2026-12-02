// Native RegionalMapLetteringRects.inl and ShiqiaoLetteringRects.inl, in atlas pixels.
const regional={
  '광종 인근':[10,6,264,106],'석교촌':[522,6,706,106],'의용군 진지':[10,118,311,218],
  '정악의 측면 진지':[522,118,840,218],'고갯길':[10,230,225,330],'여울목':[522,230,712,330],
  '광종성':[10,342,221,442],'의용군 본군':[522,342,806,442],'장수':[10,454,169,554],
  '설정':[522,454,686,554],'안내':[10,566,170,666],'출발':[522,566,680,666],'도착':[10,678,169,778],
  '완료':[522,678,688,778],'목적지':[10,790,208,890],'현 위치':[522,790,748,890],'고갯길 · 여울목':[10,902,433,998]
};
const village={'객잔':[10,6,177,106],'기루':[522,6,688,106],'들어가기':[10,118,246,218],'나가기':[522,118,748,218],
  '마을로':[10,230,214,330],'월드맵':[522,230,730,330],'말 걸기':[10,342,225,442],'다음 이야기':[522,342,781,442]};
const regionalArt='/Game/ThreeKingdoms/Worldmap/Guangzong/T_RegionalLettering';
const villageArt='/Game/ThreeKingdoms/Village/Shiqiao/T_VillageLettering';
const plateArt='/Game/ThreeKingdoms/ChapterZero/UI/BattleFieldStandard/T_FieldStandard';
const silkArt='/Game/ThreeKingdoms/ChapterZero/UI/T_DragonSilk';
const len=n=>'calc(var(--u) * '+n+')';
let brushMask;
function brush(){
  // InkBrushUI.h::Stroke. Include the bristles in the bounds of the CSS mask.
  if(brushMask)return brushMask;
  const cv=document.createElement('canvas');cv.width=546;cv.height=106;
  const g=cv.getContext('2d'),W=520,H=100;
  g.translate(6,3);g.fillStyle='#fff';g.beginPath();
  for(let i=0;i<=28;i++){const t=i/28,y=H*(.04+.10*(1-t)**3+.035*Math.sin(t*Math.PI*2))+Math.sin(i*3.7);if(!i)g.moveTo(0,y);else g.lineTo(t*W,y);}
  for(let i=28;i>=0;i--){const t=i/28;g.lineTo(t*W,H*(.95-.09*t*t+.02*Math.sin(t*Math.PI*2))+.8*Math.sin(i*2.77));}
  g.closePath();g.fill();
  for(let i=0;i<11;i++){const y=(i+.5)*H/11,L=(.018+.016*(.5+.5*Math.sin(i*4.1)))*W;
    for(const pts of [[[W-2,y-1],[W+L,y-2],[W-1,y+1.5]],[[2,y-1],[-L*.3,y+1],[2,y+2]]]){
      g.beginPath();g.moveTo(...pts[0]);g.lineTo(...pts[1]);g.lineTo(...pts[2]);g.fill();
    }}
  brushMask='url('+cv.toDataURL()+')';return brushMask;
}
export function initExploreHUD(s){
  const style=s.root.style;
  for(const [name,key] of [['regional',regionalArt],['village',villageArt],['plaque',plateArt],['silk',silkArt]])style.setProperty('--xp-'+name,'url('+s.ctx.asset(key)+')');
  style.setProperty('--brush-shape',brush());
}
export function lettering(text,maxW,maxH,cls=''){
  const box=document.createElement('span');
  box.className='xp-letter '+cls;box.setAttribute('aria-hidden','true');
  const r=village[text]||regional[text];
  if(!r){box.classList.add('xp-ink-type');box.textContent=text;box.style.maxWidth=len(maxW);box.style.fontSize=len(Math.min(31,maxH*.75));return box;}
  const vw=r[2]-r[0],vh=r[3]-r[1],size=Math.min(maxW/vw,maxH/vh),atlasH=village[text]?512:1024;
  box.style.width=len(vw*size);box.style.height=len(vh*size);
  box.style.maskImage='var(--xp-'+(village[text]?'village':'regional')+')';
  box.style.maskSize=(1024/vw*100)+'% '+(atlasH/vh*100)+'%';
  box.style.maskPosition=(r[0]/(1024-vw)*100)+'% '+(r[1]/(atlasH-vh)*100)+'%';
  return box;
}
export function textNode(cls,txt,tag='span'){const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;}
export function paintButton(b,word,kind='plaque',width=110){
  b.classList.add('xp-'+kind);b.style.setProperty('--slot-width',len(width));b.setAttribute('aria-label',word);
  b.replaceChildren(lettering(word,width-(word==='장수'?55:28),30));
  if(word==='장수')b.append(textNode('xp-shortcut','J'));
  return b;
}
export function title(s,place,room=''){
  s.heading.classList.add('xp-stroke');s.heading.replaceChildren(lettering(place,place==='광종 인근'?151:111,place==='광종 인근'?59:45));
  if(place==='광종 인근')s.heading.append(textNode('xp-seal','廣宗'));
  if(room){s.heading.append(textNode('xp-divider',''),lettering(room,86,30,'xp-gold'));s.heading.classList.add('xp-room');}else s.heading.classList.remove('xp-room');
}
export function nodeSign(el,name,badge,kind){
  el.className='xp-world-node xp-stroke';el.dataset.state=kind;
  const widths={'석교촌':72,'고갯길 · 여울목':138,'광종성':72,'정악의 측면 진지':122};
  const width=widths[name]||106;
  el.replaceChildren(lettering(name,width,31));el.setAttribute('aria-label',name);
  if(badge){const tag=textNode(badge==='완료'?'xp-badge xp-done':'xp-badge','');tag.append(lettering(badge,37,21));el.append(tag);}
  el.append(textNode('xp-touch-hit',''));
}
export function venueSign(btn,c,target){
  const exit=['outside','exit'].includes(c.kind),door=['inn','hall'].includes(c.kind);
  const name=c.kind==='outside'?'마을로':c.name==='???'?'낯선 여인':c.name;
  btn.className='xp-venue xp-stroke';btn.dataset.kind=exit?'exit':door?'door':'person';btn.dataset.goal=String(target);
  btn.setAttribute('aria-label',name+(exit?'':door?' 들어가기':' 말 걸기'));btn.replaceChildren(lettering(name,exit?95:door?69:109,30));
  if(!exit)btn.append(textNode('xp-divider',''),lettering(door?'들어가기':'말 걸기',door?82:86,24,'xp-gold'));
  if(target){const badge=textNode('xp-venue-badge xp-stroke','');badge.append(lettering('목적지',47,20));btn.append(badge);}
  btn.append(textNode('xp-touch-hit',''));
}
export function objective(s,label,name,description,act=null){
  const box=s.briefNode;box.classList.add('xp-stroke','xp-silk');
  const goal=textNode('xp-objective-type','');goal.append(lettering(label,160,26));
  const subject=textNode('xp-objective-name','');subject.append(lettering(name,330,40));
  box.replaceChildren(goal,subject,textNode('xp-objective-detail',description));
  if(act){const affordance=textNode('xp-objective-action','다가가기 ');s.compass=textNode('xp-compass','❯');affordance.append(s.compass);box.append(affordance);}
  else s.compass=null;
  if(box.tagName==='BUTTON'){box.onclick=act;box.setAttribute('aria-label',description||label);box.disabled=!act;}
  else box.setAttribute('aria-label',[label,name,description].join(' · '));
}
export function speech(s,name,lines,done){
  if(!lines.length)return;
  s.paused=true;s.root.classList.add('xp-talking');s.dialogNode.hidden=false;let i=0;
  const render=()=>{
    const last=i===lines.length-1,body=textNode('xp-speech-body',lines[i],'p'),speaker=textNode('xp-speaker xp-stroke',name,'strong');
    const hint=textNode('xp-speech-hint',(s.touch?'화면 눌러 ':'클릭 / SPACE　')+(last?'마치기':'계속'),'small');
    s.dialogNode.replaceChildren(speaker,body,hint);
  };
  s.endSpeech=()=>{s.advance=null;s.endSpeech=null;s.paused=false;s.dialogNode.hidden=true;s.root.classList.remove('xp-talking');done?.();};
  s.advance=()=>{if(++i<lines.length)render();else s.endSpeech();};
  s.dialogNode.onclick=()=>s.advance?.();render();s.dialogNode.focus({preventScroll:true});
}
