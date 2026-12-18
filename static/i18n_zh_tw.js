/* Complete Traditional Chinese (繁體中文) & English localization for DC DBG 2012 Base Set */
(() => {
  "use strict";

  const UI = {
    "zh-TW": {
      app_title: "Arena 複盤與接管平台",
      not_loaded: "未載入對局",
      mode_replay: "Replay 複盤",
      mode_live: "Live 對戰",
      branched_badge: "分岔接管局",
      lbl_lang: "語言",
      lbl_anim: "動畫",
      anim_normal: "正常 (1×)",
      anim_fast: "快速 (2×)",
      anim_off: "關閉",
      btn_skip_ai: "略過 AI 動畫",
      lbl_view: "視角",
      view_god: "上帝視角 (God)",
      view_p0: "玩家 0 視角",
      view_p1: "玩家 1 視角",
      btn_new_live: "人機對戰",
      btn_gen_replay: "產生 AI 複盤",
      btn_load_replay: "載入 Replay",
      btn_save_live: "儲存此局 Replay",
      empty_hero_hint: "請點擊上方「人機對戰」或「產生 AI 複盤」開始，即可體驗原版實體卡圖、AI 出牌動畫與繁體中文介面。",
      lineup_title: "市場",
      lineup_hint: "移至卡牌看詳情，點擊或拖至自己區域購買",
      drag_play_hint: "拖手牌到這裡出牌，或直接點擊",
      invalid_challenge: "找不到這場挑戰的對手或設定，請從人機對戰另開新局。",
      side_debug: "AI 估值與決策浮層 (debug_info)",
      side_debug_empty: "此步無 AI 附加估值資料",
      side_events: "最近遊戲事件 (Events)",
      side_steps: "決策歷史 (Recent Steps)",
      btn_play: "播放",
      btn_pause: "暫停",
      lbl_jump_turn: "跳至回合",
      lbl_takeover_seat: "接管座位",
      lbl_takeover_bot: "對手 AI",
      btn_takeover: "從此接管 (Take Over)",
      seat_p0: "接管 P0",
      seat_p1: "接管 P1",
      modal_new_live: "開新同種子人機對戰",
      modal_human_seat: "人類座位",
      seat_first: "先手 (P0)",
      seat_second: "後手 (P1)",
      modal_your_hero: "你的超級英雄",
      modal_opp_bot: "對手 AI",
      modal_opp_hero: "對手超級英雄",
      btn_cancel: "取消",
      btn_start_live: "開始對戰",
      modal_gen_replay: "產生 AI 對戰 Replay",
      modal_p0_bot: "P0 機器人",
      modal_p0_hero: "P0 超級英雄",
      modal_p1_bot: "P1 機器人",
      modal_p1_hero: "P1 超級英雄",
      btn_simulate_load: "模擬並載入",
      modal_load_replay: "載入已儲存 Replay",
      btn_close: "關閉",
      btn_load: "載入",
      no_replays: "尚無已儲存的 Replay 檔案。",
      zone_table: "出牌區",
      zone_hand: "手牌",
      card_back_lbl: "手牌",
      under_hero_back: "壓蓋",
      deck_btn: "牌庫",
      discard_btn: "棄牌堆",
      sv_remaining: "超級反派 (剩餘",
      sv_unrevealed: "未翻開",
      sv_unrevealed_hint: "本回合結束補牌階段才翻開下一位超級反派（首次登場攻擊）",
      sv_empty: "超級反派堆已清空",
      kick_title: "飛踢 (3)",
      kick_pwr: "+2 戰力",
      remaining_prefix: "剩餘",
      unit_cards: "張",
      main_weak_title: "主牌庫 / 虛弱",
      destroyed_title: "摧毀區",
      click_inspect: "點擊檢視",
      total_prefix: "共",
      game_over: "對局結束",
      winner_prefix: "勝者",
      decision_badge: "決策",
      waiting_action: "等待動作...",
      hero_disabled: "英雄技能已覆蓋",
      acting_badge: "決策中",
      sv_defeated_lbl: "擊敗反派",
      power_lbl: "戰力",
      initial_state: "初始狀態",
      about_to_run: "即將執行",
      reached_end: "已達對局終點",
      empty_pile: "此區域目前沒有卡牌。",
      empty_deck: "牌庫為空。",
      deck_comp_title: "牌庫組成",
      banner_attack: "發動攻擊！",
      banner_defense: "防禦成功！",
      banner_sv_defeated: "擊敗超級反派！",
      bot_play_prefix: "對手 AI 打出",
      bot_buy_prefix: "對手 AI 購買",
      bot_defeat_prefix: "對手 AI 擊敗",
      bot_defend_prefix: "對手 AI 防禦",
      bot_end_turn: "對手 AI 結束回合",
      bot_action_prefix: "對手 AI 執行",
      saved_alert: "已儲存 Replay：",
      modal_num_players: "玩家人數 (2–5 人)",
      players_unit: "人",
      seat_label: "座位 P",
      human_tag: "人類",
      ai_tag: "AI 對手",
      view_player_prefix: "玩家 ",
      view_player_suffix: " 視角",
      takeover_seat_prefix: "接管 P",
      btn_llm_hub: "LLM API / 測試場",
      btn_arena: "錦標賽 Arena",
      modal_llm_title: "LLM API 金鑰與自動測試場",
      tab_llm_keys: "API 金鑰設定",
      tab_testing_field: "LLM 自動測試場",
      llm_presets_lbl: "快速套用常用模型端點：",
      llm_profile_id: "設定 ID (英文/數字)",
      llm_label: "顯示名稱",
      llm_provider_type: "API 協定類型",
      llm_model: "模型名稱 (Model)",
      llm_api_key: "API 金鑰 (僅本機保存)",
      btn_show_key: "顯示",
      btn_hide_key: "隱藏",
      btn_test_conn: "測試連線",
      btn_save_profile: "儲存金鑰",
      llm_saved_profiles: "已儲存的 LLM 設定",
      tf_select_profile: "使用 LLM 設定",
      tf_contestant_name: "參賽腳本名稱",
      tf_rounds: "迭代輪數",
      tf_players: "測試人數",
      btn_start_tf: "啟動自動寫程式與除錯迴圈",
      btn_cancel_tf: "取消執行",
      arena_title: "Phase 5 多模型錦標賽 & 行為分析",
      arena_competitors: "參賽者選擇（基準 Bot + 參賽 LLM 腳本）",
      arena_seeds: "隨機種子 (逗號分隔)",
      arena_history: "歷史賽事報表",
      btn_run_arena: "開始循環錦標賽",
      arena_leaderboard: "Elo 排行榜與效能統計",
      arena_matrix: "兩兩對戰勝率熱力圖 (%)",
      arena_highlights: "精彩／異常對局清單（點選直接進入複盤）",
      btn_open_replay: "進入複盤",
      btn_delete: "刪除",
      side_debug: "為什麼 AI 這樣決定？",
      why_factors: "關鍵考量因子",
      why_candidates: "候選估值比較",
      why_raw_json: "檢視原始 debug_info JSON",
      why_human_move: "此步為人類玩家手動操作。",
      why_no_reason: "此步驟尚未附加理由說明。",
      spotlight_why: "AI 決策理由",
      err_session_expired: "此對局階段已失效或不存在，請按上方「人機對戰」重新開局。",
      err_action_failed: "執行動作失敗：",
      err_replay_seek: "切換複盤步驟失敗：",
    },
    en: {
      app_title: "Arena Replay & Takeover",
      not_loaded: "No Match Loaded",
      mode_replay: "Replay",
      mode_live: "Live Play",
      branched_badge: "Branched Takeover",
      lbl_lang: "Lang",
      lbl_anim: "Anim",
      anim_normal: "Normal (1×)",
      anim_fast: "Fast (2×)",
      anim_off: "Off",
      btn_skip_ai: "Skip AI Anim",
      lbl_view: "View",
      view_god: "God View",
      view_p0: "Player 0 View",
      view_p1: "Player 1 View",
      btn_new_live: "Human vs Bot",
      btn_gen_replay: "Generate Replay",
      btn_load_replay: "Load Replay",
      btn_save_live: "Save Replay",
      empty_hero_hint: "Click 'Human vs Bot' or 'Generate Replay' above to play with original card scans & animations.",
      lineup_title: "Line-Up (Market)",
      lineup_hint: "Hover to preview. Click or drag to your area to buy.",
      drag_play_hint: "Drop a hand card here to play, or click it.",
      invalid_challenge: "Invalid opponent or challenge settings. Start a new game to choose another.",
      side_debug: "AI Valuation Overlay (debug_info)",
      side_debug_empty: "No AI debug_info on this step",
      side_events: "Recent Events",
      side_steps: "Recent Steps",
      btn_play: "Play",
      btn_pause: "Pause",
      lbl_jump_turn: "Turn",
      lbl_takeover_seat: "Take Over",
      lbl_takeover_bot: "Opp Bot",
      btn_takeover: "Take Over Here",
      seat_p0: "Take P0",
      seat_p1: "Take P1",
      modal_new_live: "New Same-Seed Human vs Bot Match",
      modal_human_seat: "Human Seat",
      seat_first: "First (P0)",
      seat_second: "Second (P1)",
      modal_your_hero: "Your Super Hero",
      modal_opp_bot: "Opponent Bot",
      modal_opp_hero: "Opponent Hero",
      btn_cancel: "Cancel",
      btn_start_live: "Start Match",
      modal_gen_replay: "Generate AI Replay",
      modal_p0_bot: "P0 Bot",
      modal_p0_hero: "P0 Hero",
      modal_p1_bot: "P1 Bot",
      modal_p1_hero: "P1 Hero",
      btn_simulate_load: "Simulate & Load",
      modal_load_replay: "Load Saved Replay",
      btn_close: "Close",
      btn_load: "Load",
      no_replays: "No saved replay files yet.",
      zone_table: "Board (Ongoing / Played / Under Hero)",
      zone_hand: "Hand",
      card_back_lbl: "CARD",
      under_hero_back: "HIDDEN",
      deck_btn: "Deck",
      discard_btn: "Discard",
      sv_remaining: "Super-Villain (Left:",
      sv_unrevealed: "Face-Down",
      sv_unrevealed_hint: "Next Super-Villain flips at end-of-turn refill (First Appearance).",
      sv_empty: "Super-Villain Stack Empty",
      kick_title: "Kick (Cost 3)",
      kick_pwr: "+2 PWR",
      remaining_prefix: "Left:",
      unit_cards: "",
      main_weak_title: "Main Deck / Weakness",
      destroyed_title: "Destroyed Pile",
      click_inspect: "Click to inspect",
      total_prefix: "Total:",
      game_over: "Game Over",
      winner_prefix: "Winner",
      decision_badge: "Decision",
      waiting_action: "Waiting...",
      hero_disabled: "HERO DISABLED",
      acting_badge: "Acting",
      sv_defeated_lbl: "SV Defeated",
      power_lbl: "Power",
      initial_state: "Initial State",
      about_to_run: "Next",
      reached_end: "End of Replay",
      empty_pile: "No cards in this zone.",
      empty_deck: "Deck is empty.",
      deck_comp_title: "Deck Composition",
      banner_attack: "ATTACK DECLARED!",
      banner_defense: "DEFENSE BLOCKED!",
      banner_sv_defeated: "SUPER-VILLAIN DEFEATED!",
      bot_play_prefix: "Bot Played",
      bot_buy_prefix: "Bot Bought",
      bot_defeat_prefix: "Bot Defeated",
      bot_defend_prefix: "Bot Defended",
      bot_end_turn: "Bot Ended Turn",
      bot_action_prefix: "Bot Action",
      saved_alert: "Saved Replay: ",
      modal_num_players: "Players (2–5)",
      players_unit: "Players",
      seat_label: "Seat P",
      human_tag: "Human",
      ai_tag: "AI Bot",
      view_player_prefix: "Player ",
      view_player_suffix: " View",
      takeover_seat_prefix: "Take P",
      btn_llm_hub: "LLM API / Field",
      btn_arena: "Tournament Arena",
      modal_llm_title: "LLM API Key Manager & Testing Field",
      tab_llm_keys: "API Key Setup",
      tab_testing_field: "LLM Testing Field",
      llm_presets_lbl: "Quick Fill Provider Preset:",
      llm_profile_id: "Profile ID",
      llm_label: "Display Name",
      llm_provider_type: "Provider Protocol",
      llm_model: "Model Name",
      llm_api_key: "API Key (stored locally)",
      btn_show_key: "Show",
      btn_hide_key: "Hide",
      btn_test_conn: "Test Connection",
      btn_save_profile: "Save Profile",
      llm_saved_profiles: "Saved LLM Profiles",
      tf_select_profile: "LLM Profile",
      tf_contestant_name: "Contestant Slug",
      tf_rounds: "Iterations",
      tf_players: "Players / Match",
      btn_start_tf: "Start Automated Loop",
      btn_cancel_tf: "Cancel Job",
      arena_title: "Phase 5 Multi-LLM Tournament & Analyzer",
      arena_competitors: "Select Competitors (Baselines + Contestant Scripts)",
      arena_seeds: "Seeds (comma-separated)",
      arena_history: "Saved Tournaments",
      btn_run_arena: "Run Tournament",
      arena_leaderboard: "Elo Leaderboard & Telemetry",
      arena_matrix: "Pairwise Win-Rate Heatmap (%)",
      arena_highlights: "Highlight & Anomaly Replays",
      btn_open_replay: "Open Replay",
      btn_delete: "Delete",
      side_debug: "Why did the AI decide this?",
      why_factors: "Key Factors",
      why_candidates: "Candidate Valuation Comparison",
      why_raw_json: "Raw debug_info JSON",
      why_human_move: "Manual human player action.",
      why_no_reason: "No reasoning metadata attached to this step.",
      spotlight_why: "AI Reasoning",
      err_session_expired: "Live session expired or not found. Please start a new match.",
      err_action_failed: "Action failed: ",
      err_replay_seek: "Replay seek failed: ",
    },
  };

  const CARD_TYPES_ZH = {
    HERO: "英雄",
    VILLAIN: "反派",
    SUPER_VILLAIN: "超級反派",
    SUPER_POWER: "超能力",
    EQUIPMENT: "裝備",
    LOCATION: "地點",
    STARTER: "起手牌",
    WEAKNESS: "虛弱",
  };

  const HEROES_ZH = {
    aquaman: {
      name: "水行俠 (Aquaman)",
      ability: "在你的回合中購買或獲得任何費用 5 或以下的牌時，你可以將該牌置於你的牌庫頂。",
    },
    batman: {
      name: "蝙蝠俠 (Batman)",
      ability: "你在本回合每打出一張裝備卡，獲得 +1 戰力。",
    },
    cyborg: {
      name: "鋼骨 (Cyborg)",
      ability: "若你本回合打出一張或多張超能力卡，+1 戰力；若打出一張或多張裝備卡，抽 1 張牌。",
    },
    the_flash: {
      name: "閃電俠 (The Flash)",
      ability: "你擔任遊戲起始玩家。每回合首次有卡牌指示你抽一張或多張牌時，額外多抽 1 張牌。",
    },
    green_lantern: {
      name: "綠光戰警 (Green Lantern)",
      ability: "若你本回合打出三張或以上不同名稱且費用 1 或更高的牌，獲得 +3 戰力。",
    },
    superman: {
      name: "超人 (Superman)",
      ability: "你在本回合每打出一張不同名稱的超能力卡，獲得 +1 戰力。",
    },
    wonder_woman: {
      name: "神力女超人 (Wonder Woman)",
      ability: "你在本回合每購買或獲得一張反派卡，回合結束補牌時額外多抽 1 張牌。",
    },
  };

  const CARDS_ZH = {
    // Starters & Stacks
    punch: { name: "重拳", text: "+1 戰力。" },
    vulnerability: { name: "破綻", text: "（無效果。）" },
    kick: { name: "飛踢", text: "+2 戰力。" },
    weakness: { name: "虛弱", text: "遊戲結束時 -1 VP。" },
    // Heroes
    blue_beetle: { name: "藍甲蟲", text: "+3 戰力。防禦：你可以展示手牌中的此卡來抵禦一次攻擊（留在手中）。" },
    catwoman: { name: "貓女", text: "+2 戰力。" },
    green_arrow: { name: "綠箭俠", text: "+2 戰力。遊戲結束時，若你的牌組中另有四張或更多英雄卡，此卡值 5 VP；否則值 1 VP。" },
    high_tech_hero: { name: "高科技英雄", text: "+1 戰力。若你本回合打出過或之後打出超能力或裝備卡，額外 +2 戰力。" },
    jonn_jonzz: { name: "火星獵人", text: "打出超級反派堆頂部卡牌的效果，然後將其放回堆頂（不觸發首次登場攻擊）。" },
    kid_flash: { name: "閃電小子", text: "抽 1 張牌。" },
    king_of_atlantis: { name: "亞特蘭提斯之王", text: "你可以摧毀棄牌堆中的一張牌。若如此做，+3 戰力；否則 +1 戰力。" },
    mera: { name: "梅拉", text: "若你的棄牌堆為空，+4 戰力；否則 +2 戰力。" },
    princess_diana_of_themyscira: { name: "天堂島黛安娜公主", text: "免費獲得市場列中所有費用 7 或以下的反派卡。" },
    robin: { name: "羅賓", text: "+1 戰力。將你棄牌堆中的一張裝備卡放回手牌。" },
    supergirl: { name: "超少女", text: "你可以將一張飛踢（Kick）從飛踢堆放入你的手牌。" },
    swamp_thing: { name: "沼澤異形", text: "若你場上控制至少一張地點卡，+5 戰力；否則 +2 戰力。" },
    the_dark_knight: { name: "黑暗騎士", text: "+3 戰力。獲得市場列中所有裝備卡；若本回合打過貓女，從棄牌堆拿一張貓女入手。" },
    the_emerald_knight: { name: "翡翠騎士", text: "選擇市場列中一張卡並免費放入你的棄牌堆。" },
    the_fastest_man_alive: { name: "在世最快之人", text: "抽 2 張牌。" },
    the_man_of_steel: { name: "鋼鐵之軀", text: "+3 戰力。將你棄牌堆中所有超能力卡放回手牌。" },
    zatanna_zatara: { name: "扎坦娜", text: "+1 戰力。你可以將棄牌堆中最多兩張牌置於你的牌庫底。" },
    // Villains
    bane: { name: "班恩", text: "+2 戰力。攻擊：每位對手選擇：棄掉一張手牌，或讓你抽 1 張牌。" },
    bizarro: { name: "比札羅", text: "+3 戰力。遊戲結束時，你牌組中每有一張虛弱（Weakness），此卡價值 2 VP。" },
    cheetah: { name: "豹女", text: "免費獲得市場列中一張費用 4 或以下的卡。" },
    clayface: { name: "泥面人", text: "選擇你本回合打出過的另一張卡，再執行一次該卡的效果與戰力。" },
    doomsday: { name: "毀滅日", text: "+4 戰力。" },
    gorilla_grodd: { name: "大猩猩古魯德", text: "+3 戰力。" },
    harley_quinn: { name: "小丑女哈莉", text: "+1 戰力。攻擊：每位對手須將棄牌堆中一張重拳或破綻置於其牌庫頂。" },
    lobo: { name: "暴狼羅伯", text: "+3 戰力。你可以摧毀手牌或棄牌堆中最多兩張牌。" },
    poison_ivy: { name: "毒藤女", text: "+1 戰力。攻擊：每位對手棄掉牌庫頂牌；若該牌費用 ≥ 1，該對手獲得一張虛弱。" },
    scarecrow: { name: "稻草人", text: "+2 戰力。攻擊：每位對手獲得一張虛弱（Weakness）。" },
    solomon_grundy: { name: "所羅門·格蘭迪", text: "+3 戰力。當你購買或獲得所羅門·格蘭迪時，可選擇將他置於牌庫頂。" },
    starro: { name: "斯塔羅", text: "每位對手棄掉其牌庫頂牌，你可以免費打出其中所有非地點牌的效果。" },
    suicide_squad: { name: "自殺突擊隊", text: "+2 戰力。若你本回合打出兩張或以上自殺突擊隊，攻擊：對手將一張手牌置於牌庫底。結束時每張自殺突擊隊值 1 VP。" },
    the_penguin: { name: "企鵝人", text: "抽 2 張牌，然後從手牌選擇並棄掉 2 張牌。" },
    the_riddler: { name: "謎語人", text: "你可以支付 3 戰力以獲得主牌庫頂的第一張牌；否則 +1 戰力。" },
    two_face: { name: "雙面人", text: "+1 戰力。猜測你牌庫頂牌費用為奇數或偶數，猜中入手，猜錯棄掉。" },
    // Equipment
    aquamans_trident: { name: "水行俠的三叉戟", text: "+2 戰力。本回合你購買或獲得的牌可選擇置於牌庫底。" },
    green_arrows_bow: { name: "綠箭俠之弓", text: "+2 戰力。你可以摧毀手牌或棄牌堆中的一張牌。" },
    lasso_of_truth: { name: "真言套索", text: "+1 戰力。防禦：棄掉此卡可抵禦一次攻擊，並抽 1 張牌。" },
    nth_metal: { name: "N 金屬", text: "+1 戰力。檢視你的牌庫頂牌，你可以選擇摧毀它。" },
    power_ring: { name: "能量戒", text: "展示你的牌庫頂牌；若費用 ≥ 1 則 +3 戰力，否則 +2 戰力。" },
    the_bat_signal: { name: "蝙蝠信號燈", text: "+1 戰力。將棄牌堆中一張英雄卡放回手牌。" },
    the_batmobile: { name: "蝙蝠車", text: "+1 戰力。若這是你本回合打出的第一張牌，可棄掉所有手牌並抽 4 張牌。" },
    the_cape_and_cowl: { name: "蝙蝠披風與頭罩", text: "+2 戰力。防禦：棄掉此卡可抵禦一次攻擊，並抽 2 張牌。" },
    utility_belt: { name: "萬能腰帶", text: "+2 戰力。遊戲結束時，若牌組中另有四張或更多裝備卡，此卡值 5 VP；否則值 1 VP。" },
    // Super Powers
    bulletproof: { name: "刀槍不入", text: "+2 戰力。防禦：棄掉此卡抵禦攻擊，抽 1 張牌並可摧毀棄牌堆中一張牌。" },
    heat_vision: { name: "熱射線", text: "+3 戰力。你可以摧毀手牌或棄牌堆中的一張牌。" },
    super_speed: { name: "神速力", text: "抽 1 張牌。防禦：棄掉此卡抵禦一次攻擊，並抽 2 張牌。" },
    super_strength: { name: "超級力量", text: "+5 戰力。" },
    x_ray_vision: { name: "透視眼", text: "每位對手展示牌庫頂牌，你可以選擇其中一張非地點卡免費打出其效果。" },
    // Locations
    arkham_asylum: { name: "阿卡漢瘋人院", text: "持續（地點）：每回合首次打出一張反派卡時，抽 1 張牌。" },
    fortress_of_solitude: { name: "孤獨堡壘", text: "持續（地點）：每回合首次打出一張超能力卡時，抽 1 張牌。" },
    the_batcave: { name: "蝙蝠洞", text: "持續（地點）：每回合首次打出一張裝備卡時，抽 1 張牌。" },
    the_watchtower: { name: "瞭望塔", text: "持續（地點）：每回合首次打出一張英雄卡時，抽 1 張牌。" },
    titans_tower: { name: "泰坦大廈", text: "持續（地點）：每回合首次打出一張費用 2 或 3 的牌時，抽 1 張牌。" },
    // 12 Super-Villains
    ras_al_ghul: { name: "雷肖古 (Ra's al Ghul)", text: "+3 戰力。回合結束時於抽新牌前將此卡置於牌庫底。（開局固定置於超級反派堆頂）" },
    atrocitus: { name: "阿托希塔斯 (Atrocitus)", text: "+3 戰力。打出時檢視英雄卡下的牌，若費用 ≥ 3 入手，否則入棄牌堆。首次登場攻擊：每位玩家將 1 張手牌蓋置於英雄卡下。" },
    black_manta: { name: "黑蝠鱝 (Black Manta)", text: "+3 戰力並抽 1 張牌。首次登場攻擊：每位玩家將手牌中所有裝備卡放回市場列。" },
    brainiac: { name: "魔神腦 (Brainiac)", text: "打出時可從對手手牌免費執行 1 張非地點卡效果。首次登場攻擊：每位玩家隨機交出 2 張手牌洗勻後重新發還同張數。" },
    captain_cold: { name: "冷凍隊長 (Captain Cold)", text: "+2 戰力，對手棄牌堆每有 1 張英雄額外 +1 戰力。首次登場攻擊：每位玩家將超級英雄卡面朝下覆蓋直到冷凍隊長被擊敗。" },
    darkseid: { name: "達克賽德 (Darkseid)", text: "+5 戰力，可摧毀手牌或棄牌堆最多 2 張牌。首次登場攻擊：每位玩家須棄掉 2 張手牌，除非展示手中一張反派卡。" },
    deathstroke: { name: "喪鐘 (Deathstroke)", text: "+3 戰力，可免費獲得市場列中 1 張費用 ≤ 7 的英雄或反派。首次登場攻擊：每位玩家摧毀手牌或棄牌堆中 1 張英雄、超能力或裝備。" },
    lex_luthor: { name: "雷克斯·路瑟 (Lex Luthor)", text: "抽 3 張牌。首次登場攻擊：市場列每有 1 張反派卡，每位玩家獲得 1 張虛弱（Weakness）。" },
    parallax: { name: "視差怪 (Parallax)", text: "本回合你的戰力加倍！首次登場攻擊：每位玩家棄掉手中所有費用 2 或以下的牌。" },
    sinestro: { name: "聖納托 (Sinestro)", text: "+3 戰力，本回合每打出一張英雄抽 1 張牌。首次登場攻擊：每位玩家棄掉手中 1 張英雄卡。" },
    the_anti_monitor: { name: "反監視者 (The Anti-Monitor)", text: "+4 戰力，可摧毀手牌或棄牌堆任意數量卡牌。首次登場攻擊：每位玩家摧毀市場列中 1 張牌。" },
    the_joker: { name: "小丑 (The Joker)", text: "+2 戰力，本回合每打出一張反派抽 1 張牌。首次登場攻擊：每位玩家傳 1 張手牌給左邊玩家棄牌堆，若收到費用 ≥ 1 的牌則將一張虛弱放牌庫頂。" },
  };

  function t(key, lang = "zh-TW") {
    if (UI[lang] && UI[lang][key] !== undefined) return UI[lang][key];
    if (UI.en[key] !== undefined) return UI.en[key];
    return key;
  }

  function cardName(cardId, fallback, lang = "zh-TW") {
    if (lang === "zh-TW" && CARDS_ZH[cardId]) return CARDS_ZH[cardId].name;
    return fallback || cardId;
  }

  function cardText(cardId, fallback, lang = "zh-TW") {
    if (lang === "zh-TW" && CARDS_ZH[cardId]) return CARDS_ZH[cardId].text;
    return fallback || "";
  }

  function cardTypeLabel(ctype, lang = "zh-TW") {
    if (lang === "zh-TW" && CARD_TYPES_ZH[ctype]) return CARD_TYPES_ZH[ctype];
    return ctype;
  }

  function heroName(heroId, fallback, lang = "zh-TW") {
    if (lang === "zh-TW" && HEROES_ZH[heroId]) return HEROES_ZH[heroId].name;
    return fallback || heroId;
  }

  function heroText(heroId, fallback, lang = "zh-TW") {
    if (lang === "zh-TW" && HEROES_ZH[heroId]) return HEROES_ZH[heroId].ability;
    return fallback || "";
  }

  function translateActionLabel(action, catalog, lang = "zh-TW") {
    if (lang !== "zh-TW" || !action) return action?.label || "";
    const cname = action.card_id
      ? cardName(action.card_id, catalog?.cards?.[action.card_id]?.name, lang)
      : "";
    switch (action.action_type) {
      case "PLAY_CARD":
        return `打出 ${cname}`;
      case "BUY_CARD":
        if (action.source_zone === "SUPER_VILLAIN_STACK") {
          const cost = catalog?.cards?.[action.card_id]?.cost ?? "";
          return `擊敗 ${cname} (${cost})`;
        }
        return `購買 ${cname} (${catalog?.cards?.[action.card_id]?.cost ?? ""})`;
      case "END_TURN":
        return "結束回合";
      case "USE_DEFENSE":
        if (action.metadata?.reveal_villain_block) {
          return `展示 ${cname} 抵禦攻擊`;
        }
        return `使用 ${cname} 防禦`;
      case "PASS_DEFENSE":
        return "放棄防禦";
      case "PASS_OPTIONAL":
        return "完成 / 略過";
      case "CHOOSE_CARD":
        return `選擇 ${cname}`;
      case "CHOOSE_OPTION":
        switch (action.option_key) {
          case "top_of_deck":
            return "放回牌庫頂";
          case "keep_in_discard":
            return "留在棄牌堆";
          case "bottom_of_deck":
            return "放到牌庫底";
          case "redraw_4":
            return "棄掉手牌並抽 4 張";
          case "keep_hand":
            return "保留目前手牌";
          case "pay_3_gain":
            return "支付 3 戰力獲得主牌庫頂牌";
          case "take_1_power":
            return "改為獲得 +1 戰力";
          case "even":
            return "偶數費用 (0, 2, 4...)";
          case "odd":
            return "奇數費用 (1, 3, 5...)";
          case "take_kick":
            return "拿一張飛踢入手";
          case "skip":
            return "不拿取";
          case "destroy":
            return "摧毀此牌";
          case "keep":
            return "留在牌庫頂";
          case "discard":
            return "棄掉 1 張手牌";
          case "let_draw":
            return "讓攻擊者抽 1 張牌";
          default:
            return action.label;
        }
      default:
        return action.label;
    }
  }

  function translatePrompt(prompt, decision, catalog, lang = "zh-TW") {
    if (lang !== "zh-TW") return prompt || "";
    if (!decision) return prompt || "";
    const dtype = decision.decision_type;
    if (dtype === "MAIN_PHASE") return `玩家 P${decision.actor_id} 主行動階段：點擊手牌打出、購買市場卡或結束回合`;
    if (dtype === "CHOOSE_DEFENSE") return `受到攻擊！請選擇手牌中的防禦卡抵禦，或放棄防禦承受效果（${prompt || ""}）`;
    if (dtype === "CHOOSE_DISCARD") return `請從手牌選擇要棄掉的卡牌（已選 ${decision.selected_ids?.length || 0}/${decision.max_choices}）`;
    if (dtype === "CHOOSE_DESTROY") return `請選擇要摧毀的卡牌（已選 ${decision.selected_ids?.length || 0}/${decision.max_choices}${decision.min_choices === 0 ? "，可隨時按「完成 / 略過」" : ""}）`;
    if (dtype === "CHOOSE_GAIN") return `請選擇要獲得的卡牌`;
    if (dtype === "CHOOSE_PLAY_FREE") return `請選擇要免費打出效果的卡牌`;
    if (dtype === "CHOOSE_TOP_OF_DECK") return `請選擇要置於牌庫頂的卡牌`;
    if (dtype === "CHOOSE_PASS_CARD") return `請選擇要移動／傳出的卡牌（${prompt || ""}）`;
    if (dtype === "CHOOSE_OPTION") {
      if (prompt.includes("Aquaman")) return "水行俠技能：是否將此卡置於牌庫頂？";
      if (prompt.includes("Solomon Grundy")) return "所羅門·格蘭迪：是否將他置於牌庫頂？";
      if (prompt.includes("Batmobile")) return "蝙蝠車：是否棄掉目前全部手牌並抽 4 張？";
      if (prompt.includes("Riddler")) return "謎語人：支付 3 戰力獲得主牌庫頂牌，或改拿 +1 戰力？";
      if (prompt.includes("Two-Face")) return "雙面人：請猜測牌庫頂牌費用為奇數或偶數！";
      if (prompt.includes("Nth Metal")) return "N 金屬：是否摧毀檢視到的牌庫頂牌？";
      if (prompt.includes("Supergirl")) return "超少女：是否將一張飛踢（Kick）放入手牌？";
      if (prompt.includes("Bane")) return "班恩攻擊：選擇棄掉 1 張手牌，或讓攻擊者抽 1 張牌！";
      return prompt;
    }
    return prompt || "";
  }

  window.DCI18n = {
    t,
    cardName,
    cardText,
    cardTypeLabel,
    heroName,
    heroText,
    translateActionLabel,
    translatePrompt,
  };
})();
