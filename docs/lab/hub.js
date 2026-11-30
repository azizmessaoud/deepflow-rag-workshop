/* DeepFlow RAG Lab — pages around the stations: start, learn, wall, kit, host. */
const H = window.HUB;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const PAGES = ["start", "learn", "lab", "board", "wall", "kit"];
const PAGE_NAME = { start: "Start", learn: "Learn", lab: "Lab", board: "Progress", wall: "Wall", kit: "Kit" };
const safeUrl = u => /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";

let wall = [], replies = {}, myWall = null, ckMode = "pre", ckDraft = { pre: [], post: [] };
let wallBusy = false, staticDone = false;

/* ── routing ───────────────────────────────────────────────────── */
function route() {
  let p = (location.hash || "#start").slice(1);
  if (!PAGES.includes(p)) p = "start";
  document.querySelectorAll(".page").forEach(el => { el.hidden = el.dataset.page !== p; });
  document.querySelectorAll("nav.tabs a").forEach(a => a.setAttribute("aria-current", a.dataset.go === p ? "page" : "false"));
  window.scrollTo({ top: 0 });
}
window.addEventListener("hashchange", route);

/* ── static content (once) ─────────────────────────────────────── */
function renderStatic() {
  if (staticDone) return; staticDone = true;
  $("rolesBox").innerHTML = H.roles.map(([r, d]) => `<div class="card"><h3>${esc(r)}</h3><p class="sm muted" style="margin:6px 0 0">${esc(d)}</p></div>`).join("");
  $("startersBox").innerHTML = H.starters.map(([k, v]) => `<div class="row sm" style="margin-bottom:6px"><span class="mono xs muted" style="width:110px">${esc(k)}</span><span>${esc(v)}</span></div>`).join("");
  $("rulesBox").innerHTML = H.rules.map(r => `<li class="sm" style="margin-bottom:5px">${esc(r)}</li>`).join("");
  $("videoBox").innerHTML = H.videos.map(([t, by, u, n]) => `<div><a href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(t)}</b></a> <span class="xs muted">${esc(by)}</span><div class="sm muted">${esc(n)}</div></div>`).join("");
  $("resBox").innerHTML = H.resources.map(([t, u, n]) => `<div class="card"><a href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(t)}</b></a><p class="sm muted" style="margin:6px 0 0">${esc(n)}</p></div>`).join("");
  // warm-up quest
  const Q = H.quest, letters = Object.keys(Q.defs);
  $("questBox").innerHTML = Q.concepts.map((c, i) => `<div class="matchrow" data-i="${i}"><span class="mono xs muted">${i + 1}</span><b class="sm">${esc(c)}</b>
      <select><option value="">choose a definition</option>${letters.map(L => `<option value="${L}">${L} · ${esc(Q.defs[L])}</option>`).join("")}</select></div>`).join("");
  $("questCheck").onclick = () => {
    $("questBox").querySelectorAll(".matchrow").forEach(row => {
      row.classList.remove("right", "wrong");
    });
    const completed = [...$("questBox").querySelectorAll("select")].every(select => select.value);
    $("questMsg").textContent = completed
      ? "Saved. Compare your matches with another learner and explain your choices."
      : "Match each concept before comparing your answers.";
  };
  $("forbidBox").innerHTML = `<thead><tr><th>Concept</th><th>Forbidden words</th></tr></thead><tbody>` +
    Q.forbidden.map(([c, f]) => `<tr><td><b>${esc(c)}</b></td><td class="muted">${esc(f)}</td></tr>`).join("") + `</tbody>`;

  // check-in toggle
  document.querySelectorAll("[data-ck]").forEach(b => b.onclick = () => {
    ckMode = b.dataset.ck;
    document.querySelectorAll("[data-ck]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.ck === ckMode)));
    renderCheck();
  });

  $("faqBox").innerHTML = H.faq.map(([q, a]) => `<details class="card"><summary>${esc(q)}</summary><p class="sm muted" style="margin:0">${esc(a)}</p></details>`).join("");
  setupDownloads();

  // wall actions
  $("qPost").onclick = postQuestion;
  $("fPost").onclick = postFinding;
  $("ckSave").onclick = saveCheck;
  $("exSave").onclick = saveExit;
  route();
}

/* ── downloads (the viewer only allows saves through the downloads capability) ── */
async function setupDownloads() {
  let dl = null;
  try { dl = await claude.use("downloads"); } catch {}
  document.querySelectorAll("[data-dl]").forEach(b => {
    if (!dl && !b.dataset.href) { b.title = "Downloads are not available in this view"; }
    b.onclick = async () => {
      const old = b.textContent;
      if (!dl && b.dataset.href) { window.open(b.dataset.href, "_blank", "noopener"); return; }   // practice copy: plain link
      if (!dl) { b.textContent = "Not available here"; setTimeout(() => b.textContent = old, 2000); return; }
      try {
        const b64 = (await (await fetch(b.dataset.dl)).text()).trim();
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        await dl.save({ filename: b.dataset.name, data: new Blob([bytes]) });
        b.textContent = "Saved";
      } catch (e) { b.textContent = "Download cancelled"; }
      setTimeout(() => b.textContent = old, 2000);
    };
  });
}

/* ── start page ────────────────────────────────────────────────── */
function renderStart() {
  const I = settings.info || {};
  $("infoTitle").textContent = "Session 4 · RAG & Evaluation";
  const rows = [];
  rows.push(["When", "Saturday, 5 December 2026"]);
  if (I.where) rows.push(["Where", esc(I.where)]);
  if (safeUrl(I.meet)) rows.push(["Main room", `<a href="${esc(safeUrl(I.meet))}" target="_blank" rel="noopener">${esc(safeUrl(I.meet))}</a>`]);
  if (I.rooms) {
    const lines = String(I.rooms).split("\n").map(l => l.trim()).filter(Boolean).map(l =>
      esc(l).replace(/(https?:\/\/[^\s<]+)/g, m => `<a href="${m}" target="_blank" rel="noopener">${m}</a>`));
    rows.push(["Team rooms", lines.join("<br>")]);
  }
  rows.push(["Bring", "A laptop, a Google account, your team's Gemini key"]);
  if (I.note) rows.push(["Note", esc(I.note)]);
  $("infoKv").innerHTML = rows.map(([k, v]) => `<div class="k">${k}</div><div>${v}</div>`).join("");

  const joined = !!(me && me.name);
  $("joinedCard").hidden = !joined;
  if (joined) {
    $("joinedCard").innerHTML = `<h2>You're in</h2><p class="sm muted" style="margin:6px 0 12px"><b class="jn"></b> · <span class="jt"></span> · ${progressCount(me)} activities saved</p>
      <div class="row"><a href="#lab"><button class="sm">Go to the stations</button></a><a href="#learn"><button class="ghost sm">Open the simulator</button></a></div>
      <p class="xs muted" style="margin-top:12px">Wrong name or team? Tell Aziz in chat.</p>`;
    $("joinedCard").querySelector(".jn").textContent = me.name;
    $("joinedCard").querySelector(".jt").textContent = me.team;
  }
  $("planTable").innerHTML = `<thead><tr><th>Time</th><th>What</th><th>You do</th><th>Page</th></tr></thead><tbody>` +
    H.run.map(r => `<tr class="${settings.now === r.id ? "now" : ""}"><td class="t">${r.t}<div class="xs muted">${r.m} min</div></td><td><b class="sm">${esc(r.title)}</b></td><td class="sm muted">${esc(r.you)}</td><td><a class="pagechip" href="#${r.page}">${PAGE_NAME[r.page]}</a></td></tr>`).join("") + `</tbody>`;
}

function renderNow() {
  const r = H.run.find(x => x.id === settings.now);
  const t = settings.timer && settings.timer.end ? settings.timer : null;
  $("nowBar").hidden = !r && !t;
  if (!r && !t) return;
  $("nowBox").innerHTML = (r ? `<span class="mono xs" style="color:var(--orange)">NOW · ${r.t}</span><b>${esc(r.title)}</b><span class="muted sm">${esc(r.you)}</span>` : "") +
    `<span id="clock" class="clock" ${t ? "" : "hidden"}></span>` +
    (r ? `<a href="#${r.page}"><button class="sm">Open ${PAGE_NAME[r.page]}</button></a>` : "");
  tickClock();
}
/* shared countdown: the host stores an end time, every screen counts down to it */
function tickClock() {
  const c = $("clock"), t = settings.timer;
  if (!c || !t || !t.end) return;
  const left = Math.max(0, Math.round((t.end - Date.now()) / 1000));
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, "0");
  c.textContent = left > 0 ? `${t.label ? t.label + " · " : ""}${mm}:${ss}` : (t.done || "Time. Stop and look up.");
  c.classList.toggle("low", left > 0 && left <= 60);
  c.classList.toggle("zero", left === 0);
}
setInterval(tickClock, 1000);

/* ── wall ──────────────────────────────────────────────────────── */
function mineWall() {
  if (!myWall) {
    const w = wall.find(x => x.id === uid);
    myWall = w ? { ...w } : { qs: [], find: null, pre: null, post: null, exit: null };
    delete myWall.id;
  }
  return myWall;
}
async function saveWall(msgEl, okText) {
  if (!me || !me.name) { msgEl.textContent = "join on the Start page first"; return false; }
  const w = mineWall(); w.name = me.name; w.team = me.team; w.updated = Date.now();
  if (!db || !uid) { msgEl.textContent = "saved on this screen only: the shared wall is not available here"; renderWall(); return false; }
  if (wallBusy) return false;
  wallBusy = true;
  try { await db.doc("wall/" + uid).set({ ...w }); msgEl.textContent = okText; return true; }
  catch (e) { msgEl.textContent = "could not post from your account: tell Aziz in chat"; return false; }
  finally { wallBusy = false; renderWall(); }
}
async function postQuestion() {
  const t = $("qText").value.trim(); if (!t) { $("qMsg").textContent = "write a question first"; return; }
  const w = mineWall(); w.qs = (w.qs || []).slice(0, 5);
  if (w.qs.length >= 5) { $("qMsg").textContent = "5 questions max, ask the rest in chat"; return; }
  w.qs.push({ t, at: Date.now() });
  if (await saveWall($("qMsg"), "posted")) $("qText").value = "";
}
async function postFinding() {
  const f = { fail: $("fFail").value.trim(), fix: $("fFix").value.trim(), num: $("fNum").value.trim(), at: Date.now() };
  if (!f.fail || !f.fix || !f.num) { $("fMsg").textContent = "all three, please: failure, fix, number"; return; }
  mineWall().find = f;
  await saveWall($("fMsg"), "posted to the gallery");
}
async function saveCheck() {
  const ans = ckDraft[ckMode];
  if (H.check.some((_, i) => ans[i] == null)) { $("ckMsg").textContent = "answer all five"; return; }
  mineWall()[ckMode] = ans.slice();
  await saveWall($("ckMsg"), ckMode === "pre" ? "check-in saved, thank you" : "check-out saved, thank you");
}
async function saveExit() {
  const l = $("exL").value.trim(), u = $("exU").value.trim();
  if (!l || !u) { $("exMsg").textContent = "both sentences, please"; return; }
  mineWall().exit = { l, u, at: Date.now() };
  await saveWall($("exMsg"), "thank you, see you next session");
}
function renderCheck() {
  const done = myWall && myWall[ckMode];
  const src = done ? myWall[ckMode] : ckDraft[ckMode];
  $("checkBox").innerHTML = H.check.map((c, i) => `<div style="margin-bottom:11px"><div class="sm" style="margin-bottom:5px"><b>${i + 1}.</b> ${esc(c.q)}</div>
     <div class="opts" style="margin-top:0">${c.o.map((o, j) => `<button class="opt" data-q="${i}" data-o="${j}" aria-pressed="${src[i] === j}" ${done ? "disabled" : ""}><span style="font-size:13px;color:var(--ink)">${esc(o)}</span></button>`).join("")}</div></div>`).join("");
  $("checkBox").querySelectorAll(".opt").forEach(b => b.onclick = () => { ckDraft[ckMode][+b.dataset.q] = +b.dataset.o; renderCheck(); });
  $("ckSave").disabled = !!done;
  if (done) $("ckMsg").textContent = ckMode === "pre" ? "check-in done" : "check-out done";
  else if (/done/.test($("ckMsg").textContent)) $("ckMsg").textContent = "";
}
function renderWall() {
  const joined = !!(me && me.name);
  $("wallGate").hidden = joined;
  const w = myWall || {};
  if (w.find && !$("fFail").value) { $("fFail").value = w.find.fail; $("fFix").value = w.find.fix; $("fNum").value = w.find.num; }
  if (w.exit && !$("exL").value) { $("exL").value = w.exit.l; $("exU").value = w.exit.u; }
  renderCheck();

  const all = wall.slice();
  if (myWall && !all.some(x => x.id === uid)) all.push({ id: uid || "me", ...myWall });
  const finds = all.filter(x => x.find).sort((a, b) => (a.find.at || 0) - (b.find.at || 0));
  $("findCount").textContent = `${finds.length} posted`;
  $("findBox").innerHTML = finds.length ? finds.map(x => `<div class="qcard"><div class="meta">${esc(x.team)} · ${esc(x.name)}</div>
      <div class="sm"><b>Failure:</b> ${esc(x.find.fail)}</div><div class="sm"><b>Fix:</b> ${esc(x.find.fix)}</div><div class="sm" style="color:var(--orange)"><b>Number:</b> ${esc(x.find.num)}</div></div>`).join("")
    : `<p class="muted sm">No team has posted yet. Reporters post at 1:10.</p>`;

  const qs = [];
  all.forEach(x => (x.qs || []).forEach((q, i) => qs.push({ key: `${x.id}__${i}`, who: x.name, team: x.team, ...q })));
  qs.sort((a, b) => (b.at || 0) - (a.at || 0));
  $("qCount").textContent = `${qs.length} questions`;
  $("qBox").innerHTML = qs.length ? qs.map(q => `<div class="qcard"><div class="meta">${esc(q.team)} · ${esc(q.who)}</div><div class="sm">${esc(q.t)}</div>
      ${replies[q.key] ? `<div class="rep"><b>Aziz:</b> ${esc(replies[q.key])}</div>` : ""}</div>`).join("")
    : `<p class="muted sm">No questions yet. Be the first.</p>`;
}

/* ── host ──────────────────────────────────────────────────────── */
function renderKit() {
  const c = safeUrl((settings.info || {}).colab);
  $("colabBtn").innerHTML = c ? `<a href="${esc(c)}" target="_blank" rel="noopener"><button class="ghost sm">Open in Colab</button></a>` : "";
}

/* ── hooks called by lab.js ────────────────────────────────────── */
window.hubRender = function () {
  renderStatic(); renderStart(); renderNow(); renderWall(); renderKit();
};
window.hubJoined = function () { renderStart(); };
let hubBooted = false;
window.hubBoot = function () {
  route();
  if (!db || hubBooted) return;
  hubBooted = true;
  db.collection("wall").onSnapshot(snap => {
    wall = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const mine = wall.find(x => x.id === uid);
    if (mine && (!myWall || (mine.updated || 0) >= (myWall.updated || 0))) { myWall = { ...mine }; delete myWall.id; }
    window.hubRender();
  }, () => {});
  db.collection("replies").onSnapshot(snap => {
    replies = {}; snap.docs.forEach(d => { const t = (d.data() || {}).text; if (t) replies[d.id] = t; });
    window.hubRender();
  }, () => {});
};

/* lab.js may have finished booting before this file loaded */
if (db) window.hubBoot();
if (!$("app").hidden) window.hubRender();
