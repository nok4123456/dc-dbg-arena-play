'use strict';
// Ephemeral public combat history. A replay rebuilds it from the same moves.
// No private cards, generator state or presentation preferences enter the tape.
const Combat=(()=>{
  const tables=new WeakMap();
  function state(s){
    if(!tables.has(s)){
      tables.set(s,{events:[],stack:[],base:null,blocks:0});
    }
    return tables.get(s);
  }
  const mark=s=>state(s).events.length;
  function log(s,kind,fields={}){
    const table=state(s);
    const event={kind,index:table.events.length,from:s.turn,round:s.round,...fields};
    table.events.push(event);
    return event;
  }
  function attack(s,id){
    const e=log(s,'attack',{source:id,number:s.t.attacks,piercing:!!s.t.pierce});
    state(s).stack.push(e);
  }
  function answer(s,c){
    const stack=state(s).stack;
    const a=stack.pop();
    stack.push(log(s,c?'defense':'hit',{source:a.source,number:a.number,card:c?.id,piercing:a.piercing,attack:a.index}));
  }
  function duel(s){
    log(s,'duel',{target:s.target(),stage:s.foe.stage,stages:s.players.map(p=>p.stage)});
  }
  function clash(s){
    const table=state(s);
    table.base=s.target();table.blocks=0;
    log(s,'clash',{power:s.power,target:table.base,stage:s.foe.stage});
  }
  function guard(s,c,amount,before){
    const table=state(s);
    table.blocks++;
    table.stack.push(log(s,'block',{card:c.id,amount,before,target:s.target(),power:s.power,number:table.blocks}));
  }
  function resolve(s){
    const t=state(s),target=s.target();
    const kind=s.power>=target?'break':s.power<t.base?'short':'held';
    log(s,kind,{power:s.power,target,base:t.base,stage:s.foe.stage,blocks:t.blocks});
    t.base=null;
  }
  // Some effects cross one or more suspended decisions. Attach the public
  // consequences to the innermost result, including a borrowed card's attack.
  function effect(s,seat,text){
    const e=state(s).stack.at(-1);
    if(!e||e.kind==='attack')return;
    log(s,'effect',{parent:e.index,seat,text});
  }
  function end(s){
    const stack=state(s).stack;
    const e=stack.pop();
    if(e?.kind==='hit'&&mark(s)===e.index+1)log(s,'effect',{parent:e.index,seat:1-s.turn,text:'沒有額外影響'});
  }
  function events(s,start=0){
    const all=state(s).events;
    const entries=new Map();
    for(let i=start;i<all.length;i++){
      const e=all[i];
      if(e.kind!=='effect'){
        entries.set(i,{...e,effects:[]});
        continue;
      }
      // If an effect choice was made later, show only its consequence now.
      if(!entries.has(e.parent)){
        const owner=all[e.parent];
        entries.set(e.parent,{...owner,kind:'effect',cause:owner.kind,effects:[]});
      }
      entries.get(e.parent).effects.push({seat:e.seat,text:e.text});
    }
    return [...entries.values()];
  }
  function counts(s){
    const rows=[0,1].map(()=>({attacks:0,hits:0,defenses:0,duels:0,breaks:0,blocks:0,held:0}));
    for(const e of state(s).events){
      const p=rows[e.from],q=rows[1-e.from];
      switch(e.kind){
        case 'attack':p.attacks++;break;
        case 'hit':p.hits++;break;
        case 'defense':q.defenses++;break;
        case 'duel':p.duels++;break;
        case 'block':q.blocks++;break;
        case 'break':p.breaks++;break;
        case 'held':q.held++;break;
      }
    }
    return rows;
  }
  function pending(s){
    const t=state(s),e=t.stack.at(-1);
    if(e?.kind==='attack')return e;
    if(s.phase==='block')return {kind:'clash',power:s.power,target:s.target(),blocks:t.blocks};
    return null;
  }
  return {mark,attack,answer,duel,clash,guard,resolve,effect,end,events,counts,pending};
})();
if(typeof module!=='undefined')module.exports=Combat;
