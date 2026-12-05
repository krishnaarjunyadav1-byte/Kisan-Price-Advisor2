// Demo Login / Sign up. Data stays in this browser (localStorage).
// Passwords are salted + hashed (SHA-256), never stored as plain text.
// NOTE: demo only. For production use Firebase Auth / Supabase (phone OTP).
const USERS_KEY = "kpa_users_v1";
const SESSION_KEY = "kpa_session_v1";
const DISTRICTS = ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia", "Samastipur", "Begusarai", "Other"];

const $ = (sel, root = document) => root.querySelector(sel);

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const makeSalt = () => {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return toHex(a);
};
const canHash = !!(window.crypto && crypto.subtle);
async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(salt + ":" + password);
  return toHex(await crypto.subtle.digest("SHA-256", data));
}
const cleanMobile = (v) => String(v || "").replace(/\D/g, "").slice(-10);
const validMobile = (m) => /^[6-9]\d{9}$/.test(m);

/* ---------- Session ---------- */
let renderHeader = () => {}; // replaced once the UI is built
const getSession = () => load(SESSION_KEY, null);
function setSession(user) {
  if (user) save(SESSION_KEY, { mobile: user.mobile, name: user.name });
  else localStorage.removeItem(SESSION_KEY);
  renderHeader();
  document.dispatchEvent(new CustomEvent("kpa:auth-changed", { detail: getSession() }));
}

/* ---------- Build UI ---------- */
const headerSlot = $(".network-controls");
if (headerSlot) {
  const slot = document.createElement("div");
  slot.id = "auth-slot";
  slot.className = "auth-slot";
  headerSlot.appendChild(slot);

  const dlg = document.createElement("dialog");
  dlg.id = "auth-dialog";
  dlg.className = "auth-dialog";
  dlg.setAttribute("aria-labelledby", "auth-title");
  dlg.innerHTML = `
    <div class="auth-head">
      <h2 id="auth-title">Welcome, Kisan</h2>
      <button type="button" class="auth-close" aria-label="Close">×</button>
    </div>
    <div class="auth-tabs" role="tablist">
      <button type="button" class="auth-tab active" role="tab" data-tab="login" aria-selected="true">Login</button>
      <button type="button" class="auth-tab" role="tab" data-tab="signup" aria-selected="false">Sign up</button>
    </div>

    <form id="login-form" class="auth-form" novalidate>
      <label for="login-mobile">Mobile number</label>
      <input id="login-mobile" class="input-control" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel" placeholder="10 digit mobile number" />
      <label for="login-pass">Password</label>
      <input id="login-pass" class="input-control" data-pass type="password" autocomplete="current-password" placeholder="Your password" />
      <button type="submit" class="btn-primary">Login</button>
    </form>

    <form id="signup-form" class="auth-form" novalidate hidden>
      <label for="su-name">Your name</label>
      <input id="su-name" class="input-control" type="text" maxlength="40" autocomplete="name" placeholder="e.g. Ramesh Kumar" />
      <label for="su-mobile">Mobile number</label>
      <input id="su-mobile" class="input-control" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel" placeholder="10 digit mobile number" />
      <label for="su-district">District</label>
      <select id="su-district" class="input-control">${DISTRICTS.map((d) => `<option>${d}</option>`).join("")}</select>
      <label for="su-pass">Create password (min 6 characters)</label>
      <input id="su-pass" class="input-control" data-pass type="password" autocomplete="new-password" placeholder="Create a password" />
      <label for="su-pass2">Confirm password</label>
      <input id="su-pass2" class="input-control" data-pass type="password" autocomplete="new-password" placeholder="Type the password again" />
      <button type="submit" class="btn-primary">Create account</button>
    </form>

    <label class="auth-show"><input type="checkbox" id="auth-show-pass" /> Show password</label>
    <p id="auth-msg" class="auth-msg" role="alert"></p>
    <button type="button" class="auth-guest">Continue as guest</button>
    <p class="auth-note">Demo login: your account is saved only on this phone.</p>
  `;
  document.body.appendChild(dlg);

  const msg = $("#auth-msg", dlg);
  const tabs = dlg.querySelectorAll(".auth-tab");
  const loginForm = $("#login-form", dlg);
  const signupForm = $("#signup-form", dlg);

  const say = (text, ok = false) => {
    msg.textContent = text;
    msg.classList.toggle("ok", ok);
  };

  function setTab(name) {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
    loginForm.hidden = name !== "login";
    signupForm.hidden = name !== "signup";
    say("");
  }

  tabs.forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));
  $(".auth-close", dlg).addEventListener("click", () => dlg.close());
  $(".auth-guest", dlg).addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close(); // click on dark backdrop
  });
  $("#auth-show-pass", dlg).addEventListener("change", (e) => {
    dlg.querySelectorAll("input[data-pass]").forEach((i) => {
      i.type = e.target.checked ? "text" : "password";
    });
  });

  /* ---------- Sign up ---------- */
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!canHash) return say("This browser cannot secure passwords. Please use Chrome.");
    const name = $("#su-name", dlg).value.trim();
    const mobile = cleanMobile($("#su-mobile", dlg).value);
    const district = $("#su-district", dlg).value;
    const pass = $("#su-pass", dlg).value;
    const pass2 = $("#su-pass2", dlg).value;

    if (name.length < 2) return say("Please enter your name.");
    if (!validMobile(mobile)) return say("Enter a valid 10 digit mobile number.");
    if (pass.length < 6) return say("Password must be at least 6 characters.");
    if (pass !== pass2) return say("Passwords do not match.");

    const users = load(USERS_KEY, {});
    if (users[mobile]) return say("This number is already registered. Please login.");

    const salt = makeSalt();
    users[mobile] = { name, mobile, district, salt, hash: await hashPassword(pass, salt), createdAt: Date.now() };
    if (!save(USERS_KEY, users)) return say("Could not save. Phone storage may be full.");

    setSession(users[mobile]);
    signupForm.reset();
    dlg.close();
  });

  /* ---------- Login ---------- */
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!canHash) return say("This browser cannot check passwords. Please use Chrome.");
    const mobile = cleanMobile($("#login-mobile", dlg).value);
    const pass = $("#login-pass", dlg).value;
    if (!validMobile(mobile) || !pass) return say("Enter your mobile number and password.");

    const user = load(USERS_KEY, {})[mobile];
    const ok = user && (await hashPassword(pass, user.salt)) === user.hash;
    if (!ok) return say("Mobile number or password is wrong.");

    setSession(user);
    loginForm.reset();
    dlg.close();
  });

  /* ---------- Header buttons ---------- */
  renderHeader = () => {
    const s = getSession();
    slot.textContent = "";
    if (s) {
      const hello = document.createElement("span");
      hello.className = "auth-hello";
      hello.textContent = "Namaste, " + s.name.split(" ")[0]; // textContent = safe from HTML injection
      const out = document.createElement("button");
      out.type = "button";
      out.className = "btn-ghost-sm";
      out.textContent = "Logout";
      out.addEventListener("click", () => setSession(null));
      slot.append(hello, out);
    } else {
      const login = document.createElement("button");
      login.type = "button";
      login.className = "btn-ghost-sm auth-login-btn";
      login.textContent = "Login / Sign up";
      login.addEventListener("click", () => {
        setTab("login");
        dlg.showModal();
      });
      slot.appendChild(login);
    }
  };
  renderHeader();
}
