(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  if(location.port==="8090")document.body.classList.add("phone-only");
  const compact = matchMedia("(max-width: 900px)");
  const root = document.body;
  const tabs = $("pocket-tabs");
  const sheet = $("card-sheet");
  const panels = ["hand","shop","foes"];
  let panel = "hand", session, current;
  function select(key, scroll = false) {
    panel = key;
    if (scroll) {
      $("player-note").hidden = true;
      if (current?.view.currentDecision?.decision_type === "MAIN_PHASE" && !root.classList.contains("lesson") && !current.state.aiQueueActive)
        $("decision-text").textContent = {hand:"點選手牌出招或查看市集",shop:"點選查看效果，確認後購買",foes:"點選棄牌堆查看對手卡牌"}[key];
    }
    root.dataset.pocket = key;
    for (const id of panels) $("pocket-"+id).setAttribute("aria-pressed",String(id === key));
    if (scroll && window.scrollY > 30) $("tabletop-root").scrollIntoView({block:"start",behavior:"instant"});
  }
  for (const key of panels) $("pocket-"+key).onclick = () => select(key,true);
  $("sheet-close").onclick = () => sheet.close();
  sheet.addEventListener("close", () => { $("sheet-go").onclick = null; });
  function inspect(id, api, action, perform) {
    const {state, localizedCardName, localizedCardText, cardImgUrl, localizedActionLabel} = api;
    const c = state.catalog.cards[id];
    if (!c) return;
    $("sheet-scan").src = cardImgUrl(id);
    $("sheet-title").textContent = localizedCardName(id,c.name);
    $("sheet-desc").textContent = localizedCardText(id,c.text);
    $("sheet-stats").textContent = "費用 "+c.cost+"　/　"+(c.vp ?? "★")+" VP";
    const go = $("sheet-go");
    go.hidden = !action;
    if (action) {
      go.textContent = localizedActionLabel(action);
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
    inspect(id,current,action,() => {
      if (board === state.payload) current.handleLiveAction(action.action_idx);
    });
  },true);
  function render(view, api) {
    const {state} = api;
    if (sheet.open) sheet.close();
    current = {...api,view};
    const live = state.mode === "live" && !root.classList.contains("puzzle");
    tabs.hidden = !live;
    if (!live) { delete root.dataset.pocket; return; }
    const player = view.players[state.payload.human_seat];
    const affordable = view.legalActions.filter(a=>a.action_type==="BUY_CARD").length;
    $("pocket-hand").textContent = "手牌 "+(player.hand?.length??0);
    $("pocket-shop").textContent = affordable ? "可買 "+affordable : "市集";
    $("pocket-foes").textContent = "對手 "+(view.players.length-1);
    const wasAI = root.classList.contains("watch-foes");
    root.classList.toggle("watch-foes",state.aiQueueActive);
    if (session !== state.liveId || (wasAI && !state.aiQueueActive)) panel="hand";
    session = state.liveId;
    if (root.classList.contains("lesson")) {
      if ($("board-center").querySelector(".target-guide")) panel="shop";
      else if ($("self-panel").querySelector(".target-guide")) panel="hand";
    }
    if (view.currentDecision?.decision_type === "MAIN_PHASE" && !state.aiQueueActive &&
        state.prevStateSnapshot?.players[player.player_id]?.hand?.length && !player.hand?.length && affordable) panel="shop";
    if (compact.matches && state.aiQueueActive && player.hand?.length && !wasAI) panel="hand";
    select(panel);
    if (compact.matches && !view.gameOver && !state.aiQueueActive && view.currentDecision?.decision_type === "MAIN_PHASE" && !root.classList.contains("lesson")) {
      $("decision-text").textContent = panel==="shop" ? "點選查看效果，確認後購買" :
        affordable ? "可前往市集購買卡牌" : "點選手牌出招或查看市集";
    }
  }
  compact.addEventListener("change",()=>{ if (sheet.open) sheet.close(); });
  async function chooseHero(level,api) {
    const road=window.DCRoad;
    const pick=await window.DCHeroes.choose({
      catalog:api.state.catalog, initial:road.read("dc-favourite-hero")||level.hero,
      restart:!!road.resume(level.index),
      opponent:"第 "+(1+level.index)+" 關　/　"+level.name+" · "+level.heroName
    });
    if(pick)road.store("dc-favourite-hero",pick);
    else location.replace("./index.html");
    return pick;
  }
  window.DCPocket = {render,chooseHero};
})();
