'use strict';
// Only a packaged S1 script runs in the worker. No profile, hidden cards or DOM are sent.
const RankBot=(()=>{
  let active=null,seq=0;
  function stop(){
    if(!active)return;
    const session=active;
    active=null;
    session.worker.terminate();
    session.pending?.resolve(null);
    clearTimeout(session.timer);
  }
  function start(id){
    if(!Season.get(id)||!Object.hasOwn(Strategies,id))throw Error('Unknown opponent');
    const program=["'use strict';\nconst build=()=>{const module={exports:{}},exports=module.exports;\n",
      Strategies[id],"\nreturn module.exports.choose;};\nconst choose=build();\n",
      "self.onmessage=({data})=>{const key=choose(data.view);self.postMessage({serial:data.serial,key});};"];
    const url=URL.createObjectURL(new Blob(program,{type:'text/javascript'}));
    let worker;
    try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
    const ctx={id,worker,pending:null,timer:0};
    active=ctx;
    function fail(reason){
      ctx.pending?.reject(Error(typeof reason==='string'?reason:'Worker failed'));
      if(active===ctx)stop();
    }
    ctx.fail=fail;
    worker.onerror=event=>{event.preventDefault();fail('Worker execution failed')};
    worker.onmessageerror=fail;
    worker.onmessage=({data})=>{
      if(!ctx.pending||ctx!==active||data?.serial!==ctx.pending.serial)return;
      if(typeof data.key!=='string'||!ctx.pending.keys.includes(data.key)){fail('Invalid action');return}
      clearTimeout(ctx.timer);
      ctx.pending.resolve(data.key);
      ctx.pending=null;
    };
  }
  async function request(id,view){
    if(active?.id!==id||active.pending){stop();start(id)}
    const ctx=active,serial=++seq;
    return new Promise((resolve,reject)=>{
      ctx.pending={resolve,reject,serial,keys:view.ask.options.map(o=>o.key)};
      ctx.timer=setTimeout(()=>ctx.fail('Decision timeout'),6000);
      ctx.worker.postMessage({serial,view});
    });
  }
  async function choose(id,view){
    try{return await request(id,view)}
    catch(error){
      // The same frozen view is safe to retry. No action has reached Duel.step yet.
      if(error.message!=='Decision timeout')throw error;
      return request(id,view);
    }
  }
  return {stop,choose};
})();