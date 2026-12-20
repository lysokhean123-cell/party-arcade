// Would You Rather: every phone shows two choices, everyone picks one in 15 seconds, then the split is revealed.
// Majority: score if you picked the side most of the group picked.
// Spotlight friend: one friend per question (in turn) picks for real; everyone else guesses what they picked.
import { db } from "./fb.js";
import { ref, set, update, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { WYR } from "./wyr-qs.js";

const MODES = ["major", "spot"];
const CATS = ["food", "funny", "super", "travel", "gross", "life", "mixed"];
const COUNTS = [10, 15, 20];
const VOTE_MS = 15000, SHOW_MS = 9000;
const PTS = 100;
const MIN = 2;

export const T = {
  en: { wyr:"Would You Rather", wyrSub:"Pick one of two choices. Match the group, or guess what your friend picked.", wMajor:"Majority", wMajorSub:"Score if you're on the bigger side", wSpot:"Spotlight friend", wSpotSub:"Guess what one friend picks", wCat:"Category", wHowMany:"Number of questions", wHowMajor:"Pick the side most of the group picks: +100. A tie: everyone who picked scores.", wHowSpot:"One friend per question picks for real. Guess their pick: +100.", need2:"You need at least 2 players to start.", wQ:"Question", wTitle:"Would you rather…", wOr:"or", wPicked:"Picked. Waiting for the others…", wLate:"Time's up", wYouSpot:"You're in the spotlight! Pick for real.", wGuess:"What will they pick?", wSpotIs:"is in the spotlight", wPicks:"picked", wVotesIn:"picked", wNext:"Next question", wFinal:"See final scores", wMajWin:"You're with the majority!", wMajLose:"You're in the minority", wTie:"It's a tie!", wNoPick:"No pick this time", wRight:"You guessed right!", wWrong:"Wrong guess", wSpotPick:"picked", wSpotNone:"didn't pick in time", wYouWere:"Friends who guessed you", wNobody:"Nobody", wShowNow:"Show results",
    wc_food:"Food", wc_funny:"Funny", wc_super:"Superpowers", wc_travel:"Travel", wc_gross:"Gross", wc_life:"Life", wc_mixed:"Mixed" },
  km: { wyr:"តើអ្នកចង់ជ្រើសមួយណា?", wyrSub:"ជ្រើសរើសមួយក្នុងចំណោមពីរ។ ឲ្យដូចក្រុម ឬទាយថាមិត្តរើសមួយណា។", wMajor:"ភាគច្រើន", wMajorSub:"បានពិន្ទុ បើអ្នកនៅខាងដែលមានគ្នាច្រើន", wSpot:"មិត្តពិសេស", wSpotSub:"ទាយថាមិត្តម្នាក់រើសមួយណា", wCat:"ប្រភេទ", wHowMany:"ចំនួនសំណួរ", wHowMajor:"រើសខាងដែលក្រុមរើសច្រើនជាង៖ +100។ បើស្មើគ្នា៖ អ្នកដែលបានរើសទាំងអស់បានពិន្ទុ។", wHowSpot:"មិត្តម្នាក់ក្នុងមួយសំណួររើសពិតៗ។ ទាយត្រូវ៖ +100។", need2:"ត្រូវការអ្នកលេងយ៉ាងតិច ២នាក់។", wQ:"សំណួរ", wTitle:"តើអ្នកចង់…", wOr:"ឬ", wPicked:"បានរើសហើយ។ កំពុងរង់ចាំអ្នកផ្សេង…", wLate:"អស់ម៉ោង", wYouSpot:"ដល់វេនអ្នកហើយ! រើសតាមចិត្តពិតៗ។", wGuess:"តើគេនឹងរើសមួយណា?", wSpotIs:"ជាមិត្តពិសេស", wPicks:"បានរើស", wVotesIn:"បានរើស", wNext:"សំណួរបន្ទាប់", wFinal:"មើលពិន្ទុចុងក្រោយ", wMajWin:"អ្នកនៅខាងភាគច្រើន!", wMajLose:"អ្នកនៅខាងភាគតិច", wTie:"ស្មើគ្នា!", wNoPick:"លើកនេះមិនបានរើស", wRight:"អ្នកទាយត្រូវ!", wWrong:"ទាយខុស", wSpotPick:"បានរើស", wSpotNone:"មិនបានរើសទាន់ពេល", wYouWere:"មិត្តដែលទាយត្រូវ", wNobody:"គ្មាននរណាទេ", wShowNow:"បង្ហាញលទ្ធផល",
    wc_food:"អាហារ", wc_funny:"កំប្លែង", wc_super:"មហាអំណាច", wc_travel:"ដំណើរកម្សាន្ត", wc_gross:"គួរឲ្យខ្ពើម", wc_life:"ជីវិត", wc_mixed:"លាយគ្នា" }
};

// Fields this game keeps on the room; cleared when the host starts over.
export const RESET = { wqs: null, wi: null, worder: null, wspot: null, wvotes: null, phaseAt: null };

const ICON = {
  food:'<path d="M3 11h18a9 9 0 0 1-18 0z" fill="#e8433a"/><path d="M8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4" stroke="#fff6e8" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  funny:'<circle cx="12" cy="12" r="9" fill="#ffc23d"/><circle cx="9" cy="10" r="1.4" fill="#2b1408"/><circle cx="15" cy="10" r="1.4" fill="#2b1408"/><path d="M7.5 13.5q4.5 5 9 0z" fill="#2b1408"/>',
  super:'<path d="M13 2L5 13h6l-1 9 8-11h-6z" fill="#ffc23d"/>',
  travel:'<path d="M2 14l20-7-3 6-7 2 1 5-2 1-3-5-5 1z" fill="#7fb8ff"/>',
  gross:'<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" fill="#7ee0a8"/><circle cx="10" cy="14" r="1.3" fill="#10301f"/><circle cx="14" cy="14" r="1.3" fill="#10301f"/>',
  life:'<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="#ff8a7a"/>',
  mixed:'<rect x="3" y="3" width="8" height="8" rx="2" fill="#e8433a"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#2f7de1"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#f2b91e"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#2fa86a"/>'
};

export function makeWYR(c) {
  // c gives live access to the shell: room, code, uid, lang, now(), t(), esc(), isHost(), playerRows(), ranked(), bindKicks(), leaveRoom(), netFail(), shuffle(), avColor()
  const busy = new Set();
  let timer = null, raf = null;

  const R = () => c.room;
  const e = c.esc;
  const mode = () => MODES.includes(R().wmode) ? R().wmode : "major";
  const cat = () => CATS.includes(R().wcat) ? R().wcat : "mixed";
  const count = () => COUNTS.includes(R().wq) ? R().wq : 10;
  const nameOf = id => R().players?.[id]?.name ?? "?";
  const once = (key, fn) => { if (busy.has(key)) return; busy.add(key); fn(); };
  const after = (at, fn) => { timer = setTimeout(fn, Math.max(0, at - c.now())); };
  const write = upd => update(ref(db, `rooms/${c.code}`), upd).catch(c.netFail);
  const av = id => `<i style="background:${c.avColor(id)}">${e([...String(nameOf(id))][0] || "?")}</i>`;
  const catName = k => c.t("wc_" + k);

  // The current question as [option A, option B] in this phone's language.
  function current() {
    const q = R().wqs?.[R().wi]; if (!q) return null;
    const row = WYR[q.c]?.[q.i]; if (!row) return null;
    return { c: q.c, opts: c.lang === "km" ? [row[2], row[3]] : [row[0], row[1]] };
  }
  const votes = () => R().wvotes?.[R().wi] || {};

  // ---------- lobby ----------
  function seg(field, values, cur, label) {
    if (!c.isHost()) return `<p class="pill">${e(label(cur))}</p>`;
    return `<div class="seg" style="grid-template-columns:repeat(${values.length},minmax(0,1fr))">${values.map(v => `<button type="button" class="cat ${v === cur ? "on" : ""}" data-f="${field}" data-v="${v}" aria-pressed="${v === cur}">${e(label(v))}</button>`).join("")}</div>`;
  }

  function renderLobby($view) {
    const host = c.isHost(), list = Object.entries(R().players || {}).map(([id, p]) => ({ id, ...p }));
    const online = list.filter(p => p.on !== false).length;
    const key = m => m === "major" ? "wMajor" : "wSpot";
    $view.innerHTML = `
      <div class="card">
        <p class="dim" style="text-align:center">${e(c.t("tellCode"))}</p>
        <div class="bigcode">${e(c.code)}</div>
      </div>
      <div class="card">
        <h2>${e(c.t("mode"))}</h2>
        ${host ? `<div class="modes">${MODES.map(m => `<button type="button" class="cat mode ${m === mode() ? "on" : ""}" data-f="wmode" data-v="${m}" aria-pressed="${m === mode()}"><b>${e(c.t(key(m)))}</b><small>${e(c.t(key(m) + "Sub"))}</small></button>`).join("")}</div>`
               : `<p class="cat on mode" style="cursor:default"><b>${e(c.t(key(mode())))}</b><small>${e(c.t(key(mode()) + "Sub"))}</small></p>`}
        <p class="dim small">${e(c.t(mode() === "major" ? "wHowMajor" : "wHowSpot"))}</p>
      </div>
      <div class="card">
        <h2>${e(c.t("wCat"))}</h2>
        ${host ? `<div class="cats">${CATS.map(k => `<button type="button" class="cat ${k === cat() ? "on" : ""}" data-f="wcat" data-v="${k}" aria-pressed="${k === cat()}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${e(catName(k))}</button>`).join("")}</div>`
               : `<p class="cat on" style="cursor:default"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[cat()]}</svg>${e(catName(cat()))}</p>`}
        <h2>${e(c.t("wHowMany"))}</h2>
        ${seg("wq", COUNTS, count(), v => String(v))}
      </div>
      <div class="card">
        <h2>${e(c.t("players"))} <span class="dim">${list.length}/8</span></h2>
        ${c.playerRows(list, { kickable: host })}
        ${host ? (online < MIN ? `<p class="dim">${e(c.t("need2"))}</p>` : "") + `<button class="btn" id="startg" type="button" ${online < MIN ? "disabled" : ""}>${e(c.t("start"))}</button>` : `<p class="dim">${e(c.t("waitHost"))}</p>`}
      </div>
      <button class="btn ghost" id="lv" type="button">${e(c.t(host ? "closeRoom" : "leave"))}</button>`;
    if (host) {
      $view.querySelectorAll("[data-f]").forEach(b => b.onclick = () => write({ [b.dataset.f]: b.dataset.f === "wq" ? +b.dataset.v : b.dataset.v }));
      document.getElementById("startg").onclick = start;
    }
    c.bindKicks();
    document.getElementById("lv").onclick = c.leaveRoom;
  }

  // ---------- game screens ----------
  function head(q) {
    const r = R();
    return `<div class="qhead"><span>${e(c.t("wQ"))} ${r.wi + 1}/${r.wqs.length}</span><span><span class="pill">${e(c.t(mode() === "major" ? "wMajor" : "wSpot"))}</span> <span class="pill">${e(catName(q.c))}</span></span></div>`;
  }
  function spotLine() {
    const r = R(), spot = r.wspot;
    if (mode() !== "spot" || !spot) return "";
    const me = spot === c.uid;
    return `<div class="turn ${me ? "mine" : ""}">${me ? `<b>${e(c.t("wYouSpot"))}</b>` : `<b>${av(spot)} ${e(nameOf(spot))}</b><span>${e(c.t("wSpotIs"))} · ${e(c.t("wGuess"))}</span>`}</div>`;
  }

  function scrVote() {
    const r = R(), q = current(); if (!q) return "";
    const v = votes(), mine = v[c.uid];
    const late = mine == null && c.now() - (r.phaseAt || c.now()) > VOTE_MS;
    const ids = Object.keys(r.players || {}), n = ids.filter(id => v[id] != null).length;
    return `${head(q)}
      ${spotLine()}
      <div class="timer" aria-hidden="true"><i id="wbar"></i></div>
      <h1 class="wyr-title">${e(c.t("wTitle"))}</h1>
      <div class="wyr-opts">
        ${[0, 1].map(k => `${k === 1 ? `<span class="wyr-or">${e(c.t("wOr"))}</span>` : ""}<button type="button" class="wyr-opt w${k} ${mine === k ? "picked" : mine != null ? "dim" : ""}" data-w="${k}" ${mine != null || late ? "disabled" : ""}>${e(q.opts[k])}</button>`).join("")}
      </div>
      <div class="banner wait">${mine != null ? `${e(c.t("wPicked"))} ` : late ? `${e(c.t("wLate"))} · ` : ""}${n}/${ids.length} ${e(c.t("wVotesIn"))}</div>
      ${c.isHost() ? `<button class="btn ghost" id="wnext" type="button">${e(c.t("wShowNow"))}</button>` : ""}`;
  }

  // What this phone's player got out of the question.
  function myBanner(side, spotPick) {
    const mine = votes()[c.uid], g = R().scores?.[c.uid]?.g || 0;
    if (mode() === "spot") {
      if (R().wspot === c.uid) {
        const right = Object.entries(votes()).filter(([id, k]) => id !== c.uid && spotPick != null && k === spotPick).length;
        return `<div class="banner wait pop">${e(c.t("wYouWere"))}: ${right}</div>`;
      }
      if (mine == null) return `<div class="banner wait pop">${e(c.t("wNoPick"))}</div>`;
      const ok = spotPick != null && mine === spotPick;
      return `<div class="banner ${ok ? "ok" : "no"} pop">${e(c.t(ok ? "wRight" : "wWrong"))}${g ? ` +${g}` : ""}</div>`;
    }
    if (mine == null) return `<div class="banner wait pop">${e(c.t("wNoPick"))}</div>`;
    if (side === -1) return `<div class="banner ok pop">${e(c.t("wTie"))}${g ? ` +${g}` : ""}</div>`;
    const ok = mine === side;
    return `<div class="banner ${ok ? "ok" : "no"} pop">${e(c.t(ok ? "wMajWin" : "wMajLose"))}${g ? ` +${g}` : ""}</div>`;
  }

  function scrShow() {
    const r = R(), q = current(); if (!q) return "";
    const spot = mode() === "spot" ? r.wspot : null;
    const v = votes(), by = [[], []];
    Object.entries(v).forEach(([id, k]) => { if (r.players?.[id] && (k === 0 || k === 1)) by[k].push(id); });
    // In Spotlight the split shows the guessers; the friend's own pick is shown on its own.
    const counted = spot ? by.map(l => l.filter(id => id !== spot)) : by;
    const total = counted[0].length + counted[1].length;
    const pct = counted.map(l => total ? Math.round(100 * l.length / total) : 0);
    if (total && pct[0] + pct[1] !== 100) pct[1] = 100 - pct[0];
    const side = counted[0].length === counted[1].length ? -1 : counted[0].length > counted[1].length ? 0 : 1;
    const spotPick = spot ? v[spot] ?? null : null;
    const last = r.wi + 1 >= r.wqs.length;
    return `${head(q)}
      ${myBanner(side, spotPick)}
      ${spot ? `<div class="turn"><b>${av(spot)} ${e(nameOf(spot))}</b><span>${spotPick != null ? `${e(c.t("wSpotPick"))}: <strong>${e(q.opts[spotPick])}</strong>` : e(c.t("wSpotNone"))}</span></div>` : ""}
      <div class="wyr-res">${[0, 1].map(k => `
        <div class="wyr-side w${k} ${spot ? (spotPick === k ? "win" : "") : side === k ? "win" : ""}">
          <div class="wyr-fill" style="width:${pct[k]}%"></div>
          <div class="wyr-row"><span class="wyr-txt">${e(q.opts[k])}</span><b class="wyr-pct">${pct[k]}%</b></div>
          <div class="tt-who">${counted[k].length ? counted[k].map(id => `<span class="chip">${av(id)}${e(nameOf(id))}</span>`).join("") : `<span class="dim small">${e(c.t("wNobody"))}</span>`}</div>
        </div>`).join("")}
      </div>
      <div class="card"><h2>${e(c.t("board"))}</h2>${c.playerRows(c.ranked(), { scores: true })}</div>
      ${c.isHost() ? `<button class="btn" id="wnext" type="button">${e(c.t(last ? "wFinal" : "wNext"))} <span id="wcd"></span></button>` : `<p class="dim" style="text-align:center">${e(c.t("waitNext"))}</p>`}`;
  }

  function render($view) {
    const html = { w_q: scrVote, w_show: scrShow }[R().status];
    if (!html) return;
    $view.innerHTML = `<div class="wyr-screen">${html()}</div>`;
    bind($view);
    startTick();
  }

  function bind($view) {
    const r = R();
    $view.querySelectorAll("[data-w]").forEach(b => b.onclick = () => {
      if (R().status !== "w_q" || votes()[c.uid] != null) return;
      $view.querySelectorAll("[data-w]").forEach(x => { x.disabled = true; if (x !== b) x.classList.add("dim"); });
      b.classList.add("picked");
      set(ref(db, `rooms/${c.code}/wvotes/${r.wi}/${c.uid}`), +b.dataset.w).catch(c.netFail);
    });
    const nx = document.getElementById("wnext");
    if (nx) nx.onclick = () => {
      if (r.status === "w_q") once(`sc${r.wi}`, score);
      else if (r.status === "w_show") once(`nx${r.wi}`, next);
    };
  }

  function startTick() {
    cancelAnimationFrame(raf);
    const loop = () => {
      const r = R(); if (!r) return;
      const bar = document.getElementById("wbar"), cd = document.getElementById("wcd");
      if (r.status === "w_q" && bar) {
        const left = Math.max(0, VOTE_MS - (c.now() - (r.phaseAt || c.now())));
        bar.style.transform = `scaleX(${left / VOTE_MS})`;
        // Lock the buttons once time runs out.
        if (left === 0 && votes()[c.uid] == null && !document.querySelector(".wyr-opt[disabled]")) { render(document.getElementById("view")); return; }
      }
      if (r.status === "w_show" && cd) cd.textContent = `· ${Math.max(0, Math.ceil((SHOW_MS - (c.now() - (r.phaseAt || c.now()))) / 1000))}`;
      if (!bar && !cd) return;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // ---------- host: running the game ----------
  function pickQuestions() {
    const k = cat(), n = count();
    const pool = k === "mixed"
      ? Object.keys(WYR).flatMap(ck => WYR[ck].map((_, i) => ({ c: ck, i })))
      : WYR[k].map((_, i) => ({ c: k, i }));
    return c.shuffle(pool).slice(0, n);
  }

  function spotFor(order, from) {
    const r = R();
    for (let j = 0; j < order.length; j++) {
      const id = order[(from + j) % order.length];
      if (r.players?.[id] && r.players[id].on !== false) return id;
    }
    return order.find(id => r.players?.[id]) || null;
  }

  function start() {
    const r = R();
    if (Object.values(r.players || {}).filter(p => p.on !== false).length < MIN) return;
    const scores = {}; Object.keys(r.players || {}).forEach(id => scores[id] = { s: 0, g: 0 });
    busy.clear();
    const worder = c.shuffle(Object.keys(r.players || {}));
    const upd = { ...RESET, scores, status: "w_q", wqs: pickQuestions(), wi: 0, phaseAt: serverTimestamp() };
    if (mode() === "spot") { upd.worder = worder; upd.wspot = worder[0]; }
    write(upd);
  }

  function score() {
    const r = R(); if (r.status !== "w_q") return;
    const v = votes(), upd = {}, gain = {};
    const live = Object.entries(v).filter(([id, k]) => r.players?.[id] && (k === 0 || k === 1));
    if (mode() === "spot") {
      const pick = r.wspot ? v[r.wspot] : null;
      if (pick === 0 || pick === 1) live.forEach(([id, k]) => { if (id !== r.wspot && k === pick) gain[id] = PTS; });
    } else {
      const n = [0, 0]; live.forEach(([, k]) => n[k]++);
      const side = n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1;
      live.forEach(([id, k]) => { if (side === -1 || k === side) gain[id] = PTS; });
    }
    for (const id of Object.keys(r.players || {})) {
      const prev = r.scores?.[id]?.s || 0, g = gain[id] || 0;
      upd[`scores/${id}`] = { s: prev + g, g };
    }
    write({ ...upd, status: "w_show", phaseAt: serverTimestamp() });
  }

  function next() {
    const r = R(); if (r.status !== "w_show") return;
    if (r.wi + 1 >= r.wqs.length) return write({ status: "end" });
    const upd = { status: "w_q", wi: r.wi + 1, phaseAt: serverTimestamp() };
    if (mode() === "spot") {
      // Rotate through the friends in order; add anyone who joined late to the end.
      const order = [...(r.worder || [])];
      Object.keys(r.players || {}).forEach(id => { if (!order.includes(id)) order.push(id); });
      const at = order.indexOf(r.wspot);
      upd.worder = order; upd.wspot = spotFor(order, at + 1);
    }
    write(upd);
  }

  // The friend in the spotlight left: skip to the next question with the next friend.
  function skipSpot() {
    const r = R(); if (r.status !== "w_q" || r.players?.[r.wspot]) return;
    if (r.wi + 1 >= r.wqs.length) return write({ status: "end" });
    const order = [...(r.worder || [])];
    Object.keys(r.players || {}).forEach(id => { if (!order.includes(id)) order.push(id); });
    write({ wi: r.wi + 1, phaseAt: serverTimestamp(), worder: order, wspot: spotFor(order, order.indexOf(r.wspot) + 1) });
  }

  // The host's phone runs the clock.
  function duties() {
    clearTimeout(timer);
    const r = R();
    if (!c.isHost() || !r || !/^w_/.test(r.status)) return;
    if (r.status === "w_q") {
      if (mode() === "spot" && !r.players?.[r.wspot]) return once(`sk${r.wi}`, skipSpot);
      const v = votes();
      const live = Object.entries(r.players || {}).filter(([, p]) => p.on !== false).map(([id]) => id);
      if (live.length && live.every(id => v[id] != null)) return once(`sc${r.wi}`, score);
      after((r.phaseAt || c.now()) + VOTE_MS + 400, () => once(`sc${r.wi}`, score));
    } else if (r.status === "w_show") {
      after((r.phaseAt || c.now()) + SHOW_MS, () => once(`nx${r.wi}`, next));
    }
  }

  return {
    renderLobby, render, duties, start,
    exit() { clearTimeout(timer); cancelAnimationFrame(raf); busy.clear(); },
  };
}
