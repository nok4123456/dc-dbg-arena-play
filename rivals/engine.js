'use strict';
// A suspended resolution only lives in memory. Replays contain seed, seats and decisions.
const Duel = (() => {
const {ROLES:heroes,CARDS:cards}=typeof module==='undefined'?{ROLES,CARDS}:require('./cards');
const combat=typeof module==='undefined'?Combat:require('./combat');
const version='rivals-local-1';
const roles=heroes.map(h=>h.role);
const kinds={H:'英雄',V:'反派',P:'超能力',E:'裝備',L:'地點',S:'起始',W:'弱點'};
const flag=(c,k)=>c.flags.includes(k);
const digit=(c,k)=>Number(c.flags.match(new RegExp(k+'([0-9])'))?.[1]||0);
const is=ks=>c=>ks.includes(c.kind);
const all=()=>true, weak=is('W'), punch=c=>c.kind==='S'&&c.power===1;
const speed=c=>flag(c,'s'), construct=c=>flag(c,'c'), defense=c=>flag(c,'d');
const attack=c=>flag(c,'a'), block=c=>digit(c,'b'), count=(list,fn)=>list.filter(fn).length;
const more=c=>c.cost>0, positive=c=>c.vp>0;
const has=(p,id)=>p.field.some(c=>c.id===id);
const level=p=>heroes[p.role].id+p.stage-1;
const value=c=>c.kind==='W'?-7:c.kind==='S'?c.power:c.cost+digit(c,'r')*.9+c.power*.5+(block(c)?1:0);
const minus=c=>1.6-value(c);
function remove(a,c){
  const i=a.indexOf(c);
  if(i<0)throw Error('Card outside zone '+c?.id);
  return a.splice(i,1)[0];
}
function poolFor(pair){
  const boxes=pair.map(r=>heroes[r].box);
  const weakBox=Math.max(...boxes);
  const supply=boxes.includes(2)?[2]:boxes.includes(3)?[3]:
    boxes.includes(4)&&boxes.includes(5)?[4,5]:[weakBox];
  return Object.values(cards).filter(c=>c.zone==='main'?
    pair.some(r=>heroes[r].box===c.box&&(c.side===2||r%2===c.side)):
    c.zone==='supply'?supply.includes(c.box):c.zone==='weak'&&c.box===weakBox);
}
function totals(p){
  const deck=[...p.deck,...p.hand,...p.discard,...p.field];
  const vp=deck.reduce((sum,c)=>sum+c.vp,0);
  const bonus=p.hits===0?0:p.hits===1?4:10;
  return {vp,bonus,total:vp+bonus,size:deck.length,hits:p.hits,peak:p.peak};
}
class Match {
  constructor({seed,first,roles:pair}){
    if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||![0,1].includes(first)||
       !Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||pair.some(r=>!roles.includes(r))) throw Error('Invalid duel setup');
    Object.assign(this,{rng:seed,turn:first,round:1,log:[],market:[],pool:[],trash:[],supplies:[],weakness:[],winner:null});
    let uid=0;
    const copies=c=>Array.from({length:c.copies},()=>({...c,uid:++uid}));
    for(const c of poolFor(pair)){
      if(c.zone==='main')this.pool.push(...copies(c));
      if(c.zone==='supply')this.supplies.push(Object.assign(copies(c),{id:c.id}));
      if(c.zone==='weak')this.weakness.push(...copies(c));
    }
    this.shuffle(this.pool);
    this.players=pair.map((role,seat)=>{
      const deck=Object.values(cards).filter(c=>c.zone==='start'&&c.box===heroes[role].box&&(c.box===1||c.side===role%2)).flatMap(copies);
      this.shuffle(deck);
      return {role,seat,stage:1,hits:0,peak:0,hand:deck.splice(-5),deck,discard:[],field:[],last:0,played:0};
    });
    this.totalCards=uid;
    while(this.market.length<5)this.surge();
    this.flow=this.run();
    this.resume();
  }
  random(){
    this.rng=(this.rng+0x6d2b79f5)>>>0;
    let t=Math.imul(this.rng^this.rng>>>15,1|this.rng);
    t^=t+Math.imul(t^t>>>7,61|t);
    return ((t^t>>>14)>>>0)/4294967296;
  }
  shuffle(a){
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(this.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
  }
  get me(){return this.players[this.turn]}
  get foe(){return this.players[1-this.turn]}
  get strike(){return this.mode==='strike'}
  target(p=this.foe){
    return Math.max(0,6+p.stage*3+Number(has(p,1306))-count(p.field,c=>weak(c)&&c.box>=3)+(p===this.foe?this.t.guard:0));
  }
  note(p,msg,c){
    this.log.unshift({seat:p.seat,round:this.round,msg,id:c?.id});
    if(this.log.length>100)this.log.pop();
  }
  bonus(n){
    this.power+=n;
    this.t.peak=Math.max(this.t.peak||0,this.power);
    this.me.peak=Math.max(this.power,this.me.peak);
  }
  resume(choice){
    const v=this.flow.next(choice);
    this.ask=v.value;
    if(!v.done){this.actor=v.value.seat;this.phase=v.value.phase}
    else {this.phase='end';this.actor=null}
  }
  *prompt(p,title,opts,phase='play',show=[],source=null){
    if(!opts.length)return null;
    const options=opts.map((o,i)=>({...o,key:o.key||'play:'+i}));
    const result=yield {seat:p.seat,title,options,phase,show,source:source||this.origin};
    return result;
  }
  *pick(p,title,list,optional=false,score=value,show=[]){
    if(!list.length)return null;
    const opts=list.map(c=>({c,label:c.name,score:score(c),zone:p.discard.includes(c)?'棄牌':p.hand.includes(c)?'手牌':p.field.includes(c)?'場上':this.market.includes(c)?'市集':this.trash.includes(c)?'已摧毀':''}));
    if(optional)opts.push({label:'略過',key:'pass',score:0});
    return (yield* this.prompt(p,title,opts,'play',show)).c||null;
  }
  *decide(p,title,yes,no,good=true,show=[]){
    const o=yield* this.prompt(p,title,[{label:yes,score:good?2:-1},{key:'pass',label:no,score:0}],'play',show);
    return o.key!=='pass';
  }
  surge(){
    const c=this.pool.pop();
    if(c)this.market.push(c);
    return c;
  }
  ready(p){
    if(!p.deck.length&&p.discard.length){
      p.deck.push(...p.discard.splice(0));this.shuffle(p.deck);
    }
    return p.deck.length;
  }
  drew(p,c){
    combat.effect(this,p.seat,'抽 1 張牌');
    p.hand.push(c);
    if(p===this.me)this.t.drawn++;
  }
  draw(p,n=1){
    let got=0;
    for(let i=0;i<n&&this.ready(p);i++){this.drew(p,p.deck.pop());got++}
    if(got)this.note(p,'抽取 '+got+' 張');
  }
  once(k){
    if(this.t.used.has(k))return false;
    this.t.used.add(k);return true;
  }
  *returnHand(p,n=1){
    while(n-->0&&p.hand.length){
      const c=yield* this.pick(p,'選一張手牌放到牌庫頂',p.hand,false,minus);
      p.deck.push(remove(p.hand,c));
      combat.effect(this,p.seat,'將 1 張手牌放到牌庫頂');
    }
  }
  *drop(p,from,c){
    remove(from,c);
    if(p===this.me){
      this.t.dropped.push(c);
      if(this.t.wand){
        this.t.wand=false;
        if(yield* this.decide(p,'天氣魔杖 · 轉交這張牌？','送給對手','正常棄掉',value(c)<=0,[c])){
          this.foe.hand.push(c);return;
        }
      }
    }else if(from===p.hand)this.t.exposed=true;
    combat.effect(this,p.seat,'棄掉「'+c.name+'」');
    this.note(p,'棄掉 '+c.name,c);
    p.discard.push(c);
    if(p===this.me)yield* this.changed('drop',c);
    if(c.id===1519){yield* this.gain(p,p.discard,c,p.hand);return}
    if([1314,1444].includes(c.id)&&this.once('back'+c.uid)&&
       (yield* this.decide(p,c.name+' · 首次棄掉','取回手中','留在棄牌堆',true,[c]))){
      p.hand.push(remove(p.discard,c));
      combat.effect(this,p.seat,'取回「'+c.name+'」');
    }
  }
  *discard(p,n=1,fn=all,optional=false,title='選擇棄掉的手牌'){
    const used=[];
    while(n-->0){
      const c=yield* this.pick(p,title,p.hand.filter(fn),optional,minus);
      if(!c)break;
      used.push(c);yield* this.drop(p,p.hand,c);
    }
    return used;
  }
  *exchange(p,n=1,m=1){
    this.draw(p,n);return yield* this.discard(p,m);
  }
  *recover(p,fn=all,n=1,optional=false,to=p.hand,different=false){
    const selected=[];
    while(n-->0){
      const c=yield* this.pick(p,to===p.hand?'取回棄牌到手中':'選擇放回牌庫頂的棄牌',
         p.discard.filter(c=>fn(c)&&(!different||!selected.includes(c.id))),optional);
      if(!c)break;
      selected.push(c.id);to.push(remove(p.discard,c));
      combat.effect(this,p.seat,to===p.hand?'取回「'+c.name+'」':'將 1 張棄牌放到牌庫頂');
    }
    return selected.length;
  }
  *look(p,test,opts={}){
    if(!this.ready(p))return;
    const {bottom=false,kill=false,draw=false,force=false}=opts;
    const c=p.deck.at(bottom?0:-1);
    const title=(bottom?'牌庫底':'牌庫頂')+' · '+c.name;
    if(test?.(c)){
      this.drew(p,remove(p.deck,c));this.note(p,'翻開並抽取 '+c.name,c);return;
    }
    if(force){yield* this.drop(p,p.deck,c);return}
    const yes=yield* this.decide(p,title,kill?'摧毀':'棄掉',draw?'抽入手牌':'放回原位',value(c)<(kill?1.1:2),[c]);
    if(yes){
      if(kill)yield* this.destroy(p,p.deck,c);
      else yield* this.drop(p,p.deck,c);
    }else if(draw)this.drew(p,remove(p.deck,c));
    else combat.effect(this,p.seat,bottom?'保留牌庫底的牌':'保留牌庫頂的牌');
  }
  *reveal(p,n,tests=[],discard=false,optional=false,src=p.deck){
    if(src===p.deck)this.ready(p);
    const shown=src.splice(-n).reverse();
    for(const test of tests){
      const c=yield* this.pick(p,'翻閱牌頂 · 選一張加入手牌',shown.filter(test),optional,value,shown.slice());
      if(c)this.drew(p,remove(shown,c));
    }
    if(src===this.pool||discard){
      while(shown.length){
        const c=yield* this.pick(p,src===this.pool?'主牌頂 · 可加入市集':'牌庫頂 · 可棄掉任意張',shown,true,src===this.pool?value:minus);
        if(!c)break;
        if(src===this.pool)this.market.push(remove(shown,c));
        else yield* this.drop(p,shown,c);
      }
    }
    const sorted=[];
    while(shown.length>1){
      const c=yield* this.pick(p,'排列牌庫 · 先選最上面的一張',shown);
      sorted.push(remove(shown,c));
    }
    src.push(...sorted.concat(shown).reverse());
  }
  *changed(type,c){
    const t=this.t,p=this.me;
    if(t.brain){this.bonus(2*t.brain);t.brain=0}
    if(type==='drop'){this.bonus(t.raven);return}
    this.bonus(t.atom+t.death*c.cost);
    t.death=0;
    if(t.shu){this.draw(p,t.shu);t.shu=0}
  }
  *destroy(p,from,c){
    if(!c||!from.includes(c))return;
    const owned=[p.hand,p.deck,p.discard].includes(from);
    remove(from,c);
    combat.effect(this,p.seat,'摧毀 1 張牌');
    this.note(p,'摧毀 '+c.name,c);
    if(weak(c)&&c.box>=3)this.weakness.push(c);
    else if(c.zone==='supply'&&c.box>=3)this.supplies.find(stack=>stack.id===c.id).push(c);
    else this.trash.push(c);
    if(c.id===1519&&owned)yield* this.gain(p,this.trash,c,p.hand);
    if(p===this.me){
      this.t.killed.push(c);
      yield* this.changed('kill',c);
      if(has(p,1426))this.bonus(1);
    }
    if(has(p,1424)&&this.once('negative'+p.seat))this.draw(p);
    if(has(p,1491))yield* this.recover(p,all,1,true,p.deck);
    for(const q of [this.me,this.foe]){
      if(this.trash.includes(c)&&q.hand.some(x=>x.id===1541)&&
         (yield* this.decide(q,'骷髏飛船 · 取得剛被摧毀的牌？','取得並棄一張','略過',value(c)>3,[c]))){
        this.note(q,'展示 骷髏飛船');
        yield* this.gain(q,this.trash,c,q.hand);yield* this.discard(q);
      }
    }
  }
  *kill(p,zones=[p.hand,p.discard],test=all,optional=true){
    const c=yield* this.pick(p,'選擇要摧毀的牌',zones.flat().filter(test),optional,zones[0]===this.market?value:minus);
    if(c)yield* this.destroy(p,zones.find(z=>z.includes(c)),c);
    return c;
  }
  weak(p,to=p.discard){
    const c=this.weakness.pop();
    if(!c)return false;
    combat.effect(this,p.seat,to===p.hand?'弱點加入手牌':to===p.field?'弱點進場':'獲得 1 張弱點');
    this.note(p,'獲得弱點',c);to.push(c);return true;
  }
  *gain(p,from,c,to=p.discard){
    if(!c||!from.includes(c))return;
    remove(from,c);
    combat.effect(this,p.seat,'獲得「'+c.name+'」');
    this.note(p,'取得 '+c.name,c);
    if(level(p)===291&&from===this.market&&is('VE')(c)&&
       (yield* this.decide(p,'路瑟 · 收到 '+c.name,'放到牌庫底','正常取得',to===p.discard,[c])))p.deck.unshift(c);
    else to.push(c);
    if([1459,1460,1462,1466,1470].includes(c.id))this.weak(p);
    if(p===this.me)this.t.gained.push(c);
    if(level(p)===284&&c.cost>=5&&this.once('adam'+p.seat))yield* this.kill(p,[p.field],c=>weak(c)||c.name==='破綻');
    if(level(p)===287&&is('H')(c))yield* this.superman(p);
    if(level(p)===290&&p===this.me)yield* this.lex(p);
  }
  *superman(p){
    if((p.deck.length||p.discard.length)&&(yield* this.decide(p,'超人 · 鋼鐵之軀','翻開牌頂','略過')))yield* this.look(p,is('P'));
  }
  *lex(p){
    const a=this.t.gained.concat(this.t.plays);
    if(a.some(is('V'))&&a.some(is('E'))&&this.once('lex'))yield* this.kill(p,[p.hand]);
  }
  price(c){
    return c.cost-Number((level(this.me)===275&&speed(c)&&!this.t.speedBuy)||
      (level(this.me)===291&&is('VE')(c)&&this.market.includes(c))||c===this.t.discount);
  }
  stock(id){return this.supplies.find(z=>z.at(-1)?.id===id)||[]}
  shop(){
    return this.market.concat(this.supplies.map(z=>z.at(-1)).filter(Boolean));
  }
  *buy(c){
    this.power-=this.price(c);
    if(speed(c))this.t.speedBuy=true;
    yield* this.gain(this.me,this.market.includes(c)?this.market:this.stock(c.id),c);
  }
  blockValue(p,c){
    const a=this.me,f=p.discard;
    switch(c.id){
      case 1317:return p.stage;
      case 1321:return count(a.field,is('V'));
      case 1326:return count(f,is('H'))+1;
      case 1330:return count(a.field,is('H'));
      case 1338:return count(f,is('V'))+1;
      case 1349:return f.some(defense)?4:2;
      case 1350:return f.some(attack)?4:2;
      case 1401:return 2+count(a.field,speed);
      case 1414:return f.concat(p.hand).some(speed)?4:2;
      case 1455:return p.hand.some(is('P'))?4:2;
      case 1471:return count(this.trash,is('HV'));
      case 1472:return 2+count(f.concat(p.field),weak);
      case 1487:return p.hand.some(is('H'))?4:2;
      case 1488:return p.hand.some(is('V'))?4:2;
      case 1507:return a.field.some(is('E'))?4:2;
      case 1527:return a.field.some(is('P'))?4:2;
      default:return block(c);
    }
  }
  *blocks(){
    const p=this.foe;
    for(let i=0;i<60;i++){
      const list=p.hand.filter(block);
      if(!list.length)break;
      const need=this.power-this.target()+1;
      const max=list.reduce((n,c)=>n+this.blockValue(p,c),0);
      const opts=list.map(c=>{
        const n=this.blockValue(p,c);
        return {c,key:'block:'+p.hand.indexOf(c),label:'格擋 +'+n,score:need<=0||max<need?-1:n*3-value(c)*.3};
      });
      opts.push({key:'pass',label:need<=0?'完成格擋':'停止格擋',score:0});
      const {c}=yield* this.prompt(p,'對方 '+this.power+' 戰力 · '+(need>0?'尚需格擋 '+need:'已成功擋下'),opts,'block');
      if(!c)return;
      this.origin=c;
      let n=this.blockValue(p,c);
      yield* this.drop(p,p.hand,c);
      if([1414,1455,1487,1488].includes(c.id)&&n===4){
        const eligible=c.id===1414?p.hand.concat(p.discard).filter(speed):p.hand.filter(is(({1455:'P',1487:'H',1488:'V'})[c.id]));
        const revealed=yield* this.pick(p,'展示一張牌，額外格擋 2',eligible,true,()=>3);
        if(!revealed)n-=2;
        else this.note(p,'展示 '+revealed.name,revealed);
      }
      const before=this.target();
      this.t.guard+=n;this.note(p,'格擋 +'+n,c);
      combat.guard(this,c,n,before);
      switch(c.id){
        case 1316:case 1540:yield* this.kill(p);break;
        case 1342:this.weak(this.me);this.weak(this.me);break;
        case 1373:yield* this.kill(p,[p.field,p.discard]);break;
        case 1382:for(let j=0;j<2;j++){
          const x=yield* this.pick(p,'從已毀牌補充市集',this.trash.filter(more),true);
          if(!x)break;
          this.market.push(remove(this.trash,x));
          combat.effect(this,p.seat,'將「'+x.name+'」放入市集');
        }break;
        case 1387:for(let j=0;j<2;j++)if(!(yield* this.kill(p,[this.market])))break;break;
        case 1395:case 1539:this.weak(this.me);break;
        case 1405:this.draw(p);break;
        case 1436:yield* this.look(p);break;
        case 1443:yield* this.kill(p,[p.discard]);break;
        case 1477:this.draw(p,2);break;
        case 1535:yield* this.look(p,is('H'));break;
      }
      combat.end(this);
      this.origin=null;
    }
  }
  *defend(p,c){
    const a=this.me;
    if([1298,1353].includes(c.id))this.t.exposed=true;
    else yield* this.drop(p,p.hand,c);
    this.note(p,'防禦成功 · '+c.name,c);
    if(has(a,1361)&&this.once('silence')){
      combat.effect(this,p.seat,'防禦的額外效果被取消');
      return;
    }
    switch(c.id){
      case 1270:this.t.guard++;break;
      case 1294:case 1299:this.draw(p);break;
      case 1319:this.draw(p);yield* this.kill(p,[p.discard]);break;
      case 1328:this.draw(p);this.weak(a);break;
      case 1329:{const z=this.stock(1368);yield* this.gain(p,z,z.at(-1),p.hand);break}
      case 1344:this.draw(p,2);yield* this.kill(p);break;
      case 1351:this.draw(p,2);yield* this.returnHand(p);break;
      case 1353:yield* this.exchange(p);break;
      case 1356:if(!(yield* this.recover(p,construct,1,true)))this.draw(p);break;
      case 1396:this.draw(p);yield* this.kill(p,[p.hand]);yield* this.kill(p,[this.market]);break;
      case 1407:this.draw(p,2);break;
      case 1410:yield* this.kill(p);break;
      case 1420:this.draw(p,2);this.t.guard+=2;break;
      case 1439:yield* this.recover(p,is('P'),1,true,p.deck);break;
      case 1441:this.draw(p);yield* this.kill(p,[p.hand]);break;
      case 1445:yield* this.recover(p,is('V'));this.draw(p);break;
      case 1452:yield* this.recover(p,x=>x.cost<=3);this.draw(p);break;
      case 1490:
        if(p.discard.some(is('HV'))&&(yield* this.decide(p,'巫師之杖','回收英雄及反派','抽兩張',count(p.discard,is('HV'))>1))){
          yield* this.recover(p,is('H'));yield* this.recover(p,is('V'));
        }else this.draw(p,2);
    }
  }
  *hit(id,fast=false,parity=0){
    const p=this.me,q=this.foe,t=this.t;
    t.attacks++;
    combat.attack(this,id);
    this.note(p,'發動攻擊',this.origin);
    if(has(q,1360)&&(yield* this.discard(q,1,all,true,'莫戈 · 可棄一抽一')).length)this.draw(q);
    let d;
    if(!t.pierce)d=yield* this.pick(q,'受到攻擊 · 選擇防禦牌',q.hand.filter(defense),true,c=>12-value(c));
    t.pierce=false;
    combat.answer(this,d);
    if(d){
      const guard=t.guard;
      yield* this.defend(q,d);
      if(t.guard!==guard)combat.effect(this,q.seat,'門檻 +'+(t.guard-guard));
    }
    else {
      t.hits++;
      switch(id){
        case 272:if((yield* this.discard(q))[0]?.cost===0){
          this.bonus(1);combat.effect(this,p.seat,'戰力 +1');
        }break;
        case 1283:yield* this.discard(q,1,is('E'));break;
        case 1284:case 1442:yield* this.discard(q,1,block);break;
        case 1285:case 1358:yield* this.discard(q);break;
        case 1290:yield* this.discard(q,1,c=>c.cost%2===parity);break;
        case 1331:if(q.hand.length)yield* this.drop(q,q.hand,q.hand[Math.floor(this.random()*q.hand.length)]);break;
        case 1333:if(this.ready(q)){
          const top=q.deck.at(-1);this.note(q,'翻開 '+top.name,top);
          combat.effect(this,q.seat,'翻開「'+top.name+'」');
          if(more(top))yield* this.drop(q,q.deck,top);
        }break;
        case 1335:yield* this.borrow(q.discard,c=>is('HV')(c)&&c.cost<=4,q.discard);break;
        case 1337:{
          const c=yield* this.pick(q,'選一張零費棄牌放到牌庫底',q.discard.filter(c=>!more(c)));
          if(c){
            q.deck.unshift(remove(q.discard,c));
            combat.effect(this,q.seat,'將 1 張零費棄牌放到牌庫底');
          }break;
        }
        case 1340:case 1467:{
          const c=yield* this.pick(p,'可交給對方一張牌',p.hand.concat(p.discard),true,minus);
          if(c)yield* this.gain(q,p.hand.includes(c)?p.hand:p.discard,c,id===1340?q.discard:q.hand);break;
        }
        case 1343:yield* this.gain(q,this.trash,this.trash.find(punch));break;
        case 1385:yield* this.discard(q,1,fast&&q.hand.some(speed)?speed:c=>!weak(c));break;
        case 1406:yield* this.discard(q,1,c=>c.text.includes('對決')&&![1394,1508,1534].includes(c.id));break;
        case 1461:if(q.discard.some(is('P')))this.weak(q);break;
        case 1462:this.weak(q,q.hand);break;
        case 1468:yield* this.discard(q,1,is('P'));break;
        default:this.weak(q);
      }
      if(level(p)===273&&t.hits===1||level(p)===274&&this.strike)this.draw(p);
      if(t.hits===1&&has(p,1363))yield* this.kill(p);
    }
    if(t.attacks===1){
      if(t.beast)this.draw(p,t.beast);
      if(t.nax)yield* this.kill(p);
    }
    combat.end(this);
  }
  *borrow(from,fn=all,to=from,optional=false,top=false){
    const p=this.me;
    if(this.t.depth>=10)return false;
    const c=top?from.at(-1):yield* this.pick(p,'選擇借用的牌',from.filter(fn),optional);
    if(!c)return false;
    remove(from,c);
    combat.effect(this,p.seat,'借用「'+c.name+'」');
    this.t.depth++;
    yield* this.play(c);
    this.t.depth--;
    if(!p.field.includes(c))return true;
    if(to==='later'||to==='burn'||to==='line'||to==='bottom'||to==='gift'||to==='hand'||to==='discard'){
      this.t.loans.push({c,to,from});
    }else{
      if(to==='either'){
        if(yield* this.decide(p,'主牌庫 · '+c.name,'放回牌頂','放到牌底',true,[c]))this.pool.push(remove(p.field,c));
        else this.pool.unshift(remove(p.field,c));
      }else if(to==='destroy')yield* this.destroy(p,p.field,c);
      else to.push(remove(p.field,c));
    }
    return true;
  }
  *revealFoe(id){
    const p=this.me,q=this.foe;
    let guess;
    if([1500,1506,1526].includes(id)){
      const opts=['H','V','P','E','L','W'].map(k=>({k,label:kinds[k],score:k==='P'?2:1}));
      guess=(yield* this.prompt(p,'預測對方手牌類型',opts)).k;
    }
    if(q.hand.length){
      if(id!==1501)this.t.exposed=true;
      yield* this.prompt(p,'對方手牌 · '+q.hand.length+' 張',[{label:'繼續',score:1}],'play',q.hand.slice());
    }
    const matches=guess?count(q.hand,is(guess)):0;
    if(id===1500)this.bonus(matches?3:1);
    if(id===1506)this.draw(p,matches);
    if(id===1526&&matches)yield* this.kill(p,[p.field,p.hand,p.discard],c=>c!==this.origin);
    if(id===1523)this.bonus(new Set(q.hand.map(c=>c.cost)).size);
    if(id===1510||id===1515)yield* this.borrow(q.hand,is(id===1510?'E':'P'),'hand',true);
  }
  *hero(c){
    const p=this.me,t=this.t,a=t.plays,k=level(p),b=this.strike;
    const both=(x,y)=>a.some(is(x))&&a.some(is(y));
    const first=count(a,x=>x.id===c.id)===1;
    if(k===264&&both('H','E')&&this.once(k))yield* this.borrow(this.market,x=>x.kind!=='L');
    if(k===267&&both('V','P')&&this.once(k))yield* this.borrow(this.pool,all,this.pool,false,true);
    if([269,270,272].includes(k)&&p.field.some(construct)&&p.field.some(is(k===272?'V':'H'))&&this.once(k)){
      if(k===269)yield* this.kill(p,[p.hand]);
      if(k===270)yield* this.exchange(p,2,1);
      if(k===272)yield* this.hit(k);
    }
    if(k===265&&b&&is('EH')(c)||k===268&&b&&is('VP')(c)||k===273&&attack(c)||k===274&&b&&is('V')(c))this.bonus(1);
    if(k===271&&b&&is('H')(c))yield* this.look(p,x=>construct(x)||defense(x));
    if(k===276){
      if(is('H')(c))this.bonus(1);
      if(count(a,is('P'))===2&&this.once(k)){
        const x=yield* this.pick(p,'增援 · 選擇已毀牌，略過則改用主牌頂',this.trash.filter(more),true);
        if(x)this.market.push(remove(this.trash,x));else this.surge();
      }
    }
    if(k===277&&b){
      if(is('P')(c)&&first)yield* this.exchange(p);
      if(is('H')(c)){
        this.bonus(1);
        const x=yield* this.pick(p,'將已毀牌放回主牌頂',this.trash.filter(more));
        if(x)this.pool.push(remove(this.trash,x));
      }
    }
    if(k===278&&is('V')(c)&&this.once(k)){yield* this.kill(p,[this.market],all,false);this.draw(p)}
    if(k===280&&b&&is('V')(c)&&this.once(k))yield* this.destroy(p,this.pool,this.pool.at(-1));
    if(k===283&&b&&is('P')(c))yield* this.recover(p,x=>is('H')(x)&&x.cost<c.cost,1,true);
    if(k===286&&b&&first&&is('PV')(c))yield* this.look(p,x=>x.cost>=5,{force:true});
    if(k===287&&is('H')(c))yield* this.superman(p);
    if(k===288&&both('H','P')&&this.once(k)){this.bonus(1);this.draw(p)}
    if(k===290)yield* this.lex(p);
    if(has(p,1544)&&both('H','P')&&this.once(1544))yield* this.look(p,null,{kill:true,draw:true});
  }
  *play(c){
    const p=this.me,q=this.foe,t=this.t,b=this.strike,fast=t.drawn>0;
    const {market:m,trash:z,pool:main}=this;
    const f=p.field,h=p.hand,d=p.discard,a=t.plays;
    const old=this.origin;
    this.origin=c;
    if(is('P')(c))this.bonus(t.max);
    if(is('VE')(c))this.bonus(t.cold);
    if(is('V')(c)&&t.wave){t.wave=false;this.bonus(2)}
    f.push(c);a.push(c);
    p.played++;
    this.note(p,'打出 '+c.name,c);
    this.bonus(c.power);
    this.draw(p,digit(c,'r'));
    const id=c.id;
    const hasKind=k=>f.some(is(k));
    switch(id){
      case 1264:yield* this.recover(p,all,1,false,p.deck);break;
      case 1266:case 1282:{
        const test=is(id===1266?'V':'H');
        yield* this.kill(p,[m],test);
        if(b&&!m.some(test))this.bonus(id===1266?3:1);break;
      }
      case 1267:if(b&&this.ready(q))yield* this.borrow(q.deck,all,q.discard,false,true);break;
      case 1269:yield* this.kill(p,[d]);break;
      case 1271:while(this.ready(p)){const x=p.deck.pop();this.drew(p,x);if(x.kind!=='E')break}break;
      case 1272:yield* this.reveal(p,2,[all]);break;
      case 1275:if(this.ready(p)){
        const x=p.deck.at(-1);this.note(p,'翻開 '+x.name,x);
        if(is('E')(x))this.bonus(x.cost);else this.draw(p);
      }break;
      case 1278:case 1348:yield* this.kill(p);break;
      case 1279:if(!(yield* this.borrow(q.discard,x=>x.cost<=4,q.discard,true)))this.bonus(1);break;
      case 1283:case 1284:case 1285:case 1304:case 1331:case 1333:case 1337:case 1340:case 1343:case 1358:
      case 1385:case 1406:case 1412:case 1461:case 1462:case 1467:case 1468:case 1476:yield* this.hit(id,fast);break;
      case 1286:case 1380:if(id===1286?b:fast){
        const x=yield* this.pick(p,'獲得已毀牌',z.filter(id===1286?is('HV'):all),true);
        if(x)yield* this.gain(p,z,x,id===1286?h:d);
      }break;
      case 1287:if(this.power>=3&&main.length&&
        (yield* this.decide(p,'謎語人 · 支付 3 戰力？','揭開主牌頂','略過',!b))){
          this.power-=3;
          const x=main.at(-1);
          const first=main.length===1||(yield* this.decide(q,'謎語人 · 指定對方獲得的牌','這一張','下一張',value(x)<5,[x]));
          yield* this.gain(p,main,first?x:main.at(-2));
        }break;
      case 1288:yield* this.hit(id);if(b)this.bonus(2*count(q.discard,weak));break;
      case 1290:yield* this.hit(id,false,Number(yield* this.decide(p,'雙面人 · 選擇費用','奇數','偶數',false)));break;
      case 1291:yield* this.kill(p,[h,d],x=>weak(x)||x.name==='破綻');break;
      case 1292:if(b)yield* this.gain(p,main,main.at(-1),h);else this.bonus(2);break;
      case 1293:case 1470:yield* this.look(p,null,{draw:true,kill:true});break;
      case 1296:if(b)this.draw(p,2);break;
      case 1300:case 1315:case 1376:case 1440:{
        const first=id===1440?b&&count(a,x=>!weak(x))===1&&
          (yield* this.decide(p,'佛萊迪 · 更換手牌？','棄掉並抽四張','略過',h.length<4)):a.length===1;
        if(first){for(const x of h.slice())yield* this.drop(p,h,x);this.draw(p,4)}
        else if(id===1300)this.bonus(2);
        if(id===1376&&fast){
          this.bonus(1);
          const x=yield* this.pick(p,'放入市集',z.filter(x=>x.vp===1));
          if(x)m.push(remove(z,x));
        }break;
      }
      case 1301:if(b)yield* this.recover(p,is('H'));break;
      case 1303:if(b)yield* this.discard(q);break;
      case 1305:case 1411:yield* this.discard(p);break;
      case 1308:if(b)this.bonus(1);break;
      case 1317:this.bonus(p.stage);break;
      case 1318:yield* this.discard(p,2);if(b)yield* this.recover(p,is('H'));break;
      case 1320:for(let i=0;i<(b?2:1);i++)yield* this.borrow(m,all,'later');break;
      case 1322:if(b){const stack=this.stock(1368);yield* this.gain(p,stack,stack.at(-1),h)}break;
      case 1323:if(!(yield* this.recover(p,construct,3,true)))this.bonus(3);break;
      case 1324:if(b)this.bonus(count(d,defense));break;
      case 1325:if((yield* this.discard(p,1,all,true,'可棄一張發動攻擊')).length)yield* this.hit(id);break;
      case 1327:if(d.some(defense))this.draw(p);break;
      case 1332:if(t.exposed)this.bonus(3);else t.bekka++;break;
      case 1334:if(b)this.bonus(count(f,construct));break;
      case 1335:case 1442:if(b)yield* this.hit(id);break;
      case 1336:t.pierce=true;break;
      case 1339:if(t.attacks)yield* this.kill(p);else t.nax=true;break;
      case 1341:if(f.some(construct)){
        const x=yield* this.pick(p,'可將手牌交到棄牌堆',h,true,minus);
        if(x){
          const dest=(yield* this.decide(p,'選擇接收者','對手','自己'))?q:p;
          if(dest===p)d.push(remove(h,x));else yield* this.gain(q,h,x);
        }
      }break;
      case 1345:if(t.hits)this.bonus(3);else{this.bonus(1);t.tri++}break;
      case 1346:if(t.attacks)this.draw(p);else t.beast++;break;
      case 1347:{
        const x=yield* this.pick(p,'可將市集牌移到底部並補牌',m,true,()=>-1);
        if(x){main.unshift(remove(m,x));this.surge()}break;
      }
      case 1352:if(b)this.bonus(count(d,attack));break;
      case 1353:this.bonus(count(f,is('H')));break;
      case 1354:if(b)this.draw(p,t.attacks);break;
      case 1355:{
        const x=yield* this.pick(p,'回收一張防禦牌',d.filter(defense),true);
        if(x)((yield* this.decide(p,'綠燈電池','取到手中','放到牌頂'))?h:p.deck).push(remove(d,x));
        break;
      }
      case 1356:case 1524:yield* this.returnHand(p);break;
      case 1357:if(yield* this.decide(p,'交換牌庫與棄牌堆並洗牌？','交換','略過',false)){
        [p.deck,p.discard]=[d,p.deck];this.shuffle(p.deck);
      }break;
      case 1359:yield* this.recover(p,attack);break;
      case 1368:case 1431:case 1551:case 1497:
        if(b&&f.includes(c)&&this.supplies.some(s=>s.id===id||s.at(-1)?.id===id)&&
          (yield* this.decide(p,c.name+' · '+(id===1497?'改為借用主牌頂？':'歸還補給並抽一棄一？'),'歸還','保留',id!==1497||this.power<this.target(),[c]))){
          this.supplies.find(s=>s.id===id||s.at(-1)?.id===id).push(remove(f,c));
          if(id===1497){this.power-=2;yield* this.borrow(main,all,this.market,false,true)}
          else yield* this.exchange(p);
        }break;
      case 1370:if(fast)this.draw(p);break;
      case 1371:this.bonus(f.some(block)?3:1);break;
      case 1373:{
        const x=yield* this.kill(p,[f]);
        if(x){const y=yield* this.pick(p,'獲得一張相同費用的已毀牌',z.filter(y=>y.cost===x.cost));yield* this.gain(p,z,y)}
        break;
      }
      case 1374:if(fast)yield* this.reveal(p,4,[],true);break;
      case 1375:if(hasKind('P'))yield* this.hit(id);break;
      case 1377:if(b){this.draw(p);t.iris++}break;
      case 1378:if(fast)yield* this.recover(p,all,2,true,p.deck);break;
      case 1379:if(b&&fast)yield* this.recover(p,x=>t.dropped.includes(x),2,true);break;
      case 1381:yield* this.discard(p);if(fast){this.bonus(count(a,is('P')));t.max++}break;
      case 1383:if(fast&&(yield* this.discard(p,1,all,true)).length)yield* this.borrow(m,x=>x.cost<=4,'later');break;
      case 1384:{const n=count(f,is('VE'))-1;if(n>0)yield* this.reveal(p,n,[],true);break}
      case 1386:this.bonus(count(a,is('VE')));t.cold++;break;
      case 1389:yield* this.kill(p,[m],all,false);yield* this.kill(p,[d],all,false);if(fast)this.bonus(count(z,speed));break;
      case 1390:if(b)yield* this.reveal(p,4,[is('V'),is('E')]);break;
      case 1391:if(hasKind('P'))this.draw(p);break;
      case 1392:yield* this.kill(p,[h],all,false);yield* this.kill(p,[m],all,false);
        if(b){if(count(a,is('V'))>1)this.bonus(2);else t.wave=true}break;
      case 1393:yield* this.borrow(m,x=>x.vp<count(f,is('V'))-1);break;
      case 1394:case 1508:
        if(id===1394&&t.killed.length)this.draw(p);
        if(!b&&(id===1508||fast)&&(yield* this.decide(p,'轉入對決後不能再購買','轉入對決','繼續購買',this.power>=this.target())))this.confront();
        break;
      case 1396:if(fast)this.bonus(1);break;
      case 1397:if(fast)yield* this.hit(id);break;
      case 1398:if(b)yield* this.recover(p);break;
      case 1399:if(b&&q.discard.some(weak))q.field.push(remove(q.discard,q.discard.find(weak)));break;
      case 1400:yield* this.recover(p,x=>x.vp<=0,1,true);break;
      case 1402:if(t.dropped.length)this.bonus(1);if(count(f,is('V'))>1)yield* this.hit(id);break;
      case 1403:for(let i=0;i<2;i++)yield* this.destroy(p,main,main.at(-1));
        if(fast)yield* this.borrow(z,all,'gift',true);break;
      case 1404:if(f.some(speed))yield* this.kill(p,[f]);break;
      case 1407:{const x=yield* this.pick(p,'可將已毀牌放入市集',z.filter(more),true);if(x)m.push(remove(z,x));break}
      case 1408:if(b)t.fallback=true;break;
      case 1409:this.bonus(b?count(a,positive)-1:2);break;
      case 1410:case 1509:yield* this.look(p,null,{kill:true});break;
      case 1413:if(b&&(yield* this.discard(p,1,all,true)).length)this.draw(p,2);break;
      case 1415:if(!(yield* this.borrow(z,more,'either',true)))yield* this.borrow(m,all,'burn');break;
      case 1416:if(yield* this.kill(p,[m]))this.surge();break;
      case 1417:if(f.some(speed))yield* this.borrow(main,all,'burn',false,true);break;
      case 1418:yield* this.recover(p,speed,1,false,p.deck);break;
      case 1419:yield* this.destroy(p,main,main.at(-1));if(b)yield* this.borrow(z,speed,'line');break;
      case 1421:t.wand=true;break;
      case 1433:if(b){this.bonus(t.killed.length);t.atom++}break;
      case 1434:if(!(yield* this.pick(p,'展示超能力，略過則棄一張',h.filter(is('P')),true)))yield* this.discard(p);break;
      case 1435:t.brain++;break;
      case 1436:yield* this.returnHand(p,2);break;
      case 1437:if(t.dropped.length)this.draw(p);break;
      case 1438:if(main.length)yield* this.reveal(p,3,[],false,false,main);break;
      case 1441:case 1481:yield* this.kill(p,[h]);break;
      case 1445:yield* this.kill(p,[f]);break;
      case 1446:yield* this.discard(p,2);if(b)this.bonus(new Set(d.filter(is('P')).map(x=>x.id)).size);break;
      case 1447:if(b){this.bonus(t.dropped.length);t.raven++}break;
      case 1448:if(b){yield* this.kill(p,[m]);yield* this.kill(p,[d])}break;
      case 1449:if(b&&d.some(is('P')))this.draw(p,2);break;
      case 1450:yield* this.recover(p,x=>x.cost<=3,2,true,h,true);break;
      case 1451:if(this.ready(p)){
        const x=p.deck[0],r=yield* this.prompt(p,'牌庫底 · '+x.name,[{label:'放到牌頂',score:value(x)},{label:'棄掉',score:1},{label:'留在牌底',score:0}],'play',[x]);
        if(r.key==='play:0')p.deck.push(p.deck.shift());if(r.key==='play:1')yield* this.drop(p,p.deck,x);
      }break;
      case 1453:{
        const stack=this.stock(1497),sources=[stack,m,z],choices=sources.map(s=>s.find(x=>x.id===1497)).filter(Boolean);
        const x=choices.length<=1?choices[0]:yield* this.pick(p,'取得力量之言',choices);
        if(x)yield* this.gain(p,sources.find(s=>s.includes(x)),x,h);break;
      }
      case 1454:if(b)t.death++;break;
      case 1456:if(this.weakness.length&&(yield* this.decide(p,'妒忌 · 取得弱點並借用主牌頂？','借用','略過',b))){
        this.weak(p);yield* this.borrow(main,all,'either',false,true);
      }break;
      case 1457:do{yield* this.kill(p,[m],all,false)}while(m.length>4);t.famine=true;break;
      case 1458:if(b)yield* this.borrow(z,is('HV'),'bottom',true);break;
      case 1459:if(b)this.bonus(count(f.concat(d),weak));break;
      case 1460:case 1478:if(this.ready(p)){
        if(id===1460)this.weak(p);
        const xs=p.deck.splice(id===1460?-3:-4);
        if(id===1460){
          const x=yield* this.pick(p,'翻開牌頂 · 棄掉一張並抽取其餘',xs,false,minus);
          yield* this.drop(p,xs,x);
        }
        for(const x of xs.slice().reverse()){
          if(id===1478&&x.cost>4)yield* this.drop(p,xs,x);else this.drew(p,remove(xs,x));
        }
      }else if(id===1460)this.weak(p);break;
      case 1463:if(b){this.bonus(count(a,is('P')));t.max++}break;
      case 1464:if(b)this.bonus(count(f.concat(d),is('V'))-1);break;
      case 1465:yield* this.hit(id);if(b)yield* this.kill(p,[m],is('HV'),false);break;
      case 1466:yield* this.kill(p,[h,d],x=>!weak(x),false);break;
      case 1469:if(b)yield* this.reveal(p,3,[is('P')],true);break;
      case 1473:if(b)this.bonus(count(f.concat(d),is('H')));break;
      case 1474:yield* this.recover(p,is('V'),1,true,p.deck);break;
      case 1479:case 1484:yield* this.reveal(p,id===1479?2:3,[],true);break;
      case 1480:if(t.killed.length)this.draw(p);else t.shu++;break;
      case 1482:case 1528:if(hasKind('H'))yield* this.kill(p);break;
      case 1485:if(b)this.bonus(p.stage);break;
      case 1486:yield* this.recover(p,is('P'));break;
      case 1489:if((yield* this.discard(p,1,all,true)).length)this.draw(p);break;
      case 1500:case 1501:case 1506:case 1526:yield* this.revealFoe(id);break;
      case 1502:if(b)yield* this.recover(p,x=>is('P')(x)&&x.cost<=5,2,true);break;
      case 1503:{
        const x=yield* this.pick(p,'可替對方取回棄牌',q.discard,true,minus);
        if(x){q.hand.push(remove(q.discard,x));yield* this.kill(p,[h,d],is('WS'))}break;
      }
      case 1504:if(count(f,is('H'))>1)this.bonus(2);break;
      case 1505:yield* this.recover(p,is('P'),1,true,p.deck);break;
      case 1510:case 1515:if(b)yield* this.revealFoe(id);break;
      case 1511:case 1525:if(hasKind(id===1511?'P':'E'))this.weak(q);break;
      case 1512:this.bonus(count(f,is('P')));break;
      case 1513:case 1517:if(b||id===1517){
        const x=yield* this.pick(p,'從市集取得一張牌',m.filter(id===1513?is('HP'):x=>is('E')(x)&&x.cost<=5),id===1517);
        if(x)yield* this.gain(p,m,x,id===1513?h:p.deck);
      }break;
      case 1514:if(b){this.bonus(1);yield* this.kill(p,[m])}break;
      case 1516:case 1518:if(id===1516)this.draw(p,p.stage);
        if(yield* this.kill(p,[m]))this.surge();
        if(id===1518&&b)yield* this.recover(p,x=>x.cost===5);break;
      case 1520:if(b)this.bonus((yield* this.kill(p,[m]))?.vp||0);break;
      case 1521:yield* this.reveal(p,2,[is('EV')],false,true);break;
      case 1522:yield* this.recover(p,is('E'),1,true,p.deck);break;
      case 1523:if(b)yield* this.revealFoe(id);else this.draw(p);break;
      case 1529:this.weak(q,q.field);break;
      case 1530:if(hasKind('V'))yield* this.kill(p);break;
      case 1531:{const xs=yield* this.discard(p,2);yield* this.recover(p,x=>xs.includes(x)&&is('HP')(x),1,true);break}
      case 1532:if(b)yield* this.kill(p,[f,h,d],x=>!f.includes(x)||weak(x));break;
      case 1534:if((yield* this.kill(p,[d]))?.vp>0){this.draw(p);if(!b)this.confront()}break;
      case 1536:if(b)this.bonus(count(d.concat(a),x=>x.cost===5));break;
      case 1537:if(t.killed.length)this.draw(p);break;
      case 1538:if(b)yield* this.borrow(m,x=>x.cost<=4);else this.bonus(1);break;
      case 1542:yield* this.kill(p,[d]);if(b)this.bonus(p.stage);break;
      case 1543:if(b)yield* this.exchange(p,2,2);break;
    }
    yield* this.hero(c);
    if(t.exposed&&t.bekka){this.bonus(t.bekka*3);t.bekka=0}
    if(t.hits&&t.tri){this.bonus(2*t.tri);t.tri=0}
    this.origin=old;
  }
  abilities(){
    const p=this.me,t=this.t,k=level(p),b=this.strike,h=p.hand;
    const opts=[];
    const add=(id,cond,name,score=2,sub='')=>{
      const tag=id+sub+'';
      if(cond&&!t.used.has(tag))opts.push({id,sub,tag,key:'play:'+(1000+id*2+Number(sub==='V')),label:name,score});
    };
    if(k===275)add(k,h.some(is('P')),'極速換牌',-1);
    if(k===279)add(k,this.trash.some(x=>x.vp<count(p.field,is('V'))),'借用已毀牌');
    if(k===280)add(k,b&&t.plays.some(more),'逆轉時空',h.length?-1:2);
    if(k===281&&h.some(punch)&&(p.deck.length||p.discard.length))opts.push({id:k,key:'play:900',label:'棄重拳 · 翻三張',score:p.deck.length>=3&&this.round>12?5:-1});
    if(k===282)add(k,h.some(is('P'))&&p.discard.some(is('H')),'棄超能力 · 回收英雄',6);
    if(k===285)for(const type of ['V','P'])add(k,h.some(is(type)),'棄'+kinds[type]+' · 翻三張',-1,type);
    if(k===289)add(k,b&&count(t.plays,is('HP'))>=2,'鋼鐵之軀 · 抽牌',h.length?-1:5);
    if(k===292)add(k,b&&p.field.some(positive),'摧毀一張 · 翻三張',h.length?-1:3);
    for(const c of p.field){
      const id=c.id;
      if(id===1307||id===1309)add(id,p.discard.some(is(id===1307?'V':'H')),c.name);
      if(id===1362||id===1425||id===1546)add(id,p.deck.length+p.discard.length,c.name,4);
      if(id===1423)add(id,h.length,c.name,-1);
      if(id===1492)add(id,b&&h.length&&this.pool.length,c.name,2);
      if(id===1545)add(id,new Set(t.plays.map(x=>x.kind)).size>=3,c.name);
    }
    return opts;
  }
  *activate({id,tag,sub,label}){
    const p=this.me,t=this.t;
    if(tag)t.used.add(tag);
    this.note(p,'發動 '+label);
    switch(id){
      case 275:yield* this.discard(p,1,is('P'));yield* this.exchange(p,2,2);break;
      case 279:yield* this.borrow(this.trash,x=>x.vp<count(p.field,is('V')),'destroy');break;
      case 280:this.bonus(count(t.plays,x=>x.cost>0&&this.trash.some(y=>y.kind===x.kind)));break;
      case 281:yield* this.discard(p,1,punch);yield* this.reveal(p,3,[x=>is('HP')(x)&&x.cost<=4]);break;
      case 282:yield* this.discard(p,1,is('P'));yield* this.recover(p,x=>is('H')(x)&&x.cost<=5,2,true);break;
      case 285:yield* this.discard(p,1,is(sub));yield* this.reveal(p,3,[x=>x.cost>=5],true);break;
      case 289:this.draw(p,Math.floor(count(t.plays,is('HP'))/2));break;
      case 292:if(yield* this.kill(p,[p.field],positive,false))yield* this.reveal(p,3,[is('V'),is('E')]);break;
      case 1307:case 1309:{
        const x=yield* this.pick(p,'放回牌庫底',p.discard.filter(is(id===1307?'V':'H')));
        if(x)p.deck.unshift(remove(p.discard,x));break;
      }
      case 1362:this.draw(p);yield* this.returnHand(p);break;
      case 1423:yield* this.returnHand(p);break;
      case 1425:yield* this.look(p,speed);break;
      case 1492:yield* this.discard(p);yield* this.borrow(this.pool,all,'either',false,true);break;
      case 1545:yield* this.exchange(p);break;
      case 1546:yield* this.look(p,is('VE'),{bottom:true});break;
    }
  }
  confront(){
    this.mode='strike';this.note(this.me,'發起對決');
    combat.duel(this);
    if(has(this.me,1308))this.bonus(1);
  }
  actions(){
    const p=this.me;
    const must=p.hand.some(c=>weak(c)&&c.box>=3);
    const opts=p.hand.map((c,i)=>({c,key:'play:'+i,label:'打出',score:10+digit(c,'r')*2+c.power})).filter(o=>!must||weak(o.c));
    if(must)return opts;
    opts.push(...this.abilities());
    if(!this.strike)this.shop().forEach((c,i)=>{
      if(this.power>=this.price(c))opts.push({c,key:'buy:'+i,label:'購買',score:value(c)});
    });
    opts.push({key:'pass',label:this.strike?'結算對決':'結束回合',score:0});
    return opts;
  }
  *endLoans(){
    const p=this.me;
    for(const {c,to,from} of this.t.loans){
      if(!p.field.includes(c))continue;
      if(to==='burn')yield* this.destroy(p,p.field,c);
      else if(to==='gift')yield* this.gain(this.foe,p.field,c);
      else if(to==='bottom')this.pool.unshift(remove(p.field,c));
      else (to==='line'?this.market:from).push(remove(p.field,c));
    }
  }
  *resolve(){
    const p=this.me,q=this.foe,t=this.t;
    combat.clash(this);
    yield* this.blocks();
    combat.resolve(this);
    if(this.power>=this.target()){
      p.hits++;
      this.note(p,'擊破 '+heroes[q.role].name+' 第 '+q.stage+' 階');
      if(q.stage===3){this.reason='impact';this.winner=p.seat;return}
      q.stage++;
      for(const c of q.field.filter(weak))yield* this.destroy(q,q.field,c);
      if(t.plays.some(c=>c.id===1273)){
        for(let i=0;i<2;i++)if(!(yield* this.kill(p)))break;
      }
    }else{
      t.failed=true;
      this.note(p,'對決失敗 · '+this.power+' / '+this.target());
      if(t.fallback){
        const c=yield* this.pick(p,'急煞 · 可購買一張市集牌',this.market.filter(x=>this.price(x)<=this.power),true);
        if(c)yield* this.buy(c);
      }
    }
  }
  score(){
    const [a,b]=this.players.map(totals);
    const delta=a.total-b.total||a.hits-b.hits||a.size-b.size;
    this.winner=delta>0?0:delta<0?1:-1;
    this.reason=delta?'score':'draw';
  }
  *run(){
    while(this.round<=240){
      const p=this.me;
      this.t={plays:[],dropped:[],killed:[],gained:[],loans:[],used:new Set(),guard:0,hits:0,attacks:0,drawn:0,
        beast:0,bekka:0,tri:0,max:0,cold:0,atom:0,death:0,raven:0,brain:0,shu:0,iris:0,depth:0};
      const t=this.t;
      this.power=0;p.played=0;this.mode=null;
      const start=yield* this.prompt(p,'選擇本回合行動',[{key:'build',label:'購買回合'},{key:'strike',label:'發起對決'}],'choose');
      if(start.key==='strike')this.confront();else {this.mode='build';this.note(p,'開始購買回合')}
      if(has(p,1422)&&this.pool.length&&(yield* this.decide(p,'中央城警局 · 進行增援？','加入市集','略過')))t.discount=this.surge();
      for(let turns=0;turns<140;turns++){
        const o=yield* this.prompt(p,this.strike?'對決中':'購買中',this.actions(),'shop');
        if(o.key==='pass')break;
        if(o.id)yield* this.activate(o);
        else if(o.key.startsWith('buy:'))yield* this.buy(o.c);
        else yield* this.play(remove(p.hand,o.c));
      }
      if(this.strike)yield* this.resolve();
      if(this.reason)return;
      p.last=t.peak||0;
      p.discard.push(...p.hand.splice(0));
      yield* this.endLoans();
      const extra=(level(p)===263&&t.gained.some(is('E')))||(level(p)===266&&t.gained.some(x=>is('P')(x)&&x.id!==1312));
      for(const c of p.field.slice())if(c.kind!=='L'&&!(weak(c)&&c.box>=3))p.discard.push(remove(p.field,c));
      this.draw(p,5+Number(extra)+(t.failed?t.iris:0));
      while(this.market.length<(t.famine?4:5)){
        if(!this.surge()){this.score();return}
      }
      this.round++;this.turn=1-this.turn;
    }
    this.score();
  }
}
function create(config){return new Match(config)}
function legal(s){return s.ask?.options.map(o=>o.key)||[]}
function step(s,actor,key){
  const o=s.ask?.options.find(o=>o.key===key);
  if(!o||s.actor!==actor)throw Error('Illegal move');
  s.resume(o);return s;
}
function replay(m){
  if(m.version!==version||!Array.isArray(m.moves)||m.moves.length>30000)throw Error('Invalid replay');
  const s=create(m.config);
  for(const [actor,key] of m.moves)step(s,actor,key);
  return s;
}
function view(s,seat){
  const p=s.players[seat],q=s.players[1-seat];
  return structuredClone({turn:s.turn,round:s.round,phase:s.phase,mode:s.mode,power:s.power,target:s.target(),actor:s.actor,
    market:s.market.slice(),hand:p.hand.slice(),field:p.field.slice(),discard:p.discard.slice(),deck:p.deck.length,
    stage:p.stage,role:p.role,foe:{role:q.role,stage:q.stage,hand:q.hand.length,field:q.field.slice(),discard:q.discard.slice(),deck:q.deck.length},
    ask:s.actor===seat?s.ask:null});
}
return {roles,heroes,cards,kinds,version,create,legal,step,replay,totals,view,poolFor};
})();
if(typeof module!=='undefined')module.exports=Duel;
