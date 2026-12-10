// Find the Impostor: everyone gets the secret word except one player, who only gets a hint.
// Players take turns drawing on one shared board (Draw) or saying clues out loud (Play together),
// then vote. A caught impostor gets one guess at the word to steal the win.
import { db } from "./fb.js";
import { ref, set, update, remove, push, onValue, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const MODES = ["draw", "talk"];
const HINTS = ["cat", "similar", "letter"];
const WORDN = [5, 6, 7, 8, 9, 10];   // words per game
const TURNS = [10, 15, 20];          // seconds per turn
const LAPS = 2;                      // every player gets 2 turns per word
const WORD_MS = 7000, VOTE_MS = 45000, GUESS_MS = 25000;
const PTS = { voteRight: 50, crewWin: 100, escape: 200, guess: 150 };
const COLORS = ["#1d1d1f", "#e8433a", "#f28c1e", "#f2c81e", "#2fa86a", "#2f7de1", "#8a4fd8"];
const ERASER = 7;
const MIN = 3;

export const T = {
  en: { imp:"Find the Impostor", impSub:"Everyone gets the secret word except one faker. Draw or give clues, then vote them out.", mode:"How to play", draw:"Draw", drawSub:"Take turns adding to one drawing", talk:"Play together", talkSub:"Say your clues out loud", hint:"Impostor's hint", hcat:"Category", hsimilar:"Similar word", hletter:"Category + first letter", words:"Words per game", turnT:"Time per turn", need3:"You need at least 3 players to start.", secret:"The secret word", youImp:"You're the impostor!", yourHint:"Your hint", blend:"Blend in so nobody catches you.", findImp:"One player doesn't know the word. Find them!", wordN:"Word", turnOf:"Turn:", yourTurn:"Your turn!", drawIt:"Add something to the drawing", sayIt:"Say one clue about the word out loud", listen:"Listen to their clue", watching:"Watch them draw", done:"I'm done", skipVote:"Skip to voting", lap:"Round", vote:"Who is the impostor?", voted:"Vote in. Waiting for the others…", caught:"Caught!", escaped:"The impostor got away!", impLeft:"The impostor left the game.", wasImp:"was the impostor", theWord:"The word was", guessTitle:"You were caught! Guess the word to steal the win", guessWait:"The impostor is guessing the word…", stole:"guessed the word and steals the win!", missed:"guessed wrong:", nextWord:"Next word", lastWord:"See final scores", joinedLate:"You joined in the middle of a word. You'll play from the next one.", order:"Turn order", startsIn:"Starting in", noVotes:"No votes", votesN:"votes", vote1:"vote", tie:"It's a tie, so nobody was voted out.", ptsHow:"Catch the impostor: +100 each, +50 if you voted for them. Impostor: +200 for escaping, +150 for guessing the word.", sec:"s", eraser:"Eraser", color:"Color", hintLetter:"starts with" },
  km: { imp:"រកអ្នកក្លែងខ្លួន", impSub:"គ្រប់គ្នាដឹងពាក្យសម្ងាត់ លើកលែងតែម្នាក់។ គូររូប ឬប្រាប់តម្រុយ រួចបោះឆ្នោតរកគេ។", mode:"របៀបលេង", draw:"គូររូប", drawSub:"ប្តូរវេនគ្នាគូរលើរូបតែមួយ", talk:"លេងជុំគ្នា", talkSub:"និយាយតម្រុយឲ្យឮៗ", hint:"តម្រុយសម្រាប់អ្នកក្លែងខ្លួន", hcat:"ប្រភេទ", hsimilar:"ពាក្យស្រដៀង", hletter:"ប្រភេទ + អក្សរទីមួយ", words:"ចំនួនពាក្យក្នុងមួយហ្គេម", turnT:"រយៈពេលមួយវេន", need3:"ត្រូវការអ្នកលេងយ៉ាងតិច ៣នាក់។", secret:"ពាក្យសម្ងាត់", youImp:"អ្នកជាអ្នកក្លែងខ្លួន!", yourHint:"តម្រុយរបស់អ្នក", blend:"ធ្វើដូចគេ កុំឲ្យគេចាប់បាន។", findImp:"មានម្នាក់មិនដឹងពាក្យនេះទេ។ រកគេឲ្យឃើញ!", wordN:"ពាក្យ", turnOf:"វេន៖", yourTurn:"វេនអ្នកហើយ!", drawIt:"គូរបន្ថែមលើរូប", sayIt:"និយាយតម្រុយមួយអំពីពាក្យនេះឲ្យឮៗ", listen:"ស្តាប់តម្រុយរបស់គេ", watching:"មើលគេគូរ", done:"រួចរាល់", skipVote:"ទៅបោះឆ្នោតភ្លាម", lap:"ជុំ", vote:"តើនរណាជាអ្នកក្លែងខ្លួន?", voted:"បានបោះឆ្នោតហើយ។ កំពុងរង់ចាំអ្នកផ្សេង…", caught:"ចាប់បានហើយ!", escaped:"អ្នកក្លែងខ្លួនរួចខ្លួនបាត់!", impLeft:"អ្នកក្លែងខ្លួនបានចាកចេញពីហ្គេម។", wasImp:"ជាអ្នកក្លែងខ្លួន", theWord:"ពាក្យនោះគឺ", guessTitle:"អ្នកត្រូវគេចាប់បាន! ទាយពាក្យឲ្យត្រូវដើម្បីដណ្តើមជ័យជម្នះ", guessWait:"អ្នកក្លែងខ្លួនកំពុងទាយពាក្យ…", stole:"ទាយត្រូវ ហើយដណ្តើមបានជ័យជម្នះ!", missed:"ទាយខុស៖", nextWord:"ពាក្យបន្ទាប់", lastWord:"មើលពិន្ទុចុងក្រោយ", joinedLate:"អ្នកចូលពាក់កណ្តាលពាក្យ។ អ្នកនឹងចាប់ផ្តើមលេងនៅពាក្យបន្ទាប់។", order:"លំដាប់វេន", startsIn:"ចាប់ផ្តើមក្នុង", noVotes:"គ្មានសំឡេង", votesN:"សំឡេង", vote1:"សំឡេង", tie:"សំឡេងស្មើគ្នា ដូច្នេះគ្មាននរណាត្រូវបណ្តេញចេញទេ។", ptsHow:"ចាប់អ្នកក្លែងខ្លួនបាន៖ ម្នាក់ៗ +100 ហើយ +50 បើបោះឆ្នោតត្រូវ។ អ្នកក្លែងខ្លួន៖ +200 បើរួចខ្លួន +150 បើទាយពាក្យត្រូវ។", sec:" វិនាទី", eraser:"ជ័រលុប", color:"ពណ៌", hintLetter:"ចាប់ផ្តើមដោយ" }
};

// Fields this game keeps on the room; cleared when the host starts over.
export const RESET = { words: null, ri: null, imp: null, order: null, ti: null, turn: null, tStart: null, phaseAt: null, votes: null, done: null, guess: null, opts: null, res: null };

export function makeImpostor(c) {
  // c gives live access to the shell: room, code, uid, lang, now(), t(), esc(), isHost(), playerRows(), ranked(), bindKicks(), leaveRoom(), netFail(), shuffle(), store, avColor()
  const busy = new Set();
  let timer = null, raf = null;
  let inkCode = null, inkOff = null, strokes = {};
  let cv = null, g = null, cur = null, color = 0, sendT = 0, sendTimer = null;

  const R = () => c.room;
  const cat = () => WORDS.find(x => x.id === R().icat) || WORDS[0];
  const wordEntry = (ri = R().ri) => cat().w[R().words?.[ri]];
  const L = (en, km) => c.lang === "km" ? km : en;
  const wordText = e => e ? L(e[0], e[1]) : "";
  const mode = () => MODES.includes(R().mode) ? R().mode : "draw";
  const hint = () => HINTS.includes(R().hint) ? R().hint : "cat";
  const ts = () => TURNS.includes(R().ts) ? R().ts : 15;
  const wn = () => WORDN.includes(R().wn) ? R().wn : 5;
  const nameOf = id => R().players?.[id]?.name ?? "?";
  const after = (at, fn) => { timer = setTimeout(fn, Math.max(0, at - c.now())); };
  const once = (key, fn) => { if (busy.has(key)) return; busy.add(key); fn(); };
  const write = upd => update(ref(db, `rooms/${c.code}`), upd).catch(c.netFail);

  function hintText() {
    const e = wordEntry(), catName = cat()[c.lang];
    if (hint() === "similar") return L(e[2], e[3]);
    if (hint() === "letter") { const w = wordText(e); return `${catName} · ${c.t("hintLetter")} “${[...w][0]}”`; }
    return catName;
  }

  // ---------- lobby ----------
  function seg(field, values, cur, label) {
    if (!c.isHost()) return `<p class="pill">${c.esc(label(cur))}</p>`;
    return `<div class="seg" style="grid-template-columns:repeat(${Math.min(values.length, 3)},minmax(0,1fr))">${values.map(v => `<button type="button" class="cat ${v === cur ? "on" : ""}" data-f="${field}" data-v="${v}" aria-pressed="${v === cur}">${c.esc(label(v))}</button>`).join("")}</div>`;
  }

  function renderLobby($view) {
    const host = c.isHost(), list = Object.entries(R().players || {}).map(([id, p]) => ({ id, ...p }));
    const online = list.filter(p => p.on !== false).length;
    const mdesc = m => `${c.t(m)}`;
    $view.innerHTML = `
      <div class="card">
        <p class="dim" style="text-align:center">${c.esc(c.t("tellCode"))}</p>
        <div class="bigcode">${c.esc(c.code)}</div>
      </div>
      <div class="card">
        <h2>${c.esc(c.t("mode"))}</h2>
        ${host ? `<div class="modes">${MODES.map(m => `<button type="button" class="cat mode ${m === mode() ? "on" : ""}" data-f="mode" data-v="${m}" aria-pressed="${m === mode()}"><b>${c.esc(c.t(m))}</b><small>${c.esc(c.t(m + "Sub"))}</small></button>`).join("")}</div>`
               : `<p class="cat on mode" style="cursor:default"><b>${c.esc(c.t(mode()))}</b><small>${c.esc(c.t(mode() + "Sub"))}</small></p>`}
        <h2>${c.esc(c.t("category"))}</h2>
        ${host ? `<div class="cats">${WORDS.map(w => `<button type="button" class="cat ${w.id === cat().id ? "on" : ""}" data-f="icat" data-v="${w.id}" aria-pressed="${w.id === cat().id}">${c.esc(w[c.lang])}</button>`).join("")}</div>`
               : `<p class="pill">${c.esc(cat()[c.lang])}</p>`}
        <h2>${c.esc(c.t("hint"))}</h2>
        ${seg("hint", HINTS, hint(), v => c.t("h" + v))}
        <h2>${c.esc(c.t("words"))}</h2>
        ${seg("wn", WORDN, wn(), v => String(v))}
        <h2>${c.esc(c.t("turnT"))}</h2>
        ${seg("ts", TURNS, ts(), v => `${v}${c.t("sec")}`)}
        <p class="dim small">${c.esc(c.t("ptsHow"))}</p>
      </div>
      <div class="card">
        <h2>${c.esc(c.t("players"))} <span class="dim">${list.length}/8</span></h2>
        ${c.playerRows(list, { kickable: host })}
        ${host ? (online < MIN ? `<p class="dim">${c.esc(c.t("need3"))}</p>` : "") + `<button class="btn" id="startg" type="button" ${online < MIN ? "disabled" : ""}>${c.esc(c.t("start"))}</button>` : `<p class="dim">${c.esc(c.t("waitHost"))}</p>`}
      </div>
      <button class="btn ghost" id="lv" type="button">${c.esc(c.t(host ? "closeRoom" : "leave"))}</button>`;
    if (host) {
      $view.querySelectorAll("[data-f]").forEach(b => b.onclick = () => {
        const f = b.dataset.f, v = ["wn", "ts"].includes(f) ? +b.dataset.v : b.dataset.v;
        write({ [f]: v });
      });
      document.getElementById("startg").onclick = start;
    }
    c.bindKicks();
    document.getElementById("lv").onclick = c.leaveRoom;
  }

  // ---------- game screens ----------
  function head() {
    const r = R();
    return `<div class="qhead"><span>${c.esc(c.t("wordN"))} ${r.ri + 1}/${r.words.length}</span><span class="pill">${c.esc(cat()[c.lang])}</span></div>`;
  }
  function roleChip() {
    const r = R();
    if (!r.order?.includes(c.uid)) return `<div class="role late">${c.esc(c.t("joinedLate"))}</div>`;
    if (r.imp === c.uid) return `<div class="role imp"><span>${c.esc(c.t("yourHint"))}</span><b>${c.esc(hintText())}</b></div>`;
    return `<div class="role"><span>${c.esc(c.t("secret"))}</span><b>${c.esc(wordText(wordEntry()))}</b></div>`;
  }
  function orderRow() {
    const r = R();
    return `<div class="order" aria-label="${c.esc(c.t("order"))}">${r.order.map((id, i) => `<span class="chip ${id === r.turn ? "now" : ""} ${r.players?.[id]?.on === false || !r.players?.[id] ? "gone" : ""}"><i style="background:${c.avColor(id)}">${c.esc([...String(nameOf(id))][0] || "?")}</i>${c.esc(nameOf(id))}</span>`).join("")}</div>`;
  }
  const timerBar = (start, dur) => `<div class="timer" aria-hidden="true"><i id="ibar" data-s="${start || 0}" data-d="${dur}"></i></div>`;

  // Signature of what's on screen, so frequent room updates don't rebuild the board mid-stroke.
  function sig() {
    const r = R();
    return JSON.stringify([c.lang, r.status, r.ri, r.ti, r.turn, r.tStart, r.phaseAt, r.res, r.opts, r.votes?.[r.ri], r.guess?.[r.ri], r.scores, r.host,
      Object.entries(r.players || {}).map(([id, p]) => [id, p.name, p.on])]);
  }

  function render($view) {
    const s = sig();
    if ($view.dataset.sig === s && $view.querySelector(".imp-screen")) return;
    $view.dataset.sig = s;
    const r = R();
    if (!wordEntry()) { $view.innerHTML = ""; return; }
    const html = { i_word: scrWord, i_turns: scrTurns, i_vote: scrVote, i_guess: scrGuess, i_result: scrResult }[r.status];
    if (!html) return;
    $view.innerHTML = `<div class="imp-screen">${html()}</div>`;
    bind($view);
    mountBoard();
    startTick();
  }

  function scrWord() {
    const r = R(), inGame = r.order.includes(c.uid), imp = r.imp === c.uid;
    return `${head()}
      ${!inGame ? `<div class="role late">${c.esc(c.t("joinedLate"))}</div>` :
        imp ? `<div class="reveal imp pop"><span>${c.esc(c.t("youImp"))}</span><small>${c.esc(c.t("yourHint"))}</small><b>${c.esc(hintText())}</b><p>${c.esc(c.t("blend"))}</p></div>`
            : `<div class="reveal pop"><span>${c.esc(c.t("secret"))}</span><b>${c.esc(wordText(wordEntry()))}</b><p>${c.esc(c.t("findImp"))}</p></div>`}
      <p class="dim" style="text-align:center">${c.esc(c.t(mode()))} · ${c.esc(c.t("startsIn"))} <span id="icd"></span></p>
      ${timerBar(r.phaseAt, WORD_MS)}
      <div class="card"><h2>${c.esc(c.t("order"))}</h2>${orderRow()}</div>`;
  }

  function scrTurns() {
    const r = R(), mine = r.turn === c.uid, lap = Math.floor(r.ti / r.order.length) + 1, draw = mode() === "draw";
    return `${head()}
      ${roleChip()}
      <div class="turn ${mine ? "mine" : ""}">
        ${mine ? `<b>${c.esc(c.t("yourTurn"))}</b><span>${c.esc(c.t(draw ? "drawIt" : "sayIt"))}</span>`
               : `<b>${c.esc(c.t("turnOf"))} ${c.esc(nameOf(r.turn))}</b><span>${c.esc(c.t(draw ? "watching" : "listen"))}</span>`}
        <small class="dim">${c.esc(c.t("lap"))} ${lap}/${LAPS}</small>
      </div>
      ${timerBar(r.tStart, ts() * 1000)}
      ${draw ? `<div class="board-wrap" id="bw"></div>
        ${mine ? `<div class="palette" role="group" aria-label="${c.esc(c.t("color"))}">${COLORS.map((col, i) => `<button type="button" class="sw ${i === color ? "on" : ""}" data-col="${i}" style="background:${col}" aria-label="${c.esc(c.t("color"))} ${i + 1}" aria-pressed="${i === color}"></button>`).join("")}<button type="button" class="sw er ${color === ERASER ? "on" : ""}" data-col="${ERASER}" aria-label="${c.esc(c.t("eraser"))}" aria-pressed="${color === ERASER}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l8-8 6 6-5 5H8z" fill="#ffc6c0"/><path d="M12 8l6 6" stroke="#2b1408" stroke-width="1.5"/><path d="M4 20h16" stroke="#2b1408" stroke-width="1.5"/></svg></button></div>` : ""}`
             : ""}
      ${mine ? `<button class="btn" id="dn" type="button">${c.esc(c.t("done"))}</button>` : ""}
      <div class="card"><h2>${c.esc(c.t("order"))}</h2>${orderRow()}</div>
      ${c.isHost() ? `<button class="btn ghost" id="sk" type="button">${c.esc(c.t("skipVote"))}</button>` : ""}`;
  }

  function scrVote() {
    const r = R(), myVote = r.votes?.[r.ri]?.[c.uid], inGame = r.order.includes(c.uid);
    const cands = r.order.filter(id => id !== c.uid && r.players?.[id]);
    const n = Object.keys(r.votes?.[r.ri] || {}).length;
    return `${head()}
      ${roleChip()}
      <h1 class="pop">${c.esc(c.t("vote"))}</h1>
      ${timerBar(r.phaseAt, VOTE_MS)}
      ${mode() === "draw" ? `<div class="board-wrap small" id="bw"></div>` : ""}
      ${inGame ? `<div class="votes">${cands.map(id => `<button type="button" class="vbtn ${myVote === id ? "on" : ""}" data-vote="${c.esc(id)}" ${myVote ? "disabled" : ""}><i style="background:${c.avColor(id)}">${c.esc([...String(nameOf(id))][0] || "?")}</i>${c.esc(nameOf(id))}</button>`).join("")}</div>` : ""}
      ${myVote ? `<div class="banner wait">${c.esc(c.t("voted"))} ${n}/${r.order.length}</div>` : ""}`;
  }

  function scrGuess() {
    const r = R(), imp = r.imp === c.uid;
    if (!imp) return `${head()}${roleChip()}<div class="banner ok pop">${c.esc(c.t("caught"))} ${c.esc(nameOf(r.imp))} ${c.esc(c.t("wasImp"))}</div>
      <div class="banner wait">${c.esc(c.t("guessWait"))}</div>${timerBar(r.phaseAt, GUESS_MS)}`;
    return `${head()}<h1 class="pop">${c.esc(c.t("guessTitle"))}</h1>${timerBar(r.phaseAt, GUESS_MS)}
      <div class="votes">${(r.opts || []).map(i => `<button type="button" class="vbtn" data-guess="${i}">${c.esc(wordText(cat().w[i]))}</button>`).join("")}</div>`;
  }

  function scrResult() {
    const r = R(), res = r.res || {}, e = wordEntry(), last = r.ri + 1 >= r.words.length;
    const tally = {}; Object.values(r.votes?.[r.ri] || {}).forEach(v => tally[v] = (tally[v] || 0) + 1);
    const g = r.guess?.[r.ri];
    let banner, cls;
    if (res.left) { banner = c.t("impLeft"); cls = "wait"; }
    else if (!res.caught) { banner = c.t("escaped"); cls = "no"; }
    else if (res.guessed) { banner = `${nameOf(r.imp)} ${c.t("stole")}`; cls = "no"; }
    else { banner = c.t("caught"); cls = "ok"; }
    const myGain = r.scores?.[c.uid]?.g || 0;
    return `${head()}
      <div class="banner ${cls} pop">${c.esc(banner)}${myGain ? ` +${myGain}` : ""}</div>
      <div class="card result">
        <p><b>${c.esc(nameOf(r.imp))}</b> ${c.esc(c.t("wasImp"))}</p>
        <p>${c.esc(c.t("theWord"))} <b>${c.esc(wordText(e))}</b></p>
        ${res.caught && g != null && !res.guessed ? `<p class="dim">${c.esc(nameOf(r.imp))} ${c.esc(c.t("missed"))} ${c.esc(wordText(cat().w[g]))}</p>` : ""}
        ${!res.caught && !res.left && !res.top && Object.keys(tally).length ? `<p class="dim">${c.esc(c.t("tie"))}</p>` : ""}
        <ul class="tally">${r.order.filter(id => r.players?.[id]).map(id => `<li class="${id === r.imp ? "is-imp" : ""}"><span>${c.esc(nameOf(id))}</span><span class="dim">${tally[id] ? `${tally[id]} ${c.esc(c.t(tally[id] === 1 ? "vote1" : "votesN"))}` : "·"}</span></li>`).join("")}</ul>
      </div>
      ${mode() === "draw" ? `<div class="board-wrap small" id="bw"></div>` : ""}
      <div class="card"><h2>${c.esc(c.t("board"))}</h2>${c.playerRows(c.ranked(), { scores: true })}</div>
      ${c.isHost() ? `<button class="btn" id="nx" type="button">${c.esc(c.t(last ? "lastWord" : "nextWord"))}</button>` : `<p class="dim" style="text-align:center">${c.esc(c.t("waitNext"))}</p>`}`;
  }

  function bind($view) {
    const r = R();
    $view.querySelectorAll("[data-col]").forEach(b => b.onclick = () => {
      color = +b.dataset.col;
      $view.querySelectorAll("[data-col]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    });
    const dn = document.getElementById("dn");
    if (dn) dn.onclick = () => { dn.disabled = true; set(ref(db, `rooms/${c.code}/done/${r.ri}_${r.ti}/${c.uid}`), true).catch(c.netFail); };
    const sk = document.getElementById("sk"); if (sk) sk.onclick = () => once(`sk${r.ri}`, startVote);
    $view.querySelectorAll("[data-vote]").forEach(b => b.onclick = () => {
      if (R().votes?.[R().ri]?.[c.uid]) return;
      $view.querySelectorAll("[data-vote]").forEach(x => x.disabled = true); b.classList.add("on");
      set(ref(db, `rooms/${c.code}/votes/${r.ri}/${c.uid}`), b.dataset.vote).catch(c.netFail);
    });
    $view.querySelectorAll("[data-guess]").forEach(b => b.onclick = () => {
      $view.querySelectorAll("[data-guess]").forEach(x => x.disabled = true); b.classList.add("on");
      set(ref(db, `rooms/${c.code}/guess/${r.ri}`), +b.dataset.guess).catch(c.netFail);
    });
    const nx = document.getElementById("nx"); if (nx) nx.onclick = () => once(`nx${r.ri}`, nextRound);
  }

  function startTick() {
    cancelAnimationFrame(raf);
    const loop = () => {
      const bar = document.getElementById("ibar");
      if (!bar) return;
      const s = +bar.dataset.s || c.now(), d = +bar.dataset.d, left = Math.max(0, d - (c.now() - s));
      bar.style.transform = `scaleX(${left / d})`;
      const cd = document.getElementById("icd"); if (cd) cd.textContent = Math.ceil(left / 1000);
      if (cv) cv.classList.toggle("live", canDraw());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // ---------- shared drawing board ----------
  function canDraw() {
    const r = R();
    return !!r && r.status === "i_turns" && mode() === "draw" && r.turn === c.uid && c.now() < (r.tStart || 0) + ts() * 1000;
  }
  function board() {
    if (cv) return cv;
    cv = document.createElement("canvas");
    cv.className = "board";
    cv.setAttribute("role", "img");
    g = cv.getContext("2d");
    const pt = e => { const b = cv.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * 1000), Math.round((e.clientY - b.top) / b.height * 1000)].map(v => Math.max(0, Math.min(1000, v))); };
    cv.addEventListener("pointerdown", e => {
      if (!canDraw()) return;
      e.preventDefault();
      cv.setPointerCapture?.(e.pointerId);
      cur = { key: push(ref(db, `ink/${c.code}`)).key, c: color, pts: [pt(e)] };
      redraw(); send(true);
    });
    cv.addEventListener("pointermove", e => {
      if (!cur) return;
      e.preventDefault();
      const p = pt(e), q = cur.pts[cur.pts.length - 1];
      if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 6) return;
      if (cur.pts.length >= 600) { finish(); return; }
      cur.pts.push(p);
      line(cur.c, [q, p]);
      send(false);
    });
    const finish = () => { if (!cur) return; send(true); cur = null; };
    cv.addEventListener("pointerup", finish);
    cv.addEventListener("pointercancel", finish);
    cv.addEventListener("lostpointercapture", finish);
    addEventListener("resize", () => size());
    return cv;
  }
  function send(now) {
    const s = cur; if (!s) return;
    const go = () => {
      clearTimeout(sendTimer); sendTimer = null; sendT = Date.now();
      set(ref(db, `ink/${c.code}/${s.key}`), { u: c.uid, c: s.c, p: s.pts.map(p => p.join(",")).join(" ") }).catch(() => {});
    };
    if (now || Date.now() - sendT > 90) go();
    else if (!sendTimer) sendTimer = setTimeout(go, 90);
  }
  function mountBoard() {
    const bw = document.getElementById("bw");
    if (!bw) return;
    bw.appendChild(board());
    size();
  }
  function size() {
    if (!cv || !cv.isConnected) return;
    const px = Math.round(cv.clientWidth * (devicePixelRatio || 1));
    if (px && cv.width !== px) { cv.width = cv.height = px; }
    redraw();
  }
  const widthOf = col => (col === ERASER ? 48 : 10) * cv.width / 1000;
  function line(col, pts) {
    if (!g || !cv.width) return;
    const k = cv.width / 1000;
    g.strokeStyle = g.fillStyle = col === ERASER ? "#ffffff" : COLORS[col] || COLORS[0];
    g.lineWidth = widthOf(col); g.lineCap = g.lineJoin = "round";
    if (pts.length === 1) { g.beginPath(); g.arc(pts[0][0] * k, pts[0][1] * k, g.lineWidth / 2, 0, 7); g.fill(); return; }
    g.beginPath(); g.moveTo(pts[0][0] * k, pts[0][1] * k);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * k, pts[i][1] * k);
    g.stroke();
  }
  function redraw() {
    if (!g || !cv.width) return;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, cv.width, cv.height);
    const keys = Object.keys(strokes); if (cur && !strokes[cur.key]) keys.push(cur.key);
    keys.sort().forEach(k => {
      if (cur && k === cur.key) return line(cur.c, cur.pts);
      const s = strokes[k]; if (!s || typeof s.p !== "string") return;
      line(s.c, s.p.split(" ").map(p => p.split(",").map(Number)));
    });
  }
  function watchInk() {
    if (inkCode === c.code) return;
    unwatchInk();
    inkCode = c.code;
    inkOff = onValue(ref(db, `ink/${inkCode}`), s => { strokes = s.val() || {}; redraw(); }, () => {});
  }
  function unwatchInk() { inkOff?.(); inkOff = null; inkCode = null; strokes = {}; cur = null; redraw(); }

  // ---------- host: running the game ----------
  function start() {
    const r = R();
    const online = Object.entries(r.players || {}).filter(([, p]) => p.on !== false);
    if (online.length < MIN) return;
    const cw = cat().w, n = wn(), key = `impUsed_${cat().id}`;
    let used = []; try { used = JSON.parse(c.store.get(key) || "[]"); } catch {}
    let pool = cw.map((_, i) => i).filter(i => !used.includes(i));
    if (pool.length < n) { used = []; pool = cw.map((_, i) => i); }
    const words = c.shuffle(pool).slice(0, n);
    c.store.set(key, JSON.stringify([...used, ...words]));
    const scores = {}; Object.keys(r.players || {}).forEach(id => scores[id] = { s: 0, g: 0 });
    busy.clear();
    startRound(0, { words, scores, votes: null, done: null, guess: null });
  }

  function startRound(ri, extra = {}) {
    const r = R();
    const ids = Object.entries(r.players || {}).filter(([, p]) => p.on !== false).map(([id]) => id);
    if (ids.length < MIN) return write({ status: "end" });
    let choices = ids.filter(id => id !== r.imp); if (!choices.length || ri === 0) choices = ids;
    const imp = choices[Math.floor(Math.random() * choices.length)];
    const order = c.shuffle([...ids]);
    if (order[0] === imp) [order[0], order[1]] = [order[1], order[0]];   // the impostor never goes first
    remove(ref(db, `ink/${c.code}`)).catch(() => {});
    write({ ...extra, status: "i_word", ri, imp, order, ti: 0, turn: null, tStart: null, res: null, opts: null, phaseAt: serverTimestamp() });
  }

  function beginTurns() {
    const r = R();
    write({ status: "i_turns", ti: 0, turn: r.order[0], tStart: serverTimestamp() });
  }

  function nextTurn() {
    const r = R(), ti = r.ti + 1;
    if (ti >= r.order.length * LAPS) return startVote();
    write({ ti, turn: r.order[ti % r.order.length], tStart: serverTimestamp() });
  }

  function startVote() {
    if (R().status !== "i_turns") return;
    write({ status: "i_vote", turn: null, phaseAt: serverTimestamp() });
  }

  function tally() {
    const r = R(), counts = {};
    Object.values(r.votes?.[r.ri] || {}).forEach(v => counts[v] = (counts[v] || 0) + 1);
    const max = Math.max(0, ...Object.values(counts));
    const tops = Object.keys(counts).filter(id => counts[id] === max);
    const top = max > 0 && tops.length === 1 ? tops[0] : null;
    if (top && top === r.imp) {
      const cw = cat().w, real = r.words[r.ri];
      const others = c.shuffle(cw.map((_, i) => i).filter(i => i !== real)).slice(0, 7);
      return write({ status: "i_guess", opts: c.shuffle([real, ...others]), phaseAt: serverTimestamp(), res: { top } });
    }
    finish({ top, caught: false });
  }

  function finish(res) {
    const r = R(), votes = r.votes?.[r.ri] || {}, impHere = !!r.players?.[r.imp];
    if (res.caught) res.guessed = r.guess?.[r.ri] === r.words[r.ri];
    const upd = {};
    for (const id of Object.keys(r.players || {})) {
      let g = 0;
      const crew = id !== r.imp && r.order.includes(id);
      if (crew && votes[id] === r.imp) g += PTS.voteRight;
      if (crew && res.caught && !res.guessed) g += PTS.crewWin;
      if (id === r.imp && impHere && !res.caught && !res.left) g += PTS.escape;
      if (id === r.imp && res.caught && res.guessed) g += PTS.guess;
      upd[`scores/${id}`] = { s: (r.scores?.[id]?.s || 0) + g, g };
    }
    write({ ...upd, status: "i_result", res: { top: res.top || null, caught: !!res.caught, guessed: !!res.guessed, left: !!res.left }, phaseAt: serverTimestamp() });
  }

  function nextRound() {
    const r = R();
    if (r.status !== "i_result") return;
    if (r.ri + 1 >= r.words.length) return write({ status: "end" });
    startRound(r.ri + 1);
  }

  // The host's phone runs the clock for every phase.
  function duties() {
    clearTimeout(timer);
    const r = R();
    if (!c.isHost() || !r || !/^i_/.test(r.status)) return;
    const here = id => r.players?.[id] && r.players[id].on !== false;
    const key = `${r.status}${r.ri}_${r.ti}`;
    if (["i_turns", "i_vote"].includes(r.status) && !r.players?.[r.imp]) return once(`left${r.ri}`, () => finish({ left: true }));
    if (r.status === "i_word") after((r.phaseAt || c.now()) + WORD_MS, () => once(key, beginTurns));
    else if (r.status === "i_turns") {
      if (r.done?.[`${r.ri}_${r.ti}`]?.[r.turn] || !here(r.turn)) return once(key, nextTurn);
      after((r.tStart || c.now()) + ts() * 1000 + 300, () => once(key, nextTurn));
    } else if (r.status === "i_vote") {
      const v = r.votes?.[r.ri] || {}, voters = r.order.filter(here);
      if (voters.length && voters.every(id => v[id])) return once(key, tally);
      after((r.phaseAt || c.now()) + VOTE_MS + 300, () => once(key, tally));
    } else if (r.status === "i_guess") {
      if (r.guess?.[r.ri] != null || !here(r.imp)) return once(key, () => finish({ top: r.imp, caught: true }));
      after((r.phaseAt || c.now()) + GUESS_MS + 300, () => once(key, () => finish({ top: r.imp, caught: true })));
    }
  }

  return {
    renderLobby, render, duties, start,
    sync() { if (R()?.game === "impostor") watchInk(); else unwatchInk(); },
    exit() { clearTimeout(timer); cancelAnimationFrame(raf); unwatchInk(); busy.clear(); },
    clearInk: code => remove(ref(db, `ink/${code}`)).catch(() => {}),
  };
}
