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
  const intel = {
    "contestant:deepseek_v4_pro/final.py": "開局會特別重視閃電小子、貓女和神速力。進入後段，會按牌組大小和剩餘首領數調整選牌。",
    "contestant:deepseek_flash/final.py": "先按價格評估牌的價值，經常選擇能立即填補戰力缺口的平價卡。",
    "contestant:codex_sol60/final.py": "一面用攻擊牌干擾對手，一面移除自己牌組中的低效卡。",
    "contestant:codex_luna56/final.py": "重視整副牌再次抽完的速度，讓高價值卡有更多上手機會。",
    "contestant:gemini_4_carbon/final.py": "先提高每回合能花的戰力，再把購牌重心轉向勝利點。",
    "contestant:gemini_4_hydrogen/v4.py": "重視平均每張牌能帶來的戰力，購牌時也會評估額外抽牌的價值。",
    "contestant:codex_sol61/final.py": "避免買入過多低效牌，讓核心卡更快回到手上。",
    "contestant:codex_luna60/final.py": "利用摧毀和抽牌提升牌組效率，縮短兩次抽到主力牌的間隔。",
    "contestant:gemini_4_neon/v2.py": "重視能互相配合的卡牌，會考慮同一回合買入多張牌。",
    "contestant:codex_sol/final.py": "估算雙方分數，判斷應該延長對局還是盡快結束。",
    "contestant:codex_astra60/final.py": "比較多種購牌組合，留意能一起買入的中高費卡。",
    "contestant:codex_terra61/final.py": "重視擊敗首領和收集同名套裝，尤其是自殺突擊隊。",
    "contestant:codex_astra/final.py": "估算新牌在完場前還能打出多少次，在後段優先爭取勝利點。",
    "contestant:codex_ultra/final.py": "重視額外抽牌和高價值回合，會評估新牌對整副牌的影響。"
  };
  function showProfile(index) {
    const target=stages[index];
    const active = index <= unlocked();
    const opened=cleared(index)?"已通關":active?"可挑戰":"通過第 "+number(index-1)+" 關後解鎖";
    $("profile-heading").textContent=target.name;
    $("profile-category").textContent=medals[tier(index)]+" · 第 "+number(index)+" 關　"+opened;
    $("profile-hero").src="./static/card_images/hero_"+target.hero+".jpg";
    $("profile-hero").alt=target.heroName;
    $("profile-style").textContent=target.heroName+"　／　"+target.style;
    $("profile-moves").textContent=intel[target.bot] || target.style;
    $("profile-tip").textContent=target.tip;
    $("profile-watch").href="./play.html?replay="+encodeURIComponent(target.file)+"&seat="+target.seat+"&step="+target.start+"&autoplay=1";
    const go=$("profile-play");
    go.hidden=!active;
    if(active) {
      go.href=link(index)+(resume(index)?"&resume=1":"");
      go.textContent=resume(index)?"繼續對戰　→":"挑戰這一關　→";
    } else go.removeAttribute("href");
    const dialog=$("rival-profile");
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      $("profile-hero").animate([
        {opacity:0, transform:"perspective(500px) rotateY(-74deg) translateX(-15px)"},
        {opacity:1, transform:"perspective(500px) rotateY(0) translateX(0)"}
      ],{duration:350, easing:"ease-out"});
    }
  }

  function route(current) {
    const list=$("route-strip");
    if (list.dataset.focus===String(current) && list.childElementCount===stages.length) return;
    list.dataset.focus=String(current);
    list.replaceChildren(...stages.map((s,index)=>{
      const item=el("button",null,"route-card");
      const art=el("img");
      art.src="./static/card_images/hero_"+s.hero+".jpg";
      art.alt="";
      const passed=cleared(index);
      const state=passed?"已通關":index===current?"目前關卡":"未解鎖";
      item.setAttribute("aria-label","第 "+number(index)+" 關　"+s.name+"　"+state+"，查看對手");
      if (index===current) item.setAttribute("aria-current","step");
      item.classList.toggle("locked",index>current);
      item.append(art,el("b",(passed?"✓ ":"")+number(index)),el("strong",s.name.replace("V4 Pro","V4 Pro")));
      item.onclick=()=>showProfile(index);
      return item;
    }));
    const move=delta=>list.scrollBy({
      left:delta*(list.children[1].offsetLeft-list.children[0].offsetLeft),
      behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"
    });
    $("route-prev").onclick=()=>move(-1);
    $("route-next").onclick=()=>move(1);
    function arrows(){
      $("route-prev").disabled=list.scrollLeft<1;
      $("route-next").disabled=list.scrollLeft+list.clientWidth>=list.scrollWidth-2;
    }
    list.onscroll=arrows;
    function position() {
      if (!list.clientWidth) return;
      list.scrollLeft=list.children[current].offsetLeft-list.children[0].offsetLeft;
      arrows();
    }
    requestAnimationFrame(position);
    if (!list.dataset.watching) {
      list.dataset.watching="yes";
      new ResizeObserver(()=>{
        const item=list.querySelector("[aria-current]");
        if (item && list.clientWidth) list.scrollLeft=item.offsetLeft-list.children[0].offsetLeft;
        arrows();
      }).observe(list);
    }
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
    const myHero = stages.find(s=>s.hero===road.heroFor(i))?.heroName;
    $("current").textContent = target.name;
    $("cover-hero").src = "./static/card_images/hero_"+target.hero+".jpg";
    $("strategy").textContent = "對方英雄 · " + target.heroName;
    $("show-profile").onclick = () => showProfile(i);
    const go = resume(i) ? link(i) + "&resume=1" : link(i);
    $("launch").replaceChildren(anchor(go, resume(i) ? "繼續對戰 · "+myHero+"　→" : finished ? "再戰決賽　→" : "開始挑戰　→","primary"));
    if (resume(i)) $("launch").append(anchor(link(i),"另選英雄開新局","repick"));
    const more = ["#season","#climb","#method","#example"].includes(location.hash);
    $("play-cover").hidden = $("browse-season").hidden = more;
    $("season-info").hidden = $("back-play").hidden = !more;
    document.body.classList.toggle("season-page",more);
    $("route").hidden = more;
    if (!more) { route(i); return; }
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