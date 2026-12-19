'use strict';
(()=>{
const $=id=>document.getElementById(id),app=$('app'),popup=$('popup');
const cache=new Map();
function art(id){
  const src=globalThis.illustrations?.[id];
  if(!src)return 'cards/'+id+(typeof id==='string'?'.jpg':'.webp');
  if(!cache.has(id)){
    const bytes=Uint8Array.from(atob(src),c=>c.charCodeAt(0));
    cache.set(id,URL.createObjectURL(new Blob([bytes],{type:typeof id==='string'?'image/jpeg':'image/webp'})));
  }
  return cache.get(id);
}
const img=(id,cls='',alt='')=>'<img draggable="false" src="'+art(id)+'" class="'+cls+'" alt="'+alt+'">';
const btn=(action,label,cls='',extra='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" '+extra+'>'+label+'</button>';
const label=(text,cls='')=>'<span class="tag '+cls+'">'+text+'</span>';
const hero=(p)=>ROLES[p.role];
const face=p=>hero(p).id+p.stage-1;
const heroName=p=>hero(p).name;
const fmt=n=>n>0?'+'+n:String(n);
let conflict=false;
let profile,saveable=true,blocked=false,choice=0,versus=1,mode=0,difficulty=2,stage=0,s=null;
let tab='hand',timer=0,delay=550,autoplay=false,toastTimer,pause=false,dialogMode='',box=1,preview=-1,stamp=0;
let serial=0,decision=0,oldHand=new Set(),oldMarket=new Set(),oldPower=0;
try{profile=Ranking.parse(localStorage.getItem(Ranking.key))}
catch(e){
  profile=Ranking.fresh();saveable=false;
  blocked=e.name!=='SecurityError';
}
function save(){
  if(!saveable)return;
  try{
    const raw=localStorage.getItem(Ranking.key);
    if((raw?JSON.parse(raw).revision:0)!==profile.revision){
      conflict=true;blocked=true;saveable=false;autoplay=false;clearTimeout(timer);
      modal('存檔已更新','另一個分頁已完成操作。請重新載入以使用最新進度。',btn('reload','重新載入','primary'));return;
    }
    profile.revision++;
    localStorage.setItem(Ranking.key,JSON.stringify(profile));
  }catch{saveable=false;toast('儲存空間不可用，這局只會保留至關閉網頁。')}
}
function toast(text){
  $('notice').textContent=text;$('notice').classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').classList.remove('show'),1800);
}
function modal(title,body,footer='',kind='info',size=''){
  decision++;SeasonUI.hideSpeech();pause=true;clearTimeout(timer);dialogMode=kind;
  popup.className=size;
  popup.innerHTML='<header><b id="heading">'+title+'</b>'+btn('close','×','close','aria-label="關閉"')+'</header><section>'+body+'</section>'+(footer?'<footer>'+footer+'</footer>':'');
  if(!popup.open)popup.showModal();
  popup.querySelector('section').scrollTop=0;
}
function close(){
  if(conflict)return location.reload();
  popup.close();pause=false;dialogMode='';schedule();
}
function intro(r){
  const a=ROLES[r],i=stage;
  return `<div class="flare"></div><div class="back" style="background-image:url('${art(a.id+i)}')"></div>
    <div class="slant"></div>${btn('detail-'+(a.id+i),img(a.id+i,'',a.name),'poster','aria-label="放大角色卡"')}
    <section class="bio">
    <em>${a.title}</em><h1 class="${r===9?'long':''}">${a.name}</h1><strong>${a.en}</strong>
    <q>${a.quote}</q>
    <div class="stages">${[0,1,2].map(j=>btn('stage-'+j,['Ⅰ','Ⅱ','Ⅲ'][j]+' 階 <b>'+(9+j*3)+'</b>',i===j?'active':'')).join('')}</div>
    ${Wording.hero(a.id+i)}<small>被擊破後進入下一階段，數字為擊破所需戰力。</small></section>`;
}
function startPanel(){
  if(versus===choice)versus=choice^1;
  const m=profile.match,pending=m&&!m.result;
  if(pending)return btn('resume','繼續對局　'+ROLES[m.config.roles[0]].name+'　→','primary');
  const buttons=btn('rank','排位對決',!mode?'on':'')+btn('train','自由練習',mode?'on':'');
  const opts=mode?`<select aria-label="對手" id="versus">${ROLES.map((a,i)=>i===choice?'':'<option value="'+i+'" '+(i===versus?'selected':'')+'>對手 · '+a.name+'</option>').join('')}</select>
    <select aria-label="教練難度" id="difficulty">${[1,2,3].map(i=>'<option value="'+i+'" '+(i===difficulty?'selected':'')+'>'+Coach.levels[i]+'</option>').join('')}</select>`:'<span class="matchtext">第 1 季 · 96 位 AI 對手</span>';
  return `<div class="switch">${buttons}</div>${opts}${btn('start',(mode?'開始練習':'開始配對')+'　'+ROLES[choice].name+'　→','primary')}`;
}
function lobby(){
  unlockMatch();RankBot.stop();decision++;SeasonUI.endIntro();SeasonUI.hideSpeech();
  clearTimeout(timer);s=null;autoplay=false;pause=false;preview=-1;
  app.className='lobby';
  app.innerHTML=`<article class="pick">
    <header><a class="classic-link" href="${document.documentElement.dataset.classic||'https://nok4123456.github.io/dc-dbg-arena-play/'}">← 普通模式</a><h2>角色選擇</h2><b class="logo">RIVALS</b><div class="space"></div>
    ${btn('history',SeasonUI.mark(Ranking.tier(profile.rp))+'<span><small>個人生涯</small><b>'+Ranking.label(profile.rp)+' · '+profile.rp+' RP</b></span>','rank','aria-label="個人生涯，'+Ranking.label(profile.rp)+'，'+profile.rp+' RP"')}
    ${btn('gallery','卡牌圖鑑')}${btn('guide','新手教學','learn-open')}</header>
    <div id="intro">${intro(choice)}</div>
    <nav class="strip">${ROLES.map((a,i)=>btn('role-'+i,img(a.id)+a.name,i===choice?'selected':'','aria-pressed="'+(i===choice)+'"')).join('')}</nav>
    <footer id="launch">${startPanel()}</footer></article>`;
  if(!saveable)toast(blocked?'存檔格式無法辨識，已保留原檔。':'瀏覽器未開放儲存，請保持此頁開啟。');
}
function chooseRole(i){
  choice=i;stage=0;preview=-1;
  if(i===versus)versus=i%2?i-1:i+1;
  $('intro').innerHTML=intro(i);
  document.querySelectorAll('.strip button').forEach((b,n)=>{
    b.classList.toggle('selected',i===n);b.setAttribute('aria-pressed',String(i===n));
  });
  $('launch').innerHTML=startPanel();
}
// The tutorial uses a fixed example, separate from the live match and career.
function guide(step=0,order=''){
  const glossary=[
    ['戰力','這回合可用的點數。可以用來買牌，或在對決中擊破對手。回合結束便會清零。'],
    ['攻擊','打出有「攻擊」的牌，按牌文影響對手，例如令他棄牌。攻擊本身不會擊破角色。'],
    ['防禦','受到攻擊時，按提示使用防禦牌，避開該次攻擊。'],
    ['對決','在回合開始時宣戰。這回合不能購買，標有「對決」的效果此時才可使用。'],
    ['格擋','對手發起對決時，按提示棄掉格擋牌，提高自己的擊破門檻。可以連續格擋。'],
    ['極速','先在自己的回合中抽過牌，再打出這張牌，才會觸發極速效果。起手牌不算。'],
    ['抽牌／棄牌','抽牌是從自己的牌庫拿到手上。棄牌是放進自己的棄牌堆，之後仍可再抽到。'],
    ['摧毀','把指定的牌移入摧毀區。它不會隨棄牌洗回牌庫。'],
    ['地點','打出後留在場上。可主動使用的能力會出現在手牌上方。'],
    ['弱點','第三至第五盒的弱點須優先打出。每張留在場上的弱點令擊破門檻降低 1，該階被擊破時移除。'],
    ['VP ／ RP','VP 用於局內計分。RP 是排位積分，同段勝出 +25、越級勝出 +40。落敗、認輸或平局都不扣分。']
  ];
  const page=step<=1?step:step<=6?2:step<=9?3:4;
  const jump=(target,label,style='primary')=>btn('learn-'+target,label,style);
  const board=(n,shield=9)=>`<div class="learn-board"><span>對手 · Ⅰ 階 <b>${shield}</b></span><em>↑</em><span>你的戰力 <b>${n}</b></span></div>`;
  const chapter=['遊戲目標','認識牌桌','出牌與購買','發起對決','關鍵詞'];
  let body='',next='';
  if(step===0){
    body=`<h3>擊破對手三次，就能獲勝</h3>
      <div class="learn-stages">${[9,12,15].map((n,i)=>'<div>'+img(ROLES[1].id+i,'','小丑 第'+(i+1)+'階')+'<strong>'+['Ⅰ','Ⅱ','Ⅲ'][i]+' 階　'+n+'</strong></div>').join('')}</div>
      <p>你和一名對手輪流出牌。先買牌強化自己的牌組，再發起對決。對手每被擊破一次，就會換到下一階，能力也會改變。</p>
      <p>若主牌庫無法補滿市集，或打完 240 回合，改以全副牌的 VP 加擊破獎分決勝。前兩次擊破分別加 4 和 6 VP。</p>`;
    next=jump(1,'看看牌桌 →');
  }else if(step===1){
    body=`<h3>上面是對手，下面是你</h3>
      <div class="learn-map"><b>對手　◆ 9</b>金色盾牌是目前的擊破門檻。<b>市集　／　補給</b>藍色數字是費用。補給牌會隨角色改變。<b>你的角色　／　手牌</b>圓形數字是戰力。點卡牌右上角放大，閱讀完整牌文。</div>
      <p>每回合先選一項行動。想買牌就選「購買回合」，想擊破對手就選「發起對決」。兩者只能選一項。</p>`;
    next=jump(2,'試玩購買回合 →');
  }else if(step<=6){
    const played=Math.min(3,step-2);
    body='<h3>'+(step<5?'點三張重拳，累積 3 戰力':step===5?'花 3 戰力，買一張飛踢':'飛踢已進入棄牌堆')+'</h3>'+board(step===6?0:played);
    if(step<5){
      body+='<div class="learn-hand">'+[1,2,3].map(i=>btn('learn-'+(step+1)+'-'+order+i,img(1310,'','重拳')+'<b>'+(order.includes(i)?'已打出':'+1 戰力')+'</b>','',order.includes(i)?'disabled':'')).join('')+'</div><p>點手牌就能打出，手機也可向上滑動。實戰可用「連續出牌」，遇到需要你選擇的效果會暫停。</p>';
    }else if(step===5){
      body+=jump(6,img(1312,'','飛踢')+'<span>補給　／　飛踢<br>費用 3　·　打出時 +2 戰力</span>','learn-buy')+'<p>點上面的飛踢購買。實戰可切換到「市集」，選擇買得起的牌。</p>';
    }else{
      body+='<p>買來的牌通常先進入棄牌堆。當自己的牌庫用完，再將棄牌洗回牌庫，你就有機會抽到飛踢。</p><p>完成購買後，按「結束回合」交給對手。</p>';
      next=jump(7,'結束回合 ›','yellow');
    }
  }else if(step<=9){
    body='<h3>'+(step===7?'稍後的回合，試試發起對決':step===8?'戰力達到 9，可以結算':'成功擊破第一階！')+'</h3>'+board(step===7?0:9,step===9?12:9);
    if(step===7){
      body+='<p>假設幾輪購買後，你的手牌合共能打出 9 戰力。對手門檻為 9，這次選擇對決，整回合都不能購買。</p>';
      next=jump(8,'發起對決 ↑','red');
    }else if(step===8){
      body+='<p>示範已替你打出手牌。按「結算對決」，對手有機會格擋。這次假設對手沒有格擋牌。</p>';
      next=jump(9,'結算對決 ↑','red');
    }else{
      body+='<p>9 戰力剛好達標！對手現在進入第二階。若對手剛才格擋 +2，門檻就會變成 11，這次對決便會失敗。</p><p>輪到你被挑戰時，也可以按提示格擋。若受到的是卡牌「攻擊」，請使用「防禦」。</p>';
      next=jump(10,'查看關鍵詞 →');
    }
  }else{
    body='<h3>查閱牌文用語</h3><dl>'+glossary.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl><p>大廳的「自由練習」可以指定對手角色與難度，不計排位。排位對手由本機腳本操控，點對手稱號可查看模型和對白。</p>';
    next=btn('close',s?'返回對局':'返回選角','primary');
  }
  const back=step===0?'':jump(step===10?7:step===7?2:step-1,'← 上一步','');
  const tabs=chapter.map((name,i)=>jump([0,1,2,7,10][i],name,page===i?'on':'')).join('');
  modal('新手教學',`<div class="learn"><nav aria-label="教學章節">${tabs}</nav><small>0${page+1} ／ 05　·　示範不計戰績</small>${body}</div>`,back+next,'lesson','lesson');
}
function gallery(){
  const list=Object.values(CARDS).filter(c=>c.box===box);
  const ids=ROLES.filter(a=>a.box===box).flatMap(a=>[a.id,a.id+1,a.id+2]).concat(list.map(c=>c.id));
  modal('卡牌圖鑑 · 319 款',`<nav class="boxes">${[1,2,3,4,5].map(i=>btn('box-'+i,img('box'+i)+'RIVALS '+i,box===i?'on':'')).join('')}</nav>
    <h3>${ROLES[(box-1)*2].name} vs ${ROLES[box*2-1].name} ・ ${ids.length} 款</h3><div class="gallery">${ids.map(id=>btn('detail-'+id,img(id)+(CARDS[id]?.name||ROLES[Math.floor((id-263)/3)].name))).join('')}</div>`,'','gallery','wide');
}
function detail(id){
  const c=CARDS[id],a=c?null:ROLES[Math.floor((id-263)/3)];
  if(!c&&!a)return;
  const back=dialogMode==='gallery'?'gallery':dialogMode==='ask'?'back':'close';
  modal(c?.name||a.name,`<div class="detail">${img(id)}<div><b>RIVALS ${(a||c).box} · ${(a||c).en}</b>
    <h3>${c?Duel.kinds[c.kind]+'　費用 '+c.cost+'　'+c.vp+' VP':'第 '+(id-a.id+1)+' 階 · 門檻 '+(9+(id-a.id)*3)}</h3>
    ${c?Wording.html(c,true):Wording.hero(id)}
    ${c?Wording.notes(c).map(note=>'<p class="rule-note">'+note+'</p>').join(''):''}
    ${c&&c.flags.includes('c')?label('構造'):''}</div></div>`,btn(back,'返回','primary'),'detail','reading');
}
function history(){
  modal('個人生涯',SeasonUI.career(profile)+SeasonUI.controls(),btn('close','返回','primary'),'career','career');
}
const rival=()=>Season.get(profile.match?.bot);
function rivalButton(){
  const x=rival();
  return x?btn('rival',x.title+'　›','rival-link','aria-label="對手資料 '+x.title+'"'):Coach.levels[profile.match.difficulty]+'　對手';
}
let opening=false,releaseMatch=null;
function unlockMatch(){
  releaseMatch?.();releaseMatch=null;
}
window.addEventListener('pagehide',()=>{unlockMatch();RankBot.stop()});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
function requestLaunch(resume){
  if(opening||s||popup.open||releaseMatch)return;
  if(!saveable||!navigator.locks){launch(resume);return}
  opening=true;
  const lockName=Ranking.key+(location.protocol==='file:'?location.pathname:'');
  navigator.locks.request(lockName,{ifAvailable:true},lock=>{
    opening=false;
    if(!lock){
      modal('另一個分頁正在對戰','<p>請先在另一個分頁返回大廳，然後重新載入最新進度。</p>',btn('reload','重新載入','primary'));
      return;
    }
    if(popup.open||s)return;
    const latest=localStorage.getItem(Ranking.key);
    if((latest?JSON.parse(latest).revision:0)!==profile.revision){
      conflict=true;
      modal('生涯進度已更新','<p>請重新載入最新存檔。</p>',btn('reload','重新載入','primary'));
      return;
    }
    const hold=new Promise(resolve=>releaseMatch=resolve);
    launch(resume);
    if(!s||conflict)unlockMatch();
    return hold;
  }).catch(()=>{
    opening=false;unlockMatch();
    modal('暫時無法開局','<p>請重新載入以檢查本機進度。</p>',btn('reload','重新載入','primary'));
  });
}
function launch(resume){
  if(SeasonUI.active()||s||!resume&&profile.match&&!profile.match.result)return;
  if(!resume){
    if(mode){
      const level=Number($('difficulty')?.value);
      if(![1,2,3].includes(level))return;
      difficulty=level;
    }
    Ranking.start(profile,choice,mode?difficulty:0);
    if(mode){
      const target=Number($('versus').value);
      profile.match.config.roles[1]=target!==choice?target:choice^1;
    }
  }
  s=Duel.replay(profile.match);
  if(!resume)save();
  if(popup.open)return;
  choice=s.players[0].role;
  if(resume){
    versus=s.players[1].role;
    mode=Number(!profile.match.ranked);
    if(mode)difficulty=profile.match.difficulty;
  }
  oldMarket.clear();oldHand.clear();oldPower=0;serial++;
  tab=s.turn===0&&s.phase==='shop'&&!s.me.hand.length&&!s.strike?'market':'hand';
  SeasonUI.resetSpeech(s,rival());
  if(!resume&&profile.match.ranked){
    pause=true;
    SeasonUI.begin(app,profile.match,profile.rp,art,()=>{
      stamp=performance.now()+180;
      pause=false;paint();schedule();
    });
    return;
  }
  paint();
  if(!resume){
    const m=profile.match;
    modal('自由練習',`<div class="matchup">${s.players.map(p=>'<div>'+img(face(p))+'<b>'+heroName(p)+'</b></div>').join('<em>VS</em>')}</div>
      <p class="center">${Coach.levels[m.difficulty]} · 本機 AI 腳本　／　${s.turn===0?'你':'對手'}先攻</p>
      <p class="center">主牌 ${s.market.length+s.pool.length} 張　·　${s.supplies.map(z=>z[0].name).join(' ＋ ')} 補給</p>`,btn('close','進入戰場　→','primary'),'matchup');
  }else schedule();
}
function moveKey(o){
  return 'move-'+serial+'-'+o.key;
}
function option(c,prefix){
  return s.actor===0&&s.phase==='shop'&&s.ask.options.find(o=>o.c===c&&o.key.startsWith(prefix));
}
function card(c,zone,key='',extra=''){
  const stock=zone==='market'||zone==='supply',hand=zone==='hand',buy=option(c,'buy:'),play=option(c,'play:');
  const cost=stock?s.price(c):c.cost;
  const active=key||((stock&&buy||hand&&play)?moveKey(buy||play):'');
  let action=stock?(buy?'購買':'費用 '+cost):play?'打出':'';
  if(stock&&!buy&&s.actor===0&&s.mode==='build')action='差 '+Math.max(0,cost-s.power)+' 戰力';
  const fresh=stock&&zone!=='supply'?!oldMarket.has(c.uid):hand&&!oldHand.has(c.uid);
  const kind=Duel.kinds[c.kind]+(c.flags.includes('c')?'／構造':'');
  const cue=extra||action;
  const describe=' aria-description="'+Wording.lines(c).map(l=>(l.keyword||'')+l.text).join(' ')+'"';
  return `<div class="wrap ${c.kind} ${fresh?'new':''} ${active?'live':''}" data-card="${c.id}" data-uid="${c.uid}" ${hand&&play?'draggable="true" data-drag="'+active+'"':''}>
    ${btn(active||'detail-'+c.id,`<div class="pic">${img(c.id)}${stock?'<i>'+cost+'</i>':''}</div>
      <div class="body"><b class="card-name">${c.name}</b>${Wording.html(c)}
      <footer><small>${cue}</small><span class="class-tag">${kind}</span><em>${c.vp} VP</em></footer></div>`,'card','aria-label="'+(cue||'檢視')+' '+c.name+'"'+describe)}
    ${btn('detail-'+c.id,'⤢','zoom','aria-label="放大 '+c.name+'"')}</div>`;
}
function info(p){
  return [label('牌庫 '+p.deck.length),btn('pile-'+p.seat,'棄牌 '+p.discard.length),btn('field-'+p.seat,'場上 '+p.field.length)].join('');
}
function fighter(p){
  const theirs=p.seat===1,active=s.turn===p.seat,name=heroName(p);
  const power=active?s.power:theirs?p.last:0;
  const portrait=face(p);
  const level=['Ⅰ','Ⅱ','Ⅲ'][p.stage-1];
  const recent=s.log.find(e=>e.seat===p.seat&&e.id);
  const highlight=active&&s.strike;
  const style='--scene:url('+art(portrait)+');--focus:'+([12,11,8,7,11,9,17,11,11,10][p.role])+'%';
  const stats=theirs?(active?'已出 ':'上回合 ')+p.played+' 張':'手牌 '+p.hand.length+' 張';
  return `<section aria-label="${theirs?'對手':'自己'}" class="fighter ${theirs?'opp':'own'} ${active?'turn':''} ${highlight?'charging':''} drop" style="${style}">
    <div class="side">
      <div class="piles">${info(p)}</div>
      <small>${theirs?'手牌 '+p.hand.length+'　':''}${recent?recent.msg:theirs?'等待對手行動':'點擊手牌或拖向戰場'}</small>
      ${DuelFX.ticker(s,p)}
    </div>
    <div class="identity">
      <small>${theirs?rivalButton():'你的角色'}</small>
      <strong>${name}</strong>
      <div class="tier"><b>${level} 階</b>${[1,2,3].map(k=>'<i class="'+(p.stage===k?'present':p.stage>k?'past':'')+'"></i>').join('')}</div>
    </div>
    ${btn('detail-'+portrait,'<span class="ring">'+img(portrait,'',name)+'</span><b class="shield">'+s.target(p)+'</b>','portrait','aria-label="'+name+'，擊破門檻 '+s.target(p)+'，查看角色"')}
    <div class="skilltext"><b>擊破門檻 ${s.target(p)}${s.strike&&!active?'　'+(s.power>=s.target(p)?'已達門檻':'尚欠 '+(s.target(p)-s.power)) :''}</b>${Wording.hero(portrait)}</div>
    <div class="meter">
      <strong class="${!theirs&&oldPower!==power?'boost':''}"><i class="${power>99?'three':power>9?'two':''}">${power}</i><small>戰力</small></strong>
      <span>${stats}</span>
    </div></section>`;
}
function supply(stack){
  const c=stack.at(-1)||CARDS[stack.id],o=stack.length&&option(c,'buy:');
  const available=!!o;
  const afford=available?'購買':stack.length?'':'已售罄';
  return `<div class="reserve ${available?'live':''}" data-card="${c.id}">
    ${btn(available?moveKey(o):'detail-'+c.id,`
      <div class="packpic">${img(c.id)}<i>${c.cost}</i></div>
      <div class="packname"><b>${c.name}</b><span>× ${stack.length}</span>${afford?'<em>'+afford+'</em>':''}</div>
      ${Wording.html(c)}`,'supplycard','aria-label="'+(afford||'檢視')+' '+c.name+'，剩餘 '+stack.length+' 張"')}
    ${btn('detail-'+c.id,'⤢','zoom','aria-label="放大 '+c.name+'"')}
    </div>`;
}
function market(){
  const supplyCards=s.supplies.map(supply).join('');
  return `<div class="market">
    <aside class="supplies ${s.supplies.length>1?'two':''}">
      <div class="bar"><em>專屬補給</em><small>費用 3</small></div>
      <div class="packs">${supplyCards}</div>
    </aside>
    <section class="store">
      <div class="bar"><em>英雄市集</em><small>${s.market.length>5?'橫向滑動查看更多　':''}主牌庫 ${s.pool.length}</small>${btn('trash','已摧毀 '+s.trash.length)}</div>
      <div class="line">${s.market.map(c=>card(c,'market')).join('')||'<p>回合結束時補充市集。</p>'}</div>
    </section>
  </div>`;
}
function abilityLabel(o){
  switch(o.id){
    case 281:return '棄掉 1 張重拳，翻開 3 張牌';
    case 282:return '棄掉 1 張超能力，取回英雄';
    case 285:return '棄掉 1 張'+Duel.kinds[o.sub]+'，翻開 3 張牌';
    case 292:return '摧毀 1 張牌，翻開 3 張牌';
    default:return o.label;
  }
}
function controls(p){
  const can=s.actor===0,opts=can?s.ask.options:[],pass=opts.find(o=>o.key==='pass');
  if(can&&s.phase==='choose')return `${btn(moveKey(opts[0]),'購買回合','yellow')}<span class="hint">選擇回合類型　／　擊破對手需要 <b>${s.target()} 戰力</b></span>${btn(moveKey(opts[1]),'發起對決　↑','red')}`;
  if(can&&s.phase==='shop'){
    const gap=s.target()-s.power;
    const text=s.strike?(gap>0?'尚欠 <b>'+gap+'</b> 戰力':'<b>已達擊破門檻</b>　對手仍可格擋'):(p.hand.length?'點擊手牌或向上拖動出牌':'選擇市集或補給牌');
    return `${btn('auto',autoplay?'停止出牌':'連續出牌','primary',!p.hand.length?'disabled':'')}<span class="hint">${text}</span>${btn('pass-'+serial,s.strike?'結算對決 ↑':'結束回合 ›',s.strike?'red':'yellow',pass?'':'disabled')}`;
  }
  if(can)return btn('ask','處理選擇　→','primary');
  return '<b class="waiting">'+heroName(s.players[1])+' 行動中…</b>';
}
function paint(){
  if(!s)return;
  if(profile.match.result){result();return}
  const [p,q]=s.players,m=profile.match;
  const abilities=s.actor===0&&s.phase==='shop'?s.ask.options.filter(o=>o.id):[];
  const previous=app.querySelector('.line')?.scrollLeft||0;
  const lastScroll=app.querySelector('.row')?.scrollLeft||0;
  const status=s.mode===null?'選擇回合':s.strike?'對決回合':'購買回合';
  const last=s.log[0];
  const hand=p.hand.map(c=>card(c,'hand')).join('');
  const played=p.field.map(c=>card(c,'pile')).join('');
  const mini=s.market.slice(0,5).map((c,i)=>btn('tab-market-'+i,img(c.id)+'<i>'+s.price(c)+'</i>','','aria-label="查看市集 '+c.name+'"')).join('');
  app.className='board tab-'+tab+(s.strike?' striking':'');
  app.innerHTML=`<header class="toolbar">${btn('exit','← 大廳')}
    <b class="match-name">${m.ranked?Ranking.label(profile.rp):'自由練習'} <i>RIVALS</i></b>
    <span class="round">第 ${s.round} 回合　<b>${status}</b></span>
    <div class="space"></div><small>${saveable?'已儲存':'暫存模式'}</small>
    ${btn('speed',delay===550?'1×':'3×','','aria-label="切換動畫速度"')}${btn('combat','戰報')}${btn('guide','玩法')}${btn('resign','認輸')}</header>
    ${fighter(q)}
    <div class="miniline">${mini}${btn('tab-market','市集 '+s.market.length,'miniCount')}</div>
    ${market()}${fighter(p)}
    <nav class="tabs">${[['hand','手牌 '+p.hand.length],['market','市集 '+s.market.length],['foe','戰況']].map(([k,l])=>btn('tab-'+k,l,k===tab?'on':'','aria-pressed="'+(k===tab)+'"')).join('')}</nav>
    <section class="hand">
      ${abilities.length?'<div class="skills">'+abilities.map(o=>btn(moveKey(o),abilityLabel(o),'skill')).join('')+'</div>':''}
      <div class="row ${p.hand.length?'':'used'}">${hand||played||'<div class="empty">手牌已打完</div>'}</div>
      ${p.hand.length?'':'<span class="playedLabel">場上牌</span>'}
    </section>
    <div class="foePanel">
      ${m.ranked?btn('rival',rival().title+' · '+rival().division+' · 查看對手','rival-panel'):''}
      ${[q,p].map(x=>'<h3>'+heroName(x)+'</h3><div class="piles">'+info(x)+'</div>'+Wording.hero(face(x))).join('')}
      ${btn('trash','已摧毀 '+s.trash.length)}${btn('combat','交鋒戰報')}${btn('log','查看紀錄')}</div>
    <div class="sr" role="status">${last?heroName(s.players[last.seat])+' '+last.msg:''}</div>
    <footer class="actions">${controls(p)}</footer>`;
  oldHand=new Set(p.hand.map(c=>c.uid));oldMarket=new Set(s.market.map(c=>c.uid));oldPower=s.turn===0?s.power:0;
  app.querySelector('.line').scrollLeft=previous;
  app.querySelector('.row').scrollLeft=lastScroll;
  if(s.actor===0&&!['choose','shop'].includes(s.phase))prompt();
}
function startMotion(key){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||s.phase!=='shop')return null;
  const o=s.ask.options.find(x=>x.key===key);
  if(s.actor!==0||!o?.c||!key.startsWith('play:'))return null;
  const el=app.querySelector('.row [data-uid="'+o.c.uid+'"]');
  if(!el||!el.offsetWidth)return null;
  const target='.own .portrait';
  return {from:el.getBoundingClientRect(),to:app.querySelector(target).getBoundingClientRect(),card:o.c};
}
function finishMotion(fx){
  if(!fx||!app.classList.contains('board'))return;
  const {from,to,card}=fx;
  const dx=to.left+to.width/2-from.left-from.width/2;
  const dy=to.top+to.height/2-from.top-from.height/2;
  const el=document.createElement('div');
  el.className='flight';
  Object.assign(el.style,{left:from.left+from.width/2+'px',top:from.top+from.height/2+'px'});
  el.setAttribute('aria-hidden','true');
  el.innerHTML=img(card.id);
  document.body.appendChild(el);
  const path=[
    {opacity:.96,transform:'translate(-50%,-50%) scale(.84)'},
    {opacity:1,transform:'translate(calc(-50% + '+dx*.55+'px),calc(-50% + '+(dy*.5-56)+'px)) rotate(6deg)'},
    {opacity:0,transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.38)'}
  ];
  const animation=el.animate(path,{duration:delay===550?360:150,easing:'ease-out'});
  animation.onfinish=animation.oncancel=()=>el.remove();
}
function question(a){
  if(a.phase==='block')return '選擇格擋牌';
  if(a.title.includes('選擇防禦牌'))return '攻擊來襲　選擇防禦牌';
  if(a.source?.zone==='supply'&&a.options.some(o=>o.label==='歸還')){
    return a.source.id===1497?'力量之言　選擇一項效果':'對決　將「'+a.source.name+'」放回補給？';
  }
  return a.title.replace('可棄一抽一','你可以棄 1 張牌，再抽 1 張牌').replace('抽一棄一','抽 1 張牌，再棄 1 張牌');
}
function answer(a,o){
  if(o.key==='pass'&&a.title.includes('選擇防禦牌'))return '承受攻擊';
  if(a.source?.zone!=='supply'||!a.options.some(x=>x.label==='歸還'))return o.label;
  if(a.source.id===1497)return o.key==='pass'?'獲得 2 戰力':'歸還並打出主牌庫頂的牌';
  return o.key==='pass'?'保留此牌':'歸還，抽 1 張再棄 1 張';
}
function prompt(){
  const a=s.ask,source=a.source;
  const skill=Combat.pending(s)?.source===272;
  const withCard=a.options.filter(o=>o.c);
  const cue=o=>{
    if(a.title.includes('選擇防禦牌'))return '使用防禦';
    if(a.phase==='block'&&[1414,1455,1487,1488].includes(o.c.id)&&o.label==='格擋 +4')return '格擋 +2 或 +4';
    return o.zone||o.label;
  };
  const show=a.show.filter(c=>c!==source&&!withCard.some(o=>o.c===c));
  const returning=source?.zone==='supply'&&a.options.some(o=>o.label==='歸還');
  modal(question(a),`
    ${DuelFX.promptHeader(s)}
    ${skill?'<div class="source">'+btn('detail-272',img(272),'faceButton','aria-label="放大角色"')+'<div>'+Wording.hero(272)+'</div></div>':source?'<div class="source">'+btn('detail-'+source.id,img(source.id),'faceButton','aria-label="放大 '+source.name+'"')+'<div><b>'+source.name+'</b>'+Wording.html(source,true)+(returning?'<small>'+Wording.notes(source)[0]+'</small>':'')+'</div></div>':''}
    ${show.length?'<div class="stack">'+show.map(c=>card(c,'pile')).join('')+'</div>':''}
    ${withCard.length?'<div class="stack">'+withCard.map(o=>card(o.c,'ask',moveKey(o),cue(o))).join('')+'</div>':''}`,
    a.options.filter(o=>!o.c).map(o=>btn(moveKey(o),answer(a,o),o.key==='pass'?'':'primary')).join(''),'ask',withCard.length>3?'wide':'');
}
function showCombat(){
  modal('交鋒戰報',DuelFX.history(s,btn),btn('log','最近操作')+btn('close',profile.match.result?'返回結算':'返回戰場','primary'),'combat');
}
function watch(index){
  const events=DuelFX.replay(s,index);
  if(!events.length||dialogMode!=='combat')return;
  const top=popup.querySelector('section').scrollTop;
  popup.close();
  DuelFX.play(s,events,art,delay,()=>{
    showCombat();
    popup.querySelector('section').scrollTop=top;
  },true);
}
function result(){
  unlockMatch();RankBot.stop();decision++;SeasonUI.hideSpeech();
  const m=profile.match,r=m.result;
  const outcome=r.winner===0?'勝利':r.winner===1?'落敗':'平局';
  const why={score:s.round>240?'回合上限 · VP 結算':'市集無法補滿 · VP 結算',stops:'結算',impact:'第三階段被擊破',forfeit:'已認輸',draw:'雙方同分'};
  const prior=r.rp-r.change;
  const bump=Ranking.tier(r.rp)-Ranking.tier(prior);
  const rankUp=bump>0?'晉級！':bump<0?'段位調整':Ranking.label(prior)!==Ranking.label(r.rp)?(r.change>0?'升級！':'級別調整'):'';
  app.className='lobby';
  app.innerHTML=`<article class="final pick"><div class="flare"></div><h1>${outcome}</h1><b>${why[r.reason]} · 第 ${s.round} 回合</b>
    <div class="matchup">${s.players.map((p,i)=>{
      const t=Duel.totals(p),v=Combat.counts(s)[i];
      return '<div class="'+(i===r.winner?'win':'')+'">'+img(face(p))+'<b>'+heroName(p)+'</b><strong>'+t.total+' VP</strong><span>牌組 '+t.vp+'　擊破 '+t.bonus+'</span><span>擊破 '+t.hits+' 階　最高 '+p.peak+' 戰力</span><span>命中 '+v.hits+' / '+v.attacks+'　防禦 '+v.defenses+'　格擋 '+v.blocks+'</span></div>';
    }).join('<em>VS</em>')}</div>
    ${m.ranked?`<div class="after"><div class="earn"><b>${rankUp}</b> ${rival().title}　·　${rival().division}　<strong>${fmt(r.change)} RP</strong></div>${SeasonUI.rank(profile.rp)}</div>${btn('history','個人生涯')}`:'<h3>練習完成 · 積分不變</h3>'}
    ${btn('combat','交鋒戰報')}${btn('log','對戰紀錄')}${btn('exit','返回角色選擇　→','primary')}</article>`;
}
function move(key){
  clearTimeout(timer);
  const m=profile.match;
  if(DuelFX.busy()||!s||m.result||!Duel.legal(s).includes(key))return;
  const cursor=Combat.mark(s);
  const motion=startMotion(key);
  const before=[...s.me.hand];
  const seat=s.actor,t=s.turn;
  const buy=key.startsWith('buy:')?{seat,card:s.ask.options.find(o=>o.key===key).c}:null;
  Duel.step(s,seat,key);m.moves.push([seat,key]);serial++;
  if(s.phase==='end')Ranking.settle(profile,s);
  if(t!==s.turn||s.phase!=='shop'||s.actor!==0||!s.players[0].hand.length)autoplay=false;
  if(t!==s.turn||s.phase==='choose')tab='hand';
  if(s.turn===0&&s.actor===0&&s.phase==='shop'){
    if(!s.me.hand.length&&!s.strike)tab='market';
    else if(s.me.hand.some(c=>!oldHand.has(c.uid)))tab='hand';
  }
  save();
  if(popup.open)return;
  const events=Combat.events(s,cursor);
  function present(skipped){
    if(skipped)stamp=performance.now()+200;
    paint();
    if(!events.length)finishMotion(motion);
    if(m.ranked&&!m.result&&!popup.open)SeasonUI.react(rival(),s,events,m.config.seed,buy);
    schedule();
    if(seat===0&&t===0&&s.turn===0&&s.phase==='shop'){
      const fresh=s.me.hand.filter(c=>!before.includes(c));
      if(fresh.length)toast('新手牌　'+fresh.map(c=>c.name).join('、'));
    }
  }
  if(events.length)DuelFX.play(s,events,art,delay,present);
  else present();
}
function schedule(){
  clearTimeout(timer);const ticket=++decision;
  if(pause||DuelFX.busy()||!s||profile.match.result)return;
  if(s.actor===1){
    const match=profile.match,position=s;
    timer=setTimeout(async()=>{
      const current=()=>ticket===decision&&position===s&&!pause&&!match.result&&s.actor===1;
      if(!current())return;
      const view=Duel.view(s,1);
      let action;
      try{
        action=match.ranked?await RankBot.choose(match.bot,view):Coach.choose(view,match.difficulty);
        if(!current())return;
        if(!Duel.legal(s).includes(action))throw Error('Invalid AI action');
      }catch{
        if(current())modal('對手暫停回應','<p>局面已保留。可重新載入對手，或返回大廳稍後繼續。</p>',
          btn('leave','返回大廳')+btn('close','重試','primary'),'bot-error');
        return;
      }
      move(action);
    },delay);
  }else if(autoplay&&s.phase==='shop'){
    const o=s.ask.options.find(o=>o.c&&o.key.startsWith('play:'));
    if(o)timer=setTimeout(()=>move(o.key),Math.min(310,delay));
    else autoplay=false;
  }
}
function dispatch(key){
  if(DuelFX.busy())return;
  const [action,arg,token]=key.split('-'),n=Number(arg);
  if(action==='move'){
    if(serial!==n||s?.actor!==0)return;
    if(popup.open){popup.close();pause=false;dialogMode=''}
    else autoplay=false;
    move(token);return;
  }
  if(action==='reload')return location.reload();
  if(action==='skip'){stamp=performance.now()+140;return SeasonUI.skip()}
  if(action==='sound'||action==='talk')return SeasonUI.toggle(action);
  if(action==='rival'&&rival())return modal('對手檔案',SeasonUI.opponent(rival()),btn('close','繼續','primary'),'rival','career');
  if(action==='leave'){popup.close();dialogMode='';return lobby()}
  if(action==='close')return close();
  if(action==='guide')return guide();
  if(action==='learn')return guide(n,token||'123'.slice(0,Math.max(0,n-2)));
  if(action==='gallery')return gallery();
  if(action==='box'){box=n;return gallery()}
  if(action==='detail')return detail(n);
  if(action==='history')return history();
  if(action==='stage'){stage=n;preview=-1;$('intro').innerHTML=intro(choice);return}
  if(action==='role')return chooseRole(n);
  if(action==='train'||action==='rank'){mode=Number(action==='train');$('launch').innerHTML=startPanel();return}
  if(action==='resume'||action==='start')return requestLaunch(action==='resume');
  if(!s)return;
  switch(action){
    case 'exit':return lobby();
    case 'tab':{
      tab=arg;paint();
      if(arg==='market'&&token!==undefined){
        const line=app.querySelector('.line'),chosen=line.children[Number(token)];
        if(chosen)line.scrollLeft=chosen.offsetLeft-line.firstElementChild.offsetLeft;
      }
      return;
    }
    case 'auto':autoplay=!autoplay;paint();schedule();return;
    case 'pass':{
      if(n!==serial||s.actor!==0||s.phase!=='shop')return;
      autoplay=false;
      const plays=s.players[0].hand.length,buys=s.ask.options.some(o=>o.key.startsWith('buy:'));
      const risk=plays||buys||s.strike&&s.power<s.target();
      if(risk){
        const title=s.strike?'現在結算對決？':'確定結束回合？';
        const why=plays?'還有 '+plays+' 張手牌。':buys?'仍有可以購買的牌。':'目前戰力未達擊破門檻。';
        modal(title,'<p>'+why+'　剩餘戰力 '+s.power+'</p>',btn('close','繼續操作')+btn('move-'+serial+'-pass','確認','yellow'));
      }else move('pass');
      return;
    }
    case 'speed':delay=delay===550?145:550;paint();schedule();return;
    case 'ask':case 'back':prompt();return;
    case 'resign':modal('確定認輸？','<p>本局會記為落敗。'+(profile.match.ranked?'認輸不扣 RP，連勝將會中斷。':'練習不影響排位。')+'</p>',btn('close','繼續對局')+btn('giveup','認輸','red'));return;
    case 'giveup':Ranking.settle(profile,s,true);save();if(!conflict){close();result()}return;
    case 'combat':return showCombat();
    case 'watch':return watch(n);
    case 'log':return modal('最近操作',s.log.map(x=>'<div class="event"><small>第 '+x.round+' 回合</small><b>'+heroName(s.players[x.seat])+'</b>'+x.msg+'</div>').join('')||'尚未開始',btn('combat','交鋒戰報')+btn('close','返回','primary'));
    case 'pile':case 'field':case 'trash':{
      const list=action==='trash'?s.trash:s.players[n][action==='pile'?'discard':'field'];
      return modal(({pile:'棄牌堆',field:'場上牌',trash:'已摧毀'})[action]+' · '+list.length,'<div class="stack">'+(list.map(c=>card(c,'pile')).join('')||'尚無卡牌')+'</div>','','pile','wide');
    }
  }
}
let hold=0,gesture=null,drag='',multiple=false;
const contacts=new Set();
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');
  if(!b||b.disabled||performance.now()<stamp)return;
  const key=b.dataset.do;
  if(dialogMode==='ask'&&key.startsWith('move-')&&!popup.contains(b))return;
  if(key.startsWith('move-')||key.startsWith('pass-'))stamp=performance.now()+130;
  dispatch(key);
});
function cancelGesture(){
  clearTimeout(hold);
  gesture=null;
}
document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse')return;
  contacts.add(e.pointerId);
  cancelGesture();
  if(contacts.size!==1||!e.isPrimary){
    multiple=true;
    return;
  }
  const c=e.target.closest('[data-card]');
  if(!c)return;
  const key=e.target.closest('.card')&&c.dataset.drag;
  gesture={x:e.clientX,y:e.clientY,id:e.pointerId,key};
  hold=setTimeout(()=>{
    cancelGesture();
    stamp=performance.now()+450;
    detail(Number(c.dataset.card));
  },520);
});
document.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>9)clearTimeout(hold);
});
function endGesture(e){
  if(!contacts.delete(e.pointerId))return;
  if(multiple){
    stamp=performance.now()+350;
    if(!contacts.size)multiple=false;
    return;
  }
  if(gesture?.id!==e.pointerId)return;
  const {x,y,key}=gesture;
  cancelGesture();
  if(!key||e.type==='pointercancel'||popup.open||performance.now()<stamp)return;
  if(y-e.clientY>56&&y-e.clientY>Math.abs(x-e.clientX)){
    stamp=performance.now()+350;
    dispatch(key);
  }
}
document.addEventListener('pointerup',endGesture);
document.addEventListener('pointercancel',endGesture);
window.addEventListener('blur',()=>{cancelGesture();contacts.clear();multiple=false});
app.addEventListener('dragstart',e=>{
  drag=e.target.closest('[data-drag]')?.dataset.drag||'';
  if(drag){
    app.classList.add('dragging');
    e.dataTransfer.setData('text/plain',drag);
  }
});
app.addEventListener('dragover',e=>{if(drag&&e.target.closest('.drop'))e.preventDefault()});
app.addEventListener('drop',e=>{if(drag&&e.target.closest('.drop')){e.preventDefault();dispatch(drag);drag=''}});
app.addEventListener('dragend',()=>{app.classList.remove('dragging');drag=''});
app.addEventListener('change',e=>{
  if(e.target.id==='versus')versus=Number(e.target.value);
  if(e.target.id==='difficulty')difficulty=Number(e.target.value);
});
app.addEventListener('pointerover',e=>{
  const key=e.target.closest('.strip button')?.dataset.do;
  if(!key||e.pointerType!=='mouse')return;
  const i=Number(key.split('-')[1]);
  if(i===preview)return;
  preview=i;$('intro').innerHTML=intro(i);
});
app.addEventListener('pointerout',e=>{
  if(preview>=0&&e.target.closest('.strip')&&!e.relatedTarget?.closest('.strip')){
    preview=-1;$('intro').innerHTML=intro(choice);
  }
});
popup.addEventListener('cancel',e=>{e.preventDefault();close()});
popup.addEventListener('click',e=>{if(e.target===popup)close()});
lobby();
})();
