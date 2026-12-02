// Atlas UVs and face choices come from BattleHUD, BattleFieldArt and FlagLettering.
const source={
  standard:'/Game/ThreeKingdoms/ChapterZero/UI/BattleFieldStandard/T_FieldStandard',
  lettering:'/Game/ThreeKingdoms/ChapterZero/UI/FlagLettering/T_FlagLettering',
  allies:'/Game/ThreeKingdoms/ChapterZero/Battle/T_AlliedProfiles',
  foes:'/Game/ThreeKingdoms/ChapterZero/Battle/T_EnemyProfiles',
  liu:'/Game/ThreeKingdoms/PortraitHUD/T_LiuBattleProfile',
  guan:'/Game/ThreeKingdoms/PortraitHUD/T_GuanBattleProfile',
  zhang:'/Game/ThreeKingdoms/PortraitHUD/T_ZhangBattleProfile',
  ling:'/Game/ThreeKingdoms/PortraitHUD/T_LingBattleProfile',
  seola:'/Game/ThreeKingdoms/ChapterZero/DialogueOpening/Teahouse/T_SeolaProfile',
  jeong:'/Game/ThreeKingdoms/PortraitHUD/T_JeongakBattleProfile',
  pursuer:'/Game/ThreeKingdoms/PortraitHUD/T_YellowTurbanPursuerProfile',
  cart:'/Game/ThreeKingdoms/ChapterZero/Escort/T_CartPuller_Concept_v1',
  zhangLiang:'/Game/ThreeKingdoms/ChapterZero/Battle/GuangzongAssault/SiegeV1/T_Profile_ZhangLiang',
  dong:'/Game/ThreeKingdoms/ChapterZero/Battle/GuangzongAssault/SiegeV1/T_Profile_DongZhuo',
  cao:'/Game/ThreeKingdoms/ChapterZero/Battle/GuangzongAssault/SiegeV1/T_Profile_CaoCao',
  captain:'/Game/ThreeKingdoms/ChapterZero/Battle/GuangzongAssault/SiegeV1/T_Profile_Captain',
  injuredHan:'/Game/ThreeKingdoms/ChapterZero/DialogueOpening/AfterVictory/T_HanAfterBattle',
  injuredVeteran:'/Game/ThreeKingdoms/ChapterZero/DialogueOpening/AfterVictory/T_VeteranInjured'
};
const nativeFields={plaque:[16,690,709,168],back:[512,16,496,181],banner:[16,16,475,443],line:[16,530,814,82]};
const marks={objective:[14,10,989,202],ally:[16,549,480,181],foe:[528,554,480,172],battlefield:[320,473,101,63],menu:[500,473,91,63],turn:[710,473,51,63],order:[16,237,220,250],hp:[77,788,358,216],tp:[528,807,480,178],qi:[320,251,274,206]};
const half=(i)=>[i*.5,0,.5,1];
const full=[0,0,1,1];
const frac=(px,w,h)=>[px[0]/w,px[1]/h,px[2]/w,px[3]/h];
function profile(ctx,u,type,wounded){
  if(wounded&&u.hp>0&&u.hp<=u.maxHP*.25){
    if(u.art===0)return ['injuredHan',[.14,0,.76,.56]];
    if(u.art===1)return ['injuredVeteran',[.13,0,.74,.5]];
  }
  if(u.name==='정악')return ['jeong',full];
  if(u.art===0||u.art===1)return ['allies',half(u.art)];
  if(u.art===2||u.art===3)return ['foes',half(u.art-2)];
  const fixed={4:'liu',5:'guan',6:'zhang',11:'ling',12:'seola',13:'zhangLiang',14:'dong',15:'cao',16:'captain',17:'captain',18:'captain',19:'captain'};
  if(fixed[u.art])return [fixed[u.art],full];
  if(u.art===10){const info=ctx.assetInfo?.(source.cart);return ['cart',frac([1100,410,430,430],info?.width||1774,info?.height||887)]}
  if(type==='escort'&&u.enemy||[7,8,9].includes(u.art))return ['pursuer',full];
  return u.structure?null:['foes',half(1)];
}
function elem(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function crop(el,url,uv,mask=false){
  if(!url)return;
  const [x,y,w,h]=uv,prefix=mask?'mask':'background';
  el.style[prefix+'Image']='url("'+url+'")';el.style[prefix+'Size']=(100/w)+'% '+(100/h)+'%';
  el.style[prefix+'Position']=(w===1?0:100*x/(1-w))+'% '+(h===1?0:100*y/(1-h))+'%';
}
export function plate(ctx,what){const e=elem('i','hud-paint hud-'+what);crop(e,ctx.asset(source.standard),frac(nativeFields[what],1024,1024));return e}
export function script(ctx,key,label){
  const el=elem('i','hud-script');el.setAttribute('aria-label',label);el.setAttribute('role','img');
  const url=ctx.asset(source.lettering);
  if(url)crop(el,url,frac(marks[key],1024,1024),true);else{el.textContent=label;el.classList.add('plain')}
  return el;
}
export function face(ctx,u,type,injured=false){
  const box=elem('i','hud-face'),data=profile(ctx,u,type,injured);if(!data)return box;
  const [id,uv]=data,info=ctx.assetInfo?.(source[id]);const img=elem('i','hud-slice');
  const ratio=(info?.width&&info?.height)?info.width*uv[2]/(info.height*uv[3]):1;
  // cqw/cqh size the sprite within its own frame, preserving both atlas crop and face proportions.
  img.style.setProperty('--face-ratio',String(ratio));crop(img,info?.url??ctx.asset(source[id]),uv);box.append(img);return box;
}
function row(ctx,key,label,val,max){
  const line=elem('div','hud-resource hud-'+key);line.append(script(ctx,key,label),elem('b','',val+' / '+max));
  const foot=elem('i','hud-track'),fill=elem('i','hud-fill');
  fill.style.width=Math.max(0,Math.min(100,100*(val||0)/Math.max(1,max)))+'%';foot.append(fill);line.append(foot);return line;
}
let cssLinked=false;
export function paintBattleHud(ctx,rail,stats,order,active,type,onSelect){
  if(!cssLinked){if(!document.querySelector('link[data-battle-hud-ui]')){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./battle-hud-art.css?v=89902f8008e94c',import.meta.url).href;link.dataset.battleHudUi='';document.head.append(link);}cssLinked=true}
  const key=order.map(o=>o.id+'|'+o.name+'|'+o.art+'|'+o.enemy).join('/');
  if(rail.dataset.hudKey!==key){
    rail.dataset.hudKey=key;rail.classList.add('painted');rail.setAttribute('aria-label','행동 순서');
    const heading=elem('strong','hud-order-heading');heading.append(script(ctx,'order','행동 순서'));const list=[heading];
    for(const [i,u] of order.entries()){
      const card=elem('button','hud-order-card'+(i===0?' current':'')+(u.enemy?' hostile':''));card.type='button';card.onclick=()=>onSelect?.(u);card.title=u.name;card.setAttribute('aria-label',(i+1)+'번 '+u.name);
      card.append(face(ctx,u,type),elem('i','hud-order-number',String(i+1)),elem('i','hud-affiliation'),elem('b','hud-order-name',u.name));list.push(card);
    }rail.replaceChildren(...list);
  }
  const u=active,magic=u.job==='Strategist'||u.schoolRanks?.some(n=>n>0);
  const state=u.hp<=0?'전투 불능':u.hp<=u.maxHP*.25?'부상':u.rooted?'속박':u.guarding?'방어':u.enemy?'적군 차례':u.auto?'자동 행동':'현재 차례';
  const stamp=[u.id,u.name,u.art,u.hp,u.maxHP,u.tp,u.budget,u.qi,u.level,u.mp,state].join('/');
  if(stats.dataset.hudKey===stamp)return;
  stats.dataset.hudKey=stamp;stats.classList.add('painted');
  const person=face(ctx,u,type,true);person.classList.add('hud-current-face');
  const detail=elem('section','hud-current-detail'),title=elem('header','hud-current-title');
  title.append(elem('strong','',u.name),elem('small','','Lv.'+u.level));
  const label=elem('p','hud-current-state',state+(magic?' · MP '+u.mp+'/'+(u.maxMP??u.mp):''));
  detail.append(title,label,row(ctx,'hp','체력',u.hp,u.maxHP),row(ctx,'tp','행동 TP',u.tp,u.budget),row(ctx,'qi','영력',u.qi??0,200));
  stats.replaceChildren(plate(ctx,'back'),plate(ctx,'banner'),person,detail,plate(ctx,'line'));
}
