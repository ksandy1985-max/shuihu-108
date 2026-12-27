'use strict';
// All decisions end at a serializable phase. A timer never pays, attacks or advances a turn.
const heroes = [...PILOTS,...ROSTER];
for(const h of heroes){
 h.id=h.hero_id;
 const art=ART_INDEX[h.id];
 if(art){
  if(!h.action.length)h.action=art.action;
  if(!h.portrait)h.portrait=art.action[0][1];
  if(!h.projectile)h.projectile=art.projectile;
  h.anchor=art.anchor
 }
}
if(heroes.length!==18||new Set(heroes.map(h=>h.id)).size!==18||new Set(heroes.map(h=>h.seat)).size!==18||
   heroes.filter(h=>h.batch===1).length<7)throw Error('检查 18 人配置与首批数量');
for(const h of heroes) h.homeTerrains=Object.keys(T).filter(t=>h.home==='全脉'||h.home.includes(T[t]));
const tools4=[
 ['xiunu','袖弩巧射','6伤，连击时再加3伤','6伤·连击',{dmg:6,combo:3}],
 ['zhaojia','招架','获得6点格挡','6格挡',{block:6}],
 ['jieliang','截粮','碎全甲，下次反击减5伤，得40两','碎甲·减伤',{smash:999,weak:5,cash:40}],
 ['yexi','夜袭','7真伤，抽1张，下一将必同脉','7真·抽1',{dmg:7,pierce:1,draw:1,force:1}]
].map(([id,name,desc,short,play])=>({id,name,skill:name,desc,short,play,cost:1,tier:'basic',portrait:'assets/'+id+'.jpeg',homeTerrains:[]}));
const DB=Object.fromEntries([...heroes,...tools4].map(h=>[h.id,h]));
const heroIds=heroes.map(h=>h.id),items=['jieliang','yexi'];
let state=null;
const P=()=>state.player, E=()=>state.enemy, N=id=>state.nodes[id], at=()=>N(P().pos), B=()=>state.battle;
const owned=who=>state.nodes.filter(n=>n.owner===who&&n.level);
const score=(who='player')=>computeTotalPrestige(who).total;
const log=t=>{state.log.unshift(t);state.log.length=Math.min(state.log.length,25)};
function random(n){
 state.seed=(Math.imul(1664525,state.seed)+1013904223)>>>0;
 return Math.floor(state.seed/4294967296*n)
}
function shuffle(arr){
 let a=arr.slice();
 for(let i=a.length-1;i>0;i--){let j=random(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function side(silver){return {silver,pos:0,jiama:RULES.initialHorse,gate1:false,gate2:false,totalLaps:0,outerLaps:0}}
function begin(heroId,seed){
 state={v:1,seed,turn:1,phase:'ready',player:side(RULES.cash),enemy:side(RULES.enemyCash),batch:1,
  nodes:BOARD_TEMPLATE.map(t=>({...t,owner:null,level:0,garrisonId:null,garrisonName:'',hp:0,maxHp:0,armor:0})),
  lessons:1,log:[],seen:[],guide:null,skip:false,pack:null,battle:null,die:0,steps:0,route:[],path:[],tactic:false,
  move:null,notice:null,winner:null,lap:null};
 RULES.seed.forEach(([id,l])=>seedEnemyGarrison(id,l,'禁军统领'));
 let main=DB[heroId],mates=shuffle(heroes.filter(h=>h.batch===1&&h.id!==heroId).map(h=>h.id)).slice(0,6);
 const deck=[heroId,heroId,...mates,...tools4.map(h=>h.id)];
 Object.assign(P(),{heroId,hp:main.maxHp,maxHp:main.maxHp,cut:1,shards:0,master:deck,hand:[0,2,10,8,9],
  draw:shuffle([1,3,4,5,6,7,11]),discard:[],album:[heroId,...mates],order:false,redraw:false});
 log(main.name+'携十二张牌出征，先占山头再连寨。');
 guide('start')
}
// New journeys use inline guidance. Older saves keep their pending tip and full controls.
function lesson(s=state){
 return s?.lessons===1&&!s.skip&&!s.winner?Math.min(3,1+s.player.totalLaps):0
}
function guide(key){
 if(state.lessons===1)return;
 if(state.skip||state.seen.includes(key)||state.guide)return;
 state.guide=key;state.seen.push(key)
}
function unlock(){
 const tier=score()>=RULES.gates[1]||P().totalLaps>=2?3:score()>=RULES.gates[0]||P().totalLaps>=1?2:1;
 if(tier>state.batch){state.batch=tier;log('第'+tier+'批好汉已入撕面池。')}
}
function deal(count){
 let p=P();
 while(count-->0){
  if(!p.draw.length){p.draw=shuffle(p.discard);p.discard=[]}
  if(!p.draw.length)break;
  p.hand.push(p.draw.shift())
 }
}
function refill(){deal(5-P().hand.length)}
function spend(i){let p=P();p.discard.push(p.hand.splice(i,1)[0])}
function cycle(){let p=P();p.discard.push(...p.hand);p.hand=[];refill()}
const handCard=i=>DB[P().master[P().hand[i]]];
function heal(n){P().hp=Math.min(P().maxHp,P().hp+n)}
function pay(from,to,n){
 const sum=Math.min(n,from.silver);
 from.silver-=sum;to.silver+=sum;return sum
}
function flag(n){
 Object.assign(n,{owner:'player',level:0,garrisonId:null,garrisonName:'草旗哨兵',hp:18,maxHp:18,armor:0});
 delete n.moves;delete n.chieftainTrait
}
function post(n,id,level){
 const s=calcGarrisonStatsV31(id,n.terrain,level);
 Object.assign(n,{owner:'player',level,garrisonId:id,garrisonName:id?s.name:'梁山寨兵',hp:s.maxHp,maxHp:s.maxHp,armor:s.startArmor,
  moves:s.moves,chieftainTrait:s.chieftainTrait})
}
const posting=id=>owned('player').find(n=>n.garrisonId===id);
function station(i,ok=false){
 let h=handCard(i),n=at(),old=posting(h.id);
 if(!h.batch||P().silver<h.build||n.level)return;
 if(old&&!ok){state.move={i,old:old.id};state.phase='move';return}
 if(old)flag(old);
 P().silver-=h.build;post(n,h.id,1);spend(i);refill();state.move=null;
 log(h.name+'驻守'+n.name+'，花费'+h.build+'两。');finish()
}
function upgrade(n,remote=false,free=false){
 let cost=free?0:UPGRADE_COSTS[n.level];
 if(n.owner!=='player'||!n.level||n.level>=3||P().silver<cost)return;
 P().silver-=cost;post(n,n.garrisonId,n.level+1);log(n.name+'升至'+n.level+'级，耗银'+cost+'两。');
 if(remote){P().order=false;state.phase='ready'}else finish()
}
function target(){return owned('enemy').sort((a,b)=>getTileValuation(b)-getTileValuation(a)||b.hp-a.hp)[0]}
function tactic(i){
 const id=handCard(i).id;
 if(state.tactic||!items.includes(id))return;
 if(id==='jieliang'){
  const cash=Math.max(RULES.foodMin,Math.round(E().silver*RULES.foodRate));
  E().silver=Math.max(0,E().silver-cash);P().silver+=cash;log('截粮得银'+cash+'两。')
 }else{
  const n=target();if(!n)return;
  n.hp=Math.max(1,Math.round(n.hp*(1-RULES.raidRate)));n.armor=0;log('夜袭'+n.name+'，破尽护甲，余血'+n.hp+'。')
 }
 spend(i);refill();state.tactic=true
}
function roll(){
 state.die=1+random(6);state.phase='dice';state.path=[];state.route=[]
}
function go(delta){
 if(Math.abs(delta)>1||delta&&!P().jiama||state.die+delta<1)return;
 if(delta)P().jiama--;
 state.steps=state.die+delta;state.route=[];walk()
}
function walk(first){
 let p=P();
 while(state.steps>0){
  if(p.pos===5&&!first){state.phase='fork';guide('fork');return}
  p.pos=first||at().next[0];first=null;state.steps--;state.route.push(p.pos);
  if(p.pos===9&&!p.gate2){p.gate2=true;p.jiama+=RULES.northHorse;log('金沙滩关盖北印，得甲马一枚。')}
  if(p.pos===14&&!p.gate1){p.gate1=true;heal(RULES.eastHeal);log('朱贵水亭盖东印，气血恢复'+RULES.eastHeal+'。')}
  if(!p.pos&&cross('player'))return;
  if(at().kind==='noodle'){pack(false,at().name,'walk');return}
 }
 let n=at();state.phase='land';
 if(n.kind==='drill'){state.phase='drill';return}
 if(n.kind!=='land'){log('行至'+n.name+'。');finish();return}
 guide(n.owner==='enemy'?'attack':!n.level?'build':'upgrade')
}
function win(who){state.winner=who;state.phase='over';state.guide=null}
function cross(who){
 let p=state[who],mine=who==='player';
 if(score(who)>=TARGET_PRESTIGE){win(who);return true}
 if(!p.gate1)return false;
 const outer=p.gate2,lands=owned(who);
 const reward=outer?OUTER_LAP_REWARDS[Math.min(p.outerLaps++,2)]:INNER_LAP_REWARD;
 const bonus=lands.length*RULES.commission[+outer]+lands.filter(n=>n.terrain==='market'&&DB[n.garrisonId]?.homeTerrains.includes('market')).length*RULES.shop+(lands.some(n=>n.garrisonId==='songjiang')?RULES.song:0);
 p.silver+=reward+bonus;p.totalLaps++;p.gate1=p.gate2=false;
 if(outer)p.jiama+=RULES.outerHorse;
 log((mine?'我方':'高俅')+(outer?'外圈':'内圈')+'赏银'+reward+'两，寨息'+bonus+'两。');
 if(mine){
  heal(RULES.lapHeal[+outer]);p.cut=1;p.order=p.totalLaps>=RULES.refillUnlock;p.redraw=p.totalLaps>=RULES.redrawUnlock;
  state.lap={outer,reward,bonus};state.phase='lap';unlock();guide('lap'+Math.min(2,p.totalLaps))
 }
 if(score(who)>=TARGET_PRESTIGE){win(who);return true}
 return mine
}
function choices(gold){
 let pool=shuffle(heroes.filter(h=>h.batch<=state.batch)),best=pool.find(h=>h.tier==='ssr');
 if(gold&&best)pool=[best,...pool.filter(h=>h!==best)];
 return [...pool.slice(0,3).map(h=>h.id),items[random(2)]]
}
function pack(gold,source,back){
 unlock();state.pack={gold,source,back,cards:choices(gold),selected:-1};state.phase='bag';guide('bag')
}
function claim(replace){
 let p=P(),q=state.pack,id=q.cards[q.selected];
 if(!id)return;
 if(p.master.length>=DECK_MAX_LIMIT){
  if(replace===undefined){state.phase='replace';return}
  if(!Number.isInteger(replace)||replace<0||replace>=DECK_MAX_LIMIT)return;
  p.master[replace]=id
 }else p.draw.unshift(p.master.push(id)-1);
 if(DB[id].batch&&!p.album.includes(id))p.album.push(id);
 log(q.source+'收下'+DB[id].name+'，牌组'+p.master.length+'/20。');leaveBag()
}
function leaveBag(){let q=state.pack;state.pack=null;q.back==='walk'?walk():finish()}
function finish(){
 unlock();if(P().pos===0&&score()>=TARGET_PRESTIGE){win('player');return}
 state.phase='ai'
}
function aiPlan(die){
 const e=E(),rush=score('enemy')>=TARGET_PRESTIGE,plans=[];
 for(let diff of [0,-1,1]){
  if(diff&&(!e.jiama||die+diff<1))continue;
  for(let inner of [false,true]){
   const {path,endId}=simulatePath(e.pos,die+diff,inner),n=N(endId);
   const chain=n.owner==='player'&&n.level&&getChainCount('player',n.terrain)>=2;
   let weight=chain?2000+getTileValuation(n):n.kind!=='land'?5:n.owner==='player'?(n.level?-getTileToll(n):80):n.owner?30:50;
   if(diff)weight-=100;
   if(rush)weight=(path.includes(0)?9000:0)+(path.includes(20)?4000:0)+diff*10+(chain?5:0);
   plans.push({path,weight,diff,chain:!!chain})
  }
 }
 return plans.sort((a,b)=>b.weight-a.weight)[0]
}
function ai(){
 const e=E(),die=random(6)+1,a=aiPlan(die);
 if(a.diff)e.jiama--;
 state.path=[];
 for(let id of a.path){
  e.pos=id;state.path.push(id);
  if(id===9){e.gate2=true;e.jiama+=RULES.northHorse}
  if(id===14)e.gate1=true;
  if(!id&&cross('enemy'))return
 }
 let n=N(e.pos),msg='高俅掷'+die+(a.diff?(a.diff>0?'+1':'−1'):'')+'至'+n.name;
 if(n.kind==='land'){
  if(!n.owner&&e.silver>=RULES.baseBuild){e.silver-=RULES.baseBuild;seedEnemyGarrison(n.id,1,'禁军先锋');msg+='，立官寨'}
  else if(n.owner==='enemy'&&n.level<3&&e.silver>=UPGRADE_COSTS[n.level]+RULES.enemyReserve){
   e.silver-=UPGRADE_COSTS[n.level];seedEnemyGarrison(n.id,n.level+1,'禁军精锐');msg+='，升至'+n.level+'级'
  }else if(n.owner==='player'){
   if(!n.level){seedEnemyGarrison(n.id,1,'禁军先锋');msg+='，拔草旗'}
   else if(a.chain){state.phase='defend';log(msg+'，强拆连寨！');guide('defend');return}
   else msg+='，缴银'+pay(e,P(),getTileToll(n)+(n.garrisonId==='yanqing'?30:0))+'两'
  }
 }
 log(msg+'。');nextTurn()
}
function nextTurn(){
 state.turn++;state.phase='ready';state.die=0;state.tactic=false;cycle();unlock()
}
function autoGuard(){
 const n=N(E().pos),c=n.chieftainTrait;
 const strength=n.hp+n.armor+(c.bonusDmg||0)+(c.selfArmor||0)+(c.heal||0)+(c.break||0)+(c.weaken||0)+(c.piercing?6:0)+(c.trueHit||0);
 if(strength>=RULES.autoDamage){
  n.hp=Math.max(1,n.hp-RULES.autoAttrition+(c.heal||0));log(n.name+'守住了，收银'+pay(E(),P(),getTileToll(n)+(c.stealSilver||0))+'两。')
 }else{seedEnemyGarrison(n.id,1,'高俅亲军');log(n.name+'失守，连寨被拆。')}
 nextTurn()
}
