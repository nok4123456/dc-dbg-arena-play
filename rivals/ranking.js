'use strict';
const Ranking=(()=>{
  const D=typeof require==='function'?require('./engine'):Duel;
  const S=typeof require==='function'?require('./season'):Season;
  const tiers=['銅牌','銀牌','金牌','白金','鑽石','精英'];
  const legacyKey='arena-rivals.offline.'+D.version;
  const key=legacyKey+'.s1';
  const tier=rp=>Math.min(5,Math.floor(rp/500));
  const label=rp=>tiers[tier(rp)]+(tier(rp)===5?'':' '+['V','IV','III','II','I'][Math.floor(rp/100)%5]);
  const rules=[{win:25,loss:0},{win:40,loss:0}];
  const stats=()=>({w:0,l:0,d:0});
  const fresh=()=>({version:D.version,season:1,revision:0,rp:0,ranked:stats(),practice:[stats(),stats(),stats()],
    match:null,history:[],career:{peak:0,best:0,streak:0,roles:D.roles.map(stats),knockouts:0,upsets:0}});
  function delta(rp,gap,result){
    if(!Number.isSafeInteger(rp)||rp<0||![0,1].includes(gap)||![-1,0,1].includes(result))throw Error('Invalid rank');
    return result===0?rules[gap].win:0;
  }
  function chooseBot(target,rp,gap,recent,rng){
    // Project RP onto the 16 places in a division. Keep every eligible opponent reachable.
    const pool=S.players.filter(x=>x.division===tiers[target]).sort((a,b)=>a.elo-b.elo);
    const avoid=new Set(recent.slice(0,5).map(h=>h.bot));
    const at=gap?0:Math.min(1,(rp-target*500)/500)*(pool.length-1);
    const weights=pool.map((p,i)=>avoid.has(p.id)?0:1/(1+Math.abs(at-i)*.45));
    let pick=rng()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<pool.length;i++)if((pick-=weights[i])<0)return pool[i].id;
    return pool.find(p=>!avoid.has(p.id)).id;
  }
  function fixture(role,rp,level=0,rng=Math.random,recent=[]){
    if(!D.roles.includes(role)||![0,1,2,3].includes(level)||!Number.isSafeInteger(rp)||rp<0)throw Error('Unknown queue');
    const ranked=!level;
    const gap=Number(ranked&&tier(rp)<5&&rng()<.25);
    const target=tier(rp)+gap;
    const bot=ranked?chooseBot(target,rp,gap,recent,rng):null;
    const available=D.roles.filter(k=>k!==role);
    const foe=available[Math.floor(rng()*available.length)];
    const config={seed:Math.floor(rng()*4294967296),first:Math.floor(rng()*2),roles:[role,foe]};
    return {ranked,gap,target,bot,difficulty:level,version:D.version,config,moves:[],result:null};
  }
  function start(profile,role,level,rng){
    if(profile.match&&!profile.match.result)throw Error('Match in progress');
    profile.match=fixture(role,profile.rp,level,rng,profile.history);
  }
  function settle(p,s,forfeit=false){
    const m=p.match;
    if(!m||m.result||(!forfeit&&s.phase!=='end'))throw Error('Invalid settlement');
    const winner=forfeit?1:s.winner;
    const change=m.ranked?delta(p.rp,m.gap,winner):0;
    const stat=winner===0?'w':winner===1?'l':'d';
    (m.ranked?p.ranked:p.practice[m.difficulty-1])[stat]++;
    p.rp+=change;
    m.result={winner,change,rp:p.rp,reason:forfeit?'forfeit':s.reason};
    if(!m.ranked)return;
    const [role,foe]=m.config.roles,c=p.career;
    c.roles[role][stat]++;
    c.streak=winner===0?c.streak+1:0;
    c.best=Math.max(c.best,c.streak);
    c.peak=Math.max(c.peak,p.rp);
    if(winner===0){
      if(m.gap)c.upsets++;
      if(s.reason==='impact')c.knockouts++;
    }
    p.history.unshift({...m.result,role,foe,gap:m.gap,bot:m.bot,round:s.round,at:Date.now()});
    p.history.length=Math.min(50,p.history.length);
  }
  function advance(p,seat,action){
    const m=p.match;
    if(!m||m.result)throw Error('Already settled');
    const s=D.replay(m);
    if(action==='resign'&&seat===0){settle(p,s,true);return;}
    D.step(s,seat,action);m.moves.push([seat,action]);
    if(s.phase==='end')settle(p,s);
  }
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  const statsOK=s=>s&&natural(s.w)&&natural(s.l)&&natural(s.d);
  const validResult=r=>r&&[-1,0,1].includes(r.winner)&&Number.isSafeInteger(r.change)&&
    natural(r.rp)&&natural(r.rp-r.change)&&['score','stops','impact','draw','forfeit'].includes(r.reason);
  const validPair=(bot,gap,rp)=>[0,1].includes(gap)&&tier(rp)+gap<6&&S.get(bot)?.division===tiers[tier(rp)+gap];
  const validHistory=h=>validResult(h)&&natural(h.round)&&natural(h.at)&&h.at<=8640000000000000&&
    D.roles.includes(h.role)&&D.roles.includes(h.foe)&&h.role!==h.foe&&validPair(h.bot,h.gap,h.rp-h.change)&&
    h.change===delta(h.rp-h.change,h.gap,h.winner);
  function parse(raw){
    if(raw===null)return fresh();
    const p=JSON.parse(raw),c=p?.career;
    if(p?.version!==D.version||p.season!==1||!natural(p.revision)||!natural(p.rp)||!statsOK(p.ranked)||
       !Array.isArray(p.practice)||p.practice.length!==3||!p.practice.every(statsOK)||
       !Array.isArray(p.history)||p.history.length>50||!p.history.every(validHistory)||
       !c||![c.peak,c.best,c.streak,c.upsets,c.knockouts].every(natural)||c.peak<p.rp||c.best<c.streak||
       !Array.isArray(c.roles)||c.roles.length!==D.roles.length||!c.roles.every(statsOK)||
       ['w','l','d'].some(k=>c.roles.reduce((n,s)=>n+s[k],0)!==p.ranked[k]))throw Error('Save mismatch');
    if(p.match!==null){
      const m=p.match,r=m.result;
      if(typeof m.ranked!=='boolean'||(r!==null&&!validResult(r)))throw Error('Invalid match');
      const before=r?p.rp-r.change:p.rp;
      if(!natural(before)||m.target!==tier(before)+m.gap||
         (m.ranked?m.difficulty!==0||!validPair(m.bot,m.gap,before):
           ![1,2,3].includes(m.difficulty)||m.bot!==null||m.gap!==0))throw Error('Invalid opponent');
      const s=D.replay(m);
      if(!r&&s.phase==='end')throw Error('Unsettled match');
      if(r){
        const correct=r.reason==='forfeit'?r.winner===1&&s.phase!=='end':
          s.phase==='end'&&s.reason===r.reason&&s.winner===r.winner;
        if(!correct||r.rp!==p.rp||r.change!==(m.ranked?delta(before,m.gap,r.winner):0))throw Error('Invalid settlement');
      }
    }
    return p;
  }
  function commit(store,revision,change){
    const draft=parse(store.getItem(key));
    if(draft.revision!==revision)throw Error('Stale tab');
    change(draft);draft.revision++;store.setItem(key,JSON.stringify(draft));return draft;
  }
  return {key,legacyKey,tiers,tier,label,rules,delta,fixture,parse,fresh,start,advance,settle,commit};
})();
if(typeof module!=='undefined')module.exports=Ranking;
