(() => {
  "use strict";
  const loading = document.createElement("dialog");
  loading.id = "engine-loading";
  loading.innerHTML = '<strong>啟動競技場</strong><span role="status">首次遊玩需載入遊戲引擎，請稍候。</span><div></div>';
  loading.oncancel = e => e.preventDefault();
  document.body.append(loading);

  let next = 0, engine, ready, busy = 0;
  const pending = new Map();
  function begin() {
    engine = new Worker("./worker.js?v=1.2.0");
    return new Promise((resolve, reject) => {
      function fail(message) {
        console.error(message);
        const error = new Error("遊戲引擎未能啟動，請重新載入。");
        reject(error);
        for (const task of pending.values()) task.reject(error);
        pending.clear();
        engine.terminate();
        loading.innerHTML = '<strong>未能載入競技場</strong><span>請檢查網絡後再試。</span><button>重新載入</button> <a href="./index.html">返回大廳</a>';
        loading.querySelector("button").onclick = () => location.reload();
        if (!loading.open) loading.showModal();
      }
      engine.onerror = event => fail(event.message);
      engine.onmessage = ({data}) => {
        if (data.failed) return fail(data.failed);
        if (data.ready) return resolve();
        const task = pending.get(data.id);
        if (!task) return;
        pending.delete(data.id);
        if (data.error) {
          console.error(data.error);
          task.reject(new Error("未能完成操作。請確認遊戲進度或重新載入。"));
        } else {
          if (!data.canSave && data.response.live_id) {
            document.body.dataset.noSave = "true";
            alertOnce();
          }
          task.resolve(data.response);
        }
      };
    });
  }

  let notified = false;
  function alertOnce() {
    if (notified) return;
    notified = true;
    alert("此局已在其他分頁更新，或瀏覽器未能儲存進度。你可以繼續遊玩，但關閉分頁後無法續玩。");
  }

  window.arenaRequest = async (url, opts = {}) => {
    if (url === "/api/catalog") {
      const r = await fetch("./catalog.json");
      if (!r.ok) throw Error("未能載入英雄資料。");
      return r.json();
    }
    if (!ready) ready = begin();
    busy++;
    const timer = setTimeout(() => {
      if (!loading.open) loading.showModal();
    }, 400);
    try {
      await ready;
      const id = ++next;
      return await new Promise((resolve, reject) => {
        pending.set(id,{resolve, reject});
        engine.postMessage({id, url, body:opts.body || "{}"});
      });
    } finally {
      clearTimeout(timer);
      if (--busy === 0 && loading.open && !loading.querySelector("button")) loading.close();
    }
  };
})();
