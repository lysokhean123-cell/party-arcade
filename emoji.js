// Emoji Puzzle: every phone shows the same row of emojis; guess the movie, song, food, place, saying or animal.
// Easy: pick one of 4 choices (one try). Hard: type the answer (small typos and case still count; English or Khmer).
// Each puzzle lasts 30 s. Hint 1 at 10 s (number of words), hint 2 at 20 s (first letter).
// A right answer scores 300 before any hint, 200 after hint 1, 100 after hint 2.
import { db } from "./fb.js";
import { ref, set, update, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { EMO } from "./emoji-qs.js";

const MODES = ["easy", "hard"];
const CATS = ["movies", "songs", "food", "places", "sayings", "animals", "mixed"];
const COUNTS = [10, 15, 20];
const Q_MS = 30000, HINT1 = 10000, HINT2 = 20000, SHOW_MS = 8000;
const MIN = 2;
const ptsAt = ms => ms < HINT1 ? 300 : ms < HINT2 ? 200 : 100;

export const T = {
  en: { emo:"Emoji Puzzle", emoSub:"Guess the movie, song, food, place, saying or animal from a row of emojis.", eEasy:"Easy", eEasySub:"Pick from 4 choices", eHard:"Hard", eHardSub:"Type the answer", eCat:"Category", eHowMany:"Number of puzzles", eHow:"30 seconds per puzzle. Hint 1 at 10 s, hint 2 at 20 s. Right before any hint: 300, after hint 1: 200, after hint 2: 100.", eHowHard:"Small typos and capitals don't matter. You can type in English or Khmer.", ePuz:"Puzzle", eWhat:"What is it?", eType:"Type your answer", eGuess:"Guess", eTryAgain:"Not quite. Try again!", eGotIt:"You got it! Waiting for the others…", ePicked:"Answer locked in. Waiting for the others…", eLate:"Time's up", eHint1:"Hint 1", eHint2:"Hint 2", eWords:"words", eWord:"word", eStarts:"Starts with", eHintSoon:"Hint 1 in", eHint2Soon:"Hint 2 in", eRight:"Correct!", eWrong:"Not this time", eNoAns:"No answer this time", eAnswer:"The answer", eGot:"Got it", eNobody:"Nobody got it", eNext:"Next puzzle", eFinal:"See final scores", eShowNow:"Show answer", eDone:"answered",
    ec_movies:"Movies", ec_songs:"Songs", ec_food:"Food", ec_places:"Places", ec_sayings:"Sayings", ec_animals:"Animals", ec_mixed:"Mixed" },
  km: { emo:"ល្បែងទាយអេម៉ូជី", emoSub:"ទាយរឿង ចម្រៀង ម្ហូប ទីកន្លែង សុភាសិត ឬសត្វ ពីជួរអេម៉ូជី។", eEasy:"ងាយ", eEasySub:"ជ្រើសពីចម្លើយ ៤", eHard:"ពិបាក", eHardSub:"វាយចម្លើយដោយខ្លួនឯង", eCat:"ប្រភេទ", eHowMany:"ចំនួនល្បែង", eHow:"៣០ វិនាទីក្នុងមួយល្បែង។ តម្រុយទី១ នៅ ១០ វិនាទី តម្រុយទី២ នៅ ២០ វិនាទី។ ត្រូវមុនតម្រុយ៖ ៣០០ ក្រោយតម្រុយទី១៖ ២០០ ក្រោយតម្រុយទី២៖ ១០០។", eHowHard:"សរសេរខុសបន្តិចបន្តួច ឬអក្សរធំតូច មិនអីទេ។ អាចវាយជាភាសាអង់គ្លេស ឬខ្មែរ។", ePuz:"ល្បែង", eWhat:"តើវាជាអ្វី?", eType:"វាយចម្លើយរបស់អ្នក", eGuess:"ទាយ", eTryAgain:"មិនទាន់ត្រូវទេ។ សាកម្តងទៀត!", eGotIt:"អ្នកទាយត្រូវហើយ! កំពុងរង់ចាំអ្នកផ្សេង…", ePicked:"បានឆ្លើយរួចហើយ។ កំពុងរង់ចាំអ្នកផ្សេង…", eLate:"អស់ម៉ោង", eHint1:"តម្រុយទី១", eHint2:"តម្រុយទី២", eWords:"ពាក្យ", eWord:"ពាក្យ", eStarts:"ចាប់ផ្តើមដោយ", eHintSoon:"តម្រុយទី១ ក្នុង", eHint2Soon:"តម្រុយទី២ ក្នុង", eRight:"ត្រឹមត្រូវ!", eWrong:"មិនត្រូវទេ", eNoAns:"លើកនេះមិនបានឆ្លើយ", eAnswer:"ចម្លើយ", eGot:"ទាយត្រូវ", eNobody:"គ្មាននរណាទាយត្រូវទេ", eNext:"ល្បែងបន្ទាប់", eFinal:"មើលពិន្ទុចុងក្រោយ", eShowNow:"បង្ហាញចម្លើយ", eDone:"បានឆ្លើយ",
    ec_movies:"រឿងភាពយន្ត", ec_songs:"ចម្រៀង", ec_food:"ម្ហូប", ec_places:"ទីកន្លែង", ec_sayings:"សុភាសិត និងពាក្យពេចន៍", ec_animals:"សត្វ", ec_mixed:"លាយគ្នា" }
};

// Fields this game keeps on the room; cleared when the host starts over.
export const RESET = { eqs: null, ei: null, eans: null, phaseAt: null };

const ICON = { movies:"🎬", songs:"🎵", food:"🍜", places:"🗺️", sayings:"💬", animals:"🐾", mixed:"🎲" };

// ---------- answer checking (Hard) ----------
const seg = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const graphemes = s => seg ? [...seg.segment(s)].map(x => x.segment) : [...s];
export function norm(s) {
  let x = String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
  x = x.replace(/^(the|a|an) /, "");
  return x.replace(/ /g, "");
}
function dist(a, b) {
  a = [...a]; b = [...b];
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const tol = n => n <= 4 ? 0 : n <= 8 ? 1 : n <= 14 ? 2 : 3;
const best = (t, row) => Math.min(...[row[1], row[2], ...(row[3] || [])].map(norm).filter(Boolean).map(a => t === a ? 0 : dist(t, a)));
// True when the typed text matches the English answer, the Khmer answer or any extra accepted answer,
// allowing small typos, unless it is as close to another answer in the same category (Ireland vs Iceland).
export function matches(typed, row, others = []) {
  const t = norm(typed); if (!t) return false;
  const ok = [row[1], row[2], ...(row[3] || [])].some(ans => {
    const a = norm(ans); if (!a) return false;
    return t === a || dist(t, a) <= tol([...a].length);
  });
  if (!ok) return false;
  const d = best(t, row);
  return d === 0 || !others.some(o => o !== row && best(t, o) <= d);
}

export function makeEmoji(c) {
  // c gives live access to the shell: room, code, uid, lang, now(), t(), esc(), isHost(), playerRows(), ranked(), bindKicks(), leaveRoom(), netFail(), shuffle(), avColor()
  const busy = new Set();
  let timer = null, raf = null, miss = null, typed = "";

  const R = () => c.room;
  const e = c.esc;
  const mode = () => MODES.includes(R().emode) ? R().emode : "easy";
  const cat = () => CATS.includes(R().ecat) ? R().ecat : "mixed";
  const count = () => COUNTS.includes(R().eq) ? R().eq : 10;
  const nameOf = id => R().players?.[id]?.name ?? "?";
  const once = (key, fn) => { if (busy.has(key)) return; busy.add(key); fn(); };
  const after = (at, fn) => { timer = setTimeout(fn, Math.max(0, at - c.now())); };
  const write = upd => update(ref(db, `rooms/${c.code}`), upd).catch(c.netFail);
  const av = id => `<i style="background:${c.avColor(id)}">${e([...String(nameOf(id))][0] || "?")}</i>`;
  const catName = k => c.t("ec_" + k);
  const elapsed = () => c.now() - (R().phaseAt || c.now());
  const level = () => { const ms = elapsed(); return ms >= HINT2 ? 2 : ms >= HINT1 ? 1 : 0; };
  const answerIn = (row, lang = c.lang) => lang === "km" ? row[2] : row[1];

  function current() {
    const q = R().eqs?.[R().ei]; if (!q) return null;
    const row = EMO[q.c]?.[q.i]; if (!row) return null;
    return { ...q, row };
  }
  const answers = () => R().eans?.[R().ei] || {};

  // ---------- lobby ----------
  function segBtns(field, values, cur, label) {
    if (!c.isHost()) return `<p class="pill">${e(label(cur))}</p>`;
    return `<div class="seg" style="grid-template-columns:repeat(${values.length},minmax(0,1fr))">${values.map(v => `<button type="button" class="cat ${v === cur ? "on" : ""}" data-f="${field}" data-v="${v}" aria-pressed="${v === cur}">${e(label(v))}</button>`).join("")}</div>`;
  }

  function renderLobby($view) {
    const host = c.isHost(), list = Object.entries(R().players || {}).map(([id, p]) => ({ id, ...p }));
    const online = list.filter(p => p.on !== false).length;
    const key = m => m === "easy" ? "eEasy" : "eHard";
    $view.innerHTML = `
      <div class="card">
        <p class="dim" style="text-align:center">${e(c.t("tellCode"))}</p>
        <div class="bigcode">${e(c.code)}</div>
      </div>
      <div class="card">
        <h2>${e(c.t("mode"))}</h2>
        ${host ? `<div class="modes">${MODES.map(m => `<button type="button" class="cat mode ${m === mode() ? "on" : ""}" data-f="emode" data-v="${m}" aria-pressed="${m === mode()}"><b>${e(c.t(key(m)))}</b><small>${e(c.t(key(m) + "Sub"))}</small></button>`).join("")}</div>`
               : `<p class="cat on mode" style="cursor:default"><b>${e(c.t(key(mode())))}</b><small>${e(c.t(key(mode()) + "Sub"))}</small></p>`}
        <p class="dim small">${e(c.t("eHow"))}${mode() === "hard" ? ` ${e(c.t("eHowHard"))}` : ""}</p>
      </div>
      <div class="card">
        <h2>${e(c.t("eCat"))}</h2>
        ${host ? `<div class="cats">${CATS.map(k => `<button type="button" class="cat ${k === cat() ? "on" : ""}" data-f="ecat" data-v="${k}" aria-pressed="${k === cat()}"><span class="emo-ic" aria-hidden="true">${ICON[k]}</span>${e(catName(k))}</button>`).join("")}</div>`
               : `<p class="cat on" style="cursor:default"><span class="emo-ic" aria-hidden="true">${ICON[cat()]}</span>${e(catName(cat()))}</p>`}
        <h2>${e(c.t("eHowMany"))}</h2>
        ${segBtns("eq", COUNTS, count(), v => String(v))}
      </div>
      <div class="card">
        <h2>${e(c.t("players"))} <span class="dim">${list.length}/8</span></h2>
        ${c.playerRows(list, { kickable: host })}
        ${host ? (online < MIN ? `<p class="dim">${e(c.t("need2"))}</p>` : "") + `<button class="btn" id="startg" type="button" ${online < MIN ? "disabled" : ""}>${e(c.t("start"))}</button>` : `<p class="dim">${e(c.t("waitHost"))}</p>`}
      </div>
      <button class="btn ghost" id="lv" type="button">${e(c.t(host ? "closeRoom" : "leave"))}</button>`;
    if (host) {
      $view.querySelectorAll("[data-f]").forEach(b => b.onclick = () => write({ [b.dataset.f]: b.dataset.f === "eq" ? +b.dataset.v : b.dataset.v }));
      document.getElementById("startg").onclick = start;
    }
    c.bindKicks();
    document.getElementById("lv").onclick = c.leaveRoom;
  }

  // ---------- game screens ----------
  function head(q) {
    const r = R();
    return `<div class="qhead"><span>${e(c.t("ePuz"))} ${r.ei + 1}/${r.eqs.length}</span><span><span class="pill">${e(c.t(mode() === "easy" ? "eEasy" : "eHard"))}</span> <span class="pill">${e(catName(q.c))}</span></span></div>`;
  }
  const emojiRow = q => `<div class="emo-row" role="img" aria-label="${e(c.t("eWhat"))}">${e(q.row[0])}</div>`;

  // Hint 1: how many words (with blanks for each letter in English). Hint 2: the first letter too.
  function hints(q, lv) {
    const ans = answerIn(q.row), words = ans.trim().split(/\s+/);
    const n = words.length, w = `${n} ${c.t(n === 1 ? "eWord" : "eWords")}`;
    if (lv === 0) return `<div class="emo-hint soon"><span>${e(c.t("eHintSoon"))} <b id="ehcd">10</b>${e(c.t("sec"))}</span></div>`;
    const first = graphemes(ans.trim())[0] || "";
    // One blank per letter (per letter cluster in Khmer); letters in a word stay together when the line wraps.
    const blanks = words.map((wd, wi) => graphemes(wd).map((ch, ci) => /[\p{L}\p{N}]/u.test(ch) ? (lv === 2 && wi === 0 && ci === 0 ? ch.toUpperCase() : "_") : ch).join("\u00a0")).join("   ");
    return `<div class="emo-hint pop">
      <span><span class="pill">${e(c.t("eHint1"))}</span> ${e(w)}</span>
      ${lv === 2 ? `<span><span class="pill">${e(c.t("eHint2"))}</span> ${e(c.t("eStarts"))} <b>${e(first.toUpperCase())}</b></span>` : `<span class="dim small">${e(c.t("eHint2Soon"))} <b id="ehcd">10</b>${e(c.t("sec"))}</span>`}
      ${blanks ? `<span class="emo-blanks" aria-hidden="true">${e(blanks)}</span>` : ""}
    </div>`;
  }

  function scrQ() {
    const r = R(), q = current(); if (!q) return "";
    const mine = answers()[c.uid], late = !mine && elapsed() > Q_MS;
    const ids = Object.keys(r.players || {}), n = ids.filter(id => answers()[id]).length;
    let body;
    if (mode() === "easy") {
      body = `<div class="answers">${q.ch.map((i, k) => `<button type="button" class="ans a${k} ${mine ? (mine.c === k ? "picked" : "dim") : ""}" data-k="${k}" ${mine || late ? "disabled" : ""}><span>${e(answerIn(EMO[q.c][i]))}</span></button>`).join("")}</div>`;
    } else if (mine) {
      body = `<div class="banner ok pop">${e(c.t("eGotIt"))}</div>`;
    } else if (late) {
      body = "";
    } else {
      body = `<form class="emo-form" id="eform" autocomplete="off">
        <label for="etype" class="sr">${e(c.t("eType"))}</label>
        <input id="etype" maxlength="60" placeholder="${e(c.t("eType"))}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" value="${e(typed)}">
        <button class="btn" type="submit">${e(c.t("eGuess"))}</button>
        <p class="err" role="alert" id="emiss">${miss ? e(c.t("eTryAgain")) : ""}</p>
      </form>`;
    }
    const wait = mine ? (mode() === "easy" ? `${e(c.t("ePicked"))} ` : "") : late ? `${e(c.t("eLate"))} · ` : "";
    return `${head(q)}
      <div class="timer" aria-hidden="true"><i id="ebar"></i></div>
      ${emojiRow(q)}
      ${hints(q, level())}
      ${body}
      <div class="banner wait">${wait}${n}/${ids.length} ${e(c.t("eDone"))}</div>
      ${c.isHost() ? `<button class="btn ghost" id="enext" type="button">${e(c.t("eShowNow"))}</button>` : ""}`;
  }

  function scrShow() {
    const r = R(), q = current(); if (!q) return "";
    const a = answers(), mine = a[c.uid], g = r.scores?.[c.uid]?.g || 0;
    const got = Object.entries(a).filter(([id, x]) => x.ok && r.players?.[id]).sort((x, y) => (x[1].at || 0) - (y[1].at || 0));
    const last = r.ei + 1 >= r.eqs.length;
    const other = c.lang === "km" ? q.row[1] : q.row[2];
    const banner = !mine ? `<div class="banner wait pop">${e(c.t(mode() === "hard" ? "eWrong" : "eNoAns"))}</div>`
      : `<div class="banner ${mine.ok ? "ok" : "no"} pop">${e(c.t(mine.ok ? "eRight" : "eWrong"))}${g ? ` +${g}` : ""}</div>`;
    return `${head(q)}
      ${banner}
      <div class="reveal emo-rev">
        <span class="emo-row small" aria-hidden="true">${e(q.row[0])}</span>
        <span>${e(c.t("eAnswer"))}</span>
        <b>${e(answerIn(q.row))}</b>
        ${other && other !== answerIn(q.row) ? `<small>${e(other)}</small>` : ""}
      </div>
      <div class="card"><h2>${e(c.t("eGot"))}</h2>
        <div class="tt-who">${got.length ? got.map(([id]) => `<span class="chip">${av(id)}${e(nameOf(id))} <b class="gain">+${r.scores?.[id]?.g || 0}</b></span>`).join("") : `<span class="dim">${e(c.t("eNobody"))}</span>`}</div>
      </div>
      <div class="card"><h2>${e(c.t("board"))}</h2>${c.playerRows(c.ranked(), { scores: true })}</div>
      ${c.isHost() ? `<button class="btn" id="enext" type="button">${e(c.t(last ? "eFinal" : "eNext"))} <span id="ecd"></span></button>` : `<p class="dim" style="text-align:center">${e(c.t("waitNext"))}</p>`}`;
  }

  // The typing box keeps its text and focus when the room updates.
  function sig() {
    const r = R(), a = answers();
    return JSON.stringify([c.lang, r.status, r.ei, r.phaseAt, r.status === "e_q" ? level() : 0, r.status === "e_q" && elapsed() > Q_MS, miss, a[c.uid] || null, Object.keys(a).sort(), r.scores, r.host, Object.entries(r.players || {}).map(([id, p]) => [id, p.name, p.on])]);
  }

  function render($view, force) {
    const s = sig();
    if (!force && $view.dataset.sig === s && $view.querySelector(".emo-screen")) return;
    const html = { e_q: scrQ, e_show: scrShow }[R().status];
    if (!html) return;
    const inp = document.getElementById("etype"), focused = inp && document.activeElement === inp;
    if (inp) typed = inp.value;
    $view.dataset.sig = s;
    $view.innerHTML = `<div class="emo-screen">${html()}</div>`;
    bind($view);
    if (focused) { const el = document.getElementById("etype"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
    startTick();
  }

  function bind($view) {
    const r = R(), q = current();
    $view.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      if (R().status !== "e_q" || answers()[c.uid] || elapsed() > Q_MS) return;
      const k = +b.dataset.k;
      $view.querySelectorAll("[data-k]").forEach(x => { x.disabled = true; if (x !== b) x.classList.add("dim"); });
      b.classList.add("picked");
      set(ref(db, `rooms/${c.code}/eans/${r.ei}/${c.uid}`), { c: k, ok: q.ch[k] === q.i, at: serverTimestamp() }).catch(c.netFail);
    });
    const f = document.getElementById("eform");
    if (f) {
      const inp = document.getElementById("etype");
      inp.oninput = () => { typed = inp.value; if (miss) { miss = null; const m = document.getElementById("emiss"); if (m) m.textContent = ""; } };
      f.onsubmit = ev => {
        ev.preventDefault();
        if (R().status !== "e_q" || answers()[c.uid] || elapsed() > Q_MS) return;
        const v = inp.value.trim(); if (!v) return;
        if (matches(v, q.row, EMO[q.c])) {
          typed = ""; miss = null;
          set(ref(db, `rooms/${c.code}/eans/${r.ei}/${c.uid}`), { ok: true, at: serverTimestamp() }).catch(c.netFail);
        } else {
          miss = Date.now();
          inp.select();
          const m = document.getElementById("emiss"); if (m) { m.textContent = c.t("eTryAgain"); m.classList.remove("shake"); void m.offsetWidth; m.classList.add("shake"); }
        }
      };
    }
    const nx = document.getElementById("enext");
    if (nx) nx.onclick = () => {
      if (r.status === "e_q") once(`sc${r.ei}`, score);
      else if (r.status === "e_show") once(`nx${r.ei}`, next);
    };
  }

  function startTick() {
    cancelAnimationFrame(raf);
    const loop = () => {
      const r = R(); if (!r) return;
      const bar = document.getElementById("ebar"), cd = document.getElementById("ecd");
      if (r.status === "e_q" && bar) {
        const ms = elapsed(), left = Math.max(0, Q_MS - ms);
        bar.style.transform = `scaleX(${left / Q_MS})`;
        const hc = document.getElementById("ehcd");
        if (hc) hc.textContent = String(Math.max(1, Math.ceil(((ms < HINT1 ? HINT1 : HINT2) - ms) / 1000)));
        // Show each hint, and lock answering, the moment its time comes.
        if ((document.getElementById("view").dataset.sig || "") !== sig()) { render(document.getElementById("view")); return; }
      }
      if (r.status === "e_show" && cd) cd.textContent = `· ${Math.max(0, Math.ceil((SHOW_MS - elapsed()) / 1000))}`;
      if (!bar && !cd) return;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // ---------- host: running the game ----------
  function pickPuzzles() {
    const k = cat(), n = count();
    const pool = k === "mixed"
      ? Object.keys(EMO).flatMap(ck => EMO[ck].map((_, i) => ({ c: ck, i })))
      : EMO[k].map((_, i) => ({ c: k, i }));
    return c.shuffle(pool).slice(0, n).map(p => {
      // Three wrong choices from the same category, all shown in the same order on every phone.
      const others = c.shuffle(EMO[p.c].map((_, i) => i).filter(i => i !== p.i)).slice(0, 3);
      return { ...p, ch: c.shuffle([p.i, ...others]) };
    });
  }

  function start() {
    const r = R();
    if (Object.values(r.players || {}).filter(p => p.on !== false).length < MIN) return;
    const scores = {}; Object.keys(r.players || {}).forEach(id => scores[id] = { s: 0, g: 0 });
    busy.clear(); typed = ""; miss = null;
    write({ ...RESET, scores, status: "e_q", eqs: pickPuzzles(), ei: 0, phaseAt: serverTimestamp() });
  }

  function score() {
    const r = R(); if (r.status !== "e_q") return;
    const a = answers(), upd = {};
    for (const id of Object.keys(r.players || {})) {
      const x = a[id], prev = r.scores?.[id]?.s || 0;
      const ms = x ? Math.max(0, (x.at || 0) - (r.phaseAt || 0)) : Infinity;
      const g = x?.ok && ms <= Q_MS + 1500 ? ptsAt(ms) : 0;
      upd[`scores/${id}`] = { s: prev + g, g };
    }
    write({ ...upd, status: "e_show", phaseAt: serverTimestamp() });
  }

  function next() {
    const r = R(); if (r.status !== "e_show") return;
    typed = ""; miss = null;
    if (r.ei + 1 >= r.eqs.length) return write({ status: "end" });
    write({ status: "e_q", ei: r.ei + 1, phaseAt: serverTimestamp() });
  }

  // The host's phone runs the clock.
  function duties() {
    clearTimeout(timer);
    const r = R();
    if (!c.isHost() || !r || !/^e_/.test(r.status)) return;
    if (r.status === "e_q") {
      const a = answers();
      const live = Object.entries(r.players || {}).filter(([, p]) => p.on !== false).map(([id]) => id);
      if (live.length && live.every(id => a[id])) return once(`sc${r.ei}`, score);
      after((r.phaseAt || c.now()) + Q_MS + 400, () => once(`sc${r.ei}`, score));
    } else if (r.status === "e_show") {
      after((r.phaseAt || c.now()) + SHOW_MS, () => once(`nx${r.ei}`, next));
    }
  }

  return {
    renderLobby, render, duties, start,
    exit() { clearTimeout(timer); cancelAnimationFrame(raf); busy.clear(); typed = ""; miss = null; },
  };
}
