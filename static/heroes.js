(() => {
  "use strict";
  // Original lines for the selection screen. The card rules come from the catalogue.
  const profiles = {
    batman:["#ffdc39","#82301e","黑夜騎士","裝備強化","他們以為燈熄了，就沒有人看得見。","優先收集能抽牌的裝備。真言套索既能防禦，也能在你的回合提供額外戰力。"],
    superman:["#67ddff","#1647a3","鋼鐵之軀","超能力連擊","只要還有人在呼救，我就聽得見。","飛踢能穩定提供戰力，再配合其他名稱的超能力牌，讓每次出招都能發揮加成。"],
    the_flash:["#ffcc35","#b81724","極速先鋒","連鎖抽牌","你聽見雷聲的時候，我已經回來了。","盡早取得抽牌效果。先打出能抽牌的卡，再決定如何運用新手牌。"],
    green_lantern:["#69ffae","#006e52","翡翠守衛","多元組合","意志所及，皆可成形。","收集不同名稱的低費牌，以抽牌效果提高同一回合湊齊三張的機會。"],
    wonder_woman:["#ffbb78","#99234b","亞馬遜戰士","反派追擊","把戰場交給我。讓身後的人走完回家的路。","購入反派可增加下一回合的手牌。留意市場上能同時提供攻擊與戰力的反派。"],
    aquaman:["#40fbeb","#036b98","深海之王","牌頂調度","潮水已經轉向。現在，輪到海洋反擊。","將關鍵牌放到牌庫頂，再用抽牌效果立即取回。也可保留至下一回合。"],
    cyborg:["#a4dfff","#46419e","機械先鋒","雙系協同","演算已經結束。接下來，靠我的判斷。","兼顧裝備和超能力。先用裝備抽牌，再尋找觸發戰力加成的機會。"]
  };
  const $=id=>document.getElementById(id);
  const dialog=document.createElement("dialog");
  dialog.id="hero-select";
  dialog.setAttribute("aria-labelledby","pick-title");
  dialog.innerHTML='<div class="pick-top"><h2 id="pick-title">英雄選擇</h2><strong id="pick-opponent"></strong></div>'+
    '<div id="hero-stage"><div id="hero-backdrop"></div><div class="hero-print"><img id="hero-full" src="./static/card_images/hero_batman.jpg" alt=""></div>'+
    '<article class="hero-intro"><small id="hero-epithet"></small><h3 id="hero-true-name"></h3><em id="hero-latin"></em>'+
    '<blockquote id="hero-quote"></blockquote></article>'+
    '<section class="hero-rules"><strong id="hero-style"></strong><p id="pick-ability"></p><p id="hero-plan"></p></section></div>'+
    '<div id="pick-list" aria-label="可選英雄"></div>'+
    '<div class="pick-bottom"><button id="pick-exit" type="button"></button><span id="pick-warning" hidden>開始新局會取代本關的續玩進度，已通關紀錄會保留。</span>'+
    '<button id="pick-play" type="button"></button></div>';
  document.body.append(dialog);
  function choose({catalog,initial,opponent,restart=false,party=false}) {
    const list=$("pick-list");
    const ids=Object.keys(profiles).filter(k=>catalog.heroes[k]);
    const name=id=>window.DCI18n.heroName(id,catalog.heroes[id].name).split(" (")[0];
    const art=id=>catalog.image_manifest.heroes[id];
    let selected=ids.includes(initial)?initial:ids[0], current;
    $("pick-opponent").textContent=opponent;
    $("pick-exit").textContent=party?"取消":"← 返回大廳";
    $("pick-exit").onclick=()=>dialog.close("cancel");
    $("pick-warning").hidden=!restart;
    const motion=!matchMedia("(prefers-reduced-motion: reduce)").matches &&
      window.DCRoad?.read("dc-speed-v2")!=="0" && !document.body.classList.contains("motion-off");
    function preview(id) {
      const [accent,shadow,title,style,line,tip]=profiles[id];
      for(const b of list.children) {
        b.setAttribute("aria-pressed",String(b.value===selected));
        b.classList.toggle("preview",b.value===id);
      }
      dialog.dataset.preview=id;
      dialog.style.setProperty("--pick-gold",accent);
      dialog.style.setProperty("--pick-shade",shadow);
      $("pick-play").textContent=(party?"確認選擇":"確認出戰")+"　"+name(selected)+"　→";
      if(id===current)return;
      current=id;
      $("hero-full").src=art(id);
      $("hero-full").alt=name(id)+"完整英雄卡";
      $("hero-backdrop").style.backgroundImage='url("'+art(id)+'")';
      $("hero-epithet").textContent=title;
      $("hero-true-name").textContent=name(id);
      $("hero-latin").textContent=catalog.heroes[id].name;
      $("hero-quote").textContent="「"+line+"」";
      $("hero-style").textContent=style;
      $("pick-ability").textContent=window.DCI18n.heroText(id,catalog.heroes[id].ability_text);
      $("hero-plan").textContent=tip;
      if(motion && typeof dialog.animate==="function"){
        const image=$("hero-full");
        const text=dialog.querySelector(".hero-intro");
        for(const n of [image,text]) n.getAnimations().forEach(a=>a.cancel());
        image.animate([{transform:"translate(-10%,3%) rotate(-6deg) scale(.91)",opacity:.42},
          {transform:"translateX(1%) scale(1.013)",opacity:1,offset:.72},{transform:"none"}],{duration:330,easing:"ease-out"});
        text.animate([{transform:"translateX(25px)",opacity:.32},{transform:"none",opacity:1}],{duration:230,easing:"ease-out"});
      }
    }
    list.replaceChildren();
    for (const id of ids) {
      const b=document.createElement("button");
      b.type="button";
      b.value=id;
      const portrait=new Image();
      portrait.src=art(id);
      portrait.alt="";
      b.append(portrait,name(id));
      b.onpointerenter=e=>{if(e.pointerType==="mouse")preview(id);};
      b.onfocus=()=>preview(id);
      b.onclick=()=>{ selected=id; preview(id); };
      b.onkeydown=e=>{
        if(!["ArrowRight","ArrowLeft"].includes(e.key))return;
        e.preventDefault();
        list.children[(ids.indexOf(id)+(e.key==="ArrowLeft"?-1:1)+ids.length)%ids.length].focus();
      };
      list.append(b);
    }
    list.onpointerleave=()=>preview(selected);
    list.onfocusout=e=>{if(!list.contains(e.relatedTarget))preview(selected);};
    dialog.returnValue="";
    list.querySelectorAll("button").forEach(b=>b.autofocus=b.value===selected);
    dialog.showModal();
    dialog.scrollTop=0;
    preview(selected);
    return new Promise(resolve=>{
      $("pick-play").onclick=()=>dialog.close("play");
      dialog.onclose=()=>resolve(dialog.returnValue==="play"?selected:null);
    });
  }
  window.DCHeroes={choose};
})();
