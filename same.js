// Same Answer: everyone sees the same prompt ("Name a fruit") and types any answer in 20 seconds.
// Answers that match (ignoring case and extra spaces) are grouped; the host can tap two groups to merge them
// (banana + bananas, or the same thing in English and Khmer). You score 1 point for every other player in your group.
import { db } from "./fb.js";
import { ref, set, update, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { PROMPTS } from "./same-qs.js";

const COUNTS = [5, 10, 15];
const ANS_MS = 20000, SHOW_MS = 10000;
const MAXLEN = 40;
const MIN = 2;
const USED_KEY = "sameUsed";

export const T = {
  en: { same:"Same Answer", sameSub:"Everyone answers the same prompt. Match your friends to score.", sHowMany:"Number of prompts", sHow:"Each prompt, type the first answer you think most friends will type. 20 seconds. You get 1 point for every friend with the same answer.", need2:"You need at least 2 players to start.", sPrompt:"Prompt", sType:"Your answer", sSend:"Send", sSent:"Sent", sWaiting:"Waiting for the others…", sIn:"answered", sLate:"Time's up", sNone:"No answer", sStopNow:"Show answers now", sAnswers:"Answers", sMergeHelp:"Tap two groups that mean the same thing to merge them.", sMergeTap:"Now tap the group to merge it with.", sHostChecks:"The host is checking for answers that mean the same thing…", sSplit:"Split", sEach:"each", sScore:"Count points", sNext:"Next prompt", sFinal:"See final scores", sMatched:"You matched {n}!", sMatched1:"You matched 1 friend!", sNoMatch:"No match this time", sNoAnswer:"You didn't answer this time", sNoAnswers:"Nobody answered.", sAlso:"also" },
  km: { same:"ចម្លើយដូចគ្នា", sameSub:"គ្រប់គ្នាឆ្លើយសំណួរដូចគ្នា។ ឆ្លើយឲ្យដូចមិត្ត ដើម្បីបានពិន្ទុ។", sHowMany:"ចំនួនសំណួរ", sHow:"សំណួរនីមួយៗ សូមវាយចម្លើយដែលអ្នកគិតថាមិត្តភាគច្រើននឹងវាយ។ ២០ វិនាទី។ មិត្តម្នាក់ដែលឆ្លើយដូចអ្នក បាន ១ ពិន្ទុ។", need2:"ត្រូវការអ្នកលេងយ៉ាងតិច ២នាក់។", sPrompt:"សំណួរ", sType:"ចម្លើយរបស់អ្នក", sSend:"ផ្ញើ", sSent:"បានផ្ញើ", sWaiting:"កំពុងរង់ចាំអ្នកផ្សេង…", sIn:"បានឆ្លើយ", sLate:"អស់ម៉ោង", sNone:"មិនបានឆ្លើយ", sStopNow:"បង្ហាញចម្លើយឥឡូវ", sAnswers:"ចម្លើយ", sMergeHelp:"ចុចលើក្រុមពីរដែលមានន័យដូចគ្នា ដើម្បីបញ្ចូលគ្នា។", sMergeTap:"ឥឡូវចុចលើក្រុមដែលត្រូវបញ្ចូលជាមួយ។", sHostChecks:"ម្ចាស់បន្ទប់កំពុងពិនិត្យចម្លើយដែលមានន័យដូចគ្នា…", sSplit:"បំបែក", sEach:"ម្នាក់ៗ", sScore:"រាប់ពិន្ទុ", sNext:"សំណួរបន្ទាប់", sFinal:"មើលពិន្ទុចុងក្រោយ", sMatched:"អ្នកឆ្លើយដូចមិត្ត {n} នាក់!", sMatched1:"អ្នកឆ្លើយដូចមិត្ត ១ នាក់!", sNoMatch:"លើកនេះគ្មាននរណាឆ្លើយដូចអ្នកទេ", sNoAnswer:"លើកនេះអ្នកមិនបានឆ្លើយ", sNoAnswers:"គ្មាននរណាឆ្លើយទេ។", sAlso:"ក៏មាន" }
};

// Fields this game keeps on the room; cleared when the host starts over.
export const RESET = { sqs: null, si: null, sans: null, smerge: null, phaseAt: null };

// Answers match when they are the same after trimming, ignoring case, extra spaces and end punctuation.
export const norm = s => String(s ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").replace(/^[\s.,!?;:'"“”‘’។]+|[\s.,!?;:'"“”‘’។]+$/g, "");

// Group the answers of one prompt. ans: {uid: text}, merge: {repUid: otherRepUid}, ids: players still in the room.
// names: {uid: name}, to list each group's players in name order.
// Returns groups sorted biggest first: [{ root, members: [uid], texts: [distinct answers, most common first] }].
export function groupAnswers(ans = {}, merge = {}, ids, names = {}) {
  const byText = new Map();
  for (const id of [...ids].sort()) {
    const k = norm(ans[id]);
    if (!k) continue;
    if (!byText.has(k)) byText.set(k, []);
    byText.get(k).push(id);
  }
  const rep = new Map();                     // uid -> first uid with the same text
  for (const list of byText.values()) list.forEach(id => rep.set(id, list[0]));
  const reps = new Set(rep.values());
  const find = r => { const seen = new Set(); while (merge[r] && reps.has(merge[r]) && !seen.has(r)) { seen.add(r); r = merge[r]; } return r; };
  const groups = new Map();
  for (const [id, r] of rep) {
    const root = find(r);
    if (!groups.has(root)) groups.set(root, { root, members: [], count: new Map() });
    const g = groups.get(root), txt = String(ans[id]).trim();
    g.members.push(id);
    const k = norm(txt), cur = g.count.get(k);
    g.count.set(k, cur ? [cur[0], cur[1] + 1] : [txt, 1]);
  }
  return [...groups.values()].map(g => ({ root: g.root, members: g.members.sort((x, y) => String(names[x] ?? "").localeCompare(String(names[y] ?? ""))), texts: [...g.count.values()].sort((a, b) => b[1] - a[1]).map(x => x[0]) }))
    .sort((a, b) => b.members.length - a.members.length || a.texts[0].localeCompare(b.texts[0]));
}

export function makeSame(c) {
  // c gives live access to the shell: room, code, uid, lang, now(), t(), esc(), isHost(), playerRows(), ranked(), bindKicks(), leaveRoom(), netFail(), shuffle(), avColor()
  const busy = new Set();
  let timer = null, raf = null, draft = "", draftFor = null, sel = null, autoSent = null;

  const R = () => c.room;
  const e = c.esc;
  const count = () => COUNTS.includes(R().sq) ? R().sq : 10;
  const nameOf = id => R().players?.[id]?.name ?? "?";
  const once = (key, fn) => { if (busy.has(key)) return; busy.add(key); fn(); };
  const after = (at, fn) => { timer = setTimeout(fn, Math.max(0, at - c.now())); };
  const write = upd => update(ref(db, `rooms/${c.code}`), upd).catch(c.netFail);
  const av = id => `<i style="background:${c.avColor(id)}">${e([...String(nameOf(id))][0] || "?")}</i>`;
  const prompt = () => { const p = PROMPTS[R().sqs?.[R().si]]; return p ? (c.lang === "km" ? p[1] : p[0]) : ""; };
  const answers = () => R().sans?.[R().si] || {};
  const groups = () => groupAnswers(answers(), R().smerge?.[R().si] || {}, Object.keys(R().players || {}), Object.fromEntries(Object.entries(R().players || {}).map(([id, p]) => [id, p.name])));
  const left = () => Math.max(0, ANS_MS - (c.now() - (R().phaseAt || c.now())));

  // ---------- lobby ----------
  function renderLobby($view) {
    const host = c.isHost(), list = Object.entries(R().players || {}).map(([id, p]) => ({ id, ...p }));
    const online = list.filter(p => p.on !== false).length;
    $view.innerHTML = `
      <div class="card">
        <p class="dim" style="text-align:center">${e(c.t("tellCode"))}</p>
        <div class="bigcode">${e(c.code)}</div>
      </div>
      <div class="card">
        <h2>${e(c.t("sHowMany"))}</h2>
        ${host ? `<div class="seg" style="grid-template-columns:repeat(${COUNTS.length},minmax(0,1fr))">${COUNTS.map(v => `<button type="button" class="cat ${v === count() ? "on" : ""}" data-n="${v}" aria-pressed="${v === count()}">${v}</button>`).join("")}</div>`
               : `<p class="pill">${count()}</p>`}
        <p class="dim small">${e(c.t("sHow"))}</p>
      </div>
      <div class="card">
        <h2>${e(c.t("players"))} <span class="dim">${list.length}/8</span></h2>
        ${c.playerRows(list, { kickable: host })}
        ${host ? (online < MIN ? `<p class="dim">${e(c.t("need2"))}</p>` : "") + `<button class="btn" id="startg" type="button" ${online < MIN ? "disabled" : ""}>${e(c.t("start"))}</button>` : `<p class="dim">${e(c.t("waitHost"))}</p>`}
      </div>
      <button class="btn ghost" id="lv" type="button">${e(c.t(host ? "closeRoom" : "leave"))}</button>`;
    if (host) {
      $view.querySelectorAll("[data-n]").forEach(b => b.onclick = () => write({ sq: +b.dataset.n }));
      document.getElementById("startg").onclick = start;
    }
    c.bindKicks();
    document.getElementById("lv").onclick = c.leaveRoom;
  }

  // ---------- game screens ----------
  function head() {
    const r = R();
    return `<div class="qhead"><span>${e(c.t("sPrompt"))} ${r.si + 1}/${r.sqs.length}</span><span class="pill">${e(c.t("same"))}</span></div>
      <h1 class="sa-prompt">${e(prompt())}</h1>`;
  }
  const inCount = () => { const a = answers(), ids = Object.keys(R().players || {}); return `${ids.filter(id => norm(a[id])).length}/${ids.length} ${c.t("sIn")}`; };

  function scrAnswer() {
    const r = R(), mine = answers()[c.uid], late = mine == null && left() === 0;
    if (draftFor !== r.si) { draftFor = r.si; draft = ""; }
    return `${head()}
      <div class="timer" aria-hidden="true"><i id="sbar"></i></div>
      ${mine != null ? `<div class="banner ok pop">${e(c.t("sSent"))}: ${e(mine)}</div>`
        : late ? `<div class="banner wait pop">${e(c.t("sLate"))}</div>`
        : `<form class="card" id="sform">
            <label for="sinp">${e(c.t("sType"))}</label>
            <input id="sinp" maxlength="${MAXLEN}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" value="${e(draft)}">
            <button class="btn" type="submit">${e(c.t("sSend"))}</button>
          </form>`}
      <p class="dim" style="text-align:center"><span id="scount">${e(inCount())}</span>${mine != null ? ` · ${e(c.t("sWaiting"))}` : ""}</p>
      ${c.isHost() ? `<button class="btn ghost" id="snow" type="button">${e(c.t("sStopNow"))}</button>` : ""}`;
  }

  function groupCards(interactive) {
    const r = R(), gs = groups(), host = interactive && c.isHost();
    const ids = Object.keys(r.players || {}), a = answers();
    const none = ids.filter(id => !norm(a[id]));
    if (sel && !gs.some(g => g.root === sel)) sel = null;
    return `<div class="sa-groups">${gs.length ? gs.map(g => {
        const n = g.members.length, merged = g.texts.length > 1;
        const tag = host ? "button" : "div";
        return `<${tag} ${host ? `type="button" data-g="${e(g.root)}" aria-pressed="${sel === g.root}"` : ""} class="sa-group ${n > 1 ? "hit" : ""} ${sel === g.root ? "sel" : ""}">
          <div class="sa-top"><b class="sa-ans">${e(g.texts[0])}</b><span class="sa-pts">${n > 1 ? `+${n - 1} ${e(c.t("sEach"))}` : "+0"}</span></div>
          ${merged ? `<p class="dim small">${e(c.t("sAlso"))}: ${g.texts.slice(1).map(e).join(", ")}</p>` : ""}
          <div class="tt-who">${g.members.map(id => `<span class="chip">${av(id)}${e(nameOf(id))}</span>`).join("")}</div>
        </${tag}>${host && merged ? `<button type="button" class="kick sa-split" data-split="${e(g.root)}">${e(c.t("sSplit"))}</button>` : ""}`;
      }).join("") : `<p class="dim">${e(c.t("sNoAnswers"))}</p>`}</div>
      ${none.length ? `<p class="dim small">${e(c.t("sNone"))}: ${none.map(id => e(nameOf(id))).join(", ")}</p>` : ""}`;
  }

  function scrGroup() {
    const host = c.isHost();
    return `${head()}
      <div class="banner wait">${e(c.t(host ? (sel ? "sMergeTap" : "sMergeHelp") : "sHostChecks"))}</div>
      ${groupCards(true)}
      ${host ? `<button class="btn" id="sscore" type="button">${e(c.t("sScore"))}</button>` : ""}`;
  }

  function myBanner() {
    const g = groups().find(x => x.members.includes(c.uid));
    if (!g) return `<div class="banner wait pop">${e(c.t("sNoAnswer"))}</div>`;
    const n = g.members.length - 1;
    if (!n) return `<div class="banner no pop">${e(c.t("sNoMatch"))}</div>`;
    return `<div class="banner ok pop">${e(n === 1 ? c.t("sMatched1") : c.t("sMatched").replace("{n}", n))} +${n}</div>`;
  }

  function scrShow() {
    const r = R(), last = r.si + 1 >= r.sqs.length;
    return `${head()}
      ${myBanner()}
      ${groupCards(false)}
      <div class="card"><h2>${e(c.t("board"))}</h2>${c.playerRows(c.ranked(), { scores: true })}</div>
      ${c.isHost() ? `<button class="btn" id="snext" type="button">${e(c.t(last ? "sFinal" : "sNext"))} <span id="scd"></span></button>` : `<p class="dim" style="text-align:center">${e(c.t("waitNext"))}</p>`}`;
  }

  // The typing form survives room updates: while it is on screen only the answer count changes.
  function sig() {
    const r = R();
    return JSON.stringify([c.lang, r.status, r.si, r.phaseAt, r.host, answers()[c.uid] ?? null, left() === 0,
      r.status === "s_ans" ? null : [r.sans?.[r.si], r.smerge?.[r.si], r.scores, sel],
      Object.entries(r.players || {}).map(([id, p]) => [id, p.name, p.on])]);
  }

  function render($view) {
    const html = { s_ans: scrAnswer, s_group: scrGroup, s_show: scrShow }[R().status];
    if (!html) return;
    const s = sig();
    if ($view.dataset.sig === s && $view.querySelector(".sa-screen")) {
      const cnt = document.getElementById("scount"); if (cnt) cnt.textContent = inCount();
      return;
    }
    const active = document.activeElement, refocus = active?.id === "sinp";
    const caret = refocus ? [active.selectionStart, active.selectionEnd] : null;
    $view.dataset.sig = s;
    $view.innerHTML = `<div class="sa-screen">${html()}</div>`;
    bind($view);
    const inp = document.getElementById("sinp");
    if (inp && refocus) { inp.focus(); if (caret) inp.setSelectionRange(...caret); }
    startTick();
  }
  const rerender = () => { const v = document.getElementById("view"); delete v.dataset.sig; render(v); };

  function send(text) {
    const r = R(), v = String(text || "").trim().slice(0, MAXLEN);
    if (!v || r.status !== "s_ans" || answers()[c.uid] != null) return;
    set(ref(db, `rooms/${c.code}/sans/${r.si}/${c.uid}`), v).catch(c.netFail);
  }

  function bind($view) {
    const r = R();
    const inp = document.getElementById("sinp");
    if (inp) inp.oninput = () => { draft = inp.value; };
    const f = document.getElementById("sform");
    if (f) f.onsubmit = ev => { ev.preventDefault(); draft = inp.value; if (draft.trim()) send(draft); else inp.focus(); };
    const now = document.getElementById("snow");
    if (now) now.onclick = () => once(`g${r.si}`, toGroups);
    $view.querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
      const g = b.dataset.g;
      if (!sel || sel === g) { sel = sel === g ? null : g; return rerender(); }
      const from = sel; sel = null;
      write({ [`smerge/${R().si}/${from}`]: g });
    });
    $view.querySelectorAll("[data-split]").forEach(b => b.onclick = () => {
      const root = b.dataset.split, r2 = R(), m = r2.smerge?.[r2.si] || {};
      const g = groups().find(x => x.root === root); if (!g) return;
      const upd = {};
      g.members.forEach(id => { if (m[id] != null) upd[`smerge/${r2.si}/${id}`] = null; });
      if (m[root] != null) upd[`smerge/${r2.si}/${root}`] = null;
      sel = null;
      if (Object.keys(upd).length) write(upd); else rerender();
    });
    const sc = document.getElementById("sscore");
    if (sc) sc.onclick = () => once(`sc${r.si}`, score);
    const nx = document.getElementById("snext");
    if (nx) nx.onclick = () => once(`nx${r.si}`, next);
  }

  function startTick() {
    cancelAnimationFrame(raf);
    const loop = () => {
      const r = R(); if (!r) return;
      const bar = document.getElementById("sbar"), cd = document.getElementById("scd");
      if (r.status === "s_ans" && bar) {
        const l = left();
        bar.style.transform = `scaleX(${l / ANS_MS})`;
        if (l === 0) {
          // Time's up: send whatever was typed, then lock the form.
          if (answers()[c.uid] == null && draft.trim() && autoSent !== r.si) { autoSent = r.si; send(draft); }
          if (document.getElementById("sform")) { rerender(); return; }
        }
      }
      if (r.status === "s_show" && cd) cd.textContent = `· ${Math.max(0, Math.ceil((SHOW_MS - (c.now() - (r.phaseAt || c.now()))) / 1000))}`;
      if (!bar && !cd) return;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // ---------- host: running the game ----------
  // The host's phone remembers which prompts it already used, so games don't repeat until all have been played.
  function pickPrompts() {
    const n = count();
    let used = [];
    try { used = JSON.parse(localStorage.getItem(USED_KEY) || "[]"); } catch {}
    let fresh = PROMPTS.map((_, i) => i).filter(i => !used.includes(i));
    if (fresh.length < n) { used = []; fresh = PROMPTS.map((_, i) => i); }
    const picked = c.shuffle(fresh).slice(0, n);
    try { localStorage.setItem(USED_KEY, JSON.stringify([...used, ...picked])); } catch {}
    return picked;
  }

  function start() {
    const r = R();
    if (Object.values(r.players || {}).filter(p => p.on !== false).length < MIN) return;
    const scores = {}; Object.keys(r.players || {}).forEach(id => scores[id] = { s: 0, g: 0 });
    busy.clear(); sel = null;
    write({ ...RESET, scores, status: "s_ans", sqs: pickPrompts(), si: 0, phaseAt: serverTimestamp() });
  }

  function toGroups() {
    if (R().status !== "s_ans") return;
    sel = null;
    write({ status: "s_group", phaseAt: serverTimestamp() });
  }

  function score() {
    const r = R(); if (r.status !== "s_group") return;
    const gain = {}, upd = {};
    groups().forEach(g => g.members.forEach(id => gain[id] = g.members.length - 1));
    for (const id of Object.keys(r.players || {})) {
      const prev = r.scores?.[id]?.s || 0, g = gain[id] || 0;
      upd[`scores/${id}`] = { s: prev + g, g };
    }
    sel = null;
    write({ ...upd, status: "s_show", phaseAt: serverTimestamp() });
  }

  function next() {
    const r = R(); if (r.status !== "s_show") return;
    if (r.si + 1 >= r.sqs.length) return write({ status: "end" });
    write({ status: "s_ans", si: r.si + 1, phaseAt: serverTimestamp() });
  }

  // The host's phone runs the clock. Grouping waits for the host to tap Count points.
  function duties() {
    clearTimeout(timer);
    const r = R();
    if (!c.isHost() || !r || !/^s_/.test(r.status)) return;
    if (r.status === "s_ans") {
      const a = answers();
      const live = Object.entries(r.players || {}).filter(([, p]) => p.on !== false).map(([id]) => id);
      if (live.length && live.every(id => a[id] != null)) return once(`g${r.si}`, toGroups);
      after((r.phaseAt || c.now()) + ANS_MS + 1200, () => once(`g${r.si}`, toGroups));
    } else if (r.status === "s_show") {
      after((r.phaseAt || c.now()) + SHOW_MS, () => once(`nx${r.si}`, next));
    }
  }

  return {
    renderLobby, render, duties, start,
    exit() { clearTimeout(timer); cancelAnimationFrame(raf); busy.clear(); sel = null; draft = ""; draftFor = null; autoSent = null; },
  };
}
