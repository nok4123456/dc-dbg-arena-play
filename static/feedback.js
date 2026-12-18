(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const road = window.DCRoad;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let live, noteTimer, voiceTimer, lastTalk = -5, pendingTalk, hold = 0;
  let muted = road.read("dc-speech") === "off";
  const mute = $("voice-switch");
  function setVoice(){
    mute.setAttribute("aria-pressed",String(!muted));
    mute.textContent = muted ? "對白關" : "對白開";
    mute.title = "按局勢觸發嘅本機對手對白";
  }
  setVoice();
  mute.onclick = () => {
    muted = !muted;
    road.store("dc-speech",muted?"off":"on");
    if(muted){ pendingTalk=null; $("rival-line").hidden=true; }
    setVoice();
  };
  $("rival-line").onclick = () => { $("rival-line").hidden=true; };
  const voices = {
    flash:["我買嘢好快㗎。你慢慢諗，我唔催你。","喂，個首領我瞄咗好耐㗎喎！","遲咗一步喇，呢個首領我收先。","唔對路，今次到我追你。","追到我先好諗住贏呀！","你仲有幾多招？我就嚟冇貨喇。"],
    deepseek:["慢慢嚟，我仲喺度鋪路。","你搶咗呢個首領，我要改變計劃喇。","呢幾分我儲咗好耐，終於入袋。","首領落後緊。再等就遲喇。","我手上多幾個首領，睇吓你點追。","呢場有啲難打，仲要計清楚先出手。"],
    gemini:["睇吓邊個先湊到靚組合。","咁都夠戰力？我睇少咗你。","呢個首領啱晒我副牌，多謝！","你打低咁多首領，等我諗諗點拆局。","首領我暫時領先，唔好畀我再搶到。","有冇發現我一路等緊邊張牌？"],
    other:["呢鋪試吓鬥快，定係鬥耐力？","再畀你咁樣搶落去，我就麻煩喇。","呢位首領跟我走先。你睇中下一位？","首領畀你搶先咗，我要追返。","首領我搶得多，睇吓你仲有咩後着。","呢鋪真係要打到最後一張先知。"]
  };
  // Use only public information (round, defeated bosses and revealed power).
  function planTalk(before,after,payload) {
    if (live!==payload.live_id) {
      live=payload.live_id;
      lastTalk=Number(road.read("dc-talk:"+live)||-5);
      pendingTalk=null;
      $("rival-line").hidden=true;
    }
    if (!before || !payload.human_anim || after.gameOver || muted || document.body.classList.contains("lesson")) return;
    const me = payload.human_seat;
    const foes = after.players.filter(p=>p.player_id!==me);
    const beat = p => p.super_villains_defeated > before.players[p.player_id].super_villains_defeated;
    const taker = foes.find(beat);
    const myBoss = beat(after.players[me]);
    const t=after.turnNumber;
    const roundStart=before.turnNumber!==t;
    if (!taker && !myBoss && !(roundStart && t>=2)) return;
    if (t-lastTalk < (taker||myBoss?2:3)) return;
    const foe=taker || foes[Math.floor((t-1)/3)%foes.length];
    const bot=payload.seat_bot_types?.[foe.player_id];
    const stage=road.stages.find(s=>s.bot===bot);
    const who=stage?.name || "P"+foe.player_id+" · "+foe.name;
    const voice=/deepseek.*flash/i.test(who)?"flash":/deepseek/i.test(who)?"deepseek":/gemini/i.test(who)?"gemini":"other";
    const lead=foe.super_villains_defeated-after.players[me].super_villains_defeated;
    const cue=taker?2:myBoss?1:t<=3?0:lead<0?3:lead>0?4:5;
    const line=voices[voice][cue];
    const alternate=["等陣，你今次用咩打法？","又係你！下一個我要搶返。","我再收一個，呢鋪有得打。","要追返你，個個首領都唔可以放過。","我睇住你㗎，唔會咁易畀你反超。","打到咁緊湊，你估邊個會贏？"];
    pendingTalk={who,hero:foe.hero_id,t,line:line===road.read("dc-last-line:"+voice)?alternate[cue]:line,voice};
  }
  function speak(view,api) {
    const box=$("rival-line");
    if(view.gameOver || api.state.aiQueueActive || view.currentDecision?.decision_type!=="MAIN_PHASE" || muted || !api.state.liveId){
      box.hidden=true;
      return;
    }
    if(!pendingTalk) return;
    const {who,hero,t,line,voice}=pendingTalk;
    pendingTalk=null;
    lastTalk=t;
    road.store("dc-talk:"+live,String(t));
    road.store("dc-last-line:"+voice,line);
    $("voice-hero").src=api.heroImgUrl(hero);
    $("voice-name").textContent=who;
    $("voice-copy").textContent=line;
    box.hidden=false;
    clearTimeout(voiceTimer);
    voiceTimer=setTimeout(()=>{box.hidden=true;},5200);
  }
  function clear() {
    hold=0;
    document.querySelectorAll(".draw-flight").forEach(n=>n.remove());
    document.querySelectorAll(".landing").forEach(n=>n.classList.remove("landing"));
  }
  function deal(cards,pid,api,fast) {
    const deck=document.querySelector('[data-anchor-id="deck-'+pid+'"]');
    const dests=[];
    const anchor=$("pocket-deck");
    const origin=(anchor.offsetWidth ? anchor : deck)?.getBoundingClientRect();
    for(const c of cards) {
      const tile=$("self-panel").querySelector('[data-anchor-id^="hand-"] [data-instance-id="'+c.instance_id+'"]');
      if (!tile) continue;
      const dest=tile.getBoundingClientRect();
      if (dest.width && dest.top<innerHeight && dest.bottom>0) dests.push({tile,dest,c});
    }
    for (const [i,{tile,dest,c}] of dests.entries()) {
      tile.classList.remove("deal-in");
      tile.classList.add("landing");
      const ghost=document.createElement("div");
      ghost.className="draw-flight";
      const img=new Image();
      img.src=api.cardImgUrl(c.card_id);
      img.alt="";
      ghost.append(img);
      const x=origin?.width?origin.x+origin.width/2:innerWidth-45;
      const y=origin?.width?origin.y+origin.height/2:innerHeight*.55;
      const lag=(fast?32:68)*Math.min(7,i);
      const duration=fast?255:465;
      const dx=x-dest.x-dest.width/2, dy=y-dest.y-dest.height/2;
      Object.assign(ghost.style,{left:dest.x+"px",top:dest.y+"px",width:dest.width+"px",height:dest.height+"px"});
      $("fx-layer").append(ghost);
      const anim=ghost.animate([
        {transform:"translate("+dx+"px,"+dy+"px) scale(.23) rotate(13deg) rotateY(180deg)"},
        {transform:"translate("+dx*.54+"px,"+(dy*.55-45)+"px) scale(.75) rotate(-9deg) rotateY(98deg)",offset:.44},
        {transform:"translateY(-5px) rotate(-2deg) rotateY(0deg)",offset:.88},
        {transform:"none"}
      ],{duration,delay:lag,fill:"both",easing:"cubic-bezier(.2,.65,.3,1)"});
      const finish=()=>{tile.classList.remove("landing");ghost.remove();};
      anim.onfinish=anim.oncancel=finish;
      hold=Math.max(hold,duration+lag+60);
    }
  }
  function describe(prev,next,act,api){
    const pid=api.state.payload.human_seat;
    const a=prev.players[pid], b=next.players[pid];
    const name=id=>api.localizedCardName(id,api.state.catalog.cards[id]?.name||id);
    const prior=prev.currentDecision;
    const label=prev.legalActions.find(m=>m.label===act.label);
    const id=act.card_id;
    let msg=label?api.localizedActionLabel(label):act.label;
    const type=act.action_type;
    if(type==="END_TURN") msg="結束回合";
    if(type==="PLAY_CARD") msg="打出「"+name(id)+"」";
    if(type==="BUY_CARD") msg=(act.source_zone==="SUPER_VILLAIN_STACK"?"擊敗":"買入")+"「"+name(id)+"」";
    if(type==="CHOOSE_CARD") {
      const verb={CHOOSE_DESTROY:"選擇摧毀",CHOOSE_DISCARD:"選擇棄掉",CHOOSE_GAIN:"獲得",CHOOSE_PLAY_FREE:"免費打出",CHOOSE_PASS_CARD:"選擇傳出"};
      msg=(verb[prior?.decision_type] || "選擇")+"「"+name(id)+"」";
    }
    if(prior?.source_card_id==="nth_metal" && type==="CHOOSE_OPTION"){
      const subject=window.DCChoices.subject(prior,api.state.catalog.cards);
      const what=subject?"「"+name(subject.card_id)+"」":"牌頂";
      msg=label?.option_key==="destroy"?"摧毀"+what:"保留"+what+"在牌庫頂";
    }
    const delta=b.power-a.power;
    if (delta && type!=="END_TURN") msg+="　"+(delta>0?"+":"")+delta+" 戰力";
    const ids=new Set(a.hand.map(c=>c.instance_id));
    const fresh=b.hand.filter(c=>!ids.has(c.instance_id) || type==="END_TURN");
    if (fresh.length) {
      const held=new Set([...(a.discard||[]),...(a.played||[])].map(c=>c.instance_id));
      const moved=type!=="END_TURN" && (fresh.some(c=>held.has(c.instance_id)) && a.deck_count>=fresh.length ||
        prior?.source_card_id==="supergirl" || prior?.source_card_id==="robin" || prior?.source_card_id==="the_bat_signal");
      const shuffled=!moved && b.deck_count+fresh.length>a.deck_count && fresh.length>a.deck_count;
      msg+="　"+(shuffled?"洗牌再":"")+(moved?"入手 ":"抽 ")+fresh.length+" 張";
    }
    if (prior?.source_card_id==="two_face" && type==="CHOOSE_OPTION") msg+=(fresh.length?" · 猜中":" · 未有牌入手");
    if (next.currentDecision?.source_card_id==="nth_metal") msg+="　檢視牌頂";
    return {msg,fresh};
  }
  function update(prev,view,act,api,adjacent) {
    const {state}=api;
    const note=$("player-note");
    if (state.mode!=="live" || view.gameOver) {
      note.hidden=true;
      $("rival-line").hidden=true;
      return;
    }
    speak(view,api);
    const pid=state.payload.human_seat;
    if(!prev || !adjacent || !act || act.actor_id!==pid) {
      if(!prev) note.hidden=true;
      return;
    }
    const {msg,fresh}=describe(prev,view,act,api);
    const motion=state.animSpeed && !reduced.matches;
    const fast=state.animSpeed===2;
    clearTimeout(noteTimer);
    note.textContent=msg;
    note.hidden=false;
    noteTimer=setTimeout(()=>{note.hidden=true;},3000);
    if(!motion) return;
    note.animate([{transform:"translateY(7px)",opacity:0},{transform:"none",opacity:1}],{duration:160});
    if(fresh.length && !$("arrival")) deal(fresh,pid,api,fast);
    const art=document.querySelector("#decision-bar.has-subject .choice-art");
    const reveal=view.currentDecision?.source_card_id==="nth_metal";
    if(art && reveal){
      art.animate([{transform:"perspective(480px) rotateY(92deg) scale(.64)",opacity:.1},
        {transform:"perspective(480px) rotateY(-12deg) scale(1.05)",opacity:1,offset:.77},
        {transform:"rotate(-2deg)"}],{duration:fast?260:540,easing:"ease-out"});
    }
    if(view.currentDecision?.source_card_id==="x_ray_vision"){
      document.querySelectorAll(".choice-btn img").forEach((img,i)=>img.animate(
        [{transform:"perspective(240px) rotateY(90deg)"},{transform:"none"}],
        {duration:fast?220:420,delay:i*50,fill:"backwards"}));
    }
    if(view.players[pid].power!==prev.players[pid].power){
      $("turn-power").animate([{transform:"scale(1)"},{transform:"scale(1.24)",color:"white"},{transform:"scale(1)"}],{duration:fast?200:320});
    }
  }
  window.DCFeedback={clear,planTalk,update,duration:()=>hold};
})();
