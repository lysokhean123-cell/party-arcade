import { auth, db, configured } from "./fb.js";
import { signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { ref, get, set, update, remove, onValue, serverTimestamp, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { makeImpostor, T as IMP_T, RESET as IMP_RESET } from "./impostor.js";
import { makeTT, T as TT_T, RESET as TT_RESET } from "./tt.js";
import { makeWYR, T as WYR_T, RESET as WYR_RESET } from "./wyr.js";
import { makeSame, T as SAME_T, RESET as SAME_RESET } from "./same.js";

const COUNTS = [5, 10, 15, 20];    // questions per round the host can pick
const TIMES = [15, 30, 45, 60];    // seconds per question the host can pick
const nQ = () => COUNTS.includes(room?.n) ? room.n : 15;
const secs = () => TIMES.includes(room?.secs) ? room.secs : 15;
const DURf = () => secs() * 1000;
const REVEAL = 8000;      // ms on the answer screen before the next question
const MAX = 8;            // players per room

const T = {
  en: { arcade:"Party Arcade", foot:"Made for game night. Everyone plays on their own phone.", pick:"Pick a game", trivia:"Trivia", triviaSub:"Easy and hard questions mixed · hard ones score double · faster answers score more", soon:"Coming soon", moreGames:"Game", yourName:"Your name", host:"Host a room", join:"Join", code:"Room code", orJoin:"Or join a friend's room", needName:"Type your name first", needCode:"Type the 4-letter room code", noRoom:"No room with that code", full:"This room is full (8 players)", kickedMsg:"You were removed from this room.", closed:"This room was closed.", back:"Back to arcade", tellCode:"Friends join with this code", players:"Players", category:"Category", start:"Start game", best:"Best with 2 to 8 players", waitHost:"Waiting for the host to pick a category and start…", you:"you", kick:"Kick", q:"Question", locked:"Answer locked in. Waiting for the others…", correct:"Correct!", wrong:"Not this time", late:"Time's up", next:"Next question", results:"See final scores", final:"Final scores", again:"Play again", leave:"Leave room", closeRoom:"Close room", answer:"Answer", board:"Leaderboard", nextIn:"Next in", hostTag:"host", connecting:"Connecting…", setup:"The game isn't connected yet. Add your Firebase settings to config.js.", wins:"wins!", pts:"pts", away:"away", netErr:"Couldn't reach the game server. Check your connection and try again.", waitNext:"Waiting for the host…", shut:"New rooms are paused right now. Try again later.", timeQ:"Time per question", hard:"Hard · 2× points", howMany:"Number of questions", sec:"s", leaveBtn:"Leave", leaveQ:"Leave this game?", leaveSub:"The game goes on without you, and you drop off the scoreboard.", leaveSubHost:"The game goes on without you. {name} becomes the host and their phone runs the game.", stay:"Stay", leaveYes:"Leave game", nowHost:"You're the host now. Keep this page open so the game keeps going.", fewLeft:"Not enough players left, so the game ended." },
  km: { arcade:"ហ្គេមជុំគ្នា", foot:"សម្រាប់រាត្រីលេងហ្គេម។ ម្នាក់ៗលេងលើទូរស័ព្ទរៀងៗខ្លួន។", pick:"ជ្រើសរើសហ្គេម", trivia:"សំណួរចំណេះដឹង", triviaSub:"សំណួរងាយ និងពិបាកលាយគ្នា · សំណួរពិបាកបានពិន្ទុ២ដង · ឆ្លើយលឿនបានពិន្ទុច្រើន", soon:"ឆាប់ៗនេះ", moreGames:"ហ្គេមទី", yourName:"ឈ្មោះរបស់អ្នក", host:"បង្កើតបន្ទប់", join:"ចូលលេង", code:"លេខកូដបន្ទប់", orJoin:"ឬចូលបន្ទប់របស់មិត្តភក្តិ", needName:"សូមវាយឈ្មោះរបស់អ្នកជាមុនសិន", needCode:"សូមវាយលេខកូដបន្ទប់ ៤តួ", noRoom:"រកមិនឃើញបន្ទប់នេះទេ", full:"បន្ទប់ពេញហើយ (៨នាក់)", kickedMsg:"អ្នកត្រូវបានដកចេញពីបន្ទប់នេះ។", closed:"បន្ទប់នេះត្រូវបានបិទ។", back:"ត្រឡប់ទៅទំព័រដើម", tellCode:"មិត្តភក្តិចូលលេងដោយប្រើលេខកូដនេះ", players:"អ្នកលេង", category:"ប្រភេទសំណួរ", start:"ចាប់ផ្តើមហ្គេម", best:"ល្អបំផុតសម្រាប់អ្នកលេង ២ ដល់ ៨នាក់", waitHost:"កំពុងរង់ចាំម្ចាស់បន្ទប់ជ្រើសប្រភេទ និងចាប់ផ្តើម…", you:"អ្នក", kick:"ដកចេញ", q:"សំណួរ", locked:"បានឆ្លើយរួចហើយ។ កំពុងរង់ចាំអ្នកផ្សេង…", correct:"ត្រឹមត្រូវ!", wrong:"មិនត្រូវទេ", late:"អស់ម៉ោង", next:"សំណួរបន្ទាប់", results:"មើលពិន្ទុចុងក្រោយ", final:"ពិន្ទុចុងក្រោយ", again:"លេងម្តងទៀត", leave:"ចាកចេញពីបន្ទប់", closeRoom:"បិទបន្ទប់", answer:"ចម្លើយ", board:"តារាងពិន្ទុ", nextIn:"បន្ទាប់ក្នុង", hostTag:"ម្ចាស់", connecting:"កំពុងភ្ជាប់…", setup:"ហ្គេមមិនទាន់ភ្ជាប់នៅឡើយ។ សូមបញ្ចូលការកំណត់ Firebase ក្នុង config.js។", wins:"ឈ្នះ!", pts:"ពិន្ទុ", away:"អវត្តមាន", netErr:"មិនអាចភ្ជាប់ទៅម៉ាស៊ីនហ្គេមបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយសាកម្តងទៀត។", waitNext:"កំពុងរង់ចាំម្ចាស់បន្ទប់…", shut:"ការបង្កើតបន្ទប់ថ្មីត្រូវបានផ្អាកបណ្តោះអាសន្ន។ សូមសាកម្តងទៀតពេលក្រោយ។", timeQ:"រយៈពេលសម្រាប់សំណួរនីមួយៗ", hard:"ពិបាក · ពិន្ទុ ២ដង", howMany:"ចំនួនសំណួរ", sec:" វិនាទី", leaveBtn:"ចាកចេញ", leaveQ:"ចាកចេញពីហ្គេមនេះមែនទេ?", leaveSub:"ហ្គេមនឹងបន្តដោយគ្មានអ្នក ហើយឈ្មោះអ្នកនឹងត្រូវដកចេញពីតារាងពិន្ទុ។", leaveSubHost:"ហ្គេមនឹងបន្តដោយគ្មានអ្នក។ {name} នឹងក្លាយជាម្ចាស់បន្ទប់ ហើយទូរស័ព្ទរបស់គេនឹងគ្រប់គ្រងហ្គេម។", stay:"នៅបន្ត", leaveYes:"ចាកចេញពីហ្គេម", nowHost:"ឥឡូវអ្នកជាម្ចាស់បន្ទប់ហើយ។ សូមបើកទំព័រនេះទុក ដើម្បីឲ្យហ្គេមបន្ត។", fewLeft:"អ្នកលេងនៅសល់មិនគ្រប់ ដូច្នេះហ្គេមបានបញ្ចប់។" }
};

Object.assign(T.en, IMP_T.en, TT_T.en, WYR_T.en); Object.assign(T.km, IMP_T.km, TT_T.km, WYR_T.km);
Object.assign(T.en, SAME_T.en); Object.assign(T.km, SAME_T.km);

const ICON = {
  general:'<circle cx="12" cy="12" r="9" fill="#ffc23d"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14" stroke="#2b1408" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="12" cy="17" r="1.2" fill="#2b1408"/>',
  countries:'<path d="M5 3v18" stroke="#fff6e8" stroke-width="2" stroke-linecap="round"/><path d="M6 4h13l-3 4 3 4H6z" fill="#e8433a"/>',
  science:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3" fill="#2f7de1" stroke="#fff6e8" stroke-width="1.5" stroke-linejoin="round"/>',
  movies:'<rect x="3" y="6" width="18" height="14" rx="2" fill="#2f7de1"/><path d="M3 6l4-3h4L7 6zm8 0l4-3h4l-4 3z" fill="#fff6e8"/>',
  music:'<path d="M9 18V5l11-2v13" stroke="#fff6e8" stroke-width="2" fill="none"/><circle cx="6.5" cy="18" r="3" fill="#f2b91e"/><circle cx="17.5" cy="16" r="3" fill="#f2b91e"/>',
  sports:'<circle cx="12" cy="12" r="9" fill="#fff6e8"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z" fill="#2b1408"/>',
  food:'<path d="M3 11h18a9 9 0 0 1-18 0z" fill="#e8433a"/><path d="M8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4" stroke="#fff6e8" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  animals:'<ellipse cx="12" cy="16" rx="5" ry="4" fill="#2fa86a"/><circle cx="6" cy="10" r="2.2" fill="#2fa86a"/><circle cx="18" cy="10" r="2.2" fill="#2fa86a"/><circle cx="9.5" cy="6" r="2.2" fill="#2fa86a"/><circle cx="14.5" cy="6" r="2.2" fill="#2fa86a"/>',
  history:'<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z" fill="#d9c3a8"/><path d="M9 8h7M9 12h7M9 16h4" stroke="#2b1408" stroke-width="1.6" stroke-linecap="round"/>',
  cambodia:'<path d="M12 2l1.6 4h-3.2zM9 8h6l1 4H8zM6 13h12l1 3H5zM3 17h18v4H3z" fill="#ffc23d"/>'
};
const SHAPES = ['<path d="M12 3l10 18H2z" fill="#fff"/>','<path d="M12 2l10 10-10 10L2 12z" fill="#fff"/>','<circle cx="12" cy="12" r="10" fill="#2b1408"/>','<rect x="3" y="3" width="18" height="18" rx="2" fill="#fff"/>'];
const AV = ["#ffc23d","#ff8a7a","#7fb8ff","#7ee0a8","#f2b91e","#ffb3d9","#c9a2ff","#9fe7ff"];

const $view = document.getElementById("view");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const store = { get(k){ try { return localStorage.getItem(k); } catch { return null; } }, set(k,v){ try { v==null ? localStorage.removeItem(k) : localStorage.setItem(k,v); } catch {} } };

let lang = store.get("lang") === "km" ? "km" : "en";
let uid = null, offset = 0, code = null, room = null, unsub = null, screen = "hub", err = "";
let hostTimer = null, tick = null, busyKey = "", game = "trivia", lastCount = 0, lastHost = null, toastT = null;
const t = k => T[lang][k] ?? T.en[k];
const now = () => Date.now() + offset;
const pick = (pair) => Array.isArray(pair) ? (lang === "km" ? pair[1] : pair[0]) : pair;

// ---------- language ----------
function applyLang() {
  document.documentElement.lang = lang;
  document.body.classList.toggle("km", lang === "km");
  document.querySelectorAll("[data-lang]").forEach(b => b.classList.toggle("on", b.dataset.lang === lang));
  document.querySelectorAll("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
}
document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => {
  lang = b.dataset.lang; store.set("lang", lang); applyLang(); render();
  if (code && uid && room?.players?.[uid]) update(ref(db, `rooms/${code}/players/${uid}`), { lang }).catch(() => {});
}));
document.getElementById("home").addEventListener("click", () => { if (!code) { screen = "hub"; render(); } });

// ---------- screens ----------
const $leave = document.getElementById("leaveplay"), $dlg = document.getElementById("lvdlg"), $toast = document.getElementById("toast");
const inPlay = () => screen === "room" && !!room && !["lobby", "end"].includes(room.status);

function render() {
  applyLang();
  $leave.hidden = !inPlay();
  document.body.classList.toggle("inplay", inPlay());
  if (!inPlay() && $dlg.open) $dlg.close();
  if (screen !== "room") delete $view.dataset.sig;
  if (!configured) { $view.innerHTML = `<div class="card"><p>${esc(t("setup"))}</p></div>`; return; }
  if (screen === "hub") return renderHub();
  if (screen === "start") return renderStart();
  if (screen === "kicked" || screen === "closed") return renderGone();
  if (screen === "room") return renderRoom();
}

function renderHub() {
  $view.innerHTML = `
    <h1>${esc(t("pick"))}</h1>
    <div class="booths">
      <button class="booth live" id="go-trivia" type="button">
        <svg class="art" viewBox="0 0 120 90" aria-hidden="true">
          <rect x="4" y="8" width="52" height="36" rx="8" fill="#e8433a"/><path d="M30 18l10 18H20z" fill="#fff"/>
          <rect x="64" y="8" width="52" height="36" rx="8" fill="#2f7de1"/><path d="M90 15l11 11-11 11-11-11z" fill="#fff"/>
          <rect x="4" y="50" width="52" height="36" rx="8" fill="#2b1408"/><circle cx="30" cy="68" r="10" fill="#ffc23d"/>
          <rect x="64" y="50" width="52" height="36" rx="8" fill="#2fa86a"/><rect x="80" y="58" width="20" height="20" rx="2" fill="#fff"/>
        </svg>
        <b>${esc(t("trivia"))}</b><small>${esc(t("triviaSub"))}</small>
      </button>
      <button class="booth live imp" id="go-imp" type="button">
        <svg class="art" viewBox="0 0 120 90" aria-hidden="true">
          <circle cx="22" cy="46" r="16" fill="#7fb8ff"/><circle cx="60" cy="40" r="20" fill="#2b1408"/><circle cx="98" cy="46" r="16" fill="#7ee0a8"/>
          <path d="M46 37h28" stroke="#fff6e8" stroke-width="5" stroke-linecap="round"/><circle cx="52" cy="37" r="3" fill="#2b1408"/><circle cx="68" cy="37" r="3" fill="#2b1408"/>
          <text x="60" y="53" text-anchor="middle" font-size="16" font-weight="800" fill="#ffc23d">?</text>
          <circle cx="17" cy="43" r="2.5" fill="#2b1408"/><circle cx="27" cy="43" r="2.5" fill="#2b1408"/><circle cx="93" cy="43" r="2.5" fill="#2b1408"/><circle cx="103" cy="43" r="2.5" fill="#2b1408"/>
          <path d="M18 51q4 4 8 0M94 51q4 4 8 0" stroke="#2b1408" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>
        <b>${esc(t("imp"))}</b><small>${esc(t("impSub"))}</small>
      </button>
      <button class="booth live tt" id="go-tt" type="button">
        <svg class="art" viewBox="0 0 120 90" aria-hidden="true">
          <rect x="6" y="8" width="70" height="20" rx="8" fill="#fff6e8"/><path d="M14 18l5 5 9-10" stroke="#2fa86a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="36" y="15" width="32" height="5" rx="2.5" fill="#d9c3a8"/>
          <rect x="22" y="35" width="70" height="20" rx="8" fill="#fff6e8"/><path d="M30 45l5 5 9-10" stroke="#2fa86a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="52" y="42" width="32" height="5" rx="2.5" fill="#d9c3a8"/>
          <rect x="38" y="62" width="76" height="22" rx="8" fill="#2b1408"/><path d="M47 68l10 10M57 68L47 78" stroke="#ff8a7a" stroke-width="4" stroke-linecap="round"/><rect x="68" y="70" width="36" height="5" rx="2.5" fill="#ff8a7a"/>
        </svg>
        <b>${esc(t("tt"))}</b><small>${esc(t("ttSub"))}</small>
      </button>
      <button class="booth live wyr" id="go-wyr" type="button">
        <svg class="art" viewBox="0 0 120 90" aria-hidden="true">
          <rect x="4" y="14" width="50" height="62" rx="12" fill="#e8433a"/><rect x="66" y="14" width="50" height="62" rx="12" fill="#2f7de1"/>
          <circle cx="60" cy="45" r="15" fill="#fff6e8"/><text x="60" y="51" text-anchor="middle" font-size="16" font-weight="800" fill="#2b1408">VS</text>
          <path d="M18 45h14M25 38v14" stroke="#fff6e8" stroke-width="5" stroke-linecap="round"/><circle cx="96" cy="45" r="8" fill="none" stroke="#fff6e8" stroke-width="5"/>
        </svg>
        <b>${esc(t("wyr"))}</b><small>${esc(t("wyrSub"))}</small>
      </button>
      <button class="booth live same" id="go-same" type="button">
        <svg class="art" viewBox="0 0 120 90" aria-hidden="true">
          <rect x="4" y="10" width="52" height="30" rx="10" fill="#fff6e8"/><path d="M18 40l-4 10 12-10z" fill="#fff6e8"/><rect x="14" y="21" width="32" height="8" rx="4" fill="#7a4fd6"/>
          <rect x="64" y="10" width="52" height="30" rx="10" fill="#fff6e8"/><path d="M102 40l4 10-12-10z" fill="#fff6e8"/><rect x="74" y="21" width="32" height="8" rx="4" fill="#7a4fd6"/>
          <circle cx="60" cy="68" r="16" fill="#ffc23d"/><path d="M52 68l6 6 11-12" stroke="#2b1408" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <b>${esc(t("same"))}</b><small>${esc(t("sameSub"))}</small>
      </button>
      ${[5].map(n => `<div class="booth soon" aria-disabled="true"><span class="tag">${esc(t("soon"))}</span><b>${esc(t("moreGames"))} ${n}</b></div>`).join("")}
    </div>`;
  document.getElementById("go-trivia").onclick = () => { game = "trivia"; screen = "start"; err = ""; render(); };
  document.getElementById("go-imp").onclick = () => { game = "impostor"; screen = "start"; err = ""; render(); };
  document.getElementById("go-tt").onclick = () => { game = "tt"; screen = "start"; err = ""; render(); };
  document.getElementById("go-wyr").onclick = () => { game = "wyr"; screen = "start"; err = ""; render(); };
  document.getElementById("go-same").onclick = () => { game = "same"; screen = "start"; err = ""; render(); };
}

function renderStart() {
  const name = store.get("name") || "";
  $view.innerHTML = `
    <h1>${esc(t(game === "impostor" ? "imp" : game === "tt" ? "tt" : game === "wyr" ? "wyr" : game === "same" ? "same" : "trivia"))}</h1>
    <form class="card" id="f-host">
      <label for="nm">${esc(t("yourName"))}</label>
      <input id="nm" maxlength="16" autocomplete="nickname" value="${esc(name)}">
      <button class="btn" type="submit">${esc(t("host"))}</button>
    </form>
    <form class="card" id="f-join">
      <label for="cd">${esc(t("orJoin"))}</label>
      <input id="cd" class="code" maxlength="4" inputmode="text" autocapitalize="characters" autocomplete="off" placeholder="ABCD" aria-label="${esc(t("code"))}">
      <button class="btn ghost" type="submit">${esc(t("join"))}</button>
    </form>
    <p class="err" role="alert">${esc(err)}</p>`;
  const nameVal = () => document.getElementById("nm").value.trim().slice(0, 16);
  document.getElementById("f-host").onsubmit = e => { e.preventDefault(); const n = nameVal(); if (!n) return fail(t("needName")); store.set("name", n); hostRoom(n); };
  document.getElementById("f-join").onsubmit = e => { e.preventDefault(); const n = nameVal(); const c = document.getElementById("cd").value.trim().toUpperCase(); if (!n) return fail(t("needName")); if (!/^[A-Z0-9]{4}$/.test(c)) return fail(t("needCode")); store.set("name", n); joinRoom(c, n); };
}
function fail(msg) { err = msg; if (screen === "start") { const el = $view.querySelector(".err"); if (el) el.textContent = msg; } }

function renderGone() {
  $view.innerHTML = `<div class="card pop"><h2>${esc(t(screen === "kicked" ? "kickedMsg" : "closed"))}</h2><button class="btn" id="bk" type="button">${esc(t("back"))}</button></div>`;
  document.getElementById("bk").onclick = () => { screen = "hub"; render(); };
}

const isHost = () => room && room.host === uid;
const playersList = () => Object.entries(room?.players || {}).map(([id, p], i) => ({ id, ...p, score: room.scores?.[id]?.s || 0, gain: room.scores?.[id]?.g || 0 }));
const ranked = () => playersList().sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)));
const avColor = id => AV[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % AV.length];
const catOf = id => CATS.find(c => c.id === id) || CATS[0];

function playerRows(list, { scores = false, kickable = false } = {}) {
  return `<ul class="players">${list.map(p => `
    <li><span class="av" style="background:${avColor(p.id)}">${esc([...String(p.name)][0] || "?")}</span>
      <span class="nm">${esc(p.name)}${p.id === uid ? ` <span class="dim">(${esc(t("you"))})</span>` : ""}${p.id === room.host ? ` <span class="pill">${esc(t("hostTag"))}</span>` : ""}${p.on === false ? ` <span class="dim">· ${esc(t("away"))}</span>` : ""}</span>
      ${scores ? `${p.gain ? `<span class="gain">+${p.gain}</span>` : ""}<span class="sc">${p.score}</span>` : ""}
      ${kickable && p.id !== uid ? `<button class="kick" type="button" data-kick="${esc(p.id)}">${esc(t("kick"))}</button>` : ""}
    </li>`).join("")}</ul>`;
}
function bindKicks() { $view.querySelectorAll("[data-kick]").forEach(b => b.onclick = () => kick(b.dataset.kick)); }

function renderRoom() {
  if (!room) { delete $view.dataset.sig; $view.innerHTML = `<p class="dim">${esc(t("connecting"))}</p>`; return; }
  const st = room.status;
  if (room.game === "impostor" && /^i_/.test(st)) return Imp.render($view);
  if (room.game === "tt" && /^t_/.test(st)) return TT.render($view);
  if (room.game === "wyr" && /^w_/.test(st)) return WYR.render($view);
  if (room.game === "same" && /^s_/.test(st)) return Same.render($view);
  delete $view.dataset.sig;
  if (room.game === "tt" && st === "lobby") return TT.renderLobby($view);
  if (room.game === "wyr" && st === "lobby") return WYR.renderLobby($view);
  if (room.game === "same" && st === "lobby") return Same.renderLobby($view);
  if (room.game === "impostor" && st === "lobby") return Imp.renderLobby($view);
  if (st === "lobby") return renderLobby();
  if (st === "question") return renderQuestion();
  if (st === "reveal") return renderReveal();
  if (st === "end") return renderEnd();
}

function renderLobby() {
  const host = isHost(), cat = room.cat || "general", list = playersList();
  $view.innerHTML = `
    <div class="card">
      <p class="dim" style="text-align:center">${esc(t("tellCode"))}</p>
      <div class="bigcode">${esc(code)}</div>
    </div>
    <div class="card">
      <h2>${esc(t("category"))}</h2>
      ${host ? `<div class="cats">${CATS.map(c => `<button type="button" class="cat ${c.id === cat ? "on" : ""}" data-cat="${c.id}" aria-pressed="${c.id === cat}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[c.id]}</svg>${esc(c[lang])}</button>`).join("")}</div>`
              : `<p class="cat on" style="cursor:default"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[catOf(cat).id]}</svg>${esc(catOf(cat)[lang])}</p>`}
    </div>
    <div class="card">
      <h2>${esc(t("timeQ"))}</h2>
      ${host ? `<div class="seg">${TIMES.map(v => `<button type="button" class="cat ${v === secs() ? "on" : ""}" data-secs="${v}" aria-pressed="${v === secs()}">${v}${esc(t("sec"))}</button>`).join("")}</div>` : `<p class="pill">${secs()}${esc(t("sec"))}</p>`}
      <h2>${esc(t("howMany"))}</h2>
      ${host ? `<div class="seg">${COUNTS.map(v => `<button type="button" class="cat ${v === nQ() ? "on" : ""}" data-n="${v}" aria-pressed="${v === nQ()}">${v}</button>`).join("")}</div>` : `<p class="pill">${nQ()}</p>`}
    </div>
    <div class="card">
      <h2>${esc(t("players"))} <span class="dim">${list.length}/${MAX}</span></h2>
      ${playerRows(list, { kickable: host })}
      ${host ? `<p class="dim">${esc(t("best"))}</p><button class="btn" id="startg" type="button">${esc(t("start"))}</button>` : `<p class="dim">${esc(t("waitHost"))}</p>`}
    </div>
    <button class="btn ghost" id="lv" type="button">${esc(t(host ? "closeRoom" : "leave"))}</button>`;
  if (host) {
    $view.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => update(ref(db, `rooms/${code}`), { cat: b.dataset.cat }).catch(netFail));
    $view.querySelectorAll("[data-secs]").forEach(b => b.onclick = () => update(ref(db, `rooms/${code}`), { secs: +b.dataset.secs }).catch(netFail));
    $view.querySelectorAll("[data-n]").forEach(b => b.onclick = () => update(ref(db, `rooms/${code}`), { n: +b.dataset.n }).catch(netFail));
    document.getElementById("startg").onclick = startGame;
  }
  bindKicks();
  document.getElementById("lv").onclick = leaveRoom;
}

function currentQ() {
  const e = room.qs?.[room.qi]; if (!e) return null;
  const c = catOf(room.cat), q = c.qs[e.i];
  return q ? { q, order: e.o } : null;
}

function renderQuestion() {
  const cq = currentQ(); if (!cq) return;
  const mine = room.answers?.[room.qi]?.[uid];
  const elapsed = now() - (room.qStart || now());
  const late = !mine && elapsed > DURf();
  $view.innerHTML = `
    <div class="qhead"><span>${esc(t("q"))} ${room.qi + 1}/${room.qs.length}</span><span>${cq.q[3] ? `<span class="pill hard">${esc(t("hard"))}</span> ` : ""}<span class="pill">${esc(catOf(room.cat)[lang])}</span></span></div>
    <div class="timer" aria-hidden="true"><i id="bar"></i></div>
    <div class="question">${esc(lang === "km" ? cq.q[1] : cq.q[0])}</div>
    <div class="answers">${cq.order.map((orig, k) => `
      <button type="button" class="ans a${k} ${mine ? (mine.c === k ? "picked" : "dim") : ""}" data-k="${k}" ${mine || late ? "disabled" : ""}>
        <svg viewBox="0 0 24 24" aria-hidden="true">${SHAPES[k]}</svg><span>${esc(pick(cq.q[2][orig]))}</span>
      </button>`).join("")}</div>
    ${mine ? `<div class="banner wait">${esc(t("locked"))}</div>` : late ? `<div class="banner wait">${esc(t("late"))}</div>` : ""}`;
  $view.querySelectorAll("[data-k]").forEach(b => b.onclick = () => answer(+b.dataset.k));
  startTick();
}

function renderReveal() {
  const cq = currentQ(); if (!cq) return;
  const mine = room.answers?.[room.qi]?.[uid];
  const rightK = cq.order.indexOf(0);
  const ok = mine && mine.c === rightK;
  const last = room.qi + 1 >= room.qs.length;
  const myGain = room.scores?.[uid]?.g || 0;
  $view.innerHTML = `
    <div class="qhead"><span>${esc(t("q"))} ${room.qi + 1}/${room.qs.length}</span><span>${cq.q[3] ? `<span class="pill hard">${esc(t("hard"))}</span> ` : ""}<span class="pill">${esc(catOf(room.cat)[lang])}</span></span></div>
    <div class="banner ${ok ? "ok" : "no"} pop">${esc(ok ? `${t("correct")} +${myGain}` : mine ? t("wrong") : t("late"))}</div>
    <div class="question" style="min-height:0">${esc(lang === "km" ? cq.q[1] : cq.q[0])}</div>
    <div class="answers">${cq.order.map((orig, k) => `
      <button type="button" class="ans a${k} ${k === rightK ? "right" : "dim"}" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true">${SHAPES[k]}</svg><span>${esc(pick(cq.q[2][orig]))}</span>
      </button>`).join("")}</div>
    <div class="card"><h2>${esc(t("board"))}</h2>${playerRows(ranked(), { scores: true })}</div>
    ${isHost() ? `<button class="btn" id="nx" type="button">${esc(t(last ? "results" : "next"))} <span id="cd"></span></button>` : `<p class="dim" style="text-align:center">${esc(t("waitNext"))}</p>`}`;
  if (isHost()) document.getElementById("nx").onclick = nextQuestion;
  startTick();
}

function renderEnd() {
  const r = ranked(), top = r.slice(0, 3);
  const heights = [100, 70, 50], order = [1, 0, 2], cols = ["#d9c3a8", "#ffc23d", "#d49a5a"];
  $view.innerHTML = `
    ${room.short ? `<div class="banner wait">${esc(t("fewLeft"))}</div>` : ""}
    <h1 class="pop">${r[0] ? `${esc(r[0].name)} ${esc(t("wins"))}` : esc(t("final"))}</h1>
    <div class="podium" aria-hidden="true">${order.filter(i => top[i]).map(i => `
      <div class="pod"><span class="who">${esc(top[i].name)}</span><span class="dim">${top[i].score}</span>
        <div class="bar" style="height:${heights[i]}%;background:${cols[i === 0 ? 1 : i === 1 ? 0 : 2]}">${i + 1}</div></div>`).join("")}</div>
    <div class="card"><h2>${esc(t("final"))}</h2>${playerRows(r, { scores: true })}</div>
    ${isHost() ? `<button class="btn" id="ag" type="button">${esc(t("again"))}</button>` : ""}
    <button class="btn ghost" id="lv" type="button">${esc(t(isHost() ? "closeRoom" : "leave"))}</button>`;
  if (isHost()) document.getElementById("ag").onclick = playAgain;
  document.getElementById("lv").onclick = leaveRoom;
}

// timer bar + countdown, updated each frame without re-rendering
function startTick() {
  cancelAnimationFrame(tick);
  const loop = () => {
    if (!room) return;
    if (room.status === "question") {
      const DUR = DURf(), left = Math.max(0, DUR - (now() - (room.qStart || now())));
      const bar = document.getElementById("bar"); if (bar) bar.style.transform = `scaleX(${left / DUR})`;
      if (left === 0 && !room.answers?.[room.qi]?.[uid] && !$view.querySelector(".banner")) render();
    } else if (room.status === "reveal") {
      const el = document.getElementById("cd");
      if (el) el.textContent = `· ${Math.max(0, Math.ceil((REVEAL - (now() - (room.revealAt || now()))) / 1000))}`;
    } else return;
    tick = requestAnimationFrame(loop);
  };
  tick = requestAnimationFrame(loop);
}

// ---------- actions ----------
function netFail(e) { console.error(e); err = t("netErr"); if (screen === "start") fail(err); }

async function hostRoom(name) {
  try {
    if ((await get(ref(db, "settings/open"))).val() === false) return fail(t("shut"));
    const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let c = "";
    for (let i = 0; i < 8; i++) {
      c = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join("");
      if (!(await get(ref(db, `rooms/${c}/host`))).exists()) break;
    }
    const base = game === "impostor" ? { game: "impostor", mode: "draw", icat: "food", hint: "cat", wn: 5, ts: 15 }
      : game === "tt" ? { game: "tt", tmode: "online", rounds: 1 }
      : game === "wyr" ? { game: "wyr", wmode: "major", wcat: "mixed", wq: 10 }
      : game === "same" ? { game: "same", sq: 10 }
      : { game: "trivia", cat: "general", n: 15, secs: 15 };
    await set(ref(db, `rooms/${c}`), { host: uid, status: "lobby", ...base, created: serverTimestamp() });
    await set(ref(db, `rooms/${c}/players/${uid}`), { name, lang, on: true });
    enter(c);
  } catch (e) { netFail(e); }
}

async function joinRoom(c, name) {
  try {
    const snap = await get(ref(db, `rooms/${c}`));
    if (!snap.exists()) return fail(t("noRoom"));
    const r = snap.val();
    if (r.kicked?.[uid]) return fail(t("kickedMsg"));
    if (!r.players?.[uid] && Object.keys(r.players || {}).length >= MAX) return fail(t("full"));
    await set(ref(db, `rooms/${c}/players/${uid}`), { name, lang, on: true });
    enter(c);
  } catch (e) { netFail(e); }
}

function enter(c) {
  code = c; store.set("room", c); screen = "room"; room = null; err = ""; lastCount = 0; lastHost = null; render();
  const pRef = ref(db, `rooms/${c}/players/${uid}/on`);
  onDisconnect(pRef).set(false).catch(() => {});
  unsub?.();
  unsub = onValue(ref(db, `rooms/${c}`), snap => {
    room = snap.val();
    if (!room) return exitRoom("closed");
    if (room.kicked?.[uid] || !room.players?.[uid]) return exitRoom("kicked");
    if (room.players[uid].on === false) set(pRef, true).catch(() => {});
    if (lastHost && lastHost !== uid && room.host === uid && inPlay()) toast(t("nowHost"));
    lastHost = room.host;
    Imp.sync();
    hostDuties();
    render();
  }, () => exitRoom("closed"));
}

function exitRoom(why) {
  unsub?.(); unsub = null; clearTimeout(hostTimer); cancelAnimationFrame(tick); Imp.exit(); TT.exit(); WYR.exit(); Same.exit();
  if (code && uid) onDisconnect(ref(db, `rooms/${code}/players/${uid}/on`)).cancel().catch(() => {});
  code = null; room = null; store.set("room", null); screen = why; render();
}

async function leaveRoom() {
  const c = code;
  unsub?.(); unsub = null;
  try { if (isHost()) { if (room?.game === "impostor") await Imp.clearInk(c); await remove(ref(db, `rooms/${c}`)); } else await remove(ref(db, `rooms/${c}/players/${uid}`)); } catch (e) { console.error(e); }
  exitRoom("hub");
}

// Leave in the middle of a game. The game goes on without this player; a leaving host hands the room to the next player.
async function leaveGame() {
  const c = code, r = room; if (!c || !r) return;
  const others = Object.entries(r.players || {}).filter(([id]) => id !== uid);
  unsub?.(); unsub = null;
  try {
    await onDisconnect(ref(db, `rooms/${c}/players/${uid}/on`)).cancel();
    if (r.host !== uid) await remove(ref(db, `rooms/${c}/players/${uid}`));
    else if (!others.length) { if (r.game === "impostor") await Imp.clearInk(c); await remove(ref(db, `rooms/${c}`)); }
    else {
      const upd = { host: nextHost(r), [`players/${uid}`]: null, [`scores/${uid}`]: null };
      if (others.length < 2) Object.assign(upd, { status: "end", short: true });
      await update(ref(db, `rooms/${c}`), upd);
    }
  } catch (e) { console.error(e); }
  exitRoom("hub");
}
// The next host: the first other player who is still connected.
function nextHost(r) {
  const others = Object.entries(r.players || {}).filter(([id]) => id !== uid);
  return (others.find(([, p]) => p.on !== false) || others[0])[0];
}

function askLeave() {
  if (!inPlay()) return;
  const sub = isHost() && Object.keys(room.players || {}).length > 1
    ? t("leaveSubHost").replace("{name}", room.players[nextHost(room)]?.name || "?") : t("leaveSub");
  $dlg.innerHTML = `<h2 id="lvq">${esc(t("leaveQ"))}</h2><p class="dim">${esc(sub)}</p>
    <div class="dlg-btns"><button class="btn ghost" id="lvno" type="button">${esc(t("stay"))}</button><button class="btn danger" id="lvyes" type="button">${esc(t("leaveYes"))}</button></div>`;
  document.getElementById("lvno").onclick = () => $dlg.close();
  document.getElementById("lvyes").onclick = () => { $dlg.close(); leaveGame(); };
  $dlg.showModal();
}
$leave.addEventListener("click", askLeave);
$dlg.addEventListener("click", e => { if (e.target === $dlg) $dlg.close(); });   // tap outside to stay

function toast(msg) {
  $toast.textContent = msg; $toast.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => $toast.hidden = true, 6000);
}

function kick(id) {
  update(ref(db, `rooms/${code}`), { [`kicked/${id}`]: true, [`players/${id}`]: null, [`scores/${id}`]: null }).catch(netFail);
}

function answer(k) {
  if (room?.status !== "question" || room.answers?.[room.qi]?.[uid]) return;
  set(ref(db, `rooms/${code}/answers/${room.qi}/${uid}`), { c: k, at: serverTimestamp() }).catch(netFail);
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function startGame() {
  busyKey = "";
  const c = catOf(room.cat);
  const n = nQ(), idx = c.qs.map((_, i) => i);
  const hard = shuffle(idx.filter(i => c.qs[i][3])), easy = shuffle(idx.filter(i => !c.qs[i][3]));
  const nh = Math.min(hard.length, Math.floor(n / 2));
  const qs = shuffle([...hard.slice(0, nh), ...easy.slice(0, n - nh)]).map(i => ({ i, o: shuffle([0, 1, 2, 3]) }));
  const scores = {}; Object.keys(room.players || {}).forEach(id => scores[id] = { s: 0, g: 0 });
  update(ref(db, `rooms/${code}`), { status: "question", qi: 0, qs, scores, answers: null, qStart: serverTimestamp(), revealAt: null }).catch(netFail);
}

function revealNow() {
  const key = `r${room.qi}`; if (busyKey === key || room.status !== "question") return; busyKey = key;
  const ans = room.answers?.[room.qi] || {}, rightK = room.qs[room.qi].o.indexOf(0), upd = {};
  for (const id of Object.keys(room.players || {})) {
    const a = ans[id], prev = room.scores?.[id]?.s || 0;
    let g = 0;
    if (a && a.c === rightK) {
      const DUR = DURf(), used = Math.min(DUR, Math.max(0, (a.at || 0) - (room.qStart || 0)));
      g = 500 + Math.round(500 * (DUR - used) / DUR);
      if (catOf(room.cat).qs[room.qs[room.qi].i]?.[3]) g *= 2;
    }
    upd[`scores/${id}`] = { s: prev + g, g };
  }
  upd.status = "reveal"; upd.revealAt = serverTimestamp();
  update(ref(db, `rooms/${code}`), upd).catch(e => { busyKey = ""; netFail(e); });
}

function nextQuestion() {
  const key = `n${room.qi}`; if (busyKey === key || room.status !== "reveal") return; busyKey = key;
  const last = room.qi + 1 >= room.qs.length;
  const upd = last ? { status: "end" } : { status: "question", qi: room.qi + 1, qStart: serverTimestamp() };
  update(ref(db, `rooms/${code}`), upd).catch(e => { busyKey = ""; netFail(e); });
}

function playAgain() {
  if (room.game === "impostor") Imp.clearInk(code);
  update(ref(db, `rooms/${code}`), { status: "lobby", short: null, qs: null, qi: null, answers: null, scores: null, qStart: null, revealAt: null, ...IMP_RESET, ...TT_RESET, ...WYR_RESET, ...SAME_RESET }).catch(netFail);
}

// The host's phone runs the clock: reveal when everyone answered or time runs out, then move on.
function hostDuties() {
  clearTimeout(hostTimer);
  const count = Object.keys(room.players || {}).length, dropped = count < 2 && lastCount >= 2;
  lastCount = count;
  if (!isHost()) return;
  // Someone left and fewer than 2 players are still here: end the game and show the scores.
  if (dropped && !["lobby", "end"].includes(room.status)) return update(ref(db, `rooms/${code}`), { status: "end", short: true }).catch(netFail);
  if (room.game === "impostor") return Imp.duties();
  if (room.game === "tt") return TT.duties();
  if (room.game === "wyr") return WYR.duties();
  if (room.game === "same") return Same.duties();
  if (room.status === "question") {
    const ids = Object.entries(room.players || {}).filter(([, p]) => p.on !== false).map(([id]) => id);
    const ans = room.answers?.[room.qi] || {};
    if (ids.length && ids.every(id => ans[id])) return revealNow();
    hostTimer = setTimeout(() => room && revealNow(), Math.max(0, DURf() + 400 - (now() - (room.qStart || now()))));
  } else if (room.status === "reveal") {
    hostTimer = setTimeout(() => room && nextQuestion(), Math.max(0, REVEAL - (now() - (room.revealAt || now()))));
  }
}

const Imp = makeImpostor({
  get room() { return room; }, get code() { return code; }, get uid() { return uid; }, get lang() { return lang; },
  now, t, esc, isHost, playerRows, ranked, bindKicks, leaveRoom, netFail, shuffle, store, avColor
});

const TT = makeTT({
  get room() { return room; }, get code() { return code; }, get uid() { return uid; }, get lang() { return lang; },
  now, t, esc, isHost, playerRows, ranked, bindKicks, leaveRoom, netFail, shuffle, avColor,
  rerender() { delete $view.dataset.sig; render(); }
});

const WYR = makeWYR({
  get room() { return room; }, get code() { return code; }, get uid() { return uid; }, get lang() { return lang; },
  now, t, esc, isHost, playerRows, ranked, bindKicks, leaveRoom, netFail, shuffle, avColor
});

const Same = makeSame({
  get room() { return room; }, get code() { return code; }, get uid() { return uid; }, get lang() { return lang; },
  now, t, esc, isHost, playerRows, ranked, bindKicks, leaveRoom, netFail, shuffle, avColor
});

// ---------- boot ----------
render();
if (configured) {
  $view.innerHTML = `<p class="dim">${esc(t("connecting"))}</p>`;
  onValue(ref(db, ".info/serverTimeOffset"), s => offset = s.val() || 0);
  onAuthStateChanged(auth, async user => {
    if (!user) return;
    uid = user.uid;
    const saved = store.get("room");
    if (saved && !code) {
      try {
        const snap = await get(ref(db, `rooms/${saved}`));
        if (snap.exists() && snap.val().players?.[uid]) return enter(saved);
      } catch {}
      store.set("room", null);
    }
    if (!code) render();
  });
  signInAnonymously(auth).catch(e => { console.error(e); $view.innerHTML = `<div class="card"><p>${esc(t("netErr"))}</p></div>`; });
}
