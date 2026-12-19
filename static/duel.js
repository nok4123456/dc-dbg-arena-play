// One rule picker shared by hero selection, custom tables and the party form.
(() => {
  "use strict";
  const modes = new Map([
    ["fast", ["快局", 8, "雙方連續各一回合沒有改動市集，最左兩張移到主牌庫底，補上兩張新牌。"]],
    ["standard", ["標準", 8, "標準長度。回合結束時，市集只補空位。"]],
    ["long", ["長局", 12, "挑戰全部首領。市集只補空位，與原有長局相同。"]]
  ]);
  const picker = document.createElement("fieldset");
  picker.id = "duel-picker";
  picker.setAttribute("aria-label","雙人對戰規則");
  const group = document.createElement("div");
  const note = document.createElement("p");
  note.id = "duel-note";
  note.setAttribute("aria-live","polite");
  picker.append(group,note);
  let mode;
  function select(id) {
    mode = modes.has(id) ? id : "fast";
    for (const btn of group.children) {
      btn.setAttribute("aria-pressed",String(btn.value===mode));
    }
    note.textContent = modes.get(mode)[2];
  }
  for (const [id,[name,amount]] of modes) {
    const b = document.createElement("button");
    b.type = "button";
    b.value = id;
    b.textContent = name+" · "+amount+" 首領";
    b.setAttribute("aria-describedby",note.id);
    b.onclick = () => select(id);
    group.append(b);
  }
  select(new URLSearchParams(location.search).get("duel"));
  const place = before => document.querySelector(before).before(picker);
  place(document.getElementById("party") ? "#roster" : "#live-seats-config");
  window.DCDuel = {
    place, select, get mode() { return mode; },
    show: visible => picker.hidden = !visible
  };
})();
