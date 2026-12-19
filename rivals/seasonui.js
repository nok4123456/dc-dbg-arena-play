'use strict';
const SeasonUI=(()=>{
  const $=id=>document.getElementById(id);
  const ranks=Ranking.tiers;
  const hues=['#ffad78','#d9e9ff','#ffdb54','#53eaff','#be99ff','#ff678d'];
  const hue=t=>hues[ranks.indexOf(t)];
  const count=s=>s.w+s.l+s.d;
  const pct=s=>count(s)?(100*s.w/count(s)).toFixed(1)+'%':'—';
  const delta=n=>(n>0?'+':'')+n;
  const name=i=>ROLES[i].name;
  const mark=(i,small='')=>{
    const shape=['M26 38 50 55 74 38 M26 53 50 71 74 53','M27 44 50 31 73 44 M27 60 50 47 73 60 M27 73 50 61 73 73','M50 24 57 41 77 44 62 57 67 75 50 64 33 75 38 57 23 44 43 41Z','M22 43 50 28 78 43 50 60Z M25 57 50 72 75 57','M24 46 36 31H64L76 46 50 76Z M24 46H76 M36 31 50 76 64 31','M20 40 31 56 50 26 69 56 80 40 71 70 29 70Z'][i];
    return '<svg class="crest '+small+'" style="color:'+hues[i]+'" viewBox="0 0 100 112" aria-hidden="true"><path d="M50 4 94 24 83 78 50 106 17 78 6 24Z" fill="currentColor" fill-opacity=".32" stroke="currentColor" stroke-width="4"/><path d="M50 13 85 29 76 73 50 96 24 73 15 29Z" fill="#0a112b" stroke="currentColor" stroke-width="2"/><path d="M50 13V96L24 73 15 29Z" fill="currentColor" opacity=".2"/><path d="'+shape+'" stroke="currentColor" fill="currentColor" fill-opacity="'+(i<=1?0:.36)+'" stroke-width="5.5" stroke-linejoin="round"/></svg>';
  };
  const source=x=>x.recipe?'混合 · '+[x.recipe.base,x.recipe.switch,x.recipe.defender].map(id=>Season.get(id).source.replace(/^GPT-[\d.]+ /,'').replace('DeepSeek V4 ','').replace('DeepSeek ','')).join(' × '):x.source;
  function label(x){
    return '<span class="src">'+source(x)+(x.type==='王牌'?'　★ 王牌':'')+'</span>';
  }
  function rank(rp){
    const i=Ranking.tier(rp),step=rp%500;
    return '<div class="rp-panel" style="--metal:'+hues[i]+'">'+mark(i)+'<div><div class="rank-head"><b>'+Ranking.label(rp)+'</b><span>'+rp+' RP</span></div><div class="rp-bar"><i style="width:'+(i===5?100:step/5)+'%"></i></div><small>'+(i===5?'已達最高段位':'距離'+ranks[i+1]+'尚欠 '+(500-step)+' RP')+'</small></div></div>';
  }
  function career(profile){
    const {ranked:r,career:c,history}=profile;
    const stat=(key,value)=>'<div><strong>'+value+'</strong><small>'+key+'</small></div>';
    const players=c.roles.map((s,i)=>({s,i})).filter(({s})=>count(s)).sort((a,b)=>count(b.s)-count(a.s)||b.s.w-a.s.w);
    const who=players.length?name(players[0].i):'尚未出戰';
    const legacy=(()=>{
      try{
        const p=JSON.parse(localStorage.getItem(Ranking.legacyKey));
        return p&&[p.rp,p.ranked?.w,p.ranked?.l,p.ranked?.d].every(n=>Number.isSafeInteger(n)&&n>=0)?
          '<p class="legacy">舊版紀錄已獨立保留　'+p.rp+' RP · '+p.ranked.w+' 勝 '+p.ranked.l+' 負 '+p.ranked.d+' 和</p>':'';
      }catch{return ''}
    })();
    return '<div class="career-head"><b>SEASON 01</b><span>本機排位　'+count(r)+' 局</span></div>'+rank(profile.rp)+
      '<div class="career-stats">'+stat('勝率',pct(r))+stat('勝／負／和',[r.w,r.l,r.d].join(' / '))+stat('目前連勝',c.streak)+stat('最長連勝',c.best)+stat('越級勝利',c.upsets)+stat('直接擊破勝',c.knockouts)+'</div>'+
      '<div class="personal">最高紀錄　<b>'+Ranking.label(c.peak)+' · '+c.peak+' RP</b><br>常用角色　<b>'+who+'</b></div>'+
      (players.length?'<details><summary>角色戰績</summary>'+players.map(({s,i})=>'<div class="hero-stat"><b>'+name(i)+'</b><span>'+s.w+' 勝 '+s.l+' 負 '+s.d+' 和</span><b>'+pct(s)+'</b></div>').join('')+'</details>':'')+
      '<details><summary>升段與配對</summary><p>'+ranks.join(' → ')+'</p><p>每 100 RP 升一小級，每 500 RP 升一段。精英為最高段位。一般有 25% 機會越級，精英只配同段。優先配對實力相近的本機 AI，避開最近五名對手。</p><p>同段勝出 +25 RP，越級勝出 +40 RP。落敗、認輸及平局均不扣 RP。自由練習不計入生涯。</p></details>'+
      legacy+'<h3>最近排位　<small>'+history.length+' / 50</small></h3>'+
      (history.length?history.map(h=>{
        const a=Season.get(h.bot),d=new Date(h.at);
        return '<div class="recent-match"><b class="outcome o'+h.winner+'">'+(h.winner===0?'勝':h.winner===1?'負':'和')+'</b><div><strong>'+a.title+'</strong> · '+a.division+(h.gap?' · 越級':'')+'<br><small>'+name(h.role)+' 對 '+name(h.foe)+'　'+(h.reason==='forfeit'?'認輸':h.reason==='impact'?'擊破':'計分')+' · '+h.round+' 回合</small><br><small>'+source(a)+' · '+d.toLocaleDateString('zh-HK')+'</small></div><div><b>'+delta(h.change)+' RP</b><small>'+h.rp+' RP</small></div></div>';
      }).join(''):'<p class="no-history">完成首場排位後，這裡會顯示對手、勝負和積分變化。</p>');
  }
  let sound=true,talk=true,audio=null;
  try{
    sound=localStorage.getItem(Ranking.key+'.sound')!=='off';
    talk=localStorage.getItem(Ranking.key+'.talk')!=='off';
  }catch{}
  function tone(freq,end,dur,volume=.025){
    if(!sound||!audio||audio.state!=='running')return;
    try{
      const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
      o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur+.02);
    }catch{}
  }
  function unlock(){
    if(!sound)return;
    try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}
  }
  const controls=()=>'<div class="pref"><button data-do="sound" aria-pressed="'+sound+'">配對音效　'+(sound?'開':'關')+'</button><button data-do="talk" aria-pressed="'+talk+'">對手對白　'+(talk?'開':'關')+'</button></div>';
  function toggle(key){
    if(key==='talk'){talk=!talk;if(!talk)hideSpeech()}
    else{sound=!sound;if(sound){unlock();tone(510,840,.15)}}
    try{localStorage.setItem(Ranking.key+'.'+key,(key==='sound'?sound:talk)?'on':'off')}catch{}
    const prefs=document.querySelector('.pref');if(prefs)prefs.outerHTML=controls();
    document.querySelectorAll('[data-do="sound"]').forEach(b=>{b.textContent='配對音效　'+(sound?'開':'關');b.setAttribute('aria-pressed',sound)});
  }
  let intro=null;
  function begin(app,m,rp,art,done){
    endIntro();
    const player=Season.get(m.bot),a=ROLES[m.config.roles[0]],b=ROLES[m.config.roles[1]];
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx={app,m,player,a,b,art,done,rp,timers:[],phase:'queue',reduced};
    intro=ctx;
    if(reduced){reveal();return}
    unlock();
    const group=Season.players.filter(p=>p.division===player.division&&p.id!==player.id);
    const start=m.config.seed%group.length;
    const names=Array.from({length:16},(_,i)=>group[(start+i*7)%group.length]);
    names.push(group[(start+7)%group.length],player,group[(start+9)%group.length]);
    app.className='arrival';
    app.innerHTML='<section class="search-show">'+
      '<div class="queue-rays"></div><div class="scan-orbit"><i></i><i></i><div><img alt="'+a.name+'" src="'+art(a.id)+'"></div></div>'+
      '<div class="queue-sub">SEASON 01　／　'+Ranking.label(rp)+'　·　'+rp+' RP</div>'+
      '<h1>正在配對<span>…</span></h1><p role="status">正在搜尋實力相近的對手</p>'+
      '<div class="reel" aria-hidden="true"><div class="belt">'+names.map(x=>'<div>'+x.title+'</div>').join('')+'</div></div>'+
      '<div class="queue-actions"><button data-do="sound" aria-pressed="'+sound+'">配對音效　'+(sound?'開':'關')+'</button><button data-do="skip">略過配對 ›</button></div></section>';
    const belt=app.querySelector('.belt');
    const move=i=>{
      belt.style.transform='translateY('+((1-i)*100/names.length)+'%)';
      tone(310+i*26,540+i*22,.092);
    };
    move(1);
    for(let i=2;i<=17;i++){
      const ms=(i-1)*71+Math.max(0,i-11)**2*23;
      later(ctx,()=>move(i),ms);
    }
    later(ctx,()=>{
      const scene=app.querySelector('.search-show');
      scene.classList.add('found');
      scene.querySelector('h1').textContent='配對成功';
      scene.querySelector('p').textContent=m.gap?'越級挑戰':'同段對決';
      tone(740,1300,.26,.04);
    },2070);
    later(ctx,reveal,2590);
  }
  function later(ctx,fn,delay){
    ctx.timers.push(setTimeout(()=>{if(ctx===intro)fn()},delay));
  }
  function endIntro(){
    if(intro)intro.timers.forEach(clearTimeout);
    intro=null;
  }
  function reveal(){
    if(!intro)return;
    const ctx=intro,{app,m,player:x,a,b,art,done,rp,reduced}=ctx;
    ctx.timers.forEach(clearTimeout);ctx.phase='versus';
    app.className='arrival';
    const panel=(p,left)=>'<div class="duelist '+(left?'blue':'pink')+'"><div class="scene-art" style="--picture:url('+art(p.id)+')"></div><div class="slash-panel">'+
        '<div class="stage-card"><img alt="'+p.name+'" src="'+art(p.id)+'"></div>'+
        '<div class="duelist-id"><small>'+(left?'玩家　／　'+Ranking.label(rp):x.division+'　／　'+Math.round(x.elo)+' Elo')+'</small><h2>'+p.name+'</h2><b>'+(left?'你　·　'+rp+' RP':x.title)+'</b>'+(left?'':label(x))+'</div></div></div>';
    const gain=Ranking.rules[m.gap];
    app.innerHTML='<section class="vs-scene"><div class="vs-head"><b>RIVALS　／　S01</b><span>'+(m.gap?'越級挑戰':'同段對決')+'</span><small>勝 +'+gain.win+'　落敗不扣分</small></div>'+
      '<div class="versus-stage">'+panel(a,true)+panel(b,false)+'<div class="bolt"></div><div class="vs-impact"><i>VS</i></div></div>'+
      '<div class="vs-caption">'+(talk?'<div class="taunt" role="status"><b>'+x.title+'</b><span>「'+x.intro+'」</span></div>':'')+
      '<button data-do="skip" class="fight-now">'+(m.config.first?'對手先攻':'你先攻')+'　·　進入戰場　›</button></div></section>';
    if(!reduced){
      tone(155,48,.36,.05);
      later(ctx,()=>{tone(110,38,.43,.09);tone(680,90,.18,.026)},400);
      later(ctx,finish,4600);
    }
  }
  function finish(){
    if(!intro)return;
    const fn=intro.done;endIntro();fn();
  }
  function skip(){if(intro?.phase==='queue')reveal();else finish()}
  const quips={
    rush:['畀我揀？梗係再衝多次啦。','你隻手咁靜，係咪留緊張盾？','下一拳，你估自己頂唔頂得住？'],
    guard:['你咁有信心，不如再試多拳？','慢慢嚟，我仲守得住。','你睇住個門檻先好衝喎。'],
    market:['你數緊拳，我數緊分。','張張都想要，今輪有啲難揀。','市集咁多好嘢，打架可以等陣。'],
    sting:['你副牌入面，好似仲有位收禮物。','係咪有張牌好想出？揸實喎。','見你咁順手，我都要做啲嘢。'],
    swing:['追平喇，依家先好玩。','好，條數扯平，重新嚟過。'],
    danger:['嘩，真係得返一階。我要認真喇。','咁快就打到尾關？好，唔留手。'],
    loss:['食咗你呢一拳，我記住先。','呢下真係估唔到，打得靚。','俾你過咗一關，下次冇咁易。'],
    win:['穿咗！仲有冇第二道防線？','呢一拳有冇少少痛？','打穿一階，依家輪到你諗辦法。'],
    hold:['差少少咋，可惜我有盾。','擋到！呢張專登留畀你。'],
    stopped:['你連呢下都擋到？','好盾喎，下次要預多啲。'],
    defended:['呢招我睇穿咗喇。','好彩留低咗張防禦牌。'],
    missed:['好身手，避得咁快！','下次冇咁易避到。'],
    push:['你得返最後一階，仲擋到幾次？','到最後一階喇，小心下一拳。'],
    comeback:['追返上嚟喇，頭先邊個話贏硬？','啱啱先追平，依家輪到我啦。'],
    worried:['形勢有啲唔對路，我要變招。','畀你領先住先，仲未完㗎。'],
    heavy:['嘩，你咁多戰力，留返啲畀我呀。','你呢手牌有啲過分喎。'],
    own:['呢手戰力幾靚，輪到你頭痛。','咁多戰力，應該點使好呢？'],
    challenge:['對決！試下你道防線先。','嚟喇，你有幾多張盾？']
  };
  let speechTimer=0,last=-8,next=4,lastKey='',recent=[],log=[];
  function hideSpeech(){
    clearTimeout(speechTimer);
    $('banter').hidden=true;
  }
  function resetSpeech(s,bot){
    hideSpeech();last=s.round-4;next=s.round+3;lastKey='';recent=[];log=[];
    if(bot&&talk)log.push({round:1,line:bot.intro});
  }
  function react(x,s,events,seed,buy){
    if(!x||!talk||s.phase==='end'||s.round===last||document.hidden)return;
    const [me,foe]=s.players;
    const major=events.findLast(e=>['break','held'].includes(e.kind));
    const other=events.findLast(e=>e.kind==='defense');
    let key='';
    if(major){
      if(major.kind==='held')key=major.from===1?'stopped':'hold';
      else if(me.stage===foe.stage)key=major.from===1?'comeback':'swing';
      else if(major.from===1)key=me.stage===3?'push':'win';
      else key=foe.stage===3?'danger':'loss';
    }else if(s.round>=next){
      if(other)key=other.from===1?'missed':'defended';
      else if(s.power>=10)key=s.turn?'own':'heavy';
      else if(buy&&buy.card.cost>=5)key=buy.seat?'mine':'yours';
      else if(events.some(e=>e.kind==='duel'&&e.from===1))key='challenge';
      else if(s.phase==='choose'||s.phase==='shop'&&s.turn===1&&s.me.played>=2)
        key=foe.stage>me.stage&&lastKey!=='worried'?'worried':x.voice;
    }
    if(!key||(!major&&s.round-last<3))return;
    const all=key==='mine'?['呢張「'+buy.card.name+'」我收咗先。','唔好意思，張「'+buy.card.name+'」歸我喇。']:
      key==='yours'?['嘩，「'+buy.card.name+'」畀你搶先一步。','你買咗「'+buy.card.name+'」？我要小心啲喇。']:quips[key];
    const choices=all.filter(l=>!recent.includes(l));
    if(!choices.length&&!major)return;
    const pool=choices.length?choices:all,line=pool[(seed+s.round+log.length)%pool.length];
    recent=[line,...recent].slice(0,2);last=s.round;next=last+4+(seed+last)%3;lastKey=key;
    log.unshift({line,round:s.round});log.length=Math.min(log.length,12);
    const el=$('banter');hideSpeech();
    const tag=document.createElement('b'),text=document.createElement('span');
    tag.textContent=x.title;text.textContent=line;el.replaceChildren(tag,text);el.hidden=false;
    speechTimer=setTimeout(hideSpeech,3200);
  }
  function opponent(x){
    const mix=x.recipe;
    const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    return '<div class="op-info" style="--metal:'+hue(x.division)+'"><div>'+mark(ranks.indexOf(x.division))+'<div><small>'+x.division+' · '+Math.round(x.elo)+' Elo · 全季 #'+x.rank+'</small><h2>'+x.title+'</h2>'+label(x)+'</div></div>'+
      (mix?'<p>'+[mix.base,mix.switch,mix.defender].map(id=>{const z=Season.get(id);return z.title+' · '+z.source}).join('<br>')+'</p>':'')+
      '<p>本機 AI 腳本對戰，對白按場上情況觸發。</p></div>'+controls()+
      (log.length?'<h3>本局對白</h3>'+log.map(t=>'<p class="quote-row"><small>第 '+t.round+' 回合</small>'+escape(t.line)+'</p>').join(''):'');
  }
  return {rank,mark,source,label,career,begin,skip,controls,toggle,opponent,react,resetSpeech,hideSpeech,endIntro,active:()=>Boolean(intro)};
})();
