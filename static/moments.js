(() => {
  "use strict";
  // Steps are the number of completed actions, immediately before the AI purchase.
  // Keep the first purchase separate from later purchases and re-evaluations.
  const puzzles = [
    {
      file: "0044", seat: 1, step: 37, power: 4, ai: "Gemini 4 Carbon", correct: 1,
      title: "買戰力，定留一手防禦？",
      lead: "兩張都要 3 點。呢一步你只可以買其中一張。",
      options: [
        ["kick", "飛踢", "3 點", "下次打出，穩定加 2 戰力。"],
        ["super_speed", "神速力", "3 點", "打出抽一張，遇襲可棄掉防禦再抽兩張。"]
      ],
      why: "Carbon 畀神速力 9.9 分、飛踢 8.4 分。佢睇重抽牌同防禦。飛踢就更容易令下一手湊夠戰力。",
    },
    {
      file: "0011", seat: 0, step: 33, power: 5, ai: "Gemini 4 Neon", correct: 0,
      title: "即刻加速，定儲套裝分？",
      lead: "兩張都要用盡 5 點。揀一張加入你嘅牌組。",
      options: [
        ["the_dark_knight", "黑暗騎士", "5 點", "再抽到時加 3 戰力，仲攞走市場所有裝備。"],
        ["green_arrow", "綠箭俠", "5 點", "加 2 戰力。另有四張英雄時，終局值 5 VP。"]
      ],
      why: "Neon 為黑暗騎士評 29.18 分，綠箭俠 14.19 分。佢重視額外戰力同免費裝備，套裝分要之後湊齊先有。",
    },
    {
      file: "0011", seat: 1, step: 103, power: 11, ai: "GPT-6.3 Astra", correct: 0,
      title: "搶第一個首領，定買兩張主力？",
      lead: "你啱啱複製咗湄拉。兩個組合都用盡 11 點，揀第一步買乜。",
      options: [
        ["ras_al_ghul", "雷肖古 ＋ 毒藤女", "8 + 3", "先攞首領 4 VP，阻止 Neon 搶走。"],
        ["heat_vision", "熱射線 ＋ 綠箭俠", "6 + 5", "加強戰力，之後可清走弱牌同湊英雄套裝。"]
      ],
      why: "Astra 先打首領，再買毒藤女。取消首領額外加分嘅版本就買熱射線同綠箭俠。兩邊其後各自重新判斷。",
      alt: "正式版輸 57 比 94，另一版贏 107 比 69。"
    },
    {
      file: "0072", seat: 0, step: 66, power: 8, ai: "GPT-6.3 Astra", correct: 1,
      title: "下次多 5 戰力，定今日攞 4 VP？",
      lead: "剛好夠打低雷肖古。上一次搶首領未必着數，換呢副牌又點？",
      options: [
        ["super_strength", "超級力量", "7 點", "每次打出加 5 戰力，終局值 2 VP。"],
        ["ras_al_ghul", "雷肖古", "8 點", "即取 4 VP，之後打出加 3 戰力。"]
      ],
      why: "Astra 估計搶首領同阻止對方得分嘅價值更高。今次多出嘅 2 VP，啱啱就係最後嘅分差。",
      alt: "正式版贏 60 比 58，改買超級力量嘅版本輸 71 比 98。"
    },
    {
      file: "0085", seat: 1, step: 253, power: 11, ai: "GPT-6.3 Astra", correct: 1,
      title: "直接打小丑，定湊裝備分？",
      lead: "你係水行俠。低費牌有機會放上牌頂，即刻影響下一手。",
      options: [
        ["utility_belt", "萬能腰帶 ＋ 兩張飛踢", "5 + 3 + 3", "腰帶湊齊裝備值 5 VP，加兩張飛踢可取 7 VP。"],
        ["the_joker", "小丑", "10 點", "攞 5 VP，令對手買唔到呢個首領。"]
      ],
      why: "正式版先取小丑，放棄搶首領額外加分嘅版本先買腰帶，再買兩張飛踢。後者更重視成套後嘅勝分。",
      alt: "正式版僅輸 68 比 69，另一版贏 83 比 66。"
    }
  ];
  function play({state, load, seek, take, act, speed, label, image}, i) {
    const puzzle = puzzles[i];
    const zone = document.getElementById("arena-guide");
    const shell = document.body;
    let generation = 0, motion = false;
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const prefix = '<div class="overline">關鍵一手　' + (i+1) + ' / ' + puzzles.length + '　·　' + puzzle.ai + '</div>';
    const button = (text, fn, cls="") => {
      const b=document.createElement("button");
      b.className="guide-btn "+cls;
      b.textContent=text;
      b.addEventListener("click",fn);
      zone.append(b);
      return b;
    };
    let bindings;
    function clear() {
      bindings?.abort();
      document.querySelectorAll(".marked-a,.marked-b").forEach(el => { el.classList.remove("marked-a","marked-b"); el.removeAttribute("role"); el.removeAttribute("aria-label"); el.removeAttribute("tabindex"); });
    }
    function fail() {
      zone.innerHTML=prefix+"<p>未能開啟呢個回合，請重新載入。</p>";
      button("重新載入",()=>location.reload());
    }
    function mark() {
      clear();
      bindings = new AbortController();
      puzzle.options.forEach(([id,name], k) => {
        const sel=id==="kick"?'[data-anchor-id="kick-stack"]':'[data-card-id="'+id+'"]';
        document.querySelectorAll("#board-center "+sel).forEach(el=>{
          el.classList.add(k===0?"marked-a":"marked-b");
          el.tabIndex=0;
          el.setAttribute("role","button");
          el.setAttribute("aria-label",(k===0?"A ":"B ")+name);
          el.addEventListener("click",()=>reveal(k),{signal:bindings.signal});
          el.addEventListener("keydown",e=>{
            if (e.key==="Enter" || e.key===" ") { e.preventDefault(); reveal(k); }
          },{signal:bindings.signal});
        });
      });
    }
    async function enter(k) {
      const view=state.prevStateSnapshot;
      if (motion || view.step!==puzzle.step || view.currentActorId!==puzzle.seat) return;
      ++generation;
      motion=true;
      clear();
      zone.innerHTML=prefix+"<p>接手中，準備執行你揀嘅第一步…</p>";
      document.getElementById("takeover-seat").value=String(puzzle.seat);
      await take(puzzle.step);
      if (state.mode!=="live") { motion=false; fail(); return; }
      shell.classList.remove("puzzle");
      shell.classList.add("playing-choice");
      const action=state.prevStateSnapshot.legalActions.find(a=>a.action_type==="BUY_CARD"&&a.card_id===puzzle.options[k][0]);
      zone.innerHTML=prefix+'<h2>輪到你繼續</h2><p></p><a href="./play.html?moment='+(i+1)+'">返回呢一題</a>';
      zone.querySelector("p").textContent=action?"已揀「"+puzzle.options[k][1]+"」。先執行第一張，餘下戰力由你分配。":"牌局已接手，請自行選牌。";
      if (action) await act(action.action_idx);
    }
    function reveal(k) {
      clear();
      document.getElementById("card-zoom-preview").classList.add("hidden");
      const same=k===puzzle.correct;
      const letter=n=>n===0?"A":"B";
      window.DCRoad.store("dc-choice-2:"+(i+1),letter(k));
      zone.innerHTML=prefix+"<h2>"+(same?"你同 AI 揀法一樣":"你同 AI 揀咗兩條路")+"</h2>"+
        "<p>你揀 "+letter(k)+" · "+puzzle.options[k][1]+"<br>AI 揀 "+letter(puzzle.correct)+" · "+puzzle.options[puzzle.correct][1]+"</p>"+
        '<p class="explain">'+puzzle.why+"</p>"+
        (puzzle.alt?'<details><summary>睇兩條路線最後比分</summary><p>'+puzzle.alt+' 後續出牌亦有變化。</p><a href="./play.html?replay=cup_duels_'+puzzle.file+'.json&step='+puzzle.step+'&autoplay=1">睇另一版重播 ↗</a></details>':"");
      const next = i+1 < puzzles.length;
      button(next?"下一題　→":"完成練習　→",()=>location.assign(next?"./play.html?moment="+(i+2):"./index.html#climb"),"main").focus({preventScroll:true});
      button("照我揀嘅買第一張，再接手",()=>enter(k));
      button("睇 AI 點出牌",()=>location.assign("./play.html?replay=cup_main_"+puzzle.file+".json&step="+puzzle.step+"&autoplay=1"));
      button("再揀一次",ask,"flat");
    }
    function ask() {
      const v=state.prevStateSnapshot;
      if (!v || v.step!==puzzle.step || v.currentActorId!==puzzle.seat ||
          v.players[puzzle.seat].power!==puzzle.power ||
          !puzzle.options.every(([id])=>v.legalActions.some(a=>a.card_id===id&&a.action_type==="BUY_CARD"))) {
        fail(); return;
      }
      mark();
      zone.innerHTML=prefix+'<span class="hold">已暫停　·　到你揀</span><h2>'+puzzle.title+'</h2><p>你有 <b>'+puzzle.power+" 點戰力</b>。"+puzzle.lead+"</p>";
      puzzle.options.forEach(([id,name,cost,note], k)=>{
        const b=button("",()=>reveal(k),"option option-"+k);
        b.innerHTML='<img alt="" src="'+image(id)+'"><span><strong>'+(k?"B":"A")+"　"+name+"</strong><small>"+cost+"　·　"+note+"</small></span>";
      });
      button("重播頭幾步",()=>run(false),"flat");
      if (matchMedia("(max-width: 900px)").matches) zone.scrollIntoView({block:"start"});
      zone.querySelector("h2").tabIndex=-1;
      zone.querySelector("h2").focus({preventScroll:true});
    }
    async function run(skip) {
      const token=++generation;
      motion=true;
      clear();
      const start=skip?puzzle.step:puzzle.step-4;
      for (let j=start;j<=puzzle.step;j++) {
        if (j!==start && speed()) await wait(speed()===2?480:920);
        if (generation!==token) return;
        if (!(await seek(j))) { if (generation===token) fail(); return; }
        if (generation!==token) return;
        if (j===puzzle.step) break;
        const v=state.prevStateSnapshot;
        zone.innerHTML=prefix+"<h2>睇住戰力點樣累積</h2><p>第 "+v.turnNumber+" 回合　·　再過 "+(puzzle.step-j)+" 步就輪到你揀。</p><div class='countdown'><b>"+v.players[puzzle.seat].power+"</b> 戰力</div><p class='move'></p>";
        zone.querySelector(".move").textContent=label(v.legalActions.find(a=>a.action_idx===state.payload.next_step?.action_idx)||{label:""}) || "準備出牌";
        button("直接去選擇",()=>run(true));
      }
      motion=false;
      ask();
    }
    async function begin() {
      shell.classList.add("puzzle");
      zone.hidden=false;
      zone.innerHTML=prefix+"<p>正在載入當時嘅牌局…</p>";
      state.viewMode="player:"+puzzle.seat;
      if (!(await load("cup_main_"+puzzle.file+".json",false))) { fail(); return; }
      await run(speed()===0);
    }
    return begin();
  }
  window.DCMoments={play,count:puzzles.length};
})();