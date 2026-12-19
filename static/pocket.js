(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  if(location.port==="8090")document.body.classList.add("phone-only");
  const compact = matchMedia("(max-width: 900px)");
  const root = document.body;
  const tabs = $("pocket-tabs");
  const sheet = $("card-sheet");
  const panels = ["hand","shop","field","foes"];
  let panel = "hand", session, current;
  let pendingShop = false, lastActionStep = -1, rotated = false;
  function select(key, tapped = false) {
    if (tapped) pendingShop = false;
    const changed = key !== panel;
    const direction = panels.indexOf(key) > panels.indexOf(panel) ? 1 : -1;
    panel = key;
    root.dataset.pocket = key;
    for (const id of panels) $("pocket-"+id).setAttribute("aria-pressed",String(id === key));
    if (!compact.matches || !current || !root.classList.contains("duel")) return;
    const {state,view} = current;
    if (tapped && changed) {
      $("player-note").hidden = true;
      const target = $(key==="shop"?"board-center":key==="foes"?"opponent-panel":"self-panel");
      if (state.animSpeed && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        target.getAnimations().forEach(a=>a.cancel());
        target.animate([{transform:"translateX("+direction*14+"%)",opacity:.2},{transform:"translateX(0%)",opacity:1}],
          {duration:state.animSpeed===2?115:205,easing:"cubic-bezier(.24,.82,.29,1)"});
      }
    }
    if (view.currentDecision?.decision_type !== "MAIN_PHASE" || state.aiQueueActive) return;
    if (root.classList.contains("lesson")) {
      const phase = $("arena-guide").dataset.phase;
      const expected = phase==="0" ? "hand" : phase==="1" ? "shop" : null;
      $("decision-text").textContent = expected && key !== expected
        ? (expected==="hand"?"返回手牌，打出重拳":"切換市集，購買飛踢")
        : [$("arena-guide").querySelector("h2")?.textContent,$("arena-guide").querySelector(".hold")?.textContent].join("　");
      return;
    }
    const buy = view.legalActions.some(a=>a.action_type==="BUY_CARD");
    const hints = {
      hand:buy?"可購買卡牌或繼續出牌":"點選手牌出牌，點選市集查看效果",
      shop:"點選查看效果，確認後購買",
      field:"查看已打出、持續生效及英雄下的牌",
      foes:"點選棄牌堆查看對手卡牌"
    };
    $("decision-text").textContent = rotated && (key==="hand" || key==="shop")
      ? "市集已輪換，右側補入兩張新牌" : hints[key];
  }
  function showInfo(title,stats,desc,art) {
    $("sheet-title").textContent=title;
    $("sheet-stats").textContent=stats;
    $("sheet-desc").textContent=desc;
    $("sheet-scan").hidden=!art;
    if(art) { $("sheet-scan").src=art; $("sheet-scan").alt=title; }
    $("sheet-go").hidden=true;
    sheet.showModal();
  }
  function overview(card, boss, api) {
    const button = document.createElement("button");
    if (boss) button.className="mini-boss";
    if (!card) {
      button.disabled=true;
      button.textContent = boss ? "待揭示" : "待補";
      return button;
    }
    const id=card.card_id;
    const def=api.state.catalog.cards[id];
    const name=api.localizedCardName(id,def.name);
    const available=api.view.currentDecision?.decision_type==="MAIN_PHASE" && !api.state.aiQueueActive;
    const action=available && api.view.legalActions.find(a=>a.action_type==="BUY_CARD" &&
      a.card_instance_id===card.instance_id && window.DCGuide.can(a));
    const image=new Image();
    image.src=api.cardImgUrl(id);
    image.alt="";
    const cost=document.createElement("b");
    cost.textContent=def.cost;
    button.append(image,cost);
    if (boss) {
      const label=document.createElement("span");
      label.textContent="首領 ×"+api.view.svCount;
      button.append(label);
    }
    button.setAttribute("aria-label",name+"　費用 "+def.cost+(action?"　可購買":""));
    if (action) button.classList.add("available");
    button.onclick=()=>{
      const board=api.state.payload;
      inspect(id,api,action,()=>{
        if (action && board===api.state.payload && !api.state.aiQueueActive) api.handleLiveAction(action.action_idx);
      });
    };
    return button;
  }
  function paintMobile() {
    const {view,state,localizedHeroName,localizedHeroText,heroImgUrl} = current;
    const pid=state.payload.human_seat, me=view.players[pid];
    const field=(me.played?.length||0)+(me.ongoing?.length||0)+(me.under_hero?.length||0);
    $("pocket-field").textContent="場上 "+field;
    const supply=view.lineUp.map(c=>overview(c,false,current));
    while (supply.length<5) supply.push(overview(null,false,current));
    $("supply-strip").replaceChildren(overview(view.currentSV,true,current),...supply);
    $("hero-info").onclick=()=>showInfo(localizedHeroName(me.hero_id),
      me.hero_disabled?"能力暫停":"你的英雄　·　已擊敗 "+me.super_villains_defeated+" 名首領",
      localizedHeroText(me.hero_id),heroImgUrl(me.hero_id));
    for (const [kind,label,num] of [["deck","牌庫",me.deck_count],["discard","棄牌",me.discard?.length||0]]) {
      const target=$("self-panel").querySelector('[data-anchor-id="'+kind+'-'+pid+'"]');
      const button=$("pocket-"+kind);
      button.textContent=label+" "+num;
      button.disabled=target.disabled;
      button.onclick=()=>target.click();
    }
    $("pocket-destroyed").textContent="摧毀 "+view.destroyedPile.length;
    $("pocket-destroyed").onclick=()=>$("stacks-column").lastElementChild.click();
    $("pocket-stock").textContent="主牌 "+view.mainDeckCount;
    $("pocket-stock").onclick=()=>showInfo("供應牌堆","主牌庫 "+view.mainDeckCount+"　首領 "+view.svCount,
      "飛踢 "+view.kickCount+" 張　／　虛弱 "+view.weaknessCount+" 張");
    const saved=$("arena-guide").querySelector("a");
    $("pocket-save").textContent=root.classList.contains("ranked") && saved
      ? (saved.textContent.includes("已儲存")?"已儲存":"未儲存") : "";
    if (!field) {
      const zone=$("self-panel").querySelector('[data-anchor-id^="played-"] .card-row');
      if (zone && !zone.querySelector(".empty-field")) {
        const hint=document.createElement("p");
        hint.className="empty-field";
        hint.textContent="本回合尚未打出卡牌";
        zone.append(hint);
      }
    }
  }

  for (const key of panels) $("pocket-"+key).onclick = () => select(key,true);
  let closedAt = -Infinity;
  $("sheet-close").onclick = () => sheet.close();
  sheet.addEventListener("close", () => {
    closedAt = performance.now();
    if (!sheet.open) $("sheet-go").onclick = null;
  });
  function inspect(id, api, action, perform) {
    const {state, localizedCardName, localizedCardText, cardImgUrl, localizedActionLabel} = api;
    const c = state.catalog.cards[id];
    if (!c) return;
    $("sheet-scan").hidden = false;
    $("sheet-scan").src = cardImgUrl(id);
    $("sheet-scan").alt = localizedCardName(id,c.name);
    $("sheet-title").textContent = localizedCardName(id,c.name);
    $("sheet-desc").textContent = localizedCardText(id,c.text);
    $("sheet-stats").textContent = "費用 "+c.cost+"　/　"+(c.vp ?? "★")+" VP";
    const go = $("sheet-go");
    go.hidden = !action;
    if (action) {
      go.textContent = action.action_type==="PLAY_CARD" ? "打出此牌" :
        action.action_type==="BUY_CARD" ? (action.source_zone==="SUPER_VILLAIN_STACK"?"擊敗首領":"購買此牌") : localizedActionLabel(action);
      go.onclick = () => { sheet.close(); perform(); };
    }
    sheet.showModal();
  }
  // Delegate taps before the desktop single-click handler runs. Never turn
  // a legal choice in a defence or a multi-select into a play or purchase.
  $("tabletop-root").addEventListener("click", event => {
    if (!current || !compact.matches || current.state.mode !== "live" || current.state.aiQueueActive) return;
    const tile = event.target.closest(".card-tile,.sv-box,[data-anchor-id=kick-stack]");
    if (!tile || root.classList.contains("puzzle") || !root.hasAttribute("data-pocket")) return;
    const {state,view} = current;
    if (view.currentDecision?.decision_type !== "MAIN_PHASE") return;
    const kick = tile.dataset.anchorId === "kick-stack";
    const id = kick ? "kick" : tile.dataset.cardId;
    if (!id) return;
    const action = view.legalActions.find(a => kick ? a.source_zone === "KICK_STACK" :
      String(a.card_instance_id) === tile.dataset.instanceId);
    if (action?.action_type === "PLAY_CARD" && ["punch","vulnerability"].includes(id)) return;
    event.stopPropagation();
    event.preventDefault();
    const board = state.payload;
    inspect(id,current,action && window.DCGuide.can(action) ? action : null,() => {
      if (board === state.payload) current.handleLiveAction(action.action_idx);
    });
  },true);
  const check = $("turn-check");
  $("keep-turn").onclick = () => check.close();
  // Touch players can tap again before the previous sheet has disappeared.
  // Keep the hand-off away from card actions and flag unused opportunities.
  function confirmTurn(view, action) {
    if (!compact.matches || !root.classList.contains("duel")) return false;
    const {state, handleLiveAction} = current;
    if (state.liveActionInFlight || state.aiQueueActive || view !== current.view) return true;
    if (!window.DCGuide.can(action)) return false;
    const legal = view.legalActions;
    const plays = legal.filter(a => a.action_type === "PLAY_CARD" && !["vulnerability","weakness"].includes(a.card_id));
    const buys = new Set(legal.filter(a => a.action_type === "BUY_CARD").map(a=>a.card_id));
    if (!plays.length && !buys.size && performance.now()-closedAt > 500) return false;
    const power = view.players[state.payload.human_seat].power;
    const left = [];
    if (plays.length) left.push("仍有 "+plays.length+" 張手牌可打出");
    if (buys.size) left.push("尚有 "+power+" 戰力，可選購 "+buys.size+" 款牌");
    $("check-summary").textContent = left.length ? left.join("。")+"。結束後，剩餘戰力會歸零。" : "確認後將進入對手回合。";
    $("pass-turn").onclick = () => {
      check.close();
      if (current.view === view) handleLiveAction(action.action_idx);
    };
    check.showModal();
    return true;
  }
  function render(view, api) {
    if (check.open) check.close();
    const {state} = api;
    if (sheet.open) sheet.close();
    current = {...api,view};
    const live = state.mode === "live" && !root.classList.contains("puzzle");
    tabs.hidden = !live;
    root.classList.toggle("duel",live && !view.gameOver);
    if (!live) { delete root.dataset.pocket; return; }
    const player = view.players[state.payload.human_seat];
    const affordable = state.aiQueueActive ? 0 :
      view.legalActions.filter(a=>a.action_type==="BUY_CARD" && window.DCGuide.can(a)).length;
    $("pocket-hand").textContent = "手牌 "+(player.hand?.length??0);
    $("pocket-shop").textContent = "市集"+(affordable?" · "+affordable:"");
    $("pocket-shop").title = "可購買 "+affordable+" 張牌";
    $("pocket-foes").textContent = "對手 "+(view.players.length-1);
    const wasAI = root.classList.contains("watch-foes");
    root.classList.toggle("watch-foes",state.aiQueueActive);
    const newRound = state.prevStateSnapshot && view.turnNumber!==state.prevStateSnapshot.turnNumber;
    if (session !== state.liveId || newRound || (wasAI && !state.aiQueueActive)) panel="hand";
    if (session !== state.liveId) {
      lastActionStep = -1;
      pendingShop = false;
    }
    session = state.liveId;
    const act = state.payload.human_anim;
    const own = view.activePlayerId === state.payload.human_seat;
    const training = root.classList.contains("lesson");
    if (!own || view.gameOver || player.hand?.length || training) pendingShop = false;
    if (compact.matches && !training && own && act?.action_type==="PLAY_CARD" &&
        act.actor_id===state.payload.human_seat && !player.hand?.length &&
        state.payload.total_steps !== lastActionStep) {
      pendingShop = true;
      lastActionStep = state.payload.total_steps;
    }
    const switchToShop = pendingShop && !state.aiQueueActive &&
      view.currentDecision?.decision_type==="MAIN_PHASE" && view.currentDecision.actor_id===state.payload.human_seat;
    rotated = window.DCRival.paint(current,compact.matches && !view.gameOver);
    if (root.classList.contains("lesson")) {
      if ($("board-center").querySelector(".target-guide")) panel="shop";
      else if ($("self-panel").querySelector(".target-guide")) panel="hand";
    }
    if (state.aiQueueActive && !wasAI) panel="hand";
    if (view.gameOver && panel==="field") panel="hand";
    if (compact.matches && !view.gameOver) paintMobile();
    if (switchToShop && compact.matches) select("shop",true);
    else select(panel);
  }
  compact.addEventListener("change",()=>{
    if (check.open) check.close();
    if (sheet.open) sheet.close();
    pendingShop=false;
    if (!root.classList.contains("duel")) return;
    if (compact.matches) {
      $("opponent-panel").querySelectorAll(".rival-log").forEach(row=>row.remove());
      window.DCRival.paint(current,true);
      paintMobile();
    }
    select(panel==="field" ? "hand" : panel);
  });
  async function chooseHero(level,api) {
    const road=window.DCRoad;
    window.DCDuel.place("#hero-select .pick-bottom");
    const pick=await window.DCHeroes.choose({
      catalog:api.state.catalog, initial:road.read("dc-favourite-hero")||level.hero,
      restart:!!road.resume(level.index),
      opponent:"第 "+(1+level.index)+" 關　/　"+level.name+" · "+level.heroName
    });
    window.DCDuel.place("#live-seats-config");
    if(pick)road.store("dc-favourite-hero",pick);
    else location.replace("./index.html");
    return pick;
  }
  window.DCPocket = {render,chooseHero,confirmTurn};
})();
