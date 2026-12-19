"use strict";

const runtime = new URL("./runtime/", self.location.href).href;
const home = "/home/pyodide/arena";
let database;
let python;
let dispatch;

async function start() {
  importScripts(runtime + "pyodide.js");
  const [py, pack] = await Promise.all([
    loadPyodide({indexURL: runtime, stdLibURL:runtime+"python_stdlib.data"}),
    fetch("./arena.data", {cache:"no-cache"}).then(r => {
      if (r.status !== 200) throw Error("未能載入遊戲資料。");
      return r.arrayBuffer();
    })
  ]);
  python = py;
  py.unpackArchive(new Uint8Array(pack), "zip", {extractDir: home});
  dispatch = py.runPython("import sys\nsys.path.insert(0, '" + home + "')\nfrom offline import start\nstart()");
  try {
    database = await new Promise((resolve, reject) => {
      const req = indexedDB.open("dc-dbg-arena:" + self.location.pathname, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("games");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
    const keys = await store("getAllKeys");
    for (const file of keys) {
      if (/^(live_|match_seed)[\w-]+\.json$/.test(file)) {
        py.FS.writeFile(home + "/replays/" + file, await store("get", file));
      }
    }
  } catch {
    database = null;
  }
}

function store(method, ...args) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction("games", method === "put" ? "readwrite" : "readonly");
    const req = tx.objectStore("games")[method](...args);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

// Compare and write in the same transaction so an older tab cannot erase a turn.
const revisions = new Map();
function checkpoint(key, bytes) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction("games","readwrite");
    const games = tx.objectStore("games");
    const old = games.get(key);
    const revision = crypto.randomUUID();
    old.onsuccess = () => {
      if (old.result?.revision !== revisions.get(key)) {
        tx.abort();
        return;
      }
      games.put({revision, bytes}, key);
    };
    tx.oncomplete = () => {
      revisions.set(key, revision);
      resolve();
    };
    tx.onabort = () => reject(tx.error);
  });
}


async function handle({id, url, body}) {
  const path = url.split("?")[0];
  const load = path.match(/^\/api\/live\/([0-9a-f]{12})$/);
  const dir = home + "/replays/";
  const live = dir + ".live_sessions/";
  if (load && database && !revisions.has(load[1])) {
    const record = await store("get", load[1]);
    if (record) {
      python.FS.writeFile(live + load[1] + ".json", record.bytes);
      revisions.set(load[1], record.revision);
    }
  }
  const response = JSON.parse(dispatch(url, body));
  const saveReplay = path === "/api/replays/generate" || path.endsWith("/save");
  if (saveReplay && response.filename) {
    if (!database) throw Error("儲存空間無法使用，請允許網站儲存資料。");
    await store("put", python.FS.readFile(dir + response.filename), response.filename);
  }
  if (response.live_id && !load && database) {
    try {
      await checkpoint(response.live_id, python.FS.readFile(live + response.live_id + ".json"));
    } catch {
      database = null;
    }
  }
  postMessage({id, response, canSave:Boolean(database)});
}

// Each operation, including its checkpoint, completes before the next one.
let queue = start().then(() => postMessage({ready:true})).catch(error => {
  postMessage({failed:String(error)});
});
self.onmessage = ({data}) => {
  queue = queue.then(() => handle(data)).catch(error => {
    postMessage({id:data.id, error:String(error)});
  });
};
