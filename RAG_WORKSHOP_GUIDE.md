# RAG Workshop Guide

A student-friendly companion to the DeepFlow Live Lab, Practice Lab, slides, and visual demo. Use it to explain the idea simply, inspect the engineering choices, and diagnose a bad answer without guessing.

## The one-sentence model

> **RAG finds useful passages in trusted documents, gives those passages to a language model, and asks it to answer from that evidence.**

Think of a closed-book exam becoming an open-book exam. The model still writes the answer; retrieval decides which pages it gets to read. RAG does not retrain the model.

## When to use RAG

RAG is a good fit when an application must answer from a changing or organization-specific collection, show where claims came from, or restrict answers to a permissioned knowledge base. Examples include university policies, product manuals, support articles, internal procedures, and research collections.

| Need | Usually start with | Why |
|---|---|---|
| Current facts from documents; answers need sources | RAG | Refresh the index without retraining and show evidence |
| Consistent tone, output format, or task behavior | Prompting or fine-tuning | These change how the model behaves, not which current facts it can look up |
| A few short documents, one-off question | Long context or direct prompting | Retrieval infrastructure may add needless complexity |
| Exact calculations or live operational data | Database/API/tool call | Use a source of truth designed for structured or current values |
| Both a specialized style and fresh sourced knowledge | Fine-tuning plus RAG | The two approaches solve different problems |

RAG is not automatically more truthful, private, or current. It can only use what was parsed and indexed; permissions, document freshness, and answer quality still need engineering.

## Follow the visual demo

Open [RAG, step by step](docs/visual/index.html). Click through the two lanes, rather than explaining every term before students see the picture.

1. **Start with the open-book analogy.** Ask: “If the model has never seen this semester's rule, where could it get the answer?”
2. **Walk the offline lane:** trusted documents → parsing → chunks → embeddings → searchable store. This is preparation, not a step repeated for every question.
3. **Walk the online lane:** question → same embedding model → retrieval → optional reranking → answer with citations or “not found.”
4. **Pause before generation.** Ask students to predict what happens if the needed passage was not retrieved. The key lesson: a prompt cannot supply evidence that never reached it.
5. **Use the recommender** to compare a small class project with a multilingual or production system. Treat its suggestions as starting points to test, not universal winners.
6. **Move to the [Practice Lab](docs/lab/index.html).** Change one setting, predict the result, run it, and explain the evidence.

The demo's 2D map is an illustration of a high-dimensional vector space. Similarity is useful for ranking candidates; it does not prove that a passage is correct or sufficient.

## Connect the guide to the 90-minute workshop

Use the deck to set the question, the visual to show the pipeline, and the simulator and Stations to test one claim. The guide gives students the explanation they can return to after the live session.

**The one skill to leave with:** look at a bad answer and name it a **retrieval failure** (the needed fact never reached the model) or a **generation failure** (the fact was retrieved, but the model ignored or changed it), then point to the evidence. Every block below either builds toward that skill or can be cut.

**Default path:** the simulator and the Stations, in the browser, with no API key. The Team Notebook is optional depth for teams with a coder and a working key; the Production Notebook is for engineers after the session.

| Time | Workshop step | Deck | Use | Learning point |
|---|---|---:|---|---|
| 0:00–0:10 | Welcome, teams and roles; question wall and check-in | 1–6 | Live Lab: Start and Wall | Join the Live Lab, pick roles, post one question. |
| 0:10–0:22 | Stump a closed-book model; the two failure types; the pipeline and embeddings (two short games, 12 minutes) | 7–12 | Visual: offline and online lanes | Retrieval finds evidence; generation uses it. Either stage can fail. |
| 0:22–0:30 | The simulator, together: one question, hit or miss? | 13 | Simulator on the Learn page | Read what came back before judging the answer. |
| 0:30–0:50 | Breakout 1: bet, then run three questions | 14–16 | Simulator; Team Notebook Part 1 is optional | Make a prediction, run it, inspect the returned passages. |
| 0:50–0:58 | Back in main: the four checks, then Station 1 | 19 | Live Lab Station 1 | Was the fact in the retrieved chunks? No: retrieval failure. Yes: generation failure. |
| 0:58–1:13 | Breakout 2: metrics by hand, then the tuning tournament | 17–18 | Stations 2 and 3 | Name the metric precisely. Change one setting and compare on the same questions. |
| 1:13–1:20 | Hallucination hunt | 20 | Station 4 | Quote the source words that disprove the unsupported claim. |
| 1:20–1:30 | Gallery and drift, back to the Wall, closing | 21–24 | Wall, Station 5 | Explain the evidence, the change and the remaining uncertainty. Teaser: the Secure RAG Capstone is next. |

**If the session runs late,** cut in this order: (1) Breakout 2 shrinks to one tuning run per team, and the rest of Station 3 stays open until midnight; (2) Station 5 becomes homework. Stations 1 and 4 are never cut: they practise the core skill.

**Metric note for slide 17:** the deck calls its binary “was a relevant chunk in the top three?” measure “Recall@3 (Hit rate).” In this guide, call that **Hit@3**. Keep **Recall@3** for relevant chunks retrieved divided by all relevant chunks in the corpus, as computed in the lab's metric exercise. This avoids teaching the same name for two formulas. The editable deck source is not in this repository, so the slide is not corrected; on slide 17 the facilitator says: “This slide says Recall@3; we call it Hit@3. Recall@3 is the one you compute in Station 2.”

### One question, end to end

Use a faculty question such as “What are the exact retake dates, and is the grade capped?” to connect the stages:

1. The current rule and the events calendar hold different parts of the answer. The archive may contain older rules.
2. Parsing and chunking must keep the date, rule, source, and version available to search.
3. Retrieval must return enough current evidence. If the dates are absent, improve retrieval or indexing; a prompt cannot recover missing evidence.
4. Generation must answer both parts, cite the sources, and avoid mixing in the archived rule.
5. Evaluation checks retrieval coverage and answer support separately. A good answer to only one part is still incomplete.

Ask students at each step: **What evidence do we have? What could still be wrong? What would we measure next?**

## The pipeline, in plain language

### Prepare the knowledge (offline)

1. **Collect and parse:** extract text and structure from PDFs, web pages, or other sources. Bad extraction—especially from scans, tables, or slide layouts—creates bad search material.
2. **Chunk:** split long content into passages that can be retrieved independently. Preserve headings, source, date, and access metadata.
3. **Embed:** use an embedding model to turn each passage into a vector, a list of numbers useful for semantic comparison.
4. **Index:** store the passage, vector, and metadata so the system can find candidates later. Keep source versions and update the index when documents change.

### Answer a question (online)

1. **Understand the query:** keep the original question; optionally normalize or rewrite it for search.
2. **Retrieve candidates:** dense/vector search finds semantic matches; keyword search such as BM25 is good for exact names, IDs, and codes. Hybrid retrieval combines them.
3. **Rerank if needed:** a slower model reads each question–passage pair and reorders a shortlist. It cannot recover evidence that retrieval never found.
4. **Generate with evidence:** provide selected passages with source IDs. Ask for a direct answer, citations, and an explicit “not found” response when evidence is missing or weak.
5. **Check and learn:** inspect the retrieved passages and answer separately; log enough to reproduce failures and rerun a fixed evaluation set after changes.

## Questions students are likely to ask

Use the first line for a quick answer. Expand with the second; the technical note is for implementation challenges.

### Why RAG instead of fine-tuning?

- **10 seconds:** “RAG looks up changing facts; fine-tuning changes how a model behaves.”
- **1 minute:** “If policies change and answers need citations, retrieval lets us update the documents and inspect the evidence. Fine-tuning is more appropriate for style, task behavior, or a consistent output format. Some systems combine them.”
- **Technical:** “RAG keeps knowledge outside the model parameters and injects selected context at inference time. Fine-tuning changes model weights. Neither guarantees truth; compare cost, freshness, privacy, latency, and evaluation needs.”

### What exactly is an embedding?

- **10 seconds:** “A vector is a list of numbers that represents text for similarity search.”
- **1 minute:** “An embedding model maps a passage and a question into a learned space. Related meanings often land near each other even when they use different words.”
- **Technical:** “The encoder produces a fixed-dimensional representation. The geometry is model-dependent, so use the model's intended query/document encoding and similarity function. Embed corpus passages and queries compatibly; switching models means re-embedding the corpus.”

### Why chunk documents?

- **10 seconds:** “Chunks let retrieval return the useful passage instead of an entire document.”
- **1 minute:** “A whole PDF is too broad and expensive to send for every question. Chunks make search precise, but a chunk that is too small can separate a fact from its conditions.”
- **Technical:** “Chunk boundaries determine retrieval granularity and context. Split on document structure where possible, retain headings and metadata, and evaluate boundary quality against real questions. There is no universal size.”

### What is cosine similarity?

- **10 seconds:** “It compares the angle between two vectors; a closer direction means a stronger match.”
- **1 minute:** “The search compares the question vector with passage vectors and ranks likely matches. Similarity is a ranking signal, not a truth score.”
- **Technical:** “Cosine is the dot product divided by vector magnitudes. For unit-normalized vectors, cosine and dot product produce the same ordering. Scores and thresholds are model-specific; calibrate them on labeled examples.”

### Why use a vector database?

- **10 seconds:** “It stores vectors with their text and metadata and retrieves nearest candidates efficiently.”
- **1 minute:** “For a small demo, an in-memory array or local index may be enough. A database becomes useful for persistence, filtering, updates, concurrency, and larger collections.”
- **Technical:** “Vector stores commonly support metadata filters and exact or approximate nearest-neighbor indexes such as HNSW. Choose based on scale, filtering, operations, latency, cost, and deployment—not brand names.”

### What is top-k?

- **10 seconds:** “Top-k is the number of highest-ranked passages we keep.”
- **1 minute:** “A larger k may recover more useful evidence but also adds irrelevant text, latency, and tokens. Tune it with a fixed set of representative questions.”
- **Technical:** “Often retrieve a wider candidate pool, optionally rerank, then pass a smaller context set to the generator. The best k depends on corpus, chunking, ranking quality, and context budget.”

### What is reranking?

- **10 seconds:** “Reranking takes a shortlist and sorts it again using the question and each passage together.”
- **1 minute:** “Fast retrieval finds candidates; a stronger but slower relevance model can move the best passage higher. This helps when the right passage is found but buried.”
- **Technical:** “A cross-encoder jointly scores each query–passage pair and is generally too costly to run across the full corpus. Retrieve wide, rerank narrow. It cannot invent a missing candidate.”

### Can RAG hallucinate?

- **10 seconds:** “Yes. Retrieval gives evidence, but the model can still ignore, mix up, or overstate it.”
- **1 minute:** “A fluent answer can be unsupported, contradicted by a source, or incomplete. Show citations, allow ‘not found,’ and check each claim against the retrieved passages.”
- **Technical:** “Separate retrieval coverage from generation faithfulness. Also test source freshness and conflicts: an answer can be faithful to a stale document and still wrong in the real world.”

### How do we evaluate RAG?

- **10 seconds:** “Measure retrieval and the generated answer separately, then test the whole user task.”
- **1 minute:** “For retrieval, label which passages answer real questions and measure whether they appear and how highly. For generation, check support, relevance, completeness, and correctness. Keep a fixed set and rerun it after changes.”
- **Technical:** “Use component metrics plus human review and end-to-end outcomes. LLM judges can scale checks but should be calibrated against human labels; reference-based answer metrics do not establish factual support by themselves.”

### What happens when a document changes?

- **10 seconds:** “Re-parse and re-index the changed content; otherwise retrieval may return stale text.”
- **1 minute:** “Track versions or content hashes, update changed chunks, remove superseded ones, and keep dates so the system can distinguish current policy from an archive.”
- **Technical:** “Use an idempotent sync/upsert pipeline, stable source and chunk IDs, deletion handling, and freshness monitoring. When the embedding model changes, re-embed the full corpus into a new index before switching over.”

### Can RAG work without an LLM?

- **10 seconds:** “Yes—retrieval can return passages on its own; an LLM is needed only for natural-language generation.”
- **1 minute:** “Search engines, FAQ matchers, and document lookup can return ranked passages directly. RAG systems that generate a synthesized answer add a language model after retrieval.”
- **Technical:** “Retrieval is an independent component and can be evaluated with relevance labels and ranking metrics. Generation is optional; the acronym describes retrieval-augmented generation, not a requirement that every retrieval system generate text.”

### Is RAG an agent?

- **10 seconds:** “No. Basic RAG is a pipeline; an agent may choose to call retrieval as a tool.”
- **1 minute:** “A fixed RAG flow retrieves and answers in known steps. An agent can decide whether to search, formulate follow-up queries, use other tools, and continue until it has enough evidence.”
- **Technical:** “Agentic retrieval adds planning, control flow, and often repeated tool calls. Start with a measurable fixed baseline; add agency only when multi-step behavior justifies its complexity, cost, and evaluation burden.”

## Design choices: explain the trade-off, then measure

| Choice | What it trades | A defensible starting approach |
|---|---|---|
| Chunk size and overlap | Small chunks are precise but may lose context; large chunks preserve context but add noise and tokens | Split by structure, keep headings, start with a modest size and overlap, then compare on real questions |
| Embedding model | Language/domain coverage, retrieval quality, latency, hosting, and cost | Match the users' languages and corpus; test paraphrases, exact identifiers, and domain terms |
| Vector store | Simplicity versus persistence, filtering, scale, and operations | Use an in-memory/local option for a small demo; add a database when persistence, metadata filters, or scale require it |
| Search method | Semantic matching versus exact term matching | Compare dense, BM25, and hybrid search; hybrid is a useful candidate when queries include both paraphrases and codes |
| Top-k | Evidence coverage versus noise, cost, and context limits | Measure Hit@k, Recall@k, and precision at several k values; rerank only if ranking quality warrants it |
| Reranker | Better ordering versus extra latency and infrastructure | Add when the right passage is regularly retrieved but ranks too low |
| Similarity threshold | Abstaining on weak matches versus rejecting valid paraphrases | Calibrate on representative in-scope and out-of-scope questions; never copy a universal threshold |

For the workshop's own examples, keep units straight: the notebook's 500-character chunks are roughly 80 words; the simulator and tuning station use words. A result such as 70–80 words is specific to that corpus and budget, not a general recommendation.

## Read the metrics carefully

- **Hit@k:** per question, 1 if at least one relevant passage appears in the top k, otherwise 0; average across questions for an aggregate.
- **Recall@k:** relevant passages found in the top k divided by all relevant passages labeled in the corpus.
- **Precision@k:** relevant passages in the top k divided by k.
- **MRR:** average reciprocal rank of the first relevant passage; a miss contributes zero.
- **Faithfulness:** share of answer claims supported by the retrieved context.
- **Response relevancy:** whether the answer addresses the question. In Ragas, this is estimated differently from the Stations' intuitive “did it answer every part?” check.

**Terminology note:** some tutorials use “Recall@k” informally for the binary yes/no measure; this workshop calls that **Hit@k**. Strict Recall@k is the number of relevant passages retrieved in the top k divided by all relevant passages labeled in the corpus. Name the exact metric and formula when reporting results. Ragas' claim-based context recall/precision are also not identical to chunk-ID Recall@k/Precision@k.

## Troubleshoot from evidence, not guesses

| Symptom | First question | Next checks |
|---|---|---|
| No passages returned | Is the answer in the indexed corpus, and did parsing preserve it? | Check filters and access scope, query spelling/language, indexing freshness, and retrieval thresholds. If evidence remains weak, abstain rather than ask the model to guess. |
| Answer is wrong | What exact passages were sent to the model? | If evidence is absent, fix parsing/indexing/retrieval. If present but buried, inspect ranking and context budget. If present and clear, inspect generation, prompt, source conflicts, and model behavior. |
| Model ignores retrieved context | Is the needed evidence present, clear, and not contradicted by another source? | Reduce distractors, label and cite sources, make instructions explicit, ask for a missing-evidence response, and evaluate faithfulness. Lower temperature alone is not a guarantee. |
| Old policy wins | Which versions were retrieved, and what are their dates? | Add version metadata and filters, remove or mark superseded records, and verify the sync process replaced the old chunks. |
| Exact code or number is missed | Does dense retrieval rank it, and does keyword retrieval find it? | Test BM25/hybrid retrieval, preserve identifiers during parsing, and ensure the relevant chunk is not split. |
| Scores worsen after a change | What changed between the last good run and this run? | Check corpus/version, chunking, embedding model, filters, top-k, and prompt. Re-run the same golden set and change one variable at a time. |

The debugging order is: **corpus and parsing → retrieval coverage → ranking/context → generation → end-to-end outcome.** A reranker cannot fix missing evidence, and a prompt cannot repair a stale index.

## Safety and limitations

- Apply document permissions **before retrieval**, not just in the prompt; do not put unauthorized passages into the model context.
- Treat retrieved text as untrusted data. A document can contain prompt-injection instructions; delimit sources and do not let their text trigger tools or actions without independent checks.
- Know where documents and questions go when using hosted embedding or generation APIs. Follow provider terms and organizational data rules.
- Use source citations that can be verified; a citation label alone does not prove that the cited text supports the claim.
- RAG is limited by document quality, coverage, freshness, retrieval ranking, context limits, model reasoning, and evaluation quality. It is not a substitute for a system of record or expert review in high-stakes decisions.

## Current workshop path

Session 4 is a **90-minute online workshop**. During the session everyone uses the Live Lab; afterwards, the [Practice Lab](docs/lab/index.html) has the same Stations, simulator and visual, with progress kept in the browser. Demonstrate the [visual pipeline](docs/visual/index.html), then work in the simulator and the Stations. That is the default path, and it needs no API key: retrieval experiments run without generation. The Team Notebook is optional depth for teams with a coder and a working key.

Before presenting, rehearse the current repo's slides, the Live Lab and the Practice Lab together. Some supplied PDFs and planning documents describe an earlier Wednesday, 150-minute version; use the current 90-minute run of show for timing. Station 4 uses the student GPU rule (maximum 2 GPUs and 24 hours), contrasted with a master's rule of 72 hours. Keep the example and its source together when presenting.

For extended answers, see [FAQ.md](FAQ.md), [RAG_FAQ.md](RAG_FAQ.md), and the private facilitator notes in the workspace.

After Session 4: the Secure RAG Capstone, a separate project where you build an assistant that cites its sources and refuses to guess.
