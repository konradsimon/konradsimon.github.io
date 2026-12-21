// Paired Bulbs – Web-Steuerung
// Verbindet sich per MQTT über WebSocket mit EMQX. Im Code steht kein Passwort:
// es wird beim ersten Öffnen abgefragt und nur auf diesem Gerät gespeichert.

(() => {
  const CFG = window.LAMPE;                       // { me, partner, names }
  const HOST = "wss://sa766710.aka.eu-central-1.emqxsl.com:8084/mqtt";
  const BASE = "pairedbulbs/97411c28";
  const KEY = "lampe-pass-" + CFG.me;
  const CACHE = "lampe-state-" + CFG.me;
  const ALIVE_MS = 16000;
  const AUTO_URL = "shortcuts://run-shortcut?name=" + encodeURIComponent("Sonnenaufgang Auto");

  // Anzeigefarben so, wie die Lampe in echt wirkt
  const PRESETS = [
    { id: "warm",   label: "Weiß",   show: "#FFD9AE", match: s => s.mode === "cct" },
    { id: "amber",  label: "Warm",   show: "#FF9A22", match: s => s.mode === "rgb" && near(s.rgb, [255, 22, 0]) },
    { id: "orange", label: "Orange", show: "#FF4B0A", match: s => s.mode === "rgb" && near(s.rgb, [255, 10, 0]) },
  ];

  const demo = new URLSearchParams(location.search).has("demo");
  const app = document.getElementById("app");
  let lamps = { [CFG.me]: {}, [CFG.partner]: {} };
  let client = null, connectedAt = 0, sliding = false;

  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c && c[CFG.me]) lamps = c; } catch {}
  for (const id in lamps) { delete lamps[id].online; delete lamps[id].lastSeen; }

  // ---------- Hilfen ----------
  function near(a, b) { return Array.isArray(a) && a.every((v, i) => Math.abs(v - b[i]) <= 6); }
  const gamma = (rgb) => `rgb(${rgb.map(v => Math.round(255 * Math.pow(v / 255, 0.5))).join(",")})`;
  function lampColor(s) {
    if (!s || !s.on) return null;
    const p = PRESETS.find(p => p.match(s));
    if (p) return p.show;
    return gamma(s.rgb || [255, 255, 255]);
  }
  function describe(s) {
    if (s.online === false) return "offline";
    if (s.on === undefined) return "";
    if (!s.on) return "aus";
    const p = PRESETS.find(p => p.match(s));
    return `${p ? p.label : "Farbe"} · ${s.brightness ?? 100} %`;
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function save() {
    try { localStorage.setItem(CACHE, JSON.stringify(lamps, (k, v) => (k === "online" || k === "lastSeen") ? undefined : v)); } catch {}
  }

  // ---------- Senden ----------
  function send(topic, msg) {
    if (demo) { console.log("demo send", topic, msg); return; }
    if (!client || !client.connected) { flash("Keine Verbindung"); return; }
    client.publish(topic, JSON.stringify(msg), { qos: 1 });
  }
  const sendAll = (msg) => send(`${BASE}/all/state`, Object.assign({ owner: CFG.me, from: "remote" }, msg));
  const sendOwn = (msg) => send(`${BASE}/${CFG.me}/cmd`, Object.assign({ from: "remote" }, msg));

  let flashTimer;
  function flash(text) {
    const f = document.querySelector(".foot");
    if (!f) return;
    f.textContent = text;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { f.textContent = ""; }, 2500);
  }

  // ---------- Oberfläche ----------
  function render() {
    if (sliding) return;                          // Regler nicht unter dem Finger neu bauen
    const me = lamps[CFG.me], pa = lamps[CFG.partner];
    app.innerHTML = "";
    const root = el("main", "app");

    // Lampen: ich links, Partner rechts
    const row = el("section", "lamps");
    const lampView = (id) => {
      const s = lamps[id];
      const v = el("div", "lamp" + (s.on && s.online !== false ? " on" : "") + (s.online === false ? " offline" : ""));
      const orb = el("div", "orb");
      const c = s.online === false ? null : lampColor(s);
      if (c) {
        orb.style.background = c; v.style.setProperty("--glow", c);
      }
      v.append(orb, el("div", "name", CFG.names[id]), el("div", "state", describe(s)));
      return v;
    };
    const coupled = me.coupled !== false && pa.coupled !== false;
    const link = el("button", "link" + (coupled ? "" : " split"));
    link.setAttribute("aria-label", coupled ? "Lampen trennen" : "Lampen verbinden");
    link.append(el("div", "bar"), el("div", "word", coupled ? "verbunden" : "getrennt"));
    link.onclick = () => {
      sendAll({ cmd: "couple", value: !coupled });
      me.coupled = pa.coupled = !coupled;
      save(); render();
      flash(!coupled ? "Lampen verbunden" : "Lampen getrennt");
    };
    row.append(lampView(CFG.me), link, lampView(CFG.partner));

    // Farben
    const colors = el("section", "colors");
    const active = me.on ? PRESETS.find(p => p.match(me)) : null;
    for (const p of PRESETS) {
      const b = el("button", "swatch" + (active === p ? " active" : ""));
      const d = el("div", "dot"); d.style.background = p.show;
      b.append(d, el("span", null, p.label));
      b.onclick = () => sendAll({ preset: p.id, off: false });
      colors.append(b);
    }

    // Helligkeit: nur die eigene Lampe, wird nicht übertragen
    const bright = el("section", "bright");
    const val = el("span", "val", (me.brightness ?? 50) + " %");
    const range = el("input"); range.type = "range"; range.min = 1; range.max = 100;
    range.value = me.brightness ?? 50; range.setAttribute("aria-label", "Helligkeit meiner Lampe");
    const fill = () => range.style.setProperty("--p", ((range.value - 1) / 99 * 100) + "%");
    fill();
    let last = 0, pending = null;
    const push = () => { sendOwn({ brightness: +range.value }); last = Date.now(); pending = null; };
    range.oninput = () => {
      sliding = true; fill(); val.textContent = range.value + " %";
      if (Date.now() - last > 250) push(); else { clearTimeout(pending); pending = setTimeout(push, 250); }
    };
    range.onchange = () => { clearTimeout(pending); push(); me.brightness = +range.value; save(); sliding = false; };
    const head = el("div", "head"); head.append(el("span", "label", "Helligkeit"), val);
    bright.append(head, range);

    // Aktionen
    const actions = el("section", "actions");
    for (const [label, msg] of [["Hallo", { anim: "blue" }], ["Pulse", { anim: "pulse" }], ["Aus", { preset: "off" }]]) {
      const b = el("button", null, label);
      b.onclick = () => { sendAll(msg); flash(label === "Aus" ? "Aus" : label + " gesendet"); };
      actions.append(b);
    }

    // Sonnenaufgang
    const wake = el("section", "wake");
    const planned = (me.wake || "").match(/(\d\d:\d\d) für Wecker (\d\d:\d\d)/);
    const input = el("input"); input.type = "time"; input.value = planned ? planned[2] : "";
    input.setAttribute("aria-label", "Weckzeit"); if (!planned) input.classList.add("empty");
    input.onchange = () => { if (input.value) { sendOwn({ anim: "sunrise", time: input.value }); flash("Licht 10 Min. vor " + input.value); } };
    const auto = el("button", "auto", "Auto");
    auto.setAttribute("aria-label", "Frühesten Wecker übernehmen");
    auto.onclick = () => { location.href = AUTO_URL; };
    const clear = el("button", "clear", "löschen"); clear.hidden = !planned;
    clear.onclick = () => { sendOwn({ anim: "sunrise", time: "" }); me.wake = ""; save(); render(); flash("Sonnenaufgang gelöscht"); };
    const whead = el("div", "head"); whead.append(el("span", "label", "Sonnenaufgang"), input);
    const pills = el("div", "pills"); pills.append(auto, clear);
    wake.append(whead, pills);

    root.append(row, colors, bright, actions, wake, el("div", "foot"));
    app.append(root);
  }

  function renderLogin(error) {
    app.innerHTML = "";
    const root = el("main", "app");
    const box = el("form", "login");
    const inp = el("input"); inp.type = "password"; inp.placeholder = "Passwort"; inp.autocomplete = "current-password";
    const btn = el("button", null, "Weiter"); btn.type = "submit";
    box.append(el("div", "name", CFG.names[CFG.me] + "s Lampe"), inp, btn);
    if (error) box.append(el("div", "hint", error));
    box.onsubmit = (e) => { e.preventDefault(); if (!inp.value) return; localStorage.setItem(KEY, inp.value); connect(); };
    root.append(box); app.append(root);
    inp.focus();
  }

  // ---------- Online-Erkennung über den Herzschlag der Lampen ----------
  function tick() {
    if (!connectedAt || Date.now() - connectedAt < ALIVE_MS) return;   // erst Herzschläge abwarten
    const now = Date.now();
    let changed = false;
    for (const id of Object.keys(lamps)) {
      const s = lamps[id];
      const on = !!(s.lastSeen && now - s.lastSeen < ALIVE_MS);
      if (s.online !== on) { s.online = on; changed = true; }
    }
    if (changed) render();
  }

  // ---------- Verbindung ----------
  function connect() {
    const pass = localStorage.getItem(KEY);
    if (!pass) return renderLogin();
    client && client.end(true);
    client = mqtt.connect(HOST, {
      username: "web-" + CFG.me,
      password: pass,
      clientId: "web-" + CFG.me + "-" + Math.random().toString(16).slice(2, 8),
      reconnectPeriod: 2000,
      connectTimeout: 8000,
    });
    client.on("connect", () => {
      connectedAt = Date.now();
      client.subscribe([`${BASE}/+/status`, `${BASE}/+/alive`, `${BASE}/+/info`], { qos: 0 });
    });
    client.on("close", () => { connectedAt = 0; });
    client.on("error", (err) => {
      if (/auth|Not authorized|Bad user/i.test(String(err && err.message))) {
        client.end(true); localStorage.removeItem(KEY);
        renderLogin("Passwort stimmt nicht.");
      }
    });
    client.on("message", (topic, buf) => {
      const [, , id, kind] = topic.split("/");
      if (!lamps[id]) return;
      let m; try { m = JSON.parse(buf.toString()); } catch { return; }
      const s = lamps[id];
      if (kind === "alive") {
        const was = s.online;
        s.lastSeen = Date.now(); s.online = true;
        if (typeof m.c === "boolean") s.coupled = m.c;
        if (was !== true) render();
        return;
      }
      Object.assign(s, {
        on: m.on ?? s.on, mode: m.mode ?? s.mode, rgb: m.rgb ?? s.rgb, ct: m.ct ?? s.ct,
        brightness: m.brightness ?? s.brightness, coupled: m.coupled ?? s.coupled, wake: m.wake ?? s.wake,
      });
      save(); render();
    });
    render();
  }

  // ---------- Start ----------
  if (demo) {
    Object.assign(lamps[CFG.me], { online: true, on: true, mode: "rgb", rgb: [255, 22, 0], brightness: 60, coupled: true, wake: "Sonnenaufgang 06:50 für Wecker 07:00" });
    Object.assign(lamps[CFG.partner], { online: true, on: true, mode: "rgb", rgb: [255, 22, 0], brightness: 35, coupled: true });
    if (location.search.includes("split")) { lamps[CFG.me].coupled = lamps[CFG.partner].coupled = false; Object.assign(lamps[CFG.partner], { on: true, mode: "rgb", rgb: [255, 10, 0] }); lamps[CFG.me].wake = ""; }
    if (location.search.includes("login")) return renderLogin();
    render();
  } else {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    setInterval(tick, 2000);
    connect();
    // Zurück in die App (z. B. nach dem Kurzbefehl): sofort neu verbinden
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && client && !client.connected) client.reconnect();
    });
  }
})();
