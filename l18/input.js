'use strict';
let survey=false,returnTo=null,toastTimer=0,frameJob=0;
const toast=t=>{let el=document.querySelector('#toast');el.textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',1800)};
app.addEventListener('error',ev=>{
 if(ev.target.tagName!=='IMG')return;
 if(ev.target.id==='actor')ev.target.parentNode.innerHTML=card((handCard(B().pick)||DB[B().last]||DB[P().heroId]).id);
 else ev.target.remove()
},true);
function start(){
 begin(selected,crypto.getRandomValues(new Uint32Array(1))[0]);modal=null;survey=false
}
function animate(h,lost){
 let el=app.querySelector('#actor');if(!el||!h.action?.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const duel=app.querySelector('.duel');
 if(h.projectile)duel.insertAdjacentHTML('beforeend','<img class="fly" alt="" src="'+h.projectile+'">');
 if(lost)duel.insertAdjacentHTML('beforeend','<span class="damage">−'+lost+'</span>');
 const guard=duel.querySelector('.guard');
 const defense=[0,500,620,740,870,980].map(time=>{let im=new Image();im.src='assets/guard/'+time+'.webp';return {time,im}});
 let start=performance.now(),idx=0,j=0;
 const frames=h.action.map(([time,src])=>{let im=new Image();im.src=src;return {time,im}});
 function frame(now){
  if(!el.isConnected)return;
  while(idx<frames.length-1&&now-start>=frames[idx+1].time)idx++;
  let im=frames[idx].im;
  if(im.naturalWidth&&im.src!==el.src)el.src=im.src;
  if(guard&&lost){
   while(j<defense.length-1&&now-start>=defense[j+1].time)j++;
   if(defense[j].im.naturalWidth&&guard.src!==defense[j].im.src)guard.src=defense[j].im.src
  }
  if(now-start<1040)frameJob=requestAnimationFrame(frame);
  else el.src=frames[0].im.src
 }
 frameJob=requestAnimationFrame(frame)
}
function dispatch(action){
 let [op,arg]=action.split(':'),i=Number(arg),s=state,played=null,lost=0,p=s?.player;
 cancelAnimationFrame(frameJob);
 switch(op){
  case 'pick':selected=arg;break;
  case 'new':if(read())modal='confirmNew';else start();break;
  case 'begin':start();break;
  case 'continue':state=restore()||restore('backup')||restore('manual');break;
  case 'restart':case 'help':case 'log':case 'order':case 'estate':case 'inventory':case 'hand':case 'deck':case 'atlas':modal=op;break;
  case 'detail':returnTo=modal;focusId=arg;modal='detail';break;
  case 'tile':modal='tile';focusId=i;break;
  case 'home':state=null;modal=null;survey=false;break;
  case 'save':modal='save';noticeText='';break;
  case 'manual':save('manual');noticeText=volatile?'仅本页留存，请复制存档码。':'手动存档已更新。';break;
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
  case 'got':case 'skip':s.skip=op==='skip';s.guide=null;break;
  case 'replay':s.skip=false;s.seen=[];s.guide=null;guide(s.battle?'fight':s.pack?'bag':'start');modal=null;break;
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
  case 'redraw':p.redraw=false;s.pack.cards=choices(s.pack.gold);s.pack.selected=-1;break;
  case 'choose':s.pack.selected=i;break;
  case 'claim':claim();break;
  case 'replace':focusId=i;modal='replaceConfirm';break;
  case 'swap':claim(focusId);modal=null;break;
  case 'backPack':s.phase='choose';break;
  case 'ai':ai();break;
  case 'auto':autoGuard();break;
  case 'attack':case 'defense':fight(op==='defense');break;
  case 'preview':B().pick=B().pick===i?-1:i;break;
  case 'play':played=handCard(B().pick);lost=plan(played).lost;play();break;
  case 'end':counter();break;
  case 'retreat':s.phase='retreat';break;
  case 'cancelRetreat':s.phase='fight';break;
  case 'leave':settle(false);break;
  case 'after':afterBattle();break;
  default:return
 }
 if(state){
  if(op==='continue'||op==='accept'){
   modal=state.ui?.page||null;focusId=state.ui?.id??null;returnTo=state.ui?.back||null;survey=false
  }else if(!['save','manual','load','import'].includes(op)){
   state.ui=pages.includes(modal)?{page:modal,id:focusId,back:returnTo}:null
  }
  unlock();save()
 }
 render();
 if(played)animate(played,lost);
 if(state?.battle){
  let h=handCard(B().pick)||DB[P().heroId];
  if(h.action?.length)h.action.forEach(([,url])=>{let im=new Image();im.src=url})
 }
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(!b||b.disabled||!b.isConnected||b.closest('[inert]'))return;
 const now=performance.now();
 // Guard against both a repeated press and a new button appearing under a finger.
 if(lastAction&&now-lastAction.time<310&&e.detail>0&&
  (b.dataset.act===lastAction.act||Math.hypot(e.clientX-lastAction.x,e.clientY-lastAction.y)<30))return;
 lastAction={time:now,x:e.clientX,y:e.clientY,act:b.dataset.act};
 dispatch(b.dataset.act)
});
render()
