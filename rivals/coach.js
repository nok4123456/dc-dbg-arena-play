'use strict';
// The policy receives only the active seat's view. Scores never read the next card.
const Coach=(()=>{
  const levels=['','新兵','戰術家','Ultra'];
  const draw=c=>Number(c.flags.match(/r(\d)/)?.[1]||0);
  const affinity=['EH','VP','HC','VA','HP','V','HP','VP','HP','VE'];
  function estimate(v,level){
    const hand=v.hand;
    let n=0;
    const group=affinity[v.role];
    for(const c of hand){
      n+=c.power+draw(c)*(level===1?.62:1.07);
      if([1296,1449,1543,1413,1377].includes(c.id))n+=1.15;
      if([1292,1271,1275,1320,1323,1386,1409,1478,1538,1513,1516,1523,1536].includes(c.id))n+=2;
      if(c.id===1317||c.id===1485||c.id===1542)n+=v.stage;
      if(v.stage===3&&v.role<2&&group.includes(c.kind))n++;
      if(v.role===4&&v.stage>1&&c.kind==='H')n++;
    }
    return n+Number(v.field.some(c=>c.id===1308));
  }
  function choose(v,level){
    if(!v.ask)throw Error('Agent called out of turn');
    const opts=v.ask.options;
    if(v.phase==='choose')return estimate(v,level)>=v.target?'strike':'build';
    const affinityScore=c=>affinity[v.role].includes(c.kind)||v.role===2&&c.flags.includes('c')||v.role===3&&c.flags.includes('a');
    const score=o=>{
      const c=o.c;
      if(v.phase!=='shop')return o.score||0;
      if(o.key==='pass')return 0;
      if(o.id)return o.score>0?o.score+10:-1;
      if(o.key.startsWith('play:')){
        if(level===1)return 40;
        return 40+draw(c)*2+c.power+([1300,1315,1376,1440].includes(c.id)?10:0)-
          (c.flags.includes('s')?2:0)-(c.kind==='S'&&c.power===0?4:0);
      }
      if(level===1)return c.cost+.1;
      const chaining=draw(c)*(level===3?1.65:1);
      const synergy=affinityScore(c)?1:0;
      const block=c.flags.includes('b')?1.2:0;
      const tempo=c.zone==='supply'?1.1:0;
      const pair=level===3&&opts.some(x=>x!==o&&x.key.startsWith('buy:')&&x.c.cost+c.cost<=v.power)?1:0;
      return c.cost*.6+c.power+chaining+synergy+block+tempo+pair+c.vp*.4;
    };
    return opts.reduce((best,o)=>score(o)>score(best)?o:best).key;
  }
  return {choose,levels,estimate};
})();
if(typeof module!=='undefined')module.exports=Coach;
