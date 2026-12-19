(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const el = (tag,text) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    return n;
  };
  const tr = window.DCI18n;
  const stages = window.DCSeason;
  let count = 3, hero = "batman";
  let selected = [stages.length-1,8,0,12];
  function setup(catalog) {
    const heroes = Object.keys(catalog.heroes);
    const name = id => tr.heroName(id,catalog.heroes[id].name).split(" (")[0];
    const portrait = id => {
      const image = el("img");
      image.src = catalog.image_manifest.heroes[id];
      image.alt = "";
      return image;
    };
    const ready = new Set(catalog.contestants.filter(c=>c.ast_valid).map(c=>c.id));
    const available = stages.map((s,i)=>i).filter(i=>ready.has(stages[i].bot));
    if (available.length<4) throw Error("Missing bots");
    const pick = () => available.filter(i=>!selected.includes(i));
    selected.forEach((id,i)=>{ if (!available.includes(id)) selected[i]=pick()[0]; });
    function draw() {
      window.DCDuel.show(count===1);
      document.querySelectorAll("#heroes button").forEach(b => b.setAttribute("aria-pressed",String(b.value===hero)));
      document.querySelectorAll("#sizes button").forEach(b => b.setAttribute("aria-pressed",String(+b.value===count)));
      $("gift").replaceChildren(el("strong","你的英雄 · "+name(hero)),el("span",tr.heroText(hero,catalog.heroes[hero].ability_text)));
      $("roster").replaceChildren();
      const other = heroes.filter(id=>id!==hero);
      for (let i=0; i<count; i++) {
        const p = el("article");
        const id = count===1 ? hero : other[i];
        const heading = el("div");
        heading.append(portrait(id),el("strong","P"+(i+1)+" · "+name(id)));
        const select = el("select");
        select.setAttribute("aria-label","對手 "+(i+1));
        available.forEach(k=>{
          const opt = new Option("#"+(stages.length-k)+"　"+stages[k].name,String(k));
          opt.selected = selected[i]===k;
          select.append(opt);
        });
        select.onchange = () => {
          const next = Number(select.value);
          const old = selected.indexOf(next);
          if (old !== -1) selected[old] = selected[i];
          selected[i] = next;
          draw();
          $("roster").querySelectorAll("select")[i].focus();
        };
        p.append(heading,select,el("span",stages[selected[i]].style));
        $("roster").append(p);
      }
      $("start").textContent = "開戰　你 + "+count+" AI　→";
      $("start").disabled = false;
    }
    for (const id of heroes) {
      const b = el("button");
      b.type = "button";
      b.value = id;
      b.append(portrait(id),el("strong",name(id)));
      b.onclick = () => {hero=id; draw();};
      $("heroes").append(b);
    }
    for (let i=1;i<=4;i++) {
      const b = el("button",i+" AI");
      b.type = "button";
      b.value = String(i);
      b.onclick = () => {count=i; draw();};
      $("sizes").append(b);
    }
    $("full-roster").disabled=false;
    $("full-roster").onclick = async () => {
      const picked = await window.DCHeroes.choose({catalog,initial:hero,opponent:"多人對戰",party:true});
      if(picked){ hero=picked; draw(); }
    };
    $("mix").onclick = () => {
      selected = [];
      for (let i=0;i<4;i++) {
        const options = pick();
        selected.push(options[Math.floor(Math.random()*options.length)]);
      }
      draw();
    };
    $("party").onsubmit = e => {
      e.preventDefault();
      const params = new URLSearchParams({hero,seat:"0",seed:String(1+Math.floor(Math.random()*999999))});
      if (count===1) params.set("duel",window.DCDuel.mode);
      selected.slice(0,count).forEach(k => params.append("challenge",stages[k].bot));
      location.assign("./play.html?"+params);
    };
    draw();
  }
  fetch("./catalog.json").then(res=>res.json()).then(setup).catch(()=>{
    $("gift").textContent = "";
    $("error").textContent = "未能載入對手或英雄，請重新整理，或者用進階開局。";
  });
})();
