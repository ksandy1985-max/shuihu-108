'use strict';
const KEY='shuihu.liangshan.long18.candidate.r1.';
const memory={};
let volatile=false;
const phases=['ready','dice','fork','land','move','drill','lap','ai','defend','fight','retreat','result','bag','choose','replace','over'];
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
function assert(ok){if(!ok)throw Error('存档内容不完整')}
const known=id=>typeof id==='string'&&Object.hasOwn(DB,id);
const pages=['detail','log','deck','atlas','hand','tile','help','order','estate','inventory','replaceConfirm'];
function verify(s){
 assert(s.v===1&&phases.includes(s.phase)&&integer(s.seed,0,4294967295)&&integer(s.turn,1)&&integer(s.batch,1,3));
 assert(s.lessons===undefined||s.lessons===1);
 assert(Array.isArray(s.nodes)&&s.nodes.length===22);
 const p=s.player,e=s.enemy;
 for(const x of [p,e]){
  assert(integer(x.silver)&&integer(x.pos,0,21)&&integer(x.jiama)&&integer(x.totalLaps)&&integer(x.outerLaps,0,x.totalLaps));
  for(const k of ['gate1','gate2'])assert(typeof x[k]==='boolean')
 }
 assert(heroIds.includes(p.heroId)&&integer(p.maxHp,1)&&integer(p.hp,1,p.maxHp)&&integer(p.cut,0,1)&&integer(p.shards,0,1));
 assert(Array.isArray(p.master)&&integer(p.master.length,12,20)&&p.master.every(known)&&Array.isArray(p.album)&&p.album.every(id=>heroIds.includes(id)));
 assert([p.draw,p.hand,p.discard,s.log,s.path,s.route,s.seen].every(Array.isArray));
 assert([s.skip,s.tactic,p.order,p.redraw].every(x=>typeof x==='boolean'));
 assert([...s.log,...s.seen].every(x=>typeof x==='string'));
 assert(s.phase==='over'?['player','enemy'].includes(s.winner):s.winner===null);
 const slots=[...p.draw,...p.hand,...p.discard];
 assert(slots.length===p.master.length&&new Set(slots).size===slots.length&&slots.every(x=>integer(x,0,slots.length-1)));
 assert([...s.path,...s.route].every(i=>integer(i,0,21))&&integer(s.die,0,6)&&integer(s.steps,0,7));
 assert(!s.guide||Object.hasOwn(tips,s.guide));
 const posted=new Set();
 for(let i=0;i<22;i++){
  let n=s.nodes[i],t=BOARD_TEMPLATE[i];
  assert(n.id===i&&n.name===t.name&&n.terrain===t.terrain&&n.kind===t.kind&&JSON.stringify(n.next)===JSON.stringify(t.next));
  assert([null,'player','enemy'].includes(n.owner)&&integer(n.level,0,3));
  if(n.owner){
   assert(n.kind==='land'&&integer(n.hp,1,n.maxHp)&&integer(n.maxHp,1)&&integer(n.armor));
   if(n.owner==='enemy')assert(n.level&&n.garrisonId==='gaoqiu_guard');
   else if(n.garrisonId){assert(heroIds.includes(n.garrisonId)&&!posted.has(n.garrisonId));posted.add(n.garrisonId)}
   if(n.level)assert(typeof n.garrisonName==='string'&&typeof n.chieftainTrait?.name==='string'&&Array.isArray(n.moves)&&n.moves.length===3&&n.moves.every(m=>integer(m.dmg)&&integer(m.armor)&&integer(m.heal)))
  }else assert(!n.level)
 }
 if(s.ui){
  const u=s.ui;assert(pages.includes(u.page)&&(!u.back||pages.includes(u.back)));
  if(u.page==='detail')assert(known(u.id));
  if(u.page==='tile')assert(integer(u.id,0,21));
  if(u.page==='replaceConfirm')assert(s.phase==='replace'&&integer(u.id,0,19))
 }
 const phase=s.phase,n=s.nodes[p.pos],enemyNode=s.nodes[e.pos];
 if(phase==='fork')assert(p.pos===5&&s.steps>0);
 if(phase==='dice')assert(s.die>0);
 if(phase==='defend')assert(enemyNode.owner==='player'&&enemyNode.level);
 if(phase==='land')assert(n.kind==='land');
 if(phase==='drill')assert(n.kind==='drill');
 if(phase==='move')assert(s.move&&integer(s.move.i,0,p.hand.length-1)&&integer(s.move.old,0,21)&&!n.level&&n.kind==='land'&&p.master[p.hand[s.move.i]]===s.nodes[s.move.old].garrisonId&&s.nodes[s.move.old].owner==='player');
 if(phase==='lap')assert(p.pos===0&&typeof s.lap.outer==='boolean'&&integer(s.lap.reward)&&integer(s.lap.bonus));
 if(phase==='result')assert(typeof s.notice.bonus==='boolean'&&typeof s.notice.defend==='boolean'&&typeof s.notice.title==='string'&&typeof s.notice.text==='string');
 if(phase==='over')assert(s[s.winner].pos===0);
 if(['bag','choose','replace'].includes(phase)){
  const q=s.pack;
  assert(typeof q.gold==='boolean'&&typeof q.source==='string'&&['walk','ai'].includes(q.back)&&Array.isArray(q.cards)&&q.cards.length===4&&items.includes(q.cards[3])&&new Set(q.cards).size===4);
  assert(q.cards.slice(0,3).every(id=>heroIds.includes(id)&&DB[id].batch<=s.batch)&&integer(q.selected,-1,3));
  if(phase==='replace')assert(q.selected>=0&&p.master.length===20)
 }else assert(!s.pack);
 if(['fight','retreat'].includes(phase)){
  const b=s.battle;
  assert(typeof b.defend==='boolean'&&typeof b.force==='boolean'&&integer(b.id,0,21)&&s.nodes[b.id].level>0&&integer(b.max,1));
  assert(b.id===(b.defend?e.pos:p.pos)&&s.nodes[b.id].owner===(b.defend?'player':'enemy'));
  assert(integer(b.round,1)&&integer(b.energy,0,3)&&integer(b.hp,1,b.max)&&integer(b.start,1,b.max)&&integer(b.pick,-1,p.hand.length-1));
  for(const k of ['armor','fee','block','vuln','weak','played'])assert(integer(b[k]));
  if(b.pick>=0)assert(DB[p.master[p.hand[b.pick]]].cost<=b.energy);
  if(b.line!==undefined){
   assert(Array.isArray(b.line)&&b.line.length>=2&&b.line.length<=3&&new Set(b.line).size===b.line.length);
   assert(b.line.every(i=>integer(i,0,p.hand.length-1))&&b.line[b.line.length-1]===b.pick);
   assert(b.line.reduce((n,i)=>n+DB[p.master[p.hand[i]]].cost,0)<=b.energy)
  }
  assert((!b.last||known(b.last))&&typeof b.info==='string')
 }else assert(!s.battle);
 return s
}
// Typo detection for offline transfers, not an authenticity check.
function checksum(str){
 let h=2166136261;
 for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
 return (h>>>0).toString(36)
}
function encode(s){
 const data=new TextEncoder().encode(JSON.stringify(s));let text='';
 for(let i=0;i<data.length;i+=8192)text+=String.fromCharCode(...data.subarray(i,i+8192));
 const payload=btoa(text);return 'LS18.'+checksum(payload)+'.'+payload
}
function decode(code){
 assert(typeof code==='string'&&code.length<300000);
 const [tag,hash,payload,...extra]=code.replace(/\s/g,'').split('.');
 assert(tag==='LS18'&&payload&&!extra.length&&checksum(payload)===hash);
 const json=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(payload),c=>c.charCodeAt(0)));
 return verify(JSON.parse(json,(k,v)=>{
  assert(!['__proto__','constructor','prototype'].includes(k)&&!(typeof v==='string'&&/[<>"'&]/.test(v)));return v
 }))
}
// Keep r1 keys and LS18 codes readable by earlier releases. A failed write
// stays available to copy in this tab but must never rotate into a disk backup.
function disk(slot){
 try{return localStorage.getItem(KEY+slot)}catch{volatile=true;return null}
}
function read(slot='auto'){return memory[slot]??disk(slot)}
function checked(raw){try{return decode(raw)}catch{return null}}
function restore(slot='auto'){return checked(read(slot))}
function persist(slot,raw){
 try{
  localStorage.setItem(KEY+slot,raw);
  return localStorage.getItem(KEY+slot)===raw
 }catch{return false}
}
function clearPending(){
 try{localStorage.removeItem(KEY+'pending')}catch{}
}
function recovery(){
 const raw=read(),auto=checked(raw);
 // A pending change can only supersede its own base, never a different valid save.
 if(!memory.auto){
  try{
   const journal=disk('pending');
   if(journal&&journal.length<610000){
    const j=JSON.parse(journal);
    if((j.base===null||typeof j.base==='string')&&(!auto||j.base===raw)){
     const data=checked(j.next);
     if(data)return {data,from:'中断进度'}
    }
   }
  }catch{}
 }
 if(auto)return {data:auto,from:''};
 for(const [slot,from] of [['backup','上次备份'],['manual','手动档']]){
  const data=restore(slot);if(data)return {data,from}
 }
 return {data:null,from:''}
}
function save(slot='auto'){
 const raw=encode(state);
 if(!checked(raw)){volatile=true;return false}
 const last=disk(slot);
 if(slot==='auto'&&last!==raw){
  const base=checked(last)?last:null;
  // Stage the new turn before replacing either durable copy. If space is
  // tight, still try the atomic single-key write; keep any good backup.
  persist('pending',JSON.stringify({base,next:raw}));
  if(base||!checked(disk('backup')))persist('backup',base||raw)
 }
 if(last===raw||persist(slot,raw)){
  delete memory[slot];
  if(slot==='auto')clearPending();
  volatile=Object.keys(memory).length>0;
  return true
 }
 memory[slot]=raw;volatile=true;return false
}
