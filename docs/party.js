import {careers,items} from './party-data.js?v=89096ef7b12e64';
import {skillCatalog} from './battle-data.js?v=89096ef7b12e64';
import {art} from './story-data.js?v=89096ef7b12e64';

const heroes = {
  0:['한진우',0,0,1,'Han_Neutral',[1,10,20]],1:['유복',1,4,1,'YubokWarm',[2,10,20]],
  5:['장령',11,27,3,'LingWarm',[5,10,20]],6:['설아',12,22,1,'SeolaWarm',[6,10,20]],
  2:['유비',4,55,25,'LiuBust_ColorV2',[]],3:['관우',5,2,25,'GuanBust_DialogueV3',[]],
  4:['장비',6,5,25,'ZhangBust_DialogueV3',[]]
};
const itemById=new Map(items.map(i=>[i.id,i]));
const disciplines=['검술','창술','궁술','부월술','권법','암기술','화공 문장','풍공 문장','뇌공 문장','회복 문장','보조 문장','금술 문장','소환 문장'];
const thresholds=[0,20,40,70,110,160,220,300];
const traits=['기마','수상 이동','비행','숲 통과','축지','자동 반격','검술 HP 무소모','피해 흡수','영기 지원','분전'];
const groupNames=['무장','술법 · 의술','척후 · 궁병','독립 · 전승'];
const attrNames=['완력','지력','민첩','통솔','기본 최대 HP','기본 최대 MP'];
const slotNames=['무기','방어구','장신구'];
const isBrother=id=>id>=2&&id<=4;
const bounds=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
function unitId(u){if(u?.enemy)return null;return Object.keys(heroes).map(Number).find(id=>heroes[id][1]===u?.art)??null}
function memberId(member){if(typeof member==='object')return unitId(member);if(heroes[member])return Number(member);
  if(member==='노병')return 1;return Object.keys(heroes).map(Number).find(id=>heroes[id][0]===member)??null}
const school=id=>({Fire:0,GrandFire:0,Wind:1,Thunder:2,Heal:3,GreaterHeal:3,Renewal:3,Strategy:4})[id]??-1;
function cap(c,d){return d<0||d>6||!(c.SpellMask&(1<<d))?0:(c.ID===19&&d===4||c.ID===20&&d===3)?1:Math.min(2,c.SpellCap)}
const rank=(p,d)=>d<6?thresholds.filter(x=>p.training[d]>=x).length-1:Math.min(2,Math.floor(p.training[d]/100));
function required(s){if(s.job==='Strategist')return ['Renewal','GrandFire'].includes(s.id)?3:['GreaterHeal','Thunder'].includes(s.id)?2:1;
  const order=s.job==='Bow'?['Pin','Skill','Volley','Rain']:s.job==='Spear'?['Suppress','Skill','Counter','Flying','Killing','Soul','Whirl']:['Skill','Suppress','Counter','Flying','Killing','Soul','Whirl'];
  return order.indexOf(s.id)+1}
function magicTier(p,d){return Math.min(3,rank(p,d+6)+(cap(careers[p.classId],d)>0?1:0))}
function eligibleSkills(p){const c=careers[p.classId];return skillCatalog.filter(s=>s.job==='Strategist'?magicTier(p,school(s.id))>=required(s):s.job===c.Job&&rank(p,c.Weapon)>=required(s))}
function baseRecord(id){const h=heroes[id],female=id===5||id===6,bro=isBrother(id);
  const p={classId:h[2],level:h[3],attrs:female?[23,22,37,18,210,id===5?40:60]:[34,18,32,24,420,60],
    carry:[0,0,0,0],training:Array(13).fill(0)};
  if(bro)p.attrs=[id===2?90:id===3?110:115,id===2?80:40,80,80,1200,id===2?240:0];
  p.training[careers[p.classId].Weapon]=bro?300:id===6?20:id===5?70:40;
  if(id===2)p.training[9]=200;
  return p}
function growth(c){
  if(c.ID===55)return [18,8,24,24,18,30];
  if(c.Job==='Strategist')return [10,12,12,30,18,24];
  if(c.Weapon===1)return [22,3,30,12,18,18];
  if(c.Weapon===2)return [16,3,18,12,30,18];
  if(c.Group===2||c.Lineage===8)return [16,3,18,12,30,12];
  if(c.Weapon===3||c.Weapon===4)return [22,3,30,12,18,12];
  return [18,3,30,12,24,(c.Traits&1)?24:18]}
function practice(p,d,amount){const c=careers[p.classId],limit=d>=6?cap(c,d-6)*100:(c.Job!=='Strategist'&&c.Weapon===d?300:0);
  const old=p.training[d];p.training[d]=Math.max(old,Math.min(limit,old+amount));return p.training[d]>old}
function growTo(p,level){const c=careers[p.classId],g=growth(c);
  while(p.level<bounds(level,1,99)){++p.level;for(let i=0;i<4;i++){
    p.carry[i]+=g[i+2];p.attrs[i]=Math.min(255,p.attrs[i]+Math.floor(p.carry[i]/12));p.carry[i]%=12}
    p.attrs[4]=Math.min(9999,p.attrs[4]+g[0]);p.attrs[5]=Math.min(9999,p.attrs[5]+g[1]);
    practice(p,c.Weapon,5);for(let d=0;d<7;d++)practice(p,d+6,10)}
  return p}
export function partyRecord(state,id){const b=baseRecord(id),s=state.partyCareers?.[id];
  if(s&&careers[s.classId]&&s.attrs?.length===6&&s.training?.length===13&&s.carry?.length===4){
    b.classId=s.classId;b.level=bounds(s.level,1,99);b.attrs=s.attrs.slice();b.training=s.training.slice();b.carry=s.carry.slice()}
  return growTo(b,state.battleGrowth?.[heroes[id][1]]?.level??heroes[id][3])}
function equipment(state,id){return [...(state.equipped?.[id]??heroes[id][5])]}
function stock(state){return [...(state.supplyItems??[3,4,11,11,11])]}
export function equipPatch(state,id,itemId){
  if(!heroes[id]||isBrother(id))return null;
  const it=itemById.get(itemId),inv=stock(state),eq=equipment(state,id);
  if(!it||!inv.includes(itemId)||eq[it.slot]===itemId||(it.weapon>=0&&it.weapon!==careers[partyRecord(state,id).classId].Weapon))return null;
  inv.splice(inv.indexOf(itemId),1);if(eq[it.slot])inv.push(eq[it.slot]);eq[it.slot]=itemId;
  return {equipped:{...state.equipped,[id]:eq},supplyItems:inv}}
function conditions(p,id,c){const rows=[],add=(s,n,v)=>{if(v>0)rows.push({name:s,value:n,need:v,met:n>=v})};
  if(c.Parent>=0&&!c.Lineage)add('병과 수련 레벨',p.level,careers[c.Parent].Parent>=0?18:6);
  if(c.ID===55)rows.push({name:'유비 전용 직업',met:id===2});
  if(p.classId===55&&c.ID!==55)rows.push({name:'군주 · 독립 직업 고정',met:false});
  add('레벨',p.level,c.Level);[c.Strength,c.Intellect,c.Agility,c.Authority,c.NeedHP,c.NeedMP].forEach((n,k)=>add(attrNames[k],p.attrs[k],n));
  add(disciplines[c.Weapon],rank(p,c.Weapon),c.WeaponRank);c.NeedSeals.forEach((n,k)=>add(disciplines[k+6],rank(p,k+6),n));
  const female=id===5||id===6;
  if(c.Gender)rows.push({name:c.Gender===2?'여성 전승':'남성 전승',met:c.Gender===(female?2:1)});
  if(c.Lineage){rows.push({name:'인물의 전승 자격',met:(female?[1,4,8]:[2,6,7,8,9]).includes(c.Lineage)});
    if(c.Parent>=0)rows.push({name:'선행 병과 · '+careers[c.Parent].Name,met:p.classId===c.Parent||p.classId===c.ID})}
  if(c.Lineage===9)rows.push({name:'한진우 · 제1장 각성',met:false});
  return rows}
export function promotePatch(state,id,classId){if(!heroes[id]||isBrother(id)||!careers[classId])return null;
  const p=partyRecord(state,id),c=careers[classId];if(p.classId===classId||conditions(p,id,c).some(r=>!r.met))return null;
  p.classId=classId;const out={partyCareers:{...state.partyCareers,[id]:p}};
  const e=equipment(state,id),w=itemById.get(e[0]);
  if(w&&w.weapon!==c.Weapon){out.supplyItems=[...stock(state),e[0]];e[0]=0;out.equipped={...state.equipped,[id]:e}}
  return out}
function syncSkills(u,p){const c=careers[p.classId];u.skills=eligibleSkills(p).map(s=>s.id);
  u.schoolRanks=Array.from({length:7},(_,d)=>magicTier(p,d));u.weaponRank=rank(p,c.Weapon);
  u.spellMask=c.SpellMask;u.mpCostScale=c.MPCostScale;u.magicPower=c.MagicPower;u.classTraits=c.Traits}
export function applyPartyStats(u,state){
  const id=unitId(u);if(id===null||isBrother(id))return u;
  const p=partyRecord(state,id),origin=baseRecord(id),c=careers[p.classId],base=careers[origin.classId],a=p.attrs,o=origin.attrs;
  const fresh=!u.partyBase;
  const v=u.partyBase??={hp:u.maxHP,mp:u.maxMP??u.mp,attack:u.attack,speed:u.speed,budget:u.budget};
  const oldHP=u.hp,oldMP=u.mp,oldTP=u.tp;
  u.partyRecord=p;u.level=p.level;u.job=c.Job;u.range=c.Job==='Bow'?5+c.Range:c.Job==='Strategist'?3:c.Weapon===1?2:1;
  u.steps=Math.max(2,4+c.Move);u.maxHP=Math.max(1,v.hp+a[4]-o[4]);u.maxMP=a[5];
  u.attack=Math.max(1,v.attack+c.Attack-base.Attack+Math.round(((c.Job==='Strategist'?a[1]-o[1]:a[0]-o[0]))*.8));
  if(c.Weapon===4&&c.Job!=='Strategist')u.attack=Math.max(u.attack,a[0]*2+c.Attack);
  const agi=a[2]-o[2];u.speed=Math.max(5,v.speed+c.Speed-base.Speed+Math.trunc(agi/8));
  u.agility=(id===5?20:id===6?o[2]:14)+agi;u.budget=100;
  u.armor=bounds((c.Defense-base.Defense)/400+(p.level-origin.level)*(c.Weapon===1?.005:.0025),0,.45);
  u.magicArmor=bounds((c.MR+(p.level-1)*(c.Job==='Strategist'?2:1))/250,0,.6);
  if(id===6){u.maxHP=a[4]+50;u.steps=Math.max(2,5+c.Move);u.attack=25+c.Attack+Math.round(((c.Job==='Strategist'?a[1]-o[1]:a[0]-o[0]))*.8);u.speed=12+c.Speed+Math.trunc(agi/8);u.armor=Math.min(.45,(c.Defense+(p.level-1)*(c.Weapon===1?2:1))/400)}
  for(const item of equipment(state,id).map(n=>itemById.get(n)).filter(Boolean)){
    if(item.weapon>=0&&item.weapon!==c.Weapon)continue;
    u.attack+=item.attack;u.agility+=item.agility;u.budget+=item.tp;u.armor=Math.min(.48,u.armor+item.armor)}
  u.hp=fresh&&oldHP>0?u.maxHP:Math.min(oldHP,u.maxHP);u.mp=fresh?u.maxMP:Math.min(oldMP,u.maxMP);u.tp=fresh?u.budget:Math.min(oldTP,u.budget);
  syncSkills(u,p);return u}
export function awardPartyTraining(b,u,skillId){const p=u?.partyRecord;if(!p)return false;
  const key=typeof skillId==='string'?skillId:skillId?.id,tech=key&&key!=='Attack';
  if(tech&&!u.skills.includes(key))return false;
  if(u.partyPracticeTurn!==b.serial){u.partyPracticeTurn=b.serial;u.partyUsed=0}
  const n=Math.min(tech?2:1,2-u.partyUsed);if(n<=0)return false;
  const d=school(key);if(!practice(p,d<0?careers[p.classId].Weapon:d+6,n))return false;
  u.partyUsed+=n;syncSkills(u,p);return true}
export function partyRewardPatch(b,state){const records={...state.partyCareers};
  for(const u of b.units){const id=unitId(u);if(id!==null&&u.partyRecord)records[id]=structuredClone(u.partyRecord)}
  return {partyCareers:records}}

const gearAtlas='/Game/ThreeKingdoms/UI/T_EquipmentAtlasV1';
const gearCells={1:0,2:1,3:2,4:3,5:4,6:5,9:6,7:7,8:8,10:9,11:10};
function node(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function button(txt,fn,cls=''){const e=node('button',cls,txt);e.type='button';e.addEventListener('click',fn);return e}
function panelTitle(s){return node('h3','party-heading',s)}
function pair(s,v){const e=node('div','party-pair');e.append(node('span','',s),node('strong','',String(v)));return e}
function itemIcon(id,src){
  const el=node('span','party-item-icon'),inner=node('span');const cell=gearCells[id];
  if(!src||(!Number.isInteger(cell)&&id!==20&&id!==21))return el;
  const uv=id===20?[.75,2/3,.25,.14]:id===21?[.80,.77,.20,.23]:[cell%4/4,Math.floor(cell/4)/3,1/4,1/3];
  inner.style.backgroundImage='url("'+src+'")';inner.style.backgroundSize=100/uv[2]+'% '+100/uv[3]+'%';
  inner.style.backgroundPosition=100*uv[0]/(1-uv[2])+'% '+100*uv[1]/(1-uv[3])+'%';
  if(id===20)inner.style.height='52%';el.append(inner);return el}
let shown;
export function openPartyMenu(ctx,opts={}){
  if(shown?.isConnected&&shown.open){shown.close();return}
  if(!document.querySelector('link[data-party-css]')){
    const css=node('link');css.rel='stylesheet';css.href=new URL('./party.css?v=89096ef7b12e64',import.meta.url).href;css.dataset.partyCss='';document.head.append(css)}
  const members=Array.from(new Set((opts.members??(ctx.state.seolaJoined?[0,1,5,6]:[0,1,5])).map(memberId).filter(id=>id!==null)));
  if(!members.length)return;
  const dlg=node('dialog','party-menu');shown=dlg;dlg.setAttribute('aria-label','장수 정보');
  let selected=members.includes(memberId(opts.selected))?memberId(opts.selected):members[0],tab=0,slot=0,candidate,group,notice='';
  const canEquip=opts.editable!==false;
  const canPromote=canEquip&&(opts.canPromote??(ctx.state.scene!=='Chapter00_Worldmap'&&ctx.state.scene!=='Chapter00_ShiqiaoVillage'));
  const sourceUnit=id=>opts.members?.find(m=>typeof m==='object'&&unitId(m)===id);
  const name=id=>sourceUnit(id)?.name??(opts.members?.includes('노병')&&id===1?'노병':heroes[id][0]);
  const tabs=['장수 정보','장비','전직','수련'];
  const atlas=ctx.asset(gearAtlas);
  function apply(patch,success){if(patch&&ctx.save(patch)!==false){notice=success;return true}
    notice='저장하지 못했습니다. 다시 시도해 주세요.';return false}
  function show(){
    const p=partyRecord(ctx.state,selected),c=careers[p.classId],bro=isBrother(selected),v=sourceUnit(selected);
    const xp=ctx.state.battleGrowth?.[heroes[selected][1]]?.xp??v?.xp??0;
    const frame=node('div','party-frame'),head=node('header','party-head');
    head.append(node('h2','',tabs[tab]),button('닫기',()=>dlg.close(),'party-close'));
    const roster=node('nav','party-roster');roster.setAttribute('aria-label','장수 선택');
    for(const id of members){const b=button(name(id),()=>{selected=id;candidate=group=undefined;notice='';show()},id===selected?'active':'');
      b.setAttribute('aria-pressed',String(id===selected));roster.append(b)}
    const body=node('main','party-body'),profile=node('aside','party-person');
    const portrait=node('img','party-portrait');portrait.alt='';portrait.src=ctx.asset(art[heroes[selected][4]]);profile.append(portrait);
    const identity=node('div','party-id');identity.append(node('small','',c.Name+'  ·  Lv.'+p.level),node('strong','',name(selected)));
    profile.append(identity);
    const sheet=node('section','party-sheet'),tabbar=node('nav','party-tabs');tabbar.setAttribute('aria-label','장수 메뉴');
    tabs.forEach((label,i)=>{const b=button(label,()=>{tab=i;candidate=group=undefined;notice='';show()},tab===i?'active':'');
      b.setAttribute('aria-pressed',String(tab===i));tabbar.append(b)});
    const article=node('section','party-scroll');article.tabIndex=-1;
    if(tab===0){
      const base={0:[240,38,19],1:[220,36,17],5:[195,31,20],6:[260,32,23],2:[560,52,27],3:[620,58,26],4:[680,60,24]}[selected];
      const preview={art:heroes[selected][1],hp:base[0],maxHP:base[0],attack:base[1],speed:base[2],agility:14,budget:100,mp:40,tp:100,armor:0,steps:4};if(!bro)applyPartyStats(preview,ctx.state);
      const stats=node('div','party-stats');
      const active=bro&&v?v:preview;
      [['체력',active.maxHP],['마력',active.maxMP??active.mp],['공격',active.attack],['민첩',active.agility],['행동 TP',active.budget],['방어',Math.round(100*(active.armor??0))+'%'],['기동',active.steps+'칸'],['경험치',xp+' / 100']].forEach(([s,n])=>stats.append(pair(s,n)));
      article.append(panelTitle('전투 능력'),stats,panelTitle('수련 능력'));
      const attrs=node('div','party-stats');p.attrs.forEach((n,i)=>attrs.append(pair(attrNames[i],n)));article.append(attrs);
      if(c.Traits)article.append(node('p','party-hint',traits.filter((t,i)=>c.Traits&(1<<i)).join(' · ')));
      if(bro)article.append(node('p','party-hint','지원군 고유 무장'));
    }else if(tab===1){
      if(bro){article.append(panelTitle('지원군 고유 무장'),node('p','party-hint','이 장수의 장비는 교체할 수 없습니다.'))}
      else{
        const eq=equipment(ctx.state,selected),slots=node('div','party-slots');
        slotNames.forEach((s,i)=>{const current=itemById.get(eq[i]);const b=button('',()=>{slot=i;candidate=undefined;notice='';show()},slot===i?'active':'');
          b.append(itemIcon(current?.id,atlas),node('small','',s),node('strong','',current?.name??'장비 없음'));slots.append(b)});article.append(slots,panelTitle('군수물품'));
        const inv=stock(ctx.state),list=node('div','party-supplies');
        const options=Array.from(new Set(inv)).map(n=>itemById.get(n)).filter(it=>it&&it.slot===slot&&(it.weapon<0||it.weapon===c.Weapon));
        for(const it of options){const b=button('',()=>{candidate=it.id;notice='';show()},candidate===it.id?'active':'');b.append(itemIcon(it.id,atlas),node('span','',it.name),node('small','','×'+inv.filter(n=>n===it.id).length));list.append(b)}
        if(!options.length)list.append(node('p','party-hint','이 칸에 장착할 수 있는 보관 장비가 없습니다.'));
        article.append(list);const it=itemById.get(candidate);
        if(it){article.append(node('p','party-hint',it.detail));const b=button('장착',()=>{
          if(apply(equipPatch(ctx.state,selected,it.id),it.name+' 장착 완료'))candidate=undefined;show()},'party-primary');
          b.disabled=!canEquip||!equipPatch(ctx.state,selected,it.id);article.append(b)}
        if(!canEquip)article.append(node('p','party-hint','전투가 끝나면 장비를 교체할 수 있습니다.'));
      }
    }else if(tab===2){
      candidate??=p.classId;group??=careers[candidate].Group;
      const groups=node('div','party-groups');groupNames.forEach((label,i)=>{const b=button(label,()=>{group=i;candidate=careers.find(x=>x.Group===i).ID;notice='';show()},group===i?'active':'');groups.append(b)});
      article.append(groups);const listing=node('div','party-class-select'),select=node('select');select.setAttribute('aria-label','병과 선택');
      for(const option of careers.filter(x=>x.Group===group)){const op=node('option','',option.Name+(p.classId===option.ID?' · 현재':''));op.value=option.ID;op.selected=candidate===option.ID;select.append(op)}
      select.addEventListener('change',()=>{candidate=Number(select.value);notice='';show()});
      listing.append(select);article.append(listing);const tgt=careers[candidate],req=conditions(p,selected,tgt),g=growth(tgt);
      article.append(node('p','party-description',tgt.Detail),node('p','party-hint','레벨당 HP +'+g[0]+'  ·  MP +'+g[1]+(tgt.Traits?'  /  '+traits.filter((t,i)=>tgt.Traits&(1<<i)).join(' · '):'')),panelTitle('전직 조건'));
      const rows=node('div','party-require');for(const r of req){const line=node('div',r.met?'met':'unmet');
        line.append(node('span','',r.name),node('strong','',(r.need===undefined?'':r.value+' / '+r.need+'  ')+(r.met?'충족':'부족')));rows.append(line)}article.append(rows);
      const b=button(p.classId===tgt.ID?'현재 병과':'전직 확정',()=>{apply(promotePatch(ctx.state,selected,tgt.ID),tgt.Name+' 전직 완료');show()},'party-primary');
      b.disabled=bro||!canPromote||p.classId===tgt.ID||req.some(r=>!r.met);article.append(b);
      if(!canPromote)article.append(node('p','party-hint','전직은 전투 승리 후 정비에서 할 수 있습니다.'));
    }else{
      article.append(panelTitle('무기 · 문장 수련'));const trains=node('div','party-training');
      for(let d=0;d<13;d++){if(!p.training[d]&&(d<6?d!==c.Weapon:!cap(c,d-6)))continue;
        const r=rank(p,d),threshold=d<6?thresholds[Math.min(7,r+1)]:Math.max(100,Math.min(2,r+1)*100);
        const line=node('div');line.append(pair(disciplines[d]+' '+r+'단계',p.training[d]+' / '+threshold));
        const bar=node('progress');bar.max=threshold;bar.value=p.training[d];bar.setAttribute('aria-label',disciplines[d]);line.append(bar);trains.append(line)}
      article.append(trains,node('p','party-hint','일반 공격 +1 · 기술 사용 +2 · 한 차례에 최대 +2'),panelTitle('기술 · 술법'));
      const skills=node('div','party-study');const earned=eligibleSkills(p);
      for(const s of skillCatalog.filter(s=>s.job===c.Job||s.job==='Strategist'&&magicTier(p,school(s.id))>0)){
        const have=earned.includes(s),row=node('details','party-skill'+(have?'':' locked')),summary=node('summary');
        const d=s.job==='Strategist'?school(s.id)+6:c.Weapon;
        summary.append(node('strong','',s.name),node('span','',have?'사용 가능':disciplines[d]+' '+required(s)+'단계'));row.append(summary,node('p','',s.desc));skills.append(row)}
      article.append(skills);
    }
    if(notice){const feedback=node('p','party-feedback',notice);feedback.setAttribute('role','status');article.prepend(feedback)}
    const oldScroll=dlg.querySelector('.party-scroll'),anchor=oldScroll?.dataset.anchor===selected+':'+tab?oldScroll.scrollTop:0;
    article.dataset.anchor=selected+':'+tab;sheet.append(tabbar,article);body.append(profile,sheet);frame.append(head,roster,body);
    dlg.replaceChildren(frame);article.scrollTop=anchor;
  }
  dlg.addEventListener('keydown',e=>{e.stopPropagation();if(['Escape','j','J'].includes(e.key)){e.preventDefault();dlg.close()}});
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  dlg.addEventListener('close',()=>{if(shown===dlg)shown=undefined;dlg.remove();opts.onClose?.()},{once:true});
  ctx.root.append(dlg);show();dlg.showModal();return dlg
}
