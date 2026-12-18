(() => {
  "use strict";
  const stages = window.DCSeason || [];
  const medals = ["銅牌", "銀牌", "金牌", "白金", "冠軍"];
  const root = "dc-season-2:";
  const tier = n => Math.min(4, Math.floor(n / 3));
  const number = n => String(n + 1).padStart(2, "0");
  const mode = new URLSearchParams(location.search);
  const key = (n, suffix) => root + n + ":" + stages[n].bot + ":" + suffix;
  const read = k => {
    try { return localStorage.getItem(k); } catch { return null; }
  };
  const store = (k, v) => {
    try { localStorage.setItem(k, v); return true; } catch { return false; }
  };
  const cleared = n => read(key(n, "won")) === "1";
  const unlocked = () => {
    const first = stages.findIndex((_, i) => !cleared(i));
    return first === -1 ? stages.length : first;
  };
  const resume = n => read(key(n, "resume"));
  const link = n => "./play.html?level=" + (n + 1);
  const practice = n => "./play.html?challenge=" + encodeURIComponent(stages[n].bot) +
    "&hero=" + stages[n].hero + "&seed=" + stages[n].seed + "&seat=0";
  function current() {
    const index = Number(mode.get("level")) - 1;
    if (!Number.isInteger(index) || !stages[index] || index > unlocked()) return null;
    return { ...stages[index], index };
  }
  const heroes = [...new Set(stages.map(stage => stage.hero))];
  const heroFor = i => resume(i) ? (read(key(i,"hero")) || stages[i].hero) : stages[i].hero;
  function valid(level, data) {
    return Boolean(level && !data.branched_from && data.seed === level.seed &&
      data.human_seat === 0 && data.seat_bot_types?.[1] === level.bot &&
      data.state?.view_mode === "player" && data.state.viewer_id === 0 &&
      heroes.includes(data.state.obs?.self_player?.hero_id) &&
      data.state.obs.opponents.length === 1 && data.state.obs.opponents[0].hero_id === level.hero);
  }
  let claimed = null;
  function save(level, data) {
    if (!valid(level, data)) return;
    const obs = data.state.obs;
    const won = obs.game_over && obs.winners.length === 1 && obs.winners[0] === 0;
    if (document.body.dataset.noSave === "true") return {won, stored:false};
    let stored = true;
    if (won) stored = store(key(level.index, "won"), "1");
    if (!obs.game_over) {
      // Only a freshly started game may replace a different live session.
      if ((claimed === data.live_id || mode.has("resume")) && resume(level.index)!==data.live_id) {
        return {won,stored:false,superseded:true};
      }
      claimed = data.live_id;
      stored = store(key(level.index, "hero"), obs.self_player.hero_id) && stored;
      stored = store(key(level.index, "resume"), data.live_id) && stored;
      if (stored && !new URLSearchParams(location.search).has("resume")) history.replaceState(null,"",link(level.index)+"&resume=1");
    } else if (resume(level.index) === data.live_id) {
      store(key(level.index, "resume"), "");
    }
    return { won, stored };
  }
  window.DCRoad = { stages, medals, number, tier, cleared, unlocked, current, resume,
    valid, save, store, read, link, practice, heroFor };
})();