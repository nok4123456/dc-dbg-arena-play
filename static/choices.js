(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const node = (tag, cls, value) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (value != null) el.textContent = value;
    return el;
  };
  const zones = {HAND:"手牌", DECK:"已揭示的牌頂", DISCARD:"棄牌堆", LINE_UP:"市場", PLAYED:"已打出", ONGOING:"場上"};
  const verbs = {
    CHOOSE_DESTROY:"摧毀", CHOOSE_DISCARD:"棄掉", CHOOSE_PLAY_FREE:"免費打出",
    CHOOSE_GAIN:"獲得", CHOOSE_TOP_OF_DECK:"放上牌頂", CHOOSE_PASS_CARD:"傳出"
  };
  // The engine supplies explicit names only for inspected and just-gained cards.
  // Never infer an unseen card from a deck composition or an instance number.
  function subject(decision, cards) {
    if (decision.decision_type !== "CHOOSE_OPTION") return null;
    const fields = {
      nth_metal:["destroy","Destroy ",""],
      aquaman:["top_of_deck","Put "," on top of deck"],
      solomon_grundy:["top_of_deck","Put "," on top of deck"],
      aquamans_trident:["bottom_of_deck","Put "," on bottom of deck"]
    }[decision.source_card_id];
    if (!fields) return null;
    const [key, prefix, suffix] = fields;
    const label = decision.options?.find(o => o.key === key)?.label;
    const matches = Object.values(cards).filter(c => prefix + c.name + suffix === label);
    return matches.length === 1 ? matches[0] : null;
  }
  function verbFor(d) {
    if (d.decision_type === "CHOOSE_OPTION" || d.decision_type === "CHOOSE_DEFENSE") return "";
    if (d.prompt.includes("bottom of your deck")) return "放到牌底";
    if (d.prompt.includes("into your hand")) return "加入手牌";
    if (d.source_card_id === "atrocitus") return "蓋在英雄下";
    if (d.source_card_id === "the_emerald_knight") return "移到棄牌堆";
    if (d.source_card_id === "clayface") return "再打一次";
    return verbs[d.decision_type] || "選擇";
  }
  function reset() {
    const bar = $("decision-bar");
    bar.classList.remove("choosing","folded","has-subject");
    bar.querySelectorAll(".choice-context,.fold-choice").forEach(el => el.remove());
    $("decision-actions").hidden = false;
    $("decision-actions").scrollTop = 0;
  }
  function render(view, api) {
    const {state, cardImgUrl, localizedCardName:name, localizedCardText:desc,
      localizedHeroName:hero, localizedActionLabel:label, handleLiveAction:submit} = api;
    const d = view.currentDecision;
    if (d.decision_type === "MAIN_PHASE") return false;
    const live = state.mode === "live";
    const own = d.actor_id === view.currentActorId && (live
      ? !state.aiQueueActive && state.payload.human_seat === d.actor_id
      : view.viewMode === "god" || view.viewerId === d.actor_id);
    const zh = state.lang === "zh-TW";
    const prompt = $("decision-text");
    if (!own) {
      prompt.textContent = zh ? "P" + d.actor_id + " 正在選擇" : "P" + d.actor_id + " is choosing";
      return true;
    }
    const cards = state.catalog.cards;
    const focus = subject(d, cards);
    const source = d.source_card_id;
    const peek = source === "nth_metal";
    const title = c => name(c.card_id, c.name);
    const effect = c => desc(c.card_id, c.text);
    const sourceName = source === "aquaman" ? hero(source) : cards[source] ? title(cards[source]) : "";
    const details = c => (zh ? "費用 " : "Cost ") + c.cost + "   /   " + (c.vp ?? "★") + " VP";
    const text = (cn,en) => zh ? cn : en;
    if (focus) {
      prompt.textContent = peek
        ? text("牌庫頂為「"+title(focus)+"」，是否摧毀？","Destroy "+title(focus)+" on top of your deck?")
        : text("「"+title(focus)+"」要放在哪裡？",d.prompt);
    } else if (peek) {
      prompt.textContent = d.prompt;
    }
    if (!live || !view.legalActions.length) return true;
    const bar = $("decision-bar");
    const actions = $("decision-actions");
    const verb = verbFor(d);
    const passing = source === "the_joker" && d.decision_type === "CHOOSE_PASS_CARD";
    const recipient = (d.actor_id + 1) % view.players.length;
    const target = "P" + recipient;
    const willWeaken = c => c.cost >= 1 && view.weaknessCount > 0;
    const scarce = view.weaknessCount < view.players.length;
    const context = node("div","choice-context");
    const selected = d.selected_ids?.length || 0;
    bar.classList.add("choosing");
    const showArt = (parent,c) => {
      const img = node("img","choice-art");
      img.src = cardImgUrl(c.card_id);
      img.alt = title(c);
      parent.append(img);
    };
    if (focus) {
      bar.classList.add("has-subject");
      showArt(context,focus);
      const info = node("div","choice-copy");
      info.append(node("small","",text(peek?"你的牌庫頂":"剛獲得嘅牌",peek?"Your top card":"Just gained")),
        node("strong","",title(focus)),node("b","",details(focus)),node("p","",effect(focus)));
      context.append(info);
    } else if (zh) {
      const card = cards[source];
      if (d.decision_type === "CHOOSE_DEFENSE") {
        prompt.textContent = "使用手牌防禦，還是承受攻擊？";
        const rule = card && effect(card);
        if (rule) context.textContent = rule.split(/(?:首次登場)?攻擊[：:]/).at(-1);
      } else if (passing) {
        const bot = state.payload.seat_bot_types?.[recipient];
        const stage = window.DCRoad.stages.find(s => s.bot === bot);
        const who = stage ? target+" · "+stage.name : target;
        prompt.textContent = "選擇 1 張手牌傳給 "+who;
        context.textContent = "此牌將移至左方玩家的棄牌堆。" + (view.weaknessCount
          ? "若費用為 1 或以上，接收者的牌庫頂會增加 1 張虛弱。" +
            (scarce ? "虛弱只剩 "+view.weaknessCount+" 張，按次序派完即止。" : "")
          : "虛弱牌已經派完。");
      } else if (d.decision_type === "CHOOSE_PLAYER") {
        prompt.textContent = "選擇一位對手展示手牌";
      } else if (verb) {
        const optional = d.min_choices === 0;
        const limit = d.max_choices > 1 ? "　已選 "+selected+" / "+d.max_choices : "";
        prompt.textContent = (optional ? "可以" : "請") + "選牌" + verb + limit;
        if (card) {
          const parts = effect(card).split("首次登場攻擊：");
          context.textContent = d.prompt.includes(" Attack:") ? parts.at(-1) : parts[0];
        }
      } else if (source === "two_face" || source === "the_riddler") {
        context.textContent = source === "two_face" ? "猜測後才揭牌。0 為偶數，猜中就加入手牌，猜錯就棄掉。" : "支付戰力後才揭牌。";
      }
    }
    const fold = node("button","btn fold-choice",text("查看牌桌","View table"));
    fold.setAttribute("aria-controls","decision-actions");
    fold.setAttribute("aria-expanded","true");
    fold.onclick = () => {
      const folded = bar.classList.toggle("folded");
      fold.textContent = folded ? text("返回選擇","Choose") : text("查看牌桌","View table");
      fold.setAttribute("aria-expanded",String(!folded));
      actions.hidden = folded;
    };
    bar.prepend(fold);
    if (context.childNodes.length) bar.insertBefore(context, actions);
    const board = state.payload;
    for (const a of view.legalActions) {
      const btn = node("button","btn choice-btn");
      btn.dataset.choice = a.option_key || a.action_type;
      let caption = label(a), note = "";
      const c = cards[a.card_id];
      if (peek && focus) {
        const destroy = a.option_key === "destroy";
        caption = zh ? (destroy ? "摧毀" : "保留") + "「" + title(focus) + "」" : a.label;
        note = destroy ? text("移出牌組，不再計分","Remove from your deck and score") :
          text("留在牌庫頂，下次優先抽取","Leave on top for your next draw");
        btn.classList.add(destroy ? "destroy" : "keep");
      } else if (peek) {
        caption = a.label;
      } else if (c) {
        showArt(btn,c);
        const zone = zh ? zones[a.source_zone] || a.source_zone : a.source_zone;
        if (zh && a.action_type === "CHOOSE_CARD") caption = verb + "「"+title(c)+"」";
        note = [zone, details(c), effect(c)].filter(Boolean).join(" · ");
        if (passing && zh) {
          note = details(c)+" · "+effect(c);
        }
      } else if (a.action_type === "CHOOSE_PLAYER") {
        const p = view.players[a.target_player_id];
        if (p) caption = "P" + p.player_id + " · " + hero(p.hero_id);
      } else if (zh && a.action_type === "PASS_OPTIONAL") {
        caption = selected ? "完成選擇" : "略過";
      }
      const copy = node("span","choice-label",caption);
      if (note) copy.append(node("small","",note));
      if (passing && c && zh) {
        const extra = willWeaken(c);
        copy.append(node("b", extra ? "pass-extra" : "pass-plain",
          extra ? target + (scarce ? " 可能再收到 1 張虛弱" : " 牌頂再加 1 張虛弱") : target+" 只收到此牌"));
      }
      btn.append(copy);
      btn.onclick = () => { if (state.payload === board) submit(a.action_idx); };
      actions.append(btn);
    }
    $("decision-badge").textContent = passing && zh ? "小丑登場" : sourceName || text("需要選擇","Choose");
    return true;
  }
  window.DCChoices = {reset, render, subject};
})();
