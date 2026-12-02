import {deployments, skillCatalog} from './battle-data.js';

export const scenarios = {
 Chapter00_FlagBattle: ['flag','큰 깃발을 점령하라','적을 모두 격파하세요. 한진우가 쓰러지면 패배합니다.','Chapter00_AfterVictory',[9,9,23,18]],
 Chapter00_2_Encirclement: ['enc','포위망을 뚫어라','삼형제와 합류한 뒤 서쪽 퇴로를 확보하거나 적을 전멸시키세요.','Chapter00_2_FirstMeeting',[5,8,48,35]],
 Chapter00_3_Escort: ['escort','고갯길의 호위','수레 주변을 확보하고 서쪽 여울목까지 호위하세요.','Chapter00_3_AfterEscort',[7,11,45,32]],
 Chapter00_7_GuangzongFlank: ['flank','정악의 측면 진지','한진우를 지키며 정악을 격파하세요.','Chapter00_8_MainArmy',[4,5,30,26]],
 Chapter00_9_GuangzongAssault: ['siege','광종 대결전','한진우와 유비를 지키며 장량을 격파하세요.','Chapter00_Worldmap',[4,5,59,43]]
};
export const directions=[[0,-1],[1,0],[0,1],[-1,0]];
export const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const key=(x,y)=>x+','+y;
const rect=(p,x,y,w,h)=>p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h;
export function facing(u,v){return Math.abs(v.x-u.x)>=Math.abs(v.y-u.y)?(v.x>u.x?1:3):(v.y>u.y?2:0);}
function make(row) {
 const [name,x,y,art,maxHP,attack,speed,enemy,job,fielded=true]=row;
 return {name,x,y,art,job,enemy,maxHP,hp:fielded?maxHP:0,attack,speed,tp:100,budget:100,qi:0,mp:40,initiative:0,range:job==='Bow'?5:job==='Spear'?2:job==='Strategist'?5:1,steps:enemy?3:4,agility:enemy?8:14,armor:[9,18].includes(art)?.24:0,face:enemy?3:1,xp:0,level:1,skills:[],kills:0};
}
function field(name,pos,art,hp,at,speed,enemy,job='Sword'){return make([name,...pos,art,hp,at,speed,enemy,job]);}
function companions(count,positions,state) {
 const definitions=[['한진우',0,240,38,19,'Sword'],['유복',1,220,36,17,'Spear'],['장령',11,195,31,20,'Bow'],['설아',12,200,32,23,'Sword']];
 return definitions.slice(0,count).map(([name,art,hp,at,speed,job],i)=>{
  const u=field(name,positions[i],art,hp,at,speed,false,job);
  const save=state.battleGrowth?.[art]||{};
  u.level=save.level||([1,1,3,4][i]);u.xp=save.xp||0;
  u.initiative=110-i*8;u.commander=i===0;u.tp=u.budget;
  return u;
 });
}
function siegeUnits(state){
 const units=companions(4,[[11,29],[10,31],[12,32],[13,30]],state);
 const add=(...args)=>{const u=field(...args);u.auto=!u.enemy;u.initiative=20;units.push(u);return u;};
 add('유비',[32,36],4,560,52,27,false);add('동탁',[26,29],14,650,54,22,false);
 add('조조',[41,29],15,510,49,28,false);add('관군 도위',[35,30],16,340,39,23,false);
 deployments.siege.allies.forEach((p,i)=>add(i<4?'관군 방패병':i<8?'관군 궁병':'의용군 창병',p,i<4?18:i<8?19:17,i<4?280:220,31,21,false,i<4?'Sword':i<8?'Bow':'Spear'));
 const boss=add('장량',[32,10],13,1650,58,24,true,'Strategist');boss.commander=true;boss.armor=.18;
 deployments.siege.enemies.forEach((p,i)=>{const bow=i>=8&&i<=11;add(bow?'성벽 궁병':i>=12?'장량 친위대':'황건 수비대',p,bow?8:i>=12?9:i%2?3:7,bow?175:i>=12?370:230,bow?34:38,22,true,bow?'Bow':i%2?'Spear':'Sword');});
 for(const [x,n] of [[27,'서쪽 술식 기둥'],[37,'동쪽 술식 기둥']])add(n,[x,12],20,220,0,0,true).structure=true;
 deployments.siege.reserve.forEach((p,i)=>add(i>=6?'성벽 지원 궁병':i>=4?'성내 황건 방패병':'황건 방어대',p,i>=6?8:i>=4?9:i%2?3:7,i>=6?175:i>=4?280:210,i>=6?32:35,21,true,i>=6?'Bow':i%2&&i<4?'Spear':'Sword'));
 add('파손된 성벽',[11,24],21,320,0,0,true).structure=true;add('광종성 정문',[31,24],22,800,0,0,true).structure=true;
 add('관우',[30,36],5,620,58,26,false);add('장비',[34,36],6,680,60,24,false,'Spear');
 return units;
}
export function createBattle(scene,state={},applyStats=null){
 const [type,,,,bounds]=scenarios[scene];let units=[];
 if(type==='siege')units=siegeUnits(state);
 if(type==='flag'){
  units=deployments.flag.map(make);const heroes=companions(2,[[10,14],[11,13]],state);
  heroes[1].name='노병';units.splice(0,2,...heroes);units[7].commander=true;
 }
 if(type==='enc'){
  units=companions(2,[[18,21],[19,20]],state);units[1].name='노병';units.push(...deployments.enc.map(make));
  for(let i=2;i<6;i++){units[i].commander=true;units[i].sleeping=true;units[i].speed=10;}
  for(const [i,name] of ['유비','관우','장비'].entries()){const u=field(name,[44,18+i*3],4+i,1200,i===1?155:140,24,false,i===2?'Spear':'Sword');u.hp=0;u.auto=true;u.steps=5;units.push(u);}
 }
 if(type==='escort'){
  units=companions(3,[[42,22],[41,20],[40,17]],state);
  const cart=field('피난민 수레',[39,21],10,420,0,18,false);cart.armor=.15;cart.auto=true;cart.initiative=40;units.push(cart,...deployments.escort.map(make));
  for(const [art,n,job,hp,at] of [[7,'검병','Sword',110,27],[3,'창병','Spear',115,25],[8,'궁병','Bow',90,24],[8,'궁병','Bow',90,24],[7,'검병','Sword',110,27],[3,'창병','Spear',115,25]]){
   const u=field('추격 '+n,[47,20],art,hp,at,20,true,job);u.hp=0;units.push(u);
  }
 }
 if(type==='flank'){
  units=companions(4,[[9,15],[8,17],[9,19],[11,16]],state);
  units.push(...deployments.flank.map(row=>{const u=make(row);u.attack=Math.round(u.attack*.9);u.hp=u.maxHP=Math.round(u.maxHP*.9);u.speed=Math.round(u.speed*.9);u.armor*=.9;u.steps=u.job==='Bow'?3:4;return u;}));units.at(-1).commander=true;units.at(-1).armor=.144;
 }
 units.forEach((u,id)=>{u.id=id;if(!u.enemy && applyStats)applyStats(u,state);if(type==='enc'||type==='escort')u.face=u.enemy?1:3;});
 return {version:2,scene,type,bounds,units,active:0,serial:0,round:1,cycles:[],morale:[50,50],events:{},cartTurns:0,gateOpen:false,breachOpen:false,thunder:3,heroesTurns:[0,0],result:''};
}
const flagRocks=new Set(['10,12','22,10','19,9','20,9','19,10','18,14','19,14','22,17','23,17','9,9','23,9','9,18','23,18']);
const flankRocks=new Set(['14,10','14,11','15,10','15,11','14,21','15,21','19,12','19,13','19,19','20,19','25,10','26,10','25,21','26,21']);
export function blocked(b,x,y){
 const [l,t,r,z]=b.bounds;if(x<l||x>r||y<t||y>z)return true;
 const p={x,y};
 if(b.type==='flag')return flagRocks.has(key(x,y));
 if(b.type==='enc')return rect(p,14,10,5,4)||rect(p,23,27,6,5)||rect(p,35,10,5,4);
 if(b.type==='escort')return x>=10&&x<=43&&((y>=12&&y<=15&&x%7<5)||(y>=27&&y<=31&&x%9<7));
 if(b.type==='flank')return flankRocks.has(key(x,y))||((y===6||y===25)&&x>=5&&x<=29&&(x<12||x>21));
 if(rect(p,30,22,4,3))return !b.gateOpen;if(rect(p,10,22,4,3))return !b.breachOpen;
 if(y===23||y===24)return true;if(y===22&&(x<16||x>50))return true;
 return [[5,10,4,7],[53,10,6,8],[5,34,4,6],[52,34,6,6],[30,30,4,3],[21,30,3,3],[39,30,3,3]].some(a=>rect(p,...a));
}
function floor(b,x,y){if(b.type!=='siege')return 0;if(y===22&&((x>=16&&x<=29)||(x>=34&&x<=50)))return 180;if((x===18||x===47)&&y>=19&&y<=21)return (y-18)*45;return 0;}
function footprint(u){if([21,22].includes(u.art))return [u.x-1,u.y-2,4,3];if(u.art===10)return [u.x-1,u.y,2,1];return [u.x,u.y,1,1];}
export function at(b,x,y){return b.units.find(u=>u.hp>0&&rect({x,y},...footprint(u)));}
function nearestCell(from,u){const [x,y,w,h]=footprint(u);return {x:Math.max(x,Math.min(x+w-1,from.x)),y:Math.max(y,Math.min(y+h-1,from.y))};}
export function paths(b,u,max=Math.min(u.steps,Math.floor(u.tp/10))){
 const found=new Map();if(u.moved||u.rooted||max<=0)return found;
 const start=[u.x,u.y];let queue=[start];const parents=new Map([[key(...start),null]]);
 for(let i=0;i<queue.length;i++){
  const [x,y]=queue[i],prev=found.get(key(x,y))||[];if(prev.length>=max)continue;
  for(const [dx,dy] of directions){
   const nx=x+dx,ny=y+dy,k=key(nx,ny);if(parents.has(k)||blocked(b,nx,ny)||Math.abs(floor(b,x,y)-floor(b,nx,ny))>48)continue;
   const occ=at(b,nx,ny);if(occ&&occ.enemy!==u.enemy)continue;
   parents.set(k,true);const steps=[...prev,[nx,ny]];
   // Allies can be crossed, but a move must finish on vacant ground.
   found.set(k,steps);queue.push([nx,ny]);
  }
 }
 for(const [k,path] of found){const p=path.at(-1);if(at(b,...p))found.delete(k);}
 return found;
}
export function techniques(u){
 const learned=u.skills||[];
 return skillCatalog.filter(s=>(s.job===u.job||s.job==='Strategist'&&u.partyRecord)&&learned.includes(s.id)).map(s=>{
  let tp=s.tp,hp=0;if(s.job==='Sword'||s.job==='Spear')tp=({Skill:70,Suppress:65,Counter:60,Flying:95,Killing:60,Soul:125,Whirl:180})[s.id]||tp;
  const percent=({Skill:s.job==='Bow'?0:5,Volley:3,Pin:0,Rain:8,Suppress:3,Counter:3,Flying:6,Killing:8,Soul:10,Whirl:15})[s.id]||0;
  hp=Math.ceil(u.maxHP*percent/100);return {...s,tp,hp};
 });
}
export function canHit(b,u,v,skill=null,from=u){
 if(!v||v.hp<=0)return false;if(skill?.power<0)return v.enemy===u.enemy&&dist(from,v)<=skill.reach;if(v.enemy===u.enemy)return false;
 const dest=nearestCell(from,v),len=dist(from,dest);
 if(!len||len>(skill?.reach??u.range))return false;
 if((skill?.shape==='Line'||(!skill&&u.job==='Spear'))&&from.x!==dest.x&&from.y!==dest.y)return false;
 if(v.structure)return true;
 const bow=u.job==='Bow'||u.job==='Strategist';const dx=dest.x-from.x,dy=dest.y-from.y;const steps=Math.max(Math.abs(dx),Math.abs(dy));
 if(!bow)for(let i=1;i<steps;i++)if(blocked(b,Math.round(from.x+dx*i/steps),Math.round(from.y+dy*i/steps)))return false;
 return true;
}
export function targets(b,u,v,s){
 if(s?.shape==='Self')return [u];
 if(!canHit(b,u,v,s))return [];if(s?.power<0)return s.shape==='Allies'?b.units.filter(t=>t.hp>0&&t.enemy===u.enemy):[v];
 const enemies=b.units.filter(t=>t.hp>0&&t.enemy!==u.enemy);
 if(s?.shape==='Circle')return enemies.filter(t=>dist(u,t)<=s.reach);
 if(s?.shape==='Cross')return enemies.filter(t=>dist(t,v)<=1);
 if(s?.shape==='All')return enemies;
 if(s?.shape==='Line'||(!s&&u.job==='Spear'&&!v.structure)){
  const dest=nearestCell(u,v),dx=Math.sign(dest.x-u.x),dy=Math.sign(dest.y-u.y);
  const hit=[];for(let i=1;i<=(s?.reach||2);i++){const x=u.x+dx*i,y=u.y+dy*i,t=at(b,x,y);if(t&&t.enemy!==u.enemy&&!hit.includes(t))hit.push(t);if(blocked(b,x,y))break;}return hit;
 }
 return [v];
}
export function pay(u,s){if(!s){u.tp-=40;return;}const paid=Math.min(u.qi,s.tp);u.qi-=paid;u.tp-=s.tp-paid;u.hp-=s.hp;u.mp-=s.mp||0;}
export function affordable(u,s){return !u.attacked&&u.hp>s.hp&&u.qi+u.tp>=s.tp&&u.mp>=s.mp;}
export function restHP(u){return Math.min(u.maxHP-u.hp,Math.round(u.maxHP*.2*u.tp/u.budget));}
export function resolveHit(b,u,v,s,random=Math.random){
 const back=(facing(v,u)+2)%4===v.face,side=!back&&facing(v,u)!==v.face;const crit=random()<Math.min(1,u.agility*.005+(back?.20:side?.10:0));
 const allySupport=b.units.filter(a=>a.hp>0&&a.enemy===v.enemy&&dist(a,v)===1).length;
 const morale=n=>1+(b.morale[n]-50)*.004, idx=u.enemy?1:0;
 let strength=(u.attack+(s?.power||0))*(u.fierce?1.6:1)*(1-(s?.job==='Strategist'?(v.magicArmor||0):v.armor))*(v.guarding?.62:1)*Math.max(.78,1-allySupport*.07)*morale(idx)/morale(1-idx);
 if(s&&['Sword','Spear'].includes(u.job))strength*=back?1.35:side?1.15:1;
 const damage=Math.max(1,Math.round(strength*(crit?1.4:1)/(s?.hits||1)));
 if(s?.id==='Suppress'){v.tp=Math.max(0,v.tp-45);v.suppressed=45;v.counter=false;return {damage:0,crit:false};}
 if(['Pin','Strategy'].includes(s?.id))v.rooted=true;
 if(b.type==='enc'&&u.id>=42&&v.id===3)return {damage:0,crit:false};
 v.hp=Math.max(0,v.hp-damage);
 if(v.hp===0){u.kills++;u.xp+=Math.round((v.commander?50:30)+(5-(v.commander?50:30))*Math.min(10,Math.max(0,u.level-v.level))/10);const side=v.enemy?1:0;
  b.morale[side]=Math.max(0,b.morale[side]-(v.commander?20:10));b.morale[1-side]=Math.min(100,b.morale[1-side]+(v.commander?12:6));
  if(b.type==='enc'&&v.id===3&&u.id<2)b.events.captain=true;if(v.art===21)b.breachOpen=true;if(v.art===22)b.gateOpen=true;
  if(v.art===20)b.thunder=b.round+3;
 }
 return {damage,crit};
}
export function complete(b){
 const u=b.units,live=i=>u[i]?.hp>0,remaining=u.filter(v=>v.enemy&&v.hp>0);
 if(!live(0)||(b.type==='escort'&&!live(3))||(b.type==='siege'&&!live(4)))return 'defeat';
 if(b.type==='flank'&&!live(13)||b.type==='siege'&&!live(18))return 'victory';
 if(b.type==='enc'){
  const h=u[0],gate=remaining.some(v=>v.x<=12&&v.y>=17&&v.y<=24);
  if(!remaining.length||(b.events.arrival&&b.events.awe&&b.events.captain&&!gate&&h.x<=9&&h.y>=18&&h.y<=23))return 'victory';
 }else if(b.type==='escort'){
  if((b.events.wave2&&!remaining.length)||u[3].x<=9)return 'victory';
 }else if(!remaining.length)return 'victory';
 return '';
}
export function nextTurn(b){
 const u=b.units[b.active];u.initiative=Math.max(0,u.initiative-100);u.moved=false;u.attacked=false;u.rooted=false;
 b.serial++;if(u.id<2)b.heroesTurns[u.id]++;
 if(!b.cycles.includes(u.id))b.cycles.push(u.id);
 const eligible=b.units.filter(v=>v.hp>0&&!v.structure&&!v.sleeping&&!(b.type==='siege'&&v.id===4&&b.round<=5));
 if(eligible.every(v=>b.cycles.includes(v.id))){b.cycles=[];b.round++;}
 if(!eligible.length)return;
 const ticks=Math.max(0,Math.min(...eligible.map(v=>Math.ceil((100-v.initiative)/Math.max(1,v.speed)))));
 for(const v of eligible)v.initiative+=ticks*v.speed;
 const next=eligible.reduce((best,v)=>v.initiative>best.initiative?v:best);
 b.active=next.id;next.tp=Math.max(0,next.budget-(next.suppressed||0));next.suppressed=0;next.guarding=false;next.counter=false;next.fierce=false;
}

