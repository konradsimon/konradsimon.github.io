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

  var COLORS = ['#E5739D', '#5B8DEF', '#B98A5E', '#8E6CDB', '#5DB37E', '#E88A3A', '#3FB3B0', '#E0604F', '#6C7A89', '#C7A13A'];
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
  var ui = {
    active: null, sheet: null, confirmDel: false,
    ng: { name: '', rules: 'standard', sel: [], sort: 'recent' },
    filter: 'all', search: '', statTab: 'players'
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
    right: '<path d="M9 5l7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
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
  function avatar(p, sm) {
    p = p || { color: '#8E8E93', icon: 'dice' };
    var s = sm ? 16 : 24;
    return '<div class="avatar' + (sm ? ' sm' : '') + '" style="background:' + p.color + '"><svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[p.icon] || ICONS.dice) + '</svg></div>';
  }
  function player(id) { return db.players.filter(function (p) { return p.id === id; })[0]; }
  function pname(g, id) { var p = player(id); return p ? p.name : (g.names[id] || 'Spieler'); }
  function game(id) { return db.games.filter(function (g) { return g.id === id; })[0]; }
  function fmtDate(ts) {
    var d = new Date(ts);
    return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + String(d.getFullYear()).slice(-2);
  }
  function gtitle(g) { return g.name || ('Kniffel – ' + fmtDate(g.created)); }
  function ago(ts) {
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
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
  function go(hash) { ui.active = null; ui.sheet = null; ui.confirmDel = false; location.hash = hash; }

  /* ---------- Views ---------- */

  function topbar(title, opts) {
    opts = opts || {};
    return '<div class="topbar' + (opts.solid ? ' solid' : '') + '">' +
      '<button class="round" data-act="back" aria-label="Zurück">' + svg(I.back, 22, 2.4) + '</button>' +
      (title ? (opts.titleAct ? '<button class="title" data-act="' + opts.titleAct + '"><span>' + esc(title) + '</span><i class="chev">' + svg(I.chev, 14, 2.6) + '</i></button>' : '<div class="title"><span>' + esc(title) + '</span></div>') : '<div></div>') +
      (opts.right || '<div></div>') + '</div>';
  }

  function gameRow(g) {
    var names = g.players.map(function (id) { return esc(pname(g, id)); }).join(', ');
    return '<button class="row" data-act="open" data-id="' + g.id + '">' +
      '<div class="gicon">' + svg(I.dice, 28, 1.8) + '</div>' +
      '<div class="main"><div class="t">' + esc(gtitle(g)) + '</div><div class="s">Kniffel · ' + ago(g.updated) + '</div><div class="s2">' + names + '</div></div>' +
      (g.finished ? '<span class="pill done">Beendet</span>' : '<span class="pill">Laufend</span>') +
      '<span class="arrow">' + svg(I.right, 18, 2.4) + '</span></button>';
  }

  function viewHome() {
    var running = db.games.filter(function (g) { return !g.finished; }).sort(function (a, b) { return b.updated - a.updated; }).slice(0, 3);
    var nav = [
      ['history', 'Spielverlauf', I.list, '#5B8DEF', db.games.length + ' Spiele'],
      ['stats', 'Statistiken', I.chart, '#5DB37E', ''],
      ['players', 'Spieler', I.people, '#8E6CDB', db.players.length + ''],
      ['rules', 'Spielregeln', I.book, '#B98A5E', '']
    ];
    return '<div class="view"><div class="scroll">' +
      '<div class="homehead"><div class="brand"><div class="gicon" style="width:52px;height:52px;border-radius:14px">' + svg(I.dice, 30, 1.8) + '</div><div><h1>Kniffel</h1><p>Spielmittel</p></div></div></div>' +
      '<div style="padding:20px 4px 0"><button class="primary" data-act="new">Neues Spiel</button></div>' +
      (running.length ? '<div class="label">Laufende Spiele</div><div class="card">' + running.map(gameRow).join('') + '</div>' : '') +
      '<div class="label">Mehr</div><div class="card">' + nav.map(function (n) {
        return '<button class="row" data-act="nav" data-to="' + n[0] + '" style="min-height:52px"><div class="navicon" style="background:' + n[3] + '">' + svg(n[2], 18, 2.2) + '</div><div class="main"><div class="t">' + n[1] + '</div></div>' + (n[4] ? '<span style="color:var(--muted)">' + n[4] + '</span>' : '') + '<span class="arrow">' + svg(I.right, 18, 2.4) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="label">Darstellung</div><div class="seg" role="group" aria-label="Darstellung">' +
      [['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']].map(function (t) {
        return '<button data-act="theme" data-v="' + t[0] + '" aria-pressed="' + (db.theme === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '</div></div>';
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
    return '<div class="view">' + topbar('Neues Spiel') + '<div class="scroll">' +
      '<div class="hero"><div class="gicon">' + svg(I.dice, 64, 1.6) + '</div><h2>Kniffel</h2><p>Klassisches Würfelspiel</p></div>' +
      '<div class="label">Spielname (optional)</div><input class="field" id="ng-name" placeholder="z. B. Spieleabend Freitag" value="' + esc(ng.name) + '" autocomplete="off">' +
      '<div class="label">Regelvariante</div><div class="seg">' +
      '<button data-act="rules" data-v="standard" aria-pressed="' + (ng.rules === 'standard') + '">Standardregeln</button>' +
      '<button data-act="rules" data-v="house" aria-pressed="' + (ng.rules === 'house') + '">Hausregeln</button></div>' +
      (ng.rules === 'house' ? '<div class="label" style="margin-top:8px"><small>Mit Extra-Kniffel: +50 für jeden weiteren Kniffel</small></div>' : '') +
      '<div class="label">Spieler <small>' + ng.sel.length + ' ausgewählt</small></div>' +
      '<form class="addline" data-form="add-player"><input class="field" id="np-name" placeholder="Neuer Spieler…" autocomplete="off" enterkeyhint="done"><button class="addbtn" aria-label="Spieler anlegen">' + svg(I.plus, 20, 2.6) + '</button></form>' +
      (list.length ? '<div class="sortchip"><button data-act="sort">' + svg(ng.sort === 'recent' ? I.clock : I.az, 18, 2) + (ng.sort === 'recent' ? 'Zuletzt' : 'A–Z') + '</button></div><div class="card">' + rows + '</div>' : '') +
      '</div><div class="sticky-bottom"><button class="primary" data-act="start"' + (ng.sel.length ? '' : ' disabled') + '>Spiel starten' + (ng.sel.length ? ' (' + ng.sel.length + ')' : '') + '</button></div></div>';
  }

  function viewGame(g) {
    if (!g) return viewMissing();
    var n = g.players.length;
    var cols = 'grid-template-columns: minmax(' + (n > 3 ? 100 : 118) + 'px, 1.3fr) repeat(' + n + ', minmax(' + (n > 3 ? 40 : 64) + 'px, 1fr))';
    var T = {}; g.players.forEach(function (id) { T[id] = totals(g, id); });
    var best = Math.max.apply(null, g.players.map(function (id) { return T[id].tot; }));

    var head = '<div class="pcard"><div class="grid" style="' + cols + '"><div class="glabel">Spieler</div>' +
      g.players.map(function (id) { return '<div class="pname' + (best > 0 && T[id].tot === best ? ' lead' : '') + '">' + esc(pname(g, id)) + '</div>'; }).join('') + '</div></div>';

    function cell(id, f) {
      var v = (g.s[id] || {})[f.key];
      var act = ui.active && ui.active.id === id && ui.active.key === f.key;
      if (f.type === 'num') {
        return '<input class="cellbtn" type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="30" placeholder="–" value="' + (v === undefined ? '' : v) + '" data-num="' + f.key + '" data-id="' + id + '" aria-label="' + f.label + ', ' + esc(pname(g, id)) + '"' + (g.finished ? ' disabled' : '') + '>';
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
      sumrow('Zwischensumme', 'Bonus bei ≥ 63', function (t) {
        return '<b>' + t.up + '</b>' + (t.bonus ? '<small class="ok">+35 Bonus</small>' : '<small>' + t.up + '/63</small>');
      }) +
      '<div class="sec">Unterer Teil</div><div class="scard">' + lower.map(srow).join('') + '</div>' +
      sumrow('Gesamt', '', function (t) { return '<b>' + t.tot + '</b>'; }, 'total');

    return '<div class="view">' + topbar(gtitle(g), { solid: true, titleAct: 'menu', right: '<button class="round right" data-act="finish" aria-label="Spiel beenden">' + svg(I.flag, 24, 1.8) + '</button>' }) +
      '<div class="scroll" data-keep="game-' + g.id + '"><div class="sheetwrap' + (n > 3 ? ' dense' : '') + '" style="min-width:' + ((n > 3 ? 100 : 118) + n * ((n > 3 ? 40 : 64) + 6) + 28) + 'px">' + html + '</div></div>' + sheetHtml(g) + '</div>';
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
        '<input class="field" id="g-name" value="' + esc(g.name) + '" placeholder="' + esc('Kniffel – ' + fmtDate(g.created)) + '" autocomplete="off">' +
        '<div class="label">Spieler hinzufügen</div>' +
        '<form class="addline" data-form="add-to-game"><input class="field" id="gp-name" placeholder="Neuer Spieler…" autocomplete="off"><button class="addbtn" aria-label="Spieler hinzufügen">' + svg(I.plus, 20, 2.6) + '</button></form>' +
        (others.length ? '<div class="card" style="margin-top:12px">' + others.map(function (p) {
          return '<button class="row" data-act="add-existing" data-id="' + p.id + '">' + avatar(p) + '<div class="main"><div class="t">' + esc(p.name) + '</div></div><span style="color:var(--accent)">' + svg(I.plus, 20, 2.4) + '</span></button>';
        }).join('') + '</div>' : '') +
        '<div class="card" style="margin-top:22px"><button class="row plain danger" data-act="delete-game" style="justify-content:center;font-weight:600">' + (ui.confirmDel ? 'Wirklich löschen?' : 'Spiel löschen') + '</button></div>';
    } else if (ui.sheet && ui.sheet.indexOf('player:') === 0) {
      var p = player(ui.sheet.slice(7));
      if (!p) return '';
      body = '<h3>Spieler</h3><input class="field" id="p-name" value="' + esc(p.name) + '" autocomplete="off">' +
        '<div class="label">Symbol</div><div class="card" style="padding:12px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;justify-items:center">' +
        ICON_KEYS.map(function (k) { return '<button data-act="p-icon" data-v="' + k + '" aria-label="Symbol ' + k + '" style="border-radius:50%;' + (p.icon === k ? 'box-shadow:0 0 0 3px var(--accent)' : '') + '">' + avatar({ color: p.color, icon: k }) + '</button>'; }).join('') + '</div>' +
        '<div class="label">Farbe</div><div class="card" style="padding:12px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;justify-items:center">' +
        COLORS.map(function (c) { return '<button data-act="p-color" data-v="' + c + '" aria-label="Farbe ' + c + '" style="width:40px;height:40px;border-radius:50%;background:' + c + ';' + (p.color === c ? 'box-shadow:0 0 0 3px var(--bg),0 0 0 5px var(--accent)' : '') + '"></button>'; }).join('') + '</div>' +
        '<div class="card" style="margin-top:22px"><button class="row plain danger" data-act="delete-player" style="justify-content:center;font-weight:600">' + (ui.confirmDel ? 'Wirklich löschen?' : 'Spieler löschen') + '</button></div>';
    }
    return '<div class="overlay"><button class="scrim" data-act="close-sheet" aria-label="Schließen"></button><div class="panel" role="dialog"><div class="grab"></div>' + body + '</div></div>';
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
    var done = db.games.filter(function (g) { return g.finished; });
    var S = {};
    var high = null;
    done.forEach(function (g) {
      var r = ranking(g);
      r.forEach(function (x) {
        var t = totals(g, x.id), s = g.s[x.id] || {};
        var st = S[x.id] || (S[x.id] = { id: x.id, name: pname(g, x.id), games: 0, wins: 0, sum: 0, best: 0, kn: 0, bonus: 0 });
        st.games++; st.sum += t.tot; st.best = Math.max(st.best, t.tot);
        if (x.place === 1 && g.players.length > 1) st.wins++;
        if (s.kn === 50) st.kn++;
        if (g.rules === 'house' && s.zk) st.kn += s.zk / 50;
        if (t.bonus) st.bonus++;
        if (!high || t.tot > high.tot) high = { tot: t.tot, name: pname(g, x.id) };
      });
    });
    var arr = Object.keys(S).map(function (k) { var s = S[k]; s.avg = Math.round(s.sum / s.games); return s; });
    arr.sort(function (a, b) { return b.wins - a.wins || b.avg - a.avg; });
    return { done: done.length, high: high, players: arr };
  }

  function viewStats() {
    var st = computeStats();
    if (!st.done) return '<div class="view">' + topbar('') + '<div class="scroll"><div class="large">Statistiken</div><div class="empty">Noch keine beendeten Spiele</div></div></div>';
    var mostWins = st.players.slice().sort(function (a, b) { return b.wins - a.wins; })[0];
    var mostKn = st.players.slice().sort(function (a, b) { return b.kn - a.kn; })[0];
    var maxAvg = Math.max.apply(null, st.players.map(function (p) { return p.avg; })) || 1;
    var ov = '<div class="ov">' +
      '<div class="card"><b>' + st.done + '</b><span>Spiele beendet</span></div>' +
      '<div class="card"><b>' + st.high.tot + '</b><span>Höchste Punktzahl</span><em>' + esc(st.high.name) + '</em></div>' +
      '<div class="card"><b>' + mostWins.wins + '</b><span>Meiste Siege</span><em>' + esc(mostWins.name) + '</em></div></div>';
    var bars = '<div class="label">Ø Punkte</div><div class="card"><div class="bars">' +
      st.players.slice().sort(function (a, b) { return b.avg - a.avg; }).map(function (p) {
        return '<div class="bar"><span class="n">' + esc(p.name) + '</span><span class="track"><span class="fill" style="display:block;width:' + Math.round(p.avg / maxAvg * 100) + '%"></span></span><span class="v">' + p.avg + '</span></div>';
      }).join('') + '</div></div>';
    var cards = '<div class="label">Spieler</div>' + st.players.map(function (p) {
      var pl = player(p.id);
      return '<div class="card" style="margin-bottom:12px"><div class="phead">' + avatar(pl) + '<div class="t">' + esc(p.name) + '</div></div><div class="statgrid">' +
        '<div><b>' + p.games + '</b><span>Spiele</span></div>' +
        '<div><b>' + p.wins + '</b><span>Siege</span></div>' +
        '<div><b>' + Math.round(p.wins / p.games * 100) + ' %</b><span>Siegquote</span></div>' +
        '<div><b>' + p.avg + '</b><span>Ø Punkte</span></div>' +
        '<div><b>' + p.best + '</b><span>Bestwert</span></div>' +
        '<div><b>' + p.kn + '</b><span>Kniffel</span></div>' +
        '</div></div>';
    }).join('');
    var knLine = mostKn && mostKn.kn ? '' : '';
    return '<div class="view">' + topbar('') + '<div class="scroll" data-keep="stats"><div class="large">Statistiken</div>' + ov + bars + cards + knLine + '</div></div>';
  }

  function viewPlayers() {
    var list = db.players.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'de'); });
    return '<div class="view">' + topbar('') + '<div class="scroll" data-keep="players"><div class="large">Spieler</div>' +
      '<form class="addline" data-form="add-player"><input class="field" id="np-name" placeholder="Neuer Spieler…" autocomplete="off"><button class="addbtn" aria-label="Spieler anlegen">' + svg(I.plus, 20, 2.6) + '</button></form>' +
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
    return '<div class="view">' + topbar('') + '<div class="scroll"><div class="large">Spielregeln</div><div class="card">' +
      rows.map(function (r) { return '<div class="row plain" style="display:block"><div class="t">' + r[0] + '</div><div class="s" style="white-space:normal;line-height:1.4">' + r[1] + '</div></div>'; }).join('') +
      '</div></div></div>';
  }

  function viewMissing() {
    return '<div class="view">' + topbar('') + '<div class="scroll"><div class="empty">Dieses Spiel gibt es nicht mehr.</div></div></div>';
  }

  /* ---------- Render ---------- */

  var scrollPos = {};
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
    var sc = root.querySelector('.scroll[data-keep]');
    if (sc && scrollPos[sc.getAttribute('data-keep')]) { var p = scrollPos[sc.getAttribute('data-keep')]; sc.scrollLeft = p[0]; sc.scrollTop = p[1]; }
  }

  /* ---------- Events ---------- */

  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    var act = b.getAttribute('data-act');
    var r = route();
    var g = r.name === 'game' ? game(r.id) : null;
    if (act !== 'delete-game' && act !== 'delete-player') ui.confirmDel = false;

    switch (act) {
      case 'back':
        if (r.name === 'game' || r.name === 'new') go(''); else if (history.length > 1) history.back(); else go('');
        return;
      case 'new':
        ui.ng = { name: '', rules: 'standard', sel: [], sort: 'recent' }; go('new'); return;
      case 'nav': go(b.getAttribute('data-to')); return;
      case 'open': go('game/' + b.getAttribute('data-id')); return;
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
        setScore(g, ui.active.id, ui.active.key, cur === v ? undefined : v);
        ui.active = null;
        break;
      case 'finish': ui.sheet = 'finish'; ui.active = null; break;
      case 'menu': ui.sheet = 'menu'; ui.active = null; break;
      case 'close-sheet': ui.sheet = null; break;
      case 'do-finish': g.finished = Date.now(); g.updated = Date.now(); save(); break;
      case 'reopen': g.finished = null; g.updated = Date.now(); save(); ui.sheet = null; break;
      case 'add-existing':
        var pe = player(b.getAttribute('data-id'));
        if (pe && g) { g.players.push(pe.id); g.names[pe.id] = pe.name; pe.lastUsed = Date.now(); g.updated = Date.now(); save(); }
        break;
      case 'delete-game':
        if (!ui.confirmDel) { ui.confirmDel = true; break; }
        db.games = db.games.filter(function (x) { return x !== g; }); save(); go(''); return;
      case 'filter': ui.filter = b.getAttribute('data-v'); break;
      case 'edit-player': ui.sheet = 'player:' + b.getAttribute('data-id'); break;
      case 'p-icon': var pi = player(ui.sheet.slice(7)); if (pi) { pi.icon = b.getAttribute('data-v'); save(); } break;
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
    e.preventDefault();
    var form = e.target.getAttribute('data-form');
    var input = e.target.querySelector('input');
    var name = input.value.trim();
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
    if (t.id === 'search') { ui.search = t.value; var l = document.getElementById('histlist'); if (l) l.innerHTML = historyList(); }
  });

  root.addEventListener('change', function (e) {
    var t = e.target, r = route();
    if (t.hasAttribute('data-num')) {
      var g = game(r.id); if (!g) return;
      var raw = t.value.trim();
      var v = raw === '' ? undefined : Math.max(0, Math.min(30, Math.round(Number(raw))));
      if (v !== undefined && isNaN(v)) v = undefined;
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

  applyTheme();
  render();
  setInterval(function () { var r = route().name; if (r === 'history' || r === 'home') { if (!root.querySelector('input:focus')) render(); } }, 30000);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
