'use strict';
const app=document.querySelector('#app');
const tips={
 start:['初上梁山','先掷骰，停在空山用手中好汉驻寨。现银加山寨估值就是声望，先满 2800 再回聚义厅。首圈后可遥升一寨。'],
 build:['立寨生财','好汉驻守后仍可抽出战斗。同一地脉的正式寨越多，估值与买路钱越高。草旗免费，估值为零。'],
 upgrade:['升寨固守','在自寨花银升至二级或三级，守军满血并增加护甲。完成首圈后每圈还能遥升一次。'],
 fork:['分水岭择路','北上有重兵把守，首趟赏银 380 两并有金袋。走半山捷径少走六格，单关回厅领 220 两和红袋。'],
 attack:['踩进敌寨','攻破山寨可免买路钱并夺地。战至一半也可撤兵，留下敌军残血，每圈首次砍血撤兵可折费。'],
 fight:['先看敌招，再出牌','每轮 3 豪气，按顺序点手牌预演，点撤一步或清空可重排。确认出牌后才扣费。同脉伤害加五成，破甲另加五成。结束回合敌方才会反击。'],
 defend:['连寨告急','可亲自出牌击退高俅，也能交给寨主自动据守。守住收买路钱，失守则丢寨。'],
 bag:['撕面集卡','每包三将一锦囊。选中后收牌，满 20 张时任选一张换掉。草旗不计连寨，优先补军饷够用的好汉。'],
 lap1:['首圈达成','已开放遥升。掷骰前每圈可付费升一级远处的寨。第二批最迟此时入池，下一圈解锁换袋。'],
 lap2:['两巡梁山','第三批已全开。每圈撕面后可重抽一次四选一，金袋仍保底金卡。冲到 2800 声望记得赶回聚义厅。']
};
let selected='wusong',modal=null,focusId=null,loadData=null,noticeText='',lastAction=null;
const btn=(act,label,cls='',off=false)=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+(off?'disabled':'')+'>'+label+'</button>';
const red=(act,label,off)=>btn(act,label,'primary',off);
const row=(...cells)=>'<div class="row">'+cells.join('')+'</div>';
const icon=(name,cl='')=>'<img class="icon '+cl+'" src="assets/'+name+'.webp" alt="">';
const terrainLabel=h=>h.home==='全脉'?h.home:h.home+'脉';
const badges=(id)=>{let h=DB[id];return h.batch?terrainLabel(h)+' · 第'+h.batch+'批 · '+h.build+'两 · 驻血'+h.garrisonHp:'基础与锦囊 · '+h.cost+'豪气'};
function detail(id){
 let h=DB[id];
 return '<b>'+(h.seat?'第 '+h.seat+' 席 · ':'')+h.name+' · '+h.skill+'</b><p>'+h.cost+'豪气 · '+h.desc+'</p><p>'+badges(id)+'</p>'+(h.batch?'<p>寨主「'+h.chieftainSkill.name+'」'+h.chieftainSkill.desc+'</p>':'')
}
function portrait(h){
 return '<span class="plaque"><i>'+(h.title||'')+'</i>'+h.name+'</span>'+(h.portrait?'<img class="picture '+((h.action?.length&&h.portrait===h.action[0][1])?'bodypic':'')+'" src="'+h.portrait+'" alt="">':'')
}
function card(id,cls='',match=false){
 let h=DB[id];
 return '<span class="card '+cls+(match?' resonance':'')+'">'+portrait(h)+'<img class="frame" src="assets/'+h.tier+'.webp" alt="">'+(h.card?'<img class="frame" src="'+h.card+'" alt="">':'')+
 '<strong>'+h.name+'</strong><u>'+h.cost+'</u><em>'+h.short+'</em>'+(match?'<small>同脉 +50%</small>':'')+'</span>'
}
function picker(){
 const all=heroes.filter(h=>h.batch===1||PILOTS.includes(h)).sort((a,b)=>(b.id==='linchong'?-1:a.id==='linchong'?1:0));
 const i=all.findIndex(h=>h.id===selected),h=all[i],left=all[(i+all.length-1)%all.length],right=all[(i+1)%all.length];
 const {data:saved,from}=recovery();
 return '<section class="home"><nav class="minihead lobby" aria-label="十八好汉长局">'+btn('help','玩法')+btn('rankings','排行榜')+btn('cloud','云存档')+btn('save','本机存档')+'</nav>'+
 '<header>水浒卡<span>梁 山 干 脆 面</span></header>'+
 '<div class="gallery">'+btn('pick:'+left.id,card(left.id),'side left')+btn('detail:'+selected,card(selected),'maincard')+btn('pick:'+right.id,card(right.id),'side right')+'</div>'+
 '<div class="biog"><h2>'+h.title+' · '+h.name+'</h2><b>'+h.skill+'　'+h.cost+'费 · '+h.desc+'</b><p>'+terrainLabel(h)+'　气血 '+h.maxHp+'　建寨 '+h.build+' 两</p></div>'+
 '<div class="lineup">'+PILOTS.map(a=>btn('pick:'+a.id,a.name,a.id===selected?'chosen':'')).join('')+'</div>'+
 '<div class="aim">携 520 两与 12 张牌，占山连寨，满 2800 声望回厅</div>'+
 red('new','选定'+h.name+' · 出征')+
 (saved?btn('continue',(from?'恢复'+from+' · ':'继续')+DB[saved.player.heroId].name+' · 第 '+saved.turn+' 回合'+(saved.winner?'（已结算）':'') ,'resume'):read()?'<div class="footnote">存档受损 · 请点存档导入存档码</div>':'<div class="footnote">点左右换将　·　点整卡看寨主技　·　自动存档</div>')+
 '</section>'
}
function topBar(title){
 return '<div class="minihead">'+btn('help','指引')+'<span>'+title+'</span>'+btn('save','存档')+'</div>'
}
const coords=[[193,368],[120,363],[57,346],[33,294],[32,244],[32,194],[33,144],[34,94],[56,42],[121,29],[195,28],[267,30],[334,42],[355,94],[357,144],[357,194],[357,244],[355,294],[330,346],[264,363],[140,177],[247,159]];
function map(){
 const point=i=>[coords[i][0]/3.9+'%',coords[i][1]/3.98+'%'];
 let roads='';
 for(const n of state.nodes)for(const j of n.next){
  const [x1,y1]=point(n.id),[x2,y2]=point(j);
  roads+='<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>';
 }
 const road='<svg aria-hidden="true"><g stroke="#492408" opacity=".85" stroke-width="6">'+roads+'</g><g stroke="#f9d67b" stroke-dasharray="4 4" stroke-width="3">'+roads+'</g></svg>';
 let tiles=state.nodes.map((n,i)=>{
  let [x,y]=coords[i],tag=n.terrain?T[n.terrain]:['厅','关','关','岔','武','面'][['hub','gate1','gate2','fork','drill','noodle'].indexOf(n.kind)];
  const pawn=(P().pos===i?'<i class="me">我</i>':'')+(E().pos===i?'<i class="foe">高</i>':'');
  const flag=n.owner?'<b class="'+n.owner+'">'+(n.level?'寨'+n.level:'草')+'</b>':'';
  return '<button data-act="tile:'+i+'" aria-label="'+n.name+'" style="left:'+x/3.9+'%;top:'+y/3.98+'%" class="node '+(n.owner||'')+' '+(P().pos===i?'here':'')+(state.route.includes(i)?' trace':'')+'">'+
   icon(n.terrain||(i===0?'hub':'stone'))+'<strong>'+tag+'</strong><span>'+n.name+'</span>'+flag+pawn+'</button>'
 }).join('');
 return '<div class="map">'+road+tiles+'<div class="labels">↑ 外环　　捷径 →</div><div class="legend">朱旗我寨　蓝旗官寨</div></div>'
}
function scoreBar(x,who){
 let num=score(who),isMe=who==='player';
 return '<div class="score '+who+'"><h3>'+(isMe?DB[x.heroId].name:'高俅')+' <b>'+num+'</b><small> / 2800</small></h3><div class="bar"><i style="width:'+Math.min(100,num/28)+'%"></i></div>'+icon('silver')+x.silver+'两　'+(isMe?'血 '+x.hp+'/'+x.maxHp:owned(who).length+'寨 · '+x.totalLaps+'圈')+'</div>'
}
const lessons=['','出牌占山','选路攻山','开包换牌'];
function goal(){
 if(score()>=TARGET_PRESTIGE)return '已够 2800 声望 · 走捷径回聚义厅';
 if(lesson()&&P().totalLaps<3)return '第 '+lesson()+' 圈 · '+lessons[lesson()];
 if(!P().totalLaps)return '占山连寨 · 首圈后开放遥升';
 return P().totalLaps===1?'再巡一圈 · 开放换袋':'全将入池 · 还差 '+(TARGET_PRESTIGE-score())+' 声望'
}
function apprenticeBoard(p,a,play){
 const held=owned('player').length;
 const tip=a==='ai'?state.log[0]:a!=='ready'?'看好落点后，点下方继续。':
  held?'已有 '+held+' 座寨。再找空山，派好汉驻守。':'掷骰找空山，打出一张好汉牌立寨。';
 const rail='<div class="lessonRail"><b>首圈</b><span>找空山</span><i></i><span>出好汉牌</span><i></i><span class="complete">'+(held?'已立 '+held+' 寨':'占山')+'</span></div>';
 return rail+map()+'<div class="coach" role="status">'+tip+'</div>'+
  '<div class="dash first">'+btn('hand','手牌 '+p.hand.length,'jade')+
  btn('more','更多')+(undoStep?btn('undo','撤销'+undoStep.label,'restore'):'')+play+'</div>'
}
function board(){
 let p=P(),a=state.phase,remote=p.order&&owned('player').some(n=>n.level<3&&p.silver>=UPGRADE_COSTS[n.level]);
 const seal=(v,name)=>'<span class="'+(v?'stamp':'')+'">'+name+(v?'印':'关')+'</span>';
 const play=a==='ready'?red('roll','掷骰巡山'):a==='ai'?red('ai','高俅行动'):red('prompt','继续决策');
 const head='<section class="board">'+topBar('第 '+state.turn+' 回 · '+goal())+
 '<div class="scores">'+scoreBar(p,'player')+scoreBar(E(),'enemy')+'</div>';
 if(lesson()===1)return head+apprenticeBoard(p,a,play)+'</section>';
 return head+'<div class="route">'+p.totalLaps+'圈 '+seal(p.gate2,'北')+seal(p.gate1,'东')+icon('horse')+'甲马 '+p.jiama+'　折费 '+p.cut+'　碎片 '+p.shards+'/2</div>'+
 map()+'<div class="news"><button data-act="log" class="log">'+state.log[0]+' ›</button>'+
 (undoStep?btn('undo','撤销'+undoStep.label,'restore'):'')+'</div>'+
 '<div class="dash">'+btn('deck','牌组 '+p.master.length)+btn('atlas','图鉴 '+p.album.length)+btn('hand','手牌 '+p.hand.length,'jade')+play+'</div>'+
 '<div class="sub">'+btn('inventory','锦囊'+(state.tactic?'·已用':' '+p.hand.filter(i=>items.includes(p.master[i])).length))+btn('estate','山寨 '+owned('player').length)+btn('order',p.totalLaps?'遥升 '+Number(p.order):'首圈开遥升',remote?'lit':'')+btn('log','军报')+'</div></section>'
}
function nodeInfo(n){
 const special={fork:'西北上大圈，东折半山捷径。离开这里时选择路线。',hub:'声望达 2800 回厅即胜。双印外圈赏 380 / 520 / 680 两，单印内圈赏 220 两。',drill:'停在校场，可免费升寨或撕面。',noodle:'途经免费领一包红袋，选完继续走。',gate1:'东路引，途经盖印并回 8 血。',gate2:'北路引，途经盖印并得 1 枚甲马。'};
 if(n.kind!=='land')return '<p>'+special[n.kind]+'</p>';
 let owned=n.owner;
 return '<p>'+T[n.terrain]+'脉 · '+(!owned?'空山，到此可建寨':(owned==='player'?'我方':'高俅')+' · '+n.garrisonName+' · '+n.level+'级')+'</p>'+
 (owned?'<p>气血 '+n.hp+'/'+n.maxHp+'　护甲 '+n.armor+'</p><p>连寨 ×'+(n.level?getChainMultiplier(n.owner,n.terrain):1)+'　估值 '+getTileValuation(n)+'　买路钱 '+getTileToll(n)+'两</p>'+
 (n.level?'<p>'+n.chieftainTrait.name+' · '+n.chieftainTrait.desc+'</p>':'<p>草旗不计连寨。高俅踩中即拔。</p>'):'<p>我方同脉 '+getChainCount('player',n.terrain)+' 座 · 一寨估值 '+(n.terrain==='fort'?188:150)+'</p>')
}
function panel(title,body,footer='',cls=''){
 return '<div class="veil"><article role="dialog" aria-label="'+title+'" class="'+cls+'"><h2>'+title+'</h2><div class="scroll">'+body+'</div>'+footer+'</article></div>'
}
const back=()=>btn('close','返回','wide');
function upgradeList(free){
 return owned('player').filter(n=>n.level<3).map(n=>btn((free?'free:':'boost:')+n.id,n.name+'　'+n.level+' → '+(n.level+1)+' 级　'+(free?'免费':UPGRADE_COSTS[n.level]+' 两'),'wide',!free&&P().silver<UPGRADE_COSTS[n.level])).join('')
}
function landing(n){
 let info=nodeInfo(n);
 if(n.owner==='enemy'&&lesson()===1)return panel(n.name+' · 官寨',
  '<p>可付银经过，或亲自出牌夺寨。</p><p>现银 '+P().silver+' 两 · 守将 '+n.hp+' 血 '+n.armor+' 甲</p>',
  row(btn('pay','付 '+getTileToll(n)+' 两'),red('attack','试试攻山')));
 if(n.owner==='enemy'&&lesson()===2)info='<div class="cue">先排手牌，再确认出招。预演不耗豪气。</div>'+info;
 if(n.owner==='enemy')return panel('官军拦路 · '+n.name,info+'<p>攻克免买路钱，撤兵保留残血。</p>',row(btn('pay','付 '+getTileToll(n)+' 两'),red('attack','发起攻山')));
 if(n.level)return panel('我寨 · '+n.name,info+'<p>现银 '+P().silver+' 两</p>',row(btn('rest','休整回 8 血'),n.level<3?red('upgrade','升寨 '+UPGRADE_COSTS[n.level]+' 两',P().silver<UPGRADE_COSTS[n.level]):''));
 let list=P().hand.map((_,i)=>{
  const h=handCard(i);if(!h.batch)return '';
  const old=posting(h.id);
  if(lesson()===1)return btn('station:'+i,card(h.id)+'<span><b>'+h.name+' · '+h.build+' 两</b><br>'+(old?'从'+old.name+'移防':P().silver<h.build?'银两不足':'出牌驻守 · 剩 '+(P().silver-h.build)+' 两')+'</span>','offer novice',P().silver<h.build);
  return btn('station:'+i,card(h.id)+'<span><b>'+h.name+' · '+terrainLabel(h)+'　'+h.build+' 两</b><br>驻血 '+calcGarrisonStatsV31(h.id,n.terrain,1).maxHp+' · '+(old?'从'+old.name+'移防':h.chieftainSkill.name)+'<br>'+h.chieftainSkill.desc+'</span>','offer',P().silver<h.build)
 }).join('');
 if(lesson()===1)return panel('占山 · '+n.name,'<p class="cue">现银 '+P().silver+' 两 · 选一张好汉牌驻守</p>'+
   (list||'<p>这手没有好汉牌，可先放行。</p>')+'<p class="fine">高俅行动前，可撤销这次选择。</p>',
   row(btn('pass','放行'),!n.owner?btn('flag','立草旗 · 免费','jade'):''));
 return panel('驻守'+n.name+' · '+T[n.terrain]+'脉','<p>现银 '+P().silver+' 两 · 轻点好汉驻寨</p>'+(list||'<p>手中暂无好汉，下回合换手。</p>'),row(btn('pass','放行'),!n.owner?btn('flag','立草旗 · 0两','jade'):'' ))
}
function destination(k){
 const dest=i=>N(simulatePath(P().pos,k,i).endId).name;
 return [...new Set([dest(false),dest(true)])].join(' / ')
}
function firstSteps(s,p){
 const tile=n=>n.name+(n.kind!=='land'?'':n.owner==='enemy'?' · 官寨':n.level?' · 我寨':' · 空山');
 if(s.phase==='fork'){
  const route=inner=>tile(N(simulatePath(5,s.steps,inner).endId));
  return panel('分水岭 · 还走 '+s.steps+' 步','<p>选一处落脚，优先找空山。</p>'+
   red('outer','北上　'+route(false))+btn('inner','向东　'+route(true),'wide jade'),btn('survey','查看沙盘','wide'))
 }
 const choices=[0,-1,1].filter(d=>s.die+d>0&&(!d||p.jiama)).map(d=>{
  const dest=[...new Set([false,true].map(inner=>simulatePath(p.pos,s.die+d,inner).endId))].map(N);
  const land=dest.find(n=>n.kind==='land'&&!n.owner);
  return {d,land,text:dest.length===1?tile(dest[0]):land?'可到'+land.name+' · 空山':'到岔路选方向'}
 });
 const best=choices.find(x=>x.land)||choices[0];
 return panel('找空山 · 掷出 '+s.die+' 点','<div class="die">'+s.die+'</div>'+
  '<p>'+(best.land?'停在空山就能出牌立寨。':'先向前走，下一回合再找空山。')+'</p>'+
  choices.map(o=>btn('go:'+o.d,'走 '+(s.die+o.d)+' 步　'+o.text+(o.d?'（用甲马）':''),'wide step'+(o===best?' primary':''))).join('')+
  (p.jiama?'<p class="fine">原步免费，改一步用 1 枚甲马，现有 '+p.jiama+' 枚。</p>':''),btn('survey','查看沙盘','wide'))
}
function decision(){
 let s=state,p=P(),n=at();
 if(lesson()===1&&['fork','dice'].includes(s.phase))return firstSteps(s,p);
 switch(s.phase){
  case 'dice':return panel('掷出 '+s.die+' 点','<div class="die">'+s.die+'</div><p>甲马 '+p.jiama+' 枚 · 增减一步耗一枚</p>'+
    [0,-1,1].filter(d=>s.die+d>0).map(d=>btn('go:'+d,(d?'甲马 '+(d>0?'+1':'−1'):'原步')+'　走 '+(s.die+d)+' 步 · '+destination(s.die+d),'wide '+(!d?'primary':''),!!d&&!p.jiama)).join(''),btn('survey','查看沙盘','wide'));
  case 'fork':return panel('分水岭 · 余 '+s.steps+' 步',(lesson()===2?'<p class="cue">跑圈领赏 · 两路都回聚义厅</p>':'')+'<p>外环重关难攻、赏银多。捷径少走六格。</p>'+red('outer','外环 · '+OUTER_LAP_REWARDS[Math.min(2,p.outerLaps)]+' 两 + 金袋')+'<p>经金沙滩关，落在'+N(simulatePath(5,s.steps,false).endId).name+'</p>'+btn('inner','捷径 · 220 两 + 红袋','wide jade')+'<p>经半山脆面，落在'+N(simulatePath(5,s.steps,true).endId).name+'</p>',btn('survey','查看沙盘','wide'));
  case 'land':return landing(n);
  case 'move':{const o=N(s.move.old);return panel('确认移防','<p>'+o.garrisonName+'从'+o.name+'移至'+n.name+'。</p><p>旧寨从 '+o.level+' 级降为草旗，估值 '+getTileValuation(o)+' 归零，连寨可能中断。</p>',row(btn('cancelMove','不移防'),red('relocate','确认移防')))}
  case 'drill':return panel('演武校场','<p>免费升一级，或补充一张牌。</p>'+upgradeList(true),red('drill',simplePack()?'挑一张牌':'撕开红袋'));
  case 'lap':{let {outer,reward,bonus}=s.lap;const topic=lesson()&&p.totalLaps<=2?'<div class="cue">'+(p.totalLaps===1?'第二圈 · 选路攻山<br>岔路可抄近道，遇官寨可预演出牌。':'第三圈 · 开包换牌<br>撕开面袋，选一张牌。每圈可换袋一次。')+'</div>':'';
  return panel('巡山第 '+p.totalLaps+' 圈 · 已入账',topic+'<h3>'+(outer?'双印外圈':'东印内圈')+'　赏银 +'+reward+' 两</h3><p>寨息及分红另计 +'+bonus+' 两</p><p>回 '+RULES.lapHeal[+outer]+' 血 · 折费重置'+(outer?' · 甲马 +1':'')+'</p><p>第 '+s.batch+' 批已开，余 '+s.steps+' 步。</p>',red('lapBag',simplePack()?'领取补给':'领取'+(outer?'天罡金袋':'五香红袋')))}
  case 'defend':{let t=N(E().pos);return panel('高俅拆链 · '+t.name,nodeInfo(t)+'<p>亲征时寨主每轮助阵，守住收买路钱。自动据守看驻血、护甲和寨主技，失守丢寨。</p>',row(btn('auto','自动据守'),red('defense','亲自迎战')))}
  case 'result':return panel(s.notice.title,'<p>'+s.notice.text+'</p>',red('after',s.notice.bonus?'领金袋':'回沙盘'));
  case 'retreat':return panel('确认收兵',B().defend?'<p>放弃防守，此寨归高俅。</p>':'<p>敌将保留 '+B().hp+' 血、'+B().armor+' 甲。</p><p>'+(discount()?'消耗本圈折费，原价 '+B().fee+' 两。':'')+'需交 '+due()+' 两。</p>',row(btn('cancelRetreat','继续打'),red('leave','确认撤兵')));
  case 'replace':return panel('满编 · 汰换旧牌','<p>新牌 '+DB[s.pack.cards[s.pack.selected]].name+'，选一张旧牌替换。</p><div class="replace">'+p.master.map((id,i)=>btn('replace:'+i,(i+1)+' '+DB[id].name)).join('')+'</div>',btn('backPack','重选新牌','wide'));
  default:return ''
 }
}

function actorImage(h){
 return h.action?.length?'<img id="actor" data-hero="'+h.id+'" src="'+h.action[0][1]+'" alt="'+h.name+'">':card(h.id)
}
function placeActor(active){
 const actor=app.querySelector('#actor');
 if(actor)actor.style.translate=stance(active,0)/15.36+'% 0';
 if(actor&&active.anchor)actor.style.transform='translate('+((768-active.anchor[0])/15.36)+'%,'+((991-active.anchor[1])/10.24)+'%)'
}
function battle(){
 const b=B(),n=N(b.id),p=P(),line=draft(),h=handCard(b.pick),sim=rehearse(line),f=forecast(),active=h||DB[b.last]||DB[p.heroId];
 const order=sim?.steps.map((x,i)=>'①②③'[i]+x.h.name).join(' → ');
 const summary=sim?[
   '扣血 '+sim.lost,'余甲 '+sim.armor,sim.block?'挡 '+sim.block:'',
  sim.draw?'抽 '+sim.draw+' 张':'',sim.steps.some(x=>x.match)?'同脉加成':''
 ].filter(Boolean).join(' · '):'';
 const hint=sim?'<b class="trail">预演　'+order+'</b><br>'+summary:
  line.length?'豪气不足，请撤销重选。':
  b.round===1&&!b.played?'<b>按顺序点手牌，预演可撤销</b><br>确认后才出牌，结束回合才反击。':
  '<b>'+b.info+'</b><br>手牌 '+p.hand.length+' · 抽 '+p.draw.length+' · 弃 '+p.discard.length+' · '+(b.energy?'点牌预演':'请结束回合');
 const ready=b.round===1&&!b.played;
 const footer=line.length?btn('unpick','撤一步')+red('play','确认出牌 · '+line.length,!sim)+btn('clear','清空','jade'):
  btn(ready?'unfight':'retreat',ready?'返回':'撤兵')+red('play',b.energy?'先选手牌':'豪气用尽',true)+btn('end','结束回合','jade');
 return '<section class="battle">'+topBar((b.defend?'护寨':'攻山')+' · '+n.name+'〔'+T[n.terrain]+'〕第 '+b.round+' 轮')+
 '<div class="opponent"><b>'+(b.defend?'太尉高俅':n.garrisonName)+'</b>　血 '+b.hp+'/'+b.max+'　甲 '+b.armor+'　破甲 '+b.vuln+'</div>'+
 '<div class="moves">'+moves().map((m,i)=>'<span class="'+(moveIndex()===i?'chosen':'')+'">'+m.label.split(/[+ ]/)[0]+'<br>'+m.dmg+'伤'+(m.armor?' +'+m.armor+'甲':'')+(m.heal?' +'+m.heal+'血':'')+'</span>').join('')+'</div>'+
 '<div class="trait">'+trait().name+' · '+trait().desc+(sim?(sim.hp?'　预演后失血 '+sim.counter:'　预演可胜'):'　预计失血 '+f.taken)+'</div>'+
 '<div class="arena"><div class="duel"><div class="actor">'+actorImage(active)+'</div>'+
 (b.defend?'<div class="enemyCard"><img class="picture" src="assets/gaoqiu.jpeg" alt="高俅"><img class="frame" src="assets/boss.webp" alt=""><b>太尉高俅</b><em>殿 帅 府</em></div>':'<img class="guard" src="assets/guard/0.webp" alt="官军守将">')+'</div></div>'+
 '<div class="self">'+DB[p.heroId].name+'　血 '+p.hp+'/'+p.maxHp+'　挡 '+b.block+'　豪气 <b>'+b.energy+(sim?' → '+sim.energy:'/3')+'</b>'+(b.force?'　同脉':'')+(b.weak?'　断粮':'')+'</div>'+
 '<div class="forecast" role="status">'+hint+'</div>'+
 '<div class="hand">'+p.hand.map((slot,i)=>{
   let k=line.indexOf(i);
   return btn('preview:'+i,card(p.master[slot],'',k>=0&&sim?sim.steps[k].match:plan(handCard(i)).match)+
    (k>=0?'<b class="rank">'+(k+1)+'</b>':''),k>=0?'chosen':'')
  }).join('')+'</div>'+
 '<div class="battlefoot">'+footer+'</div></section>'
}
function simplePack(){return lesson()===1||lesson()===2}
function supplies(q,h){
 return '<section class="bag supplies">'+topBar(q.source+' · 随行补给')+
  '<h1>挑一张牌带走</h1><div class="supplyList">'+q.cards.map((id,i)=>{
   const v=DB[id];
   return btn('choose:'+i,card(id)+'<span><b>'+v.name+'　'+v.cost+' 费</b><br>'+v.desc+'</span>'+
    '<i>'+(q.selected===i?'已选':'选取')+'</i>','offer'+(q.selected===i?' chosen':''))
  }).join('')+'</div><p>'+(q.back==='walk'&&state.steps?'领完继续走 '+state.steps+' 步':'确认前可随时改选')+'</p>'+
  red('claim',!h?'先选一张':P().master.length===20?'选择汰换':'收下'+h.name,!h)+'</section>'
}
function bag(){
 let q=state.pack,id=q.cards[q.selected],h=DB[id],gold=q.gold;
 if(simplePack())return supplies(q,h);
 return '<section class="bag">'+topBar(q.source+' · '+P().master.length+'/20')+'<h1>'+(gold?'天罡金袋':'五香红袋')+'</h1>'+
 (state.phase==='bag'?'<div class="wrapper"><span>梁 山</span>干脆面<b>水浒卡</b><i>'+(gold?'金 卡 必 出':'三 将 一 计')+'</i></div><p>好汉第 '+state.batch+' 批 · 四选一入牌组</p>'+red('tear','撕开干脆面'):
 '<div class="four">'+q.cards.map((id,i)=>btn('choose:'+i,card(id)+'<sub>'+(DB[id].batch?terrainLabel(DB[id])+' · 第'+DB[id].batch+'批':'双用锦囊')+'</sub>',i===q.selected?'chosen':'')).join('')+'</div>'+
 '<div class="forecast">'+(h?'<b>'+h.skill+'</b> · '+h.desc+'<br>'+badges(id):'三将一计，点选查看详情<br>'+(gold?'本袋保底一位金卡好汉':'确认后加入牌组'))+'</div>'+
 row(P().redraw?btn('confirmRedraw','换袋 ×1'):'',red('claim',P().master.length===20?'选择汰换':'收入牌组',!h)))+
 '</section>'
}
function over(){
 let won=state.winner==='player',x=computeTotalPrestige('player');
 return '<section class="end">'+topBar('第 '+state.turn+' 回 · '+P().totalLaps+' 圈')+'<h1>'+(won?'聚义梁山':'兵败梁山')+'</h1>'+card(P().heroId)+
 '<div class="biog"><h2>'+(won?'你先回到聚义厅':'高俅率先回厅')+'</h2><p>我方 '+x.total+' 声望 · 高俅 '+score('enemy')+' 声望</p><p>现银 '+x.cash+' 两　山寨 '+x.landSum+'　牌组 '+P().master.length+' 张</p></div>'+row(btn('log','军报'),btn('rankings','排行榜','jade'),red('restart','再战一局'))+'</section>'
}
function listCards(ids,mode){
 return '<div class="listcards">'+ids.map((id,i)=>btn('detail:'+id,card(id)+'<sub>'+(mode==='atlas'?(P().album.includes(id)?'已收录':DB[id].batch<=state.batch?'可招募':'第'+DB[id].batch+'批'):DB[id].name)+'</sub>')).join('')+'</div>'
}
function slotTitle(s){return DB[s.player.heroId].name+' · 第'+s.turn+'回 · '+(s.winner?'已结算':s.battle?'战斗中':s.pack?'开包中':'巡山中')}
function savePanel(){
 let {data:auto,from}=recovery(),manual=restore('manual'),backup=restore('backup');
 return panel('梁山军情匣','<p>'+(volatile?'本页存储受限，请复制存档码。':from?(from==='中断进度'?'检测到写入中断':'自动档异常')+'，可恢复'+from+'。':auto?'自动 · '+slotTitle(auto):read()?'自动档损坏，请选备份或导入。':'尚无自动存档')+'</p>'+
 (!state&&from?btn('continue','恢复'+from+' · '+slotTitle(auto),'wide jade'):'')+
 (state?row(red('manual','手动存档'),btn('restart','重开')):'')+
 (manual&&(state||from!=='手动档')?btn('load:manual','读取手动 · '+slotTitle(manual),'wide'):'')+
 (backup&&(state||from!=='上次备份')?btn('load:backup','上次备份 · '+slotTitle(backup),'wide'):'')+
 row(btn('rankings','排行榜'),btn('cloud','云存档','jade'))+
 '<p>跨设备续玩 · 复制整段或粘贴存档码</p><textarea id="code" aria-label="离线存档码" spellcheck="false">'+(state?encode(state):auto?encode(auto):'')+'</textarea>'+
 row(btn('copy','复制'),btn('import','导入','jade'))+'<p id="feedback">'+noticeText+'</p>',back())
}
function overlay(){
 let p=state?.player;
 switch(modal){
  case 'rankings':case 'cloud':return LiangshanHub.view(modal);
  case 'save':return savePanel();
  case 'confirmLoad':return panel('确认读档','<p>'+slotTitle(loadData)+'</p><p>将替换当前自动档，手动档仍保留。</p>',row(btn('save','取消'),red('accept','确认读档')));
  case 'confirmNew':return panel('确认出征','<p>将覆盖自动存档，手动档仍保留。</p>',row(btn('close','取消'),red('begin','另起一局')));
  case 'restart':return panel('重新选将','<p>返回选将，确认新出征时才会替换自动存档。</p>',row(btn('close','取消'),red('home','重新选将')));
  case 'replaceConfirm':return panel('确认汰换','<p>第 '+(+focusId+1)+' 张 '+DB[p.master[focusId]].name+' 换成 '+DB[state.pack.cards[state.pack.selected]].name+'？</p>',row(btn('close','取消'),red('swap','确认换牌')));
  case 'confirmRedraw':return panel('换一袋','<p>将放弃眼前四张牌，用掉本圈的换袋机会。</p>',row(btn('close','保留这袋'),red('redraw','确认换袋')));
  case 'more':return panel('随身行囊',row(btn('deck','牌组'),btn('atlas','图鉴'))+row(btn('inventory','锦囊'),btn('estate','山寨'))+btn('log','军报','wide'),back());
  case 'help':if(!state||lesson()){
   const stage=lesson()||1,result=state?.battle?'按顺序点选手牌，撤一步可退最后一张。确认后才耗豪气，结束回合才反击。':
    state?.pack?'四张牌挑一张，点错可重选。牌组满 20 张后可换下旧牌。':
    ['','先掷骰走到空山，选好汉驻寨。高俅行动前可撤销。','走外环多领银，捷径更快回厅。遇到官寨，先试排手牌再出招。','开包四选一，每圈能换一袋。满 2800 声望回聚义厅获胜。'][stage];
   return panel('巡山指引','<div class="course">'+lessons.slice(1).map((x,i)=>'<div class="'+(i+1===stage?'current':'')+'"><b>第 '+(i+1)+' 圈</b>　'+x+'<small>'+(i+1===stage?'当前':i+1<stage?'已开启':'待开启')+'</small></div>').join('')+'</div>'+
    '<p>'+result+'</p>'+btn('manualGuide','查看完整玩法','wide'),row(state?btn('skip','跳过引导'):'',red('close',state?'继续玩':'回到选将')))
  }
  // Fall through to the complete handbook when the tour is off.
  case 'manualGuide':return panel('巡山指引','<h3>满 2800 声望回聚义厅</h3><p>声望 = 现银 + 名下山寨估值。双方均需回厅，无回合上限。</p>'+
   '<p>外圈 380 → 520 → 680 两封顶，内圈 220 两。外环的独龙冈、祝家庄和曾头市官军有重兵，北关得甲马，东关回血。寨息另算，途经脆面另领补给。</p><p>同脉 1 / 2 / 3 / 4 寨，估值和买路钱 ×1 / 1.3 / 1.6 / 2。草旗不算。</p><p>第二批 900 声望或 1 圈，第三批 1800 或 2 圈。</p>'+
   Object.values(tips).map(([k,v])=>'<h3>'+k+'</h3><p>'+v+'</p>').join(''),row(state&&!state.winner?(lesson()?btn('help','回到指引'):btn('replay','开启引导')):'',red('close','知道了')));
  case 'detail':return panel('好汉与锦囊',card(focusId,'big')+detail(focusId),back());
  case 'deck':case 'atlas':case 'hand':return panel(({deck:'随身牌组',atlas:'好汉谱',hand:'当前手牌'})[modal],
    (modal==='atlas'?'<p>已收录 '+p.album.length+'/18 · 第 '+state.batch+' 批开放</p>':'<p>手牌 '+p.hand.length+' · 抽牌 '+p.draw.length+' · 弃牌 '+p.discard.length+'</p>')+
    listCards(modal==='atlas'?heroIds:modal==='hand'?p.hand.map(i=>p.master[i]):p.master,modal),back());
  case 'log':return panel('巡山军报','<p>我方 '+score()+' · 高俅 '+score('enemy')+'　已开第 '+state.batch+' 批</p>'+state.log.map(x=>'<p>'+x+'</p>').join(''),back());
  case 'tile':return panel(N(focusId).name,nodeInfo(N(focusId)),back());
  case 'order':return panel('遥升军令',!p.order?'<p>首圈后每圈一次。'+(p.totalLaps?'本圈已用。':'尚未开放。')+'</p>':state.phase!=='ready'?'<p>请在掷骰前使用。</p>':'<p>付费遥升一座山寨，现银 '+p.silver+' 两。</p>'+(upgradeList(false)||'<p>暂无可升的正式寨。</p>'),back());
  case 'estate':return panel('梁山地契','<p>山寨估值 '+computeTotalPrestige('player').landSum+'　外圈 '+p.outerLaps+' 次</p>'+ (state.nodes.filter(n=>n.owner==='player').map(n=>'<h3>'+n.name+'</h3>'+nodeInfo(n)).join('')||'<p>还没有山寨，掷骰前进吧。</p>'),back());
  case 'inventory':return panel('阵前锦囊','<p>每回合掷骰前可用一张，战斗另计。</p>'+
    (p.hand.map((_,i)=>{let h=handCard(i),t=target();return items.includes(h.id)?btn('item:'+i,card(h.id)+'<span>'+ (h.id==='jieliang'?'截粮 · 取现银 '+Math.round(RULES.foodRate*100)+'%，至少 '+RULES.foodMin+' 两，余银不足取尽':t?'夜袭'+t.name+' · 烧 30% 血，碎全甲':'暂无敌寨')+'</span>','offer',state.tactic||state.phase!=='ready'||h.id==='yexi'&&!t):''}).join('')||'<p>手中没有截粮或夜袭，撕面时可以补充。</p>'),back());
  default:return ''
 }
}
function render(){
 const s=state;
 let game=!s?picker():s.winner?over():s.battle?battle():s.pack&&s.phase!=='replace'?bag():board();
 let popup=overlay();
 if(!popup&&s?.guide){let [title,body]=tips[s.guide];popup=panel(title,'<p>'+body+'</p>',row(btn('skip','跳过引导'),red('got','明白了')))}
 if(!popup&&s&&!survey)popup=decision();
 app.innerHTML='<div class="scene" '+(popup?'inert':'')+'>'+game+'</div>'+popup+
 (popup&&!modal&&s?btn('save','存档','quickSave'):'');
 if(Bsafe())placeActor(handCard(B().pick)||DB[B().last]||DB[P().heroId]);
 if(Bsafe()&&B().pick>=0){let el=app.querySelector('[data-act="preview:'+B().pick+'"]');if(el){let lane=el.parentElement;lane.scrollLeft=el.offsetLeft-lane.clientWidth/2+el.clientWidth/2}}
}
function Bsafe(){return state?.battle}
