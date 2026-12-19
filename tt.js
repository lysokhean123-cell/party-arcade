// Two Truths and a Lie: everyone writes 2 truths and 1 lie about themselves, then takes a turn in the spotlight
// while the others guess which statement is the lie.
// Online: statements show on every phone, 30 s to vote, then the answer is shown.
// Gathering: the spotlight player reads aloud, everyone votes, answers stay hidden until the host taps Reveal.
import { db } from "./fb.js";
import { ref, set, update, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { SUGGEST } from "./tt-ideas.js";

const MODES = ["online", "gather"];
const ROUNDS = [1, 2, 3];
const MAXLEN = 80;
const VOTE_MS = 30000, SHOW_MS = 10000;
const PTS = { spot: 100, fool: 50 };
const MIN = 2;

export const T = {
  en: { tt:"Two Truths and a Lie", ttSub:"Write 2 truths and 1 lie about yourself. Friends guess the lie.", ttOnline:"Online", ttOnlineSub:"Statements show on every phone", ttGather:"Gathering", ttGatherSub:"Read yours out loud, answers revealed at the end", ttRounds:"Rounds", ttHow:"Spot the lie: +100. Your lie fools a friend: +50 each.", need2:"You need at least 2 players to start.", ttRound:"Round", ttWriteTitle:"Write about yourself", ttWriteHelp:"Two true things and one lie. Make the lie believable!", truth:"Truth", lie:"Lie", suggest:"Suggest", ttSave:"I'm done", ttEdit:"Edit my answers", ttSaved:"Saved. You can still edit until the host taps Ready.", ttFill:"Fill in all three boxes", ttWho:"Who's done", ttReady:"Ready", ttWaitReady:"Waiting for the host to tap Ready…", ttNeedSets:"At least 2 players need to finish first.", ttTurn:"Turn", ttYouSpot:"You're in the spotlight!", ttReadAloud:"Read your 3 statements out loud, in this order.", ttWatch:"Your friends are guessing which one is your lie.", ttWhoLie:"Which one is the lie?", ttListen:"is reading. Which one is the lie?", ttVoted:"Vote locked in.", ttVotes:"votes", ttNext:"Next", ttShowNow:"Show the answer", ttFooled:"Friends you fooled", ttYouRight:"You spotted the lie!", ttYouWrong:"Fooled you!", ttNoVote:"No vote this time", ttYourLie:"your lie", ttAllPlayed:"Everyone has had a turn!", ttTapReveal:"The host can reveal all the answers now.", ttWaitReveal:"Waiting for the host to reveal the answers…", ttReveal:"Reveal", ttAnswers:"All the answers", ttPicked:"picked", ttNextRound:"Next round", ttFinal:"See final scores" },
  km: { tt:"ពិតពីរ កុហកមួយ", ttSub:"សរសេររឿងពិត ២ និងរឿងកុហក ១ អំពីខ្លួនអ្នក។ មិត្តភក្តិទាយរករឿងកុហក។", ttOnline:"លេងតាមទូរស័ព្ទ", ttOnlineSub:"ប្រយោគបង្ហាញលើទូរស័ព្ទគ្រប់គ្នា", ttGather:"លេងជុំគ្នា", ttGatherSub:"អានរបស់អ្នកឲ្យឮៗ ចម្លើយបង្ហាញនៅចុងក្រោយ", ttRounds:"ចំនួនជុំ", ttHow:"រកឃើញរឿងកុហក៖ +100។ រឿងកុហករបស់អ្នកបោកមិត្តបាន៖ ម្នាក់ +50។", need2:"ត្រូវការអ្នកលេងយ៉ាងតិច ២នាក់។", ttRound:"ជុំ", ttWriteTitle:"សរសេរអំពីខ្លួនអ្នក", ttWriteHelp:"រឿងពិតពីរ និងរឿងកុហកមួយ។ ធ្វើឲ្យរឿងកុហកគួរឲ្យជឿ!", truth:"ពិត", lie:"កុហក", suggest:"ជួយគិត", ttSave:"រួចរាល់", ttEdit:"កែចម្លើយ", ttSaved:"បានរក្សាទុក។ អ្នកនៅតែអាចកែបាន រហូតដល់ម្ចាស់បន្ទប់ចុច «ត្រៀមរួច»។", ttFill:"សូមបំពេញទាំងបីប្រអប់", ttWho:"អ្នកដែលសរសេររួច", ttReady:"ត្រៀមរួច", ttWaitReady:"កំពុងរង់ចាំម្ចាស់បន្ទប់ចុច «ត្រៀមរួច»…", ttNeedSets:"ត្រូវមានអ្នកលេងយ៉ាងតិច ២នាក់សរសេររួចសិន។", ttTurn:"វេន", ttYouSpot:"ដល់វេនអ្នកហើយ!", ttReadAloud:"អានប្រយោគទាំង ៣ របស់អ្នកឲ្យឮៗ តាមលំដាប់នេះ។", ttWatch:"មិត្តភក្តិកំពុងទាយថាមួយណាជារឿងកុហករបស់អ្នក។", ttWhoLie:"មួយណាជារឿងកុហក?", ttListen:"កំពុងអាន។ មួយណាជារឿងកុហក?", ttVoted:"បានបោះឆ្នោតហើយ។", ttVotes:"សំឡេង", ttNext:"បន្ទាប់", ttShowNow:"បង្ហាញចម្លើយ", ttFooled:"មិត្តដែលអ្នកបោកបាន", ttYouRight:"អ្នករកឃើញរឿងកុហក!", ttYouWrong:"អ្នកត្រូវគេបោកហើយ!", ttNoVote:"លើកនេះមិនបានបោះឆ្នោត", ttYourLie:"រឿងកុហករបស់អ្នក", ttAllPlayed:"គ្រប់គ្នាបានលេងវេនរបស់ខ្លួនហើយ!", ttTapReveal:"ម្ចាស់បន្ទប់អាចបង្ហាញចម្លើយទាំងអស់បានហើយ។", ttWaitReveal:"កំពុងរង់ចាំម្ចាស់បន្ទប់បង្ហាញចម្លើយ…", ttReveal:"បង្ហាញចម្លើយ", ttAnswers:"ចម្លើយទាំងអស់", ttPicked:"បានរើស", ttNextRound:"ជុំបន្ទាប់", ttFinal:"មើលពិន្ទុចុងក្រោយ" }
};

// Fields this game keeps on the room; cleared when the host starts over.
export const RESET = { rd: null, sets: null, torder: null, tperm: null, tti: null, tturn: null, tvotes: null, phaseAt: null };

export function makeTT(c) {
  // c gives live access to the shell: room, code, uid, lang, now(), t(), esc(), isHost(), playerRows(), ranked(), bindKicks(), leaveRoom(), netFail(), shuffle(), avColor()
  const busy = new Set();
  let timer = null, raf = null;
  const draft = {};          // what this phone is typing, per round: { [rd]: ["", "", ""] }
  let editing = -1;          // round in which the player tapped "Edit my answers"

  const R = () => c.room;
  const mode = () => MODES.includes(R().tmode) ? R().tmode : "online";
  const rounds = () => ROUNDS.includes(R().rounds) ? R().rounds : 1;
  const nameOf = id => R().players?.[id]?.name ?? "?";
  const once = (key, fn) => { if (busy.has(key)) return; busy.add(key); fn(); };
  const after = (at, fn) => { timer = setTimeout(fn, Math.max(0, at - c.now())); };
  const write = upd => update(ref(db, `rooms/${c.code}`), upd).catch(c.netFail);
  const e = c.esc;
  const av = id => `<i style="background:${c.avColor(id)}">${e([...String(nameOf(id))][0] || "?")}</i>`;
  const setOf = (id, rd = R().rd) => R().sets?.[rd]?.[id];
  // Statements of a player as shown: shuffled order, with which shown slot is the lie.
  function shown(id) {
    const s = setOf(id), perm = R().tperm?.[id] || [0, 1, 2];
    if (!s) return null;
    return { items: perm.map(i => s.s[i]), lieAt: perm.indexOf(s.lie) };
  }

  // ---------- lobby ----------
  function seg(field, values, cur, label, cols) {
    if (!c.isHost()) return `<p class="pill">${e(label(cur))}</p>`;
    return `<div class="seg" style="grid-template-columns:repeat(${cols || values.length},minmax(0,1fr))">${values.map(v => `<button type="button" class="cat ${v === cur ? "on" : ""}" data-f="${field}" data-v="${v}" aria-pressed="${v === cur}">${e(label(v))}</button>`).join("")}</div>`;
  }

  function renderLobby($view) {
    const host = c.isHost(), list = Object.entries(R().players || {}).map(([id, p]) => ({ id, ...p }));
    const online = list.filter(p => p.on !== false).length;
    const key = m => m === "online" ? "ttOnline" : "ttGather";
    $view.innerHTML = `
      <div class="card">
        <p class="dim" style="text-align:center">${e(c.t("tellCode"))}</p>
        <div class="bigcode">${e(c.code)}</div>
      </div>
      <div class="card">
        <h2>${e(c.t("mode"))}</h2>
        ${host ? `<div class="modes">${MODES.map(m => `<button type="button" class="cat mode ${m === mode() ? "on" : ""}" data-f="tmode" data-v="${m}" aria-pressed="${m === mode()}"><b>${e(c.t(key(m)))}</b><small>${e(c.t(key(m) + "Sub"))}</small></button>`).join("")}</div>`
               : `<p class="cat on mode" style="cursor:default"><b>${e(c.t(key(mode())))}</b><small>${e(c.t(key(mode()) + "Sub"))}</small></p>`}
        <h2>${e(c.t("ttRounds"))}</h2>
        ${seg("rounds", ROUNDS, rounds(), v => String(v), 3)}
        <p class="dim small">${e(c.t("ttHow"))}</p>
      </div>
      <div class="card">
        <h2>${e(c.t("players"))} <span class="dim">${list.length}/8</span></h2>
        ${c.playerRows(list, { kickable: host })}
        ${host ? (online < MIN ? `<p class="dim">${e(c.t("need2"))}</p>` : "") + `<button class="btn" id="startg" type="button" ${online < MIN ? "disabled" : ""}>${e(c.t("start"))}</button>` : `<p class="dim">${e(c.t("waitHost"))}</p>`}
      </div>
      <button class="btn ghost" id="lv" type="button">${e(c.t(host ? "closeRoom" : "leave"))}</button>`;
    if (host) {
      $view.querySelectorAll("[data-f]").forEach(b => b.onclick = () => write({ [b.dataset.f]: b.dataset.f === "rounds" ? +b.dataset.v : b.dataset.v }));
      document.getElementById("startg").onclick = start;
    }
    c.bindKicks();
    document.getElementById("lv").onclick = c.leaveRoom;
  }

  // ---------- game screens ----------
  function head() {
    const r = R();
    return `<div class="qhead"><span>${e(c.t("ttRound"))} ${r.rd + 1}/${rounds()}</span><span class="pill">${e(c.t(mode() === "online" ? "ttOnline" : "ttGather"))}</span></div>`;
  }

  // Everything except the typing form is rebuilt on room updates; the form keeps what's being typed.
  function sig() {
    const r = R(), sets = r.sets?.[r.rd] || {};
    return JSON.stringify([c.lang, r.status, r.rd, r.tti, r.tturn, r.phaseAt, r.tvotes?.[r.rd]?.[r.tturn], r.scores, r.host, editing,
      Object.keys(sets).sort(), sets[c.uid] || null, Object.entries(r.players || {}).map(([id, p]) => [id, p.name, p.on])]);
  }

  function render($view) {
    const s = sig();
    if ($view.dataset.sig === s && $view.querySelector(".tt-screen")) return;
    const active = document.activeElement, focusId = active?.closest?.(".tt-screen") ? active.id : null;
    const caret = focusId && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;
    $view.dataset.sig = s;
    const html = { t_write: scrWrite, t_play: scrPlay, t_show: scrShow, t_done: scrDone, t_reveal: scrReveal }[R().status];
    if (!html) return;
    $view.innerHTML = `<div class="tt-screen">${html()}</div>`;
    bind($view);
    if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); if (caret && el.setSelectionRange) el.setSelectionRange(...caret); } }
    startTick();
  }

  function scrWrite() {
    const r = R(), mine = setOf(c.uid), host = c.isHost();
    const d = draft[r.rd] || (draft[r.rd] = mine ? [...mine.s.map((x, i) => i === mine.lie ? null : x).filter(x => x != null), mine.s[mine.lie]] : ["", "", ""]);
    const form = !mine || editing === r.rd;
    const ids = Object.keys(r.players || {}), done = ids.filter(id => setOf(id));
    const labels = [c.t("truth") + " 1", c.t("truth") + " 2", c.t("lie")];
    return `${head()}
      ${form ? `<div class="card">
        <h2>${e(c.t("ttWriteTitle"))}</h2>
        <p class="dim">${e(c.t("ttWriteHelp"))}</p>
        ${[0, 1, 2].map(i => `<div class="tt-box ${i === 2 ? "lie" : ""}">
          <div class="tt-lab"><label for="tt${i}"><span class="tt-tag ${i === 2 ? "lie" : ""}">${e(labels[i])}</span></label><button type="button" class="kick" data-sug="${i}">${e(c.t("suggest"))}</button></div>
          <textarea id="tt${i}" maxlength="${MAXLEN}" rows="2" data-i="${i}">${e(d[i])}</textarea></div>`).join("")}
        <p class="err" role="alert" id="tterr"></p>
        <button class="btn" id="ttsave" type="button">${e(c.t("ttSave"))}</button>
      </div>`
      : `<div class="banner ok pop">${e(c.t("ttSaved"))}</div>
        <div class="card"><ol class="tt-list">${[...mine.s.map((x, i) => [x, i])].sort((a, b) => (a[1] === mine.lie) - (b[1] === mine.lie)).map(([x, i]) => `<li class="${i === mine.lie ? "lie" : ""}"><span class="tt-tag ${i === mine.lie ? "lie" : ""}">${e(c.t(i === mine.lie ? "lie" : "truth"))}</span> ${e(x)}</li>`).join("")}</ol>
        <button class="btn ghost" id="ttedit" type="button">${e(c.t("ttEdit"))}</button></div>`}
      <div class="card">
        <h2>${e(c.t("ttWho"))} <span class="dim">${done.length}/${ids.length}</span></h2>
        <div class="order">${ids.map(id => `<span class="chip ${setOf(id) ? "now" : ""}">${av(id)}${e(nameOf(id))}${setOf(id) ? " ✓" : ""}</span>`).join("")}</div>
        ${host ? `${done.length < MIN ? `<p class="dim">${e(c.t("ttNeedSets"))}</p>` : ""}<button class="btn" id="ttready" type="button" ${done.length < MIN ? "disabled" : ""}>${e(c.t("ttReady"))}</button>`
               : `<p class="dim">${e(c.t("ttWaitReady"))}</p>`}
      </div>`;
  }

  function orderRow() {
    const r = R();
    return `<div class="order">${(r.torder || []).map(id => `<span class="chip ${id === r.tturn ? "now" : ""} ${!r.players?.[id] ? "gone" : ""}">${av(id)}${e(nameOf(id))}</span>`).join("")}</div>`;
  }
  const timerBar = (start, dur) => `<div class="timer" aria-hidden="true"><i id="tbar" data-s="${start || 0}" data-d="${dur}"></i></div>`;
  const voters = () => Object.keys(R().players || {}).filter(id => id !== R().tturn);

  function scrPlay() {
    const r = R(), spot = r.tturn, me = spot === c.uid, sh = shown(spot), gather = mode() === "gather";
    if (!sh) return "";
    const votes = r.tvotes?.[r.rd]?.[spot] || {}, myVote = votes[c.uid], n = Object.keys(votes).length;
    const list = me
      ? `<ol class="tt-list big">${sh.items.map((x, k) => `<li class="${k === sh.lieAt ? "lie" : ""}"><b>${k + 1}</b> ${e(x)}${k === sh.lieAt ? ` <span class="tt-tag lie">${e(c.t("ttYourLie"))}</span>` : ""}</li>`).join("")}</ol>`
      : `<div class="tt-opts">${sh.items.map((x, k) => `<button type="button" class="vbtn ${myVote === k ? "on" : ""}" data-tv="${k}" ${myVote != null ? "disabled" : ""}><i class="num">${k + 1}</i>${e(x)}</button>`).join("")}</div>`;
    return `${head()}
      <div class="turn ${me ? "mine" : ""}">
        ${me ? `<b>${e(c.t("ttYouSpot"))}</b><span>${e(c.t(gather ? "ttReadAloud" : "ttWatch"))}</span>`
             : `<b>${av(spot)} ${e(nameOf(spot))}</b><span>${e(gather ? c.t("ttListen") : c.t("ttWhoLie"))}</span>`}
        <small class="dim">${e(c.t("ttTurn"))} ${r.tti + 1}/${r.torder.length}</small>
      </div>
      ${gather ? "" : timerBar(r.phaseAt, VOTE_MS)}
      ${list}
      <div class="banner wait">${myVote != null ? `${e(c.t("ttVoted"))} ` : ""}${n}/${voters().length} ${e(c.t("ttVotes"))}</div>
      ${c.isHost() ? `<button class="btn ${gather ? "" : "ghost"}" id="ttnext" type="button">${e(c.t(gather ? "ttNext" : "ttShowNow"))}</button>` : ""}
      <div class="card">${orderRow()}</div>`;
  }

  // Who voted for which shown statement.
  function pickers(spot, rd = R().rd) {
    const out = [[], [], []];
    Object.entries(R().tvotes?.[rd]?.[spot] || {}).forEach(([id, k]) => out[k]?.push(id));
    return out;
  }
  function answerCard(spot) {
    const sh = shown(spot); if (!sh) return "";
    const pk = pickers(spot);
    return `<div class="card tt-ans">
      <h2>${av(spot)} ${e(nameOf(spot))}</h2>
      <ol class="tt-list">${sh.items.map((x, k) => `<li class="${k === sh.lieAt ? "lie" : ""}">
        <span class="tt-tag ${k === sh.lieAt ? "lie" : ""}">${e(c.t(k === sh.lieAt ? "lie" : "truth"))}</span> ${e(x)}
        ${pk[k].length ? `<div class="tt-who">${pk[k].map(id => `<span class="chip">${av(id)}${e(nameOf(id))}</span>`).join("")}</div>` : ""}
      </li>`).join("")}</ol></div>`;
  }
  function myResult(spot) {
    if (spot === c.uid) { const g = R().scores?.[c.uid]?.g || 0; return `<div class="banner ${g ? "ok" : "wait"} pop">${e(c.t("ttFooled"))}: ${pickers(spot).filter((_, k) => k !== shown(spot).lieAt).flat().length}${g ? ` · +${g}` : ""}</div>`; }
    const v = R().tvotes?.[R().rd]?.[spot]?.[c.uid];
    if (v == null) return `<div class="banner wait pop">${e(c.t("ttNoVote"))}</div>`;
    const ok = v === shown(spot).lieAt;
    return `<div class="banner ${ok ? "ok" : "no"} pop">${e(c.t(ok ? "ttYouRight" : "ttYouWrong"))}${ok ? ` +${PTS.spot}` : ""}</div>`;
  }

  function scrShow() {
    const r = R(), spot = r.tturn;
    return `${head()}
      ${myResult(spot)}
      ${answerCard(spot)}
      <div class="card"><h2>${e(c.t("board"))}</h2>${c.playerRows(c.ranked(), { scores: true })}</div>
      ${c.isHost() ? `<button class="btn" id="ttnext" type="button">${e(c.t("ttNext"))} <span id="tcd"></span></button>` : `<p class="dim" style="text-align:center">${e(c.t("waitNext"))}</p>`}`;
  }

  function scrDone() {
    return `${head()}
      <div class="reveal pop"><span>${e(c.t("ttAllPlayed"))}</span><p>${e(c.t(c.isHost() ? "ttTapReveal" : "ttWaitReveal"))}</p></div>
      ${c.isHost() ? `<button class="btn" id="ttreveal" type="button">${e(c.t("ttReveal"))}</button>` : ""}`;
  }

  function scrReveal() {
    const r = R(), last = r.rd + 1 >= rounds();
    return `${head()}
      <h1 class="pop">${e(c.t("ttAnswers"))}</h1>
      ${(r.torder || []).filter(id => r.players?.[id]).map(answerCard).join("")}
      <div class="card"><h2>${e(c.t("board"))}</h2>${c.playerRows(c.ranked(), { scores: true })}</div>
      ${c.isHost() ? `<button class="btn" id="ttnext" type="button">${e(c.t(last ? "ttFinal" : "ttNextRound"))}</button>` : `<p class="dim" style="text-align:center">${e(c.t("waitNext"))}</p>`}`;
  }

  function bind($view) {
    const r = R();
    $view.querySelectorAll("textarea[data-i]").forEach(ta => ta.oninput = () => { (draft[r.rd] ||= ["", "", ""])[+ta.dataset.i] = ta.value; });
    $view.querySelectorAll("[data-sug]").forEach(b => b.onclick = () => {
      const i = +b.dataset.sug, pool = SUGGEST[i === 2 ? "lie" : "truth"], d = (draft[r.rd] ||= ["", "", ""]);
      let pick; do { pick = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 3 && d.includes(c.lang === "km" ? pick[1] : pick[0]));
      const ta = document.getElementById(`tt${i}`);
      ta.value = d[i] = (c.lang === "km" ? pick[1] : pick[0]).slice(0, MAXLEN);
      ta.focus();
    });
    const sv = document.getElementById("ttsave");
    if (sv) sv.onclick = () => {
      const d = (draft[r.rd] || ["", "", ""]).map(x => String(x || "").trim().slice(0, MAXLEN));
      if (d.some(x => !x)) { document.getElementById("tterr").textContent = c.t("ttFill"); return; }
      // Store in a random order so the lie isn't always last.
      const perm = c.shuffle([0, 1, 2]), s = perm.map(i => d[i]);
      sv.disabled = true;
      set(ref(db, `rooms/${c.code}/sets/${r.rd}/${c.uid}`), { s, lie: perm.indexOf(2) })
        .then(() => { editing = -1; c.rerender(); })
        .catch(err => { sv.disabled = false; c.netFail(err); });
    };
    const ed = document.getElementById("ttedit"); if (ed) ed.onclick = () => { editing = r.rd; c.rerender(); };
    const rd = document.getElementById("ttready"); if (rd) rd.onclick = () => once(`ready${r.rd}`, beginPlay);
    $view.querySelectorAll("[data-tv]").forEach(b => b.onclick = () => {
      if (R().tvotes?.[r.rd]?.[r.tturn]?.[c.uid] != null) return;
      $view.querySelectorAll("[data-tv]").forEach(x => x.disabled = true); b.classList.add("on");
      set(ref(db, `rooms/${c.code}/tvotes/${r.rd}/${r.tturn}/${c.uid}`), +b.dataset.tv).catch(c.netFail);
    });
    const nx = document.getElementById("ttnext");
    if (nx) nx.onclick = () => {
      if (r.status === "t_play") once(`sc${r.rd}_${r.tti}`, scoreTurn);
      else if (r.status === "t_show") once(`nx${r.rd}_${r.tti}`, nextTurn);
      else if (r.status === "t_reveal") once(`nr${r.rd}`, nextRound);
    };
    const rv = document.getElementById("ttreveal"); if (rv) rv.onclick = () => once(`rv${r.rd}`, () => write({ status: "t_reveal" }));
  }

  function startTick() {
    cancelAnimationFrame(raf);
    const loop = () => {
      const r = R(); if (!r) return;
      const bar = document.getElementById("tbar");
      if (bar) { const s = +bar.dataset.s || c.now(), d = +bar.dataset.d; bar.style.transform = `scaleX(${Math.max(0, d - (c.now() - s)) / d})`; }
      const cd = document.getElementById("tcd");
      if (cd) cd.textContent = `· ${Math.max(0, Math.ceil((SHOW_MS - (c.now() - (r.phaseAt || c.now()))) / 1000))}`;
      if (!bar && !cd) return;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // ---------- host: running the game ----------
  function start() {
    const r = R();
    if (Object.values(r.players || {}).filter(p => p.on !== false).length < MIN) return;
    const scores = {}; Object.keys(r.players || {}).forEach(id => scores[id] = { s: 0, g: 0 });
    busy.clear();
    write({ ...RESET, scores, status: "t_write", rd: 0 });
  }

  function beginPlay() {
    const r = R();
    const ids = Object.keys(r.players || {}).filter(id => setOf(id));
    if (ids.length < MIN) { busy.delete(`ready${r.rd}`); return; }
    const tperm = {}; ids.forEach(id => tperm[id] = c.shuffle([0, 1, 2]));
    const torder = c.shuffle([...ids]);
    const upd = { status: "t_play", torder, tperm, tti: 0, tturn: torder[0], phaseAt: serverTimestamp() };
    Object.keys(r.scores || {}).forEach(id => upd[`scores/${id}/g`] = 0);
    write(upd);
  }

  // Count the votes for the player in the spotlight. Online shows the answer; Gathering moves straight on.
  function scoreTurn() {
    const r = R(), spot = r.tturn, sh = shown(spot), upd = {};
    if (!r.players?.[spot]) return write(advance());   // the player in the spotlight left: skip their turn
    if (sh) {
      const gain = {};
      Object.entries(r.tvotes?.[r.rd]?.[spot] || {}).forEach(([id, k]) => {
        if (!r.players?.[id] || id === spot) return;
        if (k === sh.lieAt) gain[id] = (gain[id] || 0) + PTS.spot;
        else gain[spot] = (gain[spot] || 0) + PTS.fool;
      });
      const gather = mode() === "gather";
      for (const id of Object.keys(r.players || {})) {
        const prev = r.scores?.[id] || { s: 0, g: 0 }, g = gain[id] || 0;
        // Gathering adds up the whole round's gain for the reveal; Online shows this turn's gain.
        upd[`scores/${id}`] = { s: (prev.s || 0) + g, g: gather ? (prev.g || 0) + g : g };
      }
    }
    if (mode() === "online") return write({ ...upd, status: "t_show", phaseAt: serverTimestamp() });
    write({ ...upd, ...advance() });
  }

  function advance() {
    const r = R();
    let ti = r.tti + 1;
    while (ti < r.torder.length && !r.players?.[r.torder[ti]]) ti++;
    if (ti >= r.torder.length) return mode() === "gather" ? { status: "t_done", tturn: null } : endOfRound();
    return { status: "t_play", tti: ti, tturn: r.torder[ti], phaseAt: serverTimestamp() };
  }
  function endOfRound() {
    const r = R();
    if (r.rd + 1 >= rounds()) return { status: "end" };
    return { status: "t_write", rd: r.rd + 1, torder: null, tperm: null, tti: null, tturn: null, phaseAt: null };
  }
  function nextTurn() { if (R().status === "t_show") write(advance()); }
  function nextRound() {
    if (R().status !== "t_reveal") return;
    const upd = endOfRound();
    if (upd.status === "t_write") Object.keys(R().scores || {}).forEach(id => upd[`scores/${id}/g`] = 0);
    write(upd);
  }

  // The host's phone runs the clock.
  function duties() {
    clearTimeout(timer);
    const r = R();
    if (!c.isHost() || !r || !/^t_/.test(r.status)) return;
    const key = `${r.rd}_${r.tti}`;
    if (r.status === "t_play") {
      if (!r.players?.[r.tturn]) return once(`sc${key}`, scoreTurn);
      const v = r.tvotes?.[r.rd]?.[r.tturn] || {};
      const live = voters().filter(id => r.players[id].on !== false);
      if (mode() === "online") {
        if (live.length && live.every(id => v[id] != null)) return once(`sc${key}`, scoreTurn);
        after((r.phaseAt || c.now()) + VOTE_MS + 300, () => once(`sc${key}`, scoreTurn));
      }
    } else if (r.status === "t_show") {
      after((r.phaseAt || c.now()) + SHOW_MS, () => once(`nx${key}`, nextTurn));
    }
  }

  return {
    renderLobby, render, duties, start,
    exit() { clearTimeout(timer); cancelAnimationFrame(raf); busy.clear(); editing = -1; for (const k in draft) delete draft[k]; },
  };
}
