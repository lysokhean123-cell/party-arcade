import { auth, db, configured } from "./fb.js";
import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { ref, onValue, update, remove, set } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const $v = document.getElementById("view");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`; };
let current = null;
setInterval(() => current && rooms && !denied && render(current), 60000);
let rooms = null, open = true, denied = false, unsubs = [];
const STATUS = { lobby: "In lobby", question: "Playing", reveal: "Playing", end: "Finished", i_word: "Playing", i_turns: "Playing", i_vote: "Voting", i_guess: "Voting", i_result: "Playing" };

function signedOut() {
  $v.innerHTML = `<div class="card"><h2>Admin sign-in</h2><p class="dim">Only the arcade owner's Google account can open this page.</p><button class="btn" id="si" type="button">Sign in with Google</button><p class="err" id="er" role="alert"></p></div>`;
  document.getElementById("si").onclick = () => {
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    signInWithPopup(auth, p).catch(e => document.getElementById("er").textContent = `Sign-in didn't finish (${e.code || "error"}).`);
  };
}

function render(user) {
  if (denied) {
    $v.innerHTML = `<div class="card"><h2>Not the admin account</h2><p class="dim">${esc(user.email)} can't manage rooms. Sign out and use the owner's Google account.</p><button class="btn ghost" id="so" type="button">Sign out</button></div>`;
    document.getElementById("so").onclick = () => signOut(auth);
    return;
  }
  if (!rooms) { $v.innerHTML = `<p class="dim">Loading rooms…</p>`; return; }
  const list = Object.entries(rooms).sort((a, b) => (b[1].created || 0) - (a[1].created || 0));
  const old = list.filter(([, r]) => Date.now() - (r.created || 0) > 6 * 3600e3);
  $v.innerHTML = `
    <h1>${list.length} live room${list.length === 1 ? "" : "s"}</h1>
    <div class="card switch"><div><b>New rooms</b><p class="dim">${open ? "Anyone with the link can host a room." : "Paused: nobody can host a new room."}</p></div>
      <button class="btn small ${open ? "danger" : ""}" id="tg" type="button">${open ? "Pause" : "Allow"}</button></div>
    ${old.length ? `<button class="btn ghost" id="old" type="button">Close ${old.length} room${old.length === 1 ? "" : "s"} older than 6 hours</button>` : ""}
    ${list.length ? "" : `<div class="card"><p class="dim">No rooms right now. When a friend hosts one, it shows up here live.</p></div>`}
    ${list.map(([code, r]) => {
      const ps = Object.entries(r.players || {});
      const host = r.players?.[r.host]?.name || "(host left)";
      return `<div class="card room">
        <div class="top"><span class="rc">${esc(code)}</span><span class="pill">${esc(STATUS[r.status] || r.status)}${r.status === "question" || r.status === "reveal" ? ` · Q${(r.qi || 0) + 1}` : ""}${/^i_/.test(r.status) ? ` · word ${(r.ri || 0) + 1}` : ""}</span></div>
        <p class="dim">Host: ${esc(host)} · ${r.game === "impostor" ? `Impostor (${esc(r.mode || "draw")}) · ${esc(r.icat || "food")}` : `Trivia · ${esc(r.cat || "general")}`} · created ${r.created ? ago(r.created) : "just now"}</p>
        <ul class="players">${ps.map(([id, p]) => `<li><span class="nm">${esc(p.name)} <span class="dim">· ${p.lang === "km" ? "Khmer" : "English"}${p.on === false ? " · away" : ""}${id === r.host ? " · host" : ""}</span></span><span class="sc">${r.scores?.[id]?.s || 0}</span><button class="kick" type="button" data-room="${esc(code)}" data-kick="${esc(id)}">Kick</button></li>`).join("") || `<li class="dim">No players</li>`}</ul>
        <button class="btn small danger" type="button" data-close="${esc(code)}">Close room</button>
      </div>`;
    }).join("")}
    <p class="foot">Signed in as ${esc(user.email)} · <button class="kick" id="so" type="button">Sign out</button></p>`;
  document.getElementById("tg").onclick = () => set(ref(db, "settings/open"), !open);
  document.getElementById("so").onclick = () => signOut(auth);
  const ob = document.getElementById("old"); if (ob) ob.onclick = () => { update(ref(db, "rooms"), Object.fromEntries(old.map(([c]) => [c, null]))); update(ref(db, "ink"), Object.fromEntries(old.map(([c]) => [c, null]))).catch(() => {}); }
  $v.querySelectorAll("[data-kick]").forEach(b => b.onclick = () => update(ref(db, `rooms/${b.dataset.room}`), { [`kicked/${b.dataset.kick}`]: true, [`players/${b.dataset.kick}`]: null, [`scores/${b.dataset.kick}`]: null }));
  $v.querySelectorAll("[data-close]").forEach(b => b.onclick = () => { remove(ref(db, `ink/${b.dataset.close}`)).catch(() => {}); remove(ref(db, `rooms/${b.dataset.close}`)); });
}

if (!configured) $v.innerHTML = `<div class="card"><p>Add your Firebase settings to config.js first.</p></div>`;
else onAuthStateChanged(auth, user => {
  current = user;
  unsubs.forEach(u => u()); unsubs = []; rooms = null; denied = false;
  if (!user || user.isAnonymous) return signedOut();
  render(user);
  unsubs.push(onValue(ref(db, "rooms"), s => { rooms = s.val() || {}; render(user); }, () => { denied = true; render(user); }));
  unsubs.push(onValue(ref(db, "settings/open"), s => { open = s.val() !== false; if (rooms) render(user); }, () => {}));
});
