/* Audio Breakthroughs Schedule: the connection to the Projects board.
   The board isn't changed. This page lives on the same address as the board's phone app (apps.audio1975.com), so it uses
   the same sign-in key that the phone app keeps ("abp.phone"), and calls the board's existing functions with it:
   bootFast / sync to read, saveMany to write work orders and check-ins, submitTimeOff / decideTimeOff for time off.
   The board checks every call against that person's role, the same as on the board itself. */
(function () {
  "use strict";
  var PKEY = "abp.phone";
  var API = "https://script.google.com/macros/s/AKfycbzOtTatb-yy62Ig6gBKc_zfWIVBGNMvqbM676_x_3nnFF6TAKuwcLsSk_NNm3Av6ehP/exec";
  var BOARD_APP = "/projects-board/";
  var raw = {}, versions = null, me = null, tasksLoaded = false, CKEY = "abs.boardcache.v1", cachedAt = 0;

  function key() { try { var p = JSON.parse(localStorage.getItem(PKEY) || "null"); return p && p.k && p.a ? p : null; } catch (e) { return null; } }
  function forget() { try { localStorage.removeItem(PKEY); } catch (e) {} }
  function post(url, body) {
    return fetch(url, { method: "POST", body: JSON.stringify(body) })
      .catch(function () { throw new Error("No connection to the board. Check your signal."); })
      .then(function (r) { if (!r.ok) throw new Error("The board didn't answer (error " + r.status + ")."); return r.json().catch(function () { throw new Error("The board didn't answer. Try again in a minute."); }); });
  }
  function run(fn, args) {
    var p = key(); if (!p) return Promise.reject(new Error("This device isn't connected to the board yet."));
    return post(p.a, { api: "run", k: p.k, fn: fn, args: args || [] }).then(function (o) {
      if (!o || !o.ok) { var e = new Error((o && o.error) || "The board didn't answer."); if (o && (o.code === "off" || o.code === "nokey")) { e.off = true; forget(); } throw e; }
      return o.r;
    });
  }
  function emailLink(email) { return post(API, { api: "phoneLink", email: String(email || "").trim().toLowerCase() }).then(function (o) { if (!o || !o.ok) throw new Error((o && o.error) || "Couldn't send the link."); return true; }); }
  /* a setup link from the board (…#k=…&a=…) or a "claim" link from the setup email */
  function useLink(v) {
    v = String(v || ""); var i = v.indexOf("#"); if (i < 0) return Promise.reject(new Error("That isn't a setup link."));
    var q = new URLSearchParams(v.slice(i + 1));
    if (q.get("k") && q.get("a")) { localStorage.setItem(PKEY, JSON.stringify({ k: q.get("k"), a: q.get("a"), h: q.get("h") || "" })); return Promise.resolve(true); }
    if (q.get("claim") && q.get("a")) return post(q.get("a"), { api: "phoneClaim", c: q.get("claim") }).then(function (o) {
      if (!o || !o.ok || !o.r || !o.r.k) throw new Error((o && o.error) || "This setup link didn't work. Ask for a new one.");
      localStorage.setItem(PKEY, JSON.stringify({ k: o.r.k, a: o.r.a, h: o.r.h || "" })); return true; });
    return Promise.reject(new Error("That isn't a setup link."));
  }
  function mapOf(list) { var m = {}; (list || []).forEach(function (r) { if (r && r.id != null) m[r.id] = r; }); return m; }
  function take(tables) { Object.keys(tables || {}).forEach(function (c) { raw[c] = mapOf(tables[c]); }); }
  /* ---------- saved copy: the last schedule this device saw opens right away, then the board sends only what changed ---------- */
  function etToday() { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function addD(iso, n) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function pick(o, keys) { var x = { id: o.id }; keys.forEach(function (k) { if (o[k] !== undefined && o[k] !== "") x[k] = o[k]; }); return x; }
  /* keep only what the schedule shows, so the copy stays small; old rows are left out, and the board still sends any change to them */
  function trimmed() {
    var t = etToday(), old = addD(t, -45), out = {}, wos = vals("workorders").filter(function (w) { return !w.date || String(w.endDate || w.date) >= old; }), want = {};
    wos.forEach(function (w) { (w.taskIds || []).forEach(function (id) { want[id] = 1; }); });
    out.workorders = wos;
    out.visits = vals("visits").filter(function (v) { return String(v.date || "") >= addD(t, -2) || !v.out; });
    out.calevents = vals("calevents").filter(function (e) { return String(e.endDate || e.date || "") >= old; }).map(function (e) { return pick(e, ["crewId", "offCrew", "eventId", "title", "date", "endDate", "start", "end", "allDay", "woId", "location"]); });
    out.projects = vals("projects").map(function (p) { return pick(p, ["name", "client", "address", "unit", "phone", "clientPhone", "status", "bring"]); });
    out.tasks = vals("tasks").filter(function (x) { return want[x.id]; }).map(function (x) { return pick(x, ["title", "status", "projectId"]); });
    out.timeoff = vals("timeoff").filter(function (r) { return String(r.end || r.start || "") >= addD(t, -14); }).map(function (r) { return pick(r, ["person", "type", "start", "end", "hold", "denied", "cancelled", "dismissed", "note", "partAt"]); });
    out.members = vals("members").map(function (m) { return pick(m, ["label", "role", "status"]); });
    out.service = vals("service").filter(function (x) { return !x.woId && ["open", "new", ""].indexOf(String(x.status || "open")) >= 0; }).map(function (x) { return pick(x, ["number", "status", "projectId", "contact", "issue", "woId"]); });
    ["crew", "holidays", "schedmarks"].forEach(function (c) { out[c] = vals(c); });
    return out;
  }
  var saveT = 0;
  function saveCache() {
    clearTimeout(saveT); saveT = setTimeout(function () {
      var p = key(); if (!p || !versions || !me) return;
      var v = {}, tb = trimmed(); Object.keys(tb).forEach(function (c) { v[c] = versions[c] == null ? -1 : versions[c]; });
      try { localStorage.setItem(CKEY, JSON.stringify({ k: p.k.slice(0, 10), at: Date.now(), me: me, versions: v, tables: tb, tasks: tasksLoaded })); } catch (e) { try { localStorage.removeItem(CKEY); } catch (x) {} }
    }, 400);
  }
  /* the saved copy, if it belongs to this device's key: shows right away (marked with its time) while the board is asked what changed */
  function loadCached() {
    var p = key(), c = null; if (!p) return false; try { c = JSON.parse(localStorage.getItem(CKEY) || "null"); } catch (e) {}
    if (!c || c.k !== p.k.slice(0, 10) || !c.tables || !c.versions || Date.now() - c.at > 14 * 864e5) return false;
    raw = {}; take(c.tables); versions = c.versions; me = c.me || {}; tasksLoaded = !!c.tasks; cachedAt = c.at; return true;
  }
  function load() {
    return run("bootFast", [null, "first"]).then(function (r) { me = r.me || {}; raw = {}; take(r.tables); versions = r.versions || {}; tasksLoaded = false; cachedAt = 0; saveCache(); return true; });
  }
  /* after the saved copy: one quick check with the board; only tables that changed come back */
  function refresh() { return poll(true).then(function () { cachedAt = 0; return true; }); }
  function loadTasks() { if (tasksLoaded) return Promise.resolve(false); tasksLoaded = true; return run("bootFast", [null, "rest"]).then(function (r) { take({ tasks: (r.tables || {}).tasks || [] }); if (versions && r.versions && r.versions.tasks != null) versions.tasks = r.versions.tasks; saveCache(); return true; }, function () { tasksLoaded = false; return false; }); }
  function poll(force) {
    if (!versions) return Promise.resolve(false);
    return run("sync", [versions]).then(function (r) { var ch = Object.keys(r.tables || {}); take(r.tables); var nv = r.versions || {}; Object.keys(versions).forEach(function (c) { if (nv[c] != null) versions[c] = nv[c]; }); if (ch.length || force) saveCache(); return ch.length > 0; });
  }
  function save(writes) {
    if (cachedAt) return Promise.reject(new Error("Still getting the latest from the board. Try again in a moment."));
    return run("saveMany", [writes, {}]).then(function (r) {
      /* the board sends back the rows it saved */
      var echo = (r && r.echo) || r || {};
      Object.keys(echo).forEach(function (c) { var e = echo[c]; if (!e || !Array.isArray(e.rows)) return; raw[c] = raw[c] || {}; e.rows.forEach(function (row) { if (row.__del) delete raw[c][row.id]; else raw[c][row.id] = row; }); if (versions && versions[c] === e.o) versions[c] = e.n; else if (versions) versions[c] = -1; });
      writes.forEach(function (w) { if (versions && !(echo[w.coll])) versions[w.coll] = -1; });
      saveCache(); return r;
    });
  }
  /* a change to a row that's already there: the board wants the whole row, plus which fields changed and what they were */
  function setRow(coll, id, changes) {
    var cur = (raw[coll] || {})[id], data = {}, f = [], b = {}, k;
    if (cur) for (k in cur) if (k !== "id") data[k] = cur[k];
    for (k in changes) { if (JSON.stringify(data[k]) !== JSON.stringify(changes[k])) { f.push(k); b[k] = cur && cur[k] !== undefined ? cur[k] : null; } data[k] = changes[k]; }
    var w = { op: "set", coll: coll, id: id, data: data }; if (cur) { w.f = f; w.b = b; w.at = new Date().toISOString(); }
    raw[coll] = raw[coll] || {}; var opt = {}; for (k in data) opt[k] = data[k]; opt.id = id; raw[coll][id] = opt;
    return w;
  }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- the board's rules for who's off (same words and marks the board's schedule uses) ---------- */
  var OFF_WORDS = /\b(vacation|vacay|pto|sick|holiday|day off|days off|out of office|ooo|out sick|out today|out all day|personal day)\b|(^|\s)off(\s*$|\s*[-–·:(,!.])/i;
  var PART_TYPE = /\b(?:leav(?:e|es|ing)(?: at| early)|left early|(?:start|starts|starting)(?: at| late)|late start|com(?:e|ing) in late|arriv(?:e|ing) late)\b/i;
  function learnedKind(t) { t = " " + String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ") + " "; var hit = vals("schedmarks").filter(function (m) { return m.type === "phrase" && m.phrase && t.indexOf(" " + m.phrase + " ") >= 0; }).sort(function (a, b) { return b.phrase.length - a.phrase.length; })[0]; return hit ? hit.kind : ""; }
  function markFor(e) { var k = "m_" + (String(e.eventId || e.id || "") + "|" + (e.date || "")).replace(/[^\w|-]/g, "").slice(-90); return (raw.schedmarks || {})[k] || null; }
  function isOffEv(e) { var m = markFor(e); if (m) return m.kind === "off"; var t = String(e.title || ""), lk = learnedKind(t); if (lk) return lk === "off"; return !PART_TYPE.test(t) && OFF_WORDS.test(t); }
  /* part days: "Matt leaves at 5", "late start", "dentist 9 am" (the board's partOf rules, and its hand-fixed marks) */
  var P_LEAVE = /\b(leav(?:es|ing|e)\b(?! of absence)|out at|off at|gone at|done at|left early|out early|early out|cut(?:ting)? out|heads? out|heading home|going home|home early|home (?:at |@ ?)?\d)/i;
  var P_HALF = /\bhalf[- ]?day\b/i;
  var P_START = /\b(late start|late in|in late|starts? (?:at|late|@)|starting (?:at|late|@)|in at|in @|coming in|arriv\w* (?:at|@|late))/i;
  var P_APPT = /\b(doctor'?s?|dr\.?|dentist|appt|appointment|ortho\w*|physical|therapy|court|dmv|vet|school|surgery|mri|x-?ray|eye doc\w*)(?=\s|$|[.,:;!)])/i;
  var OFF_RE = /^(off|vacation|pto|sick|holiday)\b/i;
  function partClock(t, kind) { var re = /(?:^|[\s@(,-])(\d{1,2})(?::(\d{2})|(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|a|p)?(?=$|[\s.,;:!)])/gi, m;
    while ((m = re.exec(t))) { var h = +m[1], mi = +(m[2] || m[3] || 0); if (h < 1 || h > 12 || mi > 59) continue; var ap = (m[4] || "").toLowerCase()[0];
      if (ap === "p" && h < 12) h += 12; else if (ap === "a" && h === 12) h = 0; else if (!ap) { if (kind === "start") h = h >= 6 && h <= 11 ? h : h === 12 ? 12 : h + 12; else if (kind === "leave") h = h <= 7 || h === 12 ? (h === 12 ? 12 : h + 12) : h; else h = h >= 7 && h <= 11 ? h : h === 12 ? 12 : h + 12; }
      return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0"); } return ""; }
  function partOf(e) {
    if (!e || e.crewId === "__hold" || e.crewId === "__off" || e.woId) return null; var t = String(e.title || ""), mk = markFor(e), cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); };
    if (mk) { if (mk.kind === "none" || mk.kind === "off" || !mk.kind) return null; return { kind: mk.kind, at: mk.at || "", until: mk.until || "", half: mk.half || "", word: mk.kind === "appt" ? (mk.word || "Appointment") : "", marked: true }; }
    if (!t || OFF_RE.test(t) || (e.endDate && e.endDate > e.date)) return null;
    var lk = learnedKind(t), kind = lk && lk !== "none" && lk !== "off" ? lk : lk ? null : P_HALF.test(t) ? "half" : P_START.test(t) ? "start" : P_LEAVE.test(t) ? "leave" : P_APPT.test(t) && t.trim().split(/\s+/).length <= 7 ? "appt" : null; if (!kind) return null;
    if (kind === "half") return { kind: "half", half: /\b(am|morning)\b/i.test(t) ? "AM" : /\b(pm|afternoon)\b/i.test(t) ? "PM" : "", at: "", until: "" };
    var at = partClock(t, kind), until = ""; if (!at && !e.allDay && e.start) at = kind === "start" ? (e.end || e.start) : e.start; if (kind === "appt" && !e.allDay && e.start && e.end) { at = at || e.start; until = e.end; }
    var w = kind === "appt" ? cap(((P_APPT.exec(t) || [""])[0]).replace(/^dr\.?$/i, "Doctor").replace(/^appt$/i, "Appointment").replace(/'?s$/, "")) : "";
    return { kind: kind, at: at, until: until, half: "", word: w };
  }
  function partTypeOf(type) { var t = String(type || ""); return /\b(leave|leaving|left) early\b/i.test(t) ? "leave" : /\b(start|starting) late\b|\blate start\b|\b(come|coming) in late\b/i.test(t) ? "start" : ""; }
  function cfgVal(id) { var r = (raw.holidays || {})[id]; if (!r) return null; try { return JSON.parse(r.value || "null"); } catch (e) { return null; } }
  /* who a calendar title names: the board's own namedCrew_ rules (full name, unique first name, nickname, last name, aliases) */
  var NICK = { michael: ['mike', 'mikey'], matthew: ['matt'], steven: ['steve'], stephen: ['steve'], alfredo: ['al', 'alfred'], albert: ['al'], james: ['jim', 'jimmy', 'jamie'], jeffrey: ['jeff'], william: ['will', 'willie', 'bill', 'billy'], louis: ['lou'], lucas: ['luke'], robert: ['rob', 'bob', 'bobby'], thomas: ['tom', 'tommy'], christopher: ['chris'], daniel: ['dan', 'danny'], anthony: ['tony'], joseph: ['joe', 'joey'], nicholas: ['nick'], benjamin: ['ben'], samuel: ['sam'], andrew: ['andy', 'drew'], edward: ['ed', 'eddie'], richard: ['rich', 'rick', 'dick'], david: ['dave'], kenneth: ['ken', 'kenny'], timothy: ['tim'], gregory: ['greg'], jonathan: ['jon'], nathaniel: ['nate'], zachary: ['zach'], patrick: ['pat'], frederick: ['fred'], gerald: ['jerry'], lawrence: ['larry'], ronald: ['ron'], donald: ['don'], raymond: ['ray'], vincent: ['vinny', 'vin'], francis: ['frank'], franklin: ['frank'], douglas: ['doug'], charles: ['charlie', 'chuck'] };
  function nameMap(crew) { var map = {}, add = function (k, id) { k = String(k || "").toLowerCase().trim(); if (!k || k.length < 2) return; (map[k] = map[k] || {})[id] = 1; };
    crew.forEach(function (c) { var parts = String(c.name || "").toLowerCase().replace(/[^a-z' ]+/g, " ").trim().split(/\s+/).filter(Boolean); if (!parts.length) return;
      add(parts.join(" "), c.id); add(parts[0], c.id); (map.__first = map.__first || {})[parts[0]] = ((map.__first || {})[parts[0]] || []).concat([c.id]); (NICK[parts[0]] || []).forEach(function (n) { add(n, c.id); }); if (parts.length > 1) add(parts[parts.length - 1], c.id);
      if (parts.length > 1) { var ini = parts[parts.length - 1].charAt(0); add(parts[0] + " " + ini, c.id); (NICK[parts[0]] || []).forEach(function (n) { add(n + " " + ini, c.id); }); }
      String(c.aliases || "").split(/[,;]/).forEach(function (a) { a = a.toLowerCase().replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ").trim(); if (a.length > 1) { add(a, c.id); (map.__alias = map.__alias || {})[a] = c.id; } }); }); return map; }
  function namesIn(title, map) { var words = " " + String(title || "").toLowerCase().replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ") + " ", found = {}, unsure = [], used = [], al = map.__alias || {};
    /* an alias set on the board (Settings) wins over a shared first name or nickname, as on the board */
    Object.keys(al).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) { if (words.indexOf(" " + k + " ") >= 0 && !used.some(function (u) { return u.indexOf(k) >= 0; })) { found[al[k]] = 1; used.push(k); } });
    Object.keys(map).filter(function (k) { return k !== "__alias" && k !== "__first"; }).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) { if (words.indexOf(" " + k + " ") < 0) return; if (used.some(function (u) { return u.indexOf(k) >= 0; })) return; var ids = Object.keys(map[k]), fn = (map.__first || {})[k] || []; if (ids.length > 1 && fn.length === 1) ids = fn; /* a first name beats someone's last name */ if (ids.length === 1) { found[ids[0]] = 1; used.push(k); } else { unsure.push({ word: k, ids: ids }); used.push(k); } });
    /* "Adam & Jack 10am …": names joined at the start of the title are the crew on it. One that isn't on the crew list is a helper.
       Names later in the title ("… Joe T", "… Then Dan F") are clients or places and are left alone. */
    var helpers = [], leadIds = [], lead = String(title || "").match(/^\s*([A-Za-z']+(?:\s+[A-Z]\.?(?=[\s&+,]|$))?(?:\s*(?:&|\+|,|\band\b)\s*[A-Za-z']+(?:\s+[A-Z]\.?(?=[\s&+,]|$))?)+)/);
    if (lead) { var toks = lead[1].split(/\s*(?:&|\+|,|\band\b)\s*/i).map(function (t) { return t.trim(); }).filter(Boolean), crewTok = 0, unk = [];
      toks.forEach(function (t) { var k = t.toLowerCase().replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ").trim(), al = (map.__alias || {})[k], m = map[k] || map[k.split(" ")[0]];
        if (al) { crewTok++; leadIds.push(al); } else if (m) { crewTok++; var mi = Object.keys(m); if (mi.length === 1) leadIds.push(mi[0]); } else unk.push(t); });
      if (crewTok && unk.length) helpers = unk; }
    return { ids: Object.keys(found), unsure: unsure, helpers: helpers, lead: leadIds }; }
  function vals(c) { var m = raw[c] || {}; return Object.keys(m).map(function (k) { return m[k]; }); }
  function sharedLogin(c) { var e = String(c.email || c.calendarId || c.id || "").toLowerCase(), n = String(c.name || "").trim().toLowerCase(); return /^sales@/.test(e) || n === "sales"; }
  function addrOf(x) { x = x || {}; var a = String(x.address || ""), u = String(x.unit || "").trim(); if (!u) return a; u = /^(apt|unit|suite|ste|fl|floor|#)/i.test(u) ? u : "Apt " + u; var i = a.indexOf(","); return i < 0 ? (a ? a + " " + u : u) : a.slice(0, i) + " " + u + a.slice(i); }
  var PAL = ["#2457a6", "#0f766e", "#b45309", "#be185d", "#475569", "#7c3aed", "#c2410c", "#15803d", "#0369a1", "#9f1239"];
  /* the board's own job colors: the same job gets the same color as on the board's schedule (jobColor / woColorKey) */
  var JC2 = ["#2457a6", "#7a3fe0", "#0f7a6c", "#c2410c", "#b7700a", "#2f7d3b", "#b0306a", "#3b5bdb"];
  function jobColor(k) { k = String(k || ""); var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return JC2[h % JC2.length]; }

  /* ---------- the board's tables → the schedule's model ---------- */
  function build(todayISO, addDays) {
    var mem = raw.members || {}, email = String(me && me.email || "").toLowerCase();
    var crew = vals("crew").filter(function (c) { return c.active !== false && !sharedLogin(c); }).sort(function (a, b) { return String(a.name || "").localeCompare(String(b.name || "")); });
    var people = crew.map(function (c, i) { var m = mem[String(c.email || "").toLowerCase()] || {}; return { id: c.id, name: c.name || m.label || c.email || "Tech", email: String(c.email || "").toLowerCase(), role: ({ admin: "Admin", office: "Office", hr: "HR" })[m.role] || "Tech", color: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : PAL[i % PAL.length], techColor: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "" }; });
    var byEmail = {}; people.forEach(function (p) { if (p.email) byEmail[p.email] = p.id; });
    var projects = raw.projects || {}, tasks = raw.tasks || {}, t = todayISO;
    var visits = vals("visits").filter(function (v) { return String(v.date || "").slice(0, 10) === t; });
    var jobs = vals("workorders").filter(function (w) { return ["cancelled", "canceled", "superseded", "removed"].indexOf(String(w.status || "")) < 0; }).map(function (w) {
      var p = w.projectId && projects[w.projectId], s = w.site || {}, st = String(w.status || "scheduled");
      var vs = visits.filter(function (v) { return v.woId === w.id || v.projectId === "wo:" + w.id || (w.projectId && v.projectId === w.projectId && (w.crew || []).some(function (c) { return byEmail[String(v.person || "").toLowerCase()] === c; })); });
      var open = vs.filter(function (v) { return !v.out; }), left = vs.filter(function (v) { return v.out; });
      var on = w.onway || {}, onwayToday = Object.keys(on).some(function (k) { return String(on[k]).slice(0, 10) === t; });
      var status = st === "complete" ? "done" : st === "return" ? "return" : open.length ? "onsite" : (st === "inprogress" && w.date === t && left.length) ? "done" : st === "inprogress" ? "onsite" : onwayToday && w.date === t ? "onway" : "scheduled";
      var firstIn = open.concat(left).map(function (v) { return Date.parse(v.in || v.inAt || ""); }).filter(function (x) { return !isNaN(x); }).sort()[0];
      var lastOut = left.map(function (v) { return Date.parse(v.out || v.outAt || ""); }).filter(function (x) { return !isNaN(x); }).sort().pop();
      return {
        id: w.id, src: "wo", number: w.number || "", projectId: w.projectId || "",
        client: p ? (p.name || p.client || "Project") : (s.name || "One-off job"), title: w.title || "", address: p ? addrOf(p) : addrOf(s), phone: p ? (p.phone || p.clientPhone || "") : (s.phone || ""),
        gate: w.access || "", net: "", notes: w.notes || "", color: jobColor(w.projectId || w.title || w.id),
        date: w.date || null, endDate: w.endDate || "", start: w.allDay ? "" : (w.start || ""), end: w.allDay ? "" : (w.end || ""), allDay: !!w.allDay,
        crew: (w.crew || []).slice(), status: status, closeNeeded: status === "done" && st !== "complete", confirmed: w.clientConfirmed === true, askConfirm: w.clientConfirmed === false, outdoor: !!w.outdoor,
        tasks: (w.taskIds || []).map(function (id) { var x = tasks[id]; return x ? { id: id, t: x.title || "Task", done: x.status === "done" } : null; }).filter(Boolean), taskCount: (w.taskIds || []).length,
        stops: (w.stops || []).map(function (x) { var sp = x.projectId && projects[x.projectId], ss = x.site || {}; return { client: sp ? (sp.name || "Project") : (ss.name || x.title || "Stop"), address: sp ? addrOf(sp) : addrOf(ss), start: x.start || "", title: x.title || "", note: x.note || "", gate: x.access || "" }; }),
        bring: p && Array.isArray(p.bring) ? p.bring.filter(function (x) { return x && x.text; }).map(function (x) { return { id: x.id, t: x.text, done: !!x.done }; }) : [],
        photos: [], log: (w.fieldLog || []).slice(), arrivedAt: firstIn || null, doneAt: lastOut || null, lateMin: w.lateMin && String(w.lateAt || "").slice(0, 10) === t ? w.lateMin : 0, returnHandled: !!w.returnHandled,
        est: !w.date ? "No day yet" : !(w.crew || []).length ? "Nobody on it yet" : ""
      };
    });
    /* who's off: holidays, and time off as it shows on the board's calendars */
    var timeoff = [], from = addDays(t, -14), to = addDays(t, 120);
    vals("holidays").forEach(function (h) { if (h.type === "cfg" || h.type === "pair" || !/^\d{4}-\d\d-\d\d/.test(String(h.date || ""))) return; var d = String(h.date).slice(0, 10); if (d < from || d > to) return; timeoff.push({ id: "h_" + h.id, person: "*", date: d, note: h.name || "Holiday", half: /half/i.test(String(h.type || "") + " " + String(h.name || "")), status: "ok" }); });
    var nmap = nameMap(crew), busy = [], holds = [], parts = [], holdCli = cfgVal("cfg_holdcli") || {}, adopted = {};
    vals("workorders").forEach(function (w) { if (w.adoptEvent && w.adoptEvent.eventId) adopted[w.adoptEvent.eventId] = 1; });
    vals("calevents").forEach(function (e) {
      if (!e.date) return; var d0 = String(e.date).slice(0, 10), d1 = String(e.endDate || e.date).slice(0, 10); if (d1 < from || d0 > to) return;
      if (e.crewId === "__hold" && !e.woId) { if (adopted[e.eventId]) return; var hc = holdCli[e.eventId] || null; for (var hd = d0 < from ? from : d0, hn = 0; hd <= d1 && hd <= to && hn < 30; hd = addDays(hd, 1), hn++) holds.push({ id: e.id, eventId: e.eventId || "", date: hd, first: d0, last: d1, start: e.allDay ? "" : e.start || "", end: e.allDay ? "" : e.end || "", title: e.title || "Hold", desc: String(e.desc || "").replace(/\n*(Added|Changed) on the Projects board by .*$/, "").trim(), cli: hc, type: hc && hc.holdType || "" }); return; }
      var cid = e.crewId === "__off" ? e.offCrew : e.crewId; if (!cid || cid === "__hold" || e.woId) return;
      for (var d = d0 < from ? from : d0, n = 0; d <= d1 && d <= to && n < 60; d = addDays(d, 1), n++) {
        if (e.crewId === "__off" || isOffEv(e)) timeoff.push({ id: "e_" + e.id + d, person: cid, date: d, note: String(e.title || "Off").replace(/^off\b\s*[·:-]?\s*/i, "").slice(0, 40) || "Off", status: "ok" });
        else if (partOf(e)) { var pt = partOf(e); parts.push({ id: e.id, person: cid, date: d, kind: pt.kind, at: pt.at, until: pt.until, half: pt.half, word: pt.word, title: e.title || "", status: "ok" }); }
        else busy.push({ id: e.id, eventId: e.eventId || "", names: namesIn(e.title, nmap), person: cid, date: d, start: e.allDay ? "" : e.start || "", end: e.allDay ? "" : e.end || "", title: e.title || "Busy" });
      }
    });
    /* requests waiting on a decision */
    vals("timeoff").forEach(function (r) {
      if (!r.hold || r.denied || r.cancelled || r.dismissed) return; var pid = byEmail[String(r.person || "").toLowerCase()]; if (!pid) return;
      var pk = partTypeOf(r.type); if (pk) { parts.push({ id: r.id, reqId: r.id, person: pid, date: String(r.start || "").slice(0, 10), kind: pk, at: r.partAt || "", until: "", title: r.type || "", status: "requested" }); return; }
      for (var d = String(r.start || "").slice(0, 10), n = 0; d && d <= String(r.end || r.start).slice(0, 10) && n < 60; d = addDays(d, 1), n++) timeoff.push({ id: r.id, reqId: r.id, person: pid, date: d, note: r.type || "Time off", status: "requested" });
    });
    var mine = people.filter(function (p) { return p.email === email; })[0];
    var openService = vals("service").filter(function (s) { return !s.woId && ["open", "new", ""].indexOf(String(s.status || "open")) >= 0; }).map(function (s) { var p = projects[s.projectId] || {}; return { id: s.id, number: s.number || "", client: p.name || s.contact || "Service call", issue: s.issue || "" }; });
    return { v: 1, src: "board", people: people, jobs: jobs, timeoff: timeoff, busy: busy, holds: holds, parts: parts, service: openService,
      projects: vals("projects").filter(function (p) { return !/closed|archived|lost|done/i.test(String(p.status || "")); }).map(function (p) { return { id: p.id, name: p.name || p.client || p.id, address: addrOf(p) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
      me: { email: email, name: (mem[email] || {}).label || (mine && mine.name) || email.split("@")[0], crewId: mine ? mine.id : null, staff: !!(me && (me.isAdmin || me.isOffice)), admin: !!(me && me.isAdmin) } };
  }

  /* ---------- writes ---------- */
  function stamp() { return new Date().toISOString(); }
  function woChange(id, changes) { changes.updatedAt = stamp(); changes.updatedBy = me && me.email || ""; return save([setRow("workorders", id, changes)]); }
  function woMany(list) { return save(list.map(function (x) { x.changes.updatedAt = stamp(); x.changes.updatedBy = me && me.email || ""; return setRow("workorders", x.id, x.changes); })); }
  function woNew(o) {
    var id = newId("wo_"), at = stamp(), d = { title: o.title || "", date: o.date || "", start: o.start || "", end: o.end || "", crew: o.crew || [], status: "scheduled", taskIds: [], roomIds: [], access: o.access || "", notes: o.notes || "", createdAt: at, createdBy: me && me.email || "", updatedAt: at, updatedBy: me && me.email || "" };
    if (o.projectId) d.projectId = o.projectId; else d.site = { name: o.siteName || "One-off job", address: o.siteAddress || "", phone: o.sitePhone || "" };
    if (o.stops && o.stops.length) d.stops = o.stops;
    if (o.adoptEvent) { d.adoptEvent = o.adoptEvent; if (o.allDay) d.allDay = true; }
    if (o.clientConfirmed) d.clientConfirmed = true; if (o.outdoor) d.outdoor = true;
    return save([{ op: "set", coll: "workorders", id: id, data: d }]).then(function () { return id; });
  }
  function fieldLog(id, entry) { var cur = (raw.workorders || {})[id] || {}; return (cur.fieldLog || []).concat([entry]).slice(-40); }
  function onMyWay(id, crewId) { var cur = (raw.workorders || {})[id] || {}, on = {}; for (var k in (cur.onway || {})) on[k] = cur.onway[k]; on[crewId] = stamp(); return woChange(id, { onway: on, fieldLog: fieldLog(id, { at: Date.now(), who: crewId, t: "On the way" }) }); }
  function checkIn(id, crewId, name) {
    var w = (raw.workorders || {})[id] || {}, at = stamp(), today = at.slice(0, 10), em = me && me.email || "", writes = [];
    try { today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()); } catch (e) {}
    vals("visits").filter(function (v) { return String(v.person || "").toLowerCase() === em && !v.out; }).forEach(function (v) { writes.push(setRow("visits", v.id, { out: at, outAt: at, outAuto: true, outBy: em })); });
    writes.push({ op: "set", coll: "visits", id: newId("v_"), data: { projectId: w.projectId || "wo:" + id, woId: id, date: today, person: em, personName: name || "", in: at, inAt: at, out: null, note: "", by: em, at: at } });
    if ((w.status || "scheduled") === "scheduled") { var c = setRow("workorders", id, { status: "inprogress", updatedAt: at, updatedBy: em }); writes.push(c); }
    return save(writes);
  }
  function checkOut(id, extra) {
    var em = me && me.email || "", at = stamp(), writes = [];
    vals("visits").filter(function (v) { return String(v.person || "").toLowerCase() === em && !v.out && (v.woId === id || v.projectId === "wo:" + id || v.projectId === ((raw.workorders || {})[id] || {}).projectId); }).forEach(function (v) { writes.push(setRow("visits", v.id, { out: at, outAt: at, outBy: em })); });
    if (extra) { extra.updatedAt = at; extra.updatedBy = em; writes.push(setRow("workorders", id, extra)); }
    return writes.length ? save(writes) : Promise.resolve(null);
  }
  function setTask(taskId, done) { return save([setRow("tasks", taskId, { status: done ? "done" : "open", doneAt: done ? stamp() : "", doneBy: done ? (me && me.email || "") : "" })]); }
  function setBring(pid, itemId, done) { var p = (raw.projects || {})[pid]; if (!p) return Promise.reject(new Error("That project isn't loaded.")); var l = (p.bring || []).map(function (x) { if (x.id !== itemId) return x; var y = {}; for (var k in x) y[k] = x[k]; y.done = done; y.doneAt = done ? stamp() : ""; y.doneBy = done ? (me && me.email || "") : ""; return y; }); return save([setRow("projects", pid, { bring: l, updatedAt: stamp(), updatedBy: me && me.email || "" })]); }
  function aiDay(text, date, owner) { return run("woDayAI", [text, { crew: vals("crew").filter(function (c) { return c.active !== false; }).map(function (c) { return String(c.name || "").trim(); }).filter(Boolean), dists: [], hw: [], date: date || "", owner: owner || "" }]); }
  function addressSuggest(q) { return run("addressSuggest", [q]); }
  function busyNow() { return cachedAt ? Promise.reject(new Error("Still getting the latest from the board. Try again in a moment.")) : null; }
  /* holds on the shared calendar: the board's own cancelHold and updateHold (office and admins) */
  function cancelHold(eventId) { return busyNow() || run("cancelHold", [eventId]).then(function () { return poll(); }); }
  function updateHold(o) { return busyNow() || run("updateHold", [o]).then(function () { return poll(); }); }
  function askOff(o) { if (cachedAt) return Promise.reject(new Error("Still getting the latest from the board. Try again in a moment.")); return run("submitTimeOff", [o]); }
  function decideOff(id, yes) { if (cachedAt) return Promise.reject(new Error("Still getting the latest from the board. Try again in a moment.")); return run("decideTimeOff", [id, !!yes, ""]); }

  window.ABSBoard = {
    key: key, forget: forget, emailLink: emailLink, useLink: useLink, load: load, loadCached: loadCached, refresh: refresh, cachedAt: function () { return cachedAt; }, loadTasks: loadTasks, poll: poll, build: build,
    aiDay: aiDay, addressSuggest: addressSuggest, woChange: woChange, woMany: woMany, woNew: woNew, fieldLog: fieldLog, onMyWay: onMyWay, checkIn: checkIn, checkOut: checkOut, setTask: setTask, setBring: setBring, askOff: askOff, decideOff: decideOff, cancelHold: cancelHold, updateHold: updateHold,
    boardLink: function (q) { return BOARD_APP + (q || ""); }, raw: function () { return raw; }, me: function () { return me; }
  };
})();
