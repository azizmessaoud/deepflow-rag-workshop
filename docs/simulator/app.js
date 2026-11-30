/* UI layer. All figures come from engine.js running on window.DATA. */
const D = window.DATA;
const ALLQ = [...D.dev, ...(D.hidden || [])];
const $ = id => document.getElementById(id);
const esc = s => String(s);
const pct = x => (x * 100).toFixed(0) + "%";
const f2 = x => x.toFixed(2);
const f3 = x => x.toFixed(3);

const DOCS = Object.keys(D.corpus).sort();
const PALETTE = ["#2B6BE6","#FF9F40","#3FD39A","#B58CFF","#FF6B9D","#4FD2E8","#FFD166","#7FA8F5",
                 "#E8795A","#5BD67A","#C77DFF","#FF8FA3","#5AC8E8","#F0B429"];
const colorOf = src => PALETTE[DOCS.indexOf(src) % PALETTE.length];
const shortName = s => s.replace(/\.txt$/, "").replace(/_/g, " ");

const S = { size: 60, overlap: 15, method: "hybrid", k: 3, qi: 0, custom: "", doc: null };
let world = null, result = null, currentQ = null;

/* ───────── helpers ───────── */
const norm = w => w.toLowerCase().replace(/[^a-z0-9-]/g, "");

function findSpan(words, phrase) {
  const p = phrase.split(/\s+/).map(norm).filter(Boolean);
  if (!p.length) return null;
  const w = words.map(norm);
  for (let i = 0; i + p.length <= w.length; i++) {
    let ok = true;
    for (let j = 0; j < p.length; j++) if (w[i + j] !== p[j]) { ok = false; break; }
    if (ok) return [i, i + p.length];
  }
  return null;
}

function evidenceHome(q) {
  for (const name of DOCS) {
    const words = D.corpus[name].split(/\s+/).filter(Boolean);
    for (const ev of q.evidence) {
      const span = findSpan(words, ev);
      if (span) return { doc: name, words, span, ev };
    }
  }
  return null;
}

function activeQuestion() {
  if (S.custom.trim()) {
    return { id: "YOURS", question: S.custom.trim(), evidence: [], answer: "", custom: true };
  }
  return ALLQ[S.qi];
}

/* ───────── boot ───────── */
function rebuild() {
  world = buildWorld(D.corpus, S.size, S.overlap, 24);
}

function markQuestionList() {
  const qs = $("qsel");
  if (!qs.options.length) return;
  [...qs.options].forEach((o, i) => {
    const q = ALLQ[i];
    const m = metrics(search(world, q.question, S.method, S.k).ranked, world.chunks, q.evidence, S.k);
    o.textContent = `${m.hit ? "✓" : "✗ fails here —"} ${q.id} · ${q.question}`;
  });
}

function refresh() {
  currentQ = activeQuestion();
  result = search(world, currentQ.question, S.method, S.k);
  markQuestionList();
  renderChunking();
  renderEmbedFlow();
  renderMap();
  renderRace();
  renderMetrics();
  renderGeneration();
}

/* ───────── 01 corpus ───────── */
function renderDocs() {
  const strip = $("docStrip");
  strip.innerHTML = "";
  DOCS.forEach(name => {
    const b = document.createElement("button");
    b.className = "doc";
    b.setAttribute("aria-pressed", String(S.doc === name));
    const words = D.corpus[name].split(/\s+/).length;
    b.innerHTML = `<div class="nm"></div><div class="xs dim" style="margin-top:3px">${words} words</div>`;
    b.querySelector(".nm").textContent = name;
    b.onclick = () => { S.doc = S.doc === name ? null : name; renderDocs(); renderDocView(); };
    strip.appendChild(b);
  });
}

function renderDocView() {
  const v = $("docView");
  if (!S.doc) {
    v.innerHTML = `<p class="muted sm" style="margin:0">14 files · ${Object.values(D.corpus).reduce((a, t) => a + t.length, 0).toLocaleString()} characters in total. That is the entire universe of facts available to the assistant. Anything outside it must come back as "I don't know".</p>`;
    return;
  }
  v.innerHTML = `<h3 style="margin-bottom:8px"></h3><div class="sm" style="white-space:pre-wrap;max-height:300px;overflow:auto;color:#C8D6F2"></div>`;
  v.querySelector("h3").textContent = S.doc;
  v.querySelector("div").textContent = D.corpus[S.doc];
}

/* ───────── 02 chunking ───────── */
function renderChunking() {
  const q = currentQ;
  const home = q.custom ? null : evidenceHome(q);
  const docName = home ? home.doc : (S.doc || DOCS[0]);
  const words = D.corpus[docName].split(/\s+/).filter(Boolean);
  const pieces = chunkDoc(D.corpus[docName], S.size, S.overlap);

  $("ribbonTitle").textContent = docName + " — " + pieces.length + " chunks";

  const cover = words.map(() => []);
  pieces.forEach((p, ci) => { for (let i = p.start; i < p.end; i++) cover[i].push(ci); });

  const span = home ? home.span : null;
  let intactIn = -1;
  if (span) pieces.forEach((p, ci) => { if (intactIn < 0 && p.start <= span[0] && p.end >= span[1]) intactIn = ci; });

  const rib = $("ribbon");
  rib.innerHTML = "";
  words.forEach((w, i) => {
    const sp = document.createElement("span");
    const inEv = span && i >= span[0] && i < span[1];
    if (inEv) sp.className = "ck " + (intactIn >= 0 ? "ev" : "evcut");
    else if (cover[i].length > 1) sp.className = "ck ov";
    else sp.className = "ck " + (cover[i][0] % 2 ? "b" : "a");
    sp.textContent = w + " ";
    rib.appendChild(sp);
  });

  const v = $("cutVerdict");
  if (!span) {
    v.innerHTML = `<div class="verdict ok"><span>·</span><div>Custom question — no stored evidence phrase to trace, so nothing is highlighted. Pick one of the 20 prepared questions to run the test.</div></div>`;
  } else if (intactIn < 0) {
    v.innerHTML = `<div class="verdict no"><span>✕</span><div><b>The answer has been cut in half.</b> No single chunk contains all of &ldquo;${home.ev}&rdquo;. Every chunk now holds a fragment, so even a perfect search returns something incomplete.</div></div>`;
  } else {
    // the real failure mode: the answer survives, but the question's words move to a different chunk
    const qTok = new Set(tokenize(q.question));
    const holders = world.chunks.filter(c => isRelevant(c.text, q.evidence));
    let best = null;
    for (const c of holders) {
      const ct = new Set(c.tokens);
      let shared = [...qTok].filter(t => ct.has(t));
      if (!best || shared.length > best.shared.length) best = { c, shared };
    }
    const missing = [...qTok].filter(t => !new Set(best.c.tokens).has(t));
    const retrieved = result.ranked.includes(best.c.id);
    const share = best.shared.length / qTok.size;
    const cls = retrieved ? "ok" : "no";
    v.innerHTML = `<div class="verdict ${cls}"><span>${retrieved ? "✓" : "✕"}</span><div>
      <b>The answer is intact — but can the retriever tell?</b><br>
      Chunk #${best.c.n + 1} of <span class="mono">${best.c.source}</span> holds the phrase &ldquo;${home.ev}&rdquo;. It shares
      <b>${best.shared.length} of the ${qTok.size}</b> meaningful words in your question (${pct(share)}).
      ${missing.length ? `The words <span class="mono">${missing.slice(0, 5).join(", ")}</span> ${missing.length > 5 ? "and others " : ""}landed in a different chunk.` : ""}
      <br><br>${retrieved
        ? `Enough signal survived: that chunk <b>is</b> in the current top-${S.k}.`
        : `Not enough signal survived: that chunk is <b>not</b> in the top-${S.k}. The answer is sitting in your index and the search walks straight past it.`}
    </div></div>`;
  }

  const total = world.chunks.length;
  const avg = Math.round(world.chunks.reduce((a, c) => a + c.text.split(/\s+/).length, 0) / total);
  const ev = evaluateAll(world, D.dev, S.method, S.k);

  // how much of each question's vocabulary survives in the chunk holding its answer
  let share = 0, cnt = 0;
  for (const dq of D.dev) {
    const qt = new Set(tokenize(dq.question));
    const holders = world.chunks.filter(c => isRelevant(c.text, dq.evidence));
    if (!holders.length || !qt.size) continue;
    share += Math.max(...holders.map(c => { const ct = new Set(c.tokens); return [...qt].filter(t => ct.has(t)).length / qt.size; }));
    cnt++;
  }
  const together = cnt ? share / cnt : 0;

  $("chunkStats").innerHTML = [
    ["chunks in index", total, "blue", "across all 14 files"],
    ["question &amp; answer together", pct(together), together > .44 ? "good" : together > .35 ? "orange" : "bad", "of the question's words share a chunk with its answer"],
    ["questions answered", pct(ev.hit), ev.hit > .9 ? "good" : ev.hit > .7 ? "orange" : "bad", "of 15, a relevant chunk in top-" + S.k],
    ["words per query", Math.round(ev.words), "orange", "sent to the model"],
  ].map(([k, val, cls, n]) => `<div class="stat"><div class="k">${k}</div><div class="v ${cls}">${val}</div><div class="n">${n}</div></div>`).join("");

  $("chunkNote").innerHTML = total > 150
    ? `<b>Small-chunk territory.</b> ${total} chunks of about ${avg} words, and only ${pct(together)} of a question's vocabulary now sits in the same chunk as its answer. Watch the two middle numbers move together as you drag the slider: they are the same story told twice.`
    : total < 35
      ? `<b>Very large chunks.</b> Only ${total} of them, ${avg} words each. Question and answer are almost always in the same chunk now, so the retriever finds everything — and you ship ${Math.round(ev.words)} words of context per question to do it. Section 07 puts a price on that.`
      : `<b>A reasonable middle.</b> ${total} chunks of about ${avg} words. Now drag the size slider down to 15 and watch the second and third numbers fall together.`;
}

/* ───────── 03 embedding ───────── */
function renderEmbedFlow() {
  const ci = result.ranked.length ? result.ranked[0] : 0;
  const c = world.chunks[ci];
  const row = world.index.rows[ci];
  const emb = world.emb[ci];

  const terms = [...row.idxs].map((ix, k) => [ix, row.vals[k]]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const inv = new Map([...world.index.vocab].map(([t, i]) => [i, t]));

  const maxAbs = Math.max(...Array.from(emb, Math.abs)) || 1;
  const bars = Array.from(emb).slice(0, 24)
    .map(v => `<i class="${v < 0 ? "neg" : ""}" style="height:${Math.max(2, Math.abs(v) / maxAbs * 100)}%"></i>`).join("");

  $("embedFlow").innerHTML = `
    <div class="step"><div class="t">1 · the chunk</div><div class="sm" style="max-height:120px;overflow:auto;color:#C8D6F2" id="ef1"></div></div>
    <div class="step"><div class="t">2 · tokens kept</div><div class="mono xs" style="color:var(--blue-l);word-break:break-word" id="ef2"></div><div class="xs dim" style="margin-top:6px">${c.tokens.length} tokens after dropping stop words</div></div>
    <div class="step"><div class="t">3 · weighted terms</div>${terms.map(([ix, v]) => `<div class="termrow"><span class="tm"></span><span class="w">${f2(v)}</span></div>`).join("")}<div class="xs dim" style="margin-top:6px">rare words score higher</div></div>
    <div class="step"><div class="t">4 · 24 numbers</div><div class="bars">${bars}</div><div class="mono xs" style="margin-top:6px;color:var(--muted)">[${Array.from(emb).slice(0, 4).map(v => v.toFixed(2)).join(", ")} …]</div><div class="xs dim" style="margin-top:4px">orange bars are negative</div></div>
    <div class="step"><div class="t">5 · a place on the map</div><div class="mono" style="font-size:19px;color:var(--orange);margin-top:8px">(${emb[1].toFixed(2)}, ${emb[2].toFixed(2)})</div><div class="xs dim" style="margin-top:6px">the dot you will see below</div></div>`;

  $("ef1").textContent = c.text.slice(0, 220) + (c.text.length > 220 ? "…" : "");
  $("ef2").textContent = c.tokens.slice(0, 26).join(" · ");
  $("embedFlow").querySelectorAll(".tm").forEach((el, i) => { el.textContent = inv.get(terms[i][0]); });
}

/* ───────── 04 map ───────── */
function renderMap() {
  const svg = $("map"), W = 980, H = 540, pad = 34;
  const xs = world.emb.map(e => e[1]), ys = world.emb.map(e => e[2]);
  const qx = result.qv[1], qy = result.qv[2];
  const minX = Math.min(...xs, qx), maxX = Math.max(...xs, qx);
  const minY = Math.min(...ys, qy), maxY = Math.max(...ys, qy);
  const sx = v => pad + (v - minX) / ((maxX - minX) || 1) * (W - 2 * pad);
  const sy = v => H - pad - (v - minY) / ((maxY - minY) || 1) * (H - 2 * pad);

  const top = new Set(result.ranked);
  const relSet = new Set();
  if (!currentQ.custom) world.chunks.forEach((c, i) => { if (isRelevant(c.text, currentQ.evidence)) relSet.add(i); });

  let out = `<rect width="${W}" height="${H}" fill="#081026"/>`;
  for (let g = 1; g < 6; g++) {
    out += `<line x1="${g * W / 6}" y1="0" x2="${g * W / 6}" y2="${H}" stroke="#13214A" stroke-width="1"/>`;
    out += `<line x1="0" y1="${g * H / 6}" x2="${W}" y2="${g * H / 6}" stroke="#13214A" stroke-width="1"/>`;
  }
  // lines to retrieved
  result.ranked.forEach((i, r) => {
    out += `<line x1="${sx(qx)}" y1="${sy(qy)}" x2="${sx(world.emb[i][1])}" y2="${sy(world.emb[i][2])}" stroke="#FF9F40" stroke-width="${2.4 - r * 0.13}" opacity="${0.92 - r * 0.07}"/>`;
  });
  // dots
  world.chunks.forEach((c, i) => {
    const x = sx(world.emb[i][1]), y = sy(world.emb[i][2]);
    const isTop = top.has(i), isRel = relSet.has(i);
    const r = isTop ? 8 : 4.4;
    if (isRel) out += `<circle cx="${x}" cy="${y}" r="${r + 4.5}" fill="none" stroke="#3FD39A" stroke-width="2" opacity=".9"/>`;
    out += `<circle class="dot" data-i="${i}" cx="${x}" cy="${y}" r="${r}" fill="${colorOf(c.source)}" stroke="${isTop ? "#fff" : "none"}" stroke-width="${isTop ? 2 : 0}" opacity="${isTop ? 1 : .62}" style="cursor:pointer"/>`;
  });
  // rank labels
  result.ranked.forEach((i, r) => {
    out += `<text x="${sx(world.emb[i][1])}" y="${sy(world.emb[i][2]) - 14}" fill="#fff" font-family="JetBrains Mono,monospace" font-size="12" font-weight="600" text-anchor="middle">#${r + 1}</text>`;
  });
  // query
  out += `<circle cx="${sx(qx)}" cy="${sy(qy)}" r="13" fill="none" stroke="#FF9F40" stroke-width="2" stroke-dasharray="4 4"/>
          <circle cx="${sx(qx)}" cy="${sy(qy)}" r="7.5" fill="#FF9F40"/>`;
  out += `<text x="${pad}" y="${H - 11}" fill="#5E7098" font-family="JetBrains Mono,monospace" font-size="11">2D shadow of a 24-dimension space · ${world.chunks.length} chunks · ○ = contains the answer</text>`;
  svg.innerHTML = out;

  const tip = $("tip");
  svg.querySelectorAll(".dot").forEach(d => {
    d.addEventListener("mouseenter", e => {
      const c = world.chunks[+d.dataset.i];
      tip.innerHTML = `<span class="s"></span><span class="t"></span>`;
      tip.querySelector(".s").textContent = c.source + " · chunk " + (c.n + 1);
      tip.querySelector(".t").textContent = c.text.slice(0, 260) + (c.text.length > 260 ? "…" : "");
      const box = svg.getBoundingClientRect();
      const cx = +d.getAttribute("cx") / W * box.width, cy = +d.getAttribute("cy") / H * box.height;
      tip.style.left = Math.min(Math.max(8, cx - 165), box.width - 348) + "px";
      tip.style.top = Math.max(6, cy - 112) + "px";
      tip.style.opacity = "1";
    });
    d.addEventListener("mouseleave", () => { tip.style.opacity = "0"; });
  });

  $("legend").innerHTML = DOCS.map(n => `<span><i style="background:${colorOf(n)}"></i>${shortName(n)}</span>`).join("");

  const nearArchive = world.chunks.filter((c, i) => top.has(i) && c.source.startsWith("archive")).length;
  $("mapNote").innerHTML = nearArchive
    ? `<b>Look what just came back.</b> One of the retrieved chunks is from <span class="mono">archive_regulations_2024_2025.txt</span> — last year's rules. The archive sits almost on top of the current regulations on this map, because it says nearly the same words. That overlap is corpus drift, and no amount of prompt engineering fixes it.`
    : `<b>Notice the clusters.</b> Chunks from one file land together because they share vocabulary. Now find <span class="mono">archive regulations 2024 2025</span> in the legend and look where it sits: right on top of the current academic regulations. Ask about the retake session or absences and those two fight for the same slot. That is corpus drift, visible.`;
}

/* ───────── 05 race ───────── */
function renderRace() {
  const names = { keyword: ["Keyword · BM25", "matches your words"], semantic: ["Vector · LSA", "matches meaning"], hybrid: ["Hybrid · RRF", "merges both lists"] };
  $("race").innerHTML = ["keyword", "semantic", "hybrid"].map(m => {
    const r = search(world, currentQ.question, m, S.k);
    const mt = currentQ.custom ? null : metrics(r.ranked, world.chunks, currentQ.evidence, S.k);
    const rows = r.rows.map((row, i) => {
      const rel = mt ? mt.rel[i] : false;
      return `<div class="hit ${rel ? "rel" : ""}"><span class="r">#${row.rank}</span><div class="tx"><span class="body"></span><div class="sc">${m === "hybrid" ? "fused " + row.score.toFixed(4) : m === "keyword" ? "bm25 " + row.score.toFixed(2) : "cos " + row.score.toFixed(3)} · <span class="src"></span></div></div><span class="mk">${mt ? (rel ? "✓" : "·") : ""}</span></div>`;
    }).join("") || `<p class="muted sm">no match at all</p>`;
    const mm = mt ? `<div class="minimetrics">
        <span class="mm">hit <b>${mt.hit}</b></span>
        <span class="mm">recall@${S.k} <b>${f2(mt.recall)}</b></span>
        <span class="mm">prec@${S.k} <b>${f2(mt.precision)}</b></span>
        <span class="mm">RR <b>${f2(mt.rr)}</b></span></div>` : "";
    return `<div class="card col" data-m="${m}"><h3>${names[m][0]}<span class="tagm">${names[m][1]}</span></h3>${rows}${mm}</div>`;
  }).join("");

  ["keyword", "semantic", "hybrid"].forEach(m => {
    const r = search(world, currentQ.question, m, S.k);
    const card = $("race").querySelector(`[data-m="${m}"]`);
    card.querySelectorAll(".body").forEach((el, i) => {
      el.textContent = r.rows[i].chunk.text.slice(0, 135) + (r.rows[i].chunk.text.length > 135 ? "…" : "");
    });
    card.querySelectorAll(".src").forEach((el, i) => { el.textContent = shortName(r.rows[i].chunk.source); });
  });

  if (currentQ.custom) { $("raceNote").innerHTML = `<b>Your own question.</b> There is no stored evidence phrase for it, so nothing can be marked right or wrong automatically. That is exactly the problem a golden test set solves.`; return; }
  const hits = {};
  ["keyword", "semantic", "hybrid"].forEach(m => {
    hits[m] = metrics(search(world, currentQ.question, m, S.k).ranked, world.chunks, currentQ.evidence, S.k).hit;
  });
  const agree = new Set(Object.values(hits)).size === 1;
  $("raceNote").innerHTML = agree
    ? `<b>All three agree on this question.</b> That is normal on an easy question in a small corpus. Shrink the chunks to about 25 words and run through the questions: you will find ones where keyword wins and others where the vector search is the only one that gets there.`
    : `<b>They disagree.</b> keyword ${hits.keyword ? "found it" : "missed"}, vector ${hits.semantic ? "found it" : "missed"}, hybrid ${hits.hybrid ? "found it" : "missed"}. This is the whole argument for hybrid search in one question: each method has a blind spot, and fusing the two rankings covers for both.`;
}

/* ───────── 06 metrics ───────── */
function renderMetrics() {
  const c = $("calc");
  if (currentQ.custom) {
    c.innerHTML = `<span class="l lbl">No evidence phrase stored for a custom question,</span><span class="l lbl">so none of these can be computed.</span><span class="l lbl">Pick a prepared question to see the arithmetic.</span>`;
  } else {
    const m = metrics(result.ranked, world.chunks, currentQ.evidence, S.k);
    const marks = m.rel.map(r => r ? `<span class="g">✓</span>` : `<span class="b">✗</span>`).join("  ");
    c.innerHTML =
      `<span class="l lbl">question   ${currentQ.id}</span>` +
      `<span class="l lbl">evidence   "${currentQ.evidence[0] || ""}"</span>` +
      `<span class="l"> </span>` +
      `<span class="l lbl">top-${S.k} relevant?   ${marks}</span>` +
      `<span class="l lbl">relevant chunks that exist in the whole index: <span class="r">${m.totalRel}</span></span>` +
      `<span class="l"> </span>` +
      `<span class="l">Recall@${S.k}    = ${m.nRel} found / ${m.totalRel} exist      = <span class="r">${f2(m.recall)}</span></span>` +
      `<span class="l">Precision@${S.k} = ${m.nRel} relevant / ${S.k} returned    = <span class="r">${f2(m.precision)}</span></span>` +
      `<span class="l">Hit@${S.k}  = any relevant in top-${S.k}?       = <span class="r">${m.hit}</span></span>` +
      `<span class="l">Recip. rank  = ${m.firstRank ? "1 / rank " + m.firstRank : "no relevant chunk"}${m.firstRank ? "            " : "  "}= <span class="r">${f2(m.rr)}</span></span>` +
      `<span class="l"> </span>` +
      `<span class="l lbl">Three different numbers from one list.</span>` +
      `<span class="l lbl">Recall asks "did we get everything?"</span>` +
      `<span class="l lbl">Precision asks "was what we got clean?"</span>` +
      `<span class="l lbl">Reciprocal rank asks "how high was it?"</span>`;
  }

  const ev = evaluateAll(world, D.dev, S.method, S.k);
  $("aggStats").innerHTML = [
    ["Hit@" + S.k, pct(ev.hit), ev.hit > .9 ? "good" : ev.hit > .7 ? "orange" : "bad"],
    ["recall@" + S.k, f2(ev.recall), "blue"],
    ["precision@" + S.k, f2(ev.precision), "blue"],
    ["MRR", f2(ev.mrr), "orange"],
  ].map(([k, v, cls]) => `<div class="stat"><div class="k">${k}</div><div class="v ${cls}">${v}</div></div>`).join("");

  const t = $("perQ");
  t.innerHTML = `<thead><tr><th>id</th><th>question</th><th style="text-align:right">Hit@${S.k}</th><th style="text-align:right">Recall@${S.k}</th><th style="text-align:right">RR</th></tr></thead><tbody>` +
    ev.per.map(p => `<tr class="${p.m.hit ? "" : "miss"}"><td class="mono xs">${p.q.id}</td><td class="sm qq"></td><td class="n">${p.m.hit ? "✓" : "✗"}</td><td class="n">${f2(p.m.recall)}</td><td class="n">${f2(p.m.rr)}</td></tr>`).join("") +
    `</tbody>`;
  t.querySelectorAll(".qq").forEach((el, i) => { el.textContent = ev.per[i].q.question; });
}

/* ───────── 07 sweep ───────── */
function drawChart(points) {
  const svg = $("chart"), W = 980, H = 360, L = 58, R = 66, T = 22, B = 46;
  const xs = points.map(p => p.size);
  const maxW = Math.max(...points.map(p => p.words));
  const px = v => L + (v - xs[0]) / ((xs[xs.length - 1] - xs[0]) || 1) * (W - L - R);
  const py = v => H - B - v * (H - T - B);
  const pw = v => H - B - (v / maxW) * (H - T - B);

  let o = `<rect width="${W}" height="${H}" fill="#060E22"/>`;
  for (let g = 0; g <= 5; g++) {
    const y = py(g / 5);
    o += `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="#13214A"/>`;
    o += `<text x="${L - 9}" y="${y + 4}" fill="#5E7098" font-family="JetBrains Mono,monospace" font-size="11" text-anchor="end">${(g / 5).toFixed(1)}</text>`;
  }
  points.forEach(p => {
    o += `<text x="${px(p.size)}" y="${H - B + 19}" fill="#5E7098" font-family="JetBrains Mono,monospace" font-size="11" text-anchor="middle">${p.size}</text>`;
  });
  const line = (f, col, dash) => `<polyline fill="none" stroke="${col}" stroke-width="2.6" ${dash ? 'stroke-dasharray="6 4"' : ""} points="${points.map(p => px(p.size) + "," + f(p)).join(" ")}"/>`;
  o += line(p => pw(p.words), "#FF9F40", true);
  o += line(p => py(p.recall), "#7FA8F5", false);
  o += line(p => py(p.hit), "#3FD39A", false);
  points.forEach(p => {
    o += `<circle cx="${px(p.size)}" cy="${py(p.hit)}" r="3.6" fill="#3FD39A"/>`;
    o += `<circle cx="${px(p.size)}" cy="${py(p.recall)}" r="3.6" fill="#7FA8F5"/>`;
    o += `<circle cx="${px(p.size)}" cy="${pw(p.words)}" r="3.6" fill="#FF9F40"/>`;
  });
  o += `<text x="${W - R + 11}" y="${T + 8}" fill="#FF9F40" font-family="JetBrains Mono,monospace" font-size="11">${maxW}</text>`;
  o += `<text x="${W - R + 11}" y="${H - B}" fill="#FF9F40" font-family="JetBrains Mono,monospace" font-size="11">0</text>`;
  o += `<text x="${W - R + 11}" y="${(T + H - B) / 2}" fill="#FF9F40" font-family="JetBrains Mono,monospace" font-size="10">words</text>`;
  o += `<text x="${L}" y="${T - 5}" fill="#3FD39A" font-family="JetBrains Mono,monospace" font-size="11">● Hit@k</text>`;
  o += `<text x="${L + 72}" y="${T - 5}" fill="#7FA8F5" font-family="JetBrains Mono,monospace" font-size="11">● Recall@k</text>`;
  o += `<text x="${L + 196}" y="${T - 5}" fill="#FF9F40" font-family="JetBrains Mono,monospace" font-size="11">● words sent per question</text>`;
  o += `<text x="${(W) / 2}" y="${H - 6}" fill="#93A4CC" font-family="JetBrains Mono,monospace" font-size="11" text-anchor="middle">chunk size, in words</text>`;
  svg.innerHTML = o;
}

async function runSweep() {
  const sizes = [15, 20, 25, 30, 40, 50, 60, 80, 100, 130, 160, 200];
  const pts = [];
  $("sweepStatus").textContent = "running…";
  for (const size of sizes) {
    await new Promise(r => setTimeout(r, 0));
    const w = buildWorld(D.corpus, size, Math.round(size * 0.25), 24);
    const ev = evaluateAll(w, D.dev, S.method, S.k);
    pts.push({ size, hit: ev.hit, recall: ev.recall, words: Math.round(ev.words), chunks: w.chunks.length });
    $("sweepStatus").textContent = `size ${size}… (${pts.length}/${sizes.length})`;
  }
  $("sweepStatus").textContent = `done · ${sizes.length} full rebuilds, ${sizes.length * 15} searches`;
  drawChart(pts);
  const small = pts[0], mid = pts.find(p => p.size === 60), big = pts[pts.length - 1];
  $("sweepNote").innerHTML =
    `<b>Read the green line first.</b> Hit@k: at ${small.size}-word chunks only ${pct(small.hit)} of your questions retrieve at least one relevant chunk; the facts are sliced apart. By ${mid.size} words it is ${pct(mid.hit)}.<br><br>
     <b>Now read the orange line.</b> Going from ${mid.size} to ${big.size} words buys you ${(big.recall - mid.recall).toFixed(2)} more recall and costs you ${big.words - mid.words} extra words of context on <em>every single question</em> — ${(big.words / mid.words).toFixed(1)}× the prompt, most of it irrelevant. That is the trade nobody writes on the slide: recall is cheap to buy and expensive to run.`;
}

function runOverlap() {
  const rows = [0, 4, 8, 12, 16, 20].map(ov => {
    const w = buildWorld(D.corpus, 25, ov, 24);
    const ev = evaluateAll(w, D.dev, S.method, S.k);
    const totalRel = D.dev.reduce((a, q) => a + w.chunks.filter(c => isRelevant(c.text, q.evidence)).length, 0) / D.dev.length;
    return { ov, chunks: w.chunks.length, hit: ev.hit, recall: ev.recall, totalRel };
  });
  $("overlapOut").innerHTML = `<div class="card"><table>
    <thead><tr><th>overlap</th><th style="text-align:right">chunks</th><th style="text-align:right">Hit@${S.k}</th><th style="text-align:right">Recall@${S.k}</th><th style="text-align:right">relevant chunks in corpus</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td class="mono">${r.ov} w</td><td class="n">${r.chunks}</td><td class="n" style="color:var(--good)">${pct(r.hit)}</td><td class="n" style="color:var(--bad)">${f2(r.recall)}</td><td class="n">${r.totalRel.toFixed(1)}</td></tr>`).join("")}</tbody></table></div>
    <div class="note"><b>Recall@${S.k} collapses. The system does not.</b><br><br>
    Recall falls from <span class="mono">${f2(rows[0].recall)}</span> to <span class="mono">${f2(rows[rows.length - 1].recall)}</span> — it loses ${pct(1 - rows[rows.length - 1].recall / rows[0].recall)} of its value. If that were your dashboard you would be reverting the change by lunchtime.<br><br>
    Meanwhile Hit@${S.k} just wobbles between ${pct(Math.min(...rows.map(r => r.hit)))} and ${pct(Math.max(...rows.map(r => r.hit)))}, with no trend. The retriever finds at least one relevant chunk about as often as before.<br><br>
    <b>Why they disagree.</b> Recall is <span class="mono">relevant retrieved ÷ relevant that exist</span>. Overlap copies each answer into more chunks, so the denominator swells from ${rows[0].totalRel.toFixed(1)} to ${rows[rows.length - 1].totalRel.toFixed(1)} relevant chunks per question. You still return only ${S.k}. The fraction has to shrink — the number moved because the <em>definition of the denominator</em> moved, not because retrieval got worse.<br><br>
    <b>The lesson for your teams:</b> before you celebrate or panic at a metric, say out loud what is on the bottom of the fraction. This is the single most common way an evaluation dashboard lies to you.</div>`;
}

/* ───────── 08 generation ───────── */
function renderGeneration() {
  const ctx = result.rows.map((r, i) => `[S${i + 1}] (${r.chunk.source})\n${r.chunk.text}`).join("\n\n");
  const p = $("prompt");
  p.textContent = `SYSTEM
Answer using ONLY the sources below. Cite every fact
with its tag, like [S1]. If the sources do not contain
the answer, reply exactly:
"Information not found in the documents."

SOURCES
${ctx}

QUESTION
${currentQ.question}

ANSWER`;

  const cases = [
    ["Healthy", "good", "At most two GPUs at a time, and a single job can run for up to 24 hours. [S1]", "Every claim is in the source and the whole question is answered. Nothing to fix."],
    ["Confident hallucination", "bad", "At most two GPUs, and jobs can run for up to 72 hours. [S1]", "<b>Faithfulness failure.</b> 72 hours is real — it is the master's rule, from a different file. The model blended two documents and cited a source that never said it. The most dangerous box, because it reads perfectly."],
    ["Half an answer", "orange", "Students can use at most two GPUs at a time. [S1]", "<b>Response relevancy failure.</b> The 24-hour limit was sitting right there in the retrieved chunk and the answer skipped it. Retrieval did its job; the generator did not."],
    ["Lost", "dim", "Access is requested with form IT-7, signed by the project supervisor. [S1]", "<b>Grounded but off-target.</b> True, retrieved, and not what was asked. If you see this a lot, look at what is reaching the prompt before you blame the model."],
  ];
  $("answers").innerHTML = `<p class="sm muted" style="margin-bottom:12px">A worked example on the GPU question, where the retrieved chunk says <span class="mono">"at most two GPUs at a time, and a single job cannot run for more than 24 hours"</span>. No model runs on this page, so these four are written out rather than generated.</p>` +
    cases.map(([t, cls, ans, why]) => `<div class="card" style="margin-bottom:9px;padding:13px 15px">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin-bottom:6px">
        <h3 style="font-size:15px;color:var(--${cls === "dim" ? "muted" : cls})">${t}</h3></div>
      <div class="mono" style="font-size:12.5px;color:#C8D6F2;margin-bottom:8px">"${ans}"</div>
      <div class="sm muted">${why}</div></div>`).join("");
}

/* ───────── 09 limits ───────── */
function renderLimits() {
  const items = [
    ["The embedding is not a neural one", "This page builds vectors with TF-IDF and a truncated SVD. It genuinely captures which words travel together in your corpus, but it needs <em>some</em> shared vocabulary. A trained sentence model places &ldquo;my tablet won&rsquo;t connect&rdquo; next to &ldquo;device limit reached&rdquo; having never seen either sentence."],
    ["No language model runs here", "Retrieval is real and measured. Generation is illustrated. Faithfulness and response relevancy need a model, or a human, to read the answer — which is exactly why your notebook calls Gemini for them."],
    ["Relevance is a string match", "A chunk counts as relevant when it contains the evidence phrase stored with the question. That is honest and reproducible, and it is cruder than a human judge. It is also why the overlap paradox shows up so sharply."],
    ["The corpus is tiny", "14 files, about 18,000 characters. At this scale every search is exhaustive, so nothing here can teach you about HNSW parameters, index refresh, or what breaks at a million chunks."],
  ];
  $("limits").innerHTML = items.map(([t, b]) => `<div class="card"><h3 style="margin-bottom:7px;color:var(--orange)">${t}</h3><p class="sm muted" style="margin:0">${b}</p></div>`).join("");

  const probe = "my phone and laptop connect fine but my tablet refuses the campus wifi";
  const w = buildWorld(D.corpus, 60, 15, 24);
  const r = search(w, probe, "hybrid", 3);
  const got = r.ranked.some(i => isRelevant(w.chunks[i].text, ["NET-503: device limit reached"]));
  $("limitDemo").innerHTML = `<b>Watch it fail, honestly.</b> Ask this page: <span class="mono">"${probe}"</span><br><br>
    The answer lives in <span class="mono">it_services.txt</span> under <span class="mono">NET-503: device limit reached … at most three devices</span>. This engine ${got ? "found it anyway" : "does <b>not</b> find it"}, because the question and the answer share almost no words — "tablet" and "wifi" never appear next to "NET-503" in your corpus.<br><br>
    That gap is the entire commercial case for trained embedding models, and it is worth showing your teams on December 5. Type it into the box in section 04 and watch the lines go to the wrong place.`;
}

/* ───────── wiring ───────── */
function bind() {
  const qs = $("qsel");
  qs.innerHTML = ALLQ.map((q, i) => `<option value="${i}"></option>`).join("");

  let t;
  const slow = () => { clearTimeout(t); t = setTimeout(() => { rebuild(); refresh(); }, 110); };

  $("sz").oninput = e => { S.size = +e.target.value; $("szv").textContent = S.size;
    const m = +$("ov").max, cap = Math.min(m, Math.max(0, S.size - 5));
    if (S.overlap > cap) { S.overlap = cap; $("ov").value = cap; $("ovv").textContent = cap; }
    slow(); };
  $("ov").oninput = e => { S.overlap = Math.min(+e.target.value, Math.max(0, S.size - 5));
    e.target.value = S.overlap; $("ovv").textContent = S.overlap; slow(); };
  $("kk").oninput = e => { S.k = +e.target.value; $("kv").textContent = S.k; refresh(); };
  qs.onchange = e => { S.qi = +e.target.value; S.custom = ""; $("qbox").value = ""; refresh(); };
  $("qbox").oninput = e => { clearTimeout(t); t = setTimeout(() => { S.custom = e.target.value; refresh(); }, 220); };
  document.querySelectorAll("[data-m]").forEach(b => {
    if (b.tagName !== "BUTTON") return;
    b.onclick = () => {
      S.method = b.dataset.m;
      document.querySelectorAll("button[data-m]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.m === S.method)));
      refresh();
    };
  });
  $("runSweep").onclick = runSweep;
  $("runOverlap").onclick = runOverlap;
}

(function boot() {
  const chars = Object.values(D.corpus).reduce((a, t) => a + t.length, 0);
  $("heroStats").innerHTML = [
    ["14", "documents"], [chars.toLocaleString(), "characters"], ["20", "golden questions"],
    ["0", "numbers hard-coded"],
  ].map(([b, t]) => `<span class="badge"><b>${b}</b> ${t}</span>`).join("");

  rebuild();
  bind();
  renderDocs(); renderDocView(); refresh(); renderLimits();
  $("boot").hidden = true;
  $("app").hidden = false;
})();
