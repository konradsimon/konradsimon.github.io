(function () {
  'use strict';

  /* ---------- Data ---------- */

  var KEY = 'spielmittel-kniffel-v2';
  var OLD_KEY = 'spielmittel-kniffel-v1';

  var UPPER = [
    { key: 'e1', label: 'Einser', face: 1 }, { key: 'e2', label: 'Zweier', face: 2 },
    { key: 'e3', label: 'Dreier', face: 3 }, { key: 'e4', label: 'Vierer', face: 4 },
    { key: 'e5', label: 'Fünfer', face: 5 }, { key: 'e6', label: 'Sechser', face: 6 }
  ];
  var LOWER = [
    { key: 'dp', label: 'Dreierpasch', type: 'num' },
    { key: 'vp', label: 'Viererpasch', type: 'num' },
    { key: 'fh', label: 'Full House', type: 'fix', value: 25 },
    { key: 'ks', label: 'Kleine Straße', type: 'fix', value: 30 },
    { key: 'gs', label: 'Große Straße', type: 'fix', value: 40 },
    { key: 'kn', label: 'Kniffel', type: 'fix', value: 50 },
    { key: 'ch', label: 'Chance', type: 'num' }
  ];
  var EXTRA = { key: 'zk', label: 'Extra-Kniffel', type: 'extra' };

  var COLORS = ['#E5739D', '#5B8DEF', '#E88A3A', '#8E6CDB', '#4FAF77', '#E0604F', '#3FB3B0', '#C7A13A', '#B98A5E', '#6C7A89'];
  var OLD_MONO = ['#1C1C1C', '#A8736A', '#6E6E6E', '#7E4F47', '#C29B92', '#3A3A3A', '#9A7A70', '#56423E', '#B9A39E', '#8C8C8C'];
  var ICONS = {
    star: '<path fill="currentColor" d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    heart: '<path fill="currentColor" d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
    bolt: '<path fill="currentColor" d="M13.5 2L4.5 14h6.5l-1 8 9-12h-6.5z"/>',
    moon: '<path fill="currentColor" d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.3 8.3 0 1 0 10.6 10.6z"/>',
    leaf: '<path fill="currentColor" d="M4.5 19.5C4.5 10 11 4 20 4c0 9.5-6.5 15.5-15.5 15.5z"/><path d="M5 19L13 11" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>',
    flame: '<path fill="currentColor" d="M12 2.5c.8 3.6 5.5 5.8 5.5 11a5.5 5.5 0 0 1-11 0c0-3 1.8-4.6 2.2-7.2 1.7 1.1 2.6 2.8 2.6 4.6 1.3-2.2 1.6-5.2.7-8.4z"/>',
    crown: '<path fill="currentColor" d="M3 8.5l4.2 3.8L12 5l4.8 7.3L21 8.5 19.3 19H4.7z"/>',
    note: '<path fill="currentColor" d="M9.5 17.5a3 3 0 1 1-2-2.8V5.2l11-2.2v11.5a3 3 0 1 1-2-2.8V6.8l-7 1.4z"/>',
    cloud: '<path fill="currentColor" d="M7 19a4.5 4.5 0 0 1-.6-9A6.2 6.2 0 0 1 18.2 9.2 4.9 4.9 0 0 1 17.5 19z"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor"/><g fill="rgba(0,0,0,.28)"><circle cx="9" cy="9" r="1.6"/><circle cx="15" cy="15" r="1.6"/><circle cx="12" cy="12" r="1.6"/></g>'
  };
  var ICON_KEYS = Object.keys(ICONS);

  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 2) return d; } catch (e) {}
    var db = { v: 2, players: [], games: [], theme: 'system' };
    try {
      var old = JSON.parse(localStorage.getItem(OLD_KEY));
      if (old && old.players && old.players.length) {
        var g = newGame([], 'standard', '');
        old.players.forEach(function (p) {
          var pl = addPlayer(db, p.name || 'Spieler');
          g.players.push(pl.id); g.names[pl.id] = pl.name; g.s[pl.id] = p.s || {};
        });
        db.games.push(g);
      }
    } catch (e) {}
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function addPlayer(d, name) {
    var n = d.players.length;
    var p = { id: uid(), name: name, color: COLORS[n % COLORS.length], icon: ICON_KEYS[n % ICON_KEYS.length], created: Date.now(), lastUsed: 0 };
    d.players.push(p);
    return p;
  }
  function newGame(ids, rules, name) {
    return { id: uid(), name: name, created: Date.now(), updated: Date.now(), finished: null, rules: rules, players: ids.slice(), names: {}, s: {} };
  }

  var db = load();
  db.players.forEach(function (p, i) { if (OLD_MONO.indexOf(p.color) >= 0) p.color = COLORS[i % COLORS.length]; });
  var ui = {
    active: null, sheet: null, confirmDel: false,
    ng: { name: '', rules: 'standard', sel: [], sort: 'recent' },
    filter: 'all', search: '', statTab: 'players', openStats: {}, celebrate: null, undo: null
  };
  var root = document.getElementById('app');

  /* ---------- Helpers ---------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function svg(d, size, sw) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var I = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    chev: '<path d="M7 10l5 5 5-5"/>',
    more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9.5 18h5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    az: '<path d="M4 17l3.5-10L11 17M5.3 13.5h4.4M14 7h6l-6 10h6"/>',
    flag: '<path d="M5 21V3.5"/><path d="M5 4h14v9H5z" stroke-width="1.6"/><path fill="currentColor" stroke="none" d="M5 4h3.5v3H5zM12 4h3.5v3H12zM8.5 7H12v3H8.5zM15.5 7H19v3h-3.5zM5 10h3.5v3H5zM12 10h3.5v3H12z"/>',
    dice: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 8V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h2"/><circle cx="11.5" cy="11.5" r="1" fill="currentColor"/><circle cx="17.5" cy="11.5" r="1" fill="currentColor"/><circle cx="14.5" cy="14.5" r="1" fill="currentColor"/><circle cx="11.5" cy="17.5" r="1" fill="currentColor"/><circle cx="17.5" cy="17.5" r="1" fill="currentColor"/>',
    chart: '<path d="M5 20V11M12 20V5M19 20v-7"/>',
    people: '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c2.6.2 4.5 2.6 4.5 5.8"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    moon: '<path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.3 8.3 0 1 0 10.6 10.6z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>'
  };
  function firstGrapheme(s) {
    s = (s || '').trim(); if (!s) return '';
    try { if (window.Intl && Intl.Segmenter) return new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next().value.segment; } catch (e) {}
    return Array.from(s)[0];
  }
  function avatar(p, sm) {
    p = p || { color: '#8E8E93', icon: 'dice' };
    var s = sm ? 16 : 24;
    if (p.emoji) return '<div class="avatar emoji' + (sm ? ' sm' : '') + '" style="background:' + p.color + '"><span>' + esc(p.emoji) + '</span></div>';
    return '<div class="avatar' + (sm ? ' sm' : '') + '" style="background:' + p.color + '"><svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[p.icon] || ICONS.dice) + '</svg></div>';
  }
  function player(id) { return db.players.filter(function (p) { return p.id === id; })[0]; }
  function pname(g, id) { var p = player(id); return p ? p.name : (g.names[id] || 'Spieler'); }
  function game(id) { return db.games.filter(function (g) { return g.id === id; })[0]; }
  function fmtDate(ts) {
    var d = new Date(ts);
    return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + String(d.getFullYear()).slice(-2);
  }
  function gtitle(g) { return g.name || ('Kniffelino – ' + fmtDate(g.created)); }
  function ago(ts) {
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 10) return 'gerade eben';
    if (s < 60) return 'vor ' + s + ' Sekunde' + (s === 1 ? '' : 'n');
    var m = Math.round(s / 60); if (m < 60) return 'vor ' + m + ' Minute' + (m === 1 ? '' : 'n');
    var h = Math.round(m / 60); if (h < 24) return 'vor ' + h + ' Stunde' + (h === 1 ? '' : 'n');
    var d = Math.round(h / 24); if (d === 1) return 'gestern'; if (d < 7) return 'vor ' + d + ' Tagen';
    var w = Math.round(d / 7); if (d < 31) return 'vor ' + w + ' Woche' + (w === 1 ? '' : 'n');
    var mo = Math.round(d / 30); if (mo < 12) return 'vor ' + mo + ' Monat' + (mo === 1 ? '' : 'en');
    var y = Math.round(d / 365); return 'vor ' + y + ' Jahr' + (y === 1 ? '' : 'en');
  }
  function totals(g, id) {
    var s = g.s[id] || {};
    var v = function (k) { return Number(s[k]) || 0; };
    var up = UPPER.reduce(function (a, f) { return a + v(f.key); }, 0);
    var bonus = up >= 63 ? 35 : 0;
    var low = LOWER.reduce(function (a, f) { return a + v(f.key); }, 0) + (g.rules === 'house' ? v('zk') : 0);
    return { up: up, bonus: bonus, low: low, tot: up + bonus + low };
  }
  function fields(g) { return UPPER.concat(LOWER); }
  function openCount(g) {
    var n = 0;
    g.players.forEach(function (id) { fields(g).forEach(function (f) { if ((g.s[id] || {})[f.key] === undefined) n++; }); });
    return n;
  }
  function ranking(g) {
    var r = g.players.map(function (id) { return { id: id, tot: totals(g, id).tot }; });
    r.sort(function (a, b) { return b.tot - a.tot; });
    var place = 0, last = null;
    r.forEach(function (x, i) { if (x.tot !== last) { place = i + 1; last = x.tot; } x.place = place; });
    return r;
  }
  function setScore(g, id, key, val) {
    g.s[id] = g.s[id] || {};
    if (val === undefined) delete g.s[id][key]; else g.s[id][key] = val;
    g.updated = Date.now();
    save();
  }

  /* ---------- Theme ---------- */

  function applyTheme() {
    if (db.theme === 'light' || db.theme === 'dark') document.documentElement.setAttribute('data-theme', db.theme);
    else document.documentElement.removeAttribute('data-theme');
  }

  /* ---------- Routing ---------- */

  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    return { name: parts[0] || 'home', id: parts[1] };
  }
  function go(hash) { ui.active = null; ui.sheet = null; ui.confirmDel = false; ui.flash = null; ui.celebrate = null; location.hash = hash; }

  /* ---------- Views ---------- */

  function topbar(title, opts) {
    opts = opts || {};
    return '<div class="topbar' + (opts.solid ? ' solid' : '') + '">' +
      '<button class="round" data-act="back" aria-label="Zurück">' + svg(I.back, 22, 2.4) + '</button>' +
      (title ? (opts.titleAct ? '<button class="title" data-act="' + opts.titleAct + '"><span>' + esc(title) + '</span><i class="chev">' + svg(I.chev, 14, 2.6) + '</i></button>' : '<div class="title"><span>' + esc(title) + '</span></div>') : '<div></div>') +
      (opts.right || '<div></div>') + '</div>';
  }

  var MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  function dateBadge(ts) { var d = new Date(ts); return '<div class="date"><b>' + d.getDate() + '</b><small>' + MONTHS[d.getMonth()] + '</small></div>'; }
  function gameRow(g) {
    var names = g.players.map(function (id) { return esc(pname(g, id)); }).join(', ');
    return '<button class="row" data-act="open" data-id="' + g.id + '">' +
      dateBadge(g.created) +
      '<div class="main"><div class="t">' + esc(gtitle(g)) + '</div><div class="s">' + ago(g.updated) + '</div><div class="s2">' + names + '</div></div>' +
      (g.finished ? '<span class="pill done">Beendet</span>' : '<span class="pill">Laufend</span>') +
      '<span class="arrow">' + svg(I.right, 18, 2.4) + '</span></button>';
  }

  function viewHome() {
    var running = db.games.filter(function (g) { return !g.finished; }).sort(function (a, b) { return b.updated - a.updated; }).slice(0, 3);
    var nav = [
      ['history', 'Spielverlauf', I.list, '#5B8DEF', db.games.length + (db.games.length === 1 ? ' Spiel' : ' Spiele')],
      ['stats', 'Statistiken', I.chart, '#5DB37E', computeStats ? (function () { var f = db.games.filter(function (g) { return g.finished; }).length; return f ? f + ' beendet' : ''; })() : ''],
      ['players', 'Spieler', I.people, '#8E6CDB', db.players.length ? db.players.length + (db.players.length === 1 ? ' Spieler' : ' Spieler') : ''],
      ['rules', 'Spielregeln', I.book, '#B98A5E', 'Standard & Haus']
    ];
    return '<div class="view"><div class="scroll" data-keep="home" style="padding-bottom:calc(110px + env(safe-area-inset-bottom))">' +
      '<div class="homehead"><div class="brand"><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5.5" fill="#0A0A0A"/><rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="#FFFFFF"/><g fill="#0A0A0A"><circle cx="8.6" cy="8.6" r="1.45"/><circle cx="15.4" cy="8.6" r="1.45"/><circle cx="12" cy="12" r="1.45"/><circle cx="8.6" cy="15.4" r="1.45"/><circle cx="15.4" cy="15.4" r="1.45"/></g></svg><h1>Kniffelino</h1>' +
      '<button class="morebtn" data-act="settings" aria-label="Einstellungen">' + svg(I.more, 22, 2) + '</button></div></div>' +
      (running.length ? '<div class="label">Laufende Spiele</div><div class="card">' + running.map(gameRow).join('') + '</div>' : '') +
      (db.games.length === 0 && !running.length
        ? '<div class="firststart"><div class="bigdie"><svg width="64" height="64" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="none" stroke="currentColor" stroke-width="1.6"/><g fill="currentColor"><circle cx="8" cy="8" r="1.5"/><circle cx="16" cy="8" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8" cy="16" r="1.5"/><circle cx="16" cy="16" r="1.5"/></g></svg></div><h2>Bereit für die erste Runde?</h2>' +
          '<button class="linkbtn" data-act="nav" data-to="rules">Spielregeln ansehen</button></div>'
        : '<div class="tiles">' + nav.map(function (n) {
            return '<button class="tile" data-act="nav" data-to="' + n[0] + '"><span class="ticon">' + svg(n[2], 22, 2.2) + '</span><span class="tt">' + n[1] + '</span>' + '' + '</button>';
          }).join('') + '</div>') +
      (ui.flash && !ui.sheet ? '<p class="note" role="status">' + esc(ui.flash) + '</p>' : '') +
      '</div><div class="bottombar"><button class="primary" data-act="new">Neues Spiel</button></div>' + sheetHtml(null) + '</div>';
  }

  function viewNew() {
    var ng = ui.ng;
    var list = db.players.slice();
    if (ng.sort === 'recent') list.sort(function (a, b) { return (b.lastUsed || b.created) - (a.lastUsed || a.created); });
    else list.sort(function (a, b) { return a.name.localeCompare(b.name, 'de'); });
    var rows = list.map(function (p) {
      var idx = ng.sel.indexOf(p.id);
      return '<button class="row" data-act="toggle-sel" data-id="' + p.id + '" aria-pressed="' + (idx >= 0) + '">' + avatar(p) +
        '<div class="main"><div class="t">' + esc(p.name) + '</div></div>' +
        '<span class="check' + (idx >= 0 ? ' on' : '') + '">' + (idx >= 0 ? '<span class="order">' + (idx + 1) + '</span>' : '') + '</span></button>';
    }).join('');
    return '<div class="view">' + topbar('Neues Spiel') + '<div class="scroll" data-keep="new">' +
      '<div style="height:4px"></div>' +
      '<div class="label">Spielname (optional)</div><input class="field" id="ng-name" placeholder="z. B. Spieleabend Freitag" value="' + esc(ng.name) + '" autocomplete="off">' +
      '<div class="label">Regelvariante</div><div class="seg">' +
      '<button data-act="rules" data-v="standard" aria-pressed="' + (ng.rules === 'standard') + '">Standardregeln</button>' +
      '<button data-act="rules" data-v="house" aria-pressed="' + (ng.rules === 'house') + '">Hausregeln</button></div>' +
      (ng.rules === 'house' ? '<div class="label" style="margin-top:8px"><small>Mit Extra-Kniffel: +50 für jeden weiteren Kniffel</small></div>' : '') +
      '<div class="label">Spieler <small>' + ng.sel.length + ' ausgewählt</small></div>' +
      '<form class="addline" data-form="add-player"><input class="field" id="np-name" placeholder="Neuer Spieler…" autocomplete="off" enterkeyhint="done"><button type="button" class="addbtn" data-act="submit-form" aria-label="Spieler anlegen">' + svg(I.plus, 20, 2.6) + '</button></form>' +
      (list.length ? '<div class="sortchip"><button data-act="sort">' + svg(ng.sort === 'recent' ? I.clock : I.az, 18, 2) + (ng.sort === 'recent' ? 'Zuletzt' : 'A–Z') + '</button></div><div class="card">' + rows + '</div>' : '') +
      '</div><div class="sticky-bottom"><button class="primary" data-act="start"' + (ng.sel.length ? '' : ' disabled') + '>Spiel starten' + (ng.sel.length ? ' (' + ng.sel.length + ')' : '') + '</button></div></div>';
  }

  function viewGame(g) {
    if (!g) return viewMissing();
    var n = g.players.length;
    var cols = 'grid-template-columns: minmax(' + (n > 3 ? 100 : 118) + 'px, 1.3fr) repeat(' + n + ', minmax(' + (n > 3 ? 40 : 64) + 'px, 1fr))';
    var T = {}; g.players.forEach(function (id) { T[id] = totals(g, id); });
    var best = Math.max.apply(null, g.players.map(function (id) { return T[id].tot; }));

    var turnId = null;
    if (!g.finished) {
      var filled = g.players.map(function (id) { return fields(g).filter(function (f) { return (g.s[id] || {})[f.key] !== undefined; }).length; });
      var minF = Math.min.apply(null, filled);
      if (minF < fields(g).length) turnId = g.players[filled.indexOf(minF)];
    }
    var head = '<div class="pcard"><div class="grid" style="' + cols + '"><div class="glabel">Spieler</div>' +
      g.players.map(function (id) { return '<div class="pname' + (id === turnId ? ' turn' : (best > 0 && T[id].tot === best ? ' lead' : '')) + '"' + (id === turnId ? ' aria-label="' + esc(pname(g, id)) + ' ist dran"' : '') + '>' + esc(pname(g, id)) + '</div>'; }).join('') + '</div></div>';

    function cell(id, f) {
      var v = (g.s[id] || {})[f.key];
      var act = ui.active && ui.active.id === id && ui.active.key === f.key;
      if (f.type === 'num') {
        return '<input class="cellbtn" type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="30" placeholder=" " value="' + (v === undefined ? '' : v) + '" data-num="' + f.key + '" data-id="' + id + '" aria-label="' + f.label + ', ' + esc(pname(g, id)) + '"' + (g.finished ? ' disabled' : '') + '>';
      }
      var cls = 'cellbtn' + (act ? ' active' : '') + (v === 0 ? ' struck' : '');
      var txt = v === undefined ? '<i class="dash"></i>' : String(v);
      return '<button class="' + cls + '" data-act="cell" data-id="' + id + '" data-key="' + f.key + '" aria-label="' + f.label + ', ' + esc(pname(g, id)) + (v === undefined ? ', offen' : ', ' + v) + '" aria-expanded="' + act + '"' + (g.finished ? ' disabled' : '') + '>' + txt + '</button>';
    }
    function chips(f) {
      if (!ui.active || ui.active.key !== f.key || g.players.indexOf(ui.active.id) < 0) return '';
      var v = (g.s[ui.active.id] || {})[f.key];
      var opts;
      if (f.face) opts = [0, 1, 2, 3, 4, 5].map(function (c) { return { v: c * f.face, l: String(c) }; });
      else if (f.type === 'fix') opts = [{ v: f.value, l: String(f.value), wide: 1 }, { v: 0, l: 'Streichen', wide: 1 }];
      else opts = [0, 1, 2, 3, 4].map(function (c) { return { v: c * 50, l: c ? '+' + c * 50 : '0' }; });
      return '<div class="chips">' + opts.map(function (o) {
        return '<button class="' + (v === o.v ? 'sel' : '') + (o.wide ? ' wide' : '') + '" data-act="pick" data-v="' + o.v + '">' + o.l + '</button>';
      }).join('') + '</div>';
    }
    function srow(f) {
      return '<div class="srow"><div class="grid" style="' + cols + '"><div class="glabel">' + f.label + '</div>' +
        g.players.map(function (id) { return cell(id, f); }).join('') + chips(f) + '</div></div>';
    }
    function sumrow(label, sub, fn, cls) {
      return '<div class="sumrow ' + (cls || '') + '"><div class="grid" style="' + cols + '"><div class="glabel"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
        g.players.map(function (id) { return '<div class="sumv">' + fn(T[id]) + '</div>'; }).join('') + '</div></div>';
    }
    var lower = LOWER.slice(); if (g.rules === 'house') lower.splice(6, 0, EXTRA);

    var html = head +
      '<div class="sec">Oberer Teil</div><div class="scard">' + UPPER.map(srow).join('') + '</div>' +
      sumrow('Summe oben', 'Bonus ab 63', function (t) {
        return '<b>' + t.up + '</b>' + (t.bonus ? '<small class="ok">+35</small>' : '<small>noch ' + (63 - t.up) + '</small>');
      }) +
      '<div class="sec">Unterer Teil</div><div class="scard">' + lower.map(srow).join('') + '</div>' +
      sumrow('Gesamt', '', function (t) { return '<b>' + t.tot + '</b>'; }, 'total');

    return '<div class="view">' + topbar(gtitle(g), { solid: true, titleAct: 'menu', right: '<button class="endbtn" data-act="finish">' + (g.finished ? 'Ergebnis' : 'Ende') + '</button>' }) +
      '<div class="scroll" data-keep="game-' + g.id + '"><div class="sheetwrap' + (n > 3 ? ' dense' : '') + '" style="min-width:' + ((n > 3 ? 100 : 118) + n * ((n > 3 ? 40 : 64) + 6) + 28) + 'px">' + html + '</div></div>' + undoHtml(g) + sheetHtml(g) + celebrateHtml(g) + '</div>';
  }

  function sheetHtml(g) {
    if (!ui.sheet) return '';
    var body = '';
    if (ui.sheet === 'finish') {
      var r = ranking(g), open = openCount(g);
      body = '<h3>' + (g.finished ? 'Endstand' : 'Zwischenstand') + '</h3><div class="card">' + r.map(function (x) {
        return '<div class="row">' + '<span class="rank' + (x.place === 1 ? ' first' : '') + '">' + x.place + '.</span>' + avatar(player(x.id), false) +
          '<div class="main"><div class="t">' + esc(pname(g, x.id)) + '</div></div><span class="score">' + x.tot + '</span></div>';
      }).join('') + '</div>' +
        (g.finished ? '<button class="primary" style="margin-top:16px" data-act="reopen">Spiel fortsetzen</button>'
          : '<button class="primary" style="margin-top:16px" data-act="do-finish">Spiel beenden' + (open ? ' (' + open + ' Felder offen)' : '') + '</button>');
    } else if (ui.sheet === 'menu') {
      var others = db.players.filter(function (p) { return g.players.indexOf(p.id) < 0; });
      body = '<h3>Spiel</h3><div class="label" style="margin-top:0">Name</div>' +
        '<input class="field" id="g-name" value="' + esc(g.name) + '" placeholder="' + esc('Kniffelino – ' + fmtDate(g.created)) + '" autocomplete="off">' +
        '<div class="label">Spieler in dieser Runde</div><div class="card">' + g.players.map(function (pid) {
          var pl = player(pid) || { color: '#8C8C8C', icon: 'dice' };
          var conf = ui.confirmRemove === pid;
          return '<div class="row">' + avatar(pl) + '<div class="main"><div class="t">' + esc(pname(g, pid)) + '</div></div>' +
            (g.players.length > 1 ? '<button class="' + (conf ? 'danger' : '') + '" data-act="remove-from-game" data-id="' + pid + '" style="font-weight:600;padding:8px 4px">' + (conf ? 'Wirklich?' : 'Entfernen') + '</button>' : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="label">Spieler hinzufügen</div>' +
        '<form class="addline" data-form="add-to-game"><input class="field" id="gp-name" placeholder="Neuer Spieler…" autocomplete="off"><button type="button" class="addbtn" data-act="submit-form" aria-label="Spieler hinzufügen">' + svg(I.plus, 20, 2.6) + '</button></form>' +
        (others.length ? '<div class="card" style="margin-top:12px">' + others.map(function (p) {
          return '<button class="row" data-act="add-existing" data-id="' + p.id + '">' + avatar(p) + '<div class="main"><div class="t">' + esc(p.name) + '</div></div><span style="color:var(--accent)">' + svg(I.plus, 20, 2.4) + '</span></button>';
        }).join('') + '</div>' : '') +
        '<div class="card" style="margin-top:22px"><button class="row plain danger" data-act="delete-game" style="justify-content:center;font-weight:600">' + (ui.confirmDel ? 'Wirklich löschen?' : 'Spiel löschen') + '</button></div>';
    } else if (ui.sheet === 'settings') {
      body = '<h3>Einstellungen</h3><div class="label" style="margin-top:0">Darstellung</div><div class="seg" role="group" aria-label="Darstellung">' +
        [['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']].map(function (t) {
          return '<button data-act="theme" data-v="' + t[0] + '" aria-pressed="' + (db.theme === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="label">Sprache</div><div class="seg" role="group">' +
        [['de', 'Deutsch'], ['en', 'English']].map(function (t) { return '<button data-act="lang" data-v="' + t[0] + '" aria-pressed="' + (lang() === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<div class="label">Daten</div><div class="datarow"><button data-act="export">Backup sichern</button><label class="importbtn">Backup laden<input type="file" id="import" accept="application/json,.json" hidden></label></div>' +
        (ui.flash ? '<p class="note" role="status">' + esc(ui.flash) + '</p>' : '') +
        '<button class="resetbtn danger" data-act="reset-data">' +
        (['Daten zurücksetzen', 'Alle Spiele, Spieler und Statistiken löschen?', 'Wirklich? Endgültig löschen'][ui.resetStep || 0]) + '</button>' +
        (ui.resetStep ? '<button class="linkbtn" data-act="reset-cancel" style="margin:10px auto 0;display:block">Abbrechen</button>' : '');
    } else if (ui.sheet && ui.sheet.indexOf('player:') === 0) {
      var p = player(ui.sheet.slice(7));
      if (!p) return '';
      body = '<h3>Spieler</h3><input class="field" id="p-name" value="' + esc(p.name) + '" autocomplete="off">' +
        '<div class="label">Symbol</div><div class="card" style="padding:12px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;justify-items:center">' +
        ICON_KEYS.map(function (k) { return '<button data-act="p-icon" data-v="' + k + '" aria-label="Symbol ' + k + '" style="border-radius:50%;' + (!p.emoji && p.icon === k ? 'box-shadow:0 0 0 3px var(--accent)' : '') + '">' + avatar({ color: p.color, icon: k }) + '</button>'; }).join('') + '</div>' +
        '<input class="field emojifield' + (p.emoji ? ' on' : '') + '" id="p-emoji" value="' + esc(p.emoji || '') + '" placeholder="Oder eigenes Emoji 🙂" autocomplete="off" style="margin-top:12px">' +
        '<div class="label">Farbe</div><div class="card" style="padding:12px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;justify-items:center">' +
        COLORS.map(function (c) { return '<button data-act="p-color" data-v="' + c + '" aria-label="Farbe ' + c + '" style="width:40px;height:40px;border-radius:50%;background:' + c + ';' + (p.color === c ? 'box-shadow:0 0 0 3px var(--bg),0 0 0 5px var(--accent)' : '') + '"></button>'; }).join('') + '</div>' +
        '<div class="card" style="margin-top:22px"><button class="row plain danger" data-act="delete-player" style="justify-content:center;font-weight:600">' + (ui.confirmDel ? 'Wirklich löschen?' : 'Spieler löschen') + '</button></div>';
    }
    return '<div class="overlay"><button class="scrim" data-act="close-sheet" aria-label="Schließen"></button><div class="panel" role="dialog"><div class="grab"></div><button class="x" data-act="close-sheet" aria-label="Schließen" style="position:absolute;top:14px;right:14px">' + svg(I.x, 16, 2.6) + '</button>' + body + '</div></div>';
  }

  function viewHistory() {
    return '<div class="view">' + topbar('') + '<div class="scroll" data-keep="history" style="padding-bottom:96px">' +
      '<div class="large">Spielverlauf</div><div class="seg" style="margin:0 4px 16px">' +
      [['all', 'Alle'], ['run', 'Laufend'], ['done', 'Beendet']].map(function (f) {
        return '<button data-act="filter" data-v="' + f[0] + '" aria-pressed="' + (ui.filter === f[0]) + '">' + f[1] + '</button>';
      }).join('') + '</div><div id="histlist">' + historyList() + '</div></div>' +
      '<div class="searchbar">' + svg(I.search, 22, 2.4) + '<input id="search" type="search" placeholder="Spiel suchen…" value="' + esc(ui.search) + '" autocomplete="off" aria-label="Spiel suchen"></div></div>';
  }
  function historyList() {
    var q = ui.search.trim().toLowerCase();
    var list = db.games.filter(function (g) {
      if (ui.filter === 'run' && g.finished) return false;
      if (ui.filter === 'done' && !g.finished) return false;
      if (!q) return true;
      var hay = (gtitle(g) + ' ' + g.players.map(function (id) { return pname(g, id); }).join(' ')).toLowerCase();
      return hay.indexOf(q) >= 0;
    }).sort(function (a, b) { return b.updated - a.updated; });
    if (!list.length) return '<div class="empty">' + (db.games.length ? 'Keine Treffer' : 'Noch keine Spiele') + '</div>';
    return '<div class="card">' + list.map(gameRow).join('') + '</div>';
  }

  function computeStats() {
    var done = db.games.filter(function (g) { return g.finished; }).sort(function (a, b) { return a.finished - b.finished; });
    var S = {}, high = null, highUp = null, totalKn = 0, totalPts = 0, entries = 0;
    done.forEach(function (g) {
      var r = ranking(g);
      r.forEach(function (x) {
        if (!player(x.id)) return;
        var t = totals(g, x.id), s = g.s[x.id] || {};
        var st = S[x.id] || (S[x.id] = { id: x.id, games: 0, wins: 0, sum: 0, best: 0, worst: Infinity, kn: 0, bonus: 0, up: 0, strikes: 0, streak: 0, bestStreak: 0 });
        st.name = pname(g, x.id);
        st.games++; st.sum += t.tot; st.best = Math.max(st.best, t.tot); st.worst = Math.min(st.worst, t.tot); st.up += t.up;
        var won = x.place === 1 && g.players.length > 1;
        if (won) { st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else st.streak = 0;
        var k = (s.kn === 50 ? 1 : 0) + (g.rules === 'house' && s.zk ? s.zk / 50 : 0);
        st.kn += k; totalKn += k;
        if (t.bonus) st.bonus++;
        fields(g).forEach(function (f) { if (s[f.key] === 0) st.strikes++; });
        totalPts += t.tot; entries++;
        if (!high || t.tot > high.v) high = { v: t.tot, name: st.name };
        if (!highUp || t.up > highUp.v) highUp = { v: t.up, name: st.name };
      });
    });
    var arr = Object.keys(S).map(function (k) { var s = S[k]; s.avg = Math.round(s.sum / s.games); s.avgUp = Math.round(s.up / s.games); return s; });
    arr.sort(function (a, b) { return b.wins - a.wins || b.avg - a.avg; });
    function top(key) {
      var b = arr.slice().sort(function (x, y) { return y[key] - x[key]; })[0];
      return b && b[key] > 0 ? { v: b[key], name: b.name } : null;
    }
    return {
      done: done.length, players: arr, high: high, highUp: highUp, totalKn: totalKn,
      avgAll: entries ? Math.round(totalPts / entries) : 0,
      wins: top('wins'), kn: top('kn'), avg: top('avg'), streak: top('bestStreak'), bonus: top('bonus'), strikes: top('strikes')
    };
  }

  function viewStats() {
    var st = computeStats();
    if (!st.done) return '<div class="view">' + topbar('') + '<div class="scroll"><div class="large">Statistiken</div><div class="empty">Noch keine beendeten Spiele</div></div></div>';
    function rec(label, r, plain) {
      return '<div class="rec"><span class="rl">' + label + '</span><b>' + (r ? (plain ? r : r.v) : '–') + '</b>' + (r && !plain ? '<em>' + esc(r.name) + '</em>' : '<em>&nbsp;</em>') + '</div>';
    }
    var recs = '<div class="recs">' +
      rec('Spiele', st.done, true) + rec('Ø Punkte', st.avgAll, true) +
      rec('Rekord', st.high) + rec('Meiste Siege', st.wins) +
      rec('Meiste Kniffel', st.kn) + rec('Kniffel gesamt', st.totalKn || '0', true) +
      rec('Bester Schnitt', st.avg) + rec('Längste Siegesserie', st.streak) +
      rec('Bestes Oben', st.highUp) + rec('Meiste Boni', st.bonus) +
      '</div>';
    var maxAvg = Math.max.apply(null, st.players.map(function (p) { return p.avg; })) || 1;
    var anyOpen = st.players.some(function (p) { return ui.openStats[p.id]; });
    function kv(l, v) { return '<div class="kv"><span>' + l + '</span><b>' + v + '</b></div>'; }
    var rows = st.players.map(function (p, i) {
      var open = !!ui.openStats[p.id];
      return '<button class="acc" data-act="stat-toggle" data-id="' + p.id + '" aria-expanded="' + open + '">' +
        '<span class="rank' + (i === 0 ? ' first' : '') + '">' + (i + 1) + '.</span>' + avatar(player(p.id)) +
        '<span><span class="nm" style="display:block">' + esc(p.name) + '</span><span class="sub">' + p.wins + ' Sieg' + (p.wins === 1 ? '' : 'e') + ' · Ø ' + p.avg + '</span><span class="mini"><i style="width:' + Math.round(p.avg / maxAvg * 100) + '%"></i></span></span>' +
        '<span class="chv">' + svg(I.right, 18, 2.4) + '</span></button>' +
        (open ? '<div class="accbody"><div class="kvs">' +
          kv('Spiele', p.games) + kv('Siege', p.wins + ' <small>(' + Math.round(p.wins / p.games * 100) + ' %)</small>') +
          kv('Ø Punkte', p.avg) + kv('Bestwert', p.best) +
          kv('Schlechtester', p.worst) + kv('Ø oben', p.avgUp) +
          kv('Bonus', p.bonus + ' <small>(' + Math.round(p.bonus / p.games * 100) + ' %)</small>') + kv('Kniffel', p.kn) +
          kv('Siegesserie', p.bestStreak) + kv('Gestrichen', p.strikes) +
          '</div></div>' : '');
    }).join('');
    return '<div class="view">' + topbar('') + '<div class="scroll" data-keep="stats"><div class="large">Statistiken</div>' + recs +
      '<div class="label">Rangliste <button data-act="stat-all" data-v="' + (anyOpen ? 'close' : 'open') + '" style="color:var(--accent-text);font-size:15px;font-weight:600">' + (anyOpen ? 'Alle zuklappen' : 'Alle aufklappen') + '</button></div>' +
      '<div class="card">' + rows + '</div></div></div>';
  }

  function viewPlayers() {
    var list = db.players.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'de'); });
    return '<div class="view">' + topbar('') + '<div class="scroll" data-keep="players"><div class="large">Spieler</div>' +
      '<form class="addline" data-form="add-player"><input class="field" id="np-name" placeholder="Neuer Spieler…" autocomplete="off"><button type="button" class="addbtn" data-act="submit-form" aria-label="Spieler anlegen">' + svg(I.plus, 20, 2.6) + '</button></form>' +
      (list.length ? '<div class="card" style="margin-top:16px">' + list.map(function (p) {
        var n = db.games.filter(function (g) { return g.players.indexOf(p.id) >= 0; }).length;
        return '<button class="row" data-act="edit-player" data-id="' + p.id + '">' + avatar(p) + '<div class="main"><div class="t">' + esc(p.name) + '</div><div class="s">' + n + ' Spiel' + (n === 1 ? '' : 'e') + '</div></div><span class="arrow">' + svg(I.right, 18, 2.4) + '</span></button>';
      }).join('') + '</div>' : '<div class="empty">Noch keine Spieler</div>') +
      '</div>' + sheetHtml(null) + '</div>';
  }

  function viewRules() {
    var rows = [
      ['Ein Zug', 'Bis zu drei Würfe. Nach jedem Wurf Würfel zur Seite legen oder wieder mitnehmen. Danach ein freies Feld füllen oder streichen.'],
      ['Einser bis Sechser', 'Nur die Würfel mit der passenden Zahl zählen. 63 oder mehr im oberen Teil: +35 Bonus.'],
      ['Dreierpasch', 'Mindestens drei gleiche. Summe aller Würfel.'],
      ['Viererpasch', 'Mindestens vier gleiche. Summe aller Würfel.'],
      ['Full House', 'Drei gleiche und zwei gleiche. 25 Punkte.'],
      ['Kleine Straße', 'Vier Zahlen in Folge. 30 Punkte.'],
      ['Große Straße', 'Fünf Zahlen in Folge. 40 Punkte.'],
      ['Kniffel', 'Fünf gleiche. 50 Punkte.'],
      ['Chance', 'Beliebiger Wurf. Summe aller Würfel.'],
      ['Hausregeln', 'Jeder weitere Kniffel bringt 50 Extrapunkte.']
    ];
    return '<div class="view">' + topbar('') + '<div class="scroll" data-keep="rules"><div class="large">Spielregeln</div><div class="card">' +
      rows.map(function (r) { return '<div class="row plain" style="display:block"><div class="t">' + r[0] + '</div><div class="s" style="white-space:normal;line-height:1.4">' + r[1] + '</div></div>'; }).join('') +
      '</div></div></div>';
  }

  function viewMissing() {
    return '<div class="view">' + topbar('') + '<div class="scroll"><div class="empty">Dieses Spiel gibt es nicht mehr.</div></div></div>';
  }


  /* ---------- Extras ---------- */

  var undoTimer = null;
  function remember(g, id, key, prev) {
    ui.undo = { g: g.id, id: id, key: key, prev: prev, t: Date.now() };
    clearTimeout(undoTimer);
    undoTimer = setTimeout(function () { ui.undo = null; if (route().name === 'game') render(); }, 6000);
  }
  function undoHtml(g) {
    if (!ui.undo || ui.undo.g !== g.id || ui.sheet || ui.celebrate) return '';
    return '<button class="undo" data-act="undo">' + svg(I.undo, 18, 2.4) + 'Rückgängig</button>';
  }

  function celebrateHtml(g) {
    if (ui.celebrate !== g.id) return '';
    var r = ranking(g);
    var top = r.filter(function (x) { return x.place === 1; });
    var names = top.map(function (x) { return esc(pname(g, x.id)); });
    var title = g.players.length === 1 ? names[0] + ' ist fertig!' : (top.length > 1 ? names.join(' & ') + ' gewinnen!' : names[0] + ' gewinnt!');
    return '<div class="celebrate" data-act="close-celebrate"><canvas id="confetti" aria-hidden="true"></canvas>' +
      '<div class="winner" role="dialog" aria-label="' + title + '"><div class="cup">' + svg(I.cup, 84, 1.6) + '</div><h2>' + title + '</h2><div class="pts">' + top[0].tot + ' Punkte</div>' +
      (r.length > 1 ? '<div class="podium">' + r.slice(0, 3).map(function (x) { return '<div><b>' + x.place + '.</b><span>' + esc(pname(g, x.id)) + '</span><strong>' + x.tot + '</strong></div>'; }).join('') + '</div>' : '') +
      '<button class="primary" data-act="close-celebrate">Weiter</button></div></div>';
  }
  var confettiRun = 0;
  function startConfetti() {
    var c = document.getElementById('confetti');
    if (!c || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var run = ++confettiRun;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = c.clientWidth, H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr;
    var ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    var cs = getComputedStyle(document.documentElement);
    var cols = [cs.getPropertyValue('--accent').trim(), '#FFFFFF', '#1C1C1C', cs.getPropertyValue('--accent-soft').trim(), '#C29B92'];
    var P = [];
    for (var i = 0; i < 160; i++) {
      P.push({ x: W / 2 + (Math.random() - 0.5) * 60, y: H * 0.42, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 15 - 5,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: cols[i % cols.length] });
    }
    var start = performance.now();
    (function frame(now) {
      if (run !== confettiRun || !document.getElementById('confetti')) return;
      var t = now - start;
      ctx.clearRect(0, 0, W, H);
      P.forEach(function (p) {
        p.vy += 0.35; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0, 1 - t / 4200);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
        ctx.restore();
      });
      if (t < 4200) requestAnimationFrame(frame);
    })(start);
  }

  function exportData() {
    var json = JSON.stringify(db, null, 1);
    var d = new Date();
    var name = 'kniffelino-backup-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json';
    try {
      var file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'Kniffelino Backup' }).catch(function () {}); return; }
    } catch (e) {}
    var url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    var link = document.createElement('a'); link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function importData(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d || d.v !== 2 || !Array.isArray(d.games) || !Array.isArray(d.players)) throw new Error('format');
        var pIds = {}; db.players.forEach(function (p) { pIds[p.id] = 1; });
        var gIds = {}; db.games.forEach(function (g) { gIds[g.id] = 1; });
        var addedG = 0;
        d.players.forEach(function (p) { if (!pIds[p.id]) db.players.push(p); });
        d.games.forEach(function (g) { if (!gIds[g.id]) { db.games.push(g); addedG++; } });
        save(); ui.flash = addedG + ' Spiel' + (addedG === 1 ? '' : 'e') + ' importiert';
      } catch (e) { ui.flash = 'Datei konnte nicht gelesen werden'; }
      render();
    };
    fr.readAsText(file);
  }

  var wakeLock = null;
  function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; l.addEventListener('release', function () { wakeLock = null; }); }).catch(function () {});
      } else if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { keepAwake(route().name === 'game'); });
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  /* ---------- Render ---------- */

  var scrollPos = {};
  var HAPSEL = 'button[data-act]';
  var HAPTIC = {
    tick: 6,                                         // Feld antippen, Auswahl
    pick: 14,                                        // Zahl eingetragen
    strike: [10, 40, 10],                            // Streichen
    warn: [18, 50, 18],                              // Löschen / Entfernen
    kniffel: [20, 40, 20, 40, 60],                   // Kniffel eingetragen
    win: [40, 70, 40, 70, 40, 140, 220, 90, 60, 60, 60] // Sieger
  };
  function haptic(kind) { try { if (navigator.vibrate) navigator.vibrate(HAPTIC[kind] || HAPTIC.tick); } catch (e) {} }
  function addHaptics() {
    root.querySelectorAll(HAPSEL).forEach(function (el) {
      if (el.querySelector('.hap')) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.insertAdjacentHTML('beforeend', '<label class="hap" aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>');
    });
  }

  // ---- Sprache: Übersetzung nach dem Rendern ----
  var EN = {
    'Neues Spiel': 'New game', 'Spielverlauf': 'History', 'Statistiken': 'Statistics', 'Spieler': 'Players', 'Spielregeln': 'Rules',
    'Laufende Spiele': 'Games in progress', 'Laufend': 'In progress', 'Beendet': 'Finished', 'Alle': 'All',
    'Bereit für die erste Runde?': 'Ready for the first round?', 'Spielregeln ansehen': 'View rules',
    'Einstellungen': 'Settings', 'Darstellung': 'Appearance', 'System': 'System', 'Hell': 'Light', 'Dunkel': 'Dark',
    'Sprache': 'Language', 'Daten': 'Data', 'Backup sichern': 'Save backup', 'Backup laden': 'Load backup',
    'Daten zurücksetzen': 'Reset data', 'Alle Spiele, Spieler und Statistiken löschen?': 'Delete all games, players and stats?',
    'Wirklich? Endgültig löschen': 'Really? Delete for good', 'Abbrechen': 'Cancel', 'Alle Daten gelöscht': 'All data deleted',
    'Datei konnte nicht gelesen werden': 'Could not read file',
    'Spielname (optional)': 'Game name (optional)', 'Regelvariante': 'Rules', 'Standardregeln': 'Standard', 'Hausregeln': 'House rules',
    'Spiel starten': 'Start game', 'Zuletzt': 'Recent', 'Noch keine Spieler': 'No players yet', 'Noch keine Spiele': 'No games yet',
    'Keine Treffer': 'No results', 'Noch keine beendeten Spiele': 'No finished games yet',
    'Oberer Teil': 'Upper section', 'Unterer Teil': 'Lower section', 'Einser': 'Aces', 'Zweier': 'Twos', 'Dreier': 'Threes',
    'Vierer': 'Fours', 'Fünfer': 'Fives', 'Sechser': 'Sixes', 'Summe oben': 'Upper total', 'Bonus ab 63': 'Bonus at 63',
    'Dreierpasch': 'Three of a kind', 'Viererpasch': 'Four of a kind', 'Full House': 'Full house', 'Kleine Straße': 'Small straight',
    'Große Straße': 'Large straight', 'Kniffel': 'Kniffel', 'Chance': 'Chance', 'Extra-Kniffel': 'Extra Kniffel', 'Gesamt': 'Total',
    'Streichen': 'Scratch', 'Ende': 'End', 'Ergebnis': 'Result', 'Rückgängig': 'Undo', 'Weiter': 'Continue',
    'Endstand': 'Final score', 'Zwischenstand': 'Current score', 'Spiel beenden': 'End game', 'Spiel fortsetzen': 'Resume game',
    'Spiel': 'Game', 'Name': 'Name', 'Spieler in dieser Runde': 'Players in this round', 'Spieler hinzufügen': 'Add player',
    'Entfernen': 'Remove', 'Wirklich?': 'Sure?', 'Spiel löschen': 'Delete game', 'Wirklich löschen?': 'Really delete?',
    'Spieler löschen': 'Delete player', 'Symbol': 'Icon', 'Farbe': 'Color',
    'Rangliste': 'Ranking', 'Alle aufklappen': 'Expand all', 'Alle zuklappen': 'Collapse all',
    'Spiele': 'Games', 'Ø Punkte': 'Avg. points', 'Rekord': 'Record', 'Meiste Siege': 'Most wins', 'Meiste Kniffel': 'Most Kniffels',
    'Kniffel gesamt': 'Total Kniffels', 'Bester Schnitt': 'Best average', 'Längste Siegesserie': 'Longest win streak',
    'Bestes Oben': 'Best upper section', 'Meiste Boni': 'Most bonuses', 'Siege': 'Wins', 'Bestwert': 'Best', 'Schlechtester': 'Worst',
    'Ø oben': 'Avg. upper', 'Bonus': 'Bonus', 'Siegesserie': 'Win streak', 'Gestrichen': 'Scratched',
    'Ein Zug': 'A turn', 'Bis zu drei Würfe. Nach jedem Wurf Würfel zur Seite legen oder wieder mitnehmen. Danach ein freies Feld füllen oder streichen.': 'Up to three rolls. After each roll, set dice aside or take them back. Then fill in or scratch an open box.',
    'Einser bis Sechser': 'Aces to Sixes', 'Nur die Würfel mit der passenden Zahl zählen. 63 oder mehr im oberen Teil: +35 Bonus.': 'Only dice showing that number count. 63 or more in the upper section: +35 bonus.',
    'Mindestens drei gleiche. Summe aller Würfel.': 'At least three of the same. Sum of all dice.',
    'Mindestens vier gleiche. Summe aller Würfel.': 'At least four of the same. Sum of all dice.',
    'Drei gleiche und zwei gleiche. 25 Punkte.': 'Three of one and two of another. 25 points.',
    'Vier Zahlen in Folge. 30 Punkte.': 'Four in a row. 30 points.', 'Fünf Zahlen in Folge. 40 Punkte.': 'Five in a row. 40 points.',
    'Fünf gleiche. 50 Punkte.': 'Five of the same. 50 points.', 'Beliebiger Wurf. Summe aller Würfel.': 'Any roll. Sum of all dice.',
    'Jeder weitere Kniffel bringt 50 Extrapunkte.': 'Every additional Kniffel scores 50 extra points.',
    'Mit Extra-Kniffel: +50 für jeden weiteren Kniffel': 'With Extra Kniffel: +50 for every additional Kniffel',
    'Dieses Spiel gibt es nicht mehr.': 'This game no longer exists.', 'gerade eben': 'just now', 'gestern': 'yesterday',
    'Neuer Spieler…': 'New player…', 'z. B. Spieleabend Freitag': 'e.g. Friday game night', 'Oder eigenes Emoji 🙂': 'Or your own emoji 🙂',
    'Spiel suchen…': 'Search games…', 'Spiel suchen': 'Search games', 'Schließen': 'Close', 'Zurück': 'Back', 'Spieler anlegen': 'Add player',
    'Mär': 'Mar', 'Mai': 'May', 'Okt': 'Oct', 'Dez': 'Dec'
  };
  var EN_RX = [
    [/^Kniffelino – /, 'Kniffelino – '],
    [/^vor (\d+) (Sekunden?|Minuten?|Stunden?|Tagen|Wochen?|Monate?n?|Jahre?n?)$/, function (m, n, u) {
      var k = { S: 'second', Mi: 'minute', St: 'hour', T: 'day', W: 'week', Mo: 'month', J: 'year' };
      var w = k[u.slice(0, 2)] || k[u[0]]; return n + ' ' + w + (n === '1' ? '' : 's') + ' ago'; }],
    [/^(\d+) Spiele?$/, function (m, n) { return n + (n === '1' ? ' game' : ' games'); }],
    [/^(\d+) ausgewählt$/, '$1 selected'],
    [/^noch (\d+)$/, '$1 to go'],
    [/^(\d+) Siege? · Ø (\d+)$/, function (m, n, a) { return n + (n === '1' ? ' win' : ' wins') + ' · avg ' + a; }],
    [/^Spiel beenden \((\d+) Felder offen\)$/, 'End game ($1 open)'],
    [/^(\d+) Spiele? importiert$/, function (m, n) { return n + (n === '1' ? ' game' : ' games') + ' imported'; }],
    [/^(.+) gewinnt!$/, '$1 wins!'], [/^(.+) gewinnen!$/, '$1 win!'], [/^(.+) ist fertig!$/, '$1 is done!'],
    [/^Spiel starten \((\d+)\)$/, 'Start game ($1)'],
    [/^(.+) ist dran$/, "$1's turn"],
    [/^([^,]+), (.+), (offen|\d+)$/, function (m, f, n, v) { return (EN[f] || f) + ', ' + n + ', ' + (v === 'offen' ? 'open' : v); }],
    [/^(.+), offen$/, '$1, open']
  ];
  function lang() { return db.lang || ((navigator.language || 'de').toLowerCase().indexOf('de') === 0 ? 'de' : 'en'); }
  function tr(s) {
    var t = s.trim(); if (!t) return s;
    if (EN[t] !== undefined) return s.replace(t, EN[t]);
    for (var i = 0; i < EN_RX.length; i++) if (EN_RX[i][0].test(t)) return s.replace(t, t.replace(EN_RX[i][0], EN_RX[i][1]));
    return s;
  }
  function translate(el) {
    document.documentElement.lang = lang();
    if (lang() !== 'en') return;
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    el.querySelectorAll('[placeholder],[aria-label]').forEach(function (e) {
      ['placeholder', 'aria-label'].forEach(function (a) { var v = e.getAttribute(a); if (v && v.trim()) e.setAttribute(a, tr(v)); });
    });
  }

  function render() {
    var old = root.querySelector('.scroll[data-keep]');
    if (old) scrollPos[old.getAttribute('data-keep')] = [old.scrollLeft, old.scrollTop];
    var r = route(), html;
    if (r.name === 'new') html = viewNew();
    else if (r.name === 'game') html = viewGame(game(r.id));
    else if (r.name === 'history') html = viewHistory();
    else if (r.name === 'stats') html = viewStats();
    else if (r.name === 'players') html = viewPlayers();
    else if (r.name === 'rules') html = viewRules();
    else html = viewHome();
    root.innerHTML = html;
    translate(root);
    addHaptics();
    var sc = root.querySelector('.scroll[data-keep]');
    if (sc && scrollPos[sc.getAttribute('data-keep')]) { var p = scrollPos[sc.getAttribute('data-keep')]; sc.scrollLeft = p[0]; sc.scrollTop = p[1]; }
    keepAwake(r.name === 'game');
    if (ui.anchor) {
      var el = root.querySelector('[data-act="cell"][data-id="' + ui.anchor.id + '"][data-key="' + ui.anchor.key + '"]');
      var scr = root.querySelector('.scroll');
      if (el && scr) scr.scrollTop += el.getBoundingClientRect().top - ui.anchor.top;
      ui.anchor = null;
    }
    if (ui.celebrate && document.getElementById('confetti') && !document.getElementById('confetti').dataset.on) { document.getElementById('confetti').dataset.on = '1'; startConfetti(); }
  }

  /* ---------- Events ---------- */

  root.addEventListener('click', function (e) {
    if (e.target.closest('.hap') && e.target.tagName !== 'INPUT') return;
    var b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    var act = b.getAttribute('data-act');
    {
      var hv = b.getAttribute('data-v');
      haptic(act === 'do-finish' ? 'win' : /^(delete|remove|reset-data)/.test(act) ? 'warn' :
        act === 'pick' ? (hv === '0' ? 'strike' : ui.active && /^(kn|zk)$/.test(ui.active.key) ? 'kniffel' : 'pick') : 'tick');
    }
    var r = route();
    if (act === 'cell' || act === 'pick') {
      var anc = act === 'cell' ? b : (ui.active && root.querySelector('[data-act="cell"][data-id="' + ui.active.id + '"][data-key="' + ui.active.key + '"]'));
      if (anc) ui.anchor = { id: anc.getAttribute('data-id'), key: anc.getAttribute('data-key'), top: anc.getBoundingClientRect().top };
    }
    var g = r.name === 'game' ? game(r.id) : null;
    if (act !== 'delete-game' && act !== 'delete-player') ui.confirmDel = false;
    if (act !== 'reset-data') ui.resetStep = 0;
    if (act !== 'remove-from-game') ui.confirmRemove = null;

    switch (act) {
      case 'back':
        if (r.name === 'game' || r.name === 'new') go(''); else if (history.length > 1) history.back(); else go('');
        return;
      case 'submit-form': var fm = b.closest('form'); if (fm) fm.requestSubmit(); return;
      case 'new':
        ui.ng = { name: '', rules: 'standard', sel: [], sort: 'recent' }; delete scrollPos.new; go('new'); return;
      case 'nav': go(b.getAttribute('data-to')); return;
      case 'open': go('game/' + b.getAttribute('data-id')); return;
      case 'lang': db.lang = b.getAttribute('data-v'); save(); break;
      case 'theme': db.theme = b.getAttribute('data-v'); save(); applyTheme(); break;
      case 'rules': ui.ng.rules = b.getAttribute('data-v'); break;
      case 'sort': ui.ng.sort = ui.ng.sort === 'recent' ? 'name' : 'recent'; break;
      case 'toggle-sel':
        var id = b.getAttribute('data-id'), i = ui.ng.sel.indexOf(id);
        if (i >= 0) ui.ng.sel.splice(i, 1); else ui.ng.sel.push(id);
        break;
      case 'start':
        if (!ui.ng.sel.length) return;
        var ng = newGame(ui.ng.sel, ui.ng.rules, ui.ng.name.trim());
        ng.players.forEach(function (pid) { var p = player(pid); if (p) { p.lastUsed = Date.now(); ng.names[pid] = p.name; } });
        db.games.push(ng); save();
        location.replace('#game/' + ng.id);
        return;
      case 'cell':
        var cid = b.getAttribute('data-id'), key = b.getAttribute('data-key');
        ui.active = ui.active && ui.active.id === cid && ui.active.key === key ? null : { id: cid, key: key };
        break;
      case 'pick':
        if (!g || !ui.active) return;
        var v = Number(b.getAttribute('data-v'));
        var cur = (g.s[ui.active.id] || {})[ui.active.key];
        remember(g, ui.active.id, ui.active.key, cur);
        setScore(g, ui.active.id, ui.active.key, cur === v ? undefined : v);
        ui.active = null;
        break;
      case 'finish': ui.sheet = 'finish'; ui.active = null; break;
      case 'menu': ui.sheet = 'menu'; ui.active = null; break;
      case 'close-sheet': ui.sheet = null; break;
      case 'settings': ui.sheet = 'settings'; ui.flash = null; break;
      case 'reset-cancel': break;
      case 'reset-data':
        ui.resetStep = (ui.resetStep || 0) + 1;
        if (ui.resetStep >= 3) { db.players = []; db.games = []; save(); ui.resetStep = 0; ui.sheet = null; ui.flash = 'Alle Daten gelöscht'; }
        break;
      case 'do-finish': g.finished = Date.now(); g.updated = Date.now(); save(); ui.sheet = null; ui.celebrate = g.id; break;
      case 'close-celebrate': ui.celebrate = null; break;
      case 'undo':
        if (ui.undo) { var ug = game(ui.undo.g); if (ug) setScore(ug, ui.undo.id, ui.undo.key, ui.undo.prev); ui.undo = null; }
        break;
      case 'export': exportData(); return;
      case 'stat-toggle': var sid = b.getAttribute('data-id'); ui.openStats[sid] = !ui.openStats[sid]; break;
      case 'stat-all': var allOpen = b.getAttribute('data-v') === 'open'; computeStats().players.forEach(function (p) { ui.openStats[p.id] = allOpen; }); break;
      case 'reopen': g.finished = null; g.updated = Date.now(); save(); ui.sheet = null; break;
      case 'add-existing':
        var pe = player(b.getAttribute('data-id'));
        if (pe && g) { g.players.push(pe.id); g.names[pe.id] = pe.name; pe.lastUsed = Date.now(); g.updated = Date.now(); save(); }
        break;
      case 'delete-game':
        if (!ui.confirmDel) { ui.confirmDel = true; break; }
        db.games = db.games.filter(function (x) { return x !== g; }); save(); go(''); return;
      case 'remove-from-game':
        var rid = b.getAttribute('data-id');
        if (ui.confirmRemove !== rid) { ui.confirmRemove = rid; break; }
        g.players = g.players.filter(function (x) { return x !== rid; }); delete g.s[rid]; g.updated = Date.now(); save(); ui.confirmRemove = null;
        break;
      case 'filter': ui.filter = b.getAttribute('data-v'); break;
      case 'edit-player': ui.sheet = 'player:' + b.getAttribute('data-id'); break;
      case 'p-icon': var pi = player(ui.sheet.slice(7)); if (pi) { pi.icon = b.getAttribute('data-v'); delete pi.emoji; save(); } break;
      case 'p-color': var pc = player(ui.sheet.slice(7)); if (pc) { pc.color = b.getAttribute('data-v'); save(); } break;
      case 'delete-player':
        if (!ui.confirmDel) { ui.confirmDel = true; break; }
        var did = ui.sheet.slice(7);
        db.games.forEach(function (x) { if (x.players.indexOf(did) >= 0) x.names[did] = pname(x, did); });
        db.players = db.players.filter(function (x) { return x.id !== did; });
        save(); ui.sheet = null; ui.confirmDel = false;
        break;
    }
    render();
  });

  root.addEventListener('submit', function (e) {
    haptic('pick');
    e.preventDefault();
    var form = e.target.getAttribute('data-form');
    var input = e.target.querySelector('input');
    var name = input.value.replace(/\s+/g, ' ').trim();
    if (!name) return;
    var existing = db.players.filter(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })[0];
    var p = existing || addPlayer(db, name);
    if (form === 'add-player') {
      if (route().name === 'new' && ui.ng.sel.indexOf(p.id) < 0) ui.ng.sel.push(p.id);
    } else if (form === 'add-to-game') {
      var g = game(route().id);
      if (g && g.players.indexOf(p.id) < 0) { g.players.push(p.id); g.names[p.id] = p.name; g.updated = Date.now(); }
    }
    p.lastUsed = Date.now();
    save(); render();
    var again = root.querySelector('#' + input.id); if (again) again.focus();
  });

  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'ng-name') ui.ng.name = t.value;
    if (t.id === 'p-emoji' && ui.sheet) {
      var pe = player(ui.sheet.slice(7));
      if (pe) { var em = firstGrapheme(t.value); if (em) pe.emoji = em; else delete pe.emoji; save(); }
    }
    if (t.id === 'p-name' && ui.sheet) { var pp = player(ui.sheet.slice(7)); if (pp && t.value.trim()) { pp.name = t.value.replace(/\s+/g, ' ').trim(); save(); } }
    if (t.id === 'g-name') { var gg2 = game(route().id); if (gg2) { gg2.name = t.value.replace(/\s+/g, ' ').trim(); save(); } }
    if (t.id === 'search') { ui.search = t.value; var l = document.getElementById('histlist'); if (l) l.innerHTML = historyList(); }
  });

  root.addEventListener('change', function (e) {
    var t = e.target, r = route();
    if (t.id === 'import' && t.files && t.files[0]) { importData(t.files[0]); return; }
    if (t.id === 'p-emoji') { render(); return; }
    if (t.hasAttribute('data-num')) {
      var g = game(r.id); if (!g) return;
      var raw = t.value.trim();
      var v = raw === '' ? undefined : Math.max(0, Math.min(30, Math.round(Number(raw))));
      if (v !== undefined && isNaN(v)) v = undefined;
      remember(g, t.getAttribute('data-id'), t.getAttribute('data-num'), (g.s[t.getAttribute('data-id')] || {})[t.getAttribute('data-num')]);
      setScore(g, t.getAttribute('data-id'), t.getAttribute('data-num'), v);
      render();
    } else if (t.id === 'g-name') {
      var gg = game(r.id); if (gg) { gg.name = t.value.trim(); gg.updated = Date.now(); save(); }
    } else if (t.id === 'p-name') {
      var p = player(ui.sheet.slice(7)); if (p && t.value.trim()) { p.name = t.value.trim(); save(); }
    }
  });

  root.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.hasAttribute('data-num')) e.target.blur();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && (ui.sheet || ui.active)) { ui.sheet = null; ui.active = null; render(); }
  });
  window.addEventListener('hashchange', function () { ui.active = null; ui.sheet = null; render(); });

  var drag = null;
  root.addEventListener('touchstart', function (e) {
    var p = e.target.closest('.panel');
    if (!p || e.target.closest('input')) return;
    if (p.scrollTop > 0 && !e.target.closest('.grab')) return;
    drag = { p: p, y: e.touches[0].clientY, dy: 0 };
  }, { passive: true });
  root.addEventListener('touchmove', function (e) {
    if (!drag) return;
    drag.dy = Math.max(0, e.touches[0].clientY - drag.y);
    drag.p.style.transition = 'none';
    drag.p.style.transform = 'translateY(' + drag.dy + 'px)';
  }, { passive: true });
  root.addEventListener('touchend', function () {
    if (!drag) return;
    var p = drag.p, close = drag.dy > 90;
    drag = null;
    p.style.transition = 'transform .2s ease';
    if (close) { p.style.transform = 'translateY(110%)'; setTimeout(function () { ui.sheet = null; ui.confirmDel = false; render(); }, 190); }
    else p.style.transform = '';
  });

  applyTheme();
  render();
  setInterval(function () { var r = route().name; if (r === 'history' || r === 'home') { if (!root.querySelector('input:focus')) render(); } }, 30000);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
