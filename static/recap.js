(() => {
  "use strict";
  const $ = id=>document.getElementById(id);
  const road=window.DCRoad;
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const storage="dc-rounds:";
  const modal=$("recap");
  let log,shown,raf;
  // Record every available state, even when the opponent animation queue is skipped.
  function track(data) {
    if(!data.live_id)return;
    const key=storage+data.live_id;
    if(log?.id!==data.live_id) {
      let saved;
      try {saved=JSON.parse(road.read(key));} catch {}
      log=saved?.id===data.live_id && Array.isArray(saved.rounds) ? saved :
        {id:data.live_id,rounds:[],last:-1,partial:!!data.branched_from};
    }
    const mine=data.human_seat;
    const record = raw=>{
      if(!raw)return;
      const obs=raw.obs||raw;
      const player=obs.self_player||obs.players?.[mine];
      if(!player||obs.step<=log.last)return;
      if(log.last>=0 && obs.step>log.last+1 || log.last<0 && obs.turn_number>1)log.partial=true;
      log.last=obs.step;
      if(obs.active_player_id!==mine)return;
      const t=obs.turn_number;
      log.rounds[t]=Math.max(log.rounds[t]??0,player.power);
    };
    record(data.post_human_state);
    (data.ai_step_frames||[]).forEach(f=>record(f.state));
    record(data.state);
    if (document.body.dataset.noSave !== "true") road.store(key,JSON.stringify(log));
  }
  const categories={
    SUPER_VILLAIN:"超級反派", HERO:"英雄", VILLAIN:"反派", EQUIPMENT:"裝備",
    SUPER_POWER:"超能力", LOCATION:"地點", STARTER:"起始牌", WEAKNESS:"虛弱"
  };
  function deck(p,cards,extraId) {
    const copies=new Map(Object.entries(p.deck_composition||{}));
    for (const zone of ["hand","played","ongoing","discard","under_hero"]) {
      for(const c of p[zone]||[]) copies.set(c.card_id,(copies.get(c.card_id)||0)+1);
    }
    if(extraId)copies.set(extraId,(copies.get(extraId)||0)+1);
    const groups={};
    for(const [id,count] of copies) {
      const type=cards[id].card_type;
      const group=groups[type]??={type,count:0,points:0,items:[]};
      group.count+=count;
    }
    for(const [id,count] of copies) {
      const c=cards[id];
      const special={
        green_arrow: (groups.HERO?.count||0)>=5 ? 5 : 1,
        utility_belt: (groups.EQUIPMENT?.count||0)>=5 ? 5 : 1,
        bizarro: 2*(copies.get("weakness")||0),
        suicide_squad: copies.get("suicide_squad")||0
      };
      const points=count*(special[c.vp_rule]??c.vp??0);
      groups[c.card_type].points+=points;
      groups[c.card_type].items.push({id,count,points});
    }
    return Object.values(groups).sort((a,b)=>b.points-a.points||b.count-a.count);
  }
  function analyse(groups,rounds) {
    const reasons=[];
    const build=groups.filter(g=>!["SUPER_VILLAIN","WEAKNESS","STARTER"].includes(g.type)).sort((a,b)=>b.count-a.count);
    const total=build.reduce((n,g)=>n+g.count,0);
    let style="混合牌組";
    if(total) {
      const [a,b]=build;
      if(a.count/total>=.4 && a.count>(b?.count||0)) style=categories[a.type]+"主力";
      else if(b) style=categories[a.type]+" × "+categories[b.type];
      reasons.push("扣除起始牌、虛弱同首領，"+total+" 張牌中有 "+a.count+" 張"+categories[a.type]+
        (b?"、"+b.count+" 張"+categories[b.type]:"")+"。");
    }
    const top=groups.flatMap(g=>g.items).sort((a,b)=>b.points-a.points)[0];
    const peak=rounds.reduce((best,val,i)=>val!=null && (!best||val>best.val)?{val,i}:best,null);
    return {style,reasons,top,peak};
  }
  function build(view,api) {
    const {state,localizedHeroName,localizedCardName}=api;
    const data=state.payload;
    const pid=data.human_seat;
    const self=view.players[pid];
    const cards=state.catalog.cards;
    const groups=deck(self,cards);
    const results=view.players.map(p=>{
      const id=p.player_id;
      const stage=road.stages.find(s=>s.bot===data.seat_bot_types?.[id]);
      return {id,hero:p.hero_id,heroName:localizedHeroName(p.hero_id).split(" (")[0],
        name:id===pid?"你":stage?.name||p.name,score:view.scores[id]};
    }).sort((a,b)=>b.score-a.score);
    const rounds=log?.id===data.live_id?log.rounds:[];
    const report={pid,groups,results,rounds,winners:view.winners,partial:!!log?.partial,
      level:road.current()?.index,defeated:self.super_villains_defeated,
      count:groups.reduce((n,g)=>n+g.count,0),turn:view.turnNumber,
      analysis:analyse(groups,rounds)};
    for(const g of groups) for(const item of g.items) item.name=localizedCardName(item.id,cards[item.id].name);
    try { report.review=window.DCCoach.finish(data.live_id); }
    catch(error) { console.warn("Review unavailable",error); }
    return report;
  }
  function scoreRows(report,root) {
    const counters=[];
    const high=Math.max(...report.results.map(p=>Math.abs(p.score)),1);
    for(const p of report.results) {
      const leader=report.winners.includes(p.id);
      const row=node("div",null,"score-row"+(p.id===report.pid?" my-score":""));
      const art=node("img");
      art.src="./static/card_images/hero_"+p.hero+".jpg";
      art.alt="";
      const label=node("div");
      label.append(node("b",(leader?"★ ":"")+p.name),node("small",p.heroName));
      const track=node("div",null,"score-rail");
      const bar=node("span");
      track.append(bar);
      const val=node("strong");
      row.append(art,label,track,val);
      root.append(row);
      counters.push(t=>{
        val.textContent=Math.round(p.score*t)+" VP";
        bar.style.width=Math.abs(p.score)*100/high*t+"%";
      });
    }
    return counters;
  }
  function facts(report,root) {
    const {analysis:a,rounds,groups,results,pid,partial}=report;
    const score=results.find(p=>p.id===pid).score;
    const detail=node("div",null,"round-detail");
    const left=node("section");
    const right=node("section");
    const top=a.top;
    left.append(node("h3",a.style));
    for(const line of a.reasons) left.append(node("p",line));
    if(!report.review && top?.points>0) left.append(node("p","主要得分牌為「"+top.name+"」，"+top.count+" 張合共 "+top.points+" VP。","best-card"));
    left.append(node("h3",a.peak ? "第 "+a.peak.i+" 回合最高 · "+a.peak.val+" 戰力":"未有戰力紀錄"));
    if(a.peak) {
      const chart=node("div",null,"power-trace");
      chart.setAttribute("role","img");
      chart.setAttribute("aria-label",rounds.map((v,i)=>v==null?"":"第 "+i+" 回合 "+v).filter(Boolean).join("，"));
      rounds.forEach((v,i)=>{
        if(v==null)return;
        const bar=node("i",null,v===a.peak.val?"peak":"");
        bar.title="第 "+i+" 回合 · "+v+" 戰力";
        bar.style.height=Math.max(4,100*v/Math.max(a.peak.val,1))+"%";
        chart.append(bar);
      });
      left.append(chart,node("small",(partial?"僅計已記錄的回合。":"")+"每回合最高可用戰力，未扣除其後的消費。"));
    }
    right.append(node("h3","你的牌組 · "+report.count+" 張"));
    const verified=groups.reduce((n,g)=>n+g.points,0)===score;
    const sum=node("div",null,"points-list");
    for(const g of groups) {
      const box=node("details");
      const heading=node("summary");
      heading.append(node("span",categories[g.type]||g.type),node("small",g.count+" 張"));
      if(verified)heading.append(node("b",g.points+" VP"));
      box.append(heading);
      for(const item of g.items) {
        const line=node("div",null,"point-card");
        line.append(node("span",item.name+" × "+item.count));
        if(verified)line.append(node("strong",item.points+" VP"));
        box.append(line);
      }
      sum.append(box);
    }
    right.append(sum,node("small",verified?"展開類別查看每張牌的分數。特殊牌已按完場牌組計算。":"分項未能核對，以引擎總分為準。"));
    detail.append(left,right);
    root.append(detail);
  }
  function present(report,animate=false,archive=false) {
    const {results,pid,winners}=report;
    const self=results.find(p=>p.id===pid);
    const rival=results.find(p=>p.id!==pid);
    const first=winners.includes(pid);
    const win=first && winners.length===1;
    const tied=first && !win;
    const gap=Math.abs(self.score-rival.score);
    const headline=win?"勝利！":tied?"並列第一":"本局落敗";
    const verdict=win?"擊敗 "+rival.name+"　領先 "+gap+"\u00a0VP":tied?"與 "+rival.name+" 同分":"落後 "+rival.name+" "+gap+"\u00a0VP";
    const area=$("recap-content");
    area.replaceChildren();
    modal.className=win?"victory":tied?"draw":"defeat";
    const banner=node("div",null,"match-banner");
    const portrait=node("img");
    portrait.src="./static/card_images/hero_"+self.hero+".jpg";
    portrait.alt="";
    const words=node("div");
    words.append(node("small",(report===window.DCExample?"示範　/　":"")+self.heroName+"　/　"+report.turn+" 回合　/　擊敗 "+report.defeated+" 個首領"));
    const title=node("h2",headline);
    title.id="result-title";
    words.append(title,node("b",verdict));
    banner.append(portrait,words);
    const list=node("div",null,"scores");
    const counters=scoreRows(report,list);
    area.append(banner,list);
    try { window.DCCoach.render(report,area,node); }
    catch(error) { console.warn("Cannot show review",error); }
    facts(report,area);
    const actions=$("recap-actions");
    actions.replaceChildren();
    const close=node("button",archive?"返回賽季中心":"返回牌桌","btn");
    close.onclick=()=>modal.close();
    actions.append(close);
    if(!archive) {
      const link=node("a","返回大廳","btn");
      link.href="./index.html";
      actions.append(link);
      const level=report.level;
      if(level!=null) {
        const next=win && level+1<road.stages.length && road.unlocked()>=level+1;
        const more=node("a",next?"挑戰下一關　→":"重新選角","btn btn-primary");
        more.href=road.link(level+(next?1:0));
        actions.append(more);
      } else {
        const again=node("a","另開新局　→","btn btn-primary");
        again.href="./party.html";
        actions.append(again);
      }
    }
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    const skip=$("skip-count");
    const finish=()=>{
      cancelAnimationFrame(raf);
      counters.forEach(f=>f(1));
      title.textContent=headline;
      words.lastChild.hidden=false;
      skip.hidden=true;
      modal.classList.remove("counting");
    };
    modal.onclose=finish;
    skip.onclick=finish;
    if(!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    modal.classList.add("counting");
    title.textContent="點算戰績…";
    words.lastChild.hidden=true;
    skip.hidden=false;
    const start=performance.now();
    const tick=now=>{
      const t=Math.max(0,Math.min(1,(now-start)/1450));
      counters.forEach(f=>f(1-(1-t)**2));
      if(t<1)raf=requestAnimationFrame(tick);
      else {
        finish();
        title.animate([{transform:"scale(.6) rotate(-8deg)"},{transform:"scale(1.09)",offset:.66},{transform:"none"}],{duration:410,easing:"ease-out"});
        if(win)celebrate(banner);
      }
    };
    tick(start);
  }
  function celebrate(banner){
    for(let i=0;i<42;i++){
      const bit=node("i",null," confetti");
      bit.style.background=["#ffda32","#81eaff","#f52965","#fff"][i%4];
      bit.style.left=(i%2?98:2)+"%";
      banner.append(bit);
      const dx=(i%2?-1:1)*banner.clientWidth*(.18+Math.random()*.85);
      const up=-50-Math.random()*140;
      const flight=bit.animate([{transform:"translateY(0)"},{transform:"translate("+dx*.5+"px,"+up+"px) rotate(255deg)",offset:.43},
        {transform:"translate("+dx+"px,110px) rotate(780deg)",opacity:0}],{duration:1050+Math.random()*650,delay:i*6,fill:"backwards"});
      flight.onfinish=()=>bit.remove();
    }
  }
  function settle(view,api) {
    const {state}=api;
    if (state.mode!=="live" || state.aiQueueActive || !view.gameOver) return;
    const report=build(view,api);
    const show=node("button","賽後報告","btn btn-primary");
    show.id="report-open";
    show.onclick=()=>present(report);
    $("decision-actions").prepend(show);
    if(shown===state.liveId)return;
    shown=state.liveId;
    if (document.body.dataset.noSave !== "true") road.store("dc-last-match",JSON.stringify(report));
    present(report,state.animSpeed!==0);
  }
  function archive() {
    try {
      const data=JSON.parse(road.read("dc-last-match"));
      if(!data?.results?.length)return;
      $("last-match").hidden=false;
      $("last-match").onclick=()=>present(data,false,true);
    }catch{}
  }
  $("recap-close").onclick=()=>modal.close();
  if($("last-match"))archive();
  window.addEventListener("pageshow",()=>{if($("last-match"))archive();});
  if($("example-match")){
    const demo = () => present(window.DCExample,road.read("dc-speed-v2")!=="0",true);
    $("example-match").onclick=demo;
    const maybeShow=()=>{if(location.hash==="#example" && !modal.open)demo();};
    window.addEventListener("hashchange",maybeShow);
    maybeShow();
  }
  window.DCRecap={track,settle,record(view,action,api) {
    try { window.DCCoach.record(view,action,api,deck); }
    catch(error) { console.warn("Cannot record this choice",error); }
  }};
})();
