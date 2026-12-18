(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const short = name => name.split(" (")[0];
  const colours = {batman:"#ffda32",wonder_woman:"#ffb567",superman:"#72d9ff",
    green_lantern:"#62ffad",cyborg:"#70efff",aquaman:"#ffc14f",the_flash:"#ffb553"};
  function paint(view, pid, api) {
    const {state,localizedHeroName:hero,localizedHeroText:ability,heroImgUrl} = api;
    const live = state.mode === "live", zh = state.lang === "zh-TW";
    const p = view.players[pid];
    const me = p.hero_id;
    const identity = $("identity");
    const photo = $("identity-art");
    if (photo.dataset.hero !== me) {
      photo.src = heroImgUrl(me);
      photo.dataset.hero = me;
    }
    document.documentElement.style.setProperty("--hero",colours[me] || "#ffda32");
    identity.classList.toggle("suppressed",!!p.hero_disabled);
    $("identity-seat").textContent = live ? (zh?"你的英雄":"YOU ARE") : "P"+pid;
    $("identity-name").textContent = short(hero(me));
    $("identity-alias").textContent = zh ? state.catalog.heroes[me].name : "";
    $("identity-gift").textContent = (p.hero_disabled ? (zh?"能力暫停　":"Disabled · ") : "")+ability(me);
    const d = view.currentDecision;
    const acting = view.players[view.currentActorId];
    const active = d && !view.gameOver;
    const own = live && !state.aiQueueActive && active && d.actor_id === pid;
    const decision = active && d.decision_type !== "MAIN_PHASE";
    if (zh && own && decision) {
      $("turn-role").textContent = d.decision_type === "CHOOSE_DEFENSE" ? "輪到你防禦" : "請選擇";
      $("turn-hint").textContent = "請確認效果並選擇行動";
    } else if (zh && active && acting && !own && !document.body.classList.contains("puzzle")) {
      $("turn-role").textContent = "P"+acting.player_id+" "+short(hero(acting.hero_id))+(decision?" 應對":" 行動");
      $("turn-power").textContent = p.power+" 戰力";
    }
    document.body.classList.toggle("ai-acting", state.aiQueueActive);
    const opponents = $("opponent-panel");
    opponents.classList.toggle("squad", view.players.length > 2);
    const seats = opponents.querySelectorAll(".opponent-seat-card");
    const all = seats.length ? Array.from(seats) : [opponents];
    all.forEach((el,i) => {
      const foe = view.players[(pid+i+1)%view.players.length];
      el.classList.toggle("spot-turn",!!active && d.actor_id === foe.player_id);
      const count = foe.hand_count ?? foe.hand?.length ?? 0;
      if (!foe.hand) {
        const stat = make("span","pill foe-hand",(zh?"手牌 ":"Hand ")+count);
        el.querySelector(".player-stats").prepend(stat);
      }
      if (zh) el.querySelector(".hero-tag").textContent = short(hero(foe.hero_id));
    });
    const board = $("board-center");
    const grid = $("lineup-grid");
    const title = board.querySelector(".lineup-column > .zone-header span");
    title.textContent = zh ? "英雄市集" : "LINE-UP";
    let buys = 0;
    for (const el of grid.children) {
      const def = state.catalog.cards[el.dataset.cardId];
      const act = view.legalActions.find(a=>String(a.card_instance_id)===el.dataset.instanceId);
      if (!own || decision) continue;
      if (act?.action_type === "BUY_CARD") {
        buys++;
        el.querySelector(".card-art-window").append(make("strong","ticket",zh?"可買":"BUY"));
      } else if (p.power < def.cost) {
        el.querySelector(".card-footer-stats")?.prepend(make("span","shortfall",
          zh ? "差 "+(def.cost-p.power)+" 戰力" : "Need "+(def.cost-p.power)));
      }
    }
    if (own && !decision) {
      $("lineup-hint").textContent = zh ? (buys ? buys+" 張可買　·　點金框卡牌購買" : "左上角為費用　·　打出手牌累積戰力") :
        buys+" affordable · Select a gold card to buy";
    }
    // Batman earns this when the Equipment is played, never at purchase.
    if (me === "batman" && !p.hero_disabled && live && !view.gameOver) {
      const gear = document.querySelectorAll('#lineup-grid .type-EQUIPMENT, #self-panel [data-anchor-id^="hand-"] .type-EQUIPMENT');
      for (const el of gear) {
        const hint = make("span","hero-bonus");
        hint.append(make("span","bonus-context",zh ? "打出再 " : "Play "),"+1 ⚡");
        hint.title = zh ? "蝙蝠俠每打出一張裝備，額外獲得 1 戰力" : "Batman's Equipment bonus";
        el.querySelector(".card-art-window").append(hint);
      }
    }
    const boss = board.querySelector(".sv-box");
    const sv = view.currentSV;
    if (sv) {
      const name = boss.querySelector(".sv-title");
      if (zh) name.textContent = short(name.textContent);
      const [tag,pts] = boss.querySelectorAll(".zone-header > span");
      tag.textContent = zh ? "超級反派　× "+view.svCount : "BOSS × "+view.svCount;
      pts.textContent = (sv.vp ?? "★")+" VP";
      const pill = boss.querySelector(".card-type-pill");
      pill.textContent = own && !decision && boss.classList.contains("clickable")
        ? (zh?"可以擊敗":"DEFEAT") : "BOSS";
      const desc = boss.querySelector(".sv-desc");
      if (desc && zh) {
        desc.title = desc.textContent;
        desc.textContent = desc.textContent.split("首次登場攻擊")[0].replace(/（開局固定.*$/,"");
      }
    }
    if (zh) {
      const supply = board.querySelector('[data-anchor-id="kick-stack"]');
      supply.querySelector(".zone-header span").textContent = "飛踢　③";
      supply.querySelector(".card-name").textContent = "× "+view.kickCount;
      const stock = supply.nextElementSibling;
      stock.querySelector(".zone-header").textContent = "主牌庫 "+view.mainDeckCount;
      stock.querySelector(".card-name").textContent = "虛弱 "+view.weaknessCount;
      const pile = stock.nextElementSibling;
      pile.querySelector(".zone-header").textContent = "摧毀區";
      pile.querySelector(".card-name").textContent = view.destroyedPile.length+" 張 ↗";
      $("self-panel").querySelector('[data-anchor-id^="played"] .zone-header span')?.replaceChildren("出牌區");
      if (own && !decision) {
        $("decision-text").textContent = view.legalActions.some(a=>a.action_type === "BUY_CARD")
          ? "可購買或繼續出牌。剩餘戰力不會保留。" : $("turn-hint").textContent;
      }
    }
  }

  let timer = null, until = 0;
  function clear() {
    clearTimeout(timer);
    until = 0;
    const old = $("arrival");
    if (old) {
      $("tabletop-root").inert = false;
      old.remove();
    }
  }
  function arrive(view,api) {
    clear();
    const {state,cardImgUrl,localizedCardName,localizedCardText} = api;
    const sv = view.currentSV;
    const zh = state.lang === "zh-TW";
    const def = state.catalog.cards[sv.card_id];
    const title = localizedCardName(sv.card_id,def.name);
    const text = localizedCardText(sv.card_id,def.text);
    const attack = text.split(/首次登場攻擊：|First Appearance\s*[-–]?\s*Attack[: —-]*/i).at(-1);
    const panel = make("section","boss-arrival");
    panel.id = "arrival";
    panel.setAttribute("role","status");
    const photo = make("div","arrival-art");
    const img = make("img","");
    img.src = cardImgUrl(sv.card_id);
    img.alt = "";
    photo.append(img);
    const info = make("div","arrival-copy");
    info.append(make("span","",zh?"首次登場攻擊":"FIRST APPEARANCE"),
      make("strong","",short(title)),make("p","",attack));
    const d = view.currentDecision;
    if (d && d.decision_type !== "MAIN_PHASE") {
      const next = state.mode === "live" && d.actor_id === state.payload.human_seat ? (zh?"你":"You") : "P"+d.actor_id;
      info.append(make("b","",zh?"輪到"+next+"應對":next+" to respond"));
    }
    const skip = make("button","",zh?"略過 ›":"Skip ›");
    skip.onclick = () => {
      clear();
      if (state.mode === "replay") state.skipReplayWait?.();
      else state.pendingDelay?.();
    };
    panel.append(photo,info,skip);
    const duration = state.animSpeed === 2 ? 1200 : 2650;
    panel.style.setProperty("--duration",duration+"ms");
    $("tabletop-root").inert = true;
    document.body.append(panel);
    until = performance.now()+duration;
    timer = setTimeout(clear,duration);
  }
  window.DCScene = {paint,arrive,clear,remaining:()=>Math.max(0,until-performance.now())};
})();
