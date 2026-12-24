/* Audio Breakthroughs Schedule: Office (plan the week) and Tech (my day).
   Standalone app. For now it runs on sample data kept on this device (localStorage), so nothing reaches the board.
   All dates and times are Eastern Time (America/New_York). */
(function () {
  "use strict";
  var VER = "12-24-26K";
  var TZ = "America/New_York";
  var KEY = "abs.data.v1", MEKEY = "abs.me", MODEKEY = "abs.mode";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 10); }

  /* ---------- Eastern Time ---------- */
  function etParts(d) {
    var o = {}; new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d || new Date()).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  function todayISO() { var p = etParts(); return p.year + "-" + p.month + "-" + p.day; }
  function nowMin() { var p = etParts(); return (+p.hour) * 60 + (+p.minute); }
  function isoToDate(iso) { var a = iso.split("-"); return new Date(Date.UTC(+a[0], +a[1] - 1, +a[2], 12)); }
  function dateToISO(d) { return d.toISOString().slice(0, 10); }
  function addDays(iso, n) { var d = isoToDate(iso); d.setUTCDate(d.getUTCDate() + n); return dateToISO(d); }
  function dow(iso) { return isoToDate(iso).getUTCDay(); }
  function mondayOf(iso) { var w = dow(iso); return addDays(iso, w === 0 ? -6 : 1 - w); }
  var DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], DL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], ML = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function md(iso) { var d = isoToDate(iso); return MN[d.getUTCMonth()] + " " + d.getUTCDate(); }
  function longDay(iso) { var d = isoToDate(iso); return DL[d.getUTCDay()] + ", " + ML[d.getUTCMonth()] + " " + d.getUTCDate(); }
  function shortDay(iso) { return DN[dow(iso)] + ", " + md(iso); }
  function toMin(t) { if (!t) return null; var a = String(t).split(":"); return (+a[0]) * 60 + (+a[1] || 0); }
  function clock(t, short) {
    var m = typeof t === "number" ? t : toMin(t); if (m == null) return "";
    var h = Math.floor(m / 60), mi = m % 60, ap = h >= 12 ? "PM" : "AM", h12 = h % 12 || 12;
    if (short) return h12 + (mi ? ":" + String(mi).padStart(2, "0") : "");
    return h12 + ":" + String(mi).padStart(2, "0") + " " + ap;
  }
  function span(j) { if (!j.start) return "All day"; return clock(j.start, true) + "–" + clock(j.end || j.start, true); }
  function stampClock(ts) { var p = etParts(new Date(ts)); return clock((+p.hour) * 60 + (+p.minute)); }
  function relDay(iso) { var t = todayISO(); if (iso === t) return "Today"; if (iso === addDays(t, 1)) return "Tomorrow"; if (iso === addDays(t, -1)) return "Yesterday"; return shortDay(iso); }

  /* ---------- data ---------- */
  var D = null, undoStack = [];
  var COLORS = ["#2457a6", "#0f766e", "#b45309", "#be185d", "#475569", "#7c3aed", "#c2410c", "#15803d", "#0369a1", "#9f1239"];
  function seed() {
    var t = todayISO(), m0 = mondayOf(t), m1 = addDays(m0, 7);
    var people = [
      { id: "p1", name: "Sam Torres", role: "Lead tech", color: "#2457a6" },
      { id: "p2", name: "Dana Kim", role: "Tech", color: "#0f766e" },
      { id: "p3", name: "Luis Romero", role: "Tech", color: "#b45309" },
      { id: "p4", name: "Priya Nair", role: "Tech", color: "#be185d" },
      { id: "p5", name: "Mike Walsh", role: "Install", color: "#475569" }
    ];
    var clients = {
      bell: { client: "Bellamy Estate", address: "412 Orchard Hill Rd, Westport, CT", phone: "203-555-0141", gate: "Gate code 4471. Park by the garage, not the circle. Dog is friendly.", net: "Wi-Fi: Bellamy-Home · Lutron processor 192.168.1.40", color: "#2457a6" },
      fen: { client: "Fenwick Office", address: "88 Commerce Dr, Stamford, CT", phone: "203-555-0177", gate: "Check in at the front desk. Rack is in the 2nd floor closet.", net: "Rack: Unifi UDM · ISP modem in closet B", color: "#c2410c" },
      lake: { client: "Lakeview Condo 2A", address: "15 Lakeview Ter #2A, Norwalk, CT", phone: "203-555-0119", gate: "Buzz 2A. Visitor parking on the left.", net: "", color: "#be185d" },
      cor: { client: "Corrigan Pool House", address: "7 Bayberry Ln, Darien, CT", phone: "203-555-0163", gate: "Pool gate unlocked. Power at the cabana panel.", net: "", color: "#b45309", outdoor: true },
      okf: { client: "Okafor Home Theater", address: "230 Ridge Rd, Wilton, CT", phone: "203-555-0130", gate: "", net: "Theater rack: Control4 EA-5 at 192.168.0.20", color: "#0f766e" },
      ames: { client: "Dr. Ames", address: "51 Mill Pond Rd, New Canaan, CT", phone: "203-555-0188", gate: "", net: "", color: "#7c3aed" },
      marsh: { client: "Marsh Builders spec house", address: "Lot 4, Hollow Tree Ridge, Darien, CT", phone: "203-555-0102", gate: "Builder lockbox 1975.", net: "", color: "#475569" },
      shop: { client: "Shop", address: "Audio Breakthroughs shop", phone: "", gate: "", net: "", color: "#15803d" }
    };
    var jobs = [];
    function J(k, date, start, end, crew, title, extra) {
      var c = clients[k], j = { id: uid(), client: c.client, address: c.address, phone: c.phone, gate: c.gate, net: c.net, color: c.color, outdoor: !!c.outdoor,
        title: title, date: date, start: start, end: end, crew: crew, status: "scheduled", confirmed: true, notes: "", tasks: [], bring: [], photos: [], log: [] };
      Object.keys(extra || {}).forEach(function (x) { j[x] = extra[x]; }); jobs.push(j); return j;
    }
    var bellTasks = function () { return ["Mount keypads, 1st floor", "Mount keypads, 2nd floor", "Program scenes", "Test shades in the primary bedroom", "Walk the client through the app", "Photo of the panel when closed"].map(function (x) { return { t: x, done: false }; }); };
    var bellBring = function () { return [{ t: "14 Palladiom keypads (bin B-3)", done: false }, { t: "Lutron programming laptop", done: false }, { t: "Keypad engraving sheet (printed)", done: false }]; };
    /* this week: Mon to Fri, skipping days already gone except today */
    for (var i = 0; i < 5; i++) {
      var d = addDays(m0, i);
      J("bell", d, "08:00", "16:00", ["p1", "p2"], "Lutron trim-out", { tasks: bellTasks(), bring: bellBring() });
      J("marsh", d, "07:00", "15:00", ["p5"], "Pre-wire", { tasks: [{ t: "Run speaker wire, 2nd floor", done: false }, { t: "Label every run", done: false }] });
      if (i % 2 === 0) J("fen", d, "08:00", "12:00", ["p3"], "Network rack", { tasks: [{ t: "Mount switch and patch panel", done: false }, { t: "Label ports", done: false }] });
      else J("ames", d, "08:00", "12:00", ["p3"], "TV mount", { bring: [{ t: "Wall mount (bin A-1)", done: false }] });
      J("lake", d, "13:00", "15:00", ["p3"], "Service · TV won't turn on");
      J("okf", d, "09:00", "13:00", ["p4"], "Calibration");
    }
    /* next week */
    J("bell", m1, "08:00", "16:00", ["p1", "p2"], "Lutron trim-out", { tasks: bellTasks(), bring: bellBring() });
    J("bell", addDays(m1, 1), "08:00", "16:00", ["p1"], "Lutron trim-out", { tasks: bellTasks() });
    J("bell", addDays(m1, 2), "08:00", "12:00", ["p1"], "Punch list");
    J("fen", addDays(m1, 2), "11:00", "14:00", ["p1"], "Network rack, part 2");
    J("bell", addDays(m1, 3), "08:00", "12:00", ["p4"], "Punch list");
    J("bell", m1, "08:00", "16:00", ["p2"], "Lutron trim-out");
    J("cor", addDays(m1, 2), "09:00", "15:00", ["p2", "p3"], "Outdoor speakers", { confirmed: null });
    J("fen", m1, "08:00", "12:00", ["p3"], "Network rack");
    J("lake", m1, "13:00", "15:00", ["p3"], "Service");
    J("ames", addDays(m1, 1), "08:00", "12:00", ["p3"], "TV mount");
    J("okf", addDays(m1, 2), "09:00", "13:00", ["p4"], "Calibration");
    J("shop", addDays(m1, 3), "08:00", "12:00", ["p1"], "Prep racks");
    [0, 1, 3].forEach(function (k) { J("marsh", addDays(m1, k), "07:00", k === 3 ? "11:00" : "15:00", ["p5"], "Pre-wire"); });
    /* needs scheduling */
    [["Hartwell Residence", "Shade install", "2 people · 1 day", "#7b4fc4", "19 Cobb Ln, Weston, CT"],
     ["Pine Ridge Dental", "Service call · Wi-Fi drops", "1 person · 2 hrs", "#c2410c", "300 Post Rd, Fairfield, CT"],
     ["Okafor Home Theater", "Remote programming touch-up", "1 person · ½ day", "#0f766e", "230 Ridge Rd, Wilton, CT"],
     ["Lakeview Condo 4B", "Keypad engraving swap", "1 person · 1 hr", "#be185d", "15 Lakeview Ter #4B, Norwalk, CT"]]
      .forEach(function (x) { jobs.push({ id: uid(), client: x[0], title: x[1], est: x[2], color: x[3], address: x[4], phone: "", gate: "", net: "", date: null, start: "08:00", end: "12:00", crew: [], status: "scheduled", confirmed: null, notes: "", tasks: [], bring: [], photos: [], log: [] }); });
    var timeoff = [
      { id: uid(), person: "p4", date: m1, note: "Vacation", status: "ok" },
      { id: uid(), person: "p3", date: addDays(m1, 3), note: "Personal", status: "ok" },
      { id: uid(), person: "p5", date: addDays(m1, 2), note: "Dentist", status: "ok" },
      { id: uid(), person: "p2", date: addDays(m1, 9), note: "Family trip", status: "requested" }
    ];
    var hol = { "12-24": ["Christmas Eve", true], "12-25": ["Christmas", false], "12-31": ["New Year's Eve", true], "01-01": ["New Year's Day", false] };
    for (var k = -7; k < 60; k++) { var dd = addDays(t, k), h = hol[dd.slice(5)]; if (h) timeoff.push({ id: uid(), person: "*", date: dd, note: h[0], half: h[1], status: "ok" }); }
    /* today's live sample: who's where */
    jobs.forEach(function (j) {
      if (j.date !== t) return; var nm = nowMin(), s = toMin(j.start), e = toMin(j.end);
      if (nm >= e) { j.status = j.client === "Fenwick Office" ? "onsite" : "done"; j.arrivedAt = Date.now() - (nm - s) * 60000; if (j.status === "done") j.doneAt = Date.now() - (nm - e) * 60000; }
      else if (nm >= s) { j.status = "onsite"; j.arrivedAt = Date.now() - (nm - s + 4) * 60000; if (j.tasks.length) { j.tasks[0].done = true; if (j.tasks[1]) j.tasks[1].done = true; } }
      else if (nm >= s - 30) j.status = "onway";
    });
    return { v: 1, people: people, jobs: jobs, timeoff: timeoff, seeded: t };
  }
  /* made-up sample jobs only on a demo link (…/schedule/?demo), so they can't be mistaken for the real schedule */
  var DEMO = /[?&]demo\b/.test(location.search) || location.protocol === "file:";
  var BRD = window.ABSBoard, SRC = "connect", SRCKEY = "abs.src", lastSync = 0, loadErr = "";
  function isBoard() { return SRC === "board"; }
  function load() { if (isBoard()) { rebuild(); return; } try { D = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { D = null; } if (!D || !D.people) { D = seed(); save(); } }
  function rebuild() { D = BRD.build(todayISO(), addDays); lastSync = Date.now(); }
  function useSample() { SRC = "sample"; try { localStorage.setItem(SRCKEY, "sample"); } catch (e) {} load(); render(); }
  var stale = 0, staleErr = "";
  function wantTasks() { if (mode !== "tech" || !D || !D.me.crewId) return; var t = todayISO(), need = D.jobs.some(function (j) { return j.taskCount && !j.tasks.length && j.crew.indexOf(D.me.crewId) >= 0 && (j.endDate || j.date || t) >= t; }); if (need) BRD.loadTasks().then(function (ch) { if (ch) { rebuild(); if (!$("#dlg")) render(); } }); }
  function boardStart() {
    SRC = "board"; D = null; loadErr = ""; staleErr = ""; try { localStorage.setItem(SRCKEY, "board"); } catch (e) {}
    var fail = function (e) { if (e && e.off) { SRC = "connect"; loadErr = e.message; D = null; stale = 0; } else if (stale) staleErr = (e && e.message) || "The board didn't answer."; else loadErr = (e && e.message) || "The board didn't answer."; render(); };
    /* the last copy this device saw opens right away, marked with its time; the board then sends only what changed */
    if (BRD.loadCached()) { stale = BRD.cachedAt(); rebuild(); render();
      BRD.refresh().then(function () { stale = 0; rebuild(); if (!$("#dlg")) render(); else { var u = $("#syncAt"); if (u) u.textContent = syncText(); } wantTasks(); }, fail); return; }
    render();
    BRD.load().then(function () { rebuild(); render(); wantTasks(); }, fail);
  }
  var polling = false;
  function boardPoll(force) {
    if (!isBoard() || !D || polling) return; if (stale) { if (force) boardStart(); return; } if (!force && (document.hidden || $("#dlg") || document.querySelector("input:focus,textarea:focus"))) return;
    polling = true; BRD.poll().then(function (ch) { polling = false; if (ch || force) { rebuild(); render(); } else { lastSync = Date.now(); var u = $("#syncAt"); if (u) u.textContent = syncText(); } }, function (e) { polling = false; if (e && e.off) { SRC = "connect"; loadErr = e.message; render(); } });
  }
  function syncText() { return lastSync ? "updated " + stampClock(lastSync) : ""; }
  /* a write to the board: show it right away, then the board's answer; if the board says no, show why and reload */
  function boardDo(promise, okMsg) {
    rebuild(); render();
    return promise.then(function (r) { rebuild(); render(); if (okMsg) toast(okMsg); return r; }, function (e) { toast((e && e.message) || "That didn't save."); boardPoll(true); throw e; });
  }
  function save() { if (isBoard()) return; try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast("This device is out of room. Remove some photos."); } }
  function snapshot(label) { if (isBoard()) return; undoStack.push({ label: label, data: JSON.stringify(D) }); if (undoStack.length > 20) undoStack.shift(); }
  function undo() { var u = undoStack.pop(); if (!u) return; D = JSON.parse(u.data); save(); render(); toast("Undone: " + u.label); }
  function person(id) { return D.people.filter(function (p) { return p.id === id; })[0] || { id: id, name: "?", color: "#888", role: "" }; }
  function first(id) { var p = person(id), w = p.name.split(" "), f = w[0]; if (w.length > 1 && D.people.some(function (q) { return q.id !== id && q.name.split(" ")[0] === f; })) return f + " " + w[w.length - 1].charAt(0) + "."; return f; }
  function initials(p) { return p.name.split(/\s+/).map(function (x) { return x[0]; }).join("").slice(0, 2).toUpperCase(); }
  function job(id) { return D.jobs.filter(function (j) { return j.id === id; })[0]; }
  /* on the board, a job only asks for a client confirmation after it's been moved here (the board itself doesn't track it) */
  function needConfirm(j) { return isBoard() ? !!j.askConfirm && !j.confirmed : !j.confirmed; }
  function jobOn(j, date) { return j.date === date || (!!j.endDate && !!j.date && date > j.date && date <= j.endDate); }
  function busyOn(date, pid) { return (D.busy || []).filter(function (b) { return b.date === date && b.person === pid; }); }
  function partsOn(date, pid) { return (D.parts || []).filter(function (x) { return x.date === date && x.person === pid; }).sort(function (a, b) { return (a.at || "").localeCompare(b.at || ""); }); }
  function partShort(x) { if (x.kind === "half") return x.half === "AM" ? "Half day (off AM)" : x.half === "PM" ? "Half day (off PM)" : "Half day"; var c = x.at ? clock(x.at) : "";
    return (x.kind === "leave" ? (c ? "Leaves " + c : "Leaving early") : x.kind === "start" ? (c ? "Starts " + c : "Late start") : (x.word || "Appointment") + (c ? " " + (x.until ? clock(x.at, true) + "–" + clock(x.until) : c) : "")) + (x.status === "requested" ? " (asked)" : ""); }
  /* the part of the work day a late start, early leave or appointment takes away, in minutes [from, to] */
  function partBlock(x, dayStart, dayEnd) { var a = toMin(x.at), u = toMin(x.until);
    if (x.kind === "start") return [dayStart, a != null ? a : dayStart + 120]; if (x.kind === "leave") return [a != null ? a : dayEnd - 120, dayEnd];
    if (x.kind === "half") return x.half === "PM" ? [12 * 60, dayEnd] : x.half === "AM" ? [dayStart, 12 * 60] : [12 * 60, dayEnd];
    return a != null ? [a, u != null && u > a ? u : a + 60] : null; }
  function partChips(date, pid) { return partsOn(date, pid).map(function (x) { return '<span class="partchip" title="' + esc(x.title || "On their calendar") + '">' + esc(partShort(x)) + "</span>"; }).join(""); }
  function needsScheduling(j) { if (!j.date) return true; return isBoard() && !j.crew.length && j.status === "scheduled" && (j.endDate || j.date) >= todayISO(); }
  function jobsOn(date, pid) { return D.jobs.filter(function (j) { return jobOn(j, date) && (!pid || j.crew.indexOf(pid) >= 0); }).sort(function (a, b) { return (toMin(a.start) || 0) - (toMin(b.start) || 0); }); }
  function holidayOn(date) { return D.timeoff.filter(function (o) { return o.person === "*" && o.date === date; })[0]; }
  function offOn(date, pid) { return D.timeoff.filter(function (o) { return o.person === pid && o.date === date && o.status !== "denied"; })[0]; }
  function isOff(date, pid) { var h = holidayOn(date); if (h && !h.half) return h; var o = offOn(date, pid); return o && o.status === "ok" ? o : null; }
  function overlaps(date, pid) {
    var js = jobsOn(date, pid), out = [];
    for (var i = 0; i < js.length; i++) for (var k = i + 1; k < js.length; k++) {
      var a = js[i], b = js[k], as = toMin(a.start), ae = toMin(a.end), bs = toMin(b.start), be = toMin(b.end);
      if (as == null || bs == null) { out.push([a, b, null]); continue; }
      var s = Math.max(as, bs), e = Math.min(ae, be); if (s < e) out.push([a, b, s, e]);
    }
    return out;
  }
  function lateBy(j) { if (j.date !== todayISO() || j.status === "done" || j.status === "return") return 0; var e = toMin(j.end); if (e == null) return 0; var n = nowMin(); return n > e ? n - e : 0; }

  /* ---------- tiny UI helpers ---------- */
  var toastT;
  function toast(msg, withUndo) {
    var t = $("#toast"); if (t) t.remove(); clearTimeout(toastT);
    t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status");
    t.innerHTML = "<span>" + esc(msg) + "</span>" + (withUndo && !isBoard() ? '<button type="button" data-act="undo">Undo</button>' : "");
    document.body.appendChild(t); toastT = setTimeout(function () { t.remove(); }, 5000);
  }
  function dialog(html, onMount) {
    closeDialog(); var bg = document.createElement("div"); bg.className = "dlgbg"; bg.id = "dlg";
    bg.innerHTML = '<div class="dlg" role="dialog" aria-modal="true">' + html + "</div>";
    bg.addEventListener("click", function (e) { if (e.target === bg) closeDialog(); });
    document.body.appendChild(bg); if (onMount) onMount(bg); var f = bg.querySelector("input,select,textarea,button"); if (f) f.focus();
  }
  function closeDialog() { var d = $("#dlg"); if (d) d.remove(); }
  function mapsUrl(addr) { var ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1; return (ios ? "https://maps.apple.com/?daddr=" : "https://www.google.com/maps/dir/?api=1&destination=") + encodeURIComponent(addr || ""); }
  function logTo(j, who, text) { j.log = j.log || []; j.log.push({ at: Date.now(), who: who, t: text }); }

  /* ---------- mode ---------- */
  var mode = null;
  function pickMode() {
    var h = location.hash.replace("#", "");
    if (h === "office" || h === "tech") { mode = h; try { localStorage.setItem(MODEKEY, h); } catch (e) {} }
    else { try { mode = localStorage.getItem(MODEKEY); } catch (e) {} }
  }
  function setMode(m) { mode = m; try { localStorage.setItem(MODEKEY, m || ""); } catch (e) {} history.replaceState(null, "", m ? "#" + m : location.pathname); render(); }

  function render() {
    document.body.className = mode === "tech" ? "tech" : mode === "office" ? "office" : "";
    var app = $("#app");
    if (SRC === "connect") { app.innerHTML = connectScreen(); return; }
    if (isBoard() && !D) { app.innerHTML = '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Schedule</h1><div class="sub">' + (loadErr ? esc(loadErr) : "Getting the schedule from the board…") + "</div></div></div>" + (loadErr ? '<div class="body"><button type="button" class="btn pri" data-act="retry">Try again</button> <button type="button" class="btn" data-act="sample">Use sample data</button></div>' : "") + "</div>"; return; }
    if (isBoard() && mode === "office" && !D.me.staff) mode = "tech";
    if (isBoard() && !mode && !D.me.staff) mode = "tech";
    if (!mode) { app.innerHTML = chooser(); return; }
    if (mode === "office") app.innerHTML = office(); else app.innerHTML = tech();
    if (mode === "office" && O.tab === "tv") app.insertAdjacentHTML("beforeend", shopTV());
  }
  function demoBar(extra) {
    if (isBoard() && stale) return '<div class="demo" style="display:flex;gap:8px;justify-content:center;align-items:center"><span>⏳ Saved copy from ' + esc(relDay(new Date(stale).toLocaleDateString("en-CA", { timeZone: TZ }))) + " " + esc(stampClock(stale)) + ". " + (staleErr ? "Couldn't reach the board: " + esc(staleErr) : "Getting the latest…") + "</span>" + (staleErr ? '<button type="button" class="btn sm" data-act="refresh">Try again</button>' : "") + "</div>";
    if (isBoard()) return '<div class="demo" style="background:var(--accent-soft);color:var(--accent);display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:nowrap"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">From the board · ' + esc(D.me.name) + ' · <span id="syncAt">' + esc(syncText()) + '</span></span><button type="button" class="btn sm" data-act="refresh" aria-label="Refresh">↻</button></div>';
    return '<div class="demo" style="background:#b3261e;color:#fff;font-size:14px">⚠ MADE-UP SAMPLE JOBS, NOT THE REAL SCHEDULE. Sample data. Changes stay on this ' + (mode === "tech" ? "phone" : "computer") + " for now. " + (extra || "") + '<button type="button" class="btn sm" data-act="reset" style="margin-left:8px">Start the sample over</button><button type="button" class="btn sm" data-act="connect" style="margin-left:6px">Connect to the board</button></div>'; }
  function connectScreen() {
    return '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Schedule</h1><div class="sub">Connect this ' + (/Mobi|iPhone|Android/.test(navigator.userAgent) ? "phone" : "computer") + ' to the board once</div></div></div><div class="body">' +
      (loadErr ? '<div class="alert">' + esc(loadErr) + "</div>" : "") +
      '<div class="card"><h3>Email me my setup link</h3><div class="sub" style="margin-bottom:8px">Type your work email. The link opens the board\'s phone app and connects this device. Then come back here.</div><input id="cnEmail" type="email" autocomplete="email" placeholder="you@audio1975.com"><button type="button" class="big" data-act="cnemail">Email me my setup link</button><div id="cnMsg" class="sub" style="margin-top:8px"></div></div>' +
      '<div class="card"><h3>Or paste a setup link</h3><div class="sub" style="margin-bottom:8px">From the board: More › Offline phone app, or the setup email.</div><input id="cnPaste" type="url" placeholder="Setup link"><button type="button" class="btn" data-act="cnpaste" style="margin-top:8px">Use this link</button></div>' +
      (DEMO ? '<div class="card"><h3>Just looking?</h3><div class="sub" style="margin-bottom:8px">Try it with made-up jobs. Nothing goes to the board.</div><button type="button" class="btn" data-act="sample">Use sample data</button></div>' : "") +
      '<div class="sub" style="text-align:center">Already set up the board\'s phone app on this device? It connects by itself. <a href="' + esc(BRD.boardLink()) + '">Open the board app</a></div></div></div>';
  }
  function chooser() {
    return '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Schedule</h1><div class="sub">' + esc(longDay(todayISO())) + '</div></div></div><div class="body">' +
      '<div class="card"><h3>Which one are you?</h3><div class="ppick">' +
      '<button type="button" data-act="mode" data-m="office"><span class="av" style="--c:#1b2733">🏢</span><span>Office<br><span class="sub">Plan the week and see what\'s going on</span></span></button>' +
      '<button type="button" data-act="mode" data-m="tech"><span class="av" style="--c:#2457a6">🚐</span><span>Tech<br><span class="sub">See your day and your stops</span></span></button>' +
      "</div></div></div></div>";
  }

  /* =========================================================
     OFFICE
     ========================================================= */
  var O = { tab: "week", weekStart: null, days: 5, picked: null, freeDate: null, freeNeed: 2, dayDate: null, view: "day", sort: "az" };
  try { var op = JSON.parse(localStorage.getItem("abs.sched.office2") || "{}"); if (op.view === "week") O.view = "week"; if (op.sort === "time") O.sort = "time"; if (op.group === "team") O.group = "team"; } catch (e) {}
  function savePref() { try { localStorage.setItem("abs.sched.office2", JSON.stringify({ view: O.view, sort: O.sort, group: O.group })); } catch (e) {} }
  function weekendBusy(x) { return D.jobs.some(function (j) { return jobOn(j, x); }) || (D.holds || []).some(function (h) { return h.date === x; }); }
  function weekDays() { var out = [], d = O.weekStart, n = O.days === 10 ? 14 : 7; for (var i = 0; i < n; i++) { var x = addDays(d, i), w = dow(x); if ((w !== 0 && w !== 6) || O.weekends || weekendBusy(x)) out.push(x); } return out; }
  function office() {
    if (!O.weekStart) { var t = todayISO(); O.weekStart = mondayOf(dow(t) >= 5 || dow(t) === 0 ? addDays(t, 3) : t); }
    if (!O.freeDate) O.freeDate = addDays(todayISO(), dow(todayISO()) === 5 ? 3 : 1);
    if (!O.dayDate) O.dayDate = todayISO();
    if (O.view === "day" && O.tab === "week" && !O.dayPicked && O.weekStart !== mondayOf(O.dayDate)) O.weekStart = mondayOf(O.dayDate);
    var tabs = [["week", "Week planner"], ["today", "Today, live"], ["free", "Who's free?"], ["tv", "📺 Shop TV"]];
    var h = demoBar() + '<div class="top"><div class="logo">A<b>B</b></div><div class="tt"><b>Schedule</b><small>Office · ' + esc(shortDay(todayISO())) + ", " + isoToDate(todayISO()).getUTCFullYear() + "</small></div>" +
      '<div class="tabs">' + tabs.map(function (t) { return '<button type="button" class="tab" data-act="otab" data-t="' + t[0] + '" aria-pressed="' + (O.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="seg vsw" role="group" aria-label="Week or day"><button type="button" data-act="view" data-v="week" aria-pressed="' + (O.tab === "week" && O.view !== "day") + '">📅 Week</button><button type="button" data-act="view" data-v="day" aria-pressed="' + (O.tab === "week" && O.view === "day") + '">🕘 Day</button></div>' +
      '<div class="seg vsw" role="group" aria-label="Individual or team"><button type="button" data-act="group" data-v="ind" aria-pressed="' + (O.group !== "team") + '">👤 Individual</button><button type="button" data-act="group" data-v="team" aria-pressed="' + (O.group === "team") + '">👥 Team</button></div>' +
      '<div class="sp"></div>' + (isBoard() ? '<button type="button" class="btn" data-act="aiday" title="Paste a day\'s plan and Smart fill makes the work orders">✨ Paste a day\'s plan</button>' : "") + '<button type="button" class="btn rain" data-act="rain">🌧 Rain day: move a day</button><button type="button" class="btn" data-act="timeoff">🌴 Time off</button>' + (isBoard() && !D.me.crewId ? "" : '<button type="button" class="btn" data-act="mode" data-m="tech" title="Switch to the tech view">🚐 Tech view</button>') + '<button type="button" class="btn dk" data-act="newjob">+ Work order</button></div>';
    h += '<div class="wrap">' + leftSide() + '<div class="main">' + (O.tab === "today" ? todayLive() : O.tab === "free" ? freeFull() : weekGrid()) + "</div>" + rightSide() + "</div>";
    return h;
  }
  function leftSide() {
    var un = D.jobs.filter(needsScheduling);
    return '<div class="side-l"><div class="card tray"><h3>Needs scheduling</h3><div class="sub">' + (un.length ? "Drag a job onto a person and day, or tap it, then tap a day" : "Everything is on the schedule.") + "</div>" +
      un.map(function (j) { return '<button type="button" class="job' + (O.picked === j.id ? " picked" : "") + '" draggable="true" data-drag="' + j.id + '" data-act="pick" data-id="' + j.id + '" style="--c:' + esc(j.color) + '"><b>' + esc(j.client) + "</b><span>" + esc(j.title) + (j.est ? " · " + esc(j.est) : "") + "</span></button>"; }).join("") +
      '<button type="button" class="btn sm" data-act="newjob" data-unsched="1" style="margin-top:10px">+ Add a job to schedule later</button></div>' +
      (isBoard() && (D.service || []).length ? '<div class="card" style="margin-top:14px"><h3>Open service calls</h3><div class="sub">No work order yet. Open one on the board to schedule it.</div>' + D.service.slice(0, 8).map(function (x) { return '<a class="alert i" style="text-decoration:none" href="' + esc(BRD.boardLink("?sc=" + encodeURIComponent(x.id))) + '" target="_blank" rel="noopener"><b>' + esc(x.client) + "</b>" + (x.number ? " · " + esc(x.number) : "") + (x.issue ? "<br>" + esc(String(x.issue).slice(0, 80)) : "") + "</a>"; }).join("") + "</div>" : "") +
      '<div class="card" style="margin-top:14px">' + freeMini() + "</div></div>";
  }
  function freeInfo(date, pid) {
    var off = isOff(date, pid); if (off) return { free: false, txt: "off · " + (off.note || "time off") };
    var nmd = namedIn(date, pid); if (nmd) return { free: false, txt: "named in “" + String(nmd.title).slice(0, 40) + "”" };
    var hol = holidayOn(date), dayEnd = hol && hol.half ? 12 * 60 : 16 * 60 + 30, dayStart = 7 * 60 + 30;
    var js = jobsOn(date, pid).concat(busyOn(date, pid)), pb = partsOn(date, pid).filter(function (x) { return x.status === "ok"; }).map(function (x) { return partBlock(x, dayStart, dayEnd); }).filter(Boolean);
    if (!js.length && !pb.length) return { free: true, all: true, txt: "all day" + (hol && hol.half ? " (half day)" : "") };
    var busy = js.map(function (j) { return [j.start ? toMin(j.start) : dayStart, j.end ? toMin(j.end) : dayEnd]; }).concat(pb).sort(function (a, b) { return a[0] - b[0]; });
    var gaps = [], cur = dayStart; busy.forEach(function (b) { if (b[0] - cur >= 90) gaps.push([cur, b[0]]); cur = Math.max(cur, b[1]); }); if (dayEnd - cur >= 90) gaps.push([cur, dayEnd]);
    if (!gaps.length) return { free: false, txt: "booked" };
    return { free: true, txt: gaps.map(function (g) { return g[1] >= dayEnd ? "after " + clock(g[0]) : g[0] <= dayStart ? "until " + clock(g[1]) : clock(g[0], true) + "–" + clock(g[1]); }).join(", ") };
  }
  function freeMini() {
    var d = O.freeDate, list = D.people.map(function (p) { return [p, freeInfo(d, p.id)]; }).filter(function (x) { return x[1].free; });
    list.sort(function (a, b) { return (b[1].all ? 1 : 0) - (a[1].all ? 1 : 0); });
    return "<h3>Who's free?</h3>" + '<div style="display:flex;gap:6px;margin:6px 0"><input type="date" value="' + d + '" data-in="freeDate" aria-label="Day"><select data-in="freeNeed" aria-label="People needed" style="width:auto">' + [1, 2, 3, 4].map(function (n) { return "<option" + (n === O.freeNeed ? " selected" : "") + ">" + n + "</option>"; }).join("") + "</select></div>" +
      '<div class="sub">' + esc(shortDay(d)) + " · need " + O.freeNeed + "</div>" +
      '<div class="free">' + (list.length ? list.map(function (x) { return "<span>" + esc(first(x[0].id)) + " · " + esc(x[1].txt) + "</span>"; }).join("") : '<span class="no">Nobody is free</span>') + "</div>" +
      (list.length < O.freeNeed ? '<div class="alert w">Only ' + list.length + " free. You need " + O.freeNeed + ".</div>" : "");
  }
  function freeFull() {
    var days = weekDays();
    var h = '<div class="bar"><div class="navgrp"><button type="button" class="btn" data-act="wk" data-n="-7" aria-label="Week before">‹</button><button type="button" class="btn" data-act="wk" data-n="7" aria-label="Next week">›</button></div><b class="bartitle">Who\'s free · week of ' + esc(md(O.weekStart)) + '</b></div>';
    h += '<div class="gridwrap"><div class="grid" style="grid-template-columns:140px repeat(' + days.length + ',minmax(110px,1fr))"><div class="gh"></div>' + days.map(dayHead).join("");
    D.people.forEach(function (p) {
      h += personCell(p);
      days.forEach(function (d) { var f = freeInfo(d, p.id); h += '<div class="cell' + (f.free ? "" : " off") + '" data-act="newjob" data-date="' + d + '" data-pid="' + p.id + '"><div class="' + (f.free ? "okmsg" : "offlbl") + '" style="margin:0">' + (f.free ? "✓ Free " : "") + esc(f.txt) + "</div></div>"; });
    });
    return h + '</div></div><div class="sub legend">Tap a free cell to book that person. Free means at least 1½ hours open between 7:30 and 4:30.</div>';
  }
  function dayHead(d) {
    var hol = holidayOn(d);
    return '<div class="gh' + (d === todayISO() ? " today" : "") + '">' + DN[dow(d)] + "<small>" + esc(md(d)) + (hol ? " · " + esc(hol.half ? "half day" : hol.note) : "") + "</small></div>";
  }
  function personCell(p) { return '<div class="pn"><span class="av" style="--c:' + esc(p.color) + '">' + esc(initials(p)) + "</span><div>" + (p.techColor ? '<i class="tcdot" style="--tc:' + esc(p.techColor) + '"></i>' : "") + esc(p.name.split(" ")[0] + " " + (p.name.split(" ")[1] || "").slice(0, 1) + ".") + "<small>" + esc(p.role) + "</small></div></div>"; }
  function chipHtml(j, pid) {
    var st = j.status === "done" ? '<span class="tag">done</span>' : j.status === "onsite" ? '<span class="tag st">on site</span>' : j.status === "onway" ? '<span class="tag st">on the way</span>' : j.status === "return" ? '<span class="tag q">come back</span>' : "";
    var cf = j.status === "scheduled" ? (j.confirmed ? '<span class="tag">✓ client</span>' : needConfirm(j) ? '<span class="tag q">? client</span>' : "") : "";
    var others = j.crew.filter(function (c) { return c !== pid; }).map(first);
    var draggable = !(isBoard() && j.status !== "scheduled");
    var tcol = pid && isBoard() ? (person(pid).techColor || "") : "";
    return '<button type="button" class="chip st-' + j.status + (tcol ? " tc" : "") + (!j.crew.length ? " hold" : "") + '"' + (tcol ? ' data-tc="' + esc(tcol) + '"' : "") + ' draggable="' + draggable + '" data-drag="' + j.id + '" data-from="' + pid + '" data-act="edit" data-id="' + j.id + '" style="--c:' + esc(j.color) + (tcol ? ";--tc:" + esc(tcol) : "") + '"><b>' + esc(j.client) + (j.number ? ' <span style="font-weight:400;color:var(--muted)">' + esc(j.number) + "</span>" : "") + "</b><i>" + esc(span(j)) + (j.title ? " · " + esc(j.title) : "") + (others.length ? " · with " + esc(others.join(", ")) : "") + ((j.stops || []).length ? " · +" + j.stops.length + " stop" + (j.stops.length > 1 ? "s" : "") + ": " + esc(j.stops.map(function (x) { return x.client; }).join(", ")) : "") + "</i>" + cf + st + (j.closeNeeded ? '<span class="tag q">close-out</span>' : "") + "</button>";
  }
  function holdChip(hh) { return '<button type="button" class="chip hold calhold" data-act="hold" data-hid="' + esc(hh.id) + '" title="Hold on the shared calendar. Tap to make it a work order, change it or cancel it."><b>' + esc(String(hh.title || "").replace(/^hold\b\s*[·:-]?\s*/i, "") || "Hold") + "</b><i>" + esc(hh.start ? clock(hh.start, true) + "–" + clock(hh.end || hh.start, true) : "All day") + (hh.type ? " · " + (hh.type === "tech" ? "Tech" : "Installers") : "") + "</i></button>"; }
  function weekGrid() {
    if (O.view === "day") return dayView();
    if (O.group === "team") return weekTeams();
    var days = weekDays();
    var h = '<div class="bar"><div class="navgrp"><button type="button" class="btn" data-act="wk" data-n="-7" aria-label="Week before">‹</button><button type="button" class="btn" data-act="wk" data-n="7" aria-label="Next week">›</button><button type="button" class="btn" data-act="wk" data-n="0">This week</button></div><b class="bartitle">Week of ' + esc(md(O.weekStart)) + '</b><div class="sp"></div>' +
      '<div class="seg" role="group" aria-label="Show"><button type="button" data-act="days" data-n="5" aria-pressed="' + (O.days === 5) + '">Week</button><button type="button" data-act="days" data-n="10" aria-pressed="' + (O.days === 10) + '">2 weeks</button><button type="button" data-act="view" data-v="day" aria-pressed="false">Day</button></div><button type="button" class="btn sm" data-act="weekends" aria-pressed="' + !!O.weekends + '">' + (O.weekends ? "Hide weekends" : "Show weekends") + "</button></div>";
    if (O.picked) { var pj = job(O.picked); if (pj) h += '<div class="alert i" style="margin:0 0 10px">Tap a person and day to put <b>' + esc(pj.client) + "</b> there. <u data-act=\"pick\" data-id=\"" + pj.id + '">Cancel</u></div>'; }
    h += '<div class="gridwrap"><div class="grid" style="grid-template-columns:140px repeat(' + days.length + ',minmax(120px,1fr))"><div class="gh"></div>' + days.map(dayHead).join("");
    var unRow = days.map(function (d) { return { d: d, js: D.jobs.filter(function (j) { return jobOn(j, d) && !j.crew.length; }), hs: (D.holds || []).filter(function (x) { return x.date === d; }) }; });
    unRow.forEach(function (x) { x.nj = noJobHtml(x.d); });
    {
      h += '<div class="pn"><span class="av" style="--c:#9aa5ae">?</span><div>Not scheduled<small>No one on it · no job yet</small></div></div>';
      unRow.forEach(function (x) { h += '<div class="cell nscell' + (x.d === todayISO() ? " td" : "") + '">' + x.js.map(function (j) { return chipHtml(j, ""); }).join("") + x.hs.map(holdChip).join("") + x.nj + "</div>"; });
    }
    D.people.forEach(function (p) {
      h += personCell(p);
      days.forEach(function (d) {
        var hol = holidayOn(d), off = isOff(d, p.id), req = offOn(d, p.id), js = jobsOn(d, p.id), ov = overlaps(d, p.id), bad = ov.length || (off && js.length);
        var cls = "cell" + (d === todayISO() ? " td" : "") + (off ? " off" : "") + (bad ? " conf" : "");
        h += '<div class="' + cls + '" data-drop="' + d + "|" + p.id + '" data-act="cell" data-date="' + d + '" data-pid="' + p.id + '">';
        if (hol && !hol.half) h += '<div class="offlbl hol">' + esc(hol.note) + "</div>";
        else if (off) h += '<div class="offlbl">🌴 Off' + (off.note ? " · " + esc(off.note) : "") + "</div>";
        else if (req && req.status === "requested") h += '<div class="offlbl" style="font-weight:500">🌴 Asked off</div>';
        h += partChips(d, p.id);
        js.forEach(function (j) { h += chipHtml(j, p.id); });
        busyOn(d, p.id).forEach(function (x) { h += calChip(x); });
        if (ov.length) h += '<span class="flag">Overlap' + (ov[0][2] != null ? " " + clock(ov[0][2], true) + "–" + clock(ov[0][3], true) : "") + "</span>";
        else if (off && js.length) h += '<span class="flag">Booked on a day off</span>';
        h += "</div>";
      });
    });
    h += "</div></div>";
    h += '<div class="sub legend">Colors match the board: each job keeps its own color, a tech\'s Settings color shows on the left edge, and dashed orange is a hold with nobody on it. ✓ client = the client confirmed the time · ? client = waiting on the client · red outline = someone is double-booked or booked on a day off. Drag a job to another person or day to move it. Tap an empty spot to add a job.</div>';
    return h;
  }
  /* day view: one row per person, bars by the hour (7 AM – 7 PM), like the board's Timeline */
  var DV_A0 = 8 * 60 + 30, DV_B0 = 18 * 60, DV_A = DV_A0, DV_B = DV_B0;
  /* 8:30 AM – 6 PM, stretched to the hour when anything that day starts earlier or ends later, so nothing is hidden */
  function dvRange(d) { var a = DV_A0, b = DV_B0;
    D.jobs.filter(function (j) { return jobOn(j, d) && j.start; }).concat((D.busy || []).filter(function (x) { return x.date === d && x.start; })).concat((D.holds || []).filter(function (x) { return x.date === d && x.start; })).forEach(function (x) { var s0 = toMin(x.start), e0 = toMin(x.end) || s0 + 60; if (s0 != null && s0 < a) a = Math.floor(s0 / 60) * 60; if (e0 != null && e0 > b) b = Math.ceil(e0 / 60) * 60; });
    (D.parts || []).filter(function (x) { return x.date === d && x.at; }).forEach(function (x) { var m = toMin(x.at); if (m < a) a = Math.floor(m / 60) * 60; if (m > b) b = Math.ceil(m / 60) * 60; });
    DV_A = Math.max(0, a); DV_B = Math.min(24 * 60, b); return DV_A !== DV_A0 || DV_B !== DV_B0; }
  function dvLines() { var h = ""; for (var m = Math.ceil(DV_A / 60) * 60; m < DV_B; m += 60) if (m > DV_A) h += '<i class="dvh" style="left:' + ((m - DV_A) / (DV_B - DV_A) * 100).toFixed(2) + '%"></i>'; return h; }
  function dvPos(a, b) { a = Math.max(DV_A, a); b = Math.min(DV_B, Math.max(b, a + 20)); return "left:" + ((a - DV_A) / (DV_B - DV_A) * 100).toFixed(2) + "%;width:" + ((b - a) / (DV_B - DV_A) * 100).toFixed(2) + "%"; }
  function dvJob(j, pid) { var a = j.start ? toMin(j.start) : DV_A + 30, b = j.end ? toMin(j.end) : DV_B - 150, tcol = pid && isBoard() ? (person(pid).techColor || "") : "";
    return '<button type="button" class="dvbar wo st-' + j.status + (tcol ? " tc" : "") + (!j.crew.length ? " hold" : "") + '" data-act="edit" data-id="' + esc(j.id) + '" draggable="' + !(isBoard() && j.status !== "scheduled") + '" data-drag="' + esc(j.id) + '" data-from="' + esc(pid) + '" style="' + dvPos(a, b) + ";--c:" + esc(j.color) + (tcol ? ";--tc:" + esc(tcol) : "") + '" title="' + esc(j.client + " · " + span(j) + (j.title ? " · " + j.title : "")) + '"><b>' + esc(j.client) + "</b><i>" + esc(span(j) + (j.title ? " · " + j.title : "")) + "</i></button>"; }
  function firstStart(d, pid) { var m = jobsOn(d, pid).map(function (j) { return j.start ? toMin(j.start) : DV_A; }); var ps = partsOn(d, pid).filter(function (x) { return x.kind === "start" && x.at; }); if (!m.length) return 9999 + (isOff(d, pid) ? 1 : 0); return Math.min.apply(null, m) + (ps.length ? 0 : 0); }
  /* Team: who is working together each day, from who is on each job that day (crews change day to day) */
  function teamsOn(d) {
    var ids = D.people.map(function (p) { return p.id; }), root = {}; ids.forEach(function (i) { root[i] = i; });
    var find = function (x) { while (root[x] !== x) x = root[x] = root[root[x]]; return x; };
    var js = D.jobs.filter(function (j) { return jobOn(j, d) && j.crew.length; });
    js.forEach(function (j) { var c = j.crew.filter(function (x) { return x in root; }); for (var i = 1; i < c.length; i++) root[find(c[i])] = find(c[0]); });
    /* separate work orders at the same project or address with overlapping times count as working together */
    var place = function (j) { return j.projectId ? "p:" + j.projectId : String(j.address || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24); };
    js.forEach(function (j, i) { var pk = place(j); if (!pk) return; js.slice(i + 1).forEach(function (k) { if (place(k) !== pk) return; var a0 = toMin(j.start) || 0, a1 = toMin(j.end) || 24 * 60, b0 = toMin(k.start) || 0, b1 = toMin(k.end) || 24 * 60; if (Math.max(a0, b0) >= Math.min(a1, b1)) return;
      var c1 = j.crew.filter(function (x) { return x in root; }), c2 = k.crew.filter(function (x) { return x in root; }); if (c1.length && c2.length) root[find(c2[0])] = find(c1[0]); }); });
    /* calendar entries: the same event on several people, or the same title and time that day, is one team */
    var cal = {}; (D.busy || []).filter(function (x) { return x.date === d && x.person in root; }).forEach(function (x) { var k = String(x.title || "").toLowerCase().replace(/\s+/g, " ").trim() + "|" + (x.start || "") + "|" + (x.end || ""); var g = cal[k] = cal[k] || { id: "cal:" + k, cal: true, client: x.title || "Calendar", title: "", start: x.start, end: x.end, crew: [], ev: {}, src: x, helpers: [] }; if (g.crew.indexOf(x.person) < 0) g.crew.push(x.person); ((x.names || {}).helpers || []).forEach(function (hn) { if (g.helpers.indexOf(hn) < 0) g.helpers.push(hn); }); ((x.names || {}).lead || []).forEach(function (li) { if (li in root && g.crew.indexOf(li) < 0) g.crew.push(li); }); if (x.eventId) g.ev[x.eventId] = 1; });
    var evk = {}; Object.keys(cal).forEach(function (k) { Object.keys(cal[k].ev).forEach(function (e) { (evk[e] = evk[e] || []).push(k); }); });
    Object.keys(evk).forEach(function (e) { var ks = evk[e]; for (var i = 1; i < ks.length; i++) { var a = cal[ks[0]], b = cal[ks[i]]; if (a === b) continue; b.crew.forEach(function (c) { if (a.crew.indexOf(c) < 0) a.crew.push(c); }); cal[ks[i]] = a; } });
    var cals = Object.keys(cal).map(function (k) { return cal[k]; }).filter(function (g, i, a) { return a.indexOf(g) === i; });
    js = js.concat(cals);
    /* one team per set of people working together: someone can be in two teams in a day (the store at 8:30, then another job at 10) */
    js.forEach(function (j) { j.tc = j.crew.filter(function (x) { return x in root; }); });
    js.forEach(function (j, i) { if (j.cal) return; var pk = place(j); if (!pk) return; js.slice(i + 1).forEach(function (k) { if (k.cal || place(k) !== pk) return; var a0 = toMin(j.start) || 0, a1 = toMin(j.end) || 24 * 60, b0 = toMin(k.start) || 0, b1 = toMin(k.end) || 24 * 60; if (Math.max(a0, b0) >= Math.min(a1, b1)) return;
      var u = j.tc.concat(k.tc.filter(function (x) { return j.tc.indexOf(x) < 0; })); j.tc = u; k.tc = u.slice(); }); });
    var by = {}; js.forEach(function (j) { if (!j.tc.length) return; var r = j.tc.slice().sort().join(",") + "|" + (j.helpers || []).slice().sort().join(","); var g = by[r] = by[r] || { ids: j.tc.slice(), jobs: [], helpers: (j.helpers || []).slice() }; g.jobs.push(j); });
    var groups = Object.keys(by).map(function (k) { var g = by[k]; g.ids.sort(function (a, b) { return person(a).name.localeCompare(person(b).name); }); g.jobs.sort(function (a, b) { return (toMin(a.start) || 0) - (toMin(b.start) || 0); }); g.first = toMin(g.jobs[0].start) || 0; return g; })
      .sort(function (a, b) { return (b.ids.length + b.helpers.length > 1) - (a.ids.length + a.helpers.length > 1) || a.first - b.first; });
    var busyIds = {}; groups.forEach(function (g) { g.ids.forEach(function (i) { busyIds[i] = 1; }); });
    return { groups: groups, free: D.people.filter(function (p) { return !busyIds[p.id] && !isOff(d, p.id); }), off: D.people.filter(function (p) { return !busyIds[p.id] && isOff(d, p.id); }) };
  }
  /* people with no job that day and not off: shown in the Not scheduled row, apart from the jobs */
  function namedIn(d, pid) { if (busyOn(d, pid).length || jobsOn(d, pid).length) return null; return (D.busy || []).filter(function (x) { return x.date === d && x.person !== pid && x.names && x.names.ids.indexOf(pid) >= 0; })[0] || null; }
  function noJob(d) { return D.people.filter(function (p) { return !jobsOn(d, p.id).length && !busyOn(d, p.id).length && !isOff(d, p.id); }); }
  function calNote(x) { if (!x.names) return ""; var n = [], others = x.names.ids.filter(function (i) { return i !== x.person && !busyOn(x.date, i).some(function (y) { return y.title === x.title; }); });
    if (others.length) n.push("also names " + others.map(first).join(", ")); x.names.unsure.forEach(function (u) { n.push("“" + u.word.charAt(0).toUpperCase() + u.word.slice(1) + "” could be " + u.ids.map(function (i) { return person(i).name; }).join(" or ")); }); return n.join(" · "); }
  function calChip(x) { var nt = calNote(x); return '<div class="chip calchip" title="On their calendar"><b>' + esc(x.title) + "</b><i>" + esc(x.start ? clock(x.start, true) + "–" + clock(x.end || x.start, true) : "All day") + " · calendar</i>" + (nt ? '<span class="tag q">' + esc(nt) + "</span>" : "") + "</div>"; }
  function noJobHtml(d) { var l = noJob(d); return l.length ? '<div class="nojob"><span class="njl">No job yet</span>' + l.map(function (p) { var pt = partsOn(d, p.id), nm = namedIn(d, p.id); if (nm) return '<span class="njp named" title="' + esc(nm.title) + '"><i style="background:' + esc(p.color) + '"></i>' + esc(first(p.id)) + " · named in “" + esc(String(nm.title).slice(0, 40)) + "”</span>"; return '<button type="button" class="njp" data-act="newjob" data-date="' + d + '" data-pid="' + esc(p.id) + '" title="Add a work order for ' + esc(p.name) + '"><i style="background:' + esc(p.color) + '"></i>' + esc(first(p.id)) + (pt.length ? " · " + esc(partShort(pt[0])) : "") + "</button>"; }).join("") + "</div>" : ""; }
  function teamName(ids, helpers) { return ids.map(function (i) { return first(i); }).concat((helpers || []).map(function (hn) { return hn + " (not on the crew list)"; })).join(" + "); }
  function teamAv(ids) { return '<span class="avs">' + ids.slice(0, 4).map(function (i) { var p = person(i); return '<span class="av" style="--c:' + esc(p.color) + '">' + esc(initials(p)) + "</span>"; }).join("") + "</span>"; }
  function weekTeams() {
    var days = weekDays();
    var h = '<div class="bar"><div class="navgrp"><button type="button" class="btn" data-act="wk" data-n="-7" aria-label="Week before">‹</button><button type="button" class="btn" data-act="wk" data-n="7" aria-label="Next week">›</button><button type="button" class="btn" data-act="wk" data-n="0">This week</button></div><b class="bartitle">Teams · week of ' + esc(md(O.weekStart)) + '</b><div class="sp"></div>' +
      '<div class="seg" role="group" aria-label="Show"><button type="button" data-act="days" data-n="5" aria-pressed="' + (O.days === 5) + '">Week</button><button type="button" data-act="days" data-n="10" aria-pressed="' + (O.days === 10) + '">2 weeks</button></div><button type="button" class="btn sm" data-act="weekends" aria-pressed="' + !!O.weekends + '">' + (O.weekends ? "Hide weekends" : "Show weekends") + "</button></div>";
    h += '<div class="gridwrap"><div class="grid teamgrid" style="grid-template-columns:repeat(' + days.length + ',minmax(170px,1fr))">' + days.map(dayHead).join("");
    days.forEach(function (d) {
      var t = teamsOn(d), un = D.jobs.filter(function (j) { return jobOn(j, d) && !j.crew.length; }), hs = (D.holds || []).filter(function (x) { return x.date === d; });
      h += '<div class="cell tcol' + (d === todayISO() ? " td" : "") + '">';
      if (un.length || hs.length) h += '<div class="team nob"><div class="tn">Not scheduled</div>' + un.map(function (j) { return chipHtml(j, ""); }).join("") + hs.map(holdChip).join("") + "</div>";
      t.groups.forEach(function (g) { h += '<div class="team' + (g.ids.length + g.helpers.length > 1 ? " multi" : "") + '"><div class="tn">' + teamAv(g.ids) + "<b>" + esc(teamName(g.ids, g.helpers)) + "</b></div>" + g.ids.map(function (i) { return partsOn(d, i).map(function (x) { return '<span class="partchip" title="' + esc(x.title || "") + '">' + esc(first(i) + ": " + partShort(x)) + "</span>"; }).join(""); }).join("") + g.jobs.map(function (j) { var miss = g.ids.filter(function (i) { return j.crew.indexOf(i) < 0; }); return (j.cal ? calChip(j.src) : chipHtml(j, "")).replace("</i>", (miss.length && g.ids.length > 1 ? " · not " + esc(miss.map(first).join(", ")) : "") + "</i>"); }).join("") + "</div>"; });
      h += noJobHtml(d);
      if (t.off.length) h += '<div class="tfree off">🌴 Off: ' + esc(t.off.map(function (p) { return first(p.id); }).join(", ")) + "</div>";
      h += "</div>";
    });
    return h + '</div></div><div class="sub legend">Team groups people who are on the same work order that day, so it changes as crews change. Switch to Individual to drag jobs between people.</div>';
  }
  function dayView() {
    var d = O.dayDate || todayISO(), hol = holidayOn(d), now = d === todayISO() ? nowMin() : null, stretched = dvRange(d);
    var ppl = D.people.slice(); if (O.sort === "time") ppl.sort(function (a, b) { return firstStart(d, a.id) - firstStart(d, b.id) || a.name.localeCompare(b.name); });
    var h = '<div class="bar"><div class="navgrp"><button type="button" class="btn" data-act="dgo" data-n="-1" aria-label="Day before">‹</button><button type="button" class="btn" data-act="dgo" data-n="1" aria-label="Next day">›</button><button type="button" class="btn" data-act="dgo" data-n="0"' + (d === todayISO() ? ' aria-pressed="true"' : "") + '>Today</button></div><b class="bartitle">' + esc(longDay(d)) + (hol ? ' <span class="holtag">' + esc(hol.half ? "Half day" : hol.note) + "</span>" : "") + '</b><div class="sp"></div>' +
      '<div class="seg" role="group" aria-label="Order"><button type="button" data-act="dsort" data-v="az" aria-pressed="' + (O.sort !== "time") + '">A–Z</button><button type="button" data-act="dsort" data-v="time" aria-pressed="' + (O.sort === "time") + '">By start time</button></div>' +
      '<div class="seg" role="group" aria-label="Show"><button type="button" data-act="days" data-n="5" aria-pressed="false">Week</button><button type="button" data-act="days" data-n="10" aria-pressed="false">2 weeks</button><button type="button" data-act="view" data-v="day" aria-pressed="true">Day</button></div></div>';
    if (O.picked) { var pj = job(O.picked); if (pj) h += '<div class="alert i" style="margin:0 0 10px">Tap a person\'s row to put <b>' + esc(pj.client) + "</b> on " + esc(shortDay(d)) + '. <u data-act="pick" data-id="' + pj.id + '">Cancel</u></div>'; }
    var hrs = ""; for (var m = Math.ceil(DV_A / 60) * 60; m < DV_B; m += 60) hrs += '<span style="left:' + ((m - DV_A) / (DV_B - DV_A) * 100).toFixed(2) + '%' + (m === DV_A ? ";transform:none" : "") + '">' + esc(clock(m, true).replace(":00", "")) + "</span>";

    h += '<div class="dv"><div class="dvrow dvhead"><div class="dvname dvrng"' + (stretched ? ' title="Something that day starts earlier or ends later than 8:30 AM to 6 PM"' : "") + ">" + (stretched ? "⤢ " + esc(clock(DV_A).replace(":00", "") + "–" + clock(DV_B).replace(":00", "")) : "") + '</div><div class="dvtrack">' + hrs + "</div></div>";
    var un = D.jobs.filter(function (j) { return jobOn(j, d) && !j.crew.length; }), hs = (D.holds || []).filter(function (x) { return x.date === d; });
    var nj = noJobHtml(d);
    h += '<div class="dvrow nsrow"><div class="dvname"><span class="av" style="--c:#9aa5ae">?</span><div>Not scheduled<small>Jobs with no one on them · people with no job</small></div></div><div class="dvtrack dvlist">' + (un.length || hs.length ? '<div class="nsjobs">' + un.map(function (j) { return chipHtml(j, ""); }).join("") + hs.map(holdChip).join("") + "</div>" : '<div class="nsjobs none">Every job has someone on it.</div>') + (nj || '<div class="nojob"><span class="njl">No job yet</span><span class="sub">Everyone has a job or is off.</span></div>') + "</div></div>";
    var h0 = "";
    function prow(p, g) {
      var off = isOff(d, p.id), req = offOn(d, p.id), js = jobsOn(d, p.id), ov = overlaps(d, p.id), bars = "";
      if (g) g.jobs.forEach(function (it) { if (!it.cal || busyOn(d, p.id).some(function (y) { return y.title === it.src.title && y.start === it.src.start; })) return; var a = it.start ? toMin(it.start) : DV_A, b = it.end ? toMin(it.end) : DV_B; bars += '<div class="dvbar cal named" style="' + dvPos(a, b) + '" title="Not on their calendar. The entry names them."><b>' + esc(it.client) + " · named in this entry, not on their calendar</b><i></i></div>"; });
      partsOn(d, p.id).forEach(function (x) { var bl = partBlock(x, 7 * 60 + 30, 16 * 60 + 30); if (bl) bars += '<div class="dvbar part' + (x.status === "requested" ? " asked" : "") + '" style="' + dvPos(bl[0], bl[1]) + '" title="' + esc(x.title || "") + '"><b>' + esc(partShort(x)) + "</b></div>"; });
      busyOn(d, p.id).forEach(function (x) { var a = x.start ? toMin(x.start) : DV_A, b = x.end ? toMin(x.end) : DV_B; var nt = calNote(x); bars += '<div class="dvbar cal" style="' + dvPos(a, b) + '" title="On their calendar' + (nt ? ": " + esc(nt) : "") + '"><b>' + esc(x.title) + "</b><i>" + esc(x.start ? clock(x.start, true) + "–" + clock(x.end || x.start, true) : "All day") + (nt ? " · " + esc(nt) : "") + "</i></div>"; });
      js.forEach(function (j) { bars += dvJob(j, p.id); });
      if (off) bars = '<div class="dvoff">' + (hol && !hol.half ? esc(hol.note) : "🌴 Off" + (off.note ? " · " + esc(off.note) : "")) + "</div>" + bars;
      else if (req && req.status === "requested") bars = '<div class="dvoff asked">🌴 Asked off</div>' + bars;
      if (now != null && now >= DV_A && now <= DV_B) bars += '<i class="dvnow" style="left:' + ((now - DV_A) / (DV_B - DV_A) * 100).toFixed(2) + '%"></i>';
      h0 += '<div class="dvrow' + (ov.length || (off && js.length) ? " conf" : "") + '"><div class="dvname">' + personCell(p).replace(/^<div class="pn">|<\/div>$/g, "") + '</div><div class="dvtrack" data-act="dslot" data-pid="' + esc(p.id) + '" data-drop="' + d + "|" + esc(p.id) + '">' + dvLines() + bars + "</div></div>";
    }
    if (O.group === "team") {
      var tt = teamsOn(d), teams = tt.groups.filter(function (g) { return g.ids.length + g.helpers.length > 1; }), inTeam = {};
      if (!teams.length) h += '<div class="dvrow"><div class="dvname"></div><div class="dvtrack dvlist"><div class="nsjobs none">Nobody is working together on ' + esc(shortDay(d)) + '. Everyone is on their own job, has no job yet, or is off.</div></div></div>';
      teams.forEach(function (g) { g.ids.forEach(function (i) { inTeam[i] = 1; }); h += '<div class="dvteam"><div class="dvteamlbl">' + teamAv(g.ids) + "<b>Team: " + esc(teamName(g.ids, g.helpers)) + "</b><span>" + esc(g.jobs.map(function (j) { return j.client; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(" · ")) + "</span></div>"; h0 = ""; g.ids.forEach(function (i) { prow(person(i), g); }); h += h0 + "</div>"; });
      var rest = ppl.filter(function (p) { return !inTeam[p.id]; });
      if (rest.length) { h += '<div class="dvteamlbl solo"><b>' + (teams.length ? "Everyone else" : "One by one") + "</b></div>"; h0 = ""; rest.forEach(function (p) { prow(p); }); h += h0; }
    } else { h0 = ""; ppl.forEach(function (p) { prow(p); }); h += h0; }
    return h + '</div><div class="sub legend">Bars run 8:30 AM to 6 PM, longer on a day with an earlier or later job. Colored = work order · gray = on their calendar · striped = late start, leaving early or an appointment. Tap an empty spot to add a work order at that time. Drag a bar to another person to move it.</div>';
  }
  /* calendar entries for a day, one per entry, with everyone on it (gray, as on the board) */
  function calsOn(d, pid) { var by = {}; (D.busy || []).filter(function (x) { return x.date === d && (!pid || x.person === pid); }).forEach(function (x) { var k = String(x.title || "").toLowerCase().trim() + "|" + (x.start || "") + "|" + (x.end || ""); (by[k] = by[k] || { x: x, who: [] }); });
    (D.busy || []).filter(function (x) { return x.date === d; }).forEach(function (x) { var k = String(x.title || "").toLowerCase().trim() + "|" + (x.start || "") + "|" + (x.end || ""); if (by[k] && by[k].who.indexOf(x.person) < 0) by[k].who.push(x.person); });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return (toMin(a.x.start) || 0) - (toMin(b.x.start) || 0); }); }
  function calSpan(x) { return x.start ? clock(x.start, true) + "–" + clock(x.end || x.start, true) : "All day"; }
  function personNow(p) {
    var t = todayISO(), off = isOff(t, p.id); if (off) return { dot: "#9aa5ae", html: "<b>" + esc(first(p.id)) + "</b> off today 🌴" + (off.note && p.id !== "*" ? '<div class="sub">' + esc(off.note) + "</div>" : "") };
    var js = jobsOn(t, p.id); if (!js.length) { var cs = calsOn(t, p.id); if (!cs.length) return { dot: "#9aa5ae", html: "<b>" + esc(first(p.id)) + "</b> has nothing scheduled today" };
      var nm = nowMin(), c0 = cs.filter(function (c) { return !c.x.end || toMin(c.x.end) > nm; })[0] || cs[cs.length - 1], w = c0.who.filter(function (i) { return i !== p.id; }).map(first);
      return { dot: "#7b8794", html: "<b>" + esc(first(p.id)) + "</b> " + (c0.x.start && toMin(c0.x.start) > nm ? "next on the calendar: " : "on the calendar: ") + esc(c0.x.title) + '<div class="sub">' + esc(calSpan(c0.x)) + (w.length ? " · with " + esc(w.join(", ")) : "") + (cs.length > 1 ? " · " + cs.length + " entries today" : "") + "</div>" }; }
    var cur = js.filter(function (j) { return j.status === "onsite"; })[0], way = js.filter(function (j) { return j.status === "onway"; })[0];
    var next = js.filter(function (j) { return j.status === "scheduled"; })[0], done = js.filter(function (j) { return j.status === "done"; }), back = js.filter(function (j) { return j.status === "return"; })[0];
    if (cur) {
      var late = lateBy(cur) + (cur.lateMin || 0), td = cur.tasks.filter(function (x) { return x.done; }).length;
      if (late > 0) return { dot: "var(--bad)", pill: "+" + late + "m", html: "<b>" + esc(first(p.id)) + "</b> running late at " + esc(cur.client) + '<div class="sub">Planned to finish ' + esc(clock(cur.end)) + (cur.lateMin ? " · said " + cur.lateMin + " min late" : " · still on site") + "</div>" };
      return { dot: "var(--ok)", html: "<b>" + esc(first(p.id)) + "</b> on site at " + esc(cur.client) + '<div class="sub">Arrived ' + esc(cur.arrivedAt ? stampClock(cur.arrivedAt) : "") + (cur.tasks.length ? " · " + td + " of " + cur.tasks.length + " tasks done" : "") + "</div>" };
    }
    if (way) return { dot: "var(--accent)", html: "<b>" + esc(first(p.id)) + "</b> on the way to " + esc(way.client) + '<div class="sub">Due ' + esc(clock(way.start)) + "</div>" };
    if (back) return { dot: "var(--warn)", html: "<b>" + esc(first(p.id)) + "</b> needs to come back to " + esc(back.client) + '<div class="sub">' + esc((back.log.slice(-1)[0] || {}).t || "") + "</div>" };
    if (next) { var late2 = nowMin() - toMin(next.start); return late2 > 10 ? { dot: "var(--bad)", pill: "not started", html: "<b>" + esc(first(p.id)) + "</b> hasn't started " + esc(next.client) + '<div class="sub">Was due ' + esc(clock(next.start)) + "</div>" } : { dot: "#9aa5ae", html: "<b>" + esc(first(p.id)) + "</b> next: " + esc(next.client) + '<div class="sub">' + esc(clock(next.start)) + "</div>" }; }
    var last = done[done.length - 1]; return { dot: "var(--ok)", html: "<b>" + esc(first(p.id)) + "</b> done at " + esc(last.client) + '<div class="sub">' + (last.doneAt ? "Finished " + esc(stampClock(last.doneAt)) : "") + (last.photos.length ? " · " + last.photos.length + " photos" : "") + (last.log.length ? " · " + last.log.length + " notes" : "") + "</div>" };
  }
  function heads() {
    var out = [], t = todayISO(), seen = {};
    for (var i = 0; i < 14; i++) {
      var d = addDays(t, i);
      D.people.forEach(function (p) {
        overlaps(d, p.id).forEach(function (o) { out.push({ k: "bad", t: first(p.id) + " is booked at two jobs " + shortDay(d) + (o[2] != null ? " " + clock(o[2], true) + "–" + clock(o[3], true) : "") + ".", id: o[1].id }); });
        var off = isOff(d, p.id); if (off) jobsOn(d, p.id).forEach(function (j) { out.push({ k: "bad", t: first(p.id) + " is off " + shortDay(d) + " but booked at " + j.client + ".", id: j.id }); });
      });
      jobsOn(d).forEach(function (j) {
        if (j.status === "scheduled" && needConfirm(j) && !seen[j.id]) { seen[j.id] = 1; out.push({ k: "w", t: j.client + " hasn't confirmed " + shortDay(d) + " " + span(j) + ".", id: j.id }); }
      });
      if (i < 5) { var od = jobsOn(d).filter(function (j) { return j.outdoor; }); if (od.length) out.push({ k: "i", t: shortDay(d) + ": " + od.length + " outdoor job" + (od.length > 1 ? "s" : "") + ". Check the weather.", act: "rain", date: d }); }
    }
    D.jobs.forEach(function (j) {
      (j.log || []).forEach(function (l) { if (l.part && !l.handled) out.push({ k: "i", t: first(l.who) + " needs a part at " + j.client + ": " + l.t, id: j.id }); });
      if (j.status === "return" && !j.returnHandled) out.push({ k: "w", t: j.client + " needs another visit. Schedule it.", id: j.id, act: "revisit" });
    });
    var seenReq = {};
    D.timeoff.filter(function (o) { if (o.status !== "requested") return false; if (o.reqId) { if (seenReq[o.reqId]) return false; seenReq[o.reqId] = 1; } return true; }).forEach(function (o) { out.push({ k: "w", t: first(o.person) + " asked for " + shortDay(o.date) + " off" + (o.note ? " (" + o.note + ")" : "") + ". Tap to decide.", act: "decideoff", oid: o.id }); });
    return out;
  }
  function rightSide() {
    var hs = heads();
    return '<div class="side-r"><div class="card live"><h3>Right now</h3><div class="sub">Updates as techs tap On my way and Done</div>' +
      D.people.map(function (p) { var n = personNow(p); return '<div class="row"><span class="dot" style="background:' + n.dot + '"></span><div style="flex:1">' + n.html + "</div>" + (n.pill ? '<span class="pill" style="background:var(--bad-soft);color:var(--bad)">' + esc(n.pill) + "</span>" : "") + "</div>"; }).join("") + "</div>" +
      '<div class="card" style="margin-top:14px"><h3>Heads up</h3>' + (hs.length ? hs.slice(0, 12).map(function (x) {
        return '<button type="button" class="alert' + (x.k === "w" ? " w" : x.k === "i" ? " i" : "") + '" data-act="' + (x.act || "edit") + '" data-id="' + (x.id || "") + '" data-oid="' + (x.oid || "") + '" data-date="' + (x.date || "") + '">' + esc(x.t) + "</button>";
      }).join("") + (hs.length > 12 ? '<div class="sub" style="margin-top:6px">+' + (hs.length - 12) + " more</div>" : "") : '<div class="okmsg">Nothing to worry about in the next two weeks.</div>') + "</div></div>";
  }
  function todayLive() {
    var d = O.dayDate, js = jobsOn(d), cs = calsOn(d);
    var h = '<div class="bar"><button type="button" class="btn" data-act="dday" data-n="-1" aria-label="Day before">‹</button><b style="font-size:16px">' + esc(relDay(d) === shortDay(d) ? longDay(d) : relDay(d) + " · " + longDay(d)) + '</b><button type="button" class="btn" data-act="dday" data-n="1" aria-label="Next day">›</button><button type="button" class="btn" data-act="dday" data-n="0">Today</button></div>';
    h += '<div class="card day-list">' + (js.length ? js.map(function (j) {
      var st = { scheduled: "Scheduled", onway: "On the way", onsite: "On site", done: "Done", "return": "Needs another visit" }[j.status];
      return '<div class="dj"><div class="tm">' + esc(span(j)) + '</div><div style="flex:1"><b>' + esc(j.client) + "</b> · " + esc(j.title || "") + '<div class="sub">' + esc(j.crew.map(first).join(", ") || "Nobody yet") + " · " + esc(j.address || "") + "</div>" +
        (j.log && j.log.length ? '<div class="logline">' + esc(stampClock(j.log[j.log.length - 1].at) + " " + first(j.log[j.log.length - 1].who) + ": " + j.log[j.log.length - 1].t) + "</div>" : "") + '</div><span class="pill" style="background:var(--soft)">' + esc(st) + '</span><button type="button" class="btn sm" data-act="edit" data-id="' + j.id + '">Open</button></div>';
    }).join("") : (cs.length ? "" : '<div class="empty">Nothing scheduled.</div>')) + cs.map(function (c) { return '<div class="dj"><div class="tm">' + esc(calSpan(c.x)) + '</div><div style="flex:1"><b>' + esc(c.x.title) + '</b><div class="sub">' + esc(c.who.map(first).join(", ")) + '</div></div><span class="pill" style="background:var(--soft)">Calendar</span></div>'; }).join("") + "</div>";
    var offs = D.people.filter(function (p) { return isOff(d, p.id); }); if (offs.length) h += '<div class="card" style="margin-top:12px"><b>🌴 Off</b> ' + offs.map(function (p) { return esc(first(p.id)); }).join(", ") + "</div>";
    return h;
  }
  function shopTV() {
    var t = todayISO(), tm = addDays(t, dow(t) === 5 ? 3 : 1), p = etParts();
    var h = '<div class="tv" id="tv"><button type="button" class="x" data-act="otab" data-t="week">Close ✕</button><div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div style="color:#93a1ad;font-size:20px">Audio Breakthroughs</div><h1>' + esc(longDay(t)) + '</h1></div><div class="clock" id="tvclock">' + esc(clock((+p.hour) * 60 + (+p.minute))) + "</div></div>";
    h += '<div class="cols"><div><h2>Today\'s crews</h2><div class="crew">' + D.people.map(function (pp) {
      var n = personNow(pp), js = jobsOn(t, pp.id);
      return '<div class="tc" style="--c:' + esc(pp.color) + '"><b>' + esc(pp.name) + "</b>" + (n.pill ? '<span class="st" style="background:#5a1e1a;color:#ffb4ab">' + esc(n.pill) + "</span>" : "") + '<div class="j">' + n.html.replace(/class="sub"/g, 'style="font-size:16px;color:#93a1ad"') + "</div>" +
        (js.length > 1 ? '<div class="j" style="font-size:15px;color:#93a1ad">' + js.map(function (j) { return esc(clock(j.start, true) + " " + j.client); }).join(" · ") + "</div>" : "") + "</div>";
    }).join("") + "</div></div>";
    var offT = D.people.filter(function (pp) { return isOff(t, pp.id); }), offM = D.people.filter(function (pp) { return isOff(tm, pp.id); });
    h += "<div><h2>Off today</h2><div style=\"font-size:22px;margin-bottom:22px\">" + (offT.length ? offT.map(function (x) { return esc(x.name); }).join("<br>") : "Everyone's in") + "</div>";
    h += "<h2>" + esc(relDay(tm)) + "</h2>" + (jobsOn(tm).map(function (j) { return '<div style="margin-bottom:10px"><b>' + esc(clock(j.start, true)) + " " + esc(j.client) + '</b><div style="font-size:16px;color:#93a1ad">' + esc(j.crew.map(first).join(", ")) + "</div></div>"; }).concat(calsOn(tm).map(function (c) { return '<div style="margin-bottom:10px"><b>' + esc((c.x.start ? clock(c.x.start, true) + " " : "") + c.x.title) + '</b><div style="font-size:16px;color:#93a1ad">' + esc(c.who.map(first).join(", ")) + "</div></div>"; })).join("") || '<div style="color:#93a1ad">Nothing yet</div>') +
      (offM.length ? '<div style="margin-top:14px;color:#e0a64a">🌴 Off: ' + offM.map(function (x) { return esc(first(x.id)); }).join(", ") + "</div>" : "") + "</div></div></div>";
    return h;
  }

  /* ----- job editor ----- */
  function editJob(j, preset) {
    if (isBoard()) return editJobBoard(j, preset);
    var isNew = !j; j = j || { id: uid(), client: "", title: "", address: "", phone: "", gate: "", net: "", color: COLORS[Math.floor(Math.random() * COLORS.length)], date: preset && preset.unsched ? null : (preset && preset.date) || todayISO(), start: "08:00", end: "12:00", crew: preset && preset.pid ? [preset.pid] : [], status: "scheduled", confirmed: null, notes: "", tasks: [], bring: [], photos: [], log: [], outdoor: false };
    var crew = j.crew.slice();
    var html = "<h2>" + (isNew ? "New work order" : esc(j.client)) + "</h2>" +
      '<div class="fg"><div class="full"><label>Client or job</label><input data-f="client" value="' + esc(j.client) + '" placeholder="Hartwell Residence"></div>' +
      '<div class="full"><label>What we\'re doing</label><input data-f="title" value="' + esc(j.title) + '" placeholder="Shade install"></div>' +
      '<div><label>Day</label><input type="date" data-f="date" value="' + esc(j.date || "") + '"><div class="sub">Leave empty to put it in Needs scheduling</div></div>' +
      '<div style="display:flex;gap:6px"><div style="flex:1"><label>Start</label><input type="time" data-f="start" value="' + esc(j.start || "") + '"></div><div style="flex:1"><label>End</label><input type="time" data-f="end" value="' + esc(j.end || "") + '"></div></div>' +
      '<div class="full"><label>Who</label><div class="crewpick">' + D.people.map(function (p) { return '<button type="button" data-crew="' + p.id + '" aria-pressed="' + (crew.indexOf(p.id) >= 0) + '">' + esc(p.name) + "</button>"; }).join("") + '</div><div class="sub" id="crewWarn"></div></div>' +
      '<div class="full"><label>Address</label><input data-f="address" value="' + esc(j.address) + '"></div>' +
      '<div><label>Client phone</label><input type="tel" data-f="phone" value="' + esc(j.phone) + '"></div>' +
      '<div><label>Client confirmed?</label><select data-f="confirmed"><option value="">Not yet</option><option value="1"' + (j.confirmed ? " selected" : "") + ">Yes, confirmed</option></select></div>" +
      '<div class="full"><label>Getting in (gate code, parking, pets)</label><input data-f="gate" value="' + esc(j.gate) + '"></div>' +
      '<div class="full"><label>Network notes</label><input data-f="net" value="' + esc(j.net) + '"></div>' +
      '<div class="full"><label>Tasks (one per line)</label><textarea data-f="tasks">' + esc(j.tasks.map(function (x) { return x.t; }).join("\n")) + "</textarea></div>" +
      '<div class="full"><label>Grab from the shop (one per line)</label><textarea data-f="bring">' + esc(j.bring.map(function (x) { return x.t; }).join("\n")) + "</textarea></div>" +
      '<div class="full"><label>Job notes</label><textarea data-f="notes">' + esc(j.notes) + "</textarea></div>" +
      '<div class="full"><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-f="outdoor" style="width:auto"' + (j.outdoor ? " checked" : "") + "> Outdoor job (watch the weather)</label></div>" +
      (j.est ? '<div class="full"><label>Estimate</label><input data-f="est" value="' + esc(j.est) + '"></div>' : "") +
      "</div>" +
      (j.log && j.log.length ? '<div style="margin-top:12px"><label>From the field</label>' + j.log.slice().reverse().map(function (l) { return '<div class="logline">' + esc(shortDay(new Date(l.at).toLocaleDateString("en-CA", { timeZone: TZ })) + " " + stampClock(l.at) + " · " + first(l.who) + ": " + l.t) + (l.part && !l.handled ? ' <button type="button" class="btn sm" data-handled="' + l.at + '">Got it</button>' : "") + "</div>"; }).join("") + "</div>" : "") +
      (j.photos && j.photos.length ? '<div class="photos">' + j.photos.map(function (p) { return '<img alt="Job photo" src="' + esc(p) + '">'; }).join("") + "</div>" : "") +
      '<div class="acts">' + (isNew ? "" : '<button type="button" class="btn danger" data-d="del">Delete</button><button type="button" class="btn" data-d="copy">Copy to another day</button>' + (j.status !== "scheduled" ? '<button type="button" class="btn" data-d="reset">Set back to scheduled</button>' : "")) +
      '<div class="sp"></div><button type="button" class="btn" data-d="cancel">Cancel</button><button type="button" class="btn pri" data-d="save">Save</button></div>';
    dialog(html, function (bg) {
      function warn() {
        var d = bg.querySelector('[data-f=date]').value, s = bg.querySelector('[data-f=start]').value, e = bg.querySelector('[data-f=end]').value, msgs = [];
        if (d) crew.forEach(function (pid) {
          var off = isOff(d, pid); if (off) msgs.push(first(pid) + " is off that day");
          jobsOn(d, pid).forEach(function (o) { if (o.id === j.id) return; var a = Math.max(toMin(s), toMin(o.start)), b = Math.min(toMin(e), toMin(o.end)); if (a < b) msgs.push(first(pid) + " is already at " + o.client + " " + span(o)); });
        });
        $("#crewWarn").innerHTML = msgs.length ? '<span style="color:var(--bad)">' + esc(msgs.join(". ")) + ".</span>" : "";
      }
      bg.addEventListener("input", warn); warn();
      bg.addEventListener("click", function (ev) {
        var c = ev.target.closest("[data-crew]"); if (c) { var id = c.getAttribute("data-crew"), i = crew.indexOf(id); if (i >= 0) crew.splice(i, 1); else crew.push(id); c.setAttribute("aria-pressed", i < 0); warn(); return; }
        var hd = ev.target.closest("[data-handled]"); if (hd) { (j.log || []).forEach(function (l) { if (String(l.at) === hd.getAttribute("data-handled")) l.handled = true; }); save(); hd.remove(); render(); return; }
        var b = ev.target.closest("[data-d]"); if (!b) return; var a = b.getAttribute("data-d");
        if (a === "cancel") return closeDialog();
        if (a === "del") { if (!confirmInline(b, "Tap again to delete")) return; snapshot("delete " + j.client); D.jobs = D.jobs.filter(function (x) { return x.id !== j.id; }); save(); closeDialog(); render(); toast("Deleted " + j.client, true); return; }
        if (a === "reset") { snapshot("reset " + j.client); j.status = "scheduled"; j.arrivedAt = j.doneAt = null; j.lateMin = 0; save(); closeDialog(); render(); return; }
        var f = function (k) { return bg.querySelector("[data-f=" + k + "]"); };
        var client = f("client").value.trim(); if (!client) { f("client").focus(); f("client").placeholder = "Type a name first"; return; }
        var lines = function (k, old) { var prev = {}; (old || []).forEach(function (x) { prev[x.t] = x.done; }); return f(k).value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return { t: x, done: !!prev[x] }; }); };
        var nj = a === "copy" ? JSON.parse(JSON.stringify(j)) : j;
        if (a === "copy") { nj.id = uid(); nj.status = "scheduled"; nj.log = []; nj.photos = []; nj.arrivedAt = nj.doneAt = null; nj.date = addDays(f("date").value || todayISO(), 1); nj.confirmed = null; }
        snapshot((isNew ? "add " : "edit ") + client);
        nj.client = client; nj.title = f("title").value.trim(); if (a !== "copy") nj.date = f("date").value || null; nj.start = f("start").value; nj.end = f("end").value;
        nj.crew = crew.slice(); nj.address = f("address").value.trim(); nj.phone = f("phone").value.trim(); nj.confirmed = f("confirmed").value === "1" ? true : null;
        nj.gate = f("gate").value.trim(); nj.net = f("net").value.trim(); nj.notes = f("notes").value; nj.tasks = lines("tasks", j.tasks); nj.bring = lines("bring", j.bring); nj.outdoor = f("outdoor").checked;
        if (f("est")) nj.est = f("est").value.trim();
        if (nj.date && nj.status === "return") j.returnHandled = true;
        if (isNew || a === "copy") D.jobs.push(nj);
        save(); closeDialog(); render(); toast(a === "copy" ? "Copied to " + shortDay(nj.date) + ". Open it to change the day." : (isNew ? "Added " : "Saved ") + client, true);
      });
    });
  }
  function editJobBoard(j, preset) {
    var isNew = !j; preset = preset || {};
    var crew = j ? j.crew.slice() : preset.pid ? [preset.pid] : [], started = j && j.status !== "scheduled";
    var html = "<h2>" + (isNew ? "New work order" : esc(j.client) + (j.number ? ' <span class="sub">' + esc(j.number) + "</span>" : "")) + "</h2>" +
      (isNew ? (preset.adoptEvent ? '<div class="alert i" style="margin-bottom:10px">From the hold on the shared calendar. Saving turns the hold into this work order.</div>' : "") + '<div class="fg"><div class="full"><label>Project</label><select data-f="pid"><option value="">One-off job (not a project)</option>' + (D.projects || []).map(function (p) { return '<option value="' + esc(p.id) + '"' + (preset.pidSel === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + '</select></div><div class="full" data-oneoff><label>One-off: name and address</label><input data-f="siteName" placeholder="Client name" value="' + esc(preset.siteName || "") + '"><div class="addrbox"><input data-f="siteAddress" data-addr placeholder="Address (start typing)" autocomplete="off" style="margin-top:6px" value="' + esc(preset.siteAddress || "") + '"></div></div></div>'
        : (j.projectId ? '<div class="sub" style="margin-bottom:10px">' + esc(j.address || "") + ' · <a href="' + esc(BRD.boardLink("?wo=" + encodeURIComponent(j.id))) + '" target="_blank" rel="noopener">Open on the board</a></div>' : '<div class="fg" style="margin-bottom:10px"><div class="full"><label>Address</label><div class="addrbox"><input data-f="siteAddress" data-addr placeholder="Address (start typing)" autocomplete="off" value="' + esc(((BRD.raw().workorders[j.id] || {}).site || {}).address || "") + '"></div><div class="sub"><a href="' + esc(BRD.boardLink("?wo=" + encodeURIComponent(j.id))) + '" target="_blank" rel="noopener">Open on the board</a></div></div></div>')) +
      (started ? '<div class="alert w" style="margin-bottom:10px">This work order has started, so the day and crew are changed on the board.</div>' : "") +
      '<div class="fg"><div class="full"><label>What we\'re doing</label><input data-f="title" value="' + esc(j ? j.title : preset.title || "") + '"></div>' +
      '<div><label>Day</label><input type="date" data-f="date" value="' + esc(j ? j.date || "" : preset.unsched ? "" : preset.date || todayISO()) + '"' + (started ? " disabled" : "") + '></div>' +
      '<div style="display:flex;gap:6px"><div style="flex:1"><label>Start</label><input type="time" data-f="start" value="' + esc(j ? j.start : preset.start || "08:00") + '"' + (started ? " disabled" : "") + '></div><div style="flex:1"><label>End</label><input type="time" data-f="end" value="' + esc(j ? j.end : preset.end || "12:00") + '"' + (started ? " disabled" : "") + "></div></div>" +
      '<div class="full"><label>Who</label><div class="crewpick">' + D.people.map(function (p) { return '<button type="button" data-crew="' + p.id + '" aria-pressed="' + (crew.indexOf(p.id) >= 0) + '"' + (started ? " disabled" : "") + ">" + esc(p.name) + "</button>"; }).join("") + '</div><div class="sub" id="crewWarn"></div></div>' +
      '<div><label>Client confirmed?</label><select data-f="confirmed"><option value="">Not yet</option><option value="1"' + (j && j.confirmed ? " selected" : "") + ">Yes, confirmed</option></select></div>" +
      '<div><label style="display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:22px"><input type="checkbox" data-f="outdoor" style="width:auto"' + (j && j.outdoor ? " checked" : "") + "> Outdoor job</label></div>" +
      '<div class="full"><label>Getting in (gate code, parking, pets)</label><input data-f="gate" value="' + esc(j ? j.gate : "") + '"></div>' +
      '<div class="full"><label>Notes for the crew</label><textarea data-f="notes">' + esc(j ? j.notes : preset.notes || "") + "</textarea></div></div>" +
      (j && j.taskCount ? '<div class="sub" style="margin-top:8px">' + j.taskCount + " task" + (j.taskCount > 1 ? "s" : "") + " on this work order. Change them on the board.</div>" : "") +
      (j && j.log && j.log.length ? '<div style="margin-top:12px"><label>From the field</label>' + j.log.slice().reverse().map(function (l) { return '<div class="logline">' + esc(stampClock(l.at) + " · " + first(l.who) + ": " + l.t) + (l.part && !l.handled ? ' <button type="button" class="btn sm" data-handled="' + l.at + '">Got it</button>' : "") + "</div>"; }).join("") + "</div>" : "") +
      '<div class="sub" style="margin-top:10px">Saving goes straight to the board. The crew gets the board\'s usual work order email.</div>' +
      '<div class="acts"><div class="sp"></div><button type="button" class="btn" data-d="cancel">Cancel</button><button type="button" class="btn pri" data-d="save">' + (isNew ? "Add to the board" : "Save") + "</button></div>";
    dialog(html, function (bg) {
      var f = function (k) { return bg.querySelector("[data-f=" + k + "]"); };
      function warn() {
        var one = bg.querySelector("[data-oneoff]"); if (one) one.style.display = f("pid").value ? "none" : "";
        var d = f("date").value, s = f("start").value, e = f("end").value, msgs = [];
        if (d) crew.forEach(function (pid) { if (isOff(d, pid)) msgs.push(first(pid) + " is off that day");
          jobsOn(d, pid).concat(busyOn(d, pid)).forEach(function (o) { if (j && o.id === j.id) return; var a = Math.max(toMin(s), toMin(o.start || "07:30")), b = Math.min(toMin(e), toMin(o.end || "16:30")); if (a < b) msgs.push(first(pid) + " is already at " + (o.client || o.title) + " " + (o.start ? clock(o.start, true) + "–" + clock(o.end, true) : "all day")); }); });
        $("#crewWarn").innerHTML = msgs.length ? '<span style="color:var(--bad)">' + esc(msgs.join(". ")) + ".</span>" : "";
      }
      bg.addEventListener("input", warn); bg.addEventListener("change", warn); warn();
      bg.addEventListener("click", function (ev) {
        var c = ev.target.closest("[data-crew]"); if (c && !c.disabled) { var id = c.getAttribute("data-crew"), i = crew.indexOf(id); if (i >= 0) crew.splice(i, 1); else crew.push(id); c.setAttribute("aria-pressed", i < 0); warn(); return; }
        var hd = ev.target.closest("[data-handled]"); if (hd && j) { var l = BRD.raw().workorders[j.id].fieldLog || [], nl = l.map(function (x) { if (String(x.at) !== hd.getAttribute("data-handled")) return x; var y = JSON.parse(JSON.stringify(x)); y.handled = true; return y; }); hd.remove(); boardDo(BRD.woChange(j.id, { fieldLog: nl }), "Marked as handled"); return; }
        var b = ev.target.closest("[data-d]"); if (!b) return; var a = b.getAttribute("data-d");
        if (a === "cancel") return closeDialog();
        var ch = { title: f("title").value.trim(), access: f("gate").value.trim(), notes: f("notes").value, clientConfirmed: f("confirmed").value === "1", outdoor: f("outdoor").checked };
        if (!started) { ch.date = f("date").value || ""; ch.start = f("start").value; ch.end = f("end").value; ch.crew = crew.slice(); }
        if (isNew) {
          var pid = f("pid").value; if (!pid && !f("siteName").value.trim()) { f("siteName").focus(); f("siteName").placeholder = "Type a name first"; return; }
          b.disabled = true; b.textContent = "Adding…";
          BRD.woNew({ projectId: pid, siteName: f("siteName").value.trim(), siteAddress: f("siteAddress").value.trim(), sitePhone: preset.sitePhone || "", adoptEvent: preset.adoptEvent || null, title: ch.title, date: ch.date, start: ch.start, end: ch.end, crew: ch.crew, access: ch.access, notes: ch.notes, clientConfirmed: ch.clientConfirmed, outdoor: ch.outdoor })
            .then(function () { closeDialog(); rebuild(); render(); toast(preset.adoptEvent ? "The hold is now a work order on the board" : "Added to the board"); }, function (e) { b.disabled = false; b.textContent = "Add to the board"; toast((e && e.message) || "That didn't save."); });
          return;
        }
        if (!j.projectId && f("siteAddress")) { var rs = (BRD.raw().workorders[j.id] || {}).site || {}, na = f("siteAddress").value.trim(); if (na !== String(rs.address || "")) { var ns = {}; for (var sk in rs) ns[sk] = rs[sk]; ns.address = na; ch.site = ns; } }
        closeDialog(); boardDo(BRD.woChange(j.id, ch), "Saved to the board");
      });
    });
  }
  /* a hold on the shared calendar: make it a work order, change it or cancel it (the board's own updateHold / cancelHold) */
  function holdDlg(hh) {
    if (!isBoard()) return; var staff = D.me.staff, cli = hh.cli || {}, title = String(hh.title || "").replace(/^hold\s*[·:-]\s*/i, "");
    var where = [cli.name || cli.client, cli.address].filter(Boolean).join(" · ");
    dialog('<h2><span class="holdtag">HOLD</span> ' + esc(title) + "</h2>" + '<div class="sub" style="margin-bottom:10px">' + esc(shortDay(hh.first) + (hh.last && hh.last !== hh.first ? " – " + shortDay(hh.last) : "") + " · " + (hh.start ? clock(hh.start, true) + "–" + clock(hh.end || hh.start, true) : "All day") + (hh.type ? " · for " + (hh.type === "tech" ? "Tech" : "Installers") : "")) + "</div>" +
      (where ? "<p>" + esc(where) + "</p>" : "") + (hh.desc ? '<div class="logline" style="white-space:pre-wrap">' + esc(hh.desc.replace(/(^|\n)(Client|Address|Phone|Email|Hold for): .*(?=\n|$)/g, "").trim()) + "</div>" : "") +
      '<div id="holdEdit"></div>' +
      (staff ? '<div class="acts"><button type="button" class="btn" data-h="cancelhold">Cancel hold</button><div class="sp"></div><button type="button" class="btn" data-h="edit">Edit</button><button type="button" class="btn pri" data-h="adopt">Make a work order</button></div>' : '<p class="sub">Only the office and admins change holds.</p>') +
      '<div class="acts"><a class="btn" href="' + esc(BRD.boardLink("?view=__holds")) + '" target="_blank" rel="noopener">Holds on the board</a><div class="sp"></div><button type="button" class="btn" data-h="close">Close</button></div>', function (bg) {
      bg.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-h]"); if (!b) return; var a = b.getAttribute("data-h"), g = function (k) { return bg.querySelector("[data-hf=" + k + "]"); };
        if (a === "close") return closeDialog();
        if (a === "adopt") { closeDialog(); editJob(null, { date: hh.first, start: hh.start || "08:30", end: hh.end || "16:00", allDay: !hh.start, title: title, pidSel: cli.projectId || "", siteName: cli.projectId ? "" : (cli.name || cli.client || title), siteAddress: cli.projectId ? "" : (cli.address || ""), sitePhone: cli.phone || "", notes: hh.desc ? hh.desc.replace(/(^|\n)(Client|Address|Phone|Email|Hold for): .*(?=\n|$)/g, "").trim() : "", adoptEvent: { crewId: "__hold", eventId: hh.eventId, calId: hh.id } }); return; }
        if (a === "cancelhold") { if (b.getAttribute("data-sure") !== "1") { b.setAttribute("data-sure", "1"); b.textContent = "Tap again: delete it from the calendar"; b.classList.add("bad"); return; } b.disabled = true; b.textContent = "Cancelling…";
          BRD.cancelHold(hh.eventId).then(function () { closeDialog(); rebuild(); render(); toast("Hold cancelled"); }, function (e) { b.disabled = false; b.textContent = "Cancel hold"; toast("Couldn't cancel it: " + ((e && e.message) || "error")); }); return; }
        if (a === "edit") { var allDay = !hh.start;
          $("#holdEdit").innerHTML = '<div class="fg" style="margin-top:10px"><div class="full"><label>Note (the first line is the calendar title)</label><textarea data-hf="note">' + esc(title + (hh.desc ? "\n" + hh.desc.replace(/(^|\n)(Client|Address|Phone|Email|Hold for): .*(?=\n|$)/g, "").trim() : "")) + '</textarea></div><div><label>Day</label><input type="date" data-hf="date" value="' + esc(hh.first) + '"></div><div><label>Last day (more than one day)</label><input type="date" data-hf="endDate" value="' + esc(hh.last && hh.last !== hh.first ? hh.last : "") + '"></div>' +
            '<div><label style="display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:22px"><input type="checkbox" data-hf="allday" style="width:auto"' + (allDay ? " checked" : "") + '> All day</label></div><div style="display:flex;gap:6px"><div style="flex:1"><label>Start</label><input type="time" data-hf="start" value="' + esc(hh.start || "08:30") + '"></div><div style="flex:1"><label>End</label><input type="time" data-hf="end" value="' + esc(hh.end || "16:00") + '"></div></div></div><div class="sub" id="holdErr"></div><div class="acts"><div class="sp"></div><button type="button" class="btn pri" data-h="savehold">Save the hold</button></div>';
          b.remove(); return; }
        if (a === "savehold") { var ad = g("allday").checked, o = { eventId: hh.eventId, note: g("note").value, date: g("date").value, endDate: g("endDate").value, start: ad ? "" : g("start").value, end: ad ? "" : g("end").value, cli: hh.cli || null };
          if (o.endDate && o.endDate > o.date) { o.start = ""; o.end = ""; }
          var er = !o.note.trim() ? "Type a note for the hold." : !o.date ? "Pick a day." : (o.start && o.end && o.end <= o.start) ? "The end time has to be after the start time, or tick All day." : ""; if (er) { $("#holdErr").innerHTML = '<span style="color:var(--bad)">' + esc(er) + "</span>"; return; }
          b.disabled = true; b.textContent = "Saving…"; BRD.updateHold(o).then(function () { closeDialog(); rebuild(); render(); toast("Hold updated for " + shortDay(o.date)); }, function (e) { b.disabled = false; b.textContent = "Save the hold"; toast("Couldn't save the hold: " + ((e && e.message) || "error")); }); }
      });
    });
  }
  /* addresses fill in as you type, from the board's own Google Maps lookup (addressSuggest) */
  var addrT = 0, addrSeq = 0;
  function addrMsg(box, txt) { var m = box.querySelector(".addrmsg"); if (!txt) { if (m) m.remove(); return; } if (!m) { m = document.createElement("div"); m.className = "addrmsg"; box.appendChild(m); } m.textContent = txt; }
  function addrClose(box) { var l = box && box.querySelector(".addrlist"); if (l) l.remove(); }
  function addrPick(btn) { var box = btn.closest(".addrbox"), inp = box.querySelector("[data-addr]"); inp.value = btn.getAttribute("data-addrpick"); addrSeq++; addrClose(box); addrMsg(box, ""); inp.dispatchEvent(new Event("change", { bubbles: true })); }
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t.hasAttribute || !t.hasAttribute("data-addr") || !isBoard()) return; clearTimeout(addrT); var q = t.value.trim(), box = t.parentNode;
    if (q.length < 4) { addrClose(box); addrMsg(box, ""); return; } var seq = ++addrSeq;
    addrT = setTimeout(function () {
      addrMsg(box, "Looking up the address…"); var slow = setTimeout(function () { if (seq === addrSeq) addrMsg(box, "Still looking it up with Google Maps… you can keep typing."); }, 4000);
      BRD.addressSuggest(q).then(function (list) { clearTimeout(slow); if (seq !== addrSeq) return; addrClose(box);
        if (!list || !list.length) { addrMsg(box, "Google Maps didn't find a match. Type the full address. It still saves."); return; } addrMsg(box, "");
        if (!box.contains(document.activeElement)) return;
        var l = document.createElement("div"); l.className = "addrlist"; l.setAttribute("role", "listbox"); l.innerHTML = list.map(function (a, i) { return '<button type="button" class="' + (i === 0 ? "on" : "") + '" data-addrpick="' + esc(a) + '">' + esc(a) + "</button>"; }).join("") + "<div>Suggestions from Google Maps</div>"; box.appendChild(l); },
        function (er) { clearTimeout(slow); if (seq !== addrSeq) return; addrMsg(box, "Couldn't look up addresses right now" + (er && er.message ? " (" + er.message + ")" : "") + ". Type the full address. It still saves."); });
    }, 300);
  }, true);
  /* pick with a tap, a click or the keyboard */
  document.addEventListener("pointerdown", function (e) { var p = e.target.closest && e.target.closest("[data-addrpick]"); if (!p) return; e.preventDefault(); addrPick(p); }, true);
  document.addEventListener("mousedown", function (e) { var p = e.target.closest && e.target.closest("[data-addrpick]"); if (!p) return; e.preventDefault(); addrPick(p); }, true);
  document.addEventListener("keydown", function (e) { var t = e.target; if (!t.hasAttribute || !t.hasAttribute("data-addr")) return; var l = t.parentNode.querySelector(".addrlist"); if (!l) return; var its = [].slice.call(l.querySelectorAll("button")), i = its.findIndex(function (x) { return x.classList.contains("on"); });
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); its.forEach(function (x) { x.classList.remove("on"); }); i = (i + (e.key === "ArrowDown" ? 1 : -1) + its.length) % its.length; its[i].classList.add("on"); }
    else if (e.key === "Enter" && i >= 0) { e.preventDefault(); addrPick(its[i]); } else if (e.key === "Escape") { e.stopPropagation(); addrClose(t.parentNode); } }, true);
  document.addEventListener("focusout", function (e) { var t = e.target; if (t.hasAttribute && t.hasAttribute("data-addr")) setTimeout(function () { if (!t.parentNode.contains(document.activeElement)) addrClose(t.parentNode); }, 200); }, true);
  function hhmm(t) { var m = String(t || "").toLowerCase().match(/(\d{1,2})(?::?(\d{2}))?\s*(a|p)?/); if (!m) return ""; var h = +m[1], mi = +(m[2] || 0); if (h > 23 || mi > 59) return ""; if (m[3] === "p" && h < 12) h += 12; else if (m[3] === "a" && h === 12) h = 0; else if (!m[3] && h >= 1 && h <= 6) h += 12; return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0"); }
  function addHours(t, n) { var m = toMin(t); if (m == null) return ""; m = Math.min(m + n * 60, 23 * 60 + 59); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  /* the board's AI schedule copying: paste the plan, Smart fill (woDayAI) reads it, you check it, then the work orders go on the board */
  function aiDayDlg() {
    var d0 = addDays(todayISO(), dow(todayISO()) === 5 ? 3 : 1);
    dialog('<h2>✨ Paste a day\'s plan</h2><div class="sub" style="margin-bottom:8px">Paste the text, email or calendar notes. The board\'s Smart fill reads it, then you check each work order before it goes on the board.</div><div class="fg"><div><label>Day</label><input type="date" data-a="date" value="' + d0 + '"></div><div></div><div class="full"><label>The plan</label><textarea data-a="text" style="min-height:160px" placeholder="Sam and Dana at Bellamy 8 to 4, trim out. Luis Fenwick rack 9am, then Lakeview 2A TV at 2…"></textarea></div></div><div id="aiOut"></div>' +
      '<div class="acts"><button type="button" class="btn" data-a="cancel">Cancel</button><button type="button" class="btn pri" data-a="read">Read it</button></div>', function (bg) {
      var res = null;
      bg.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-a]"); if (!b || b.tagName !== "BUTTON") return; var a = b.getAttribute("data-a"), date = bg.querySelector("[data-a=date]").value;
        if (a === "cancel") return closeDialog();
        if (a === "read") { var tx = bg.querySelector("[data-a=text]").value; if (!tx.trim()) return; b.disabled = true; b.textContent = "Reading…";
          BRD.aiDay(tx, date, "").then(function (r) { res = r; b.disabled = false; b.textContent = "Read it again"; show(); }, function (e) { b.disabled = false; b.textContent = "Read it"; $("#aiOut").innerHTML = '<div class="alert">' + esc(e.message) + "</div>"; }); return; }
        if (a === "add") {
          var picks = [].slice.call(bg.querySelectorAll("[data-aipick]")).filter(function (x) { return x.checked; }).map(function (x) { return res.stops[+x.getAttribute("data-aipick")]; });
          if (!picks.length) return; b.disabled = true; b.textContent = "Adding…";
          var made = 0, chain = Promise.resolve();
          [].slice.call(bg.querySelectorAll("[data-aiaddr]")).forEach(function (inp) { var sx = res.stops[+inp.getAttribute("data-aiaddr")]; if (sx) { sx.address = inp.value.trim(); sx.unit = ""; } });
          picks.forEach(function (st) { chain = chain.then(function () { return BRD.woNew(aiWo(st, date)).then(function () { made++; }); }); });
          chain.then(function () { closeDialog(); rebuild(); render(); toast("Added " + made + " work order" + (made > 1 ? "s" : "") + " to the board"); }, function (e) { b.disabled = false; b.textContent = "Add the checked ones"; toast("Added " + made + ". Then: " + e.message); rebuild(); render(); });
        }
      });
      function show() {
        var st = (res && res.stops) || [];
        $("#aiOut").innerHTML = (st.length ? "<label>Smart fill found " + st.length + " stop" + (st.length > 1 ? "s" : "") + ". Uncheck any you don't want.</label>" + st.map(function (x, i) {
          var who = (x.tech_ids || []).map(first).join(", "), q = (x.techs_unknown || []).concat((x.techs_many || []).map(function (m) { return m.name + "?"; }));
          return '<div class="aistop"><label><input type="checkbox" data-aipick="' + i + '" style="width:auto;margin-top:3px"' + (x.optional ? "" : " checked") + '><span><b>' + esc((hhmm(x.time) ? clock(hhmm(x.time)) + " · " : "") + (x.name || "Stop")) + "</b>" + (x.title ? " · " + esc(x.title) : "") + '<br><span class="sub">' + esc(who || "Nobody yet") + (q.length ? " · not sure who: " + esc(q.join(", ")) : "") + (x.kind && x.kind !== "job" ? " · " + esc(x.kind) : "") + "</span>" +
            (aiProj(x) ? '<br><span class="sub">Project: ' + esc(aiProj(x).name) + "</span>" : '<div class="addrbox" style="margin-top:4px"><input data-aiaddr="' + i + '" data-addr placeholder="Address (start typing)" autocomplete="off" value="' + esc([x.address, x.unit].filter(Boolean).join(" ")) + '"></div>') +
            ((x.tasks || []).length || (x.important || []).length ? '<br><span class="sub">' + esc((x.important || []).concat((x.tasks || []).map(function (t) { return t.text; })).join(" · ").slice(0, 200)) + "</span>" : "") + "</span></label></div>";
        }).join("") : '<div class="empty">No stops came back. Try adding times and names.</div>') + ((res && res.questions) || []).map(function (q) { return '<div class="alert w">' + esc(q) + "</div>"; }).join("");
        var acts = bg.querySelector(".acts"); if (st.length && !bg.querySelector("[data-a=add]")) acts.insertAdjacentHTML("beforeend", '<button type="button" class="btn pri" data-a="add">Add the checked ones</button>');
      }
    });
  }
  function aiProj(x) { var nm = String(x.name || x.client || "").trim().toLowerCase(); return (D.projects || []).filter(function (p) { return p.name.toLowerCase() === nm; })[0] || null; }
  function aiWo(x, date) {
    var proj = aiProj(x);
    var st = hhmm(x.time) || "08:00", notes = [].concat(x.important || [], (x.tasks || []).map(function (t) { return (t.tech ? t.tech + ": " : "") + t.text; }), (x.bring || []).map(function (b) { return "Bring: " + b; }), x.pick_first ? ["First pick up: " + x.pick_first] : [], x.note ? [x.note] : [], x.call_when_done ? ["Call when done"] : []).join("\n");
    return { projectId: proj ? proj.id : "", siteName: proj ? "" : (x.name || x.client || "Stop"), siteAddress: proj ? "" : [x.address, x.unit].filter(Boolean).join(" "), sitePhone: x.phone || "", title: x.title || (x.kind && x.kind !== "job" ? x.kind.charAt(0).toUpperCase() + x.kind.slice(1) : ""), date: date, start: st, end: addHours(st, 2), crew: x.tech_ids || [], notes: notes };
  }
  function confirmInline(b, txt) { if (b.getAttribute("data-sure")) return true; b.setAttribute("data-sure", "1"); b.textContent = txt; return false; }

  function moveJob(id, date, toPid, fromPid) {
    var j = job(id); if (!j) return;
    if (isBoard()) {
      if (j.status !== "scheduled") { toast(j.client + " has started. Change it on the board."); return; }
      var crew = j.crew.slice(); if (fromPid && fromPid !== toPid) { var ci = crew.indexOf(fromPid); if (ci >= 0) crew.splice(ci, 1); } if (toPid && crew.indexOf(toPid) < 0) crew.push(toPid);
      var ch = { date: date, crew: crew }; if (j.endDate && j.date) { var span0 = Math.round((isoToDate(j.endDate) - isoToDate(j.date)) / 864e5); ch.endDate = addDays(date, span0); }
      if (j.date && j.date !== date) ch.clientConfirmed = false;
      O.picked = null; var w = [];
      crew.forEach(function (pid) { if (isOff(date, pid)) w.push(first(pid) + " is off that day"); });
      boardDo(BRD.woChange(id, ch), j.client + " → " + first(toPid) + ", " + shortDay(date) + (w.length ? ". " + w.join(". ") : "") + ". The crew gets the board's usual email.");
      return;
    }
    snapshot("move " + j.client);
    var wasUn = !j.date; j.date = date;
    if (fromPid && fromPid !== toPid) { var i = j.crew.indexOf(fromPid); if (i >= 0) j.crew.splice(i, 1); }
    if (toPid && j.crew.indexOf(toPid) < 0) j.crew.push(toPid);
    if (!wasUn) j.confirmed = null;
    save(); O.picked = null; render();
    var warn = []; j.crew.forEach(function (pid) { if (isOff(date, pid)) warn.push(first(pid) + " is off that day"); if (overlaps(date, pid).length) warn.push(first(pid) + " is double-booked"); });
    toast(j.client + " → " + first(toPid) + ", " + shortDay(date) + (warn.length ? ". " + warn.join(". ") : "") + (!wasUn ? ". Let the client know" : ""), true);
  }
  function rainDay(preset) {
    var from = preset || todayISO(), to = addDays(from, dow(from) === 5 ? 3 : 1);
    dialog('<h2>🌧 Rain day: move a day</h2><div class="fg"><div><label>Move jobs from</label><input type="date" data-r="from" value="' + from + '"></div><div><label>To</label><input type="date" data-r="to" value="' + to + '"></div>' +
      '<div class="full"><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-r="outdoor" style="width:auto"> Only outdoor jobs</label></div><div class="full" id="rainList"></div></div>' +
      '<div class="acts"><button type="button" class="btn" data-r="cancel">Cancel</button><button type="button" class="btn pri" data-r="go">Move them</button></div>', function (bg) {
      function list() {
        var f = bg.querySelector("[data-r=from]").value, t = bg.querySelector("[data-r=to]").value, od = bg.querySelector("[data-r=outdoor]").checked;
        var js = jobsOn(f).filter(function (j) { return j.status !== "done" && (!od || j.outdoor); });
        var clash = []; js.forEach(function (j) { j.crew.forEach(function (pid) { if (t && isOff(t, pid)) clash.push(first(pid) + " is off " + shortDay(t)); }); });
        $("#rainList").innerHTML = js.length ? "<label>" + js.length + " job" + (js.length > 1 ? "s" : "") + " will move</label>" + js.map(function (j) { return '<div class="logline">' + esc(span(j) + " " + j.client + " · " + j.crew.map(first).join(", ")) + "</div>"; }).join("") + (clash.length ? '<div class="alert">' + esc(clash.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(". ")) + "</div>" : "") : '<div class="empty">No jobs to move that day.</div>';
        return js;
      }
      bg.addEventListener("input", list); list();
      bg.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-r]"); if (!b || b.tagName === "INPUT") return; var a = b.getAttribute("data-r");
        if (a === "cancel") return closeDialog();
        if (a === "go") {
          var t = bg.querySelector("[data-r=to]").value, js = list(); if (!t || !js.length) return; snapshot("rain day");
          if (isBoard()) { js = js.filter(function (j) { return j.status === "scheduled"; }); boardDo(BRD.woMany(js.map(function (j) { var c = { date: t, clientConfirmed: false }; if (j.endDate) c.endDate = addDays(t, Math.round((isoToDate(j.endDate) - isoToDate(j.date)) / 864e5)); return { id: j.id, changes: c }; })), "Moved on the board. The crews get the board's usual email."); }
          else { js.forEach(function (j) { j.date = t; j.confirmed = null; }); save(); render(); }
          var msg = "Hi, this is Audio Breakthroughs. Because of the weather we need to move your appointment to " + longDay(t) + ". Reply here if that day doesn't work. Thank you!";
          dialog("<h2>Moved " + js.length + " job" + (js.length > 1 ? "s" : "") + " to " + esc(shortDay(t)) + "</h2><p>They now show <b>? client</b> until each client confirms. Here's a text you can send them:</p><textarea readonly style=\"min-height:90px\">" + esc(msg) + '</textarea><div class="sub" style="margin-top:8px">' + js.map(function (j) { return esc(j.client + (j.phone ? " " + j.phone : "")); }).join("<br>") + '</div><div class="acts"><button type="button" class="btn" data-x="copy">Copy text</button><button type="button" class="btn pri" data-x="ok">Done</button></div>', function (bg2) {
            bg2.addEventListener("click", function (e2) { var x = e2.target.closest("[data-x]"); if (!x) return; if (x.getAttribute("data-x") === "copy") { navigator.clipboard && navigator.clipboard.writeText(msg).then(function () { x.textContent = "Copied"; }); } else closeDialog(); });
          });
        }
      });
    });
  }
  function timeOffDlg(forPid) {
    if (isBoard()) return timeOffBoard(forPid);
    var rows = D.timeoff.filter(function (o) { return o.date >= addDays(todayISO(), -7); }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    dialog('<h2>🌴 Time off</h2><div class="fg"><div><label>Who</label><select data-t="who"><option value="*">Everyone (holiday)</option>' + D.people.map(function (p) { return '<option value="' + p.id + '"' + (p.id === forPid ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + '</select></div><div><label>Reason</label><input data-t="note" placeholder="Vacation"></div>' +
      '<div><label>From</label><input type="date" data-t="from" value="' + todayISO() + '"></div><div><label>Through</label><input type="date" data-t="to" value="' + todayISO() + '"></div>' +
      '<div class="full"><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-t="half" style="width:auto"> Half day (morning only)</label></div></div>' +
      '<div class="acts"><button type="button" class="btn pri" data-t="add">Add</button></div><div style="margin-top:12px"><label>Coming up</label>' +
      rows.map(function (o) { return '<div class="logline" style="display:flex;gap:8px;align-items:center"><span style="flex:1">' + esc(shortDay(o.date) + " · " + (o.person === "*" ? "Everyone" : person(o.person).name) + (o.note ? " · " + o.note : "") + (o.half ? " (half day)" : "") + (o.status === "requested" ? " · asked, not decided" : o.status === "denied" ? " · said no" : "")) + '</span><button type="button" class="btn sm" data-trm="' + o.id + '">Remove</button></div>'; }).join("") +
      '</div><div class="acts"><button type="button" class="btn" data-t="close">Close</button></div>', function (bg) {
      bg.addEventListener("click", function (ev) {
        var rm = ev.target.closest("[data-trm]"); if (rm) { snapshot("remove time off"); D.timeoff = D.timeoff.filter(function (o) { return o.id !== rm.getAttribute("data-trm"); }); save(); render(); timeOffDlg(forPid); return; }
        var b = ev.target.closest("[data-t]"); if (!b || b.tagName !== "BUTTON") return; var a = b.getAttribute("data-t");
        if (a === "close") return closeDialog();
        var g = function (k) { return bg.querySelector("[data-t=" + k + "]"); }, f = g("from").value, t = g("to").value || f; if (!f) return;
        snapshot("add time off"); for (var d = f; d <= t; d = addDays(d, 1)) { if (dow(d) === 0 || dow(d) === 6) continue; D.timeoff.push({ id: uid(), person: g("who").value, date: d, note: g("note").value.trim(), half: g("half").checked, status: "ok" }); }
        save(); render(); timeOffDlg(g("who").value); toast("Time off added", true);
      });
    });
  }
  function timeOffBoard(forPid) {
    var rows = D.timeoff.filter(function (o) { return o.date >= todayISO() && o.date <= addDays(todayISO(), 45); }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    dialog("<h2>🌴 Time off</h2>" + (D.me.admin ? '<div class="fg"><div><label>Who</label><select data-t="who">' + D.people.map(function (p) { return '<option value="' + esc(p.email) + '"' + (p.id === forPid ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + '</select></div><div><label>What</label><select data-t="type"><option>Vacation</option><option>Sick</option><option>Personal</option><option>Late start</option><option>Leave early</option></select></div>' +
      '<div><label>From</label><input type="date" data-t="from" value="' + todayISO() + '"></div><div><label>Through</label><input type="date" data-t="to" value="' + todayISO() + '"></div><div data-partat style="display:none"><label>At what time</label><input type="time" data-t="at" value="10:00"></div><div class="full"><label>Note</label><input data-t="note"></div></div><div class="acts"><button type="button" class="btn pri" data-t="add">Add on the board</button></div>' : '<p class="sub">Only admins add time off for someone else. Techs ask from their phone.</p>') +
      '<div style="margin-top:12px"><label>Next six weeks</label>' + (rows.length ? rows.map(function (o) { return '<div class="logline">' + esc(shortDay(o.date) + " · " + (o.person === "*" ? "Everyone" : person(o.person).name) + (o.note ? " · " + o.note : "") + (o.status === "requested" ? " · waiting for a yes or no" : "")) + "</div>"; }).join("") : '<div class="empty">Nobody is off.</div>') +
      '</div><div class="acts"><a class="btn" href="' + esc(BRD.boardLink("?view=__timeoff")) + '" target="_blank" rel="noopener">Time off on the board</a><div class="sp"></div><button type="button" class="btn" data-t="close">Close</button></div>', function (bg) {
      bg.addEventListener("change", function () { var ty = bg.querySelector("[data-t=type]"), pa = bg.querySelector("[data-partat]"); if (ty && pa) { var pt = /late|early/i.test(ty.value); pa.style.display = pt ? "" : "none"; var to = bg.querySelector("[data-t=to]"); if (to) to.disabled = pt; } });
      bg.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-t]"); if (!b || b.tagName !== "BUTTON") return; var a = b.getAttribute("data-t"); if (a === "close") return closeDialog();
        var g = function (k) { return bg.querySelector("[data-t=" + k + "]"); }; if (!g("from").value) return; b.disabled = true; b.textContent = "Adding…";
        var ptA = /late|early/i.test(g("type").value); BRD.askOff({ person: g("who").value, start: g("from").value, end: ptA ? g("from").value : (g("to").value || g("from").value), type: g("type").value, partAt: ptA ? g("at").value : "", note: g("note").value.trim() })
          .then(function () { return BRD.poll(); }).then(function () { closeDialog(); rebuild(); render(); toast("Time off added on the board"); }, function (e) { b.disabled = false; b.textContent = "Add on the board"; toast((e && e.message) || "That didn't save."); });
      });
    });
  }
  function decideOff(oid) {
    var o = D.timeoff.filter(function (x) { return x.id === oid; })[0]; if (!o) return;
    if (isBoard() && !D.me.admin) { toast("Only admins approve time off."); return; }
    var js = jobsOn(o.date, o.person);
    dialog("<h2>" + esc(person(o.person).name) + " asked for " + esc(longDay(o.date)) + " off</h2>" + (o.note ? "<p>" + esc(o.note) + "</p>" : "") +
      (js.length ? '<div class="alert w">They\'re booked that day: ' + esc(js.map(function (j) { return j.client + " " + span(j); }).join(", ")) + ". Move those jobs after you say yes.</div>" : '<p class="okmsg">Nothing is booked for them that day.</p>') +
      '<div class="acts"><button type="button" class="btn" data-o="no">Say no</button><button type="button" class="btn pri" data-o="yes">Approve</button></div>', function (bg) {
      bg.addEventListener("click", function (ev) { var b = ev.target.closest("[data-o]"); if (!b) return;
        if (isBoard()) { b.disabled = true; BRD.decideOff(o.reqId, b.getAttribute("data-o") === "yes").then(function () { return BRD.poll(); }).then(function () { closeDialog(); rebuild(); render(); toast("Sent. They get the board's usual email."); }, function (e) { b.disabled = false; toast((e && e.message) || "That didn't save."); }); return; }
        snapshot("time off decision"); o.status = b.getAttribute("data-o") === "yes" ? "ok" : "denied"; save(); closeDialog(); render(); toast(o.status === "ok" ? "Approved" : "Marked as no", true); });
    });
  }

  /* =========================================================
     TECH
     ========================================================= */
  var T = { tab: "day", date: null, open: null, show: {} };
  function me() { if (isBoard()) return D.me.crewId; var id = null; try { id = localStorage.getItem(MEKEY); } catch (e) {} return id && D.people.some(function (p) { return p.id === id; }) ? id : null; }
  function tech() {
    var mid = me();
    if (!mid && isBoard()) return demoBar() + '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Not on the crew list</h1><div class="sub">' + esc(D.me.email) + " isn't on the board's crew list, so there's no day to show.</div></div></div><div class=\"body\">" + (D.me.staff ? '<button type="button" class="btn pri" data-act="mode" data-m="office">🏢 Office view</button>' : '<div class="sub">Ask an admin to add you in Settings on the board.</div>') + "</div></div>";
    if (!mid) return demoBar() + '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Who are you?</h1><div class="sub">Pick your name once. This phone remembers it.</div></div></div><div class="body"><div class="card ppick">' +
      D.people.map(function (p) { return '<button type="button" data-act="iam" data-id="' + p.id + '"><span class="av" style="--c:' + esc(p.color) + '">' + esc(initials(p)) + "</span>" + esc(p.name) + "</button>"; }).join("") +
      '</div><button type="button" class="btn" data-act="mode" data-m="office">🏢 Office view instead</button></div></div>';
    if (!T.date) T.date = todayISO();
    var h = demoBar();
    if (T.open && job(T.open)) h += onSite(job(T.open), mid);
    else if (T.tab === "week") h += techWeek(mid);
    else if (T.tab === "off") h += techOff(mid);
    else h += myDay(mid);
    h += '<nav class="nav">' + [["day", "📍", "My day"], ["week", "🗓", "Week"], ["off", "🌴", "Time off"], ["more", "☰", "More"]].map(function (n) { return '<button type="button" data-act="ttab" data-t="' + n[0] + '" aria-pressed="' + (T.tab === n[0] && !T.open) + '"><i>' + n[1] + "</i>" + n[2] + "</button>"; }).join("") + "</nav>";
    return h;
  }
  function myDay(mid) {
    var d = T.date, isToday = d === todayISO(), js = jobsOn(d, mid), off = isOff(d, mid), hol = holidayOn(d), cs = calsOn(d, mid);
    var active = js.filter(function (j) { return j.status !== "done" && j.status !== "return"; }), now = active[0];
    var h = '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div style="flex:1"><h1>' + (isToday ? "Your day" : esc(relDay(d))) + '</h1><div class="sub">' + esc(shortDay(d)) + " · " + (js.length ? js.length + " stop" + (js.length > 1 ? "s" : "") : "no stops") + (hol ? " · " + esc(hol.note) + (hol.half ? " (half day)" : "") : "") + '</div></div><button type="button" class="btn sm" data-act="tday" data-n="-1" aria-label="Day before">‹</button><button type="button" class="btn sm" data-act="tday" data-n="1" aria-label="Next day">›</button></div><div class="body">';
    if (!isToday) h += '<button type="button" class="btn sm" data-act="tday" data-n="0" style="margin:0 0 10px">Back to today</button>';
    if (off) h += '<div class="card"><h3>🌴 You\'re off' + (off.note ? " · " + esc(off.note) : "") + "</h3>" + (js.length ? '<div class="sub">But you\'re on the schedule below. Check with the office.</div>' : '<div class="sub">Enjoy it.</div>') + "</div>";
    if (cs.length) h += '<div class="card"><div class="lbl">On your calendar</div>' + cs.map(function (c) { var w = c.who.filter(function (i) { return i !== mid; }).map(first); return '<div class="stop" style="cursor:default"><div class="tm">' + esc(c.x.start ? clock(c.x.start, true) : "All day") + (c.x.end ? "<small>to " + esc(clock(c.x.end, true)) + "</small>" : "") + '</div><div style="flex:1"><b>' + esc(c.x.title) + "</b>" + (w.length ? '<div class="sub">With ' + esc(w.join(", ")) + "</div>" : "") + "</div></div>"; }).join("") + '<div class="sub" style="margin-top:6px">From your Google Calendar. Ask the office to change it.</div></div>';
    if (!js.length && !off && !cs.length) h += '<div class="card"><div class="empty">Nothing on your schedule ' + (isToday ? "today" : "this day") + ".</div></div>";
    if (now) {
      var lbl = now.status === "onsite" ? "On site now" : now.status === "onway" ? "On the way" : (js.indexOf(now) === 0 ? "First stop" : "Next stop");
      var others = now.crew.filter(function (c) { return c !== mid; }).map(first);
      var btn = !isToday ? "" : now.status === "scheduled" ? '<button type="button" class="big" data-act="onway" data-id="' + now.id + '">🚐 On my way</button>' : now.status === "onway" ? '<button type="button" class="big ok" data-act="arrive" data-id="' + now.id + '">📍 I\'m here</button>' : '<button type="button" class="big" data-act="open" data-id="' + now.id + '">Open this job ›</button>';
      h += '<div class="card now"><div class="lbl a">' + esc(lbl) + " · " + esc(span(now)) + "</div><h2>" + esc(now.client) + '</h2><div class="addr">' + esc(now.address || "") + "</div>" +
        '<div style="margin-top:6px">' + (now.confirmed ? '<span class="pill" style="background:var(--ok-soft);color:var(--ok)">✓ Client confirmed</span>' : needConfirm(now) ? '<span class="pill" style="background:var(--warn-soft);color:var(--warn)">Client hasn\'t confirmed</span>' : "") + (others.length ? ' <span class="sub">with ' + esc(others.join(" and ")) + "</span>" : "") + "</div>" +
        (now.title ? '<div style="margin-top:6px">' + esc(now.title) + "</div>" : "") + btn + quick(now) + stopsHtml(now) + "</div>";
      var br = []; active.forEach(function (j) { j.bring.forEach(function (b, i) { br.push([j, b, i]); }); });
      if (br.length) h += '<div class="card"><div class="lbl">Grab from the shop</div>' + br.map(function (x) { return '<button type="button" class="chk' + (x[1].done ? " on" : "") + '" data-act="bring" data-id="' + x[0].id + '" data-i="' + x[2] + '"><span class="bx' + (x[1].done ? " on" : "") + '">' + (x[1].done ? "✓" : "") + "</span><span>" + esc(x[1].t) + (active.length > 1 ? ' <span class="sub">· ' + esc(x[0].client) + "</span>" : "") + "</span></button>"; }).join("") + "</div>";
    }
    var later = js.filter(function (j) { return j !== now; });
    if (later.length) h += '<div class="card"><div class="lbl">' + (now ? "The rest of the day" : "Your stops") + "</div>" + later.map(function (j) {
      var st = j.status === "done" ? "✓ Done" : j.status === "return" ? "↩ Come back" : "";
      return '<button type="button" class="stop" data-act="open" data-id="' + j.id + '"><div class="tm">' + esc(clock(j.start, true)) + "<small>to " + esc(clock(j.end, true)) + '</small></div><div style="flex:1"><b>' + esc(j.client) + '</b><div class="sub">' + esc(j.title || "") + (st ? " · " + st : "") + "</div></div></button>";
    }).join("") + "</div>";
    var nd = addDays(d, 1); while (dow(nd) === 0 || dow(nd) === 6) nd = addDays(nd, 1);
    var nj = jobsOn(nd, mid), noff = isOff(nd, mid);
    h += '<button type="button" class="card" data-act="tday" data-n="' + (dow(d) === 5 ? 3 : 1) + '" style="display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left"><div><b>' + esc(relDay(nd)) + '</b><div class="sub">' + (noff ? "🌴 Off" : nj.length ? esc(nj[0].client) + " · " + esc(clock(nj[0].start)) + (nj.length > 1 ? " + " + (nj.length - 1) + " more" : "") : "Nothing yet") + '</div></div><span style="color:var(--accent);font-weight:600">›</span></button>';
    return h + "</div></div>";
  }
  function stopsHtml(j) {
    if (!(j.stops || []).length) return "";
    return '<div style="margin-top:10px"><div class="lbl">Also on this work order</div>' + j.stops.map(function (x) { return '<div class="stop"><div class="tm">' + esc(x.start ? clock(x.start, true) : "") + '</div><div style="flex:1"><b>' + esc(x.client) + '</b><div class="sub">' + esc([x.title, x.address].filter(Boolean).join(" · ")) + "</div>" + (x.gate || x.note ? '<div class="sub">' + esc([x.gate, x.note].filter(Boolean).join(" · ")) + "</div>" : "") + (x.address ? '<a href="' + esc(mapsUrl(x.address)) + '" target="_blank" rel="noopener" class="sub">Directions</a>' : "") + "</div></div>"; }).join("") + "</div>";
  }
  function quick(j) {
    var s = T.show[j.id] || "";
    var h = '<div class="qa"><a href="' + esc(mapsUrl(j.address)) + '" target="_blank" rel="noopener"><i>🧭</i>Directions</a>' + (j.phone ? '<a href="tel:' + esc(j.phone.replace(/[^\d+]/g, "")) + '"><i>📞</i>Call client</a>' : '<button type="button" disabled style="opacity:.5"><i>📞</i>No phone</button>') +
      '<button type="button" data-act="show" data-id="' + j.id + '" data-s="net"><i>🖧</i>Network</button><button type="button" data-act="show" data-id="' + j.id + '" data-s="notes"><i>📋</i>Job notes</button></div>';
    if (j.gate) h += '<div class="note">🔑 ' + esc(j.gate) + "</div>";
    if (s === "net") h += '<div class="note" style="background:var(--accent-soft);color:var(--accent)">' + (j.net ? esc(j.net) : "No network notes for this job.") + "</div>";
    if (s === "notes") h += '<div class="note" style="background:var(--soft);color:var(--ink)">' + (j.notes ? esc(j.notes) : "No job notes.") + (j.tasks.length ? "\n\nTasks: " + esc(j.tasks.map(function (x) { return x.t; }).join(", ")) : "") + "</div>";
    return h;
  }
  function onSite(j, mid) {
    var on = j.status === "onsite", el = j.arrivedAt ? Math.max(0, Math.floor((Date.now() - j.arrivedAt) / 60000)) : 0;
    var td = j.tasks.filter(function (x) { return x.done; }).length, late = lateBy(j);
    var rest = jobsOn(j.date, mid).filter(function (x) { return x.id !== j.id && x.status !== "done" && x.status !== "return"; })[0];
    var h = '<div class="tk"><div class="hd"><button type="button" class="btn sm" data-act="close" aria-label="Back">‹ Back</button><div style="flex:1"><h1>' + esc(j.client) + '</h1><div class="sub">' + (on ? "On site since " + esc(stampClock(j.arrivedAt)) : j.status === "done" ? "Done" + (j.doneAt ? " at " + esc(stampClock(j.doneAt)) : "") : j.status === "return" ? "Needs another visit" : esc(relDay(j.date)) + " · " + esc(span(j))) + (j.title ? " · " + esc(j.title) : "") + '</div></div></div><div class="body">';
    if (on) h += '<div class="card tmr"><div><div class="lbl a">Time on this job</div><div class="timer" id="timer" data-since="' + j.arrivedAt + '">' + Math.floor(el / 60) + ":" + String(el % 60).padStart(2, "0") + "</div></div>" + (late || j.lateMin ? '<span class="pill" style="background:var(--bad-soft);color:var(--bad);font-size:13px;padding:4px 10px">' + (j.lateMin ? "Said " + j.lateMin + " min late" : "Past " + esc(clock(j.end))) + "</span>" : '<span class="pill" style="background:var(--ok-soft);color:var(--ok);font-size:13px;padding:4px 10px">On schedule</span>') + "</div>";
    else if (j.status === "scheduled" || j.status === "onway") h += '<div class="card">' + (j.date === todayISO() ? (j.status === "scheduled" ? '<button type="button" class="big" data-act="onway" data-id="' + j.id + '" style="margin:0">🚐 On my way</button>' : '<button type="button" class="big ok" data-act="arrive" data-id="' + j.id + '" style="margin:0">📍 I\'m here</button>') : '<div class="sub">Scheduled ' + esc(longDay(j.date)) + ", " + esc(span(j)) + "</div>") + quick(j) + "</div>";
    if ((j.stops || []).length) h += '<div class="card">' + stopsHtml(j) + "</div>";
    if (j.tasks.length) h += '<div class="card"><div class="lbl">Tasks · ' + td + " of " + j.tasks.length + " done</div>" + j.tasks.map(function (x, i) { return '<button type="button" class="chk' + (x.done ? " on" : "") + '" data-act="task" data-id="' + j.id + '" data-i="' + i + '"><span class="bx' + (x.done ? " on" : "") + '">' + (x.done ? "✓" : "") + "</span><span>" + esc(x.t) + "</span></button>"; }).join("") + "</div>";
    h += '<div class="card"><div class="lbl">Photos and notes</div><div class="photos">' + j.photos.map(function (p) { return '<img alt="Job photo" src="' + esc(p) + '">'; }).join("") +
      (isBoard() ? "" : '<label title="Add a photo">📷<input type="file" accept="image/*" capture="environment" data-photo="' + j.id + '" hidden></label>') + "</div>" + (isBoard() ? '<div class="sub">Photos go in the close-out on the board.</div>' : "") +
      '<textarea id="noteIn" placeholder="Type a note, or tap the microphone on your keyboard to talk it" style="margin-top:8px"></textarea><button type="button" class="btn sm" data-act="note" data-id="' + j.id + '" style="margin-top:6px">Send note to the office</button>' +
      (j.log.length ? '<div style="margin-top:8px">' + j.log.slice(-4).reverse().map(function (l) { return '<div class="logline">' + esc(stampClock(l.at) + " · " + first(l.who) + ": " + l.t) + "</div>"; }).join("") + "</div>" : "") + "</div>";
    if (on) {
      h += '<div class="card row3"><button type="button" data-act="late" data-id="' + j.id + '">⏱ Running late</button><button type="button" data-act="part" data-id="' + j.id + '">🧰 Need a part</button><button type="button" data-act="comeback" data-id="' + j.id + '">↩ Come back</button></div>';
      h += '<button type="button" class="big ok" data-act="done" data-id="' + j.id + '">✓ Done here' + (rest ? " · next: " + esc(rest.client) : "") + "</button>";
    }
    if (isBoard() && j.closeNeeded) h += '<div class="card"><b>You\'re checked out.</b><div class="sub">Close out the work order on the board to send the report.</div><a class="big" style="text-decoration:none" href="' + esc(BRD.boardLink("?wo=" + encodeURIComponent(j.id))) + '">Close out ' + esc(j.number || "the work order") + " on the board</a></div>";
    if (isBoard() && j.taskCount && !j.tasks.length) h += '<div class="sub" style="text-align:center">Loading ' + j.taskCount + " tasks…</div>";
    return h + "</div></div>";
  }
  function techWeek(mid) {
    var t = todayISO(), h = '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Your next two weeks</h1><div class="sub">' + esc(person(mid).name) + '</div></div></div><div class="body">';
    for (var i = 0; i < 14; i++) {
      var d = addDays(t, i); if ((dow(d) === 0 || dow(d) === 6) && !jobsOn(d, mid).length && !calsOn(d, mid).length) continue;
      var cs = calsOn(d, mid), js = jobsOn(d, mid), off = isOff(d, mid), hol = holidayOn(d), req = offOn(d, mid);
      h += '<div class="card"><div style="display:flex;justify-content:space-between"><b>' + esc(relDay(d)) + "</b>" + (relDay(d) !== shortDay(d) ? '<span class="sub">' + esc(shortDay(d)) + "</span>" : "") + "</div>" +
        (hol ? '<div class="sub">' + esc(hol.note) + (hol.half ? " · half day" : "") + "</div>" : "") + (off && !(hol && off === hol) ? '<div class="offlbl" style="text-align:left">🌴 Off' + (off.note ? " · " + esc(off.note) : "") + "</div>" : "") + (req && req.status === "requested" ? '<div class="sub">🌴 You asked for this day off</div>' : "") +
        js.map(function (j) { return '<button type="button" class="stop" data-act="open" data-id="' + j.id + '"><div class="tm">' + esc(clock(j.start, true)) + "<small>to " + esc(clock(j.end, true)) + '</small></div><div style="flex:1"><b>' + esc(j.client) + '</b><div class="sub">' + esc(j.title || "") + "</div></div></button>"; }).join("") +
        cs.map(function (c) { return '<div class="stop" style="cursor:default"><div class="tm">' + esc(c.x.start ? clock(c.x.start, true) : "All day") + (c.x.end ? "<small>to " + esc(clock(c.x.end, true)) + "</small>" : "") + '</div><div style="flex:1"><b>' + esc(c.x.title) + '</b><div class="sub">Calendar</div></div></div>'; }).join("") +
        (!js.length && !off && !cs.length ? '<div class="sub">Nothing yet</div>' : "") + "</div>";
    }
    return h + "</div></div>";
  }
  function techOff(mid) {
    var mine = D.timeoff.filter(function (o) { return o.person === mid && o.date >= todayISO(); }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    return '<div class="tk"><div class="hd"><div class="logo">A<b>B</b></div><div><h1>Time off</h1><div class="sub">Ask for a day and the office gets it</div></div></div><div class="body">' +
      '<div class="card"><div class="fg"><div><label class="lbl">From</label><input type="date" id="toF" value="' + addDays(todayISO(), 7) + '"></div><div><label class="lbl">Through</label><input type="date" id="toT" value="' + addDays(todayISO(), 7) + '"></div>' + (isBoard() ? '<div class="full"><label class="lbl">What</label><select id="toY"><option>Vacation</option><option>Sick</option><option>Personal</option><option>Late start</option><option>Leave early</option></select></div><div class="full" id="toAtW" style="display:none"><label class="lbl">At what time</label><input type="time" id="toAt" value="10:00"></div>' : "") + '<div class="full"><label class="lbl">' + (isBoard() ? "Note" : "Reason") + ' (optional)</label><input id="toN" placeholder="' + (isBoard() ? "" : "Vacation") + '"></div></div><button type="button" class="big" data-act="askoff">Ask for this time off</button></div>' +
      '<div class="card"><div class="lbl">Yours</div>' + (mine.length ? mine.map(function (o) { return '<div class="stop"><div style="flex:1"><b>' + esc(shortDay(o.date)) + "</b>" + (o.note ? " · " + esc(o.note) : "") + '</div><span class="pill" style="background:' + (o.status === "ok" ? "var(--ok-soft);color:var(--ok)" : o.status === "denied" ? "var(--bad-soft);color:var(--bad)" : "var(--warn-soft);color:var(--warn)") + '">' + (o.status === "ok" ? "Approved" : o.status === "denied" ? "Not approved" : "Waiting") + "</span></div>"; }).join("") : '<div class="empty">No time off coming up.</div>') + "</div>" +
      '<div class="card"><div class="lbl">Holidays</div>' + D.timeoff.filter(function (o) { return o.person === "*" && o.date >= todayISO(); }).sort(function (a, b) { return a.date.localeCompare(b.date); }).map(function (o) { return '<div class="logline" style="font-size:14px;color:var(--ink)">' + esc(shortDay(o.date) + " · " + o.note + (o.half ? " (half day)" : "")) + "</div>"; }).join("") + "</div></div></div>";
  }
  function techMore() {
    var mid = me();
    if (isBoard()) { dialog("<h2>More</h2><p>Connected to the board as <b>" + esc(D.me.name) + "</b> (" + esc(D.me.email) + ').</p><div class="acts" style="justify-content:flex-start"><a class="btn" href="' + esc(BRD.boardLink()) + '">Open the board</a>' + (D.me.staff ? '<button type="button" class="btn" data-m="office">🏢 Office view</button>' : "") + '<button type="button" class="btn" data-m="close">Close</button></div><p class="sub">Version ' + VER + "</p>", function (bg) { bg.addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (!b) return; closeDialog(); if (b.getAttribute("data-m") === "office") setMode("office"); }); }); return; }
    dialog("<h2>More</h2><p>Signed in as <b>" + esc(person(mid).name) + '</b> (sample).</p><div class="acts" style="justify-content:flex-start"><button type="button" class="btn" data-m="who">I\'m someone else</button><button type="button" class="btn" data-m="office">🏢 Office view</button><button type="button" class="btn" data-m="close">Close</button></div><p class="sub">Version ' + VER + "</p>", function (bg) {
      bg.addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (!b) return; var a = b.getAttribute("data-m"); closeDialog(); if (a === "who") { try { localStorage.removeItem(MEKEY); } catch (x) {} render(); } else if (a === "office") setMode("office"); });
    });
  }
  function choice(title, opts, cb) {
    dialog("<h2>" + esc(title) + '</h2><div class="ppick">' + opts.map(function (o, i) { return '<button type="button" data-c="' + i + '">' + esc(o) + "</button>"; }).join("") + '</div><textarea id="chOther" placeholder="Or type it" style="margin-top:10px"></textarea><div class="acts"><button type="button" class="btn" data-c="x">Cancel</button><button type="button" class="btn pri" data-c="t">Send</button></div>', function (bg) {
      bg.addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; var a = b.getAttribute("data-c"); if (a === "x") return closeDialog(); var v = a === "t" ? $("#chOther").value.trim() : opts[+a]; if (!v) return; closeDialog(); cb(v); });
    });
  }
  function addPhoto(file, j) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () { var s = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); j.photos.push(c.toDataURL("image/jpeg", 0.7)); logTo(j, me(), "Added a photo"); save(); render(); };
    img.src = url;
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b || b.closest(".dlg") && !b.closest("#toast")) { if (!b) return; }
    if (b.closest(".dlg")) return;
    var a = b.getAttribute("data-act"), id = b.getAttribute("data-id"), j = id ? job(id) : null, mid = me();
    switch (a) {
      case "undo": undo(); break;
      case "refresh": boardPoll(true); toast("Checking the board…"); break;
      case "retry": boardStart(); break;
      case "sample": if (DEMO) useSample(); break;
      case "connect": try { localStorage.removeItem(SRCKEY); } catch (x) {} if (BRD.key()) boardStart(); else { SRC = "connect"; render(); } break;
      case "cnemail": var em = ($("#cnEmail") || {}).value || ""; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.trim())) { $("#cnMsg").textContent = "Type your work email first."; break; } b.disabled = true; $("#cnMsg").textContent = "Sending…";
        BRD.emailLink(em).then(function () { $("#cnMsg").innerHTML = "If <b>" + esc(em) + "</b> is on the team, the link is on its way. Open it on this device, then come back to this page."; }, function (er) { b.disabled = false; $("#cnMsg").textContent = er.message; }); break;
      case "cnpaste": BRD.useLink(($("#cnPaste") || {}).value).then(function () { boardStart(); }, function (er) { toast(er.message); }); break;
      case "mode": setMode(b.getAttribute("data-m")); break;
      case "reset": if (isBoard()) break; if (!confirmInline(b, "Tap again to start over")) return; try { localStorage.removeItem(KEY); } catch (x) {} undoStack = []; load(); O.picked = null; T.open = null; render(); toast("Sample data started over"); break;
      case "otab": O.tab = b.getAttribute("data-t"); render(); break;
      case "wk": var n = +b.getAttribute("data-n"); O.weekStart = n ? addDays(O.weekStart, n) : mondayOf(todayISO()); render(); break;
      case "weekends": O.weekends = !O.weekends; render(); break;
      case "days": O.days = +b.getAttribute("data-n"); O.view = "week"; savePref(); render(); break;
      case "view": O.tab = "week"; O.view = b.getAttribute("data-v"); if (O.view === "day" && !O.dayPicked) O.dayDate = O.weekStart <= todayISO() && todayISO() < addDays(O.weekStart, 7) ? todayISO() : O.weekStart; savePref(); render(); break;
      case "group": O.tab = "week"; O.group = b.getAttribute("data-v"); savePref(); render(); break;
      case "dsort": O.sort = b.getAttribute("data-v"); savePref(); render(); break;
      case "dgo": var dg = +b.getAttribute("data-n"); O.dayDate = dg ? addDays(O.dayDate, dg) : todayISO(); O.dayPicked = 1; O.weekStart = mondayOf(O.dayDate); render(); break;
      case "dslot": if (O.picked) { moveJob(O.picked, O.dayDate, b.getAttribute("data-pid")); break; } var rc = b.getBoundingClientRect(), mm = DV_A + Math.round(((e.clientX - rc.left) / rc.width) * (DV_B - DV_A) / 30) * 30, st0 = String(Math.floor(mm / 60)).padStart(2, "0") + ":" + String(mm % 60).padStart(2, "0"); editJob(null, { date: O.dayDate, pid: b.getAttribute("data-pid"), start: st0, end: addHours(st0, 2) }); break;
      case "hold": var hh = (D.holds || []).filter(function (x) { return x.id === b.getAttribute("data-hid"); })[0]; if (hh) holdDlg(hh); break;
      case "dday": var dn = +b.getAttribute("data-n"); O.dayDate = dn ? addDays(O.dayDate, dn) : todayISO(); render(); break;
      case "pick": O.picked = O.picked === id ? null : id; render(); break;
      case "cell": if (O.picked) { moveJob(O.picked, b.getAttribute("data-date"), b.getAttribute("data-pid")); } else if (e.target === b || e.target.classList.contains("offlbl") || e.target.classList.contains("partchip")) editJob(null, { date: b.getAttribute("data-date"), pid: b.getAttribute("data-pid") }); break;
      case "edit": if (O.picked && b.closest(".cell")) { var c = b.closest(".cell"); moveJob(O.picked, c.getAttribute("data-date"), c.getAttribute("data-pid")); break; } if (j) editJob(j); break;
      case "revisit": if (j && isBoard()) { var rw = BRD.raw().workorders[j.id] || {}; BRD.woNew({ projectId: rw.projectId || "", siteName: (rw.site || {}).name, siteAddress: (rw.site || {}).address, title: "Return visit" + (j.title ? " · " + j.title : ""), notes: ((j.log.slice(-1)[0] || {}).t || ""), access: j.gate, crew: [] }).then(function () { return BRD.woChange(j.id, { returnHandled: true }); }).then(function () { rebuild(); render(); toast("Added a return visit to Needs scheduling"); }, function (er) { toast(er.message); }); break; }
      if (j) { var copy = JSON.parse(JSON.stringify(j)); copy.id = uid(); copy.date = null; copy.status = "scheduled"; copy.log = []; copy.photos = []; copy.title = "Return visit" + (j.title ? " · " + j.title : ""); copy.est = (j.log.slice(-1)[0] || {}).t || ""; snapshot("return visit"); j.returnHandled = true; D.jobs.push(copy); save(); render(); toast("Added to Needs scheduling", true); } break;
      case "newjob": editJob(null, { date: b.getAttribute("data-date"), pid: b.getAttribute("data-pid"), unsched: b.getAttribute("data-unsched") }); break;
      case "aiday": aiDayDlg(); break;
      case "rain": rainDay(b.getAttribute("data-date") || null); break;
      case "timeoff": timeOffDlg(); break;
      case "decideoff": decideOff(b.getAttribute("data-oid")); break;
      /* tech */
      case "iam": try { localStorage.setItem(MEKEY, id); } catch (x) {} T.tab = "day"; render(); break;
      case "ttab": var tt = b.getAttribute("data-t"); if (tt === "more") { techMore(); break; } T.tab = tt; T.open = null; if (tt === "day") T.date = todayISO(); render(); scrollTo(0, 0); break;
      case "tday": var tn = +b.getAttribute("data-n"); T.date = tn ? addDays(T.date || todayISO(), tn) : todayISO(); while (tn && (dow(T.date) === 0 || dow(T.date) === 6)) T.date = addDays(T.date, tn > 0 ? 1 : -1); render(); break;
      case "show": T.show[id] = T.show[id] === b.getAttribute("data-s") ? "" : b.getAttribute("data-s"); render(); break;
      case "bring": if (isBoard()) { var bi = j.bring[+b.getAttribute("data-i")]; bi.done = !bi.done; render(); BRD.setBring(j.projectId, bi.id, bi.done).then(function () { rebuild(); render(); }, function (er) { bi.done = !bi.done; render(); toast(er.message); }); break; }
        j.bring[+b.getAttribute("data-i")].done = !j.bring[+b.getAttribute("data-i")].done; save(); render(); break;
      case "task": if (isBoard()) { var ti = j.tasks[+b.getAttribute("data-i")]; ti.done = !ti.done; render(); BRD.setTask(ti.id, ti.done).then(function () { rebuild(); render(); }, function (er) { ti.done = !ti.done; render(); toast(er.message); }); break; }
        j.tasks[+b.getAttribute("data-i")].done = !j.tasks[+b.getAttribute("data-i")].done; save(); render(); break;
      case "onway": if (isBoard()) { j.status = "onway"; boardDo(BRD.onMyWay(j.id, mid), "The office can see you're on the way"); break; }
        j.status = "onway"; j.onwayAt = Date.now(); logTo(j, mid, "On the way"); save(); render(); toast("The office can see you're on the way"); break;
      case "arrive": if (isBoard()) { T.open = j.id; scrollTo(0, 0); boardDo(BRD.checkIn(j.id, mid, D.me.name), "Checked in at " + j.client); break; }
        j.status = "onsite"; j.arrivedAt = Date.now(); logTo(j, mid, "Arrived"); save(); T.open = j.id; render(); scrollTo(0, 0); break;
      case "open": T.open = id; render(); scrollTo(0, 0); break;
      case "close": T.open = null; render(); break;
      case "note": var v = ($("#noteIn") || {}).value; if (v && v.trim() && isBoard()) { boardDo(BRD.woChange(j.id, { fieldLog: BRD.fieldLog(j.id, { at: Date.now(), who: mid, t: v.trim() }) }), "Sent to the office"); break; }
        if (v && v.trim()) { logTo(j, mid, v.trim()); save(); render(); toast("Sent to the office"); } break;
      case "late": choice("How late will you be?", ["15 minutes", "30 minutes", "1 hour", "2 hours"], function (v) { var m = /hour/.test(v) ? (parseInt(v, 10) || 1) * 60 : parseInt(v, 10) || 0; if (isBoard()) { boardDo(BRD.woChange(j.id, { lateMin: m, lateAt: new Date().toISOString(), fieldLog: BRD.fieldLog(j.id, { at: Date.now(), who: mid, t: "Running late: " + v }) }), "The office knows"); return; } j.lateMin = m || j.lateMin || 0; logTo(j, mid, "Running late: " + v); save(); render(); toast("The office knows"); }); break;
      case "part": choice("What do you need?", ["Cable or connectors", "A keypad or dimmer", "Mounting hardware", "A tool"], function (v) { if (isBoard()) { boardDo(BRD.woChange(j.id, { fieldLog: BRD.fieldLog(j.id, { at: Date.now(), who: mid, t: v, part: true }) }), "Sent to the office"); return; } j.log.push({ at: Date.now(), who: mid, t: v, part: true }); save(); render(); toast("Sent to the office"); }); break;
      case "comeback": choice("Why do we need to come back?", ["Waiting on a part", "Client wasn't ready", "Ran out of time", "Other trades in the way"], function (v) { if (isBoard()) { T.open = null; boardDo(BRD.checkOut(j.id, { status: "return", fieldLog: BRD.fieldLog(j.id, { at: Date.now(), who: mid, t: "Come back: " + v }) }), "Checked out. The office will schedule another visit."); return; } j.status = "return"; j.doneAt = Date.now(); logTo(j, mid, "Come back: " + v); save(); T.open = null; render(); toast("The office will schedule another visit"); }); break;
      case "done": if (isBoard()) { boardDo(BRD.checkOut(j.id, { fieldLog: BRD.fieldLog(j.id, { at: Date.now(), who: mid, t: "Done" }) }), "Checked out. Now close out " + (j.number || "the work order") + " on the board.").then(function () { T.open = j.id; render(); }); break; }
        j.status = "done"; j.doneAt = Date.now(); logTo(j, mid, "Done"); save(); T.open = null; T.tab = "day"; render(); scrollTo(0, 0); toast("Nice work. " + j.client + " is marked done."); break;
      case "askoff": var f = $("#toF").value, to = $("#toT").value || f, nt = $("#toN").value.trim(), k = 0; if (!f) return;
        if (isBoard()) { b.disabled = true; b.textContent = "Sending…"; var tyv = ($("#toY") || {}).value || "Vacation", ptv = /late|early/i.test(tyv); BRD.askOff({ start: f, end: ptv ? f : to, type: tyv, partAt: ptv ? ($("#toAt") || {}).value || "" : "", note: nt }).then(function (r) { return BRD.poll().then(function () { return r; }); }).then(function (r) { rebuild(); render(); toast(r && r.held ? "Sent. It's on hold until an admin says yes." : "Sent to the office. It goes on the calendar."); }, function (er) { b.disabled = false; b.textContent = "Ask for this time off"; toast(er.message); }); break; } for (var dd = f; dd <= to; dd = addDays(dd, 1)) { if (dow(dd) === 0 || dow(dd) === 6) continue; D.timeoff.push({ id: uid(), person: mid, date: dd, note: nt, status: "requested" }); k++; } save(); render(); toast(k ? "Sent. The office will say yes or no." : "Those are weekend days"); break;
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.getAttribute("data-in") === "freeDate") { O.freeDate = t.value || O.freeDate; render(); }
    if (t.getAttribute("data-in") === "freeNeed") { O.freeNeed = +t.value; render(); }
    if (t.id === "toY") { var pw = /late|early/i.test(t.value), w = $("#toAtW"); if (w) w.style.display = pw ? "" : "none"; var tt = $("#toT"); if (tt) tt.disabled = pw; }
    if (t.getAttribute("data-photo") && t.files && t.files[0]) { var j = job(t.getAttribute("data-photo")); if (j) addPhoto(t.files[0], j); }
  });
  /* drag and drop (computer) */
  var drag = null;
  document.addEventListener("dragstart", function (e) { var el = e.target.closest && e.target.closest("[data-drag]"); if (!el) return; drag = { id: el.getAttribute("data-drag"), from: el.getAttribute("data-from") }; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", drag.id); } catch (x) {} });
  document.addEventListener("dragover", function (e) { var c = e.target.closest && e.target.closest("[data-drop]"); if (!c || !drag) return; e.preventDefault(); document.querySelectorAll(".cell.over").forEach(function (x) { if (x !== c) x.classList.remove("over"); }); c.classList.add("over"); });
  document.addEventListener("dragleave", function (e) { var c = e.target.closest && e.target.closest("[data-drop]"); if (c && !c.contains(e.relatedTarget)) c.classList.remove("over"); });
  document.addEventListener("drop", function (e) { var c = e.target.closest && e.target.closest("[data-drop]"); if (!c || !drag) return; e.preventDefault(); var p = c.getAttribute("data-drop").split("|"); var d = drag; drag = null; moveJob(d.id, p[0], p[1], d.from); });
  document.addEventListener("dragend", function () { drag = null; document.querySelectorAll(".cell.over").forEach(function (x) { x.classList.remove("over"); }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if ($("#dlg")) closeDialog(); else if (O.tab === "tv") { O.tab = "week"; render(); } else if (O.picked) { O.picked = null; render(); } } if ((e.ctrlKey || e.metaKey) && e.key === "z" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } });
  /* another tab or the Shop TV on this computer: stay in step */
  window.addEventListener("storage", function (e) { if (e.key === KEY && !isBoard() && SRC === "sample" && !$("#dlg")) { load(); render(); } });
  window.addEventListener("hashchange", function () { pickMode(); render(); });
  setInterval(function () {
    var tm = $("#timer"); if (tm) { var el = Math.max(0, Math.floor((Date.now() - +tm.getAttribute("data-since")) / 60000)); tm.textContent = Math.floor(el / 60) + ":" + String(el % 60).padStart(2, "0"); }
    var tc = $("#tvclock"); if (tc) { var p = etParts(); tc.textContent = clock((+p.hour) * 60 + (+p.minute)); }
  }, 15000);
  setInterval(function () { if (SRC !== "connect" && D && !$("#dlg") && !document.querySelector("input:focus,textarea:focus")) render(); }, 60000);

  pickMode();
  var srcPref = null; try { srcPref = localStorage.getItem(SRCKEY); } catch (e) {}
  if (BRD && BRD.key() && !(DEMO && srcPref === "sample")) boardStart(); else if (DEMO && srcPref === "sample") useSample(); else { SRC = "connect"; render(); }
  setInterval(function () { boardPoll(false); }, 45000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && Date.now() - lastSync > 20000) boardPoll(false); });

})();
