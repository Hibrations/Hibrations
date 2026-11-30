// nagavar.js · the game's everyday half on the Portal's home (2026-11-30, Lek: "rebuild the portal so it matches the new
// pc builds and features ... an AO related feature ... which exercises relate to who and what the AO features it connects to").
//
// One block at the top of home, in the game's look:
//   · the jetty at this hour: a still from the game (art/jetty_<dawn|day|dusk|night>.webp, picked by the real sun over Viborg)
//   · A's newest brief in three lines, "Read all" opens it whole (director.js's own brief sheet)
//   · the table: the ten as faces, with who has something for him (letters waiting, a talk unread). A tap opens their
//     letters when they have some, else their talk (director.js's sheet, the village's own thread)
//   · Letters: the cards waiting for his yes. Yes and no in one tap, "More details" from what the phone already has (no run),
//     the C2 conflict rule when the other device answered first (director.js answer() and take())
//   · Sheet and Chronicle, read only, from what the bridge already sends (content.characters, content.skills, the ledger)
//   · Who and what: for each of the ten, the temple practices of their house, what the game logs for their bond, their
//     lessons and scenes with Standard or AO marked, and their hours in the Old Country. Its words come only from the PC
//     (content.skills.nagavar, made by village/content/mk2/portal_map.js), so the public site carries none of them.
// Reads only, except the answer (an outbox item, as the village sends it). Stores: none of its own; it reads village_v1
// (the content, the ledger), village_read_v1 and IndexedDB lysningen/threads, and portal_dir_v1 through director.js.
(function () {
  'use strict';
  if (window.NagavarHome) return;
  const TS = window.TempleShell, Talk = window.TempleTalk;
  const D = () => window.TempleDirector;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = (v) => (Array.isArray(v) ? v : []);
  const ORDER = ['a', 'thorn', 'hekka', 'rak', 'garr', 'nokka', 'ngoen', 'paa', 'malee', 'kham'];
  const NAME = { a: 'A', thorn: 'Thorn', hekka: 'Hekka', rak: 'Rak', garr: 'Garr', nokka: 'Nokka', ngoen: 'Ngoen', paa: 'Paa', malee: 'Malee', kham: 'Kham' };
  const WHO = { a: 'a', thorn: 'halohorns.d', hekka: 'esoteric.d', rak: 'cupidity.d', garr: 'fitness.d', nokka: 'hibrations.d', ngoen: 'kaching.d', paa: 'hobby.d', malee: 'baby.d', kham: 'hub.d' };
  const HOUSE = { thorn: 'halohorns', hekka: 'esoteric', rak: 'cupidity', garr: 'fitness', nokka: 'hibrations', ngoen: 'kaching', paa: 'hobby', malee: 'baby', kham: 'hub' };
  const HOUSE_NAME = { halohorns: 'the temple app', esoteric: 'the sky and the current', cupidity: 'the horns', fitness: 'the body', hibrations: 'the page', kaching: 'the ledger', hobby: 'play', baby: 'what is coming', hub: 'the hub' };
  const nameOf = (id) => { try { return D() ? D().nameOf(id) : NAME[id]; } catch (e) { return NAME[id]; } };
  const content = () => { const c = D() && D().content(); return (c && c.data) || null; };

  // ── who a card belongs to ──
  function cardWho(k) {
    const ag = String(k.agent || '').toLowerCase(), w = String(k.who || '').toLowerCase();
    if (ag === 'aletheia' || w === 'a' || k.house === 'longhouse') return 'a';
    if (NAME[ag]) return ag;
    const byName = ORDER.find((id) => NAME[id].toLowerCase() === w); if (byName) return byName;
    const byHouse = ORDER.find((id) => HOUSE[id] && HOUSE[id] === k.house); return byHouse || 'a';
  }
  const openCards = () => Object.values(D() ? D().cards() : {}).filter((k) => k && k.state === 'open');

  // ── the hour: the real sun over Viborg (the game's own place), low-precision solar formulae as the village uses ──
  const VIBORG = { lat: 56.45, lon: 9.40 };
  function sunAlt(date) {
    const rad = Math.PI / 180, d = date.getTime() / 86400000 - 10957.5;
    const g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = (23.439 - 0.00000036 * d) * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    const H = (gmst * 15 + VIBORG.lon) * rad - ra, lat = VIBORG.lat * rad;
    return { alt: Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)) / rad, west: Math.sin(H) > 0 };
  }
  function now() { const p = new URLSearchParams(location.search).get('nvat'); const t = p ? new Date(p) : null; return t && !isNaN(t) ? t : new Date(); }
  function lightOf(date) {
    const s = sunAlt(date);
    if (s.alt > 6) return 'day';
    if (s.alt < -9) return 'night';
    return s.west ? 'dusk' : 'dawn';
  }
  const LIGHT_WORD = { dawn: 'dawn', day: 'day', dusk: 'dusk', night: 'night' };

  // ── unread talk, read from the village's own records ──
  let unread = {};
  async function countUnread() {
    if (!Talk || !Talk.getThread) return;
    const at = obj(read('village_read_v1', null)), out = {};
    for (const id of ORDER) {
      try {
        const rec = await Talk.getThread(WHO[id]);
        const last = rec.threads.flatMap((t) => t.rows).filter((r) => !r.me && !r.sys).map((r) => r.at).sort().pop();
        out[id] = !!(last && (!at[WHO[id]] || at[WHO[id]] < last));
      } catch (e) { out[id] = false; }
    }
    const changed = JSON.stringify(out) !== JSON.stringify(unread); unread = out;
    if (changed) paintTable();
  }

  // ── the block on home ──
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (cls, label, fn, id) => { const b = el('button', cls, label); b.type = 'button'; if (id) b.id = id; b.addEventListener('click', fn); return b; };
  function face(id, size) { const i = el('img', 'nv-face'); i.src = 'faces/' + id + '.webp'; i.alt = ''; i.width = size; i.height = size; i.loading = 'lazy'; return i; }
  function briefLines(text, n) {
    return String(text || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/^#+\s*/, '').replace(/^\s*[-*•]\s+/, '').replace(/\*\*|__|`/g, '').replace(/\*([^*]+)\*/g, '$1').trim()).filter(Boolean).slice(0, n);
  }

  function fill() {
    const slot = document.getElementById('slot-nagavar'); if (!slot || !D()) return;
    slot.hidden = false;
    const t = now(), lt = lightOf(t);
    let box = document.getElementById('nv-hold');
    if (!box) {
      slot.textContent = '';
      box = el('section', 'ts-card nv-hold'); box.id = 'nv-hold'; box.setAttribute('aria-labelledby', 'nv-title');
      box.innerHTML = '<figure class="nv-still"><img id="nv-still" alt="" width="800" height="600"><figcaption><b id="nv-hh"></b><span id="nv-where"></span></figcaption></figure>'
        + '<h2 id="nv-title" class="nv-h">Nagavar</h2><p class="nv-light" id="nv-light"></p>'
        + '<div class="nv-brief"><img class="nv-face nv-a" src="faces/a.webp" alt="" width="56" height="56"><div><b class="nv-who">A</b><ul id="nv-lines" class="nv-lines"></ul><span class="nv-small" id="nv-bwhen"></span></div></div>'
        + '<div class="nv-row" id="nv-brow"></div>'
        + '<div class="nv-sec" id="nv-tablehead">The table</div><div class="nv-table" id="nv-table" role="list"></div>'
        + '<div class="nv-row" id="nv-doors"></div>';
      slot.appendChild(box);
      const brow = box.querySelector('#nv-brow');
      brow.appendChild(btn('ts-btn', 'Read all', () => D().brief(), 'nv-readall'));
      brow.appendChild(btn('ts-btn', 'Talk with A', () => D().open('a'), 'nv-talka'));
      const doors = box.querySelector('#nv-doors');
      doors.appendChild(btn('ts-btn nv-letters', 'Letters', () => openLetters(null), 'nv-open-letters'));
      doors.appendChild(btn('ts-btn', 'Sheet and Chronicle', openSheet, 'nv-open-sheet'));
      doors.appendChild(btn('ts-btn', 'Who and what', openMap, 'nv-open-map'));
    }
    const img = box.querySelector('#nv-still'), src = 'art/jetty_' + lt + '.webp';
    if (img.getAttribute('src') !== src) { img.src = src; img.alt = 'The jetty in Nagavar at ' + LIGHT_WORD[lt] + ', Lek and A standing on it'; img.dataset.light = lt; }
    box.querySelector('#nv-hh').textContent = t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    box.querySelector('#nv-where').textContent = 'The jetty · ' + LIGHT_WORD[lt];
    const L = D().light(); box.querySelector('#nv-light').innerHTML = '<i class="ts-dot ' + esc(L.cls) + '"></i>' + esc(L.text) + (L.cls === 'ts-ok' ? '' : (D().bridge() ? ' · letters and talk wait for the PC' : ' · pair in the village to bring the PC here'));
    const b = D().briefs()[0], ul = box.querySelector('#nv-lines');
    ul.textContent = '';
    if (b) { briefLines(b.text, 3).forEach((l) => ul.appendChild(el('li', '', l))); box.querySelector('#nv-bwhen').textContent = (b.kind === 'day' ? 'Day brief' : 'Evening brief') + ' · ' + Talk.dayOf(b.at).toLowerCase() + ' ' + new Date(b.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
    else { ul.appendChild(el('li', '', 'No brief on this phone yet. Her briefs arrive when the phone has reached the PC.')); box.querySelector('#nv-bwhen').textContent = ''; }
    box.querySelector('#nv-readall').hidden = !b;
    const n = openCards().length, lb = box.querySelector('#nv-open-letters');
    lb.textContent = n ? 'Letters · ' + n + ' waiting' : 'Letters'; lb.classList.toggle('nv-gold', !!n);
    paintTable();
    countUnread();
    if (cur) paint();
  }
  function paintTable() {
    const tb = document.getElementById('nv-table'); if (!tb) return;
    const byWho = {}; openCards().forEach((k) => { const w = cardWho(k); byWho[w] = (byWho[w] || 0) + 1; });
    tb.textContent = '';
    for (const id of ORDER) {
      const s = el('button', 'nv-seat'); s.type = 'button'; s.setAttribute('role', 'listitem'); s.dataset.who = id;
      // the home curtain on Cupidity (HANDOFF "Lek's to decide"): Rak sits at the table, but nothing of his is marked on home
      const k = id === 'rak' ? 0 : byWho[id] || 0, u = id === 'rak' ? false : !!unread[id];
      s.setAttribute('aria-label', nameOf(id) + (k ? ', ' + k + (k === 1 ? ' letter' : ' letters') + ' waiting' : '') + (u ? ', unread talk' : ''));
      s.appendChild(face(id, 52)); s.appendChild(el('span', 'nv-nm', nameOf(id)));
      if (k) s.appendChild(el('span', 'nv-badge', String(k)));
      else if (u) s.appendChild(el('span', 'nv-badge nv-dot', ''));
      if (k || u) s.classList.add('nv-has');
      s.addEventListener('click', () => { if (k) openLetters(id); else D().open(id); });
      tb.appendChild(s);
    }
  }

  // ── the sheet over home: letters, the sheet and chronicle, who and what ──
  let cur = null, ui = null, lastFocus = null;
  function sheet() {
    if (ui) return ui;
    const root = el('div', 'nv-over'); root.id = 'nv-over'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'nv-otitle');
    root.innerHTML = '<div class="nv-otop"><button type="button" class="ts-back nv-close" id="nv-close" aria-label="Close"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><h2 id="nv-otitle"></h2></div><div class="nv-obody" id="nv-obody"></div>';
    document.body.appendChild(root);
    root.querySelector('#nv-close').addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) close(); });
    ui = { root, title: root.querySelector('#nv-otitle'), body: root.querySelector('#nv-obody') };
    return ui;
  }
  function show(c) {
    sheet(); if (!cur) lastFocus = document.activeElement;
    cur = c; ui.root.hidden = false; document.documentElement.style.overflow = 'hidden';
    paint(); ui.body.scrollTop = 0; ui.root.querySelector('#nv-close').focus({ preventScroll: true });
  }
  function close() {
    if (!ui || !cur) return; cur = null; ui.root.hidden = true; document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function paint() { if (!cur) return; if (cur.mode === 'letters') paintLetters(); else if (cur.mode === 'sheet') paintSheet(); else if (cur.mode === 'map') paintMap(); }
  const openLetters = (who) => show({ mode: 'letters', who: who || null, more: new Set() });
  const openSheet = () => show({ mode: 'sheet' });
  const openMap = () => show({ mode: 'map', filter: 'all', who: null, q: '' });

  // Letters
  const CARD_KIND = { yes: 'Needs your yes', email: 'An email to copy', goal: 'A goal plan', proposal: 'An instruction change', suggestion: 'A suggestion', hire: 'A hire', retire: 'A retirement', install: 'An install, for you to do', plan: 'A Body Temple plan', offer: 'A proposal for a temple', skill: 'A skill to install', moved: 'A file moved aside' };
  const YES_TOPIC = { spend: 'A spend: needs your yes', post: 'A post or publication: needs your yes', install: 'An install: needs your yes', instructions: 'An instruction change: needs your yes' };
  const kindOf = (k) => (k.kind === 'yes' && YES_TOPIC[k.topic]) || CARD_KIND[k.kind] || 'A card';
  const LABELS = { suggestion: ['Yes, make it a task', 'Not now'], moved: ['Move it back', 'Leave it there'], hire: ['Yes, hire', 'No'], skill: ['Yes, install it', 'No'], install: ['Yes, I’ll install it', 'No'], email: ['Got it', null] };
  const when = (iso) => { try { return Talk.dayOf(iso) + ' ' + new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  function moreHtml(k) {
    const m = obj(k.more), md = (s) => '<div class="ts-md">' + Talk.talkMd(s) + '</div>', part = (t, h) => (h ? '<h4>' + t + '</h4>' + h : '');
    return (k.content ? '<pre class="nv-pre">' + esc(k.content) + '</pre>' : '') + part('Why', m.reason ? md(m.reason) : '') + part('What was asked', m.asked ? md(m.asked) : '')
      + part(esc(k.who || '') + '’s whole answer', m.answer ? md(m.answer) : '') + part('Saved in', m.file ? '<div>' + esc(m.file) + '</div>' : '');
  }
  function paintLetters() {
    const who = cur.who; ui.title.textContent = who ? 'Letters from ' + nameOf(who) : 'Letters';
    const B = ui.body; B.textContent = '';
    if (who) { const r = el('div', 'nv-row'); r.appendChild(btn('ts-btn', 'Talk with ' + nameOf(who), () => { close(); D().open(who); })); r.appendChild(btn('ts-btn', 'Everyone’s letters', () => { cur.who = null; paintLetters(); })); B.appendChild(r); }
    const all = Object.values(D().cards()).filter((k) => k && (!who || cardWho(k) === who));
    const open = all.filter((k) => k.state === 'open').sort((a, b) => (String(a.at) < String(b.at) ? 1 : -1));
    const past = all.filter((k) => k.state !== 'open').sort((a, b) => (String(a.answered || a.at) < String(b.answered || b.at) ? 1 : -1)).slice(0, 8);
    if (!D().bridge() && !all.length) B.appendChild(el('p', 'nv-quiet', 'Not paired with the PC yet. Pair once in the village (Lysningen); the letters arrive here on the next sync.'));
    else if (!open.length) B.appendChild(el('p', 'nv-quiet', 'No letters waiting. Anything that needs your yes arrives here and waits until you answer. Nothing expires.'));
    const L = D().light(); if (open.length && L.cls !== 'ts-ok') B.appendChild(el('p', 'nv-note', 'The PC is not reached right now. Your answers wait on this phone and go when it is.'));
    open.forEach((k) => B.appendChild(cardEl(k)));
    if (past.length) { B.appendChild(el('div', 'nv-sec', 'Answered')); past.forEach((k) => B.appendChild(cardEl(k))); }
  }
  function cardEl(k) {
    const c = el('article', 'nv-card' + (k.house === 'cupidity' ? ' nv-private' : '')); c.dataset.card = k.id;
    const w = cardWho(k);
    const top = el('div', 'nv-ctop'); top.appendChild(face(w, 36)); top.appendChild(el('span', 'nv-meta', kindOf(k) + ' · ' + (k.who || nameOf(w)) + ' · ' + when(k.at))); c.appendChild(top);
    c.appendChild(el('div', 'nv-what', k.what || ''));
    if (k.why) c.appendChild(el('div', 'nv-why', k.why));
    const more = moreHtml(k);
    if (more) {
      const d = el('details', 'nv-more'); d.open = cur.more.has(k.id);
      d.innerHTML = '<summary>More details</summary>' + more;
      d.addEventListener('toggle', () => { if (d.open) cur.more.add(k.id); else cur.more.delete(k.id); });
      c.appendChild(d);
    }
    if (k.state === 'open') {
      const acts = el('div', 'nv-acts'), lab = LABELS[k.kind] || ['Yes', 'No'];
      if ((k.kind === 'email' || k.kind === 'install') && k.content) acts.appendChild(btn('ts-btn', k.kind === 'email' ? 'Copy' : 'Copy the steps', (e) => Talk.copyText(k.content, e.currentTarget)));
      acts.appendChild(btn('ts-btn nv-yes', lab[0], () => { D().answer(k.id, 'yes'); paintLetters(); fill(); }));
      if (lab[1]) acts.appendChild(btn('ts-btn nv-no', lab[1], () => { D().answer(k.id, 'no'); paintLetters(); fill(); }));
      acts.appendChild(btn('ts-btn nv-change', 'Talk about it', () => { close(); D().open(w); }));
      c.appendChild(acts);
    } else {
      const p = el('p', 'nv-done');
      p.textContent = (k.state === 'yes' ? 'yes' : k.state === 'no' ? 'no' : k.state) + (k.answered ? ' · ' + when(k.answered) : '') + (k.noWhy ? ' · ' + k.noWhy : '');
      if (k.otherDevice && k.mine) { const s = el('span', 'nv-warn', ' · answered on the other device first; your ' + (k.mine.choice === 'yes' ? 'yes' : 'no') + ' here didn’t count'); p.appendChild(s); }
      else if (k.mine && k.state === k.mine.choice && !k.at2) { /* this phone's answer; the PC's card confirms it on the next sync */ }
      c.appendChild(p);
    }
    return c;
  }

  // Sheet and Chronicle
  function powers() {
    const c = content(), d = c && c.skills; if (!d || !Array.isArray(d.powers)) return null;
    const v = obj(read('village_v1', null)), sh = obj(v.sheet), ledger = obj(sh.ledger), best = obj(sh.best), declared = obj(sh.declared);
    const rows = Object.values(ledger).filter(Array.isArray);
    const counts = (def) => rows.filter(([src, pid]) => (src === 'told' ? pid === def.id : arr(def.sources).some((s) => s.store === src && (!s.ids || s.ids.includes(pid)) && (!s.not || !s.not.includes(pid))))).length;
    const tiers = arr(d.tiers).length ? d.tiers : ['Foundation', 'Cultivation', 'Integration', 'Mastery'];
    return { tiers, seed: d.seed || 'A seed.', out: d.powers.map((def) => {
      const src = def.sameAs ? d.powers.find((p) => p.id === def.sameAs) || def : def, n = counts(src), th = arr(def.thresholds);
      const reached = th.filter((x) => n >= x).length, tier = Math.max(reached, obj(declared[def.id]).tier || 0, best[def.id] || 0);
      const lo = th[tier - 1] || 0, hi = th[tier], toward = tier >= 4 || hi == null ? 1 : tier > reached ? 0 : Math.max(0, Math.min(1, (n - lo) / (hi - lo)));
      return { def, n, tier, toward };
    }) };
  }
  function paintSheet() {
    ui.title.textContent = 'Sheet and Chronicle';
    const B = ui.body; B.textContent = '';
    const c = content(), lek = c && c.characters && c.characters.lek;
    const card = el('section', 'nv-card');
    if (lek) {
      card.appendChild(el('div', 'nv-what', (lek.name || 'Lek') + (lek.title ? ', ' + lek.title : '')));
      arr(lek.lines).slice(0, 2).forEach((l) => card.appendChild(el('p', 'nv-why', l)));
    } else card.appendChild(el('p', 'nv-quiet', 'Your sheet arrives from the PC with the first sync after pairing.'));
    B.appendChild(card);
    const P = powers();
    if (P) {
      B.appendChild(el('div', 'nv-sec', 'Powers · growth only'));
      const box = el('section', 'nv-card');
      P.out.forEach((p) => {
        const r = el('div', 'nv-power');
        r.innerHTML = '<div class="nv-ptop"><b>' + esc(p.def.name) + '</b><span>' + esc(p.tier ? P.tiers[p.tier - 1] : 'Seed') + '</span></div>'
          + (p.def.sub ? '<div class="nv-small">' + esc(p.def.sub) + (p.n ? ' · ' + p.n + ' practice' + (p.n === 1 ? '' : 's') : '') + '</div>' : '')
          + '<div class="nv-bar" role="img" aria-label="' + Math.round(p.toward * 100) + ' percent toward the next tier"><i style="width:' + Math.round(p.toward * 100) + '%"></i></div>';
        box.appendChild(r);
      });
      box.appendChild(el('p', 'nv-small', 'Counted from the temples’ logs on this phone, as the village counts them. Bonds and charge live in the game’s save on the PC.'));
      B.appendChild(box);
    }
    B.appendChild(el('div', 'nv-sec', 'The Chronicle'));
    const ch = D().chronicle().slice(-30).reverse(), cb = el('section', 'nv-card');
    if (ch.length) ch.forEach((x) => { const p = el('p', 'nv-chron'); p.textContent = x.text; p.appendChild(el('span', 'nv-small', ' · ' + Talk.dayOf(x.at))); cb.appendChild(p); });
    else cb.appendChild(el('p', 'nv-quiet', 'Nothing in the Chronicle on this phone yet. It fills from the PC.'));
    B.appendChild(cb);
  }

  // Who and what (the AO map). Words only from the PC.
  const MODE = { standard: 'Standard', ao: 'AO' };
  const tag = (m) => '<span class="nv-tag nv-' + (m === 'ao' ? 'ao' : 'st') + '">' + MODE[m === 'ao' ? 'ao' : 'standard'] + '</span>';
  const hours = (h) => (h ? String(h[0]).padStart(2, '0') + ':00 to ' + String(h[1] % 24).padStart(2, '0') + ':00' : '');
  function paintMap() {
    ui.title.textContent = 'Who and what';
    const B = ui.body; B.textContent = '';
    const c = content(), M = c && c.skills && c.skills.nagavar;
    if (!M || !M.people) {
      B.appendChild(el('p', 'nv-quiet', 'This page’s words come from the PC, never from the public site. Pair in the village and let the phone reach the PC once; then it shows which practice grows whom, and which Standard and AO lessons and scenes each bond leads to.'));
      return;
    }
    B.appendChild(el('p', 'nv-small', 'From the game on the PC, ' + Talk.dayOf(M.at).toLowerCase() + '. A practice grows its house; what you log in the game moves the bond and the charge; the bond opens lessons and scenes.'));
    const bar = el('div', 'nv-row nv-filter'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Show');
    [['all', 'Everything'], ['standard', 'Standard'], ['ao', 'AO']].forEach(([f, label]) => { const b = btn('ts-btn' + (cur.filter === f ? ' nv-on' : ''), label, () => { cur.filter = f; paintMap(); }); b.setAttribute('aria-pressed', String(cur.filter === f)); b.dataset.filter = f; bar.appendChild(b); });
    B.appendChild(bar);
    const lab = el('label', 'nv-small', 'Find a practice'); lab.setAttribute('for', 'nv-q'); B.appendChild(lab);
    const q = el('input', 'nv-q'); q.id = 'nv-q'; q.type = 'search'; q.value = cur.q; q.placeholder = 'e.g. solar breath, sauna, fuel cycle'; q.autocomplete = 'off';
    B.appendChild(q);
    const hits = el('div', 'nv-hits'); hits.id = 'nv-hits'; B.appendChild(hits);
    const paintHits = () => {
      hits.textContent = ''; const s = cur.q.trim().toLowerCase(); if (s.length < 2) return;
      const ex = arr(M.exercises).filter((e) => String(e.name).toLowerCase().includes(s) || String(e.temple).toLowerCase().includes(s)).slice(0, 12);
      const kinds = Object.keys(obj(M.kinds)).filter((k) => k.replace('_', ' ').includes(s));
      if (!ex.length && !kinds.length) { hits.appendChild(el('p', 'nv-quiet', 'Nothing by that name.')); return; }
      kinds.forEach((k) => { const K = M.kinds[k]; const r = el('button', 'nv-hit'); r.type = 'button'; r.innerHTML = '<b>' + esc(k.replace('_', ' ')) + '</b> · logged in the game · ' + (K.bond ? esc(nameOf(K.bond)) + '’s bond, ' : '') + '+' + K.charge + ' charge'; if (K.bond) r.addEventListener('click', () => { cur.who = K.bond; paintMap(); }); hits.appendChild(r); });
      ex.forEach((e) => { const r = el('button', 'nv-hit'); r.type = 'button'; r.innerHTML = '<b>' + esc(e.name) + '</b> · ' + esc(e.temple) + (e.who ? ' → ' + esc(nameOf(e.who)) : '') + (e.powers && e.powers.length ? ' · grows ' + esc(e.powers.join(', ')) : ''); if (e.who) r.addEventListener('click', () => { cur.who = e.who; paintMap(); }); hits.appendChild(r); });
    };
    q.addEventListener('input', () => { cur.q = q.value; paintHits(); });
    paintHits();
    const keep = (m) => cur.filter === 'all' || cur.filter === m;
    ORDER.forEach((id) => {
      const p = obj(M.people[id]); const d = el('details', 'nv-person'); d.dataset.who = id; d.open = cur.who === id;
      d.addEventListener('toggle', () => { if (d.open) cur.who = id; else if (cur.who === id) cur.who = null; });
      const lessons = arr(p.tree && p.tree.nodes).filter((n) => keep(n.mode)), scenes = arr(p.scenes).filter((s) => keep(s.mode));
      const ex = arr(M.exercises).filter((e) => e.who === id);
      const nAo = arr(p.tree && p.tree.nodes).filter((n) => n.mode === 'ao').length + arr(p.scenes).filter((s) => s.mode === 'ao').length;
      const sum = el('summary', 'nv-psum'); sum.appendChild(face(id, 44));
      const t = el('span'); t.innerHTML = '<b>' + esc(nameOf(id)) + '</b><span class="nv-small">' + esc(p.house ? 'the house of ' + (HOUSE_NAME[p.house] || p.house) : 'beside you') + ' · ' + ex.length + ' practice' + (ex.length === 1 ? '' : 's') + (nAo ? ' · ' + nAo + ' AO' : '') + '</span>';
      sum.appendChild(t); d.appendChild(sum);
      let h = '';
      const bk = arr(p.bondKinds);
      h += '<h4>Grows the bond in the game</h4>' + (bk.length ? '<ul>' + bk.map((k) => '<li><b>' + esc(k.kind.replace('_', ' ')) + '</b> · +' + k.charge + ' charge' + (k.grows.length ? ', ' + esc(k.grows.join(', ')) : '') + '</li>').join('') + '</ul><p class="nv-small">Plus a real talk with ' + esc(nameOf(id)) + '. Each counts once a day; a step needs both.</p>' : '<p class="nv-small">' + (id === 'a' ? 'A is always at your right shoulder; her bond is not counted.' : 'Nothing in the game logs toward ' + esc(nameOf(id)) + ' yet.') + '</p>');
      if (ex.length) {
        const byT = {}; ex.forEach((e) => { (byT[e.temple] = byT[e.temple] || []).push(e.name); });
        h += '<h4>Temple practices of this house</h4>' + Object.keys(byT).map((tn) => '<details class="nv-ex"><summary>' + esc(tn) + ' · ' + byT[tn].length + '</summary><p class="nv-small">' + byT[tn].map(esc).join(' · ') + '</p></details>').join('');
      }
      if (p.tree) h += '<h4>' + esc(p.tree.title) + '</h4>' + (p.tree.voice ? '<p class="nv-voice">“' + esc(p.tree.voice) + '”</p>' : '') + (lessons.length ? '<ol class="nv-lessons">' + lessons.map((n) => '<li>' + tag(n.mode) + ' <b>' + esc(n.name) + '</b><span class="nv-small"> ' + esc(n.lesson) + (n.opens ? ' Opens a scene.' : '') + '</span></li>').join('') + '</ol>' : '<p class="nv-small">None in this view.</p>');
      if (arr(p.scenes).length) h += '<h4>Scenes</h4>' + (scenes.length ? '<ul class="nv-scenes">' + scenes.map((s) => '<li>' + tag(s.mode) + ' <b>' + esc(s.title) + '</b><span class="nv-small"> · ' + esc(s.where) + (s.place ? ', ' + esc(s.place.replace(/_/g, ' ')) : '') + (s.level ? ' · bond: ' + esc(s.level) : '') + (s.hours ? ' · ' + hours(s.hours) : '') + (s.openedBy ? ' · after the lesson “' + esc(s.openedBy) + '”' : '') + (arr(s.with).length ? ' · with ' + s.with.map((x) => esc(nameOf(x))).join(', ') : '') + '</span></li>').join('') + '</ul>' : '<p class="nv-small">None in this view.</p>');
      if (arr(p.below).length) h += '<h4>In the Old Country</h4><p class="nv-small">' + p.below.map(hours).join(', ') + '. Going down the stair under Rak’s hall is the AO switch; one key brings you up dressed.</p>';
      const inner = el('div', 'nv-pbody ts-md'); inner.innerHTML = h; d.appendChild(inner);
      const r = el('div', 'nv-row'); r.appendChild(btn('ts-btn', 'Talk with ' + nameOf(id), () => { close(); D().open(id); })); d.appendChild(r);
      B.appendChild(d);
    });
    B.appendChild(el('p', 'nv-small', 'To change any of this, change the game or the houses’ content on the PC and run village/content/mk2/portal_map.js; the phone takes it on its next sync.'));
  }

  // ── the look, kept with the code so home's own file changes by two lines ──
  const css = `
#slot-nagavar{margin:0 0 4px}
.nv-hold{padding:0 0 14px;overflow:hidden}
.nv-still{position:relative;margin:0;aspect-ratio:4/3;max-height:46vh;width:100%;overflow:hidden;border-radius:12px 12px 0 0;background:#0b080c}
.nv-still img{width:100%;height:100%;object-fit:cover;object-position:50% 72%;display:block}
[data-night] .nv-still img{filter:brightness(.8)}
.nv-still::after{content:'';position:absolute;inset:0;background:linear-gradient(to bottom,rgba(11,8,12,.6) 0,rgba(11,8,12,0) 32%,rgba(11,8,12,0) 64%,var(--card) 100%)}
.nv-still figcaption{position:absolute;z-index:1;left:14px;top:10px;color:#F1E6D4;text-shadow:0 2px 6px rgba(0,0,0,.85)}
.nv-still figcaption b{display:block;font:700 38px/1 Georgia,"Noto Serif",serif;font-variant-numeric:lining-nums}
.nv-still figcaption span{font-size:14px}
.nv-h{position:absolute;left:-9999px}
.nv-light{display:flex;align-items:center;gap:6px;margin:-26px 14px 6px;position:relative;z-index:1;font-size:13px;color:var(--muted)}
.nv-brief{display:grid;grid-template-columns:56px 1fr;gap:12px;padding:6px 14px 0}
.nv-face{border-radius:50%;border:2px solid #C79A4A;object-fit:cover;background:#2a2030;display:block;flex:none}
.nv-who{font:700 17px Georgia,"Noto Serif",serif;color:#F2C46D}
.nv-lines{margin:2px 0 4px;padding:0;list-style:none;font-size:15px}
.nv-lines li{margin:3px 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.nv-small{font-size:13px;color:var(--muted)}
.nv-row{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px 0}
.nv-row .ts-btn{flex:1 1 auto;min-height:48px;font-size:14px}
.nv-gold{background:#C79A4A !important;color:#1a1210 !important;border-color:#C79A4A !important;font-weight:600}
.nv-sec{font-size:12px;color:var(--muted);margin:16px 14px 8px;letter-spacing:.04em}
.nv-obody .nv-sec{margin:18px 2px 8px}
.nv-table{display:grid;grid-template-columns:repeat(5,1fr);gap:6px 4px;padding:0 8px}
.nv-seat{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;min-height:80px;padding:4px 0;border-radius:10px;background:none;border:0;color:var(--muted);font:inherit;cursor:pointer}
.nv-seat .nv-face{width:52px;height:52px;opacity:.85}
.nv-seat.nv-has .nv-face{opacity:1;box-shadow:0 0 0 2px rgba(242,196,109,.35)}
.nv-seat.nv-has .nv-nm{color:var(--ink);font-weight:600}
.nv-nm{font-size:12px}
.nv-badge{position:absolute;top:0;right:calc(50% - 32px);min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#b8364a;color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;border:2px solid var(--card)}
.nv-badge.nv-dot{min-width:16px;width:16px;height:16px;padding:0;background:#F2C46D}
.nv-seat:focus-visible,.nv-hit:focus-visible,.nv-psum:focus-visible,.nv-more summary:focus-visible,.nv-ex summary:focus-visible{outline:2px solid #F2C46D;outline-offset:2px}
.nv-over{position:fixed;inset:0;z-index:950;background:var(--bg);color:var(--ink);overflow-y:auto;-webkit-overflow-scrolling:touch;max-width:640px;margin:0 auto}
.nv-otop{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;background:var(--bg);border-bottom:1px solid var(--leaf2)}
.nv-otop h2{margin:0;font:700 20px Georgia,"Noto Serif",serif}
button.nv-close{border:1px solid var(--leaf);background:var(--card);color:var(--ink)}
.nv-obody{padding:4px 14px calc(110px + env(safe-area-inset-bottom,0px));font-size:15px}
.nv-obody .nv-row{padding:10px 0 0}
.nv-card{background:var(--card);border:1px solid var(--leaf2);border-radius:12px;padding:14px;margin:12px 0}
.nv-card.nv-private{border-left:4px solid #b8364a}
.nv-ctop{display:flex;align-items:center;gap:10px}
.nv-meta{font-size:13px;color:var(--muted)}
.nv-what{font:700 17px/1.35 Georgia,"Noto Serif",serif;margin:8px 0 4px}
.nv-why{margin:4px 0;color:var(--ink);opacity:.92}
.nv-more summary,.nv-ex summary{min-height:44px;display:flex;align-items:center;color:#F2C46D;font-weight:600;cursor:pointer}
.nv-pre{white-space:pre-wrap;word-break:break-word;background:rgba(0,0,0,.25);padding:10px;border-radius:8px;font:13px/1.45 Inter,system-ui,sans-serif}
.nv-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.nv-acts .ts-btn{min-height:52px;flex:1 1 30%;font-size:15px}
.nv-acts .nv-yes{background:#C79A4A;color:#1a1210;border-color:#C79A4A;font-weight:700;flex-basis:40%}
.nv-acts .nv-no{flex-basis:30%}
.nv-acts .nv-change{flex-basis:100%;min-height:44px;font-size:13px;background:none}
.nv-done{margin:10px 0 0;font-size:14px;color:var(--muted)}
.nv-warn{color:#F2C46D}
.nv-quiet{color:var(--muted);font-style:italic}
.nv-note{background:rgba(242,196,109,.1);border:1px solid rgba(242,196,109,.35);border-radius:10px;padding:10px 12px;font-size:14px}
.nv-power{margin:10px 0}
.nv-ptop{display:flex;justify-content:space-between;gap:8px}
.nv-ptop span{color:#F2C46D;font-size:14px}
.nv-bar{height:8px;background:rgba(241,230,212,.08);border-radius:4px;overflow:hidden;margin-top:4px}
.nv-bar i{display:block;height:100%;background:linear-gradient(90deg,#C79A4A,#F2C46D)}
.nv-chron{margin:8px 0;padding-left:10px;border-left:2px solid var(--leaf)}
.nv-filter .ts-btn{flex:1 1 0}
.nv-filter .nv-on{background:#C79A4A;color:#1a1210;border-color:#C79A4A;font-weight:700}
.nv-q{display:block;width:100%;min-height:48px;margin:6px 0 4px;padding:10px 12px;border-radius:10px;border:1px solid var(--leaf);background:var(--card);color:var(--ink);font:inherit}
.nv-hit{display:block;width:100%;text-align:left;min-height:44px;padding:8px 10px;margin:4px 0;border-radius:10px;border:1px solid var(--leaf2);background:var(--card);color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.nv-person{background:var(--card);border:1px solid var(--leaf2);border-radius:12px;margin:10px 0;padding:0 12px}
.nv-psum{display:flex;align-items:center;gap:12px;min-height:64px;cursor:pointer;list-style:none}
.nv-psum::-webkit-details-marker{display:none}
.nv-psum b{display:block;font:700 17px Georgia,"Noto Serif",serif}
.nv-psum .nv-small{display:block}
.nv-pbody{padding:0 0 4px}
.nv-pbody h4{font:700 15px Georgia,"Noto Serif",serif;color:#F2C46D;margin:14px 0 4px}
.nv-pbody ul,.nv-pbody ol{padding-left:1.1em;margin:4px 0}
.nv-pbody li{margin:6px 0}
.nv-voice{font-style:italic;color:var(--muted);margin:2px 0 6px}
.nv-person > .nv-row{padding:4px 0 12px}
.nv-tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.04em;padding:1px 7px;border-radius:8px;vertical-align:1px}
.nv-tag.nv-st{background:rgba(127,207,138,.16);color:#a8e0b0}
.nv-tag.nv-ao{background:rgba(184,54,74,.25);color:#f3b4be}
@media (prefers-reduced-motion:reduce){.nv-over{scroll-behavior:auto}}
`;
  const st = document.createElement('style'); st.id = 'nagavar-css'; st.textContent = css; document.head.appendChild(st);

  window.NagavarHome = { fill, openLetters, openSheet, openMap, close, lightOf, cardWho, isOpen: () => !!cur };
  // the hour's still changes with the light: look again every few minutes while home is in front
  setInterval(() => { if (!document.hidden) fill(); }, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fill(); });
})();
