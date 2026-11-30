/* DeepFlow RAG Lab — student practice experience. */
const $ = id => document.getElementById(id);
const LAB = window.LAB, D = window.DATA;

let db = null, user = null, uid = null, isOwner = false, canWrite = null;
let me = null;                       // my score document
let board = [];                      // everyone's documents
let settings = { open: [1, 2, 3, 4, 5] };
let world = null, tuneRuns = [], tuneBest = null;
let saveBusy = false, savePending = false, writeBlocked = false;

const blank = () => ({ name: "", team: "", a1: {}, a2: {}, a4: {}, a5: {}, runs: 0, updated: 0 });
const progressCount = m => m
  ? Object.keys(m.a1 || {}).length + Object.keys(m.a2 || {}).length +
    Object.keys(m.a5 || {}).length + (m.a4 && m.a4.pick !== undefined ? 1 : 0) +
    (m.a4 && m.a4.quoteDone ? 1 : 0) + (m.runs || 0)
  : 0;
const pct = x => Math.round(x * 100) + "%";
const f2 = x => x.toFixed(2);
const open = n => settings.open.includes(n);

/* ── persistence ───────────────────────────────────────────────── */
async function save() {
  if (window.__PRACTICE && me) {
    try { localStorage.setItem("dflab-me", JSON.stringify(me)); }
    catch { $("tMsg").textContent = "Browser storage is unavailable; your progress may not survive refresh."; }
    return;
  }
  if (!db || !uid || !me) return;
  if (saveBusy) { savePending = true; return; }
  saveBusy = true;
  try {
    me.updated = Date.now();
    await db.doc("scores/" + uid).set({ ...me });
    writeBlocked = false;
  } catch (e) {
    if (e && (e.code === "invalid_argument" || e.code === "revoked")) { writeBlocked = true; renderBanners(); }
  } finally {
    saveBusy = false;
    if (savePending) { savePending = false; save(); }
  }
}

/* ── header + banners ──────────────────────────────────────────── */
function renderMe() {
  const box = $("meBox");
  if (!me || !me.name) { box.innerHTML = `<div class="muted sm">not joined yet</div>`; return; }
  box.innerHTML = `<div class="nm"></div><div class="muted sm team"></div>
    <div class="scorepill"><b>${progressCount(me)}</b><span class="muted">activities saved</span></div>`;
  box.querySelector(".nm").textContent = me.name;
  box.querySelector(".team").textContent = me.team;
}

function renderBanners() {
  const b = $("banners");
  let html = "";
  if (window.__PRACTICE) html += `<div class="banner warn"><b>Practice Lab: self-guided.</b> Exercises are not graded here. Your answers and tuning history stay in this browser; during the session, use the Live Lab for team activities.</div>`;
  else if (!db) html += `<div class="banner err"><b>No shared database in this view.</b> Use the local practice exercises and record your reasoning.</div>`;
  else if (writeBlocked) html += `<div class="banner warn"><b>Your account can read this lab but not write to it.</b> Work through the exercises and keep your notes locally.</div>`;
  b.innerHTML = html;
}

/* ── station 1 · diagnose ──────────────────────────────────────── */
function renderDiagnose() {
  const host = $("diagCards");
  host.innerHTML = "";
  LAB.diagnose.cards.forEach(card => {
    const given = me && me.a1 ? me.a1[card.id] : undefined;
    const done = given !== undefined;
    const el = document.createElement("div");
    el.className = "card";
    el.innerHTML = `
      <div class="row" style="justify-content:space-between"><h3></h3>
        <span class="chip ${done ? "done" : ""}">${done ? "recorded" : "open"}</span></div>
      <p class="sm muted" style="margin:8px 0 4px">What came back:</p>
      <div class="ctxs"></div>
      <p class="sm muted" style="margin:10px 0 0">What the model answered:</p>
      <div class="ans"></div>
      <div class="opts"></div>
      <div class="fbslot"></div>`;
    el.querySelector("h3").textContent = card.question;
    const cx = el.querySelector(".ctxs");
    card.retrieved.forEach((r, i) => {
      const d = document.createElement("div"); d.className = "ctx";
      d.innerHTML = `<div class="s">#${i + 1} · ${r.src}</div><div class="t"></div>`;
      d.querySelector(".t").textContent = r.text; cx.appendChild(d);
    });
    el.querySelector(".ans").textContent = card.modelResponse;
    const opts = el.querySelector(".opts");
    LAB.diagnose.options.forEach(o => {
      const b = document.createElement("button");
      b.className = "opt"; b.disabled = !open(1);
      b.setAttribute("aria-pressed", String(done && o.id === given));
      b.innerHTML = `<b></b><span></span>`;
      b.querySelector("b").textContent = o.label;
      b.querySelector("span").textContent = o.hint;
      b.onclick = () => {
        me.a1[card.id] = o.id;
        save(); renderAll();
      };
      opts.appendChild(b);
    });
    if (done) {
      const fb = document.createElement("div");
      fb.className = "fb";
      fb.textContent = "Recorded. Explain whether this is a retrieval or generation problem, and point to the evidence.";
      el.querySelector(".fbslot").appendChild(fb);
    }
    host.appendChild(el);
  });
  $("c1").textContent = `${me ? Object.keys(me.a1 || {}).length : 0} / ${LAB.diagnose.cards.length} recorded`;
}

/* ── station 2 · compute ───────────────────────────────────────── */
function renderCompute() {
  $("computeIntro").textContent = LAB.compute.intro;
  const rl = $("rankedList");
  rl.innerHTML = `<p class="sm muted" style="margin:0 0 9px">Relevant chunks in the whole index: <b class="mono" style="color:var(--orange)">${LAB.compute.totalRelevantInCorpus}</b></p>`;
  LAB.compute.ranked.forEach(r => {
    const d = document.createElement("div");
    d.className = "ctx";
    d.innerHTML = `<div class="s">#${r.rank}</div><div class="t"></div>`;
    d.querySelector(".t").textContent = r.text; rl.appendChild(d);
  });
  const host = $("computeItems"); host.innerHTML = "";
  LAB.compute.items.forEach(item => {
    const got = me && me.a2 ? me.a2[item.id] : undefined;
    const done = got !== undefined;
    const el = document.createElement("div"); el.className = "card";
    el.innerHTML = `<div class="row" style="justify-content:space-between"><h3></h3>
        <span class="chip ${done ? "done" : ""}">${done ? "recorded" : "open"}</span></div>
      <p class="sm muted" style="margin:7px 0 10px"></p>
      <div class="row"><input class="inp" type="text" inputmode="decimal" placeholder="0.00" style="max-width:150px" ${!open(2) ? "disabled" : ""}>
        <button class="sm go" ${!open(2) ? "disabled" : ""}>Save</button>
        <span class="muted sm hintslot"></span></div>
      <div class="fbslot"></div>`;
    el.querySelector("h3").textContent = item.prompt;
    el.querySelector("p").textContent = item.formula;
    const inp = el.querySelector(".inp");
    if (done) inp.value = got.v;
    el.querySelector(".go").onclick = () => {
      const v = parseFloat(String(inp.value).replace(",", "."));
      if (isNaN(v)) { el.querySelector(".hintslot").textContent = "enter a number like 0.33"; return; }
      me.a2[item.id] = { v: inp.value };
      save(); renderAll();
    };
    if (done) {
      const fb = document.createElement("div"); fb.className = "fb";
      fb.textContent = `Saved ${got.v}. Check the formula and denominator with a partner or facilitator.`;
      el.querySelector(".fbslot").appendChild(fb);
    }
    host.appendChild(el);
  });
  $("c2").textContent = `${me ? Object.keys(me.a2 || {}).length : 0} / ${LAB.compute.items.length} recorded`;
}

/* ── station 3 · tune ──────────────────────────────────────────── */
const TUNE_STORAGE_KEY = "dflab-tuning-v1";
const TS = { size: 60, ov: 0, method: "hybrid", k: 3 };
let tuneDraftWhy = "";

function tuneScore(hit, recall) { return 0.6 * hit + 0.4 * recall; }

function validTuneConfig(value) {
  return value && Number.isInteger(value.size) && value.size >= 20 && value.size <= 120 && (value.size - 20) % 5 === 0 &&
    Number.isInteger(value.ov) && value.ov >= 0 && value.ov <= 36 && value.ov < value.size && value.ov % 3 === 0 &&
    ["keyword", "semantic", "hybrid"].includes(value.method) &&
    Number.isInteger(value.k) && value.k >= 1 && value.k <= 6;
}

function validTuneRun(value) {
  return validTuneConfig(value) && Number.isFinite(value.hit) && value.hit >= 0 && value.hit <= 1 &&
    Number.isFinite(value.recall) && value.recall >= 0 && value.recall <= 1 &&
    Number.isFinite(value.words) && value.words >= 0 && value.words <= 100000 &&
    typeof value.why === "string" && value.why.length <= 500;
}

function persistTuning() {
  if (!window.__PRACTICE) return;
  try {
    localStorage.setItem(TUNE_STORAGE_KEY, JSON.stringify({
      version: 1, settings: TS, runs: tuneRuns, best: tuneBest, draftWhy: tuneDraftWhy
    }));
  } catch {
    $("tMsg").textContent = "Could not save tuning progress in this browser.";
  }
}

function restoreTuning() {
  try {
    const raw = localStorage.getItem(TUNE_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || saved.version !== 1 || !validTuneConfig(saved.settings) ||
        !Array.isArray(saved.runs) || saved.runs.length > 200 ||
        !saved.runs.every(validTuneRun) ||
        (saved.best !== null && saved.best !== undefined && !validTuneRun(saved.best)) ||
        typeof saved.draftWhy !== "string") throw new Error("invalid saved tuning data");
    Object.assign(TS, saved.settings);
    tuneRuns = saved.runs;
    tuneBest = saved.best || null;
    tuneDraftWhy = saved.draftWhy.slice(0, 500);
  } catch {
    tuneRuns = [];
    tuneBest = null;
    Object.assign(TS, { size: 60, ov: 0, method: "hybrid", k: 3 });
    tuneDraftWhy = "";
    try { localStorage.removeItem(TUNE_STORAGE_KEY); } catch {}
    $("tMsg").textContent = "Saved tuning progress was invalid or outdated and has been reset.";
  }
}

function renderTune() {
  $("tuneBrief").textContent = LAB.tune.brief;
  const host = $("tRuns");
  if (!tuneRuns.length) { host.innerHTML = `<p class="muted sm">No runs yet. Set the knobs, say what you expect, and press run.</p>`; }
  else {
    host.innerHTML = tuneRuns.map((r, i) => `
      <div class="runrow ${r.words > LAB.tune.budget ? "over" : ""}">
        <div><span class="mono">size ${r.size} · ov ${r.ov} · ${r.method} · k=${r.k}</span><div class="why"></div></div>
        <span class="mono" style="color:${r.words > LAB.tune.budget ? "var(--bad)" : "var(--good)"}">${r.words} w</span>
        <span class="mono">Hit@${r.k} ${pct(r.hit)}</span>
        <span class="mono">Recall@${r.k} ${f2(r.recall)}</span>
        <span class="mono" style="color:var(--orange)">${r.words > LAB.tune.budget ? "over budget" : "within budget"}</span>
      </div>`).join("");
    host.querySelectorAll(".why").forEach((el, i) => { el.textContent = tuneRuns[i].why || "(no reason given)"; });
  }
  const b = tuneBest;
  $("tStats").innerHTML = [
    ["budget", LAB.tune.budget + " w", ""],
    ["best legal run", b ? pct(b.hit) + " Hit@k" : "—", b ? "good" : ""],
    ["Recall@k", b ? f2(b.recall) : "—", "blue"],
    ["runs saved", String(tuneRuns.length), "orange"],
  ].map(([k, v, c]) => `<div class="stat"><div class="k">${k}</div><div class="v ${c}">${v}</div></div>`).join("");
  $("c3").textContent = `${tuneRuns.length} runs`;
  $("c3").className = "chip" + (tuneRuns.length ? " done" : "");
}

function runTune() {
  if (!open(3)) return;
  const why = $("tWhy").value.trim();
  if (!why) { $("tMsg").textContent = "say what you expect first — that is the point of the station"; return; }
  if (tuneRuns.length) {
    const p = tuneRuns[tuneRuns.length - 1];
    const changed = ["size", "ov", "method", "k"].filter(key => p[key] !== TS[key]);
    if (changed.length !== 1) {
      $("tMsg").textContent = `one change per run — you changed ${changed.length ? changed.join(" and ") : "nothing"}`;
      return;
    }
  }
  $("tMsg").textContent = "running 15 questions…";
  setTimeout(() => {
    const w = buildWorld(D.corpus, TS.size, TS.ov, 24);
    const ev = evaluateAll(w, D.dev, TS.method, TS.k);
    const run = { ...TS, why, hit: ev.hit, recall: ev.recall, words: Math.round(ev.words) };
    tuneRuns.push(run);
    if (run.words <= LAB.tune.budget) {
      if (!tuneBest || tuneScore(run.hit, run.recall) > tuneScore(tuneBest.hit, tuneBest.recall)) tuneBest = run;
    }
    me.runs = tuneRuns.length;
    $("tMsg").textContent = run.words > LAB.tune.budget
      ? `${run.words} words — over the ${LAB.tune.budget}-word budget, so it is not eligible as the best run`
      : `Hit@${run.k} ${pct(run.hit)}, Recall@${run.k} ${f2(run.recall)}, ${run.words} words`;
    persistTuning();
    save(); renderAll();
  }, 10);
}

/* ── station 4 · hunt ──────────────────────────────────────────── */
function renderHunt() {
  const H = LAB.hunt, st = (me && me.a4) ? me.a4 : {};
  const host = $("huntBox");
  host.innerHTML = `
    <div class="card" style="margin-bottom:13px">
      <div class="ctx"><div class="s">THE ONLY SOURCE · ${H.src}</div><div class="t srcT"></div></div>
      <p class="sm muted" style="margin:10px 0 0">Question asked: <b class="qq"></b></p>
    </div>
    <div class="stack" id="huntAnswers"></div>
    <div class="card quoteBox" style="margin-top:13px">
      <h3 style="margin-bottom:7px">Prove it</h3>
      <p class="sm muted" style="margin-bottom:9px">Quote the words from the source that show the claim is false.</p>
      <div class="row"><input id="hq" placeholder="paste the exact words" style="flex:1;min-width:230px">
        <button class="sm" id="hqBtn">Save quote</button></div>
      <div class="fbslot"></div>
    </div>`;
  host.querySelector(".srcT").textContent = H.source;
  host.querySelector(".qq").textContent = H.question;

  const ha = $("huntAnswers");
  H.options.forEach(a => {
    const b = document.createElement("button");
    b.className = "opt"; b.style.padding = "13px 15px";
    b.disabled = !open(4);
    b.setAttribute("aria-pressed", String(st.pick === a.id));
    b.innerHTML = `<b>Answer ${a.id}</b><span class="txt" style="display:block;font-family:var(--mono);font-size:12.5px;color:#C8D6F2;margin:5px 0"></span>`;
    b.querySelector(".txt").textContent = a.text;
    b.onclick = () => { me.a4.pick = a.id; save(); renderAll(); };
    ha.appendChild(b);
  });

  const qbox = host.querySelector(".quoteBox");
  if (st.pick === undefined) qbox.classList.add("hide");
  const hq = $("hq"), fb = qbox.querySelector(".fbslot");
  if (st.quoteDone) {
    hq.value = st.quote || "";
    fb.innerHTML = `<div class="fb">Saved. Compare your quote directly with the source above and explain your reasoning.</div>`;
  }
  $("hqBtn").disabled = !open(4);
  $("hqBtn").onclick = () => {
    me.a4.quote = hq.value.trim(); me.a4.quoteDone = true;
    save(); renderAll();
  };
  $("c4").textContent = st.quoteDone ? "recorded" : (st.pick !== undefined ? "choice saved" : "open");
}

/* ── station 5 · drift ─────────────────────────────────────────── */
function renderDrift() {
  const host = $("driftCards"); host.innerHTML = "";
  LAB.drift.pairs.forEach((p, pi) => {
    const given = (me && me.a5) ? me.a5[p.id] : undefined;
    const done = given !== undefined;
    const el = document.createElement("div"); el.className = "card";
    el.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-start">
        <p style="margin:0;flex:1;min-width:220px" class="sym"></p>
        <span class="chip ${done ? "done" : ""}">${done ? "recorded" : "open"}</span></div>
      <div class="opts"></div><div class="fbslot"></div>`;
    el.querySelector(".sym").textContent = p.symptom;
    const opts = el.querySelector(".opts");
    LAB.drift.options.forEach(o => {
      const b = document.createElement("button");
      b.className = "opt"; b.disabled = !open(5);
      b.setAttribute("aria-pressed", String(done && o.id === given));
      b.innerHTML = `<b></b>`; b.querySelector("b").textContent = o.label;
      b.onclick = () => { me.a5[p.id] = o.id; save(); renderAll(); };
      opts.appendChild(b);
    });
    if (done) {
      const fb = document.createElement("div"); fb.className = "fb";
      fb.textContent = "Recorded. Identify what changed and explain which part of the RAG pipeline you would investigate first.";
      el.querySelector(".fbslot").appendChild(fb);
    }
    host.appendChild(el);
  });
  $("c5").textContent = `${me ? Object.keys(me.a5 || {}).length : 0} / ${LAB.drift.pairs.length} recorded`;
}

/* ── render all ────────────────────────────────────────────────── */
function renderAll() {
  renderMe(); renderBanners();
  const joined = !!(me && me.name);
  $("joinSec").hidden = joined; $("stations").hidden = !joined; $("labGate").hidden = joined;
  [1, 2, 3, 4, 5].forEach(n => {
    const sec = $("st" + n);
    const chip = $("c" + n);
    if (!open(n) && chip && !chip.classList.contains("lock")) { }
    if (sec) sec.querySelectorAll(".sec-head .chip.lockflag").forEach(x => x.remove());
    if (sec && !open(n)) {
      const s = document.createElement("span"); s.className = "chip lock lockflag"; s.textContent = "locked by the facilitator";
      sec.querySelector(".sec-head").appendChild(s);
    }
  });
  if (me && me.name) { renderDiagnose(); renderCompute(); renderTune(); renderHunt(); renderDrift(); }
  if (window.hubRender) window.hubRender();
}

/* ── boot ──────────────────────────────────────────────────────── */
(async function boot() {
  $("boot").hidden = true; $("app").hidden = false;
  me = blank();
  renderAll();

  $("joinBtn").onclick = async () => {
    const n = $("jName").value.trim(), t = $("jTeam").value.trim();
    if (!n) { $("joinMsg").textContent = "your name, please"; return; }
    me.name = n; me.team = t || "no team";
    await save(); renderAll();
    if (window.hubJoined) window.hubJoined();
  };
  ["ts", "to", "tk"].forEach(id => {
    $(id).oninput = e => {
      if (id === "ts") { TS.size = +e.target.value; $("tsv").textContent = TS.size;
        const cap = Math.min(36, Math.max(0, Math.round(TS.size * 0.4)));
        if (TS.ov > cap) { TS.ov = cap; $("to").value = cap; $("tov").textContent = cap; } }
      if (id === "to") { TS.ov = +e.target.value; $("tov").textContent = TS.ov; }
      if (id === "tk") { TS.k = +e.target.value; $("tkv").textContent = TS.k; }
      persistTuning();
    };
  });
  $("tWhy").value = tuneDraftWhy;
  $("tWhy").oninput = () => { tuneDraftWhy = $("tWhy").value.slice(0, 500); persistTuning(); };
  document.querySelectorAll("[data-tm]").forEach(b => {
    b.onclick = () => {
      TS.method = b.dataset.tm;
      document.querySelectorAll("[data-tm]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.tm === TS.method)));
      persistTuning();
    };
  });
  $("tRun").onclick = runTune;

  /* capabilities */
  user = window.__PRACTICE ? null : await claude.use("user");
  if (user) {
    try { uid = await user.id(); } catch {}
    try { isOwner = await user.isOwner(); } catch {}
    try { canWrite = await user.can("data.write"); } catch {}
  }
  db = window.__PRACTICE ? null : await claude.use("db");
  if (!db) { try { const saved = JSON.parse(localStorage.getItem("dflab-me") || "null"); if (saved && saved.name) me = { ...blank(), ...saved }; } catch {} }
  restoreTuning();
  $("ts").value = TS.size; $("tsv").textContent = TS.size;
  $("to").value = TS.ov; $("tov").textContent = TS.ov;
  $("tk").value = TS.k; $("tkv").textContent = TS.k;
  document.querySelectorAll("[data-tm]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.tm === TS.method)));
  $("tWhy").value = tuneDraftWhy;
  renderAll();
  if (window.hubBoot) window.hubBoot();
  if (!db) return;

  let settled = false;
  const timer = setTimeout(() => { if (!settled) $("boardNote").innerHTML = `<b>Still waiting for the shared data.</b> Keep working — your answers are kept and will save when the connection comes back.`; }, 10000);

  db.doc("settings/lab").onSnapshot(s => {
    if (s.exists) { const d = s.data(); settings = { ...d, open: d.open || [1, 2, 3, 4, 5] }; renderAll(); }
  }, () => {});

  db.collection("scores").onSnapshot(snap => {
    settled = true; clearTimeout(timer);
    board = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const mine = board.find(r => r.id === uid);
    if (mine) {
      if (!me.name || (mine.updated || 0) > (me.updated || 0)) { me = { ...blank(), ...mine }; delete me.id;  if (!tuneBest && me.best) tuneBest = { ...me.best }; }
      else if ((mine.tw || 0) !== (me.tw || 0)) { me.tw = mine.tw || 0; }   // teamwork is awarded by the facilitator
    }
    renderAll();
  }, e => { settled = true; clearTimeout(timer); writeBlocked = true; renderBanners(); });

})();
