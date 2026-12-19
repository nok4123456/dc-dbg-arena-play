// Index public turn events by frame. Skipping an animation shows the same
// completed turn as playing every frame, including any purchases before a pause.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const snapshots = new WeakMap();
  let session, runs, focus, lastRow;
  const blank = () => ({plays:0,peak:0,buys:[],live:true,card:null});

  function prepare(data, previous) {
    if (session !== data.live_id) {
      session=data.live_id;
      runs={};
      focus=null;
      lastRow=null;
      previous=null;
    }
    const me=data.human_seat;
    const key="dc-public-turn:"+session;
    const resume=!previous && !data.post_human_state && !data.ai_step_frames?.length && data.total_steps>0;
    if (resume) {
      try {
        const saved=JSON.parse(window.DCRoad.read(key));
        if (saved?.step===data.total_steps && saved.runs && Number.isInteger(saved.focus)) {
          runs=saved.runs;
          focus=saved.focus;
          lastRow=(data.state.obs||data.state).line_up.map(c=>c.instance_id);
          snapshots.set(data.state,{byId:JSON.parse(JSON.stringify(runs)),focus,rotated:false});
          return;
        }
      } catch { /* An older game may have no public turn summary. */ }
    }
    let prior=(previous?.recentEvents||[]).map(eventKey);
    let rotated=false;
    function eventKey(e) {
      return [e.event_type,e.player_id,e.card_instance_id,e.card_id,e.payload?.turn_number].join("/");
    }
    function record(raw) {
      if (!raw) return;
      const obs=raw.obs||raw;
      const events=obs.recent_events||[];
      const keys=events.map(eventKey);
      // The public event list rolls over after 25 entries.
      let common=Math.min(prior.length,keys.length);
      while (common && !prior.slice(-common).every((key,i)=>key===keys[i])) common--;
      for (const e of events.slice(common)) {
        const id=e.player_id;
        if (id==null || id===me) continue;
        if (e.event_type==="ON_TURN_START") {
          runs[id]=blank();
          focus=id;
          continue;
        }
        const r=runs[id] ??= blank();
        if (e.event_type==="ON_CARD_PLAYED") {
          r.plays++;
          r.card=e.card_id;
        } else if (e.event_type==="ON_CARD_BOUGHT") {
          r.buys.push({card:e.card_id,instance:e.card_instance_id,boss:e.source_zone==="SUPER_VILLAIN_STACK"});
        } else if (e.event_type==="ON_CARD_GAINED" && e.card_id && r.live &&
            ["LINE_UP","KICK_STACK","MAIN_DECK"].includes(e.source_zone) &&
            !r.buys.some(b=>b.instance===e.card_instance_id)) {
          r.buys.push({card:e.card_id,instance:e.card_instance_id,gain:true});
        } else if (e.event_type==="ON_TURN_END") {
          r.live=false;
        }
      }
      prior=keys;
      for (const p of obs.opponents||obs.players||[]) {
        if (p.player_id===me) continue;
        const r=runs[p.player_id];
        if (r?.live) r.peak=Math.max(r.peak,p.power);
      }
      if (obs.game_over) {
        for (const r of Object.values(runs)) r.live=false;
      }
      const row=obs.line_up.map(c=>c.instance_id);
      if (lastRow && row.length>=5 && lastRow.length===row.length &&
          lastRow.slice(2).every((id,i)=>id===row[i]) &&
          row.slice(-2).every(id=>!lastRow.includes(id))) rotated=true;
      lastRow=row;
      const byId={};
      for (const [id,r] of Object.entries(runs)) byId[id]={...r,buys:r.buys.slice()};
      snapshots.set(raw,{byId,focus,rotated});
    }
    record(data.post_human_state);
    for(const frame of data.ai_step_frames||[]) record(frame.state);
    record(data.state);
    if (resume) {
      // A legacy save can recover purchases, but no previous peak.
      for (const run of Object.values(snapshots.get(data.state).byId)) {
        if (!run.live) run.peak=null;
      }
      for (const run of Object.values(runs)) if (!run.live) run.peak=null;
    }
    if (document.body.dataset.noSave !== "true" && focus!==null) {
      if ((data.state.obs||data.state).game_over) {
        try { localStorage.removeItem(key); } catch {}
      } else {
        window.DCRoad.store(key,JSON.stringify({step:data.total_steps,runs,focus}));
      }
    }
  }

  function text(tag,cls,value) {
    const el=document.createElement(tag);
    el.className=cls;
    el.textContent=value;
    return el;
  }
  function paint(api, mobile) {
    const {state,view}=api;
    const data=state.payload;
    const frame=snapshots.get(data.state);
    const mine=data.human_seat;
    const seats=[...$("opponent-panel").querySelectorAll(".player-title")];
    const name=id=>api.localizedCardName(id,state.catalog.cards[id]?.name||id);
    const purchase=b=>(b.boss?"擊敗 ":b.gain?"取得 ":"買入 ")+name(b.card);
    const chosen=frame?.focus ?? (mine+1)%view.players.length;
    const strip=$("foe-strip");
    seats.forEach((seat,i)=>{
      const pid=(mine+i+1)%view.players.length;
      const p=view.players[pid];
      const r=frame?.byId[pid];
      const onTurn=view.activePlayerId===pid && !view.gameOver;
      const live=!view.gameOver && (r ? r.live : onTurn);
      const played=r?.plays??p.played.length;
      const power=live ? p.power : r ? (r.peak??"—") : 0;
      const label=seat.querySelector(".pill").textContent.replace(/^P\d+ · /,"");
      const hero=seat.querySelector(".hero-tag").textContent;
      const bought=r?.buys.map(purchase)||[];
      const detail=bought.length ? bought.join("、") :
        live && r?.card ? "打出 "+name(r.card) : r && !live ? "未購牌" : hero;
      const metric=live?"戰力":r?"最高戰力":"戰力";
      const total="出牌 "+played+" 張";
      const powerText=metric+" "+power;
      const line=text("div","rival-log","");
      line.classList.toggle("charged",power>=10);
      line.append(text("strong","",live?"行動中":r?"上回合":"準備中"),
        text("b","",powerText),text("span","",total),text("span","",detail));
      seat.parentElement.after(line);
      if (!mobile || pid!==chosen) return;
      const avatar=seat.querySelector("img").cloneNode();
      avatar.alt="";
      const info=text("span","rival-info","");
      const caption=seats.length>1 ? "P"+pid+" · "+hero : label;
      const headline=bought.length>1 ? bought.at(-1)+" 等 "+bought.length+" 張" : detail;
      info.append(text("b","",caption),text("small","",headline));
      const stats=text("span","rival-stats","");
      stats.append(text("b","",total),text("small","",live?"本回合":r?"上回合":"待機"));
      const amount=text("strong","rival-power","");
      amount.append(text("b","",String(power)),text("small","",metric));
      const increased=live && strip.dataset.actor===String(pid) && power>Number(strip.dataset.power);
      strip.dataset.actor=pid;
      strip.dataset.power=power;
      strip.classList.toggle("charged",power>=10);
      strip.classList.toggle("acting",live);
      strip.replaceChildren(avatar,info,stats,amount);
      strip.setAttribute("aria-label",[caption,hero,total,powerText,detail,"查看全部對手"].join("，"));
      strip.onclick=()=>document.getElementById("pocket-foes").click();
      if (increased && state.animSpeed && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        amount.firstChild.animate([{transform:"scale(1.35)",color:"#fff"},{transform:"scale(1)"}],
          {duration:state.animSpeed===2?170:330,easing:"ease-out"});
      }
    });
    const market=$("supply-strip");
    market.classList.toggle("refreshed",Boolean(frame?.rotated));
    return Boolean(frame?.rotated);
  }
  window.DCRival={prepare,paint};
})();
