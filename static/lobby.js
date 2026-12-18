(() => {
  "use strict";
  const road = window.DCRoad;
  const { stages, medals, number, tier, cleared, unlocked, resume, link, practice } = road;
  const $ = id => document.getElementById(id);
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function anchor(url, label, cls) {
    const a = el("a", label, cls);
    a.href = url;
    return a;
  }
  function populate() {
    if (!stages.length) {
      $("strategy").textContent = "未能載入賽程，請重新整理。你仍然可以使用自由對戰。";
      return;
    }
    const n = unlocked(), finished = n === stages.length;
    const i = Math.min(n, stages.length - 1);
    const target = stages[i];
    document.body.dataset.tier = String(tier(i));
    $("rank").textContent = finished ? "全關制霸" : medals[tier(i)] + "　/　第 " + number(i) + " 關";
    const cover = road.heroFor(i);
    $("current").textContent = stages.find(s=>s.hero===cover)?.heroName || target.heroName;
    $("cover-hero").src = "./static/card_images/hero_"+cover+".jpg";
    $("strategy").replaceChildren(el("i","VS"),document.createTextNode(target.name));
    const go = resume(i) ? link(i) + "&resume=1" : link(i);
    $("launch").replaceChildren(anchor(go, resume(i) ? "繼續對戰　→" : finished ? "再戰決賽　→" : "開始挑戰　→","primary"));
    if (resume(i)) $("launch").append(anchor(link(i),"另選英雄開新局","repick"));
    const more = ["#season","#climb","#method","#example"].includes(location.hash);
    $("play-cover").hidden = $("browse-season").hidden = more;
    $("season-info").hidden = $("back-play").hidden = !more;
    document.body.classList.toggle("season-page",more);
    if (!more) return;
    if (!$("limits").textContent) results();
    $("progress-label").textContent = "通關進度　" + n + " / " + stages.length;
    $("progress").replaceChildren(...stages.map((_,j) => el("span","",j<n?"done":j===n?"here":"")));
    const count = [1,2,3,4,5].filter(k=>road.read("dc-choice-2:"+k)).length;
    $("moments-count").textContent = "01　/　關鍵一手　" + count + " / 5";
    $("ladder").replaceChildren();
    stages.forEach((bot, j) => {
      if (j % 3 === 0) {
        const title = el("h3",medals[tier(j)] + (j === 12 ? "爭霸" : "組"));
        title.dataset.tier = String(tier(j));
        $("ladder").append(title);
      }
      const row = el("div","", "row" + (j===n?" current":""));
      const identity = el("div");
      identity.append(el("strong",bot.name), el("small",bot.heroName + "　·　" + bot.style));
      const actions = el("div", "", "buttons");
      actions.append(anchor("./play.html?replay="+bot.file+"&step="+bot.start+"&seat="+bot.seat+"&autoplay=1","▶ 觀戰","watch"));
      if (j<=n) {
        if (resume(j)) actions.append(anchor(link(j)+"&resume=1","續局","primary"));
        actions.append(anchor(link(j),resume(j)?"新一局":cleared(j)?"再戰":"挑戰",j===n&&!resume(j)?"primary":"secondary"));
      } else {
        actions.append(el("span","鎖定","lock"),anchor(practice(j),"練習","secondary"));
      }
      const stat = el("div",bot.rate+"%","stat");
      stat.append(el("small","AI 得分率"));
      row.append(el("b",cleared(j)?"✓":number(j),"num"),identity,stat,actions);
      $("ladder").append(row);
    });
  }
  function results() {
    const list = $("candidates");
    for (const group of window.DCSelection || []) {
      list.append(el("h3",group.name));
      group.scripts.forEach(s => list.append(el("p",(s.chosen?"出線　":"　　　")+s.path+"　·　"+s.pts+" / 42　·　"+s.errors+" 次後備動作")));
    }
    const faults = stages.filter(s=>s.errors).map(s=>s.name+" 有 "+s.errors+" 次").join("，");
    $("limits").textContent = faults ? "腳本錯誤或逾時會改用隨機合法操作。循環賽中"+faults+"。排名同時反映穩定性。" : "今次循環賽冇使用後備動作。";
  }
  function navigate() {
    populate();
    if (["#climb","#method"].includes(location.hash)) {
      $(location.hash.slice(1)).scrollIntoView();
    } else window.scrollTo(0,0);
  }
  navigate();
  window.addEventListener("hashchange",navigate);
  window.addEventListener("pageshow",populate);
  window.addEventListener("storage",populate);
})();