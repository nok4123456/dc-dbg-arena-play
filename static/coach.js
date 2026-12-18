// Local, deterministic review. Use the human's pre-action legal list only.
// No inference from opponents' private cards or from later market refills.
(() => {
  "use strict";
  const road = window.DCRoad;
  const key = id => "dc-coach-v1:" + id;
  let book;
  function notes(id, turn) {
    if (book?.id === id) return book;
    let saved;
    try { saved = JSON.parse(road.read(key(id))); } catch {}
    book = saved?.id === id && Array.isArray(saved.highlights) ? saved :
      {id, last:-1, partial:turn > 1, counts:{}, highlights:[], choices:0};
    return book;
  }

  function synergy(hero, card) {
    const type = card.card_type;
    if (hero === "batman" && type === "EQUIPMENT") return "蝙蝠俠每打出一張裝備便多 1 戰力";
    if (hero === "superman" && type === "SUPER_POWER") return "超人每回合首次打出這個名稱的超能力時，多 1 戰力";
    if (hero === "wonder_woman" && type === "VILLAIN") return "神力女超人在回合結束時可因買入反派而多抽一張牌";
    if (hero === "cyborg" && type === "EQUIPMENT") return "鋼骨每回合首次打出裝備即可抽一張牌";
    if (hero === "cyborg" && type === "SUPER_POWER") return "鋼骨每回合首次打出超能力便多 1 戰力";
    return "";
  }
  const value = groups => groups.reduce((sum,g) => sum + g.points, 0);
  const quote = c => "「" + c.name + "」";
  function spot(view, player, chosen, cards, name, deck) {
    const legal = view.legalActions.filter(a => a.action_type === "BUY_CARD");
    const unused = view.legalActions.find(a => a.action_type === "PLAY_CARD" && ["punch","kick"].includes(a.card_id));
    const at = {turn:view.turnNumber, power:player.power};
    if (!legal.length) {
      if (!unused) return;
      const c = cards[unused.card_id];
      const gain = c.power * (player.power_multiplier || 1);
      const next = [...view.lineUp, view.currentSV, view.kickCount ? {card_id:"kick"} : null]
        .filter(Boolean).map(item => cards[item.card_id])
        .find(item => item.cost > player.power && item.cost <= player.power + gain);
      if (!next) return;
      return {...at, rank:4, kind:"出牌次序", pick:null, options:[],
        alt:{id:c.card_id,name:name(c.card_id),play:true},
        why:"先打出「"+name(c.card_id)+"」可增加至少 "+gain+" 戰力，達到「"+name(next.card_id)+"」的 "+next.cost+" 點費用。結束回合前，先核對手牌能否補足差額。"};
    }
    // Re-score all owned cards. A new copy can change earlier cards' points.
    const owned = deck(player,cards);
    const before = value(owned);
    const options = [...new Set(legal.map(a=>a.card_id))].map(id => {
      const c = cards[id];
      return {id, name:name(id), cost:c.cost, vp:value(deck(player,cards,id))-before,
        fit:synergy(player.hero_id,c), rule:c.vp_rule};
    });
    const pick = options.find(c => c.id === chosen.card_id);
    if (!pick && chosen.action_type !== "END_TURN") return;
    const byScore = (a,b) => b.vp-a.vp || Number(!!b.fit)-Number(!!a.fit) || a.cost-b.cost;
    const others = options.filter(c => !pick || c.id !== pick.id && c.cost <= pick.cost).sort(byScore);
    const best = others[0];
    const common = {...at,pick:pick||null,options:options.map(c=>c.name)};
    if (!pick && best?.vp > 0) {
      return {...common,rank:6+best.vp,kind:"未用戰力",alt:best,
        why:"結束後戰力會歸零。用 "+best.cost+" 點買入"+quote(best)+"，按當時牌組可多 "+best.vp+" VP。若你想保持牌組精簡，也可以選擇留手。"};
    }
    if (!pick) return;
    if (best && best.vp > pick.vp) {
      const extra = best.vp - pick.vp;
      const n = owned.flatMap(g=>g.items).find(item=>item.id===best.id)?.count || 0;
      const combo = {
        suicide_squad:"自殺突擊隊按張數的平方計分。從 "+n+" 張加到 "+(n+1)+" 張，總分由 "+n*n+" 升至 "+(n+1)*(n+1)+" VP。",
        green_arrow:"綠箭俠會按牌組內的英雄數目計分。",
        utility_belt:"萬用腰帶會按牌組內的裝備數目計分。",
        bizarro:"每張虛弱都會提高比札羅的分數。"
      }[best.rule];
      const trade = pick.fit ? "你選的牌也有配合，"+pick.fit+"。" :
        pick.id==="solomon_grundy" ? "如果你想下回合衝擊首領，格蘭迪也有優勢。買入即可選擇放在牌庫頂，打出時有 3 戰力。" :
        pick.id==="king_of_atlantis" ? "若要淘汰破綻，亞特蘭提斯之王能摧毀棄牌堆的一張牌，同時提供 3 戰力。" :
        cards[pick.id].is_defense ? "如果近期常受攻擊，你保留防禦能力也有價值。" :
        cards[pick.id].power>cards[best.id].power ? "你選的牌有較高的基礎戰力，若想集中擊敗首領也有理由保留。" : "";
      return {...common,rank:3+extra,kind:"得分取捨",alt:best,
        why:(combo||"")+"這一手選"+quote(best)+"可多 "+extra+" VP，"+
          (best.cost===pick.cost?"費用相同。":"還少花 "+(pick.cost-best.cost)+" 戰力。")+trade};
    }
    const fit = others.find(c=>c.fit && c.vp === pick.vp && !pick.fit);
    if (fit) return {...common,rank:3,kind:"英雄配合",alt:fit,
      why:"兩個選擇帶來相同的即時 VP。"+fit.fit+"，所以我會優先考慮"+quote(fit)+"。"};
    if (best && pick.vp>best.vp) return {...common,rank:1,kind:"好決定",alt:pick,
      why:"我也會選這張。與同價或更便宜的"+quote(best)+"相比，當刻牌組多 "+(pick.vp-best.vp)+" VP。"+(pick.fit?pick.fit+"。":"")};
  }

  // Wait until the end of this turn. Do not advise buying a card taken later.
  function closeTurn(log) {
    if (!log.turn) return;
    const {taken,tips} = log.turn;
    const candidate = tips.filter(t => t.rank===1 || t.alt.play || t.kind==="未用戰力" || !taken.includes(t.alt.id))
      .sort((a,b)=>b.rank-a.rank)[0];
    if (candidate) {
      // Prefer different lessons over repeating a single scoring combo.
      const same = t => t.kind===candidate.kind && t.alt.id===candidate.alt.id;
      if (!log.highlights.some(t=>same(t) && t.rank>=candidate.rank)) {
        log.highlights = log.highlights.filter(t=>!same(t));
        log.highlights.push(candidate);
        log.highlights.sort((a,b)=>b.rank-a.rank);
        log.highlights.length=Math.min(3,log.highlights.length);
      }
    }
    delete log.turn;
  }
  function record(view, action, api, deck) {
    if (!action || view?.currentDecision?.decision_type!=="MAIN_PHASE") return;
    const {state,localizedCardName} = api;
    const seat = state.payload.human_seat;
    if (view.currentDecision.actor_id !== seat || view.activePlayerId !== seat) return;
    const type = action.action_type;
    if (!["BUY_CARD","PLAY_CARD","END_TURN"].includes(type)) return;
    const log = notes(state.liveId,view.turnNumber);
    if (view.step <= log.last) return;
    const cards = state.catalog.cards;
    const name = id => localizedCardName(id,cards[id].name);
    if (log.turn && log.turn.number !== view.turnNumber) closeTurn(log);
    const turn = log.turn ??= {number:view.turnNumber,taken:[],tips:[]};
    if (type !== "END_TURN") {
      const id = action.card_id;
      const stat = log.counts[id] ??= {id,name:name(id),buys:0,plays:0};
      if (type==="BUY_CARD") { stat.buys++; turn.taken.push(id); }
      else stat.plays++;
    }
    if (type !== "PLAY_CARD") {
      const tip = spot(view,view.players[seat],action,cards,name,deck);
      if (tip) turn.tips.push(tip);
      log.choices++;
    }
    if (type==="END_TURN") closeTurn(log);
    log.last = view.step;
    if (document.body.dataset.noSave !== "true") road.store(key(log.id),JSON.stringify(log));
  }
  function finish(id) {
    const log = notes(id,0);
    if (log.last < 0) return;
    closeTurn(log);
    const cards = Object.values(log.counts);
    const favourite = cards.filter(c=>c.buys).sort((a,b)=>b.buys-a.buys || b.plays-a.plays)[0];
    const main = cards.filter(c=>c.plays && !["weakness","vulnerability","punch"].includes(c.id))
      .sort((a,b)=>b.plays-a.plays || b.buys-a.buys)[0];
    if (document.body.dataset.noSave !== "true") {
      try { localStorage.removeItem(key(id)); } catch {}
    }
    return {favourite,main,choices:log.choices,partial:log.partial,highlights:log.highlights};
  }

  function render(report, root, node) {
    const review = report.review;
    if (!review) return;
    const section = node("section",null,"coach");
    const mark = node("div",null,"coach-head");
    mark.append(node("h3","個人覆盤"),node("small","本機策略教練　/　"+review.choices+" 次決策"));
    section.append(mark);
    const rack = node("div",null,"coach-rack");
    const entries = new Map();
    function badge(label,card,detail) {
      if (!card || !/^[a-z0-9_]+$/.test(card.id)) return;
      if (entries.has(card.id)) {
        entries.get(card.id).append(node("span",label+"　"+detail));
        return;
      }
      const row = node("div");
      const art = new Image();
      art.src="./static/card_images/"+card.id+".jpg";
      art.alt="";
      const text = node("div");
      text.append(node("b",card.name),node("span",label+"　"+detail));
      entries.set(card.id,text);
      row.append(art,text);
      rack.append(row);
    }
    const {favourite,main,highlights} = review;
    const mvp = report.analysis.top;
    if (favourite) badge("最常購入",favourite,favourite.buys+" 次");
    if (main) badge("最常打出",main,main.plays+" 次");
    if (mvp?.points>0) badge("得分 MVP",mvp,mvp.count+" 張 · "+mvp.points+" VP");
    if (rack.childElementCount) section.append(rack);
    section.append(node("small",(review.partial?"只涵蓋有紀錄的回合。":"")+"常用牌不計起始牌及虛弱。MVP 按同名牌結算總分選出。"));
    const describe = c => !c ? "結束回合" : c.play ? "打出"+quote(c) : c.name+" · "+c.cost+" 戰力 · "+(c.vp>=0?"+":"")+c.vp+" VP";
    highlights.forEach((t,i)=>{
      const item = node("details");
      item.open = i===0;
      item.append(node("summary","第 "+t.turn+" 回合　"+t.power+" 戰力　／　"+t.kind));
      for(const [label,card] of [["你的選擇",t.pick],["教練選擇",t.alt]]) {
        const line = node("div",null,"coach-line");
        line.append(node("b",label),node("span",describe(card)));
        item.append(line);
      }
      item.append(node("p",t.why));
      if(t.options.length) item.append(node("small","當時可買　"+t.options.join("、")));
      section.append(item);
    });
    if (!highlights.length) section.append(node("p","本局未找到明顯的購牌分歧。下次可留意英雄能力和買入後的整副牌分數。"));
    section.append(node("small","教練按當時可見的牌、戰力和英雄能力評估單次選擇。VP 顯示該次購牌令整副牌增加的分數，未推算後續抽牌或勝率。"));
    root.append(section);
  }
  window.DCCoach = {record,finish,render};
})();
