/* ============================================================
   RAG engine — everything on this page is computed, not faked.
   BM25, TF-IDF, truncated SVD (LSA) and every metric run live
   in your browser over the 14 faculty documents.
   ============================================================ */
const STOP = new Set("a an and are as at be by for from has have i in is it its of on or that the to was were will with you your can do does not".split(" "));

function tokenize(text) {
  const out = [];
  const m = text.toLowerCase().match(/[a-z0-9]+(?:-[0-9]+)?/g) || [];
  for (const t of m) if (t.length > 1 && !STOP.has(t)) out.push(t);
  return out;
}

/* ---------- chunking: fixed word windows with overlap ---------- */
function chunkDoc(text, size, overlap) {
  const words = text.split(/\s+/).filter(Boolean);
  const step = Math.max(1, size - overlap);
  const out = [];
  for (let i = 0; i < words.length; i += step) {
    const piece = words.slice(i, i + size);
    if (piece.length) out.push({ text: piece.join(" "), start: i, end: Math.min(i + size, words.length) });
    if (i + size >= words.length) break;
  }
  return out;
}

function buildChunks(corpus, size, overlap) {
  const chunks = [];
  for (const name of Object.keys(corpus).sort()) {
    chunkDoc(corpus[name], size, overlap).forEach((p, j) => {
      chunks.push({ id: chunks.length, source: name, n: j, text: p.text,
                    start: p.start, end: p.end, tokens: tokenize(p.text) });
    });
  }
  return chunks;
}

/* ---------- sparse TF-IDF ---------- */
function buildIndex(chunks) {
  const df = new Map();
  for (const c of chunks) for (const t of new Set(c.tokens)) df.set(t, (df.get(t) || 0) + 1);
  const vocab = new Map();
  [...df.keys()].sort().forEach(t => vocab.set(t, vocab.size));
  const N = chunks.length;
  const idf = new Float64Array(vocab.size);
  for (const [t, i] of vocab) idf[i] = Math.log((1 + N) / (1 + df.get(t))) + 1;

  const rows = chunks.map(c => {
    const tf = new Map();
    for (const t of c.tokens) { const i = vocab.get(t); if (i !== undefined) tf.set(i, (tf.get(i) || 0) + 1); }
    const idxs = [], vals = [];
    let norm = 0;
    for (const [i, f] of tf) { const v = (1 + Math.log(f)) * idf[i]; idxs.push(i); vals.push(v); norm += v * v; }
    norm = Math.sqrt(norm) || 1;
    for (let k = 0; k < vals.length; k++) vals[k] /= norm;
    return { idxs: Int32Array.from(idxs), vals: Float64Array.from(vals) };
  });

  const lens = chunks.map(c => c.tokens.length);
  const avgdl = lens.reduce((a, b) => a + b, 0) / N;
  const postings = new Map();            // term -> [[chunkIdx, freq], ...]
  chunks.forEach((c, i) => {
    const tf = new Map();
    for (const t of c.tokens) tf.set(t, (tf.get(t) || 0) + 1);
    for (const [t, f] of tf) { if (!postings.has(t)) postings.set(t, []); postings.get(t).push([i, f]); }
  });
  return { vocab, idf, rows, df, N, lens, avgdl, postings };
}

/* ---------- BM25 ---------- */
function bm25(index, query, k1 = 1.5, b = 0.75) {
  const { N, df, lens, avgdl, postings } = index;
  const scores = new Float64Array(N);
  for (const t of new Set(tokenize(query))) {
    const post = postings.get(t);
    if (!post) continue;
    const n = df.get(t);
    const w = Math.log(1 + (N - n + 0.5) / (n + 0.5));
    for (const [i, f] of post) {
      scores[i] += w * (f * (k1 + 1)) / (f + k1 * (1 - b + b * lens[i] / avgdl));
    }
  }
  return scores;
}

/* ---------- truncated SVD (deterministic power iteration) ---------- */
function svd(index, dims = 24, iters = 12, seed = 7) {
  const { rows, vocab } = index;
  const m = vocab.size, n = rows.length;
  let rnd = seed;
  const nextr = () => { rnd = (1103515245 * rnd + 12345) % 2147483648; return rnd / 2147483648 - 0.5; };
  let V = new Float64Array(m * dims);
  for (let i = 0; i < V.length; i++) V[i] = nextr();

  const Y = new Float64Array(n * dims);
  for (let it = 0; it < iters; it++) {
    Y.fill(0);
    for (let i = 0; i < n; i++) {                        // Y = A V
      const { idxs, vals } = rows[i];
      for (let k = 0; k < idxs.length; k++) {
        const base = idxs[k] * dims, v = vals[k], yb = i * dims;
        for (let d = 0; d < dims; d++) Y[yb + d] += v * V[base + d];
      }
    }
    const Z = new Float64Array(m * dims);
    for (let i = 0; i < n; i++) {                        // Z = Aᵀ Y
      const { idxs, vals } = rows[i], yb = i * dims;
      for (let k = 0; k < idxs.length; k++) {
        const base = idxs[k] * dims, v = vals[k];
        for (let d = 0; d < dims; d++) Z[base + d] += v * Y[yb + d];
      }
    }
    for (let d = 0; d < dims; d++) {                     // Gram-Schmidt on columns
      for (let e = 0; e < d; e++) {
        let dot = 0;
        for (let j = 0; j < m; j++) dot += Z[j * dims + d] * Z[j * dims + e];
        for (let j = 0; j < m; j++) Z[j * dims + d] -= dot * Z[j * dims + e];
      }
      let nrm = 0;
      for (let j = 0; j < m; j++) nrm += Z[j * dims + d] ** 2;
      nrm = Math.sqrt(nrm) || 1;
      for (let j = 0; j < m; j++) Z[j * dims + d] /= nrm;
    }
    V = Z;
  }
  return { V, dims };
}

function projectSparse(row, model) {
  const { V, dims } = model;
  const out = new Float64Array(dims);
  for (let k = 0; k < row.idxs.length; k++) {
    const base = row.idxs[k] * dims, v = row.vals[k];
    for (let d = 0; d < dims; d++) out[d] += v * V[base + d];
  }
  let nrm = 0;
  for (let d = 0; d < dims; d++) nrm += out[d] * out[d];
  nrm = Math.sqrt(nrm) || 1;
  for (let d = 0; d < dims; d++) out[d] /= nrm;
  return out;
}

function queryVector(index, text) {
  const { vocab, idf } = index;
  const tf = new Map();
  for (const t of tokenize(text)) { const i = vocab.get(t); if (i !== undefined) tf.set(i, (tf.get(i) || 0) + 1); }
  const idxs = [], vals = [];
  let norm = 0;
  for (const [i, f] of tf) { const v = (1 + Math.log(f)) * idf[i]; idxs.push(i); vals.push(v); norm += v * v; }
  norm = Math.sqrt(norm) || 1;
  for (let k = 0; k < vals.length; k++) vals[k] /= norm;
  return { idxs: Int32Array.from(idxs), vals: Float64Array.from(vals) };
}

const cosine = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

/* ---------- reciprocal rank fusion ---------- */
function rrf(lists, k = 60) {
  const agg = new Map();
  for (const lst of lists) lst.forEach((id, r) => agg.set(id, (agg.get(id) || 0) + 1 / (k + r + 1)));
  return [...agg.entries()].sort((a, b) => b[1] - a[1]);
}

/* ---------- one search over a built world ---------- */
function search(world, query, method, k, pool = 20) {
  const { chunks, index, emb } = world;
  const bs = bm25(index, query);
  const kwAll = [...bs.keys()].sort((a, b) => bs[b] - bs[a]).filter(i => bs[i] > 0).slice(0, pool);
  const qv = projectSparse(queryVector(index, query), world.model);
  const sims = emb.map(e => cosine(qv, e));
  const seAll = [...sims.keys()].sort((a, b) => sims[b] - sims[a]).slice(0, pool);

  let ranked, scoreOf;
  if (method === "keyword") { ranked = kwAll; scoreOf = i => bs[i]; }
  else if (method === "semantic") { ranked = seAll; scoreOf = i => sims[i]; }
  else {
    const fused = rrf([kwAll, seAll]);
    ranked = fused.map(f => f[0]);
    const fm = new Map(fused);
    scoreOf = i => fm.get(i) || 0;
  }
  return {
    ranked: ranked.slice(0, k),
    rankedPool: ranked,
    rows: ranked.slice(0, k).map((i, r) => ({ rank: r + 1, id: i, chunk: chunks[i], score: scoreOf(i) })),
    qv, sims, bs, kwAll, seAll,
  };
}

/* ---------- relevance and metrics ---------- */
const flat = s => s.toLowerCase().replace(/\s+/g, " ");
const isRelevant = (text, evidence) => { const low = flat(text); return evidence.some(e => low.includes(flat(e))); };

function metrics(rankedIds, chunks, evidence, k) {
  const top = rankedIds.slice(0, k);
  const rel = top.map(i => isRelevant(chunks[i].text, evidence));
  const totalRel = chunks.reduce((a, c) => a + (isRelevant(c.text, evidence) ? 1 : 0), 0);
  const firstIdx = rel.findIndex(Boolean);
  const hitRanks = rel.map((x, i) => (x ? i + 1 : 0)).filter(Boolean);
  const nRel = rel.filter(Boolean).length;
  return {
    rel, totalRel, nRel,
    recall: totalRel ? nRel / totalRel : 0,
    hit: rel.some(Boolean) ? 1 : 0,
    precision: rel.length ? nRel / rel.length : 0,
    rr: firstIdx >= 0 ? 1 / (firstIdx + 1) : 0,
    firstRank: firstIdx >= 0 ? firstIdx + 1 : 0,
    ctxPrecision: hitRanks.length
      ? hitRanks.reduce((a, r) => a + rel.slice(0, r).filter(Boolean).length / r, 0) / hitRanks.length : 0,
    retrievedWords: top.reduce((a, i) => a + chunks[i].text.split(/\s+/).length, 0),
  };
}

/* ---------- build a whole world for one (size, overlap) ---------- */
function buildWorld(corpus, size, overlap, dims = 24) {
  const chunks = buildChunks(corpus, size, overlap);
  const index = buildIndex(chunks);
  const model = svd(index, Math.min(dims, Math.max(2, chunks.length - 1)));
  const emb = index.rows.map(r => projectSparse(r, model));
  return { chunks, index, model, emb, size, overlap };
}

function evaluateAll(world, questions, method, k) {
  const per = questions.map(q => {
    const res = search(world, q.question, method, k);
    const m = metrics(res.ranked, world.chunks, q.evidence, k);
    return { q, m, res };
  });
  const mean = f => per.reduce((a, p) => a + f(p.m), 0) / (per.length || 1);
  return {
    per,
    hit: mean(m => m.hit), recall: mean(m => m.recall), precision: mean(m => m.precision),
    mrr: mean(m => m.rr), ctxPrecision: mean(m => m.ctxPrecision),
    words: mean(m => m.retrievedWords),
  };
}
