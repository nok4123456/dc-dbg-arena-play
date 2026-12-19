'use strict';
// Playback consumes only settled public events. No animation can apply a move.
const DuelFX=(()=>{
  const who=i=>i?'對手':'你';
  const role=(s,seat)=>ROLES[s.players[seat].role];
  const name=id=>CARDS[id]?.name||(id===272?'聖納托的角色能力':'角色能力');
  const style={
    attack:['攻擊','strike',740],hit:['攻擊命中','blast',1100],defense:['防禦成功','shield',1150],
    duel:['發起對決','challenge',1320],clash:['對決結算','strike',880],block:['格擋','shield',1100],
    break:['擊破','shatter',1400],held:['成功守住','shield',1180],short:['戰力不足','miss',1100],
    effect:['效果結算','effect',900]
  };
  const defending=e=>['defense','block','held'].includes(e.kind);
  const stats=()=>[
    ['attacks','發動攻擊'],['hits','攻擊命中'],['defenses','防禦成功'],
    ['duels','發起對決'],['breaks','擊破階段'],['blocks','打出格擋牌'],['held','格擋守住']
  ];
  function impacts(e){
    const a=[];
    for(const {seat,text} of e.effects){
      const item=a.find(x=>x.text===text&&x.seat===seat);
      if(item)item.n++;
      else a.push({seat,text,n:1});
    }
    return a.map(({n,seat,text})=>{
      let effect=text;
      if(n>1)effect=text.includes('1 張')&&!text.includes('「')?text.replace('1 張',n+' 張'):text+' × '+n;
      return text==='沒有額外影響'?text:who(seat)+' '+effect;
    });
  }
  function describe(s,e){
    const [base,symbol,duration]=style[e.kind];
    const actor=defending(e)||['defense','block'].includes(e.cause)?1-e.from:e.from;
    const atk=who(e.from),def=who(1-e.from);
    let headline=base,sub='',tag=who(actor)+' · '+role(s,actor).name,art=e.card||e.source;
    switch(e.kind){
      case 'attack':
        headline=e.from?'攻擊來襲':'發動攻擊';
        tag+='　回合第 '+e.number+' 擊';
        sub=name(e.source)+(e.piercing?'　無法防禦':'');
        break;
      case 'hit':
        headline=e.from?'你被擊中':'攻擊命中';
        tag+='　第 '+e.number+' 擊';
        sub=name(e.source)+(e.piercing?'　穿透防禦':'');
        break;
      case 'defense':
        headline=e.from?'防禦成功':'對手防禦成功';
        sub=name(e.card)+' 擋下「'+name(e.source)+'」';
        break;
      case 'duel':
        headline=e.from?'對手發起對決':'發起對決';
        sub='第 '+e.stage+' 階　擊破需要 '+e.target+' 戰力';
        break;
      case 'clash':
        sub=atk+'的戰力 '+e.power+'　對上　'+def+'的門檻 '+e.target;
        break;
      case 'block':
        headline='格擋 +'+e.amount;
        tag+='　第 '+e.number+' 張格擋牌';
        sub=name(e.card)+'　門檻 '+e.before+' → '+e.target;
        break;
      case 'break':
        headline=e.from?'防線被擊破':'成功擊破';
        tag=atk+'擊破'+def+'的第 '+e.stage+' 階';
        sub=e.power+' 戰力 ≥ '+e.target+' 門檻　'+(e.stage===3?'最後一擊':'進入第 '+(e.stage+1)+' 階');
        break;
      case 'held':
        headline=e.from?'格擋成功':'對手守住了';
        sub=e.blocks+' 張格擋牌　門檻 '+e.base+' → '+e.target+'　攻方 '+e.power+' 戰力';
        break;
      case 'short':
        headline=e.from?'對手戰力不足':'戰力不足';
        sub=e.power+' 戰力 < '+e.base+' 門檻　尚欠 '+(e.base-e.power)+' 戰力';
        break;
      case 'effect':
        tag=who(actor)+' · '+name(art);break;
    }
    return {headline,tag,sub,art,symbol,duration,actor,details:impacts(e)};
  }
  function summary(s){
    const rows=Combat.counts(s);
    return '<table class="duelCounts"><thead><tr><th>本局交鋒</th>'+
      s.players.map((p,i)=>'<th>'+who(i)+'<small>'+ROLES[p.role].name+'</small></th>').join('')+
      '</tr></thead><tbody>'+stats().map(([k,title])=>'<tr><th>'+title+'</th>'+rows.map(r=>'<td>'+r[k]+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function history(s,btn){
    const timeline=Combat.events(s);
    const entries=timeline.filter(e=>!['attack','clash'].includes(e.kind)||!timeline.some(
      r=>r.attack===e.index||(e.kind==='clash'&&r.round===e.round&&['held','short','break'].includes(r.kind))));
    return summary(s)+'<p class="duelHelp">攻擊與對決分開計算。一次對決可以使用多張格擋牌。命中表示受攻方未避開攻擊，實際影響視乎牌效。</p>'+
      (entries.length?'<h3>交鋒紀錄</h3>':'<p>本局尚未發生交鋒。</p>')+
      entries.reverse().map(e=>{
        const d=describe(s,e);
        const actor=e.kind==='defense'||e.kind==='hit'?who(e.from)+'發動第 '+e.number+' 擊':who(d.actor);
        return '<div class="combatRow '+d.symbol+'"><div><small>第 '+e.round+' 回合　'+actor+'</small><b>'+d.headline+'</b>'+
          '<span>'+d.sub+'</span>'+(d.details.length?'<span>'+d.details.join('、')+'</span>':'')+'</div>'+
          btn('watch-'+e.index,'重看','replayButton','aria-label="重看第 '+e.round+' 回合'+d.headline+'"')+'</div>';
      }).join('');
  }
  function replay(s,index){
    const events=Combat.events(s);
    const selected=events.find(e=>e.index===index);
    if(!selected)return [];
    if(selected.attack!==undefined)return events.filter(e=>e.index===selected.attack||e.index===selected.index);
    if(['break','short','held'].includes(selected.kind))return events.filter(e=>e.round===selected.round&&['duel','clash','block','break','short','held'].includes(e.kind));
    return [selected];
  }
  function promptHeader(s){
    const e=Combat.pending(s);
    if(!e)return '';
    if(e.kind==='clash'){
      const need=e.power-e.target+1;
      return '<div class="incoming blockAsk"><b>攻方戰力 '+e.power+'</b><strong>你的門檻 '+e.target+'</strong><small>'+
        (need>0?'還需格擋 '+need+' 才能守住。平手仍會被擊破。':'目前可以守住。你也可以繼續格擋以發動牌效。')+'</small></div>';
    }
    return '<div class="incoming"><b>第 '+e.number+' 次攻擊</b><strong>'+name(e.source)+'</strong>'+
      (e.piercing?'<small>這次攻擊無法防禦。</small>':'')+'</div>';
  }
  function ticker(s,p){
    const v=Combat.counts(s)[p.seat];
    return '<button data-do="combat" class="combatTicker" aria-label="查看交鋒紀錄">攻擊 <b>'+v.attacks+'</b>　命中 <b>'+v.hits+'</b>　防禦 <b>'+v.defenses+'</b></button>';
  }
  const icons={
    shield:'M32 4 56 14 53 36 45 49 32 59 19 49 11 36 8 14Z M19 30 29 40 46 20',
    strike:'M38 3 10 35H28L23 61 55 25H36Z',
    blast:'M32 16 51 4 46 22 61 26 46 36 54 54 34 47 21 61 20 44 3 46 15 31 5 14 24 21 26 4Z',
    shatter:'M30 5 8 14 11 35 21 48 22 31 16 29 26 20Z M40 7 56 14 53 36 45 49 32 59 36 36 29 34 44 18 38 19Z',
    miss:'M12 12 52 52 M12 52 52 12',
    effect:'M32 4 39 25 59 32 39 39 32 60 25 39 5 32 25 25Z'
  };
  function emblem(symbol){
    return '<svg aria-hidden="true" viewBox="0 0 64 64"><path fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" d="'+icons[symbol]+'"/></svg>';
  }
  function versus(s,e,art){
    // Vertical focal points for the 30 portrait crops, grouped by character.
    const focus=[[0,7,17],[0,17,18],[0,0,8],[0,8,0],[1,9,4],[0,20,0],[0,7,4],[0,0,5],[0,0,10],[0,0,19]];
    const wing=i=>{
      const stage=e.stages[i]-1,y=focus[s.players[i].role][stage];
      return '<div class="wing side'+i+'"><img alt="" style="object-position:50% '+y+'%" src="'+art(role(s,i).id+stage)+'"><b>'+role(s,i).name+'</b></div>';
    };
    return '<div class="faceoff" aria-hidden="true">'+wing(0)+'<i>VS</i>'+wing(1)+'</div>';
  }
  function cutIn(s,e,d,art){
    const vs=e.kind==='duel';
    const face=vs?versus(s,e,art):d.art?'<img class="fxCard" alt="" src="'+art(d.art)+'">':'';
    const details=d.details.map(t=>'<span>'+t+'</span>').join('');
    return '<div class="fxPanel">'+face+'<div class="impactText">'+
      '<small>'+d.tag+'</small><strong>'+(vs?'':emblem(d.symbol))+d.headline+'</strong>'+
      (d.sub?'<b>'+d.sub+'</b>':'')+(details?'<div class="changes">'+details+'</div>':'')+'</div></div>';
  }
  function position(fx,from){
    const center=i=>{
      const el=document.querySelector(i?'.opp .portrait':'.own .portrait');
      const r=el?.getBoundingClientRect(),y=r&&r.y+r.height/2;
      if(!r||!r.width||y<0||y>innerHeight)return [innerWidth/2,innerHeight*(i ? .16 : .78)];
      return [r.x+r.width/2,y];
    };
    const [x,y]=center(from),[tx,ty]=center(1-from);
    // On phones the two portraits often sit together above the hand.
    const lower=Math.max(y,ty);
    const mid=lower<innerHeight*.52?Math.min(innerHeight*.7,lower+innerHeight*.25):
      Math.max(innerHeight*.34,Math.min(innerHeight*.55,(y+ty)/2));
    const values={x,y,tx,ty,dx:tx-x,dy:ty-y,mid};
    for(const [k,n] of Object.entries(values))fx.style.setProperty('--'+k,n+'px');
  }
  let running=false;
  function play(s,events,art,delay,done,replayMode=false){
    if(running)return;
    if(!events.length)return done();
    running=true;
    const fx=document.getElementById('combatFX'),app=document.getElementById('app');
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    let index=0,timer;
    app.inert=true;
    fx.hidden=false;
    fx.innerHTML='<div class="fxScene" role="status" aria-atomic="true"></div><button type="button">略過動畫　»</button>';
    const scene=fx.firstElementChild,skip=fx.lastElementChild;
    if(replayMode)fx.insertAdjacentHTML('beforeend','<span class="reviewing">重播 · 第 '+events[0].round+' 回合</span>');
    function finish(skipped=false){
      if(!running)return;
      clearTimeout(timer);
      document.removeEventListener('keydown',onKey);
      fx.hidden=true;fx.replaceChildren();
      running=false;app.inert=false;
      done(skipped);
    }
    function onKey(event){
      if(event.key==='Escape'){event.preventDefault();finish(true)}
    }
    function next(){
      if(index===events.length)return finish();
      const e=events[index++],d=describe(s,e);
      const life=Math.round((d.duration+Math.min(4,d.details.length)*220)*(delay===550?1:1/3));
      position(fx,e.from);
      fx.style.setProperty('--life',life+'ms');
      fx.className=d.symbol+' '+(e.from?'incomingHit':'outgoingHit');
      const pulse=reduced||e.kind==='duel'||e.kind==='effect'?'':
        (d.symbol==='strike'?'<i class="fxBolt"></i>':'')+
        '<div class="fxHit" aria-hidden="true"><i></i>'+emblem(d.symbol)+
        Array.from({length:12},(_,i)=>'<b style="--angle:'+i*30+'deg"></b>').join('')+'</div>';
      scene.innerHTML=pulse+cutIn(s,e,d,art);
      timer=setTimeout(next,life);
    }
    document.addEventListener('keydown',onKey);
    skip.addEventListener('click',()=>finish(true),{once:true});
    next();
  }
  return {play,replay,history,promptHeader,ticker,busy:()=>running};
})();
