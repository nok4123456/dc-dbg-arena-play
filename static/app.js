(() => {
  "use strict";

  const state = {
    catalog: null,
    mode: null, // "replay" | "live"
    sessionId: null,
    liveId: null,
    step: 0,
    totalSteps: 0,
    viewMode: "god", // "god" | "player:0" | "player:1"
    animSpeed: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1,
    aiFinal: null,
    pendingDelay: null,
    drag: null,
    lang: localStorage.getItem("dc_dbg_lang") || "zh-TW",
    payload: null,
    playTimer: null,
    aiAnimToken: 0,
    aiQueueActive: false,
    liveActionInFlight: false,
    seekSeq: 0,
    seekDebounceTimer: null,
    toastTimer: null,
    prevStateSnapshot: null,
  };

  const $ = (id) => document.getElementById(id);
  const I18n = () => window.DCI18n;
  const T = (key) => (I18n() ? I18n().t(key, state.lang) : key);

  function showToast(msg, kind = "error", ms = 5000) {
    const el = $("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.className = `toast-banner ${kind === "info" ? "info" : ""}`;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.classList.add("hidden");
    }, ms);
  }

  const api = window.arenaRequest;

  function cardImgUrl(cardId) {
    return (
      state.catalog?.image_manifest?.cards?.[cardId] ||
      `./static/card_images/${cardId}.jpg`
    );
  }

  function heroImgUrl(heroId) {
    return (
      state.catalog?.image_manifest?.heroes?.[heroId] ||
      `./static/card_images/hero_${heroId}.jpg`
    );
  }

  function localizedCardName(cardId, fallback) {
    return I18n() ? I18n().cardName(cardId, fallback, state.lang) : fallback || cardId;
  }

  function localizedCardText(cardId, fallback) {
    return I18n() ? I18n().cardText(cardId, fallback, state.lang) : fallback || "";
  }

  function localizedHeroName(heroId) {
    const raw = state.catalog?.heroes?.[heroId]?.name || heroId;
    return I18n() ? I18n().heroName(heroId, raw, state.lang) : raw;
  }

  function localizedHeroText(heroId) {
    const raw = state.catalog?.heroes?.[heroId]?.ability_text || "";
    return I18n() ? I18n().heroText(heroId, raw, state.lang) : raw;
  }

  function localizedActionLabel(action) {
    return I18n()
      ? I18n().translateActionLabel(action, state.catalog, state.lang)
      : action?.label || "";
  }

  const DEFAULT_HERO_ROTATION = [
    "batman",
    "superman",
    "wonder_woman",
    "the_flash",
    "green_lantern",
  ];
  const DEFAULT_BOT_ROTATION = ["greedy", "synergy", "greedy", "random", "synergy"];

  function applyStaticI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = T(el.dataset.i18n);
    });
    updatePlayerCountLabels();
    populateHeroSelects();
  }

  function updatePlayerCountLabels() {
    const unit = T("players_unit");
    ["live-num-players", "gen-num-players"].forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      Array.from(sel.options).forEach((opt) => {
        opt.textContent = state.lang === "zh-TW" ? `${opt.value} ${unit}` : `${opt.value} ${unit}`;
      });
    });
  }

  function currentViewParams() {
    if (state.viewMode === "god") {
      return { view: "god", viewerId: 0 };
    }
    const parts = state.viewMode.split(":");
    return { view: "player", viewerId: Number(parts[1] || 0) };
  }

  function placePreview(box, anchor) {
    box.classList.remove("hidden");
    const source = anchor?.getBoundingClientRect();
    const toLeft = source && source.left > window.innerWidth / 2;
    box.style.left = toLeft ? "12px" : "auto";
    box.style.right = toLeft ? "auto" : "12px";
  }

  function showZoomPreview(card, anchor) {
    const box = $("card-zoom-preview");
    if (!box || !card || state.drag) return;
    card = { ...state.catalog?.cards?.[card.card_id], ...card };
    const imgUrl = cardImgUrl(card.card_id);
    const cname = localizedCardName(card.card_id, card.name);
    const ctext = localizedCardText(card.card_id, card.text);
    const ctype = I18n()
      ? I18n().cardTypeLabel(card.card_type, state.lang)
      : card.card_type;
    const vpText = card.vp === null ? "* VP" : `${card.vp} VP`;
    box.innerHTML = `
      <img class="zoom-scan-img" src="${imgUrl}" alt="${card.name}" />
      <div class="zoom-info-col">
        <div class="zoom-title">${cname}</div>
        <div class="zoom-subtitle">${card.name} · ${ctype}</div>
        <div class="zoom-badges">
          <span class="pill pill-warn">Cost ${card.cost}</span>
          ${card.power > 0 ? `<span class="pill pill-accent">+${card.power} ${T("power_lbl")}</span>` : ""}
          <span class="pill pill-success">${vpText}</span>
        </div>
        <div class="zoom-text">${ctext}</div>
      </div>
    `;
    placePreview(box, anchor);
  }

  function showHeroZoomPreview(heroId, anchor) {
    const box = $("card-zoom-preview");
    if (!box || !heroId || state.drag) return;
    const hdef = state.catalog?.heroes?.[heroId];
    if (!hdef) return;
    box.innerHTML = `
      <img class="zoom-scan-img hero-wide" src="${heroImgUrl(heroId)}" alt="${hdef.name}" />
      <div class="zoom-info-col">
        <div class="zoom-title">${localizedHeroName(heroId)}</div>
        <div class="zoom-subtitle">${hdef.name} · Super Hero</div>
        <div class="zoom-text">${localizedHeroText(heroId)}</div>
      </div>
    `;
    placePreview(box, anchor);
  }

  function hideZoomPreview() {
    const box = $("card-zoom-preview");
    if (box) box.classList.add("hidden");
  }

  // Only accept drags initiated by a currently legal action on this board.
  function endCardDrag() {
    if (!state.drag) return;
    state.drag.tile.classList.remove("dragging");
    state.drag.target.classList.remove("drop-ready", "drop-over");
    state.drag = null;
  }

  function bindCardAction(el, action) {
    const board = state.payload;
    const activate = () => {
      if (state.payload !== board || state.drag) return;
      hideZoomPreview();
      $("modal-pile").classList.add("hidden");
      handleLiveAction(action.action_idx);
    };
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", localizedActionLabel(action));
    el.tabIndex = 0;
    el.addEventListener("click", activate);
    el.addEventListener("keydown", (e) => {
      if (!e.repeat && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        activate();
      }
    });
    if (!["PLAY_CARD", "BUY_CARD"].includes(action.action_type)) return;
    el.draggable = true;
    el.querySelectorAll("img").forEach((img) => { img.draggable = false; });
    el.addEventListener("dragstart", (e) => {
      const target = action.action_type === "BUY_CARD"
        ? $("self-panel")
        : $("self-panel").querySelector('[data-anchor-id^="played-"]');
      if (!target || state.liveActionInFlight || board !== state.payload) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", localizedActionLabel(action));
      state.drag = { tile: el, target, activate };
      hideZoomPreview();
      target.classList.add("drop-ready");
      el.classList.add("dragging");
    });
    el.addEventListener("dragend", endCardDrag);
  }

  function formatCardTile(
    card,
    { evalScore = null, clickableAction = null, compact = false, dealIn = false } = {}
  ) {
    const cdef = state.catalog?.cards?.[card.card_id] || {};
    const cost = card.cost ?? cdef.cost ?? 0;
    const power = card.power ?? cdef.power ?? 0;
    const vp = card.vp !== undefined ? card.vp : cdef.vp;
    const isDefense = Boolean(card.is_defense ?? cdef.is_defense);
    const isAttack = Boolean(card.is_attack ?? cdef.is_attack);
    const cname = localizedCardName(card.card_id, card.name || cdef.name || card.card_id);
    const ctext = localizedCardText(card.card_id, card.text || cdef.text || "");
    const ctype = I18n()
      ? I18n().cardTypeLabel(card.card_type, state.lang)
      : card.card_type;

    const el = document.createElement("div");
    el.className = `card-tile type-${card.card_type}${compact ? " compact" : ""}${clickableAction ? " clickable" : ""}${dealIn ? " deal-in" : ""}`;
    el.dataset.instanceId = String(card.instance_id);
    el.dataset.cardId = card.card_id;

    // Top cropped original artwork window
    const artWin = document.createElement("div");
    artWin.className = "card-art-window";

    const img = document.createElement("img");
    img.className = "real-card-img";
    img.src = cardImgUrl(card.card_id);
    img.alt = card.name || cname;
    img.loading = "eager";
    artWin.appendChild(img);

    const costOrb = document.createElement("span");
    costOrb.className = "card-cost-orb";
    costOrb.textContent = String(cost);
    artWin.appendChild(costOrb);

    const typePill = document.createElement("span");
    typePill.className = "card-type-pill";
    typePill.textContent = ctype;
    artWin.appendChild(typePill);

    if (evalScore !== null && evalScore !== undefined) {
      const badge = document.createElement("span");
      badge.className = "eval-badge";
      badge.textContent = `EV ${Number(evalScore).toFixed(1)}`;
      artWin.appendChild(badge);
    }

    if (card.zone === "ONGOING") {
      const chip = document.createElement("span");
      chip.className = `card-status-chip${card.used_this_turn ? " used" : ""}`;
      chip.textContent = card.used_this_turn ? "USED" : "READY";
      artWin.appendChild(chip);
    }

    el.appendChild(artWin);

    // Bottom card text & stats frame
    const body = document.createElement("div");
    body.className = "card-body";

    const titleLine = document.createElement("div");
    titleLine.className = "card-title-line";
    titleLine.textContent = cname;
    body.appendChild(titleLine);

    if (ctext) {
      const desc = document.createElement("div");
      desc.className = "card-desc";
      desc.textContent = ctext;
      body.appendChild(desc);
    }

    const footer = document.createElement("div");
    footer.className = "card-footer-stats";

    if (power > 0) {
      const pwrBadge = document.createElement("span");
      pwrBadge.className = "stat-badge badge-pwr";
      pwrBadge.textContent = `+${power} ${T("power_lbl")}`;
      footer.appendChild(pwrBadge);
    }
    if (isAttack) {
      const atkBadge = document.createElement("span");
      atkBadge.className = "stat-badge badge-atk";
      atkBadge.textContent = "ATK";
      footer.appendChild(atkBadge);
    }
    if (isDefense) {
      const defBadge = document.createElement("span");
      defBadge.className = "stat-badge badge-def";
      defBadge.textContent = "DEF";
      footer.appendChild(defBadge);
    }

    const vpBadge = document.createElement("span");
    vpBadge.className = "stat-badge badge-vp";
    vpBadge.textContent = vp === null || vp === undefined ? "* VP" : `${vp} VP`;
    footer.appendChild(vpBadge);

    body.appendChild(footer);
    el.appendChild(body);

    el.addEventListener("mouseenter", () => showZoomPreview(card, el));
    el.addEventListener("mouseleave", hideZoomPreview);
    el.addEventListener("focus", () => showZoomPreview(card, el));
    el.addEventListener("blur", hideZoomPreview);
    if (clickableAction) bindCardAction(el, clickableAction);
    return el;
  }

  function openPileModal(title, cards, clickableMap = new Map()) {
    $("modal-pile-title").textContent = title;
    const body = $("modal-pile-body");
    body.innerHTML = "";
    if (!cards.length) {
      body.innerHTML = `<span class="muted-text">${T("empty_pile")}</span>`;
    } else {
      cards.forEach((c) => {
        const act = clickableMap.get(c.instance_id) || null;
        body.appendChild(formatCardTile(c, { clickableAction: act }));
      });
    }
    $("modal-pile").classList.remove("hidden");
  }

  function openDeckCompModal(title, comp) {
    $("modal-pile-title").textContent = title;
    const body = $("modal-pile-body");
    body.innerHTML = "";
    const entries = Object.entries(comp || {});
    if (!entries.length) {
      body.innerHTML = `<span class="muted-text">${T("empty_deck")}</span>`;
    } else {
      entries.forEach(([cid, qty]) => {
        const cdef = state.catalog?.cards?.[cid];
        const cname = localizedCardName(cid, cdef ? cdef.name : cid);
        const row = document.createElement("div");
        row.className = "file-row";
        row.style.width = "100%";
        row.innerHTML = `<span>${cname}</span><span class="pill">× ${qty}</span>`;
        body.appendChild(row);
      });
    }
    $("modal-pile").classList.remove("hidden");
  }

  function buildNormalizedView(payload) {
    const rawState = payload.state;
    if (rawState.view_mode === "god") {
      return {
        viewMode: "god",
        step: rawState.step,
        turnNumber: rawState.turn_number,
        phase: rawState.phase,
        activePlayerId: rawState.active_player_id,
        currentActorId: rawState.current_actor_id,
        gameOver: rawState.game_over,
        winners: rawState.winners || [],
        scores: rawState.scores || {},
        stateHash: rawState.state_hash,
        currentDecision: rawState.current_decision,
        lineUp: rawState.line_up || [],
        mainDeckCount: rawState.main_deck_count,
        kickCount: rawState.kick_stack_count,
        weaknessCount: rawState.weakness_stack_count,
        svCount: rawState.super_villain_stack_count,
        currentSV: rawState.current_super_villain,
        destroyedPile: rawState.destroyed_pile || [],
        players: rawState.players,
        recentEvents: rawState.recent_events || [],
        legalActions: rawState.legal_actions || [],
      };
    }

    const obs = rawState.obs;
    const sp = obs.self_player;
    const playersById = [];
    playersById[sp.player_id] = { ...sp, isSelf: true };
    (obs.opponents || []).forEach((opp) => {
      playersById[opp.player_id] = { ...opp, isSelf: false };
    });
    return {
      viewMode: "player",
      viewerId: rawState.viewer_id,
      step: obs.step,
      turnNumber: obs.turn_number,
      phase: obs.phase,
      activePlayerId: obs.active_player_id,
      currentActorId: rawState.current_actor_id,
      gameOver: obs.game_over,
      winners: obs.winners || [],
      scores: rawState.scores || {},
      stateHash: rawState.state_hash,
      currentDecision: obs.current_decision,
      lineUp: obs.line_up || [],
      mainDeckCount: obs.main_deck_count,
      kickCount: obs.kick_stack_count,
      weaknessCount: obs.weakness_stack_count,
      svCount: obs.super_villain_stack_count,
      currentSV: obs.current_super_villain,
      destroyedPile: obs.destroyed_pile || [],
      players: playersById,
      recentEvents: obs.recent_events || [],
      legalActions: rawState.legal_actions || [],
    };
  }

  // The board, pile modal and transient effects can all show the same card.
  // Only measure the board, and use individual card backs for hidden hands.
  function captureBoardRects() {
    const root = $("tabletop-root");
    const instances = new Map();
    root.querySelectorAll("[data-instance-id]").forEach((el) => {
      instances.set(Number(el.dataset.instanceId), el.getBoundingClientRect());
    });
    const anchors = {};
    root.querySelectorAll("[data-anchor-id]").forEach((el) => {
      const key = el.dataset.anchorId;
      const back = el.querySelector(".card-back, .kick-mini-img");
      const compact = el.closest(".opponent-seat-card, #opponent-panel")?.querySelector(".foe-hand");
      const candidates = [back, el, key.startsWith("hand-") && compact];
      for (const candidate of candidates) {
        if (!candidate) continue;
        const rect = candidate.getBoundingClientRect();
        if (rect.width && rect.height) {
          anchors[key] = rect;
          break;
        }
      }
    });
    return { instances, anchors };
  }

  function clearEffects() {
    window.DCScene.clear();
    window.DCFeedback.clear();
    $("fx-layer").querySelectorAll(".fx-ghost-card, .fx-power-pop, .fx-banner").forEach((el) => el.remove());
    $("tabletop-root").classList.remove("fx-shake");
    $("tabletop-root").querySelectorAll(".in-flight").forEach((el) => el.classList.remove("in-flight"));
  }

  function flyCardImage(from, destination, cardId, duration) {
    if (!from?.width || !destination || !cardId) return;
    const tile = destination.matches(".card-tile");
    destination.classList.remove("deal-in");
    const to = destination.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const dx = to.left + to.width / 2 - from.left - from.width / 2;
    const dy = to.top + to.height / 2 - from.top - from.height / 2;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;

    // Translate centres and preserve the scan ratio even when targeting a
    // short discard button. Hide the destination until this single card lands.
    const ghost = document.createElement("div");
    ghost.className = "fx-ghost-card";
    const img = document.createElement("img");
    img.src = cardImgUrl(cardId);
    img.alt = "";
    ghost.appendChild(img);
    const width = Math.min(from.width, from.height * 5 / 7, 155);
    const endWidth = Math.min(to.width, to.height * 5 / 7);
    Object.assign(ghost.style, {
      left: `${from.left + (from.width - width) / 2}px`,
      top: `${from.top + (from.height - width * 1.4) / 2}px`,
      width: `${width}px`, height: `${width * 1.4}px`,
    });
    $("fx-layer").appendChild(ghost);
    if (tile) destination.classList.add("in-flight");
    const motion = ghost.animate([
      { transform: "translate(0, 0) scale(1)" },
      { transform: `translate(${dx}px, ${dy}px) scale(${endWidth / width})`, opacity: tile ? 1 : 0.25 },
    ], { duration, easing: "cubic-bezier(.22,.68,.26,1)" });
    motion.onfinish = motion.oncancel = () => {
      ghost.remove();
      destination.classList.remove("in-flight");
    };
  }

  function extractLocalizedReason(debugInfo) {
    if (!debugInfo) return "";
    if (state.lang === "zh-TW" && debugInfo.reason_zh) {
      return String(debugInfo.reason_zh);
    }
    if (debugInfo.reason) {
      return String(debugInfo.reason);
    }
    return String(debugInfo.reason_zh || "");
  }

  function extractLocalizedFactors(debugInfo) {
    if (!debugInfo) return [];
    if (debugInfo.factors && typeof debugInfo.factors === "object" && !Array.isArray(debugInfo.factors)) {
      return Object.entries(debugInfo.factors).map(([name, value]) => name + " " + String(value));
    }
    const raw =
      state.lang === "zh-TW" && Array.isArray(debugInfo.factors_zh)
        ? debugInfo.factors_zh
        : Array.isArray(debugInfo.factors)
          ? debugInfo.factors
          : [];
    return raw.map((x) => String(x)).filter(Boolean);
  }

  function cardScores(info) {
    const raw = info?.top_evals;
    const entries = Array.isArray(raw)
      ? raw.map(item => [item?.card ?? item?.action ?? item?.card_id, item?.score])
      : Object.entries(raw || {});
    return Object.fromEntries(entries.filter(([key, value]) =>
      typeof key === "string" && value != null && Number.isFinite(Number(value))));
  }

  function showBotSpotlight(anim, debugInfo = null) {
    const spot = $("bot-spotlight");
    if (!spot || !anim) return;
    const why = extractLocalizedReason(debugInfo);
    const whyHtml = why ? '<div class="bot-spotlight-why"></div>' : "";
    const reveal = () => {
      if (why) spot.querySelector(".bot-spotlight-why").textContent = why;
      spot.classList.remove("hidden");
    };

    if (anim.action_type === "END_TURN") {
      spot.innerHTML = `
        <div class="bot-spotlight-meta">
          <div class="bot-spotlight-tag">P${anim.actor_id} AI</div>
          <div class="bot-spotlight-title">${T("bot_end_turn")}</div>
          ${whyHtml}
        </div>
      `;
      reveal();
      return;
    }

    let tag = T("bot_action_prefix");
    if (anim.action_type === "PLAY_CARD") tag = T("bot_play_prefix");
    else if (anim.action_type === "BUY_CARD") {
      tag = anim.source_zone === "SUPER_VILLAIN_STACK" ? T("bot_defeat_prefix") : T("bot_buy_prefix");
    } else if (anim.action_type === "USE_DEFENSE") tag = T("bot_defend_prefix");

    const cname = anim.card_id ? localizedCardName(anim.card_id, anim.card_id) : anim.label;
    const ctext = anim.card_id ? localizedCardText(anim.card_id, "") : "";
    const imgHtml = anim.card_id
      ? `<img src="${cardImgUrl(anim.card_id)}" alt="${cname}" />`
      : "";
    spot.innerHTML = `
      ${imgHtml}
      <div class="bot-spotlight-meta">
        <div class="bot-spotlight-tag">P${anim.actor_id} · ${tag}</div>
        <div class="bot-spotlight-title">${cname}</div>
        <div class="bot-spotlight-desc">${ctext}</div>
        ${whyHtml}
      </div>
    `;
    reveal();
  }

  function hideBotSpotlight() {
    $("bot-spotlight")?.classList.add("hidden");
  }

  function spawnPowerPopup(anchorEl, delta) {
    const layer = $("fx-layer");
    if (!layer || !anchorEl || delta <= 0) return;
    const rect = anchorEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pop = document.createElement("div");
    pop.className = "fx-power-pop";
    pop.textContent = `+${delta} ${T("power_lbl")}`;
    pop.style.left = `${rect.left + rect.width / 2}px`;
    pop.style.top = `${rect.top}px`;
    layer.appendChild(pop);
    setTimeout(() => pop.remove(), 1000);
  }

  function spawnBanner(text, variant = "atk") {
    const layer = $("fx-layer");
    if (!layer) return;
    const banner = document.createElement("div");
    banner.className = `fx-banner ${variant}`;
    banner.textContent = text;
    layer.appendChild(banner);
    setTimeout(() => banner.remove(), 1350);
  }

  function triggerShake() {
    const root = $("tabletop-root");
    if (!root) return;
    root.classList.remove("fx-shake");
    void root.offsetWidth;
    root.classList.add("fx-shake");
  }

  // The viewer cannot see an opponent's legal hand actions.
  // Use only the public movement that actually occurred on this step.
  function publicMotion(before, after, step) {
    if (!step) return null;
    const actor = step.actor_id;
    const prior = before.players[actor];
    const player = after.players[actor];
    const motion = (card, action_type, source_zone) => ({
      actor_id: actor, card_id: card.card_id, card_instance_id: card.instance_id,
      action_type, source_zone,
    });
    const added = (old, now) => now.find(c => !old.some(p => p.instance_id === c.instance_id));
    if (step.decision_type === "MAIN_PHASE") {
      const card = added([...prior.played, ...prior.ongoing], [...player.played, ...player.ongoing]);
      if (card) return motion(card, "PLAY_CARD", "HAND");
      if (step.action_label.startsWith("Buy ") || step.action_label.startsWith("Defeat ")) {
        const purchase = [...after.recentEvents].reverse().find(e =>
          e.event_type === "ON_CARD_BOUGHT" && e.player_id === actor);
        if (purchase) return motion({card_id: purchase.card_id, instance_id: purchase.card_instance_id},
          "BUY_CARD", purchase.source_zone);
      }
    } else if (step.decision_type === "CHOOSE_DEFENSE") {
      const discarded = added(prior.discard, player.discard);
      if (discarded?.is_defense) return motion(discarded, "USE_DEFENSE", "HAND");
    }
    return null;
  }

  function runAnimationsAfterRender(prevSnap, prevView, newView, action = null) {
    if (!prevSnap) return;
    const flightMs = state.animSpeed === 2 ? 200 : 340;
    if (action?.card_id) {
      const pid = action.actor_id;
      const cid = action.card_instance_id;
      const anchor = action.source_zone === "KICK_STACK" ? "kick-stack" : `hand-${pid}`;
      const from = prevSnap.instances.get(cid) || prevSnap.anchors[anchor];
      const root = $("tabletop-root");
      let destination = root.querySelector(`[data-instance-id="${cid}"]`);
      if (!destination && ["BUY_CARD", "USE_DEFENSE"].includes(action.action_type)) {
        const discarded = newView.players[pid]?.discard?.some(c => c.instance_id === cid);
        // Reveal-only defenses stay in hand, even when that hand is hidden.
        if (discarded || action.action_type === "BUY_CARD") {
          const zone = discarded ? "discard" : "deck";
          destination = root.querySelector('[data-anchor-id="' + zone + '-' + pid + '"]');
        }
      }
      if (["PLAY_CARD", "BUY_CARD", "USE_DEFENSE"].includes(action.action_type)) {
        if (from?.width && !destination?.getBoundingClientRect().width && state.mode==="live") {
          destination = $(pid===state.payload.human_seat ? "pocket-hand":"pocket-foes");
        }
        flyCardImage(from, destination, action.card_id, flightMs);
      }
    }

    // 2. Power gain popups
    if (prevView && prevView.players && newView.players) {
      newView.players.forEach((p, pid) => {
        const oldP = prevView.players[pid];
        if (oldP && p.power > oldP.power) {
          const pwrEl = document.querySelector(`[data-power-pid="${pid}"]`);
          spawnPowerPopup(pwrEl, p.power - oldP.power);
        }
      });
    }

    // 3. Event banners
    if (prevView && newView.recentEvents && prevView.recentEvents) {
      const previous = new Set(prevView.recentEvents.map(event => JSON.stringify(event)));
      const newEv = [...newView.recentEvents].reverse().find(event =>
        ["ON_ATTACK_DECLARED", "ON_DEFENSE_USED"].includes(event.event_type) &&
        !previous.has(JSON.stringify(event))
      );
      if (newEv) {
        if (newEv.event_type === "ON_ATTACK_DECLARED") {
          spawnBanner(T("banner_attack"), "atk");
          triggerShake();
        } else if (newEv.event_type === "ON_DEFENSE_USED") {
          spawnBanner(T("banner_defense"), "def");
        }
      }
      if (!newEv && prevView.svCount > newView.svCount) {
        spawnBanner(T("banner_sv_defeated"), "sv");
      }
    }
  }

  function renderPlayerZone(container, player, { view, legalByInstance, prevIds }) {
    container.innerHTML = "";
    if (!player) return;

    const isActiveTurn = player.player_id === view.activePlayerId;
    const isActing = player.player_id === view.currentActorId;
    const score =
      view.scores && view.scores[player.player_id] !== undefined
        ? view.scores[player.player_id]
        : null;

    const header = document.createElement("div");
    header.className = "player-header";

    const title = document.createElement("div");
    title.className = "player-title";
    const portraitWrap = document.createElement("div");
    portraitWrap.className = "hero-portrait-thumb";
    portraitWrap.innerHTML = `<img src="${heroImgUrl(player.hero_id)}" alt="${player.hero_id}" />`;
    portraitWrap.addEventListener("mouseenter", () => showHeroZoomPreview(player.hero_id, portraitWrap));
    portraitWrap.addEventListener("mouseleave", hideZoomPreview);

    const pPill = document.createElement("span");
    pPill.className = `pill ${isActiveTurn ? "pill-accent" : "pill-muted"}`;
    let label = window.DCRoad.stages.find(s => s.bot === "contestant:" + player.name)?.name || player.name;
    if (state.mode === "live") {
      const botId = state.payload.seat_bot_types?.[player.player_id];
      const entry = Object.entries(cupEntrants).find(([, id]) => id === botId);
      const representative = window.DCRoad.stages.find(s => s.bot === botId);
      if (player.player_id === state.payload.human_seat) label = state.lang === "zh-TW" ? "你" : "You";
      else if (representative) label = representative.name;
      else if (entry) label = entry[0] + "（上屆）";
      else if (botId && state.payload.branched_from) label = botId;
    }
    if (label === "GPT-6.3 Ultra") label = "GPT-6.3 Astra";
    if (document.body.classList.contains("lesson") && player.player_id !== state.payload.human_seat) label="教學對手";
    pPill.textContent = `P${player.player_id} · ${label}`;

    const hTag = document.createElement("span");
    hTag.className = "hero-tag";
    hTag.textContent = localizedHeroName(player.hero_id);
    hTag.title = localizedHeroText(player.hero_id);
    hTag.addEventListener("mouseenter", () => showHeroZoomPreview(player.hero_id, hTag));
    hTag.addEventListener("mouseleave", hideZoomPreview);

    title.append(portraitWrap, pPill, hTag);
    if (player.hero_disabled) {
      const dis = document.createElement("span");
      dis.className = "pill pill-danger";
      dis.textContent = T("hero_disabled");
      title.appendChild(dis);
    }
    if (isActing) {
      const act = document.createElement("span");
      act.className = "pill pill-warn";
      act.textContent = T("acting_badge");
      title.appendChild(act);
    }

    const stats = document.createElement("div");
    stats.className = "player-stats";
    stats.innerHTML = `
      <span class="pill pill-accent" data-power-pid="${player.player_id}">${T("power_lbl")}: ${player.power}${player.power_multiplier > 1 ? ` (×${player.power_multiplier})` : ""}</span>
      <span class="pill">${T("sv_defeated_lbl")}: ${player.super_villains_defeated}</span>
      ${score !== null ? `<span class="pill pill-success">VP: ${score}</span>` : ""}
    `;

    const btnDeck = document.createElement("button");
    btnDeck.className = "btn btn-sm";
    btnDeck.dataset.anchorId = `deck-${player.player_id}`;
    btnDeck.textContent = `${T("deck_btn")} (${player.deck_count})`;
    if (player.deck_composition) {
      btnDeck.addEventListener("click", () =>
        openDeckCompModal(
          `P${player.player_id} ${T("deck_comp_title")} (${player.deck_count})`,
          player.deck_composition
        )
      );
    } else {
      btnDeck.disabled = true;
    }

    const btnDisc = document.createElement("button");
    btnDisc.className = "btn btn-sm";
    btnDisc.dataset.anchorId = `discard-${player.player_id}`;
    btnDisc.textContent = `${T("discard_btn")} (${(player.discard || []).length})`;
    btnDisc.addEventListener("click", () =>
      openPileModal(`P${player.player_id} ${T("discard_btn")}`, player.discard || [], legalByInstance)
    );

    stats.append(btnDeck, btnDisc);
    header.append(title, stats);
    container.appendChild(header);

    const subgrid = document.createElement("div");
    subgrid.className = "zone-subgrid";

    // Ongoing & Played row (always present with anchor so flying cards have a target!)
    const hasTableCards =
      (player.ongoing || []).length ||
      (player.played || []).length ||
      (player.under_hero || []).length;
    const tableRow = document.createElement("div");
    tableRow.className = "zone-row-block";
    tableRow.dataset.anchorId = `played-${player.player_id}`;
    const myLiveSeat = state.mode === "live" && player.player_id === state.payload.human_seat;
    if (hasTableCards || myLiveSeat) {
      tableRow.innerHTML = `<div class="zone-header"><span>${T("zone_table")}</span></div>`;
      const row = document.createElement("div");
      row.className = "card-row";
      (player.ongoing || []).forEach((c) =>
        row.appendChild(
          formatCardTile(c, {
            compact: true,
            clickableAction: legalByInstance.get(c.instance_id) || null,
          })
        )
      );
      (player.played || []).forEach((c) =>
        row.appendChild(
          formatCardTile(c, {
            compact: true,
            clickableAction: legalByInstance.get(c.instance_id) || null,
            dealIn: prevIds && !prevIds.has(c.instance_id),
          })
        )
      );
      (player.under_hero || []).forEach((c) => {
        if (view.viewMode === "god" || player.player_id === view.viewerId) {
          row.appendChild(
            formatCardTile(c, {
              compact: true,
              clickableAction: legalByInstance.get(c.instance_id) || null,
            })
          );
        } else {
          const back = document.createElement("div");
          back.className = "card-back";
          back.textContent = T("under_hero_back");
          row.appendChild(back);
        }
      });
      if (myLiveSeat && player.hand?.length && !view.gameOver && !state.aiQueueActive && view.currentDecision?.decision_type === "MAIN_PHASE") {
        const hint = document.createElement("div");
        hint.className = "drop-hint";
        hint.textContent = T("drag_play_hint");
        row.prepend(hint);
      }
      tableRow.appendChild(row);
    }
    subgrid.appendChild(tableRow);

    // Hand row
    const handBlock = document.createElement("div");
    handBlock.className = "zone-row-block";
    handBlock.dataset.anchorId = `hand-${player.player_id}`;
    const handCount = player.hand ? player.hand.length : player.hand_count;
    handBlock.innerHTML = `<div class="zone-header"><span>${T("zone_hand")} (${handCount})</span></div>`;
    const handRow = document.createElement("div");
    handRow.className = "card-row";
    if (player.hand) {
      player.hand.forEach((c) => {
        const act = legalByInstance.get(c.instance_id) || null;
        handRow.appendChild(
          formatCardTile(c, {
            clickableAction: act,
            dealIn: prevIds && !prevIds.has(c.instance_id),
          })
        );
      });
    } else {
      for (let i = 0; i < (player.hand_count || 0); i++) {
        const back = document.createElement("div");
        back.className = "card-back";
        back.innerHTML = `<span>DC</span><span>${T("card_back_lbl")}</span>`;
        handRow.appendChild(back);
      }
    }
    handBlock.appendChild(handRow);
    subgrid.appendChild(handBlock);
    container.appendChild(subgrid);
  }

  function renderBoardCenter(view, legalByInstance, debugInfo, prevIds) {
    const stacks = $("stacks-column");
    stacks.innerHTML = "";

    // Super-Villain stack box
    const svBox = document.createElement("div");
    const svAction = view.currentSV ? legalByInstance.get(view.currentSV.instance_id) : null;
    svBox.className = `stack-box sv-box${svAction ? " clickable" : ""}`;
    if (view.currentSV) {
      svBox.dataset.instanceId = String(view.currentSV.instance_id);
      svBox.dataset.cardId = view.currentSV.card_id;
      const svDef = state.catalog?.cards?.[view.currentSV.card_id] || {};
      const svCost = view.currentSV.cost ?? svDef.cost ?? 0;
      const svVp = view.currentSV.vp !== undefined ? view.currentSV.vp : svDef.vp;
      const svName = localizedCardName(view.currentSV.card_id, view.currentSV.name || svDef.name || "");
      const svText = localizedCardText(view.currentSV.card_id, view.currentSV.text || svDef.text || "");
      const svType = I18n()
        ? I18n().cardTypeLabel(view.currentSV.card_type || "SUPER_VILLAIN", state.lang)
        : "SUPER_VILLAIN";

      svBox.innerHTML = "";
      const hdr = document.createElement("div");
      hdr.className = "zone-header";
      hdr.style.width = "100%";
      hdr.innerHTML = `<span>${T("sv_remaining")} ${view.svCount})</span><span>Cost ${svCost} · ${svVp} VP</span>`;
      svBox.appendChild(hdr);

      const artCrop = document.createElement("div");
      artCrop.className = "sv-art-crop";
      const svImg = document.createElement("img");
      svImg.src = cardImgUrl(view.currentSV.card_id);
      svImg.alt = view.currentSV.name || svName;
      artCrop.appendChild(svImg);

      const svCostOrb = document.createElement("span");
      svCostOrb.className = "card-cost-orb";
      svCostOrb.textContent = String(svCost);
      artCrop.appendChild(svCostOrb);

      const svTypePill = document.createElement("span");
      svTypePill.className = "card-type-pill";
      svTypePill.textContent = svType;
      artCrop.appendChild(svTypePill);
      svBox.appendChild(artCrop);

      const svInfo = document.createElement("div");
      svInfo.className = "sv-info-box";
      const svTitle = document.createElement("div");
      svTitle.className = "sv-title";
      svTitle.textContent = svName;
      svInfo.appendChild(svTitle);

      if (svText) {
        const svDesc = document.createElement("div");
        svDesc.className = "sv-desc";
        svDesc.textContent = svText;
        svInfo.appendChild(svDesc);
      }

      const svBadges = document.createElement("div");
      svBadges.className = "sv-badges";
      const vpSpan = document.createElement("span");
      vpSpan.className = "stat-badge badge-vp";
      vpSpan.textContent = svVp === null || svVp === undefined ? "* VP" : `${svVp} VP`;
      svBadges.appendChild(vpSpan);
      svInfo.appendChild(svBadges);
      svBox.appendChild(svInfo);
      svBox.addEventListener("mouseenter", () => showZoomPreview(view.currentSV, svBox));
      svBox.addEventListener("mouseleave", hideZoomPreview);
      if (svAction) bindCardAction(svBox, svAction);
    } else if (view.svCount > 0) {
      svBox.innerHTML = `
        <div class="zone-header" style="width:100%"><span>${T("sv_remaining")} ${view.svCount})</span><span class="pill pill-warn">${T("sv_unrevealed")}</span></div>
        <div class="sv-mystery-back">${T("sv_unrevealed_hint")}</div>
      `;
    } else {
      svBox.innerHTML = `<div class="zone-header"><span>${T("sv_empty")}</span></div>`;
    }
    stacks.appendChild(svBox);

    // Kick Stack
    const kickAction = state.mode === "live" && !state.aiQueueActive && view.legalActions.find(
      (a) => a.action_type === "BUY_CARD" && a.source_zone === "KICK_STACK"
    );
    const kickBox = document.createElement("div");
    kickBox.className = `stack-box${kickAction ? " clickable" : ""}`;
    kickBox.dataset.anchorId = "kick-stack";
    kickBox.innerHTML = `
      <div class="zone-header"><span>${T("kick_title")}</span><span>${T("kick_pwr")}</span></div>
      <div class="kick-thumb-row">
        <img class="kick-mini-img" src="${cardImgUrl("kick")}" alt="Kick" />
        <div class="card-name">${T("remaining_prefix")} ${view.kickCount} ${T("unit_cards")}</div>
      </div>
    `;
    const kickDef = state.catalog?.cards?.kick;
    if (kickDef) {
      kickBox.addEventListener("mouseenter", () => showZoomPreview(kickDef, kickBox));
      kickBox.addEventListener("mouseleave", hideZoomPreview);
    }
    if (kickAction) bindCardAction(kickBox, kickAction);
    stacks.appendChild(kickBox);

    // Main Deck & Weakness
    const mainBox = document.createElement("div");
    mainBox.className = "stack-box";
    mainBox.innerHTML = `
      <div class="zone-header"><span>${T("main_weak_title")}</span></div>
      <div class="card-name">Main: ${view.mainDeckCount}<br/>Weak: ${view.weaknessCount}</div>
    `;
    stacks.appendChild(mainBox);

    const destBox = document.createElement("button");
    destBox.type = "button";
    destBox.className = "stack-box clickable";
    destBox.style.gridColumn = "span 2";
    destBox.innerHTML = `
      <div class="zone-header"><span>${T("destroyed_title")}</span><span>${T("click_inspect")}</span></div>
      <div class="card-name">${T("total_prefix")} ${view.destroyedPile.length} ${T("unit_cards")}</div>
    `;
    destBox.addEventListener("click", () =>
      openPileModal(T("destroyed_title"), view.destroyedPile)
    );
    stacks.appendChild(destBox);

    // Line-Up Grid with AI top_evals overlay
    if (state.lang === "zh-TW") {
      $("lineup-hint").textContent = document.body.classList.contains("puzzle") ?
        "睇 A / B 標記，再揀你嘅打法" : state.mode==="live" ? "移到牌上睇詳情" : "移到牌上睇詳情";
    }
    const grid = $("lineup-grid");
    grid.innerHTML = "";
    const topEvals = cardScores(debugInfo);
    view.lineUp.forEach((c) => {
      const act = legalByInstance.get(c.instance_id) || null;
      const ev =
        topEvals[c.card_id] !== undefined
          ? topEvals[c.card_id]
          : topEvals[c.name] !== undefined
            ? topEvals[c.name]
            : null;
      grid.appendChild(
        formatCardTile(c, {
          evalScore: ev,
          clickableAction: act,
          dealIn: prevIds && !prevIds.has(c.instance_id),
        })
      );
    });
  }

  const sceneApi = {state, cardImgUrl, heroImgUrl, localizedHeroName, localizedHeroText,
    localizedCardName, localizedCardText, localizedActionLabel, handleLiveAction};

  function renderDecisionBar(view) {
    window.DCChoices.reset();
    const bar = $("decision-bar");
    const promptEl = $("decision-text");
    const badgeEl = $("decision-badge");
    const actionsEl = $("decision-actions");
    actionsEl.innerHTML = "";

    if (view.gameOver) {
      bar.classList.remove("hidden");
      badgeEl.textContent = T("game_over");
      if (state.mode === "live") {
        const zh = state.lang === "zh-TW";
        const mine = state.payload.human_seat;
        const won = view.winners.includes(mine);
        badgeEl.textContent = won
          ? (view.winners.length > 1 ? (zh ? "平手" : "Draw") : (zh ? "你贏了！" : "Victory!"))
          : (zh ? "對局結束" : "Game over");
        const again = document.createElement("button");
        again.className = "btn btn-primary";
        again.textContent = zh ? "再挑戰" : "Play again";
        again.addEventListener("click", () => $("btn-open-new-live").click());
        actionsEl.appendChild(again);
        if (state.activeLineup && !state.payload.branched_from) {
          const retry = document.createElement("button");
          retry.className = "btn";
          retry.textContent = zh ? "同牌序重試" : "Retry seed";
          retry.addEventListener("click", () => {
            const { seed, seat, seats, duel } = state.activeLineup;
            window.DCDuel.select(duel);
            $("live-num-players").value = String(seats.length);
            $("live-seed").value = String(seed);
            renderLiveSeatsConfig();
            $("live-human-seat").value = String(seat);
            renderLiveSeatsConfig();
            document.querySelectorAll("[data-live-hero]").forEach(el => { el.value = seats[el.dataset.liveHero].hero; });
            document.querySelectorAll("[data-live-bot]").forEach(el => { el.value = seats[el.dataset.liveBot].bot; });
            $("btn-start-live").click();
          });
          actionsEl.appendChild(retry);
        }
      }
      const scoresStr = Object.entries(view.scores || {})
        .map(([pid, vp]) => `P${pid}: ${vp} VP`)
        .join(" | ");
      promptEl.textContent = `${T("winner_prefix")}: ${view.winners.map((w) => `P${w}`).join(", ")} (${scoresStr})`;
      return;
    }

    if (!view.currentDecision) {
      bar.classList.add("hidden");
      return;
    }

    bar.classList.remove("hidden");
    badgeEl.textContent = `P${view.currentDecision.actor_id} · ${view.currentDecision.decision_type}`;
    promptEl.textContent = I18n()
      ? I18n().translatePrompt(
          view.currentDecision.prompt,
          view.currentDecision,
          state.catalog,
          state.lang
        )
      : view.currentDecision.prompt || "";
    if (window.DCChoices.render(view, sceneApi)) return;

    if (state.mode === "live" && !state.aiQueueActive && view.legalActions.length) {
      const isMainPhase = view.currentDecision.decision_type === "MAIN_PHASE";
      view.legalActions.forEach((act) => {
        const isOnBoardMainCard =
          isMainPhase &&
          act.card_instance_id !== null &&
          act.card_instance_id !== undefined &&
          ["PLAY_CARD", "BUY_CARD"].includes(act.action_type) &&
          ["HAND", "LINE_UP", "KICK_STACK", "SUPER_VILLAIN_STACK"].includes(act.source_zone);
        if (!isOnBoardMainCard) {
          const btn = document.createElement("button");
          btn.className = `btn btn-sm ${act.action_type === "END_TURN" ? "btn-primary" : ""}`;
          btn.textContent = localizedActionLabel(act);
          if (act.action_type === "END_TURN") btn.classList.add("pass-button");
          btn.addEventListener("click", () => {
            if (act.action_type === "END_TURN" && window.DCPocket.confirmTurn(view, act)) return;
            handleLiveAction(act.action_idx);
          });
          actionsEl.appendChild(btn);
        }
      });
    }
  }

  function renderDebugInspector(debugInfo, stepMeta = null) {
    const reasonEl = $("ai-reason-box");
    const factorsEl = $("ai-factors-row");
    const barsEl = $("ai-eval-bars");
    const summaryEl = $("ai-debug-summary");
    const jsonEl = $("ai-debug-json");

    if (!debugInfo) {
      summaryEl.textContent = T("side_debug_empty");
      reasonEl.textContent = T("why_no_reason");
      reasonEl.classList.add("muted-text");
      factorsEl.innerHTML = "";
      factorsEl.classList.add("hidden");
      barsEl.innerHTML = "";
      barsEl.classList.add("hidden");
      jsonEl.textContent = "{}";
      return;
    }

    const summaryParts = [];
    if (stepMeta) summaryParts.push(`Step #${stepMeta.step} · P${stepMeta.actor_id}`);
    if (debugInfo.policy) summaryParts.push(String(debugInfo.policy));
    if (debugInfo.phase) summaryParts.push(String(debugInfo.phase));
    if (debugInfo.chosen) {
      summaryParts.push(localizedCardName(debugInfo.chosen, debugInfo.chosen));
    }
    if (debugInfo.score !== undefined) summaryParts.push(`EV ${debugInfo.score}`);
    summaryEl.textContent = summaryParts.join(" · ") || "AI";

    const why = extractLocalizedReason(debugInfo);
    if (debugInfo.policy === "human" && !why) {
      reasonEl.textContent = T("why_human_move");
      reasonEl.classList.add("muted-text");
    } else if (why) {
      reasonEl.textContent = why;
      reasonEl.classList.remove("muted-text");
    } else {
      reasonEl.textContent = T("why_no_reason");
      reasonEl.classList.add("muted-text");
    }

    const factors = extractLocalizedFactors(debugInfo);
    factorsEl.innerHTML = "";
    if (factors.length) {
      factors.forEach((f) => {
        const chip = document.createElement("span");
        chip.className = "factor-chip";
        chip.textContent = f;
        factorsEl.appendChild(chip);
      });
      factorsEl.classList.remove("hidden");
    } else {
      factorsEl.classList.add("hidden");
    }

    const evals = Object.entries(cardScores(debugInfo));
    barsEl.innerHTML = "";
    if (evals.length) {
      evals.sort((a, b) => Number(b[1]) - Number(a[1]));
      const maxVal = Math.max(1, ...evals.map(([, v]) => Math.abs(Number(v))));
      const hdr = document.createElement("div");
      hdr.className = "eval-bars-hdr";
      hdr.textContent = T("why_candidates");
      barsEl.appendChild(hdr);
      evals.forEach(([cid, val]) => {
        const num = Number(val);
        const pct = Math.max(8, Math.min(100, Math.round((Math.max(0, num) / maxVal) * 100)));
        const row = document.createElement("div");
        const isChosen = debugInfo.chosen === cid || debugInfo.card === cid;
        row.className = `eval-bar-row${isChosen ? " is-chosen" : ""}`;

        const nm = document.createElement("span");
        nm.className = "eval-bar-name";
        nm.textContent = localizedCardName(cid, cid);

        const track = document.createElement("div");
        track.className = "eval-bar-track";
        const fill = document.createElement("div");
        fill.className = "eval-bar-fill";
        fill.style.width = `${pct}%`;
        track.appendChild(fill);

        const sc = document.createElement("span");
        sc.className = "eval-bar-score";
        sc.textContent = Number.isInteger(num) ? String(num) : num.toFixed(1);

        row.append(nm, track, sc);
        barsEl.appendChild(row);
      });
      barsEl.classList.remove("hidden");
    } else {
      barsEl.classList.add("hidden");
    }

    jsonEl.textContent = JSON.stringify(debugInfo, null, 2);
  }

  function renderSidebar(payload, view, debugInfo) {
    const activeStep =
      state.mode === "replay"
        ? payload.next_step || payload.prev_step || null
        : payload.last_step || null;
    renderDebugInspector(debugInfo, activeStep);

    const evList = $("event-log");
    evList.innerHTML = "";
    [...(view.recentEvents || [])]
      .reverse()
      .slice(0, 12)
      .forEach((ev) => {
        const li = document.createElement("li");
        const cname = ev.card_id ? localizedCardName(ev.card_id, ev.card_id) : "";
        li.textContent = `[${ev.event_type}] P${ev.player_id ?? "-"} ${cname}`;
        evList.appendChild(li);
      });

    const stepList = $("step-log");
    stepList.innerHTML = "";
    const addStepEntry = (h, prefixLabel, isSelectedDefault = false) => {
      const li = document.createElement("li");
      li.className = `step-log-item${isSelectedDefault ? " selected-step" : ""}`;
      const title = document.createElement("div");
      title.textContent = `${prefixLabel} #${h.step}: P${h.actor_id} → ${h.action_label}`;
      li.appendChild(title);
      const why = extractLocalizedReason(h.debug_info);
      if (why) {
        const sub = document.createElement("div");
        sub.className = "step-reason-snippet";
        sub.textContent = why;
        li.appendChild(sub);
      }
      li.addEventListener("click", () => {
        stepList.querySelectorAll(".step-log-item").forEach((n) => n.classList.remove("selected-step"));
        li.classList.add("selected-step");
        renderDebugInspector(h.debug_info || null, h);
      });
      stepList.appendChild(li);
    };

    if (state.mode === "replay") {
      if (payload.next_step) addStepEntry(payload.next_step, "Next", true);
      if (payload.prev_step) addStepEntry(payload.prev_step, "Prev", !payload.next_step);
    } else if (payload.ai_steps_taken?.length) {
      [...payload.ai_steps_taken]
        .reverse()
        .slice(0, 15)
        .forEach((h, idx) => addStepEntry(h, "AI", idx === 0));
    }
  }

  function syncPlayerDependentSelectors(players) {
    const numPlayers = (players || []).filter(Boolean).length;
    if (numPlayers < 2) return;

    const viewSel = $("view-select");
    if (viewSel) {
      const curView = state.viewMode || viewSel.value || "god";
      viewSel.innerHTML = "";
      const godOpt = document.createElement("option");
      godOpt.value = "god";
      godOpt.textContent = T("view_god");
      if (!document.body.matches(".ranked, .lesson, .puzzle")) viewSel.appendChild(godOpt);
      for (let pid = 0; pid < numPlayers; pid++) {
        if (state.mode === "live" && state.payload?.human_seat != null && pid !== state.payload.human_seat) continue;
        const opt = document.createElement("option");
        opt.value = `player:${pid}`;
        opt.textContent = `${T("view_player_prefix")}${pid}${T("view_player_suffix")}`;
        viewSel.appendChild(opt);
      }
      const validVals = new Set(Array.from(viewSel.options).map((o) => o.value));
      viewSel.value = validVals.has(curView) ? curView : "god";
      state.viewMode = viewSel.value;
    }

    const toSel = $("takeover-seat");
    if (toSel) {
      const prev = Number(toSel.value || 0);
      toSel.innerHTML = "";
      for (let pid = 0; pid < numPlayers; pid++) {
        const opt = document.createElement("option");
        opt.value = String(pid);
        opt.textContent = `${T("takeover_seat_prefix")}${pid}`;
        toSel.appendChild(opt);
      }
      toSel.value = String(prev < numPlayers ? prev : 0);
    }
  }

  function render({ animate = true, explicitAnim = null } = {}) {
    const payload = state.payload;
    if (!payload) return;

    endCardDrag();
    hideZoomPreview();
    clearEffects();
    const prevView = state.prevStateSnapshot;
    const view = buildNormalizedView(payload);
    animate = animate && state.animSpeed > 0 && prevView && view.step === prevView.step + 1;
    const prevSnap = animate ? captureBoardRects() : null;
    const scrolls = new Map();
    if (prevView && Math.abs(view.step - prevView.step) <= 1) {
      $("tabletop-root").querySelectorAll("[data-anchor-id] > .card-row").forEach(row => {
        if (row.scrollLeft) scrolls.set(row.parentNode.dataset.anchorId, row.scrollLeft);
      });
    }
    const prevIds = prevSnap?.instances;
    if (animate && state.mode === "replay") {
      const step = payload.prev_step;
      const action = prevView.legalActions[step?.action_idx];
      explicitAnim = action ? { ...action, actor_id: step.actor_id } : publicMotion(prevView, view, step);
    }
    document.body.dataset.mode = state.mode;
    syncPlayerDependentSelectors(view.players);
    const debugInfo = document.body.classList.contains("puzzle") ? null :
      state.mode === "replay"
        ? (payload.next_step || payload.prev_step)?.debug_info || null
        : payload.last_step?.debug_info || null;

    // Header pills
    $("mode-pill").textContent = state.mode === "replay" ? T("mode_replay") : T("mode_live");
    $("mode-pill").className = `pill ${state.mode === "replay" ? "pill-accent" : "pill-success"}`;
    $("branch-pill").classList.toggle("hidden", !payload.branched_from);
    $("btn-save-live").classList.toggle("hidden", state.mode !== "live");
    $("replay-bar").classList.toggle("hidden", state.mode !== "replay");
    $("btn-skip-ai-anim").classList.toggle("hidden", !state.aiQueueActive);

    $("meta-seed").textContent = `Seed: ${payload.seed}`;
    $("meta-turn").textContent = `Turn: ${view.turnNumber}`;
    $("meta-step").textContent =
      state.mode === "replay"
        ? `Step: ${payload.step} / ${payload.total_steps}`
        : `Step: ${view.step}`;
    $("meta-hash").textContent = `Hash: ${String(view.stateHash).slice(0, 10)}`;

    const legalByInstance = new Map();
    if (state.mode === "live" && !state.aiQueueActive) {
      view.legalActions.forEach((act) => {
        if (act.card_instance_id !== null && act.card_instance_id !== undefined) {
          legalByInstance.set(act.card_instance_id, act);
        }
      });
    }

    const numPlayers = view.players.length;
    const bottomPid =
      state.mode === "live"
        ? payload.human_seat
        : view.viewMode === "player"
          ? view.viewerId
          : 0;
    const otherPids = [];
    for (let offset = 1; offset < numPlayers; offset++) {
      otherPids.push((bottomPid + offset) % numPlayers);
    }

    const oppPanel = $("opponent-panel");
    oppPanel.innerHTML = "";
    if (otherPids.length <= 1) {
      renderPlayerZone(oppPanel, view.players[otherPids[0]], {
        view,
        legalByInstance,
        prevIds,
      });
    } else {
      const grid = document.createElement("div");
      grid.className = `opponents-grid multi cols-${otherPids.length}`;
      otherPids.forEach((pid) => {
        const seatCard = document.createElement("div");
        const isActive = pid === view.activePlayerId;
        const isActing = pid === view.currentActorId;
        seatCard.className = `opponent-seat-card${isActive ? " is-active-turn" : ""}${isActing ? " is-acting" : ""}`;
        renderPlayerZone(seatCard, view.players[pid], {
          view,
          legalByInstance,
          prevIds,
        });
        grid.appendChild(seatCard);
      });
      oppPanel.appendChild(grid);
    }

    renderBoardCenter(view, legalByInstance, debugInfo, prevIds);
    renderPlayerZone($("self-panel"), view.players[bottomPid], {
      view,
      legalByInstance,
      prevIds,
    });
    renderDecisionBar(view);
    const quiz = document.body.classList.contains("puzzle");
    if (!quiz) renderSidebar(payload, view, debugInfo);

    if (state.mode === "replay") {
      const total = payload.total_steps;
      $("step-slider").max = String(total);
      $("step-slider").value = String(payload.step);
      $("slider-label").textContent = `${payload.step} / ${total}`;
      $("current-action-badge").textContent = quiz ? "" : payload.next_step
        ? `${T("about_to_run")}: P${payload.next_step.actor_id} ${payload.next_step.action_label}`
        : T("reached_end");

      const turnSel = $("turn-jump-select");
      if (turnSel.dataset.sessionId !== payload.session_id) {
        turnSel.dataset.sessionId = payload.session_id;
        turnSel.innerHTML = "";
        (payload.turn_index || []).forEach((item) => {
          const opt = document.createElement("option");
          opt.value = String(item.start_step);
          opt.textContent = `Turn ${item.turn} (Step ${item.start_step})`;
          turnSel.appendChild(opt);
        });
      }
    }

    window.DCGuide.render(state, view);
    window.DCScene.paint(view, bottomPid, sceneApi);
    window.DCPocket.render(view,sceneApi);
    if (scrolls.size) $("tabletop-root").querySelectorAll("[data-anchor-id] > .card-row").forEach(row => {
      row.scrollLeft = scrolls.get(row.parentNode.dataset.anchorId) || 0;
    });
    if (animate) {
      const revealed = view.currentSV && prevView.currentSV?.instance_id !== view.currentSV.instance_id;
      if (revealed) {
        hideBotSpotlight();
        window.DCScene.arrive(view, sceneApi);
      } else {
        runAnimationsAfterRender(prevSnap, prevView, view, explicitAnim);
      }
    }
    window.DCFeedback.update(prevView,view,explicitAnim,sceneApi,prevView && view.step===prevView.step+1);
    if (state.mode === "live" && !prevView && !state.aiQueueActive) window.DCRecap.track(payload);
    window.DCRecap.settle(view,sceneApi);
    state.prevStateSnapshot = view;
  }

  function waitForAnimation(ms) {
    ms = Math.max(ms, window.DCScene.remaining(),window.DCFeedback.duration());
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        state.pendingDelay = null;
        resolve();
      }, ms);
      state.pendingDelay = () => { clearTimeout(timer); resolve(); };
    });
  }

  function cancelAiAnimation() {
    state.aiAnimToken += 1;
    state.pendingDelay?.();
    state.pendingDelay = null;
    state.aiFinal = null;
    state.aiQueueActive = false;
    clearEffects();
    hideBotSpotlight();
    $("btn-skip-ai-anim")?.classList.add("hidden");
  }

  function finishAiAnimation() {
    const final = state.aiFinal;
    cancelAiAnimation();
    if (final) {
      state.payload = final;
      render({ animate: false });
    }
  }

  async function applyLiveResponseWithAnimations(finalPayload) {
    window.DCRival.prepare(finalPayload,state.prevStateSnapshot);
    window.DCRecap.track(finalPayload);
    window.DCFeedback.planTalk(state.prevStateSnapshot,buildNormalizedView(finalPayload),finalPayload);
    const frames = finalPayload.ai_step_frames || [];
    const hasHumanStep = Boolean(finalPayload.post_human_state);
    cancelAiAnimation();
    if (state.animSpeed === 0 || !frames.length) {
      state.payload = finalPayload;
      if (!state.animSpeed && frames.length && hasHumanStep) {
        const afterHuman=buildNormalizedView({state:finalPayload.post_human_state});
        window.DCFeedback.update(state.prevStateSnapshot,afterHuman,finalPayload.human_anim,sceneApi,true);
      }
      render({ animate: hasHumanStep, explicitAnim: finalPayload.human_anim });
      return;
    }

    const token = state.aiAnimToken;
    state.aiQueueActive = true;
    state.aiFinal = finalPayload;
    if (hasHumanStep) {
      state.payload = {
        ...finalPayload, last_step: null, ai_steps_taken: [],
        state: finalPayload.post_human_state,
      };
      render({ explicitAnim: finalPayload.human_anim });
      await waitForAnimation(state.animSpeed === 2 ? 220 : 380);
    }
    for (let i = 0; i < frames.length; i++) {
      if (token !== state.aiAnimToken) return;
      const frame = frames[i];
      if (frame.anim) showBotSpotlight(frame.anim, frame.step?.debug_info);
      state.payload = {
        ...finalPayload, last_step: frame.step, state: frame.state,
        ai_steps_taken: finalPayload.ai_steps_taken.slice(0, i + 1),
      };
      render({ explicitAnim: frame.anim });
      await waitForAnimation(state.animSpeed === 2 ? 400 : 850);
    }
    if (token === state.aiAnimToken) finishAiAnimation();
  }

  async function refreshCurrentState() {
    if (!state.mode) return;
    finishAiAnimation();
    if (state.mode === "replay") {
      await seekReplayStep(state.step);
      return;
    }
    const seq = ++state.seekSeq;
    const { view } = currentViewParams();
    try {
      const payload = await api(`/api/live/${state.liveId}?view=${view}`);
      if (seq !== state.seekSeq) return;
      window.DCRival.prepare(payload,state.prevStateSnapshot);
      state.payload = payload;
      render({ animate: false });
    } catch (err) {
      if (seq !== state.seekSeq) return;
      if (err.status === 404 && state.mode === "live") {
        showToast(T("err_session_expired"), "error", 6000);
      } else {
        showToast(`${T("err_action_failed")}${err.message}`, "error");
      }
    }
  }

  async function seekReplayStep(targetStep) {
    if (state.mode !== "replay" || !state.sessionId) return;
    const clamped = Math.max(0, Math.min(state.totalSteps, Number(targetStep)));
    if (!Number.isSafeInteger(clamped)) return;
    const seq = ++state.seekSeq;
    state.step = clamped;
    const { view, viewerId } = currentViewParams();
    try {
      const payload = await api(
        `/api/replays/${state.sessionId}/step/${clamped}?view=${view}&viewer_id=${viewerId}`
      );
      if (seq !== state.seekSeq) return;
      state.payload = payload;
      render({ animate: true });
      return true;
    } catch (err) {
      if (seq !== state.seekSeq) return;
      state.step = state.payload.step;
      stopAutoPlay();
      showToast(`${T("err_replay_seek")}${err.message}`, "error");
    }
  }

  function stopAutoPlay() {
    if (state.seekDebounceTimer) clearTimeout(state.seekDebounceTimer);
    state.seekDebounceTimer = null;
    state.skipReplayWait = null;
    if (!state.playTimer) return;
    clearTimeout(state.playTimer);
    state.playTimer = null;
    state.seekSeq++;
    if (state.mode === "replay") state.step = state.payload.step;
    $("btn-play-pause").textContent = T("btn_play");
  }

  function toggleAutoPlay() {
    if (state.playTimer) return stopAutoPlay();
    if (state.mode !== "replay" || state.step >= state.totalSteps) return;
    $("btn-play-pause").textContent = T("btn_pause");
    const schedule = () => {
      const delay = window.DCScene.remaining();
      state.playTimer = setTimeout(advance, Math.max(delay, state.animSpeed === 2 ? 320 : 650));
      state.skipReplayWait = delay ? () => {
        clearTimeout(state.playTimer);
        advance();
      } : null;
    };
    const advance = async () => {
      state.skipReplayWait = null;
      const timer = state.playTimer;
      await seekReplayStep(state.step + 1);
      if (state.playTimer !== timer) return;
      if (state.step >= state.totalSteps) return stopAutoPlay();
      schedule();
    };
    schedule();
  }

  // Invalidate outstanding reads and animations when moving to another game.
  function switchSession() {
    stopAutoPlay();
    finishAiAnimation();
    state.prevStateSnapshot = null;
    state.seekSeq++;
    return state.seekSeq;
  }

  async function handleLiveAction(actionIdx) {
    if (state.mode !== "live" || !state.liveId || state.aiQueueActive || state.liveActionInFlight) {
      return;
    }
    const action = state.prevStateSnapshot?.legalActions.find(a => a.action_idx === actionIdx);
    if (!window.DCGuide.can(action)) {
      showToast("教學中，請先完成提示嗰一步。你亦可以跳過教學。", "info", 2400);
      return;
    }
    const seq = ++state.seekSeq;
    state.liveActionInFlight = true;
    $("view-select").disabled = true;
    const { view } = currentViewParams();
    const liveView = view === "god" ? "god" : "player";
    try {
      const resp = await api(`/api/live/${state.liveId}/action`, {
        method: "POST",
        body: JSON.stringify({ action_idx: actionIdx, view: liveView }),
      });
      if (seq !== state.seekSeq) return;
      $("view-select").disabled = false;
      window.DCRecap.record(state.prevStateSnapshot,action,sceneApi);
      await applyLiveResponseWithAnimations(resp);
    } catch (err) {
      if (seq !== state.seekSeq) return;
      cancelAiAnimation();
      if (err.status === 404) {
        showToast(T("err_session_expired"), "error", 6500);
      } else {
        showToast(`${T("err_action_failed")}${err.message}`, "error");
      }
    } finally {
      state.liveActionInFlight = false;
      $("view-select").disabled = false;
    }
  }

  function createHeroSelectElement(defaultHeroId, dataAttr, pid) {
    const heroes = Object.values(state.catalog?.heroes || {});
    const sel = document.createElement("select");
    sel.dataset[dataAttr] = String(pid);
    heroes.forEach((h) => {
      const opt = document.createElement("option");
      opt.value = h.hero_id;
      opt.textContent = localizedHeroName(h.hero_id);
      if (h.hero_id === defaultHeroId) opt.selected = true;
      sel.appendChild(opt);
    });
    return sel;
  }

  function createBotSelectElement(defaultBotId, dataAttr, pid) {
    const bots = state.catalog?.bots || [
      { id: "synergy", name: "SynergyHeuristicBot" },
      { id: "greedy", name: "GreedyCostBot" },
      { id: "random", name: "RandomBot" },
    ];
    const contestants = state.catalog?.contestants || [];
    const sel = document.createElement("select");
    sel.dataset[dataAttr] = String(pid);
    bots.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = b.name;
      if (b.id === defaultBotId) opt.selected = true;
      sel.appendChild(opt);
    });
    contestants.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = `[LLM] ${c.name}${c.ast_valid ? "" : " (AST ERR)"}`;
      if (c.id === defaultBotId) opt.selected = true;
      sel.appendChild(opt);
    });
    return sel;
  }

  // A cup replay names both seats. Keep the other seat's original policy
  // when branching a duel, while leaving manual bot selection available.
  const cupEntrants = {
    "GPT-6.3 Ultra": "contestant:codex_ultra/final.py",
    "Gemini 4 Neon": "contestant:gemini_4_neon/final.py",
    "Gemini 4 Carbon": "contestant:gemini_4_carbon/final.py",
    "Gemini 4 Hydrogen": "contestant:gemini_4_hydrogen/final.py",
    "DeepSeek Flash": "contestant:deepseek_flash/final.py",
    "DeepSeek V4 Pro": "contestant:deepseek_v4_pro/final.py"
};
  function chooseReplayOpponent() {
    const players = state.payload?.players;
    if (state.mode !== "replay" || players?.length !== 2) return;
    const rival = players[1 - Number($("takeover-seat").value)];
    const id = cupEntrants[rival?.name] || window.DCRoad.stages.find(s=>s.bot==="contestant:"+rival?.name)?.bot;
    if (id && state.catalog.contestants.some(c => c.id === id && c.ast_valid)) {
      $("takeover-bot").value = id;
    }
  }

  function syncTakeoverBotSelect() {
    const sel = $("takeover-bot");
    if (!sel) return;
    const prev = sel.value || "synergy";
    const bots = state.catalog?.bots || [
      { id: "synergy", name: "SynergyHeuristicBot" },
      { id: "greedy", name: "GreedyCostBot" },
      { id: "random", name: "RandomBot" },
    ];
    const contestants = state.catalog?.contestants || [];
    sel.innerHTML = "";
    bots.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = b.name;
      sel.appendChild(opt);
    });
    contestants.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = `[LLM] ${c.name}`;
      sel.appendChild(opt);
    });
    if ([...sel.options].some((o) => o.value === prev)) {
      sel.value = prev;
    }
  }

  function renderLiveSeatsConfig() {
    const n = Number($("live-num-players")?.value || 2);
    const seatSel = $("live-human-seat");
    const container = $("live-seats-config");
    window.DCDuel.show(n===2);
    if (!seatSel || !container) return;

    const prevHumanSeat = Number(seatSel.value || 0);
    seatSel.innerHTML = "";
    for (let pid = 0; pid < n; pid++) {
      const opt = document.createElement("option");
      opt.value = String(pid);
      opt.textContent = `P${pid}`;
      seatSel.appendChild(opt);
    }
    const humanSeat = prevHumanSeat < n ? prevHumanSeat : 0;
    seatSel.value = String(humanSeat);

    const prevHeroes = {};
    const prevBots = {};
    container.querySelectorAll("[data-live-hero]").forEach((s) => {
      prevHeroes[Number(s.dataset.liveHero)] = s.value;
    });
    container.querySelectorAll("[data-live-bot]").forEach((s) => {
      prevBots[Number(s.dataset.liveBot)] = s.value;
    });

    container.innerHTML = "";
    for (let pid = 0; pid < n; pid++) {
      const isHuman = pid === humanSeat;
      const row = document.createElement("div");
      row.className = `seat-row${isHuman ? " is-human" : ""}`;

      const badge = document.createElement("div");
      badge.className = "seat-badge-label";
      badge.innerHTML = `<span class="pill ${isHuman ? "pill-accent" : "pill-muted"}">${T("seat_label")}${pid}</span><span>${isHuman ? T("human_tag") : T("ai_tag")}</span>`;
      row.appendChild(badge);

      const defaultHero = prevHeroes[pid] || DEFAULT_HERO_ROTATION[pid % DEFAULT_HERO_ROTATION.length];
      row.appendChild(createHeroSelectElement(defaultHero, "liveHero", pid));

      if (isHuman) {
        const spacer = document.createElement("span");
        spacer.className = "muted-text";
        spacer.textContent = "Human";
        row.appendChild(spacer);
      } else {
        const defaultBot = prevBots[pid] || DEFAULT_BOT_ROTATION[pid % DEFAULT_BOT_ROTATION.length];
        row.appendChild(createBotSelectElement(defaultBot, "liveBot", pid));
      }
      container.appendChild(row);
    }
  }

  function renderGenSeatsConfig() {
    const n = Number($("gen-num-players")?.value || 2);
    const container = $("gen-seats-config");
    if (!container) return;

    const prevHeroes = {};
    const prevBots = {};
    container.querySelectorAll("[data-gen-hero]").forEach((s) => {
      prevHeroes[Number(s.dataset.genHero)] = s.value;
    });
    container.querySelectorAll("[data-gen-bot]").forEach((s) => {
      prevBots[Number(s.dataset.genBot)] = s.value;
    });

    container.innerHTML = "";
    for (let pid = 0; pid < n; pid++) {
      const row = document.createElement("div");
      row.className = "seat-row";

      const badge = document.createElement("div");
      badge.className = "seat-badge-label";
      badge.innerHTML = `<span class="pill pill-muted">${T("seat_label")}${pid}</span><span>AI</span>`;
      row.appendChild(badge);

      const defaultBot = prevBots[pid] || (pid === 0 ? "synergy" : DEFAULT_BOT_ROTATION[pid % DEFAULT_BOT_ROTATION.length]);
      row.appendChild(createBotSelectElement(defaultBot, "genBot", pid));

      const defaultHero = prevHeroes[pid] || DEFAULT_HERO_ROTATION[pid % DEFAULT_HERO_ROTATION.length];
      row.appendChild(createHeroSelectElement(defaultHero, "genHero", pid));

      container.appendChild(row);
    }
  }

  function populateHeroSelects() {
    renderLiveSeatsConfig();
    renderGenSeatsConfig();
    syncTakeoverBotSelect();
  }

  async function loadReplayByFilename(filename, preview = true) {
    const seq = switchSession();
    const { view, viewerId } = currentViewParams();
    try {
      const load = (viewer_id) => api("/api/replays/load", {
        method: "POST", body: JSON.stringify({ filename, view, viewer_id }),
      });
      let data;
      try {
        data = await load(viewerId);
      } catch (err) {
        if (view !== "player" || !viewerId || !err.message.includes("Invalid viewer_id")) throw err;
        if (seq !== state.seekSeq) return;
        state.viewMode = "player:0";
        data = await load(0);
      }
      if (seq !== state.seekSeq) return;
      state.mode = "replay";
      state.sessionId = data.session_id;
      state.liveId = null;
      state.step = data.step;
      state.totalSteps = data.total_steps;
      state.payload = data;
      if (preview) render({ animate: false });
      chooseReplayOpponent();
      return true;
    } catch (err) {
      if (seq !== state.seekSeq) return;
      showToast(`${T("err_replay_seek")}${err.message}`, "error");
    }
  }

  async function takeOver(step = state.payload?.step) {
    if (state.mode !== "replay" || !state.sessionId) return;
    const seq = switchSession();
    const seat = Number($("takeover-seat").value);
    const bot = $("takeover-bot").value;
    state.viewMode = `player:${seat}`;
    $("view-select").value = state.viewMode;
    try {
      const data = await api(`/api/replays/${state.sessionId}/takeover`, {
        method: "POST",
        body: JSON.stringify({
          step,
          human_seat: seat,
          opponent_bot: bot,
          view: "player",
        }),
      });
      if (seq !== state.seekSeq) return;
      state.mode = "live";
      state.liveId = data.live_id;
      state.sessionId = null;
      await applyLiveResponseWithAnimations(data);
    } catch (err) {
      showToast(`${T("err_action_failed")}${err.message}`, "error");
    }
  }

  function bindEvents() {
    $("takeover-seat").addEventListener("change", chooseReplayOpponent);
    const self = $("self-panel");
    self.addEventListener("dragover", (e) => {
      const target = state.drag?.target;
      if (!target) return;
      const inside = target.contains(e.target);
      target.classList.toggle("drop-over", inside);
      if (inside) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }
    });
    self.addEventListener("dragleave", (e) => {
      if (!state.drag?.target.contains(e.relatedTarget)) state.drag?.target.classList.remove("drop-over");
    });
    self.addEventListener("drop", (e) => {
      const drag = state.drag;
      if (!drag) return;
      e.preventDefault();
      endCardDrag();
      if (drag.target.contains(e.target)) drag.activate();
    });
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => $(btn.dataset.close).classList.add("hidden"));
    });

    $("lang-select").value = state.lang;
    $("lang-select").addEventListener("change", (e) => {
      state.lang = e.target.value;
      localStorage.setItem("dc_dbg_lang", state.lang);
      applyStaticI18n();
      if (state.payload) {
        render({ animate: false });
      }
    });

    $("anim-speed-select").value = String(state.animSpeed);
    document.body.classList.toggle("motion-off", !state.animSpeed);
    $("anim-speed-select").addEventListener("change", (e) => {
      state.animSpeed = Number(e.target.value);
      document.body.classList.toggle("motion-off", !state.animSpeed);
      if (!state.animSpeed) finishAiAnimation();
    });
    $("btn-skip-ai-anim").addEventListener("click", finishAiAnimation);

    $("view-select").addEventListener("change", async (e) => {
      state.viewMode = e.target.value;
      await refreshCurrentState();
    });

    $("btn-open-new-live").addEventListener("click", () =>
      $("modal-new-live").classList.remove("hidden")
    );
    $("btn-open-gen-replay").addEventListener("click", () =>
      $("modal-gen-replay").classList.remove("hidden")
    );

    $("btn-open-load-replay").addEventListener("click", async () => {
      const data = await api("/api/replays");
      const list = $("replay-file-list");
      list.innerHTML = "";
      if (!data.replays.length) {
        list.innerHTML = `<span class="muted-text">${T("no_replays")}</span>`;
      } else {
        data.replays.forEach((r) => {
          const row = document.createElement("div");
          row.className = "file-row";
          row.innerHTML = `<span class="mono">${r.filename}</span>`;
          const btn = document.createElement("button");
          btn.className = "btn btn-sm btn-primary";
          btn.textContent = T("btn_load");
          btn.addEventListener("click", async () => {
            $("modal-load-replay").classList.add("hidden");
            await loadReplayByFilename(r.filename);
          });
          row.appendChild(btn);
          list.appendChild(row);
        });
      }
      $("modal-load-replay").classList.remove("hidden");
    });

    $("live-num-players")?.addEventListener("change", renderLiveSeatsConfig);
    $("live-human-seat")?.addEventListener("change", renderLiveSeatsConfig);
    $("gen-num-players")?.addEventListener("change", renderGenSeatsConfig);

    $("btn-start-live").addEventListener("click", async () => {
      const seq = switchSession();
      const n = Number($("live-num-players")?.value || 2);
      const seat = Number($("live-human-seat").value);
      const seats = [];
      for (let pid = 0; pid < n; pid++) {
        const heroEl = document.querySelector(`[data-live-hero="${pid}"]`);
        const botEl = document.querySelector(`[data-live-bot="${pid}"]`);
        seats.push({
          hero: heroEl ? heroEl.value : DEFAULT_HERO_ROTATION[pid % DEFAULT_HERO_ROTATION.length],
          bot: pid === seat ? null : (botEl ? botEl.value : "greedy"),
        });
      }
      state.viewMode = `player:${seat}`;
      // The live payload determines which seat is visible.
      try {
        const data = await api("/api/live/new", {
          method: "POST",
          body: JSON.stringify({
            seed: Number($("live-seed").value),
            human_seat: seat,
            human_hero: seats[seat].hero,
            duel_mode: n===2 ? window.DCDuel.mode : undefined,
            opponent_bot: seats.find((_, i) => i !== seat)?.bot || "greedy",
            opponent_hero: seats.find((_, i) => i !== seat)?.hero || "superman",
            seats,
            view: "player",
          }),
        });
        if (seq !== state.seekSeq) return;
        $("modal-new-live").classList.add("hidden");
        if (document.body.classList.contains("tools-open")) $("table-menu").click();
        state.activeLineup = {seed: data.seed, seat, seats, duel:window.DCDuel.mode};
        state.mode = "live";
        state.liveId = data.live_id;
        state.sessionId = null;
        await applyLiveResponseWithAnimations(data);
      } catch (err) {
        showToast(`${T("err_action_failed")}${err.message}`, "error");
      }
    });

    $("btn-start-gen-replay").addEventListener("click", async () => {
      const seq = switchSession();
      const n = Number($("gen-num-players")?.value || 2);
      const players = [];
      for (let pid = 0; pid < n; pid++) {
        const botEl = document.querySelector(`[data-gen-bot="${pid}"]`);
        const heroEl = document.querySelector(`[data-gen-hero="${pid}"]`);
        players.push({
          bot: botEl ? botEl.value : "greedy",
          hero: heroEl ? heroEl.value : DEFAULT_HERO_ROTATION[pid % DEFAULT_HERO_ROTATION.length],
        });
      }
      const { view, viewerId } = currentViewParams();
      const clampedViewer = viewerId < n ? viewerId : 0;
      try {
        const data = await api("/api/replays/generate", {
          method: "POST",
          body: JSON.stringify({
            seed: Number($("gen-seed").value),
            bot0: players[0].bot,
            hero0: players[0].hero,
            bot1: players[1].bot,
            hero1: players[1].hero,
            players,
            save: true,
            view,
            viewer_id: clampedViewer,
          }),
        });
        if (seq !== state.seekSeq) return;
        $("modal-gen-replay").classList.add("hidden");
        state.mode = "replay";
        state.sessionId = data.session_id;
        state.liveId = null;
        state.step = data.step;
        state.totalSteps = data.total_steps;
        state.payload = data;
        render({ animate: false });
      } catch (err) {
        showToast(`${T("err_replay_seek")}${err.message}`, "error");
      }
    });

    $("btn-save-live").addEventListener("click", async () => {
      if (state.mode !== "live" || !state.liveId) return;
      const saved = await api(`/api/live/${state.liveId}/save`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      alert(`${T("saved_alert")}${saved.filename}`);
    });

    $("btn-step-first").addEventListener("click", () => {
      stopAutoPlay();
      seekReplayStep(0);
    });
    $("btn-step-prev").addEventListener("click", () => {
      stopAutoPlay();
      seekReplayStep(state.step - 1);
    });
    $("btn-step-next").addEventListener("click", () => {
      stopAutoPlay();
      seekReplayStep(state.step + 1);
    });
    $("btn-step-last").addEventListener("click", () => {
      stopAutoPlay();
      seekReplayStep(state.totalSteps);
    });
    $("btn-play-pause").addEventListener("click", toggleAutoPlay);
    $("step-slider").addEventListener("input", (e) => {
      stopAutoPlay();
      const targetVal = e.target.value;
      $("slider-label").textContent = `${targetVal} / ${state.totalSteps}`;
      if (state.seekDebounceTimer) clearTimeout(state.seekDebounceTimer);
      state.seekDebounceTimer = setTimeout(() => {
        state.seekDebounceTimer = null;
        seekReplayStep(targetVal);
      }, 40);
    });
    $("step-slider").addEventListener("change", (e) => {
      stopAutoPlay();
      if (state.seekDebounceTimer) {
        clearTimeout(state.seekDebounceTimer);
        state.seekDebounceTimer = null;
      }
      seekReplayStep(e.target.value);
    });
    $("turn-jump-select").addEventListener("change", (e) => {
      stopAutoPlay();
      seekReplayStep(e.target.value);
    });

    $("btn-takeover").addEventListener("click", () => takeOver());

    window.addEventListener("keydown", (e) => {
      if (document.body.classList.contains("puzzle") || state.mode !== "replay" || e.target.closest("input, select, textarea, button, [contenteditable]") ||
          document.querySelector(".modal:not(.hidden)")) return;
      if (e.key === "ArrowLeft") {
        stopAutoPlay();
        seekReplayStep(state.step - 1);
      } else if (e.key === "ArrowRight") {
        stopAutoPlay();
        seekReplayStep(state.step + 1);
      } else if (e.key === " ") {
        e.preventDefault();
        toggleAutoPlay();
      }
    });

    // --- LLM API Key Hub & Testing Field Events ---
    document.querySelectorAll("[data-llm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.llmTab;
        document.querySelectorAll("[data-llm-tab]").forEach((b) =>
          b.classList.toggle("active", b.dataset.llmTab === tab)
        );
        $("llm-tab-keys")?.classList.toggle("hidden", tab !== "keys");
        $("llm-tab-tf")?.classList.toggle("hidden", tab !== "tf");
      });
    });

    $("btn-toggle-key-vis")?.addEventListener("click", () => {
      const inp = $("llm-api-key");
      if (!inp) return;
      const showing = inp.type === "text";
      inp.type = showing ? "password" : "text";
      $("btn-toggle-key-vis").textContent = showing ? T("btn_show_key") : T("btn_hide_key");
    });

    $("btn-open-llm-hub")?.addEventListener("click", async () => {
      try {
        await refreshLlmProvidersUI();
        const jobsRes = await api("/api/testing-field/jobs");
        const runningJob = (jobsRes.jobs || []).find((j) => j.status === "running");
        if (runningJob) {
          pollTestingFieldJob(runningJob.job_id);
        }
      } catch (err) {
        showToast(`${T("err_action_failed")}${err.message}`, "error");
      }
      $("modal-llm-hub").classList.remove("hidden");
    });

    $("btn-test-llm-conn")?.addEventListener("click", async () => {
      const badge = $("llm-conn-status");
      badge.className = "pill pill-warn";
      badge.textContent = "Testing...";
      badge.classList.remove("hidden");
      const res = await api("/api/llm/providers/test", {
        method: "POST",
        body: JSON.stringify({
          profile_id: $("llm-profile-id").value.trim() || null,
          provider_type: $("llm-provider-type").value,
          base_url: $("llm-base-url").value.trim(),
          model: $("llm-model").value.trim(),
          api_key: $("llm-api-key").value.trim() || null,
        }),
      });
      if (res.ok) {
        badge.className = "pill pill-success";
        badge.textContent = `OK (${res.latency_ms} ms): ${res.reply_preview}`;
      } else {
        badge.className = "pill pill-danger";
        badge.textContent = `Failed (${res.latency_ms} ms): ${res.error}`;
      }
    });

    $("btn-save-llm-profile")?.addEventListener("click", async () => {
      const badge = $("llm-conn-status");
      try {
        await api("/api/llm/providers", {
          method: "POST",
          body: JSON.stringify({
            profile_id: $("llm-profile-id").value.trim(),
            label: $("llm-label").value.trim() || $("llm-profile-id").value.trim(),
            provider_type: $("llm-provider-type").value,
            base_url: $("llm-base-url").value.trim(),
            model: $("llm-model").value.trim(),
            api_key: $("llm-api-key").value.trim() || null,
          }),
        });
        $("llm-api-key").value = "";
        badge.className = "pill pill-success";
        badge.textContent = "Saved!";
        badge.classList.remove("hidden");
        await refreshLlmProvidersUI();
      } catch (err) {
        badge.className = "pill pill-danger";
        badge.textContent = err.message;
        badge.classList.remove("hidden");
      }
    });

    $("btn-start-tf-job")?.addEventListener("click", async () => {
      const profileId = $("tf-profile-select").value;
      const slug = $("tf-contestant-name").value.trim();
      const statusEl = $("tf-job-status");
      if (!profileId || !slug) {
        statusEl.className = "pill pill-danger";
        statusEl.textContent = "Select an LLM Profile & Contestant Name";
        statusEl.classList.remove("hidden");
        return;
      }
      try {
        const job = await api("/api/testing-field/run", {
          method: "POST",
          body: JSON.stringify({
            profile_id: profileId,
            contestant_name: slug,
            max_rounds: Number($("tf-max-rounds").value),
            num_players: Number($("tf-num-players").value),
          }),
        });
        pollTestingFieldJob(job.job_id);
      } catch (err) {
        showToast(`${T("err_action_failed")}${err.message}`, "error");
      }
    });

    $("btn-cancel-tf-job")?.addEventListener("click", async () => {
      if (!activeTfJobId) return;
      const btnCancel = $("btn-cancel-tf-job");
      btnCancel.disabled = true;
      try {
        await api(`/api/testing-field/jobs/${activeTfJobId}/cancel`, { method: "POST" });
      } catch (err) {
        showToast(`${T("err_action_failed")}${err.message}`, "error");
      } finally {
        btnCancel.disabled = false;
      }
    });

    // --- Phase 5 Tournament Arena Events ---
    $("btn-open-arena")?.addEventListener("click", async () => {
      state.catalog = await api("/api/catalog");
      populateHeroSelects();
      renderArenaCompetitorChecks();
      await refreshArenaHistory();
      $("modal-arena").classList.remove("hidden");
    });

    $("arena-history-select")?.addEventListener("change", async (e) => {
      const tid = e.target.value;
      if (!tid) return;
      const data = await api(`/api/arena/tournaments/${tid}`);
      renderArenaResult(data);
    });

    $("btn-run-arena")?.addEventListener("click", async () => {
      const checked = Array.from(
        document.querySelectorAll("#arena-competitor-checks input[type='checkbox']:checked")
      ).map((el) => el.value);
      const n = Number($("arena-num-players").value);
      if (checked.length < n) {
        alert(`Select at least ${n} competitors.`);
        return;
      }
      const seeds = $("arena-seeds")
        .value.split(",")
        .map((s) => Number(s.trim()))
        .filter((v) => !Number.isNaN(v) && v > 0);
      const btn = $("btn-run-arena");
      btn.disabled = true;
      btn.textContent = "Running...";
      try {
        const result = await api("/api/arena/tournaments/run", {
          method: "POST",
          body: JSON.stringify({
            competitor_ids: checked,
            num_players: n,
            seeds: seeds.length ? seeds : [101],
            heroes: ["batman", "superman"],
          }),
        });
        renderArenaResult(result);
        await refreshArenaHistory(result.tournament_id);
      } finally {
        btn.disabled = false;
        btn.textContent = T("btn_run_arena");
      }
    });
  }

  let tfPollTimer = null;
  let activeTfJobId = null;

  async function pollTestingFieldJob(jobId) {
    if (tfPollTimer) {
      clearInterval(tfPollTimer);
      tfPollTimer = null;
    }
    activeTfJobId = jobId;
    const statusEl = $("tf-job-status");
    const progEl = $("tf-live-progress");
    const outEl = $("tf-rounds-output");
    const btnStart = $("btn-start-tf-job");
    const btnCancel = $("btn-cancel-tf-job");

    const stopPollingUI = () => {
      if (tfPollTimer) {
        clearInterval(tfPollTimer);
        tfPollTimer = null;
      }
      activeTfJobId = null;
      if (btnStart) btnStart.disabled = false;
      if (btnCancel) btnCancel.classList.add("hidden");
    };

    const checkOnce = async () => {
      let job;
      try {
        job = await api(`/api/testing-field/jobs/${jobId}`);
      } catch (err) {
        stopPollingUI();
        if (statusEl) {
          statusEl.classList.remove("hidden");
          statusEl.className = "pill pill-danger";
          statusEl.textContent =
            err.status === 404
              ? "背景任務已失效（可能因伺服器重啟），請重新啟動"
              : `輪詢失敗: ${err.message}`;
        }
        if (progEl) progEl.classList.add("hidden");
        return false;
      }

      statusEl.classList.remove("hidden");
      statusEl.className = `pill ${
        job.status === "completed"
          ? "pill-success"
          : job.status === "failed"
            ? "pill-danger"
            : "pill-warn"
      }`;

      const elapsedStr = `${job.elapsed_s ?? 0}s`;
      if (job.status === "running") {
        statusEl.textContent = `Running Round ${Math.max(1, job.current_round)} / ${job.max_rounds} (${elapsedStr})`;
        if (btnStart) btnStart.disabled = true;
        if (btnCancel) btnCancel.classList.remove("hidden");
        if (progEl) {
          progEl.classList.remove("hidden");
          const parts = [job.stage_detail || "執行中..."];
          if (job.reasoning_chars > 0 || job.content_chars > 0) {
            parts.push(`思考: ${job.reasoning_chars} 字 · 程式碼: ${job.content_chars} 字`);
          }
          if (job.eval_total > 0) {
            parts.push(`對戰進度: ${job.eval_done}/${job.eval_total} 場`);
          }
          progEl.textContent = parts.join(" | ");
        }
      } else if (job.status === "completed") {
        statusEl.textContent = `Completed (${job.rounds.length} rounds · ${elapsedStr})`;
        if (progEl) progEl.classList.add("hidden");
      } else if (job.status === "cancelled") {
        statusEl.textContent = `Cancelled (${elapsedStr})`;
        if (progEl) progEl.classList.add("hidden");
      } else {
        statusEl.textContent = `Failed (${elapsedStr}): ${job.error}`;
        if (progEl) {
          progEl.classList.remove("hidden");
          progEl.textContent = job.stage_detail || job.error || "執行失敗";
        }
      }

      outEl.innerHTML = "";
      (job.rounds || []).forEach((r) => {
        const rep = r.report;
        const row = document.createElement("div");
        row.className = "file-row";
        row.innerHTML = `
          <span>Round ${r.round} (${r.script_path.split(/[\\\\/]/).pop()})</span>
          <span class="pill">WR: ${rep.overall_win_rate}% · Crash: ${rep.crash_count} · TO: ${rep.timeout_count} · ${rep.avg_ms}ms</span>
        `;
        outEl.appendChild(row);
      });

      if (job.status !== "running") {
        stopPollingUI();
        if (job.status === "completed") {
          try {
            state.catalog = await api("/api/catalog");
            populateHeroSelects();
          } catch {
            // non-fatal catalog refresh failure
          }
        }
        return false;
      }
      return true;
    };

    const stillRunning = await checkOnce();
    if (stillRunning) {
      tfPollTimer = setInterval(checkOnce, 1000);
    }
  }

  async function refreshLlmProvidersUI() {
    const data = await api("/api/llm/providers");
    const presetsBox = $("llm-preset-buttons");
    presetsBox.innerHTML = "";
    Object.values(data.presets || {}).forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sm";
      btn.textContent = preset.label;
      btn.addEventListener("click", () => {
        $("llm-profile-id").value = preset.id;
        $("llm-label").value = preset.label;
        $("llm-provider-type").value = preset.provider_type;
        $("llm-base-url").value = preset.base_url;
        $("llm-model").value = preset.model;
      });
      presetsBox.appendChild(btn);
    });

    const listEl = $("llm-profiles-list");
    const tfSel = $("tf-profile-select");
    listEl.innerHTML = "";
    tfSel.innerHTML = "";

    const profiles = data.profiles || [];
    if (!profiles.length) {
      listEl.innerHTML = `<span class="muted-text">尚未儲存任何 API Key 設定，可點擊上方預設按鈕快速新增。</span>`;
      return;
    }

    profiles.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.profile_id;
      opt.textContent = `${p.label} (${p.model})`;
      tfSel.appendChild(opt);

      const row = document.createElement("div");
      row.className = "file-row";
      row.innerHTML = `
        <div>
          <strong>${p.label}</strong> <span class="mono muted-text">(${p.profile_id})</span><br/>
          <span class="muted-text mono">${p.provider_type} · ${p.model} · Key: ${p.api_key_masked || "(none)"}</span>
        </div>
      `;
      const btns = document.createElement("div");
      btns.className = "inline-actions";
      const loadBtn = document.createElement("button");
      loadBtn.className = "btn btn-sm";
      loadBtn.textContent = "Edit";
      loadBtn.addEventListener("click", () => {
        $("llm-profile-id").value = p.profile_id;
        $("llm-label").value = p.label;
        $("llm-provider-type").value = p.provider_type;
        $("llm-base-url").value = p.base_url;
        $("llm-model").value = p.model;
        $("llm-api-key").value = "";
      });
      const delBtn = document.createElement("button");
      delBtn.className = "btn btn-sm";
      delBtn.textContent = T("btn_delete");
      delBtn.addEventListener("click", async () => {
        await api(`/api/llm/providers/${p.profile_id}`, { method: "DELETE" });
        await refreshLlmProvidersUI();
      });
      btns.append(loadBtn, delBtn);
      row.appendChild(btns);
      listEl.appendChild(row);
    });
  }

  function renderArenaCompetitorChecks() {
    const box = $("arena-competitor-checks");
    if (!box) return;
    box.innerHTML = "";
    const allComps = [
      ...(state.catalog?.bots || []).map((b) => ({ id: b.id, label: b.name, checked: true })),
      ...(state.catalog?.contestants || []).map((c, idx) => ({
        id: c.id,
        label: `[LLM] ${c.name}`,
        checked: idx === 0,
      })),
    ];
    allComps.forEach((c) => {
      const lbl = document.createElement("label");
      lbl.className = "check-pill";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = c.id;
      cb.checked = c.checked;
      lbl.append(cb, document.createTextNode(c.label));
      box.appendChild(lbl);
    });
  }

  async function refreshArenaHistory(selectTid = null) {
    const data = await api("/api/arena/tournaments");
    const sel = $("arena-history-select");
    if (!sel) return;
    sel.innerHTML = `<option value="">--</option>`;
    (data.tournaments || []).forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t.tournament_id;
      opt.textContent = `${t.tournament_id} (${t.total_games}G · #1 ${t.top_competitor})`;
      if (selectTid && t.tournament_id === selectTid) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function renderArenaResult(result) {
    const lbBox = $("arena-leaderboard-box");
    const matBox = $("arena-matrix-box");
    const hiBox = $("arena-highlights-box");
    if (!result || !lbBox || !matBox || !hiBox) return;

    const standings = result.standings || [];
    lbBox.innerHTML = `
      <table class="arena-table">
        <thead>
          <tr>
            <th>#</th><th>Competitor</th><th>Kind</th><th>Elo</th>
            <th>W-T-L</th><th>Win %</th><th>Avg VP</th><th>SV</th>
            <th>Avg / P95 ms</th><th>Crash / TO</th>
          </tr>
        </thead>
        <tbody>
          ${standings
            .map(
              (s, i) => `
            <tr>
              <td>${i + 1}</td>
              <td><strong>${s.name}</strong></td>
              <td>${s.kind}</td>
              <td><strong>${s.elo}</strong></td>
              <td>${s.wins}-${s.ties}-${s.losses}</td>
              <td>${s.win_rate}%</td>
              <td>${s.avg_vp}</td>
              <td>${s.avg_sv_defeated}</td>
              <td>${s.avg_ms} / ${s.p95_ms}</td>
              <td>${s.crash_count} / ${s.timeout_count}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;

    const matrix = result.win_rate_matrix || {};
    matBox.innerHTML = `
      <table class="arena-table">
        <thead>
          <tr>
            <th>vs</th>
            ${standings.map((s) => `<th>${s.name}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${standings
            .map((r) => {
              const rmap = matrix[r.competitor_id] || {};
              return `
                <tr>
                  <td><strong>${r.name}</strong></td>
                  ${standings
                    .map((c) => {
                      const v = rmap[c.competitor_id];
                      if (v === null || v === undefined) {
                        return `<td class="heat-cell">—</td>`;
                      }
                      const cls =
                        v >= 62 ? "heat-high" : v <= 38 ? "heat-low" : "heat-mid";
                      return `<td class="heat-cell ${cls}">${v}%</td>`;
                    })
                    .join("")}
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;

    hiBox.innerHTML = "";
    const highlights = result.highlights || [];
    if (!highlights.length) {
      hiBox.innerHTML = `<span class="muted-text">No highlight replays flagged.</span>`;
      return;
    }
    highlights.forEach((h) => {
      const row = document.createElement("div");
      row.className = "file-row";
      row.innerHTML = `
        <div>
          <span class="pill ${h.tag === "anomaly" ? "pill-danger" : h.tag === "upset" ? "pill-warn" : "pill-accent"}">${h.label}</span>
          <strong>${(h.competitors || []).join(" vs ")}</strong>
          <span class="muted-text">· ${h.reason}</span>
        </div>
      `;
      const btn = document.createElement("button");
      btn.className = "btn btn-sm btn-primary";
      btn.textContent = T("btn_open_replay");
      btn.addEventListener("click", async () => {
        $("modal-arena").classList.add("hidden");
        await loadReplayByFilename(h.replay_filename);
      });
      row.appendChild(btn);
      hiBox.appendChild(row);
    });
  }

  async function init() {
    if (!location.search) { location.replace("./index.html"); return; }
    state.catalog = await api("/api/catalog");
    window.DCGuide.setup(state);
    applyStaticI18n();
    bindEvents();

    let params = new URLSearchParams(window.location.search);
    const road = window.DCRoad;
    let rivalHero;
    if (params.has("moment")) {
      const n = Number(params.get("moment")) - 1;
      if (!Number.isInteger(n) || n < 0 || n >= window.DCMoments.count) {
        location.replace("./index.html");
        return;
      }
      await window.DCMoments.play({
        state, load: loadReplayByFilename, seek: seekReplayStep, speed: () => state.animSpeed,
        take: async step => { chooseReplayOpponent(); await takeOver(step); },
        act: handleLiveAction, label: localizedActionLabel, image: cardImgUrl,
      }, n);
      return;
    }
    if (params.has("level") || params.has("lesson")) {
      const level = road.current();
      const teaching = params.has("lesson");
      if (!teaching && !level || teaching && params.has("level")) {
        location.replace("./index.html#climb");
        return;
      }
      if (level && params.has("resume")) {
        const id = road.resume(level.index);
        try {
          if (!id) throw new Error("missing");
          const data = await api("/api/live/" + encodeURIComponent(id) + "?view=player");
          if (data.live_id !== id || !road.valid(level,data)) throw new Error("mismatch");
          state.viewMode = "player:0";
          state.mode = "live";
          state.liveId = id;
          state.payload = data;
          window.DCRival.prepare(data,null);
          render({ animate:false });
        } catch {
          showToast("未能恢復舊局。返回大廳可開新一局。");
          $("arena-guide").hidden=false;
          $("arena-guide").innerHTML='<a href="./index.html#climb">返回大廳，選擇新一局</a>';
        }
        return;
      }
      let selectedHero = "batman";
      if (level) {
        rivalHero = level.hero;
        const requestedHero = params.get("hero");
        selectedHero = Object.hasOwn(state.catalog.heroes,requestedHero) ? requestedHero :
          await window.DCPocket.chooseHero(level,sceneApi);
        if (!selectedHero) return;
      }
      // Keep opponent, seed and seat fixed for the challenge.
      params = new URLSearchParams({ challenge: teaching ? "greedy" : level.bot,
        hero: selectedHero, seed: teaching ? 826 : level.seed, seat: "0" });
    }

    const replayFile = params.get("replay");
    if (replayFile) {
      const branch = params.get("branch") === "1";
      const seat = params.get("seat") === "1" ? 1 : 0;
      if (branch) {
        // A direct challenge should never preview the next move or the rival's hand.
        state.viewMode = "player:" + seat;
        document.body.classList.add("opening-branch");
      }
      try {
        if (!(await loadReplayByFilename(replayFile))) return;
        if (state.payload.players?.length === 2) {
          $("takeover-seat").value = String(seat);
          chooseReplayOpponent();
        }
        const requested = Number(params.get("step"));
        const step = Number.isSafeInteger(requested) ? Math.max(0, Math.min(state.totalSteps, requested)) : 0;
        if (branch && state.payload.players?.length === 2) {
          await takeOver(step);
          return;
        }
        if (step > 0 && !(await seekReplayStep(step))) return;
        if (params.get("autoplay") === "1") toggleAutoPlay();
      } finally {
        document.body.classList.remove("opening-branch");
      }
      return;
    }
    const bot = params.get("challenge");
    if (!bot) return;
    const hero = params.get("hero") || "batman";
    const seat = params.get("seat") || "0";
    const seed = Number(params.get("seed") || 42);
    const rivals = params.getAll("challenge");
    const available = (id) => state.catalog.contestants.some(c => c.id === id && c.ast_valid)
      || state.catalog.bots.some(b => b.id === id);
    if (rivals.length > 4 || !rivals.every(available) || !Object.hasOwn(state.catalog.heroes, hero) ||
        !["0", "1"].includes(seat) || !Number.isSafeInteger(seed)) {
      showToast(T("invalid_challenge"));
      return;
    }
    // Use the same controls, validation and request path as a manual game.
    $("live-num-players").value = String(1 + rivals.length);
    $("live-human-seat").value = seat;
    $("live-seed").value = String(seed);
    renderLiveSeatsConfig();
    const otherHeroes = Object.keys(state.catalog.heroes).filter(id => id !== hero);
    document.querySelectorAll("[data-live-hero]").forEach(select => {
      select.value = select.dataset.liveHero === seat ? hero :
        rivals.length === 1 ? (rivalHero || hero) : otherHeroes.shift();
    });
    document.querySelectorAll("[data-live-bot]").forEach((select, i) => { select.value = rivals[i]; });
    $("btn-start-live").click();
  }

  init().catch((err) => { console.error("Init error:", err); showToast("載入失敗，請重新整理或返回大廳。"); });
})();
