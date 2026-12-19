(() => {
"use strict";
const $=id=>document.getElementById(id);
const image = id => new URL("card_images/"+id+".jpg", document.currentScript.src).href;
const ART = {};
const C={
 punch:["重拳",0,"+1 戰力","每打出一張重拳，本回合增加 1 點戰力。"],
 vulnerability:["破綻",0,"無效果","不提供戰力，也沒有勝利點。結束回合時可讓它隨其他手牌進入棄牌堆。"],
 kick:["飛踢",3,"+2 戰力","固定供應的超能力卡。購買後進入棄牌堆，日後抽到並打出時獲得 2 點戰力。"],
 nth_metal:["N 金屬",3,"+1 戰力 · 看牌","裝備卡。獲得 1 點戰力，檢視牌庫頂牌，然後選擇是否摧毀該牌。"],
 super_speed:["神速力",3,"抽 1 張 · 防禦","打出時抽 1 張牌。若受到攻擊，可從手上棄掉它來抵禦攻擊，然後抽 2 張。"],
 super_strength:["超級力量",7,"+5 戰力","費用 7。打出時獲得 5 點戰力，完場值 2 VP。"],
 catwoman:["貓女",2,"+2 戰力","費用 2。打出時獲得 2 點戰力，完場值 1 VP。"],
 kid_flash:["閃電小子",2,"抽 1 張","打出時抽 1 張牌。若牌庫已空，先洗勻棄牌堆再抽。"],
 suicide_squad:["自殺突擊隊",4,"+2 戰力 · 套裝","本回合打出至少兩張時觸發攻擊。完場每張的 VP 等於你擁有的自殺突擊隊張數。"],
 green_arrow:["綠箭俠",5,"+2 戰力","完場時，若你有另外四張或更多英雄卡，此卡值 5 VP，否則值 1 VP。"],
 blue_beetle:["藍甲蟲",6,"+3 戰力 · 防禦","可從手上展示此卡抵禦攻擊，牌仍留在手上。"],
 ras_al_ghul:["雷肖古",8,"首領 · 4 VP","獲得 8 點戰力就可擊敗這名首領並得到他的牌。完場計算所有牌的勝利點（VP），總分最高者勝出。"]
};
for (const id of [...Object.keys(C), "hero_batman", "hero_superman"]) ART[id] = image(id);
for (const key of ["hero_batman","hero_superman"]) document.documentElement.style.setProperty("--"+key,"url("+ART[key]+")");
const courses=[
 ["認識牌桌","上方紅色區域是對手。你的英雄和戰力在手牌上方。每回合用戰力購牌，累積勝利點（VP）。"],
 ["試玩第一回合","你現在有 5 張手牌。每打出一張重拳，戰力就增加 1 點。累積 3 點便可到市集買入飛踢。"],
 ["抽牌與洗牌","每次需要抽牌而牌庫已空，才會將棄牌堆洗成新牌庫。這個練習預設洗牌後的第一張是飛踢。"],
 ["牌頂與摧毀","每張裝備都能觸發蝙蝠俠的能力。檢視牌頂時，選擇保留會讓牌留在原位，選擇摧毀會把它移出牌組。"],
 ["組合計分","這一課只比較購買後增加的 VP。你已有 3 張自殺突擊隊。每張的分值等於你擁有的同名卡數量。飛踢固定值 1 VP。"]
];
const baseHand=["vulnerability","punch","vulnerability","punch","punch"];
const regular=["super_strength","nth_metal","super_speed","green_arrow","catwoman"];
const sheet=$("sheet");
let course,step,power,draw,discard,done,hand,market,used,shop,info,removed;
const art=id=>'<span class="art"><img alt="" src="'+ART[id]+'"></span>';
const badge=id=>'<span class="price">'+C[id][1]+'</span>';
const full=id=>'<img class="focus-card flip" src="'+ART[id]+'" alt="'+(C[id]?.[0]||"蝙蝠俠")+'">';
function button(text,fn,cls){
 const el=document.createElement("button");el.textContent=text;el.className=cls;el.onclick=fn;return el;
}
function modal(title,html,actions=[]){
 const content=$("sheetIn");
 content.innerHTML='<h2 id="sheetTitle">'+title+'</h2><button class="dismiss" aria-label="關閉">×</button>'+html+'<div class="buttons"></div>';
 content.querySelector(".dismiss").onclick=()=>sheet.close();
 if(!actions.length)actions=[["返回牌桌"]];
 actions.forEach(([text,fn,style])=>content.lastElementChild.append(button(text,()=>{sheet.close();fn?.();},style||"gold")));
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
const storage = i => "dc-training-v1-" + i;
function completed(i) {
 try { return localStorage.getItem(storage(i)) === "1" } catch { return false }
}
function home(){
 $("board").hidden=true;
 $("lobby").hidden=false;
 $("phone").scrollTop=0;
 $("summary").textContent="每次買到的新牌，都有機會在之後的回合抽到。先試一次出牌、購買和結束回合，再慢慢認識牌效。";
 $("status").textContent="已完成 "+courses.filter((_,i)=>completed(i)).length+" / "+courses.length;
 $("first-round").textContent=completed(1)?"再玩第一回合　→":"試玩第一回合　→";
 $("first-round").onclick=()=>start(1);
 const lesson=i=>{
   const row=button("",()=>start(i),"");
   row.innerHTML=courses[i][0]+"<span>"+(completed(i)?"已完成 ✓":"→")+"</span>";
   return row;
 };
 $("lessons").replaceChildren(lesson(0));
 $("electives").replaceChildren(...[2,3,4].map(lesson));
 $("extra").open=false;
}
function menu(){
 modal("課程選單","<p>可以重新選課或直接進入第一回合，練習不會取代你的正式存檔。</p>",[
 ["繼續練習"],["返回課程列表",home,"minor"],["實戰練習",()=>location.assign("./play.html?lesson=1"),"minor"],
 ["返回大廳",()=>location.assign("./index.html"),"minor"]]);
}
function start(index){
 $("summary").textContent=courses[index][1];
 course=index;step=0;done=false;shop=false;used=new Set();removed=false;power=0;draw=5;discard=0;
 hand=baseHand.slice();market=regular.slice();
 if(index===2){hand=["kid_flash","punch","vulnerability","punch","punch"];draw=0;discard=6}
 if(index===3){hand=["nth_metal","punch","vulnerability","punch","punch"];draw=6;discard=2}
 if(index===4){power=4;draw=8;discard=5;hand=["punch","punch","kick","vulnerability","vulnerability"];used=new Set([0,1,2]);market=["super_strength","blue_beetle","suicide_squad","green_arrow","super_speed"];shop=true}
 $("lobby").hidden=true;$("board").hidden=false;$("phone").scrollTop=0;
 $("course").textContent=(index<2?"基礎　":"選修　")+courses[course][0];
 info=[
 ["找出你的英雄","點選下方的蝙蝠俠，查看英雄能力。"],
 ["① 點選金框「重拳」","你有 5 張手牌。先打出 3 張重拳，留意英雄旁的戰力。"],
 ["牌庫已空，還能抽牌嗎？","打出閃電小子，留意左下角的數字。"],
 ["打出裝備「N 金屬」","留意戰力變化，再決定如何處理牌頂。"],
 ["你有 4 戰力，怎樣得分最多？","已有 3 張自殺突擊隊。比較第 4 張和飛踢。"]
 ][index];
 render();
}
function tab(on){
 shop=on;
 $("stage").classList.toggle("market",on);
 $("hand").inert=on;$("store").inert=!on;
 $("handBtn").setAttribute("aria-pressed",String(!on));
 $("marketBtn").setAttribute("aria-pressed",String(on));
 updateTask();
}
function updateTask(){
 const showShop=shop&&!done&&course!==4&&course!==0&&!(course===1&&step>=3);
 $("task").textContent=showShop?"市集預覽":info[0];
 $("detail").textContent=showShop?"點選卡牌查看效果。返回手牌繼續練習。":info[1];
 const action=!shop&&course===4&&!done?["前往市集",()=>tab(true)]:done?(course===4?["完成教學",home]:course===1?["實戰練習　→",()=>location.assign("./play.html?lesson=1")]:[course===0?"試玩第一回合":"下一課　→",()=>start(course+1)]):
 course===0?[step?"查看首領":"查看英雄",step?boss:hero]:
 course===1&&step<3?[shop?"返回手牌":"打出重拳",shop?()=>tab(false):()=>play("punch",hand.findIndex((c,i)=>c==="punch"&&!used.has(i)))]:
 course===1&&step===4?["結束回合",endTurn]:
 course===1&&step===3?[shop?"購買飛踢":"前往市集",shop?()=>buy("kick"):()=>tab(true)]:
 course===4?["比較分數",()=>comparePoints()]:
 [shop?"返回手牌":"查看市集",()=>tab(!shop)];
 $("cta").textContent=action[0];$("cta").onclick=action[1];
 $("cta").classList.toggle("end-step",course===1 && step===4 && !done);
 $("line").style.setProperty("--p",done?"100%":course===1?(step<3?20+step*10:step===3?55:80)+"%":"40%");
}
function render(){
 $("power").textContent=power;
 $("piles").textContent="牌庫 "+draw+"　棄牌 "+discard;
 $("hero").classList.toggle("target",course===0&&!step&&!done);
 $("handBtn").textContent="手牌 "+(hand.length-used.size);
 $("marketBtn").textContent="市集";
 $("supply").replaceChildren(...["ras_al_ghul",...market].map((id,i)=>{
  if(!id){
   const slot=document.createElement("span");slot.className="sold";slot.textContent="已購";return slot;
  }
  const el=button("",i?()=>{if(course===4&&!done&&id==="suicide_squad")buy(id);else inspect(id,true)}:boss,i?"":"boss"+(course===0&&step&&!done?" target":""));
  el.setAttribute("aria-label",C[id][0]+" 費用 "+C[id][1]);
  el.innerHTML=art(id)+badge(id)+(i?"":"<small>首領</small>");return el;
 }));
 $("hand").replaceChildren(...hand.map((id,i)=>tile(id,i,false)));
 if(hand.length<6)$("hand").append(button("已打出　"+used.size,played,"reserve"));
 $("store").replaceChildren(...[...market,"kick"].map((id,i)=>tile(id,i,true)));
 tab(shop);
}
function tile(id,i,inShop){
 if(!id)return button("已購買",()=>modal("已購買","<p>這個空位在回合結束後補牌。</p>"),"reserve");
 const [name,cost,short]=C[id],spent=!inShop&&used.has(i);
 const interactive=!done&&!spent&&(inShop?(course===1&&step===3&&id==="kick")||(course===4&&["kick","suicide_squad"].includes(id)):
 (course===1&&id==="punch")||(course===2&&id==="kid_flash")||(course===3&&id==="nth_metal"));
 const el=button("",()=>interactive?(inShop?buy(id):play(id,i)):inspect(id,inShop,spent),"tile"+(interactive?" target":""));
 el.dataset.card=id;
 el.setAttribute("aria-label",name+(spent?" 已打出":inShop?" 費用 "+cost:" "+short));
 el.innerHTML=art(id)+(inShop?badge(id):"")+'<span class="cap"><b>'+name+'</b><small class="'+(short.startsWith("+")?"plus":"")+'">'+(inShop&&id==="kick"?"固定供應 · +2":short)+'</small></span>';
 if(spent)el.dataset.done="true";
 return el;
}
function inspect(id,inShop,spent){
 const [name,cost,short,text]=C[id];
 const note=spent?"本回合已打出。":inShop?(cost>power?"尚欠 "+(cost-power)+" 點戰力。":"本課只練習金框標示的選擇。"):"本課可以點選金框目標繼續。";
 modal(name+(inShop?"　費用 "+cost:""),full(id)+"<p>"+text+"</p><p>"+note+"</p>");
}
function hero(){
 modal("你的英雄 · 蝙蝠俠",full("hero_batman")+"<p>下方五張牌是你的手牌，點一下就可以出牌。蝙蝠俠是你的英雄，旁邊的閃電數字是你這回合可以花的戰力。上方紅色區域是對手。</p>",
 course===0&&!step&&!done?[["找出首領",()=>{step=1;info=["找出首領","點選市集左方的紅框卡牌，查看擊敗費用。"];render()}]]:[]);
}
function boss(){
 modal("首領 · 雷肖古",full("ras_al_ghul")+"<p>左上角的 8 是費用。這回合累積 8 戰力，便能擊敗這位首領，將他加入牌組。這張牌值 4 VP。</p><p>右邊五張是市集的牌。戰力不夠打首領時，先買幾張能提升戰力的牌。</p>",course===0&&step===1&&!done?[["知道了",()=>finish("目標是取得最多 VP","戰力用來購牌和擊敗首領，VP 決定勝負。")]]:[]);
}
function finish(title,text){
 done=true;
 try { localStorage.setItem(storage(course), "1") } catch { /* Optional on private browsers. */ }
 info=[title,text];render();
}
function pop(el){el.classList.remove("pop");void el.offsetWidth;el.classList.add("pop")}
function played(){
 modal("本回合已打出","<p>"+([...used].map(i=>C[hand[i]][0]).join("、")||"尚未打出卡牌")+"。</p><p>已打出的牌在回合結束後進入棄牌堆。</p>");
}
function play(id,i){
 if(id==="punch"){
  used.add(i);step++;power++;
  if(step===3) shop=true;
  info=step===3?["② 點選「飛踢」","你有 3 戰力，剛好買得起飛踢。卡牌左上角是費用。"]:
   ["① 已打出 "+step+" / 3 張重拳","戰力變成 "+power+"。再點 "+(3-step)+" 張重拳。破綻沒有戰力，可以留在手上。"];
  render();pop($("power"));
 }else if(id==="kid_flash"){
  used.add(i);draw=5;discard=0;hand.push("kick");
  finish("洗牌後抽到了飛踢","棄牌 6 張洗成牌庫，抽 1 張後餘下 5 張。");
  $("hand").lastElementChild.classList.add("flip");
 }else if(id==="nth_metal"){
  modal("檢視牌頂 · 破綻",full("vulnerability")+'<p class="answer">裝備 +1　英雄 +1 ＝ 2 戰力</p><p>這張牌沒有任何效果。保留後下次會抽到它，摧毀則會把它移出牌組。</p>',
  [["摧毀破綻",()=>decide(true)],["保留在牌頂",()=>decide(false),"minor"]]);
 }
}
function decide(destroy){
 used.add(0);power=2;removed=destroy;if(destroy)draw--;
 finish(destroy?"已摧毀破綻":"已保留破綻",destroy?"少一張無效牌，日後較容易抽到有用的牌。":"下次會先抽到破綻。可按 ↻ 試試另一個選擇。");
 pop($("power"));
}
function buy(id){
 if(done)return;
 if(course===4){comparePoints(id);return}
 modal("購買飛踢",full("kick")+"<p>重拳只提供 1 戰力，飛踢能提供 2 點。花 3 戰力買入後，它會先進入棄牌堆，以後抽到就能打出。</p>",[["確認購買",()=>{
  step=4;power=0;discard=1;info=["③ 按左下方「結束回合」","飛踢已進入棄牌堆。結束後抽 5 張新牌，換對手出牌。"];render();pop($("piles"))
 }],["返回市集",null,"minor"]]);
}
function endTurn(){
 hand=["punch","punch","vulnerability","punch","punch"];draw=0;discard=6;used.clear();step=5;shop=false;
 finish("第一回合完成","你有 5 張新牌。飛踢在棄牌堆裡，牌庫用完再洗牌，就有機會抽到它。");
 for(const el of $("hand").querySelectorAll(".tile"))el.classList.add("flip");
}
function comparePoints(id){
 if(!id){modal("選擇一張購買","<p>只看完場多得的 VP。你已有 3 張自殺突擊隊，每張目前值 3 VP。飛踢固定值 1 VP。</p>",[["自殺突擊隊 · 費用 4",()=>comparePoints("suicide_squad")],["飛踢 · 費用 3",()=>comparePoints("kick"),"minor"]]);return}
 const group=id==="suicide_squad";
 modal("計分解析 · "+C[id][0],'<p class="answer">你的選擇　+'+(group?7:1)+' VP</p><p>買第 4 張自殺突擊隊，原本的 3 張也會一起升值。</p><p>3 × 3 ＝ 9 VP　→　4 × 4 ＝ 16 VP<br>合計增加 <b>7 VP</b>。飛踢只增加 1 VP。</p><p>這是按牌面計算的分差，實戰還要考慮剩餘回合及對手。</p>',[["完成購買",()=>{
  power-=C[id][1];discard++;if(group)market[2]=null;
  shop=false;finish("本次購買增加 "+(group?7:1)+" VP","買入第 4 張同名卡可以多得 7 VP。按 ↻ 可以再試。")
 }],["重新選擇",null,"minor"]]);
}
$("piles").onclick=()=>modal("牌組循環","<p>牌庫 "+draw+" 張　／　棄牌堆 "+discard+" 張</p><p>購買的牌通常先進入棄牌堆。需要抽牌而牌庫已空時，才會洗勻棄牌堆，組成新牌庫。</p>"+(removed?"<p>本課已摧毀 1 張破綻，不會再抽到。</p>":""));
$("extra").ontoggle=()=>{if($("extra").open)$("extra").scrollIntoView({block:"nearest"});};
$("hero").onclick=hero;$("reset").onclick=()=>start(course);
$("handBtn").onclick=()=>tab(false);$("marketBtn").onclick=()=>tab(true);
$("more").onclick=()=>modal(courses[course][0],"<p>"+courses[course][1]+"</p>",[["繼續練習"]]);
document.querySelectorAll(".lessons").forEach(b=>b.onclick=menu);
home();
})();
