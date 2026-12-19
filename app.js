'use strict';
(()=>{
  if(location.protocol==='file:')return;
  const base=new URL('.',document.currentScript.src);
  const rivals=document.documentElement.hasAttribute('data-classic');
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const trigger=document.createElement('button');
  trigger.type='button';trigger.className='arena-install';trigger.setAttribute('aria-haspopup','dialog');
  const box=document.createElement('dialog');
  box.id='arena-app';box.setAttribute('aria-labelledby','arena-title');
  box.innerHTML=`<div class="app-title"><img src="${new URL('arena-192.png',base)}" alt=""><div><small>DC DBG ARENA</small><h2 id="arena-title">安裝與離線遊玩</h2></div><button type="button" aria-label="關閉" id="app-close">×</button></div>
    <section><p id="app-how"></p>
    <button type="button" id="app-install" hidden>安裝 App</button>
    <h3>普通模式 ＋ Rivals</h3>
    <p id="app-state" role="status">正在檢查離線資料…</p>
    <progress id="app-progress" aria-label="下載進度" hidden></progress>
    <button type="button" id="app-save" disabled>下載離線資料</button>
    <p class="app-note">存檔留在目前的瀏覽器或 App，兩者未必共用。建議先安裝，再於 App 內下載。更新時請先返回大廳，關閉所有遊戲分頁及 App 後重開。</p></section>`;
  document.body.append(box);
  const el=id=>box.querySelector('#app-'+id);
  let prompt,port,installed=false,registration,watchdog;
  function labels(){
    const active=standalone()||installed;
    trigger.textContent=active?'離線設定':'安裝 App';
    el('install').hidden=active||!prompt;
    el('how').textContent=active?'可從主畫面開啟兩種遊戲模式。':
      prompt?'按下方按鈕，再按瀏覽器提示完成安裝。':
      apple?'使用 Safari 開啟此頁，點「分享」→「加至主畫面」，開啟網頁 App 選項後按「加入」。':
      '在 Chrome 或 Edge 的選單選「安裝應用程式」或「加至主畫面」。如在其他 App 內瀏覽，請先用瀏覽器開啟。';
  }
  function attach(){
    const area=document.querySelector(rivals?'#app.lobby .pick':'#play-cover .intro nav');
    if(area&&!trigger.isConnected)area.append(trigger);
  }
  labels();attach();
  if(rivals)new MutationObserver(attach).observe(document.getElementById('app'),{childList:true});
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;labels()});
  addEventListener('appinstalled',()=>{installed=true;prompt=null;labels()});
  el('install').onclick=async()=>{
    if(!prompt)return;
    const offer=prompt;prompt=null;
    try{await offer.prompt();installed=(await offer.userChoice).outcome==='accepted'}
    catch{installed=false}
    labels();
  };
  function status({count=0,total=0,phase,mb}){
    const busy=phase==='saving',ok=phase==='ready',error=phase==='error';
    el('state').textContent=ok?'兩個模式都已備妥，可離線遊玩。':
      busy?'正在下載 '+count+' / '+total+'，請保持此頁開啟。':
      error?'下載未完成。請檢查連線與裝置空間，再繼續下載。':
      '完整資料約 '+mb+' MB，建議使用 Wi-Fi。已備妥 '+count+' / '+total+' 個檔案。';
    el('save').disabled=busy;
    el('save').hidden=ok;
    el('save').textContent=busy?'下載中…':error?'繼續下載':'下載離線資料';
    el('progress').hidden=!busy;
    el('progress').max=total||1;el('progress').value=count;
  }
  function fail(){
    el('state').textContent='暫時無法使用離線功能。請連線後重新開啟，或確認瀏覽器允許本機儲存。';
    el('save').disabled=true;el('progress').hidden=true;
  }
  async function ask(action){
    try{
      if(!registration)return fail();
      const reg=await registration;
      if(!reg)return fail();
      const ready=await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(()=>r(null),20000))]);
      if(!ready?.active)return fail();
      if(port)port.close();
      const channel=new MessageChannel();
      port=channel.port1;
      const monitor=()=>{clearTimeout(watchdog);watchdog=setTimeout(()=>status({phase:'error'}),45000)};
      port.onmessage=e=>{
        clearTimeout(watchdog);status(e.data);
        if(e.data.phase==='saving')monitor();
        else port.close();
      };
      monitor();ready.active.postMessage(action,[channel.port2]);
    }catch{fail()}
  }
  trigger.onclick=()=>{labels();box.showModal();ask('info')};
  el('close').onclick=()=>box.close();
  box.onclick=e=>{if(e.target===box)box.close()};
  el('save').onclick=()=>{el('save').disabled=true;ask('save')};
  if('serviceWorker' in navigator)registration=navigator.serviceWorker.register(new URL('sw.js',base),{
    scope:base.href,updateViaCache:'none'
  }).catch(()=>null);
})();