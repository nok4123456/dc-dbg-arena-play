(() => {
  "use strict";
  const road=window.DCRoad;
  const $=id=>document.getElementById(id);
  const page=document.body;
  const zone=$("arena-guide");
  const title=$("table-label");
  const level=road.current();
  const mode=new URLSearchParams(location.search);
  let lesson=mode.has("lesson");
  let allowed=null;
  const powerKey="dc-speed-v2";
  const href=(url,text,cls="")=>'<a class="guide-btn '+cls+'" href="'+url+'">'+text+'</a>';
  const append=(text,fn)=>{
    const btn=document.createElement("button");
    btn.className="guide-btn";
    btn.textContent=text;
    btn.addEventListener("click",fn);
    zone.append(btn);
  };
  function menu(id,cls) {
    const b=$(id);
    b.addEventListener("click",()=>{
      const on=page.classList.toggle(cls);
      b.setAttribute("aria-expanded",String(on));
    });
  }
  function setup(state) {
    menu("table-menu","tools-open");
    menu("table-inspect","inspecting");
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!document.querySelector(".modal:not(.hidden)")){
        if(page.classList.contains("inspecting")) $("table-inspect").click();
        else if(page.classList.contains("tools-open")&&state.mode) $("table-menu").click();
      }
    });
    const speed=road.read(powerKey);
    if(["0","1","2"].includes(speed)) state.animSpeed=Number(speed);
    $("anim-speed-select").addEventListener("change",e=>road.store(powerKey,e.target.value));
    $("speed-fast").addEventListener("click",()=>{
      const sel=$("anim-speed-select");
      sel.value=String((state.animSpeed+1)%3);
      sel.dispatchEvent(new Event("change"));
    });
    const speedLabel=()=>$("speed-fast").textContent=state.animSpeed?"動畫 "+state.animSpeed+"×":"動畫關閉";
    $("anim-speed-select").addEventListener("change",()=>queueMicrotask(speedLabel));
    speedLabel();
    page.classList.toggle("ranked",!!level);
    page.classList.toggle("lesson",lesson);
    if(level) title.textContent=road.medals[road.tier(level.index)]+" · 第 "+road.number(level.index)+" 關　"+level.name;
    else if(lesson) title.textContent="新手教學　/　第一回合";
    else if(mode.has("moment")) title.textContent="關鍵一手";
    else if(mode.has("replay")) title.textContent=mode.has("branch")?"接手實戰":"觀戰";
    else if(mode.getAll("challenge").length>1) title.textContent="多人對戰　/　你 + "+mode.getAll("challenge").length+" AI";
    else title.textContent=mode.has("challenge")?"自由練習":"自由對戰";
    if(mode.has("table")) $("table-menu").click();
  }
  function tutorial(state,view) {
    const me=view.players[0];
    const done=view.turnNumber>1 && !state.aiQueueActive;
    const bought=me.discard.some(c=>c.card_id==="kick")||state.aiQueueActive;
    const phase=done?4:state.aiQueueActive?3:bought?2:me.power>=3?1:0;
    const steps=[
      ["打出三張重拳","每張重拳提供 1 點戰力。點手牌，或者拖去出牌區。「破綻」冇戰力，可以留低。","重拳　"+me.power+" / 3"],
      ["用 3 點買飛踢","費用喺牌左上角。點「飛踢」或拖到自己嗰格。佢會入棄牌堆，下次抽到再打出就有 2 點戰力。","揀發光嘅飛踢"],
      ["按「結束回合」","用剩嘅戰力唔會留到下一輪。你出過同剩低嘅牌會一齊入棄牌堆，然後抽五張新牌。","完成購牌"],
      ["睇對手出牌","對手亦會儲戰力同買牌。等佢完成，或者撳「略過 AI 動畫」。","對手回合"],
      ["完成第一回合！","牌庫抽完會洗勻棄牌堆再抽。用戰力買牌、打首領，完場數全副牌嘅 VP，最高分就贏。","教學完成"]
    ];
    const [heading,body,hint]=steps[phase];
    zone.hidden=false;
    zone.innerHTML='<div class="overline">新手教學　'+Math.min(3,phase+1)+' / 3</div><h2>'+heading+'</h2><p>'+body+'</p><strong class="hold">'+hint+'</strong>';
    allowed=action=>phase===0?action?.action_type==="PLAY_CARD"&&action.card_id==="punch":
      phase===1?action?.action_type==="BUY_CARD"&&action.card_id==="kick":
      phase===2?action?.action_type==="END_TURN":false;
    const selector=['#self-panel [data-anchor-id^="hand"] [data-card-id="punch"]','[data-anchor-id="kick-stack"]','#decision-actions .btn-primary'][phase];
    if(selector)document.querySelectorAll(selector).forEach(el=>el.classList.add("target-guide"));
    if (phase<3) {
      $("decision-text").textContent=heading+"　"+hint;
      if (matchMedia("(max-width: 900px)").matches && zone.dataset.phase!==String(phase) && phase>0) {
        requestAnimationFrame(()=>document.querySelector(selector)?.scrollIntoView({block:"center",inline:"center",behavior:state.animSpeed?"smooth":"instant"}));
      }
      zone.dataset.phase=String(phase);
    }
    if (done && !zone.dataset.done) {
      zone.dataset.done="1";
      if(matchMedia("(max-width: 900px)").matches) zone.scrollIntoView({block:"start"});
    }
    if(phase<3)append("指畀我睇",()=>document.querySelector(selector)?.scrollIntoView({block:"center",inline:"center",behavior:state.animSpeed?"smooth":"instant"}));
    if(done)zone.insertAdjacentHTML("beforeend",href(road.link(0),"挑戰銅牌　→","main"));
    append(done?"繼續呢一局":"跳過教學，自由玩",()=>{
      lesson=false;
      allowed=null;
      zone.hidden=true;
      page.classList.remove("lesson");
      title.textContent="自由練習";
      $("decision-text").textContent=$("turn-hint").textContent;
      document.querySelectorAll(".target-guide").forEach(el=>el.classList.remove("target-guide"));
    });
  }
  function ranked(state,view) {
    zone.hidden=false;
    if (state.aiQueueActive) return;
    const result=road.save(level,state.payload);
    if (!result) {
      zone.textContent="對手或局面同關卡唔一致，呢局唔會計入挑戰賽。";
      return;
    }
    const {won,stored}=result;
    const id=level.index;
    const last=id===road.stages.length-1;
    zone.classList.toggle("settled",view.gameOver);
    if (!view.gameOver) {
      zone.innerHTML='<strong>'+level.style+'</strong><span>'+level.tip+'</span>'+
        '<a href="./index.html">'+(result.superseded?'另一局已接替續玩位置':stored?'已儲存　·　返回大廳':'無法儲存進度')+'</a>';
      return;
    }
    const draw=view.winners.length>1;
    const heading=won?(last?"全關制霸！":"過關！"):draw?"和局，未晉級":"今局未過關";
    zone.innerHTML='<div><div class="overline">'+level.name+'</div><h2>'+heading+'</h2></div>'+
      '<strong>你 '+view.scores[0]+'　比　'+view.scores[1]+' 對手</strong>'+
      (!stored?'<span>儲存空間不足，進度未能保存。</span>':"")+
      (won&&stored&&!last?href(road.link(id+1),"下一關　→","main"):"")+
      href(road.link(id),"同牌序再戰",won?"":"main")+href("./index.html","返回大廳");
    $("decision-actions").replaceChildren();
  }
  function render(state,view) {
    const me=state.payload.human_seat;
    const who=state.mode==="live"?me:(view.viewerId??view.activePlayerId);
    const player=view.players[who];
    const bar=$("turn-guide");
    bar.hidden=false;
    const over=view.gameOver,live=state.mode==="live";
    const mine=live && !state.aiQueueActive && view.currentActorId===me;
    const main=view.currentDecision?.decision_type==="MAIN_PHASE";
    const canPlay=view.legalActions.some(a=>a.action_type==="PLAY_CARD");
    const canBuy=view.legalActions.some(a=>a.action_type==="BUY_CARD");

    const display=player;
    const whoLabel=over?"對局結束":mine?"輪到你":live?"對手行動":page.classList.contains("puzzle")?"你嘅座位":"重播中";
    $("turn-role").textContent=whoLabel;
    $("turn-number").textContent="第 "+view.turnNumber+" 回合";
    $("turn-power").textContent=(display?.power??0)+" 戰力";
    $("turn-power").title="本回合可用嘅購買力，每回合重新計算";
    bar.dataset.mine=mine;
    const hint=over?"全副牌 VP 最高嘅玩家勝出":!live?"":!mine?"對手行動中":!main?"請選擇下方行動":
      canPlay&&canBuy?"可繼續出牌，亦可以買發光嘅牌":canPlay?"點選手牌或拖至出牌區":canBuy?"點發光嘅牌購買，或者結束回合":"可以結束回合";
    $("turn-hint").textContent=hint;
    if(live&&!over&&state.lang==="zh-TW"&&!$("decision-bar").classList.contains("choosing")){
      $("decision-badge").textContent=mine?(main?"你的回合":"需要選擇"):"對手回合";
      if(main)$("decision-text").textContent=hint;
    }
    if(live&&level)ranked(state,view);
    if(live&&lesson)tutorial(state,view);
  }
  window.DCGuide={setup,render,can:action=>!allowed||allowed(action)};
})();