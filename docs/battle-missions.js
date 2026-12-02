import {at,blocked,canHit,dist,directions,paths,key} from './battle-rules.js';

export function stormIsDue(b){return b.type==='siege'&&b.active===18&&b.round>=b.thunder&&b.units.some(v=>v.art===20&&v.hp>0);}
export function applyStorm(b){
 const pillars=b.units.filter(v=>v.art===20&&v.hp>0).length;
 b.thunder=b.round+4;
 return b.units.filter(v=>!v.enemy&&v.hp>0).map(v=>{
  const damage=Math.min(v.hp,Math.max(1,Math.round(v.maxHP*(pillars===1?.12:.23))));v.hp-=damage;return [v,damage];
 });
}
function openNear(b,x,y,reserved=new Set()){
 const seen=new Set(),q=[[x,y]];for(let i=0;i<q.length&&i<800;i++){
  const p=q[i],k=key(...p);if(seen.has(k))continue;seen.add(k);
  if(!blocked(b,...p)&&!at(b,...p)&&!reserved.has(k))return p;
  for(const [dx,dy] of directions)q.push([p[0]+dx,p[1]+dy]);
 }return null;
}
export function cartStep(b){
 const cart=b.units[3];const foes=b.units.filter(v=>v.enemy&&v.hp>0);
 const threat=(puller=false)=>foes.some(v=>dist(v,cart)<=3||(puller&&dist(v,{x:cart.x-1,y:cart.y})<=3));
 if(!b.events.secured&&threat())return '수레 주변의 적을 물리쳐 주세요.';
 b.events.secured=true;const before=cart.x,steps=threat(true)?2:3;
 for(let n=0;n<steps&&cart.x>9;n++){if(n>=2&&threat(true))break;const a=at(b,cart.x-1,cart.y),z=at(b,cart.x-2,cart.y);
  if((a&&a!==cart)||(z&&z!==cart)||blocked(b,cart.x-2,cart.y))break;cart.x--;}
 if(before===cart.x)return '수레 앞길이 막혔습니다. 길을 열어 주세요.';
 b.cartTurns++;const wave=b.cartTurns>=4&&!b.events.wave1?1:b.cartTurns>=9&&b.events.wave1&&!b.events.wave2?2:0;
 if(wave){
  const ids=wave===1?[12,13,15]:[14,16,17],rows=wave===1?[20,23,24]:[24,20,23],cells=[],taken=new Set();
  for(const y of rows){const p=openNear(b,Math.min(44,cart.x+3),y,taken);if(p){cells.push(p);taken.add(key(...p));}}
  if(cells.length===3){ids.forEach((id,i)=>{const u=b.units[id];[u.x,u.y]=cells[i];u.hp=u.maxHP;u.initiative=100;u.steps=u.job==='Bow'?3:4;});b.events['wave'+wave]=true;return wave===1?'저기 수레다! 한 놈도 놓치지 마라!':'아직 사거리 안이다! 쏴라!';}
 }return '수레가 서쪽으로 '+(before-cart.x)+'칸 이동했습니다.';
}
export function missionAfter(b){
 if(b.type==='enc'){
  const cycles=b.units[1].hp>0?Math.min(...b.heroesTurns):b.heroesTurns[0],remaining=b.units.filter(u=>u.hp>0&&u.enemy);
  if(cycles>=1||b.units[0].x<=15)for(const v of b.units.slice(2,6))v.sleeping=false;
  if(cycles>=2&&!b.events.warning){b.events.warning=true;return 'encWarning';}
  if(cycles>=3&&!b.events.arrival){
   b.events.arrival=true;
   const group=remaining.filter(v=>v.id!==3).sort((a,c)=>remaining.filter(v=>dist(c,v)<5).length-remaining.filter(v=>dist(a,v)<5).length)[0]||b.units[0];
   for(let i=42;i<=44;i++){const u=b.units[i],p=openNear(b,group.x+(i===43?2:-2),group.y+(i-43)*2);if(p){[u.x,u.y]=p;u.hp=u.maxHP;u.initiative=[180,160,170][i-42];u.qi=100;}}
   return 'encArrival';
  }
  if(b.events.arrival&&!b.events.awe&&b.units.slice(42).some(u=>u.signature)){b.events.awe=true;return 'encAwe';}
  if(b.events.arrival&&!b.events.retreat&&(remaining.length<=9||b.units[2].hp<260)){b.units[2].hp=0;b.events.retreat=true;return '황건군 장수 · 퇴각한다! 남은 병력은 뒤따라라!';}
 }
 if(b.type==='siege'&&!b.gateOpen&&b.units.slice(0,4).some(v=>v.hp>0&&dist(v,{x:31,y:20})<=1)){
  b.gateOpen=true;b.units[45].hp=0;return '성문의 빗장을 풀었습니다. 본대가 진격합니다.';
 }
 return '';
}
function distances(b,goals,unit){
 // Work backwards from the target area so a blocked corner cannot trap the AI.
 const distances=new Map(),q=[];
 for(const goal of goals){if(!goal)continue;const gkey=key(goal.x,goal.y);if(distances.has(gkey))continue;distances.set(gkey,0);q.push([goal.x,goal.y]);}
 for(let i=0;i<q.length;i++){
  const [x,y]=q[i],n=distances.get(key(x,y))+1;
  for(const [dx,dy] of directions){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(distances.has(k)||blocked(b,nx,ny))continue;
   const occ=at(b,nx,ny);if(occ&&occ!==unit&&occ.enemy!==unit.enemy&&!occ.structure)continue;
   distances.set(k,n);q.push([nx,ny]);}
 }return distances;
}
export function aiDecision(b,u){
 const enemy=b.units.filter(v=>v.hp>0&&v.enemy!==u.enemy);
 if(!enemy.length)return {};
 if(b.type==='siege'&&u.id===18)return {target:enemy.find(v=>canHit(b,u,v))};
 if(b.type==='enc'&&u.id>=42&&!u.signature)return {signature:true};
 if(b.type==='enc'&&u.enemy&&!b.events.arrival&&Math.min(...enemy.map(v=>dist(u,v)))>8+Math.min(...b.heroesTurns)*3)return {};
 const immediate=enemy.filter(t=>canHit(b,u,t)).sort((a,c)=>a.hp/a.maxHP-c.hp/c.maxHP);
 if(immediate.length&&!u.attacked&&u.tp>=40)return {target:immediate[0]};
 if(u.moved||u.rooted)return {};
 const moves=paths(b,u);if(!moves.size)return {};
 let preferred=[...enemy].sort((a,c)=>dist(u,a)-dist(u,c));
 if(b.type==='siege'&&!u.enemy&&!b.gateOpen){
  const barrier=b.units[u.x<22?44:45];if(barrier.hp>0&&(!u.auto||!preferred.length||dist(u,preferred[0])>5))preferred=[barrier];
 }
 const nearest=preferred[0];if(!nearest)return {};
 let best=null,bestScore=Infinity,target=null;
 for(const steps of moves.values()){
  const [x,y]=steps.at(-1),p={x,y};
  if((u.tp-steps.length*10)>=40&&!u.attacked){const hit=preferred.find(v=>canHit(b,u,v,null,p));if(hit){
   const score=steps.length+hit.hp/hit.maxHP;if(score<bestScore){bestScore=score;best=steps;target=hit;}
  }}
 }
 if(!best){
  const goals=directions.map(([dx,dy])=>({x:nearest.x+dx,y:nearest.y+dy})).filter(t=>!blocked(b,t.x,t.y));
  const cost=distances(b,goals,u);let bestCost=cost.get(key(u.x,u.y))??Infinity;
  for(const steps of moves.values()){const p=steps.at(-1),c=cost.get(key(...p))??Infinity;if(c<bestCost){bestCost=c;best=steps;}}
 }
 return {path:best,target};
}

