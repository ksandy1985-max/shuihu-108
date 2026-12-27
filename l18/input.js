'use strict';
let warned=false,survey=false,returnTo=null,toastTimer=0,frameJob=0;
const toast=t=>{let el=document.querySelector('#toast');el.textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',1800)};
app.addEventListener('error',ev=>{
 if(ev.target.tagName!=='IMG')return;
 if(ev.target.id==='actor'&&ev.target.isConnected)ev.target.parentNode.innerHTML=card((DB[ev.target.dataset.hero]||DB[P().heroId]).id);
 else ev.target.remove()
},true);
function start(){
 begin(selected,crypto.getRandomValues(new Uint32Array(1))[0]);modal=null;survey=false
}
// Keep one reversible board action in memory. Never roll back a roll, revealed bag,
// enemy turn, committed attack or loaded save.
let undoStep=null;
const reversible={station:'驻寨',relocate:'移防',pass:'放行',flag:'立旗',pay:'付银',rest:'休整',
 upgrade:'升寨',free:'升寨',item:'锦囊',boost:'遥升'};
// The turn is already saved before this player starts. It never mutates game state.
let movie=null;
const guardTicks=[0,500,620,740,870,980];
const guardURL=t=>'assets/guard/'+t+'.webp';
const decoded=new Map();
function preload(src){
 if(decoded.has(src))return decoded.get(src);
 const image=new Image();image.src=src;
 const ready=image.decode().then(()=>image,()=>{decoded.delete(src);return null});
 decoded.set(src,ready);
 if(decoded.size>24)decoded.delete(decoded.keys().next().value);
 return ready
}
function prepare(h,defend){
 const urls=h.action.map(a=>a[1]);
 if(!defend)urls.push(...guardTicks.map(guardURL));
 if(h.projectile)urls.push(h.projectile);
 return Promise.all(urls.map(preload))
}
// Horizontal corrections in 1536px source space, never scale either sprite.
function stance(h,pose){
 const offset=ART_INDEX[h.id]?.shift?.[pose];
 if(offset!==undefined)return offset;
 if(h.id==='likui')return pose===740?-142:pose===500?-75:pose>=650?-100:-80;
 if(h.id==='luzhishen')return pose===740?-143:pose===500?-115:-120;
 if(h.id==='chenda')return pose===740?-49:pose===920?-94:-127;
 return 0
}
function poseAt(h,t,interval=0,prior=-1){
 let pose=0,guard=0,arrow=null;
 for(const [tick] of h.action)if(t>=tick)pose=tick;else break;
 for(const tick of guardTicks)if(t>=tick)guard=tick;
 // Reserve the last two refreshes before the second hit for short wind-ups.
 // At 15 Hz this opens the turn at 606.67 ms. Never predict a hit or step back.
 const windup=ART_INDEX[h.id]?.windup;
 if(windup&&t>=580&&t<740){
  const [turn,drive]=windup,step=Math.min(1000/15,Math.max(0,interval));
  if(t>=740-step||prior===drive)pose=drive;
  else if(pose!==drive&&(t>=740-2*step||prior===turn))pose=turn
 }
 const impact=t>=500&&t<580?1:t>=740&&t<820?2:0;
 // Drawn bow has an arrow baked in. Only launch alongside the empty-string pose.
 if(h.id==='huarong'){
  const [start,end,x,y,target]=t<630?[416,500,1156,339,1347]:[714,740,1216,349,1299];
  if(t>=start&&t<end+52){
   pose=end;
   arrow={x:x+(target-x)*Math.min(1,(t-start)/(end-start)),y}
  }
 }
 const recoil=t<580?0:t<620?(t-580)/40:t<740?(740-t)/120:
  t<820?0:t<870?(t-820)/50:t<980?(980-t)/110:0;
 return {pose,guard,impact,arrow,recoil}
}
// Keep both hit cues if a long refresh delay crossed a complete attack window.
function sampleTime(t,n){
 if(n===0&&t>=500)return Math.min(t,579);
 if(n===1&&t>=740)return Math.min(t,819);
 return t
}
function stopMovie(){
 if(!movie)return;
 cancelAnimationFrame(frameJob);clearTimeout(movie.timer);movie=null;
 render()
}
// Emit from the tips of the actual casting frame. One spark and one resolution per hit.
function castRays(layer,h,pose,hit,x,y){
 const tips=ART_INDEX[h.id]?.emitters?.[hit-1];
 if(!tips)return;
 const paths=tips.map(([sx,sy])=>{
  sx+=stance(h,pose);
  const bend=sy>y?44:-22;
  return 'M'+sx+' '+sy+' Q'+((sx+x)/2+bend)+' '+((sy+y)/2-20)+' '+x+' '+y
 });
 layer.insertAdjacentHTML('beforeend','<svg class="castRays" aria-hidden="true" viewBox="0 0 1536 1024"><path d="'+paths.join(' ')+'"/></svg>')
}
function animateLine(steps,before){
 const duel=app.querySelector('.duel');
 if(!duel||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 const scene=app.querySelector('.scene'),actor=duel.querySelector('.actor');
 const guard=duel.querySelector('.guard'),foe=guard||duel.querySelector('.enemyCard');
 const caption=app.querySelector('.forecast');
 const token=movie={timer:0};
 scene.inert=true;
 app.insertAdjacentHTML('beforeend',btn('fast','跳过演出','skipShow'));
 const layer=document.createElement('div');layer.className='impactLayer';duel.append(layer);
 let i=0;
 const hp=before.hp;
 let dealt=0;
 function next(){
  if(movie!==token)return;
  if(i===steps.length){stopMovie();return}
  const {h,lost,remaining,block}=steps[i++];
  const isActor=!!h.action?.length;
  layer.replaceChildren();
  actor.innerHTML=actorImage(h);placeActor(h);
  if(guard)guard.src=guardURL(0);
  foe.style.translate='';
  const traitLine=app.querySelector('.trait');
  traitLine.textContent=traitLine.textContent.split('　')[0];
  app.querySelector('.self b').textContent=before.energy-steps.slice(0,i).reduce((sum,x)=>sum+x.h.cost,0)+'/3';
  caption.textContent=h.name+' · '+h.skill+'　'+i+' / '+steps.length;
  const length=isActor?1060:460;
  let start,lastElapsed=0,prior=-1,prevGuard=-1,cues=0,shown=false;
  const arrow=h.projectile?new Image():null;
  if(arrow){arrow.src=h.projectile;arrow.className='shotArrow';arrow.hidden=true;layer.append(arrow)}
  const el=actor.querySelector('img#actor');
  const missing=()=>{actor.innerHTML=card(h.id)};
  const art=new Map(h.action||[]);
  function tick(now){
   if(movie!==token)return;
   if(start===undefined)start=now;
   const elapsed=now-start,t=isActor?sampleTime(elapsed,cues):elapsed;
   const frame=isActor?poseAt(h,t,elapsed-lastElapsed,prior):{impact:t>=90&&t<200?1:0,recoil:0};
   lastElapsed=elapsed;
   const {pose,impact,arrow:flight}=frame;
   if(el&&prior!==pose){
    prior=pose;el.src=art.get(pose);
    el.style.translate=stance(h,pose)/15.36+'% 0';
    actor.dataset.pose=pose
   }
   if(arrow){
    arrow.hidden=!flight;
    if(flight){
     arrow.style.left=(.96+(flight.x-492*.7)*66.954/1536)+'%';
     arrow.style.top=(flight.y-64*.7)/10.24+'%'
    }
   }
   if(guard&&isActor&&frame.guard!==prevGuard){
    prevGuard=frame.guard;guard.src=guardURL(prevGuard)
   }
   foe.style.translate=(isActor?frame.recoil*2:impact?1:0)+'% 0';
   if(impact>cues){
    cues=impact;
    if(h.id==='wuyong')layer.insertAdjacentHTML('beforeend','<i class="fanTrail"></i>');
    const [x,y]=ART_INDEX[h.id]?.impacts?.[impact-1]||({wusong:[[1374,297],[1380,237]],likui:[[1352,329],[1299,348]],luzhishen:[[1334,559],[1303,523]],chenda:[[1316,466],[1378,224]],wuyong:[[1352,319],[1320,305]],huarong:[[1347,339],[1299,349]]})[h.id]?.[impact-1]||[1330,426];
    castRays(layer,h,pose,impact,x,y);
    layer.insertAdjacentHTML('beforeend','<i class="spark" style="left:'+(.96+x*66.954/1536-2.5)+'%;top:'+(y/10.24-5.6)+'%"></i>');
    foe.classList.add('struck')
   }
   if(!impact)foe.classList.remove('struck');
   if(!shown&&t>=(isActor?560:90)){
    shown=true;dealt+=lost;
    layer.insertAdjacentHTML('beforeend','<span class="hitValue">'+(lost?'−'+lost:block?'挡+'+block:h.play.vuln?'破甲':h.play.smash?'碎甲':'格挡')+'</span>');
    app.querySelector('.opponent').textContent=(before.defend?'太尉高俅':'守将')+'　血 '+(hp-dealt)+' / '+before.max+'　甲 '+remaining
   }
   if(elapsed>=length&&t===elapsed&&(!isActor||cues===2)){
    foe.classList.remove('struck');next();return
   }
   frameJob=requestAnimationFrame(tick)
  }
  if(!isActor){frameJob=requestAnimationFrame(tick);return}
  // Bound cold-start waits, including a failed connection; skip never replays a command.
  token.timer=setTimeout(()=>{if(movie===token)stopMovie()},6000);
  prepare(h,before.defend).then(images=>{
   if(movie!==token)return;
   clearTimeout(token.timer);
   if(images.some(x=>!x)){missing();token.timer=setTimeout(next,400);return}
   frameJob=requestAnimationFrame(tick)
  })
 }
 next();return true
}
function dispatch(action){
 if(movie){if(action==='fast')stopMovie();return}
 if(typeof LiangshanHub!=='undefined'&&LiangshanHub.handle(action))return;
 let [op,arg]=action.split(':'),i=Number(arg),s=state,played=null,p=s?.player;
 const prior=s&&Object.hasOwn(reversible,op)?encode(s):null;
 const scroll=op==='unpick'||op==='clear'||op==='preview'?app.querySelector('.hand')?.scrollLeft:0;
 cancelAnimationFrame(frameJob);
 switch(op){
  case 'pick':selected=arg;break;
  case 'new':if(read()||recovery().data)modal='confirmNew';else start();break;
  case 'begin':start();break;
  case 'continue':{
   const resume=recovery();state=resume.data;modal=null;
   if(!state){render();toast('存档已损坏，请导入存档码');return}
   if(resume.from)toast('已恢复'+resume.from+' · 第'+state.turn+'回');
   break
  }
  case 'restart':case 'help':case 'log':case 'order':case 'estate':case 'inventory':case 'hand':case 'deck':case 'atlas':modal=op;break;
  case 'detail':returnTo=modal;focusId=arg;modal='detail';break;
  case 'tile':modal='tile';focusId=i;break;
  case 'home':state=null;modal=null;survey=false;break;
  case 'save':modal='save';noticeText='';break;
  case 'manual':noticeText=save('manual')?'手动存档已更新。':'仅本页留存，请复制存档码。';break;
  case 'copy':{
   let box=document.querySelector('#code');box.focus();box.select();
   try{if(document.execCommand('copy')){toast('存档码已复制');return}}catch{}
   toast('已全选，请手动复制');return
  }
  case 'load':case 'import':{
   try{loadData=decode(op==='load'?read(arg):document.querySelector('#code').value);modal='confirmLoad'}
   catch{document.querySelector('#feedback').textContent='存档码损坏或版本不符，原档未改动。';return}
   break
  }
  case 'accept':state=loadData;loadData=null;modal=null;survey=false;break;
  case 'close':modal=modal==='detail'?returnTo:null;returnTo=null;break;
  case 'got':case 'skip':s.skip=op==='skip';s.guide=null;modal=null;break;
  case 'more':case 'manualGuide':case 'confirmRedraw':modal=op;break;
  case 'undo':
   if(!undoStep||!['ready','ai'].includes(s.phase))return;
   state=decode(undoStep.before);state.skip=s.skip;state.lessons=s.lessons;
   if(state.lessons||state.skip)state.guide=null;
   undoStep=null;modal=null;survey=false;break;
  case 'replay':s.lessons=1;s.skip=false;s.seen=[];s.guide=null;modal=null;break;
  case 'survey':survey=true;break;
  case 'prompt':survey=false;break;
  case 'item':tactic(i);modal=null;break;
  case 'boost':upgrade(N(i),true);modal=null;break;
  case 'roll':roll();break;
  case 'go':go(i);break;
  case 'inner':case 'outer':walk(op==='inner'?20:6);break;
  case 'station':station(i);break;
  case 'relocate':station(s.move.i,true);break;
  case 'cancelMove':s.phase='land';s.move=null;break;
  case 'flag':flag(at());log('在'+at().name+'立草旗，估值为零。');finish();break;
  case 'pass':log('暂不驻寨，继续巡山。');finish();break;
  case 'pay':log('支付买路钱 '+pay(p,E(),getTileToll(at()))+' 两。');finish();break;
  case 'rest':heal(8);log('自寨休整，恢复 8 血。');finish();break;
  case 'upgrade':upgrade(at());break;
  case 'free':upgrade(N(i),false,true);break;
  case 'drill':pack(false,'演武校场','ai');break;
  case 'lapBag':pack(s.lap.outer,'巡山赏赐','walk');break;
  case 'tear':s.phase='choose';break;
  case 'redraw':if(!p.redraw||s.phase!=='choose')return;modal=null;p.redraw=false;s.pack.cards=choices(s.pack.gold);s.pack.selected=-1;break;
  case 'choose':s.phase='choose';s.pack.selected=s.pack.selected===i?-1:i;break;
  case 'claim':claim();break;
  case 'replace':focusId=i;modal='replaceConfirm';break;
  case 'swap':claim(focusId);modal=null;break;
  case 'backPack':s.phase='choose';break;
  case 'ai':ai();break;
  case 'auto':autoGuard();break;
  case 'attack':case 'defense':fight(op==='defense');break;
  case 'unfight':
   if(!B()||B().played||B().round!==1||draft().length)return;
   s.phase=B().defend?'defend':'land';s.battle=null;break;
  case 'preview':{
   const line=draft();
   if(!setDraft(line.includes(i)?line.filter(k=>k!==i):[...line,i])){
    toast(line.length&&rehearse(line)?.hp===0?'已能取胜，可确认或撤一步':'豪气不足，请换牌或撤一步');return
   }
   break
  }
  case 'unpick':setDraft(draft().slice(0,-1));break;
  case 'clear':setDraft([]);break;
  case 'play':{
   if(!B()||s.phase!=='fight')return;
   const run=rehearse(draft());
   if(!run)return;
   state=run.next;played=run.steps;break
  }
  case 'end':if(draft().length)return;counter();break;
  case 'retreat':s.phase='retreat';break;
  case 'cancelRetreat':s.phase='fight';break;
  case 'leave':settle(false);break;
  case 'after':afterBattle();break;
  default:return
 }
 if(prior)undoStep=['ai','ready'].includes(state.phase)?{before:prior,label:reversible[op]}:null;
 if(['new','begin','continue','accept','home','ai','roll','go','attack','defense','play'].includes(op))undoStep=null;
 if(state){
  if(op==='continue'||op==='accept'){
   modal=state.ui?.page||null;focusId=state.ui?.id??null;returnTo=state.ui?.back||null;survey=false
  }else if(!['save','manual','load','import'].includes(op)){
   state.ui=pages.includes(modal)?{page:modal,id:focusId,back:returnTo}:null
  }
  unlock();save();
  if(state.winner==='player'&&typeof LiangshanHub!=='undefined')LiangshanHub.record(state)
  if(volatile&&!warned)toast('存储受限，请点存档复制存档码');
  warned=volatile
 }
 if(played&&animateLine(played,s.battle))return;
 render();
 app.dataset.effect=op;
 if(scroll&&B()&&B().pick<0){const lane=app.querySelector('.hand');if(lane)lane.scrollLeft=scroll}

 if(state?.battle){
  let h=handCard(B().pick)||DB[P().heroId];
  if(h.action?.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches)prepare(h,B().defend)
 }
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(!b||b.disabled||!b.isConnected||b.closest('[inert]'))return;
 const now=performance.now();
 // Guard against both a repeated press and a new button appearing under a finger.
 if(lastAction&&e.detail>0){
  const gap=now-lastAction.time;
  const repeat=b.dataset.act===lastAction.act;
  const underFinger=Math.hypot(e.clientX-lastAction.x,e.clientY-lastAction.y)<30;
  if((repeat&&gap<265)||(underFinger&&gap<310))return
 }
 lastAction={time:now,x:e.clientX,y:e.clientY,act:b.dataset.act};
 dispatch(b.dataset.act)
});
render()
