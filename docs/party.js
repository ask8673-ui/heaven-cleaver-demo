import {careers,items} from './party-data.js?v=89902f8008e94c';
import {skillCatalog} from './battle-data.js?v=89902f8008e94c';
import {careerPages,careerUV} from './party-art-data.js?v=89902f8008e94c';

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
    const css=node('link');css.rel='stylesheet';css.href=new URL('./party.css?v=89902f8008e94c',import.meta.url).href;css.dataset.partyCss='';document.head.append(css)}
  const members=Array.from(new Set((opts.members??(ctx.state.seolaJoined?[0,1,5,6]:[0,1,5])).map(memberId).filter(id=>id!==null)));
  if(!members.length)return;
  const dlg=node('dialog','party-menu');shown=dlg;dlg.setAttribute('aria-label','장수 정보');
  let selected=members.includes(memberId(opts.selected))?memberId(opts.selected):members[0],tab=0,slot=0,candidate,notice='';
  const canEquip=opts.editable!==false;
  const canPromote=canEquip&&(opts.canPromote??(ctx.state.scene!=='Chapter00_Worldmap'&&ctx.state.scene!=='Chapter00_ShiqiaoVillage'));
  const sourceUnit=id=>opts.members?.find(m=>typeof m==='object'&&unitId(m)===id);
  const name=id=>sourceUnit(id)?.name??(opts.members?.includes('노병')&&id===1?'노병':heroes[id][0]);
  const atlas=ctx.asset(gearAtlas);
  function apply(patch,success){if(patch&&ctx.save(patch)!==false){notice=success;return true}
    notice='저장하지 못했습니다. 다시 시도해 주세요.';return false}
  let more=false;
  const faces={
    0:'/Game/ThreeKingdoms/ChapterZero/Battle/T_AlliedProfiles',1:'/Game/ThreeKingdoms/ChapterZero/Battle/T_AlliedProfiles',
    2:'/Game/ThreeKingdoms/PortraitHUD/T_LiuBattleProfile',3:'/Game/ThreeKingdoms/PortraitHUD/T_GuanBattleProfile',4:'/Game/ThreeKingdoms/PortraitHUD/T_ZhangBattleProfile',
    5:'/Game/ThreeKingdoms/PortraitHUD/T_LingBattleProfile',6:'/Game/ThreeKingdoms/ChapterZero/DialogueOpening/Teahouse/T_SeolaProfile'
  };
  const classAtlases=['/Game/ThreeKingdoms/WarCouncil/T_CareerMartial','/Game/ThreeKingdoms/WarCouncil/T_CareerMystic','/Game/ThreeKingdoms/WarCouncil/T_CareerScout','/Game/ThreeKingdoms/WarCouncil/T_CareerHeritageA','/Game/ThreeKingdoms/WarCouncil/T_CareerHeritageB'];
  function portrait(id){
    const b=node('i','party-face');b.setAttribute('aria-hidden','true');b.style.backgroundImage='url("'+ctx.asset(faces[id])+'")';
    if(id<2){b.style.backgroundSize='200% 100%';b.style.backgroundPosition=id===0?'left center':'right center'}
    return b;
  }
  function sprite(id){
    const el=node('i','career-figure'),img=node('span');el.setAttribute('aria-hidden','true');el.append(img);
    if(id===55){img.style.backgroundImage='url("'+ctx.asset('/Game/ThreeKingdoms/ChapterZero/Battle/FourWarriors/T_LiuIdle')+'")';return el}
    const [u,v,w,h,a,bodyFraction]=careerUV[id],f=Math.min(1,.68/bodyFraction);
    const atlasIndex=id<10?0:id<22?1:id<31?2:id<43?3:4;
    Object.assign(img.style,{backgroundImage:'url("'+ctx.asset(classAtlases[atlasIndex])+'")',backgroundSize:100/w+'% '+100/h+'%',backgroundPosition:100*u/(1-w)+'% '+100*v/(1-h)+'%',height:100*f+'%',aspectRatio:String(a)});
    return el;
  }
  function changeTab(i){tab=i;candidate=undefined;more=false;notice='';show()}
  function choose(id){selected=id;candidate=undefined;notice='';show()}
  function action(label,fn,cls='',aria){
    const b=button(label,fn,cls);if(aria)b.setAttribute('aria-label',aria);return b;
  }
  function show(){
    const p=partyRecord(ctx.state,selected),c=careers[p.classId],bro=isBrother(selected),unit=sourceUnit(selected);
    const xp=ctx.state.battleGrowth?.[heroes[selected][1]]?.xp??unit?.xp??0;
    function statsFor(state){
      if(bro&&unit)return unit;
      const base={0:[240,38,19],1:[220,36,17],5:[195,31,20],6:[260,32,23],2:[560,52,27],3:[620,58,26],4:[680,60,24]}[selected];
      const u={art:heroes[selected][1],hp:base[0],maxHP:base[0],attack:base[1],speed:base[2],agility:p.attrs[2],budget:100,mp:p.attrs[5],tp:100,armor:0,steps:4};
      if(!bro)applyPartyStats(u,state);return u;
    }
    const current=statsFor(ctx.state),frame=node('div','party-frame'),head=node('header','party-head'),body=node('main','party-body');
    const nav=node('nav','party-tabs');nav.setAttribute('aria-label','장수 메뉴');
    const foot=node('footer','party-footer'),messages=node('div','party-message');
    head.append(node('h2','',tab===3?'기술 · 술법 수련':'장수 기록'),node('small','',tab===3?'배운 기술과 문장은 전직해도 남습니다.':'광종  /  OFFICERS'),node('span','','인물 · 병과 · 장비'));
    let help='',fine='';
    for(const [i,num,label,en] of [[2,'01','전직','CLASS'],[0,'02','인물 선택','CHARACTER'],[1,'03','장비','EQUIP']]){
      const b=action('',()=>changeTab(i),i===tab?'active':'',i===0?'인물 선택':label);b.setAttribute('aria-pressed',String(i===tab));
      b.append(node('b','',num+'   '+label),node('small','',en));nav.append(b);
    }
    function panel(title,subtitle,num){
      const n=node('section','party-panel');if(num)n.append(node('small','party-no',num));
      if(title)n.append(panelTitle(title));if(subtitle)n.append(node('small','party-subhead',subtitle));return n;
    }
    function rosterPanel(){
      const roster=panel('장수 선택','PARTY  /  '+String(members.length).padStart(2,'0'),'02');
      const list=node('nav','party-roster');list.setAttribute('aria-label','장수 선택');
      members.forEach((id,i)=>{const rec=partyRecord(ctx.state,id),b=action('',()=>choose(id),id===selected?'active':'',name(id));b.setAttribute('aria-pressed',String(id===selected));
        const data=node('span','party-row-name'),level=node('span','party-row-level');
        data.append(node('b','',name(id)),node('small','',careers[rec.classId].Name));level.append(node('b','','Lv.'+String(rec.level).padStart(2,'0')),node('small','',isBrother(id)?'지원군':'아군'));
        b.append(node('small','party-idx',String(i+1).padStart(2,'0')),portrait(id),data,level);list.append(b)});
      roster.append(list);if(members.length<4){const tail=node('div','party-row-tail');tail.append(node('b','','함께 싸우는 이름들'),node('p','','선택한 장수의 능력과 장비를 확인하세요.'));roster.append(tail)}return roster;
    }
    const equipping=tab===1,it=equipping?itemById.get(candidate):null,patch=it?equipPatch(ctx.state,selected,it.id):null;
    function equipItem(item){const updated=equipPatch(ctx.state,selected,item.id);
      if(canEquip&&updated&&apply(updated,item.name+' 장착 완료'))candidate=undefined;show()}
    function detailPanel(){
      const n=panel(null,null,'03'),top=node('div','party-card-head'),id=node('div','party-identity'),title=node('div','party-name');
      title.append(node('strong','',name(selected)));
      if(equipping){for(const [sign,offset] of [['‹',-1],['›',1]])title.append(action(sign,()=>choose(members[(members.indexOf(selected)+offset+members.length)%members.length]),'party-step',offset<0?'이전 장수':'다음 장수'))}
      const lv=node('div','party-level');lv.append(node('b','',c.Name),node('b','','Lv.'+String(p.level).padStart(2,'0')));
      const hp=unit?.hp??current.maxHP,mp=unit?.mp??current.maxMP??current.mp,bar=node('i','party-life');bar.style.setProperty('--hp',100*hp/Math.max(1,current.maxHP)+'%');
      const sub=node('div','party-level');sub.append(node('span','','MP  '+mp+' / '+(current.maxMP??current.mp)),node('small','','EXP '+String(xp).padStart(2,'0')+' / 100'));
      id.append(title,lv,node('b','party-hp','HP  '+hp+' / '+current.maxHP),bar,sub);top.append(portrait(selected),id);n.append(top);
      const grid=node('div','party-stats');let values;
      if(equipping){
        const after=patch?statsFor({...ctx.state,...patch}):current;
        const gearValues=u=>[u.attack,Math.round((u.armor??0)*100),u.agility,u.budget,u.steps,u.range??(c.Job==='Bow'?5:c.Job==='Spear'?2:1)];
        const old=gearValues(current),updated=gearValues(after);
        values=['공격','방어 %','민첩','매 턴 행동 TP','이동','사거리'].map((s,i)=>[s,old[i]===updated[i]?old[i]:old[i]+' → '+updated[i],updated[i]-old[i]]);
      }else values=more?disciplines.slice(0,6).map((s,i)=>[s,rank(p,i)]):[['공격',current.attack],['완력',p.attrs[0]],['통솔',p.attrs[3]],['방어 %',Math.round(100*(current.armor??0))],['민첩',current.agility],['지력',p.attrs[1]]];
      values.forEach(([s,val,diff])=>{const row=pair(s,val);if(diff)row.classList.add(diff>0?'better':'worse');grid.append(row)});n.append(grid);
      n.append(node('p','party-hint',equipping?'장비를 선택하면 장착 전후 능력치를 비교합니다.':more?'무기 수련 단계 · 병과가 바뀌어도 누적 수련은 유지됩니다.':'매 턴 행동 TP '+current.budget+'   ·   영력 '+(unit?.qi??0)+' / 200   ·   이동 '+current.steps+'칸'));
      const holders=node('div','party-slots');slotNames.forEach((s,i)=>{const eq=itemById.get(equipment(ctx.state,selected)[i]);
        const go=()=>{if(!equipping){changeTab(1);return}slot=i;candidate=undefined;show()};
        const b=action('',go,(equipping&&slot===i?'active ':'')+(it?.slot===i&&patch?'can-equip':''));
        b.append(node('small','',s),itemIcon(eq?.id,atlas),node('b','',eq?.name??(bro?['고유 무기','고유 갑옷','고유 무장'][i]:'없음')));
        b.addEventListener('dragover',e=>{if(canEquip)e.preventDefault()});b.addEventListener('drop',e=>{e.preventDefault();const item=itemById.get(Number(e.dataTransfer.getData('text/plain')));if(item?.slot===i)equipItem(item)});holders.append(b)});
      n.append(holders);
      if(!equipping){const cmds=node('div','party-detail-actions');cmds.append(node('small','',bro?'중립 지원군 · 변경 불가':canPromote?'승리 후 정비':'행군 중 열람'));
        const study=action('기술 · 술법 목록',()=>changeTab(3),'party-primary','수련');cmds.append(study,action(more?'기본 능력치':'수련 능력치  +',()=>{more=!more;show()},'party-light'));n.append(cmds)}
      return n;
    }
    if(tab===0){body.append(rosterPanel(),detailPanel());help='장수를 선택해 능력과 장비를 확인하세요.'}
    if(tab===1){
      const n=panel('군수물품','SUPPLIES','04'),stocked=stock(ctx.state),list=node('div','party-supplies');
      for(const id of new Set(stocked)){const item=itemById.get(id);if(!item)continue;
        const b=action('',()=>{candidate=id;slot=item.slot;notice='';show()},candidate===id?'active':'',item.name);
        b.draggable=canEquip;b.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',String(id));e.dataTransfer.effectAllowed='move'});
        const line=node('span');line.append(node('b','',item.name),node('small','',slotNames[item.slot]+'   ×'+stocked.filter(v=>v===id).length));b.append(itemIcon(id,atlas),line);list.append(b)}
      n.append(list);if(!stocked.length)n.append(node('p','party-hint','보관 중인 장비가 없습니다.'));
      const details=node('div','party-meta');if(it)details.append(node('b','',it.name),node('p','',it.detail));n.append(details);
      const equip=action('선택한 장비 장착',()=>equipItem(it),'party-primary','장착');equip.disabled=!canEquip||!patch;n.append(equip);
      body.append(detailPanel(),n);help=canEquip?'공용 군수물품 · 장수를 바꾸어 장비를 나눠 착용하세요.':'전투 중 열람 · 장비 교체는 정비에서 가능합니다.';fine='끌어서 장착 / 선택 후 장착 버튼 · 장비와 보유 수량은 다음 전투에도 이어집니다.';
    }
    if(tab===2){
      candidate??=p.classId;const target=careers[candidate],page=careerPages.find(k=>k.nodes.some(([id])=>id===candidate)),req=conditions(p,selected,target);
      const n=panel(null,null,'01'),pages=node('div','party-groups');
      careerPages.filter(v=>v.group===page.group).forEach(v=>pages.append(action(v.name,()=>{candidate=v.nodes[0][0];show()},v===page?'active':'')));n.append(pages,panelTitle('병과 선택'));
      const path=node('div','party-class-path'),reqs=node('div','party-require');req.forEach(r=>{const row=node('div',r.met?'met':'unmet');row.append(node('small','',r.name),node('b','',r.need===undefined?r.met?'충족':'부족':r.value+' / '+r.need));reqs.append(row)});
      const board=node('div','party-class-board');board.style.setProperty('--rows',page.rows);
      for(const [id,x,y] of page.nodes){const career=careers[id],available=!conditions(p,selected,career).some(r=>!r.met);
        const tile=action('',()=>{candidate=id;notice='';show()},(id===candidate?'active ':'')+(available||id===p.classId?'available':''),career.Name);
        tile.style.left=(x*24.6)+'%';tile.style.top=100*y/page.rows+'%';tile.append(sprite(id),node('b','',career.Name));board.append(tile)}
      path.append(reqs,board);n.append(path);
      const groups=node('div','party-groups career-groups');['무장','술법','척후','전승'].forEach((s,i)=>groups.append(action(s,()=>{candidate=careerPages.find(v=>v.group===i).nodes[0][0];show()},page.group===i?'active':'')));
      n.append(node('b','party-class-label',target.Name),groups);body.append(n,rosterPanel());help=c.Name+'  →  '+target.Name;
      fine=target.Detail+(canPromote?'':'  ·  전직은 승리 후 정비에서 가능합니다.');
      const promote=action(p.classId===target.ID?'현재 병과':'전직 확정',()=>{apply(promotePatch(ctx.state,selected,target.ID),target.Name+' 전직 완료');show()},'party-primary');promote.disabled=bro||!canPromote||p.classId===target.ID||req.some(r=>!r.met);foot.append(promote);
    }
    if(tab===3){
      const sidebar=panel('무기 수련',c.Name+'   ·   Lv.'+p.level+'   ·   경험치 '+xp+' / 100'),seals=panel('술법 · 전문 계열과 계승 문장');
      const chooseOfficer=node('div','party-groups');for(const id of members)chooseOfficer.append(action(name(id),()=>choose(id),id===selected?'active':''));sidebar.append(chooseOfficer);
      for(let d=0;d<13;d++){if(!p.training[d]&&(d<6?d!==c.Weapon:!cap(c,d-6)))continue;
        const r=rank(p,d),threshold=d<6?thresholds[Math.min(7,r+1)]:Math.max(100,Math.min(2,r+1)*100),grouping=d<6?sidebar:seals;
        grouping.append(pair(disciplines[d]+' '+r+'단계',p.training[d]+' / '+threshold));}
      const earned=eligibleSkills(p),columns=[node('div','party-study'),node('div','party-study')];
      for(const s of skillCatalog.filter(s=>s.job===c.Job||s.job==='Strategist'&&magicTier(p,school(s.id))>0)){
        const magic=s.job==='Strategist',d=magic?school(s.id)+6:c.Weapon;const row=node('details','party-skill'+(earned.includes(s)?'':' locked')),summary=node('summary');
        summary.append(node('b','',s.name),node('small','',earned.includes(s)?'습득':disciplines[d]+' '+required(s)+'단계 필요'));row.append(summary,node('p','',s.desc));columns[+magic].append(row)}
      sidebar.append(columns[0]);seals.append(node('p','party-hint','문장 100 / 200 · 전문 단계 +1 · 다른 직업에서는 TP 두 배'),columns[1]);
      if(!columns[1].childElementCount)seals.append(node('p','party-hint','현재 습득한 술법이 없습니다. 술법 병과에서 문장을 수련하세요.'));
      body.append(sidebar,seals);help='실전 공격 +1 / 기술 +2 · 자기 차례당 최대 2 · 레벨업 +5';
    }
    messages.append(node('b','',notice||help),node('small','',fine));if(notice)messages.setAttribute('role','status');
    foot.prepend(messages);foot.append(action('나가기   Esc',()=>dlg.close(),'party-light party-close','닫기'));
    frame.dataset.tab=String(tab);frame.append(head,body,nav,foot);
    const scrolls=[...dlg.querySelectorAll('.party-panel')].map(n=>n.scrollTop),anchor=selected+':'+tab;
    const active=document.activeElement,focusLabel=dlg.contains(active)?active.getAttribute('aria-label')||active.textContent:null;
    const restore=dlg.dataset.anchor===anchor;dlg.dataset.anchor=anchor;dlg.replaceChildren(frame);
    if(restore)[...body.children].forEach((n,i)=>n.scrollTop=scrolls[i]||0);
    if(focusLabel){const buttons=[...frame.querySelectorAll('button:not(:disabled)')];
      const target=buttons.find(b=>(b.getAttribute('aria-label')||b.textContent)===focusLabel);
      (target||frame.querySelector('.party-tabs .active'))?.focus({preventScroll:true});}
  }

  dlg.addEventListener('keydown',e=>{e.stopPropagation();if(['Escape','j','J'].includes(e.key)){e.preventDefault();dlg.close()}});
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  dlg.addEventListener('close',()=>{if(shown===dlg)shown=undefined;dlg.remove();opts.onClose?.()},{once:true});
  ctx.root.append(dlg);show();dlg.showModal();return dlg
}
