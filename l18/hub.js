'use strict';
// Empty in the public candidate. Only an explicitly configured HTTPS origin can be used.
// The HTML connect-src allowlist must be changed in the same release as the meta tag.
const LiangshanHub=(()=>{
 const origin=(()=>{
  try{
   const value=document.querySelector('meta[name="l18-api"]')?.content;
   if(value&&location.protocol==='https:'&&value.startsWith('https://')&&new URL(value).origin===value)return value
  }catch{}
  return ''
 })();
 const rankKey=KEY+'victories.v1',deviceKey=KEY+'device.'+origin;
 const validToken=t=>typeof t==='string'&&/^[a-f0-9]{32}\.[\w-]{43}$/.test(t);
 const validResult=r=>r&&heroIds.includes(r.hero)&&integer(r.turns,1)&&integer(r.score,TARGET_PRESTIGE);
 const sort=(a,b)=>b.score-a.score||a.turns-b.turns;
 let transient=null,screen=null;
 function history(){
  if(transient)return transient;
  try{
   const rows=JSON.parse(localStorage.getItem(rankKey)||'[]');
   if(Array.isArray(rows))return rows.filter(r=>validResult(r)&&typeof r.key==='string').sort(sort).slice(0,10)
  }catch{}
  return []
 }
 function victory(s){
  if(s?.phase!=='over'||s.winner!=='player'||s.player.pos!==0)return null;
  const hero=s.player.heroId,turns=s.turn;
  const total=computeTotalPrestige('player',s).total;
  const r={hero,turns,score:total,key:[s.seed,hero,turns,total].join('.')};
  return validResult(r)?r:null
 }
 function record(s){
  const r=victory(s);if(!r)return;
  const rows=history();
  if(rows.some(x=>x.key===r.key))return;
  const next=rows.concat(r).sort(sort).slice(0,10);
  transient=persist('victories.v1',JSON.stringify(next))?null:next
 }
 function problem(code){return Object.assign(new Error('L18 service'),{code})}
 const messages={
  STORAGE:'无法在本机保留匿名身份。请用存档码备份。',
  UNAUTHORIZED:'本机凭据失效，请先复制存档码。没有替换原身份。',
  REVISION_CONFLICT:'云端已有更新，本次未覆盖。请重新查看后再决定。',
  SAVE_DAMAGED:'云端备份无法校验，已停止同步。',
  NO_SAVE:'此身份还没有云存档。',
  RESULT_USED:'该战绩已由另一身份提交。',
  RATE_LIMIT:'操作过于频繁，请稍后再试。',
  INVALID_SAVE:'存档校验未通过，本机进度未替换。',
  INVALID_SCORE:'云端未收录这场战绩，仍可查看本机榜。',
  CHANGED:'本机进度或身份已变化，请重新核对。'
 };
 async function request(ctx,method,path,body,token){
  const control=ctx.control=new AbortController();
  const timer=setTimeout(()=>control.abort(),6500);
  try{
   const headers={};
   if(body)headers['Content-Type']='application/json';
   if(token)headers.Authorization='Bearer '+token;
   const res=await fetch(origin+'/v1/'+path,{method,headers,body:JSON.stringify(body),credentials:'omit',
    redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:control.signal});
   const data=await res.json().catch(()=>null);
   if(!res.ok){
    const known=Object.hasOwn(messages,data?.error)?data.error:null;
    throw problem(known||({401:'UNAUTHORIZED',422:'INVALID_SCORE',429:'RATE_LIMIT'})[res.status])
   }
   if(!data||typeof data!=='object'||screen!==ctx)throw problem();
   return data
  }finally{clearTimeout(timer)}
 }
 function localToken(){
  try{return localStorage.getItem(deviceKey)}catch{throw problem('STORAGE')}
 }
 async function identify(ctx){
  async function acquire(){
   const token=localToken();
   if(token!==null){
    if(!validToken(token))throw problem('UNAUTHORIZED');
    return token
   }
   const account=await request(ctx,'POST','devices',{});
   if(!validToken(account.token)||account.token.split('.')[0]!==account.deviceId)throw problem();
   const current=localToken();
   if(current!==null){
    if(!validToken(current))throw problem('UNAUTHORIZED');
    return current
   }
   if(!persist('device.'+origin,account.token))throw problem('STORAGE');
   return account.token
  }
  if(navigator.locks?.request)return navigator.locks.request(deviceKey,()=>screen===ctx?acquire():Promise.reject(problem()));
  return acquire()
 }
 async function inspect(ctx){
  ctx.remote=null;
  const token=await identify(ctx);
  let data;
  try{data=await request(ctx,'GET','save',undefined,token)}
  catch(e){
   if(e.code!=='NO_SAVE')throw e;
   ctx.remote={revision:0,token};ctx.note=messages.NO_SAVE;return
  }
  const s=checked(data.code);
  if(!s||!integer(data.revision,1)||!integer(data.contentRevision,1,data.revision))throw problem('SAVE_DAMAGED');
  ctx.remote={revision:data.revision,token,state:s};
  ctx.note=data.recovered?'最新备份异常，已找到较早的有效版本。':'云端进度已核对。'
 }
 async function execute(ctx,op){
  if(ctx.busy||!origin)return;
  ctx.note='';ctx.busy=true;ctx.confirm='';render();
  try{
   if(op==='world'){
    ctx.online=null;
    const data=await request(ctx,'GET','leaderboard?limit=20&offset=0');
    if(!Array.isArray(data.items)||data.items.length>20||!data.items.every((r,i)=>
      validResult(r)&&r.rank===i+1&&typeof r.alias==='string'&&/^好汉[A-F0-9]{12}$/.test(r.alias)))throw problem();
    ctx.online=data.items
   }else if(op==='inspect'){
    await inspect(ctx)
   }else if(op==='upload'){
    const {revision,token}=ctx.remote;
    ctx.remote=null;
    if(localToken()!==token)throw problem('CHANGED');
    const result=await request(ctx,'PUT','save',{revision,code:encode(ctx.local)},token);
    if(!integer(result.revision,1))throw problem();
    ctx.remote={revision:result.revision,state:ctx.local,token};
    ctx.note=result.unchanged?'云端已有相同进度。':'已备份到云端。'
   }else if(op==='submit'){
    const token=await identify(ctx);
    const result=await request(ctx,'POST','scores',{score:ctx.win.score,code:encode(ctx.local)},token);
    if(!integer(result.best?.score,TARGET_PRESTIGE))throw problem();
    ctx.sent=true;ctx.online=null;
    ctx.note=(result.duplicate?'已收录，未重复计分。':'战绩已收录。')+'个人最佳 '+result.best.score+' 声望。'
   }
  }catch(e){
   ctx.note=(Object.hasOwn(messages,e.code)?messages[e.code]:'')||'暂时连不上云端，请稍后再试。本机进度不受影响。'
  }finally{
   ctx.busy=false;
   if(screen===ctx)render()
  }
 }
 function handle(action){
  if(action==='cloud'||action==='rankings'){
   const local=state||recovery().data;
   if(local)record(local);
   screen={local,win:victory(local),parent:modal==='save'?'save':null,base:disk('auto'),note:'',busy:false};
   modal=action;render();return true
  }
  if(!screen||!['rankings','cloud'].includes(modal))return false;
  const ctx=screen;
  if(action==='hubBack'||action==='hubLocal'||action==='close'){
   ctx.control?.abort();screen=null;
   modal=action==='hubLocal'?'save':ctx.parent;noticeText='';render();return true
  }
  if(!origin||ctx.busy)return true;
  if(action==='hubCancel'){ctx.confirm='';render()}
  if(action==='hubBoard'){ctx.online=null;ctx.note='';render()}
  if(action==='hubWorld')execute(ctx,'world');
  if(action==='hubCheck')execute(ctx,'inspect');
  if(action==='hubUpload'&&ctx.local&&ctx.remote)ctx.confirm='upload';
  if(action==='hubDownload'&&ctx.remote?.state){
   if(ctx.base!==disk('auto')){ctx.note=messages.CHANGED;ctx.remote=null;render();return true}
   loadData=ctx.remote.state;screen=null;modal='confirmLoad';render();return true
  }
  if(action==='hubSubmit'&&ctx.win)ctx.confirm='submit';
  if(action==='hubYes'&&ctx.confirm){
   if(ctx.base!==disk('auto')){
    ctx.confirm='';ctx.note=messages.CHANGED;ctx.remote=null;render();return true
   }
   execute(ctx,ctx.confirm);return true
  }
  if(ctx.confirm)render();
  return true
 }
 function table(rows,global){
  if(!rows.length)return '<div class="emptyRank"><b>'+(global?'尚无上榜战绩':'等你首胜')+'</b><p>'+(global?'赢下一局后可选择提交。':'攒满 2800 声望，回到聚义厅。')+'</p></div>';
  return '<ol class="hubScores">'+rows.map((r,i)=>'<li><i>'+(i+1)+'</i><div><b>'+DB[r.hero].name+'</b>　'+r.turns+' 回'+
    (global?'<small>'+r.alias+'</small>':'')+'</div><strong>'+r.score+' 声望</strong></li>').join('')+'</ol>'
 }
 function rankings(ctx){
  const global=!!ctx.online;
  return (origin?row(btn('hubBoard','本机榜',global?'':'jade',ctx.busy),btn('hubWorld',global?'刷新全服榜':'全服榜',global?'jade':'',ctx.busy)):'')+
   (ctx.win?'<div class="rankWin">'+slotTitle(ctx.local)+'<strong>'+ctx.win.score+' 声望</strong></div>':'')+
   (ctx.win&&origin&&!ctx.sent?btn('hubSubmit','提交本局胜绩','wide',ctx.busy):'')+
   '<p class="hubSub">'+(global?'全服前 20 名 · 每人取最佳':'本机前 10 场 · 只记胜局')+'<br>按声望排名，同分时回合少者在前。</p>'+
   table(global?ctx.online:history(),global)+
   (transient?'<p>本机存储受限，本页新增战绩可能丢失。</p>':'')
 }
 function cloud(ctx){
  const r=ctx.remote;
  const slot=(label,s)=>'<div class="cloudSlot"><b>'+label+'</b><span>'+(s?slotTitle(s):'暂无进度')+'</span></div>';
  return slot('本机',ctx.local)+(origin?
   (r?slot('云端',r.state):'')+
   '<p class="hubSub">云存档绑定本浏览器的匿名身份。清理网站数据会失去访问权，请另存存档码。</p>'+
   btn('hubCheck',r?'重新查看云端':'查看云端进度','wide jade',ctx.busy)+
   (r?row(ctx.local?btn('hubUpload','上传本机进度','',ctx.busy):'',r.state?btn('hubDownload','读取云端进度','',ctx.busy):''):''):
   '<p>进度保存在当前浏览器。换设备或清理网站数据前，请先复制存档码。</p>')+
   btn('hubLocal',ctx.local?'复制或导入存档码':'导入存档码','wide')
 }
 function view(name){
  const ctx=screen;
  if(ctx.confirm){
   const info={upload:['确认上传','将把当前本机存档码发至云端。'+(ctx.remote?.state?'云端现有进度将被替换。':'')],
    submit:['提交胜绩','将发送本局存档码核验成绩。榜上公开匿名代号、主将、声望、圈数和回合。']};
   const [title,text]=info[ctx.confirm];
   return panel(title,'<p>'+text+'</p>',row(btn('hubCancel','取消'),red('hubYes',title)))
  }
  const title=name==='rankings'?'梁山排行榜':'云存档';
  const status=origin?(ctx.busy?'正在连接云端…':ctx.note):'本机模式 · 云端尚未开放';
  return panel(title,(status?'<p class="hubState" role="status">'+status+'</p>':'')+
   (name==='rankings'?rankings(ctx):cloud(ctx)),btn('hubBack',ctx.parent?'返回存档':'返回','wide'),'hub')
 }
 return {view,handle,record}
})();
