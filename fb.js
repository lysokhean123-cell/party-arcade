// Shared Firebase setup for the game and the admin page.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, connectDatabaseEmulator } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig } from "./config.js";

// ?emu=1 runs against local Firebase emulators (for testing only).
const emu = new URLSearchParams(location.search).has("emu");
const cfg = emu
  ? { apiKey: "demo", authDomain: "demo-arcade.firebaseapp.com", projectId: "demo-arcade", databaseURL: "http://127.0.0.1:9000?ns=demo-arcade", appId: "demo" }
  : firebaseConfig;

export const configured = emu || !String(cfg.apiKey).includes("PASTE_ME");
export let app = null, auth = null, db = null;
if (configured) {
  app = initializeApp(cfg);
  auth = getAuth(app);
  db = getDatabase(app);
  if (emu) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectDatabaseEmulator(db, "127.0.0.1", 9000);
  }
}
