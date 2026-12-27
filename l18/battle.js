'use strict';
const marshal={name:'太尉威压',desc:'每轮搜刮25两',stealSilver:25};
const assault=[['禁军蹴鞠',11,0],['太尉护卫',8,8],['殿帅重击',15,0]].map(([label,dmg,armor])=>({label,dmg,armor,heal:0}));
function fight(defend=false){
 let n=N(defend?E().pos:P().pos);
 state.phase='fight';
 state.battle={id:n.id,defend,hp:defend?RULES.defenseHp:n.hp,max:defend?RULES.defenseHp:n.maxHp,
  start:defend?RULES.defenseHp:n.hp,armor:defend?RULES.defenseArmor:n.armor,fee:getTileToll(n),round:1,energy:3,
  block:0,played:0,force:false,vuln:0,weak:0,pick:-1,last:null,info:'轻点手牌看效果，确认出牌才耗豪气。'};
 refill();guide('fight')
}
const moves=()=>B().defend?assault:N(B().id).moves;
const trait=()=>B().defend?marshal:N(B().id).chieftainTrait;
const moveIndex=()=> (B().round-1)%3;
function forecast(){
 const b=B(),m=moves()[moveIndex()],t=trait();
 const dmg=Math.max(0,m.dmg+(t.bonusDmg||0)-b.weak);
 return {dmg,taken:Math.max(0,dmg-(t.piercing?0:b.block)),armor:m.armor+(t.selfArmor||0),heal:m.heal+(t.heal||0),loot:t.stealSilver||0}
}
function plan(h){
 const b=B(),s=h.play,combo=b.played>0,armored=b.armor>0;
 const match=!!h.batch&&(b.force||h.homeTerrains.includes(N(b.id).terrain));
 const base=(s.dmg||0)+(combo?s.combo||0:s.first||0)+(armored?s.armorHit||0:0);
 const per=Math.round(Math.round(base*(match?1.5:1))*(b.vuln?1.5:1));
 const hits=(s.hits||1)+(b.vuln?s.vulnHit||0:0);
 const damage=per*hits,armor=Math.max(0,b.armor-(s.smash||0));
 const lost=Math.min(b.hp,Math.max(0,damage-(s.pierce?0:armor)));
 const block=Math.round((s.block||0)*(match&&s.homeBlock?1.5:1))+(combo?s.comboBlock||0:0);
 return {per,hits,match,block,damage,lost,remaining:s.pierce?armor:Math.max(0,armor-damage),
  draw:(s.draw||0)+(combo?s.comboDraw||0:0)+(armored?s.armorDraw||0:0),
  loot:(s.loot||0)+(armored?s.armorLoot||0:0)}
}
function play(){
 let b=B(),i=b.pick,h=handCard(i);if(!h||b.energy<h.cost)return;
 let s=h.play,a=plan(h);
 b.energy-=h.cost;b.played++;b.pick=-1;b.last=h.id;
 b.force=!!s.force||(!h.batch&&b.force);
 b.hp-=a.lost;b.armor=a.remaining;b.block+=a.block;b.vuln+=s.vuln||0;b.weak+=s.weak||0;
 let money=pay(E(),P(),a.loot)+(s.cash||0);P().silver+=s.cash||0;
 P().hp=Math.max(1,P().hp-(s.hurt||0));heal(s.heal||0);
 spend(i);deal(a.draw);
 b.info=h.skill+' · '+[a.match?'同脉':'',a.damage?'扣血'+a.lost:'',a.block?'格挡+'+a.block:'',s.smash?'碎甲':'',s.vuln?'破甲+'+s.vuln:'',a.draw?'抽'+a.draw:'',money?'得银'+money:'',s.force?'下将同脉':'',s.weak?'断粮':''].filter(Boolean).join(' ');
 if(!b.hp)settle(true)
}
// 驻寨者在高俅每次行动后助阵。普通伤害先消甲，花荣与张清走真伤。
function support(b){
 const c=N(b.id).chieftainTrait;
 b.armor=Math.max(0,b.armor-(c.break||0));
 const strike=(c.bonusDmg||0)+(c.piercing?N(b.id).moves[moveIndex()].dmg:0);
 const lost=(c.trueHit||0)+Math.max(0,strike-(c.piercing?0:b.armor));
 if(!c.piercing)b.armor=Math.max(0,b.armor-strike);
 b.hp=Math.max(0,b.hp-lost);
 b.block=c.selfArmor||0;b.weak=c.weaken||0;
 heal(c.heal||0);pay(E(),P(),c.stealSilver||0);
 b.info+=' · '+c.name+'助阵'
}
function counter(){
 let b=B(),f=forecast();
 P().hp=Math.max(0,P().hp-f.taken);let taken=pay(P(),E(),f.loot);
 b.hp=Math.min(b.max,b.hp+f.heal);b.armor+=f.armor;
 b.info=moves()[moveIndex()].label.split(/[+ ]/)[0]+' · 我方失血'+f.taken+(f.armor?' 敌甲+'+f.armor:'')+(taken?' 失银'+taken:'');
 if(!P().hp){P().hp=Math.round(P().maxHp*RULES.defeatHeal);settle(false,true);return}
 b.block=0;b.weak=0;
 if(b.defend){support(b);if(!b.hp){settle(true);return}}
 b.round++;b.vuln=Math.max(0,b.vuln-1);b.energy=3;b.pick=-1;b.played=0;b.last=null;cycle()
}
const discount=()=>!B().defend&&P().cut>0&&B().hp<B().start;
const due=()=>discount()?Math.max(RULES.minFee,Math.round(B().fee*B().hp/B().start)):B().fee;
function settle(won,ko=false){
 let b=B(),n=N(b.id),text,bonus=false;
 if(b.defend){
  if(won)text='击退高俅，收买路钱'+pay(E(),P(),b.fee)+'两。';
  else{seedEnemyGarrison(n.id,1,'高俅亲军');text=n.name+'被攻破，改悬官旗。'}
 }else if(won){
  // An already posted chief keeps the old post. No silent relocation.
  post(n,posting(P().heroId)?null:P().heroId,Math.min(2,n.level||1));
  bonus=++P().shards>=2;if(bonus)P().shards-=2;
  text='免买路钱，接管'+n.name+'为'+n.level+'级寨，'+n.garrisonName+'驻守。'+(bonus?'两片换金袋一包。':'得碎片一枚。')
 }else{
  n.hp=b.hp;n.armor=b.armor;
  const cut=discount(),fee=due(),paid=pay(P(),E(),fee);
  if(cut)P().cut=0;
  text='敌寨保留'+b.hp+'血、'+b.armor+'甲。'+(cut?'折费 '+b.fee+' → '+fee+' 两。':'')+'实付'+paid+'两。'
 }
 if(ko)text+=' 主将休整至'+P().hp+'血。';
 state.notice={title:won?(b.defend?'守寨大捷':'夺寨大捷'):ko?'兵败收营':'鸣金收兵',text,bonus,defend:b.defend};
 log(text);state.phase='result';refill();state.battle=null
}
function afterBattle(){
 let q=state.notice;state.notice=null;
 if(q.defend)nextTurn();else if(q.bonus)pack(true,'夺寨碎片','ai');else finish()
}

// Draft indices always refer to the original hand. Resolve by deck slot after each draw.
// A single pick from an older save is a valid one-card draft.
function draft(b=B()){
 return b.line|| (b.pick<0?[]:[b.pick])
}
function rehearse(line){
 const original=state,slots=P().hand.slice(),steps=[];
 if(!line.length||line.length>3||new Set(line).size!==line.length)return null;
 try{
  // The regular resolver mutates state, including draw order and RNG. Never expose the copy
  // to render/save until the whole sequence is valid and explicitly committed.
  state=JSON.parse(JSON.stringify(original));
  const b=B();
  delete b.line;
  for(const i of line){
   if(!B()||!Number.isInteger(i)||i<0||i>=slots.length)return null;
   const pos=P().hand.indexOf(slots[i]),h=handCard(pos);
   if(!h||h.cost>b.energy)return null;
   const effect=plan(h);
   steps.push({h,...effect});
   b.pick=pos;play()
  }
  const lost=original.battle.hp-b.hp;
  if(steps.length>1&&B())b.info=steps.map(x=>x.h.name).join('、')+' · 扣血 '+lost+' · 格挡 '+b.block;
  return {next:state,steps,lost,energy:b.energy,armor:b.armor,block:b.block,hp:b.hp,
    counter:B()?forecast().taken:0,draw:steps.reduce((n,x)=>n+x.draw,0)}
 }finally{state=original}
}
function setDraft(line){
 const b=B();
 if(line.length&&!rehearse(line))return false;
 b.pick=line.length?line[line.length-1]:-1;
 if(line.length>1)b.line=line;else delete b.line;
 return true
}
