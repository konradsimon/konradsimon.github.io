// Paired Bulbs – Web-Steuerung
// Verbindet sich per MQTT über WebSocket mit EMQX. Im Code steht kein Passwort:
// es wird beim ersten Öffnen abgefragt und nur auf diesem Gerät gespeichert.
//
// Die Oberfläche wird einmal gebaut und danach nur noch aktualisiert. Ein Tipp
// zeigt das Ergebnis sofort an; Meldungen der Lampe, die während des Überblendens
// kommen, werden kurz zurückgehalten, damit nichts flackert.

(() => {
  const CFG = window.LAMPE;                       // { me, partner, names }
  const HOST = "wss://sa766710.aka.eu-central-1.emqxsl.com:8084/mqtt";
  const BASE = "pairedbulbs/97411c28";
  const KEY = "lampe-pass-" + CFG.me;
  const CACHE = "lampe-state2-" + CFG.me;
  const ALIVE_MS = 16000;
  const ME = CFG.me, PA = CFG.partner;

  // Anzeigefarben so, wie die Lampe in echt wirkt; Helligkeit wie im Lampen-Skript
  const PRESETS = [
    { id: "warm",   label: "Weiß",   show: "#FFD9AE", set: { mode: "cct", ct: 2700, brightness: 25 },         match: s => s.mode === "cct" },
    { id: "amber",  label: "Warm",   show: "#FF9A22", set: { mode: "rgb", rgb: [255, 22, 0], brightness: 60 }, match: s => s.mode === "rgb" && near(s.rgb, [255, 22, 0]) },
    { id: "orange", label: "Orange", show: "#FF4B0A", set: { mode: "rgb", rgb: [255, 10, 0], brightness: 60 }, match: s => s.mode === "rgb" && near(s.rgb, [255, 10, 0]) },
  ];

  const demo = new URLSearchParams(location.search).has("demo");
  const app = document.getElementById("app");

  // real: was die Lampen melden. view: was angezeigt wird (inkl. sofortiger Tipp-Ergebnisse)
  let real = { [ME]: {}, [PA]: {} };
  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c && c[ME] && c[PA]) real = c; } catch {}
  const view = { [ME]: { ...real[ME] }, [PA]: { ...real[PA] } };
  const lockUntil = { [ME]: 0, [PA]: 0 };
  const lockTimer = {};
  let client = null, connectedAt = 0, sliding = false;

  // ---------- Hilfen ----------
  function near(a, b) { return Array.isArray(a) && a.every((v, i) => Math.abs(v - b[i]) <= 6); }
  const gamma = (rgb) => `rgb(${rgb.map(v => Math.round(255 * Math.pow(v / 255, 0.5))).join(",")})`;
  const presetOf = (s) => s.on ? PRESETS.find(p => p.match(s)) : null;
  function lampColor(s) {
    if (!s.on || s.online === false) return null;
    const p = presetOf(s);
    return p ? p.show : gamma(s.rgb || [255, 255, 255]);
  }
  function describe(s) {
    if (s.online === false) return "offline";
    if (s.on === undefined) return "";
    if (!s.on) return "aus";
    const p = presetOf(s);
    return `${p ? p.label : "Farbe"} · ${s.brightness ?? 100} %`;
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const isCoupled = () => view[ME].coupled !== false && view[PA].coupled !== false;
  function save() {
    try { localStorage.setItem(CACHE, JSON.stringify(real, (k, v) => (k === "online" || k === "lastSeen") ? undefined : v)); } catch {}
  }

  // Sofort anzeigen, Meldungen der Lampe für ms zurückhalten
  function optimistic(ids, patch, ms) {
    for (const id of ids) {
      if (patch) Object.assign(view[id], patch(view[id]));
      lockUntil[id] = Date.now() + ms;
      clearTimeout(lockTimer[id]);
      lockTimer[id] = setTimeout(() => { resync(id); update(); }, ms);
    }
    update();
  }
  function resync(id) {
    const { online, lastSeen } = view[id];
    view[id] = { ...real[id], online, lastSeen };
  }

  // ---------- Senden ----------
  function send(topic, msg) {
    if (demo) return true;
    if (!client || !client.connected) { flash("Keine Verbindung"); return false; }
    client.publish(topic, JSON.stringify(msg), { qos: 1 });
    return true;
  }
  const sendAll = (msg) => send(`${BASE}/all/state`, Object.assign({ owner: ME, from: "remote" }, msg));
  const sendOwn = (msg) => send(`${BASE}/${ME}/cmd`, Object.assign({ from: "remote" }, msg));

  let flashTimer;
  function flash(text) {
    if (!ui.foot) return;
    ui.foot.textContent = text;
    ui.foot.classList.add("show");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => ui.foot.classList.remove("show"), 2200);
  }

  // ---------- Aktionen ----------
  function tapPreset(p) {
    const targets = isCoupled() ? [ME, PA] : [ME];
    const toggleOff = presetOf(view[ME]) === p;          // zweiter Tipp = aus (wie im Skript)
    if (!sendAll({ preset: p.id, off: false })) return;
    if (toggleOff) optimistic(targets, () => ({ on: false }), 3000);
    else optimistic(targets, () => ({ on: true, ...p.set }), 4500);
  }
  function tapOff() {
    if (!sendAll({ preset: "off" })) return;
    optimistic(isCoupled() ? [ME, PA] : [ME], () => ({ on: false }), 3000);
  }
  function tapSignal(btn, anim) {
    if (!sendAll({ anim })) return;
    btn.classList.add("sent");
    setTimeout(() => btn.classList.remove("sent"), 1200);
    optimistic([ME, PA], null, 6000);                    // Farbe während des Signals stehen lassen
  }
  function tapCouple() {
    const v = !isCoupled();
    if (!sendAll({ cmd: "couple", value: v })) return;
    real[ME].coupled = real[PA].coupled = view[ME].coupled = view[PA].coupled = v;
    save(); update();
    flash(v ? "Lampen verbunden" : "Lampen getrennt");
  }

  // ---------- Oberfläche (einmal bauen) ----------
  const ui = {};
  function build() {
    app.innerHTML = "";
    const root = el("main", "app");

    // Status: eigener Kreis = Aus
    const row = el("section", "lamps");
    const lampView = (id) => {
      const v = el("div", "lamp"), orb = el(id === ME ? "button" : "div", "orb"), state = el("div", "state");
      v.append(orb, el("div", "name", CFG.names[id]), state);
      ui[id] = { v, orb, state };
      return v;
    };
    ui.link = el("button", "link");
    ui.linkWord = el("div", "word");
    ui.link.append(el("div", "bar"), ui.linkWord);
    ui.link.onclick = tapCouple;
    row.append(lampView(ME), ui.link, lampView(PA));
    ui[ME].orb.setAttribute("aria-label", "Meine Lampe ausschalten");
    ui[ME].orb.onclick = () => { if (view[ME].on) tapOff(); };

    // Farben
    const colors = el("section", "colors");
    ui.swatches = PRESETS.map(p => {
      const b = el("button", "swatch");
      b.setAttribute("aria-label", p.label);
      b.style.background = p.show;
      b.onclick = () => tapPreset(p);
      colors.append(b);
      return { p, b };
    });

    // Helligkeit (nur meine Lampe)
    const bright = el("section", "bright");
    const range = el("input"); range.type = "range"; range.min = 1; range.max = 100;
    range.setAttribute("aria-label", "Helligkeit meiner Lampe");
    ui.val = el("span", "val");
    let last = 0, pending = null;
    const push = () => { sendOwn({ brightness: +range.value }); last = Date.now(); pending = null; };
    range.addEventListener("input", () => {
      sliding = true;
      view[ME].brightness = +range.value;
      view[ME].on = true;
      lockUntil[ME] = Date.now() + 1500;
      update();
      if (Date.now() - last > 300) push(); else { clearTimeout(pending); pending = setTimeout(push, 300); }
    });
    range.addEventListener("change", () => {
      clearTimeout(pending); push(); sliding = false;
      optimistic([ME], null, 2000);
    });
    ui.range = range;
    bright.append(range, ui.val);

    // Signale
    const pills = el("section", "pills");
    for (const [label, anim] of [["Hallo", "blue"], ["Pulse", "pulse"]]) {
      const b = el("button", "pill", label);
      b.onclick = () => tapSignal(b, anim);
      pills.append(b);
    }

    // Sonnenaufgang: Auto (Wecker-Automation) oder feste Zeit, X = aus
    const wake = el("section", "wake");
    const whead = el("div", "whead");
    const seg = el("div", "seg");
    const auto = el("button", "opt", "Auto");
    auto.onclick = () => {
      if (!sendOwn({ wake: "auto" })) return;
      Object.assign(view[ME], { wakeMode: "auto", wake: "" }); update();
    };
    const timeBox = el("label", "opt time");
    const input = el("input"); input.type = "time"; input.setAttribute("aria-label", "Feste Weckzeit");
    input.onchange = () => {
      if (!input.value) return;
      if (sendOwn({ anim: "sunrise", time: input.value })) {
        const m = input.value.split(":").map(Number), t = (m[0] * 60 + m[1] + 1430) % 1440;
        const pad = (n) => String(n).padStart(2, "0");
        Object.assign(view[ME], { wakeMode: "manual", wake: `Sonnenaufgang ${pad(Math.floor(t / 60))}:${pad(t % 60)} für Wecker ${input.value}` });
        update();
      }
    };
    ui.timeText = el("span", null, "Zeit");
    timeBox.append(ui.timeText, input);
    const x = el("button", "x", "×");
    x.setAttribute("aria-label", "Sonnenaufgang aus");
    x.onclick = () => {
      if (!sendOwn({ wake: "off" })) return;
      Object.assign(view[ME], { wakeMode: "off", wake: "" }); update();
    };
    seg.append(auto, timeBox, x);
    whead.append(el("span", "label", "Sonnenaufgang"), seg);
    ui.auto = auto; ui.timeBox = timeBox; ui.wakeInput = input; ui.x = x;
    wake.append(whead);

    ui.foot = el("div", "foot");
    root.append(row, colors, bright, pills, wake, ui.foot);
    app.append(root);
    update();
  }

  // ---------- Oberfläche aktualisieren ----------
  function update() {
    if (!ui.link || !ui.link.isConnected) return;
    for (const id of [ME, PA]) {
      const s = view[id], u = ui[id], c = lampColor(s);
      u.v.classList.toggle("on", !!c);
      u.v.classList.toggle("offline", s.online === false);
      u.orb.style.background = c || "";
      u.v.style.setProperty("--glow", c || "transparent");
      u.state.textContent = describe(s);
    }
    const coupled = isCoupled();
    ui.link.classList.toggle("split", !coupled);
    ui.linkWord.textContent = coupled ? "verbunden" : "getrennt";
    ui.link.setAttribute("aria-label", coupled ? "Lampen trennen" : "Lampen verbinden");

    const me = view[ME], active = presetOf(me);
    for (const { p, b } of ui.swatches) b.classList.toggle("active", active === p);
    const b = me.brightness ?? 50;
    ui.val.textContent = b + " %";
    if (!sliding) ui.range.value = b;
    ui.range.style.setProperty("--p", ((b - 1) / 99 * 100) + "%");

    const mode = me.wakeMode || "auto";
    const planned = (me.wake || "").match(/(\d\d:\d\d) für Wecker (\d\d:\d\d)/);
    ui.auto.classList.toggle("active", mode === "auto");
    const autoAlarm = me.autoAlarm || (mode === "auto" && planned ? planned[2] : "");
    ui.auto.textContent = autoAlarm ? "Auto · " + autoAlarm : "Auto";
    ui.timeBox.classList.toggle("active", mode === "manual");
    ui.x.classList.toggle("active", mode === "off");
    const manualTime = mode === "manual" && planned ? planned[2] : "";
    if (document.activeElement !== ui.wakeInput) ui.wakeInput.value = manualTime;
    ui.timeText.textContent = manualTime || "Zeit";

  }

  function renderLogin(error) {
    ui.link = null;
    app.innerHTML = "";
    const root = el("main", "app");
    const box = el("form", "login");
    const inp = el("input"); inp.type = "password"; inp.placeholder = "Passwort"; inp.autocomplete = "current-password";
    const btn = el("button", null, "Weiter"); btn.type = "submit";
    box.append(el("div", "name", CFG.names[ME] + "s Lampe"), inp, btn);
    if (error) box.append(el("div", "hint", error));
    box.onsubmit = (e) => { e.preventDefault(); if (!inp.value) return; localStorage.setItem(KEY, inp.value); build(); connect(); };
    root.append(box); app.append(root);
    inp.focus();
  }

  // ---------- Online-Erkennung über den Herzschlag der Lampen ----------
  function tick() {
    if (!connectedAt || Date.now() - connectedAt < ALIVE_MS) return;   // erst Herzschläge abwarten
    let changed = false;
    for (const id of [ME, PA]) {
      const s = view[id];
      const on = !!(s.lastSeen && Date.now() - s.lastSeen < ALIVE_MS);
      if (s.online !== on) { s.online = on; changed = true; }
    }
    if (changed) update();
  }

  // ---------- Verbindung ----------
  function connect() {
    const pass = localStorage.getItem(KEY);
    if (!pass) return renderLogin();
    if (client) client.end(true);
    client = mqtt.connect(HOST, {
      username: "web-" + ME,
      password: pass,
      clientId: "web-" + ME + "-" + Math.random().toString(16).slice(2, 8),
      reconnectPeriod: 1500,
      connectTimeout: 8000,
      keepalive: 30,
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
      if (!real[id]) return;
      let m; try { m = JSON.parse(buf.toString()); } catch { return; }
      if (kind === "alive") {
        const was = view[id].online;
        view[id].lastSeen = Date.now(); view[id].online = true;
        if (typeof m.c === "boolean") real[id].coupled = view[id].coupled = m.c;
        if (was !== true) update();
        return;
      }
      const r = real[id];
      Object.assign(r, {
        on: m.on ?? r.on, mode: m.mode ?? r.mode, rgb: m.rgb ?? r.rgb, ct: m.ct ?? r.ct,
        brightness: m.brightness ?? r.brightness, coupled: m.coupled ?? r.coupled, wake: m.wake ?? r.wake,
        wakeMode: m.wakeMode ?? r.wakeMode, autoAlarm: m.autoAlarm ?? r.autoAlarm,
      });
      save();
      if (kind === "info") { view[id].coupled = r.coupled; view[id].wake = r.wake; view[id].wakeMode = r.wakeMode; view[id].autoAlarm = r.autoAlarm; }
      if (Date.now() >= lockUntil[id] && !(sliding && id === ME)) resync(id);
      update();
    });
  }

  // ---------- Start ----------
  document.addEventListener("touchstart", () => {}, { passive: true });   // :active auf iOS
  if (demo) {
    Object.assign(view[ME], { online: true, on: true, mode: "rgb", rgb: [255, 22, 0], brightness: 60, coupled: true, wake: "Sonnenaufgang 06:50 für Wecker 07:00", wakeMode: "auto" });
    Object.assign(view[PA], { online: true, on: true, mode: "rgb", rgb: [255, 22, 0], brightness: 35, coupled: true });
    if (location.search.includes("split")) { view[ME].coupled = view[PA].coupled = false; Object.assign(view[PA], { mode: "rgb", rgb: [255, 10, 0] }); Object.assign(view[ME], { wake: "Sonnenaufgang 07:20 für Wecker 07:30", wakeMode: "manual", autoAlarm: "07:00" }); }
    if (location.search.includes("login")) return renderLogin();
    build();
  } else {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    if (localStorage.getItem(KEY)) build();            // sofort letzten Stand zeigen
    setInterval(tick, 2000);
    connect();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && client && !client.connected) client.reconnect();
    });
  }
})();
