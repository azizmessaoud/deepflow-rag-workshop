/* Student-facing session flow, warm-up, and learning resources. */
window.HUB = {

/* 90 minutes, online. Each block names the slides on screen, the lab page people
   should be on, and the stations that should be open. The must-leave skill is
   diagnosis: retrieval failure or generation failure, with evidence. If the
   session runs late, cut in this order: Station 3 shrinks to one run per team
   (the rest stays open until midnight), then Station 5 becomes homework.
   Stations 1 and 4 are never cut. */
run: [
  { id: "welcome", t: "0:00", m: 6, page: "start", open: [], slides: [1, 2, 3, 4, 5, 6],
    title: "Welcome, join the Live Lab, teams and roles",
    you: "Team draft: pick a silly team name in 60 seconds, then join the Live Lab with your name and that team. Roles, how we talk, tonight's games.",
  },
  { id: "wall", t: "0:06", m: 4, page: "wall", open: [], slides: [7],
    title: "Question wall and check-in",
    you: "Post one question about RAG. Answer the 5-question check-in. Not graded.",
  },
  { id: "idea", t: "0:10", m: 6, page: "learn", open: [], slides: [8, 9, 10, 11, 12],
    title: "How a model reads: tokens, context window, hallucination",
    you: "Quick game, token race: paste the same question in English, French, Derja and Arabic into the Tokenizer. First correct four counts in chat wins a point.",
  },
  { id: "see", t: "0:16", m: 6, page: "learn", open: [], slides: [13, 14, 15, 16, 17],
    title: "How a model finds meaning, and the RAG pipeline",
    you: "Quick game, treasure hunt: in the Projector, find the weirdest neighbour of a word and post it in chat. Then the pipeline on the Learn page.",
  },
  { id: "sim", t: "0:22", m: 8, page: "learn", open: [], slides: [18],
    title: "The simulator, together: one question, hit or miss?",
    you: "Open the simulator on the Learn page. We run one question together: read what came back, then say whether the right chunk is there.",
  },
  { id: "b1", t: "0:30", m: 20, page: "learn", open: [], slides: [19, 20],
    title: "Breakout 1: three questions in the simulator, bet first",
    you: "Team room. Driver shares the simulator and writes the team's bet (hit or miss) before every run. Teams with a coder and a working key may continue in the Team Notebook from the Kit page.",
  },
  { id: "diag", t: "0:50", m: 8, page: "lab", open: [1], slides: [21, 22, 25],
    title: "Back in main: retrieval failure or generation failure? (Station 1)",
    you: "Share your three results. Learn the four checks. Then Station 1: for each card, was the needed fact in the retrieved chunks? No: retrieval failure. Yes: generation failure. Point to the evidence.",
  },
  { id: "b2", t: "0:58", m: 15, page: "lab", open: [1, 2, 3], slides: [23, 24],
    title: "Breakout 2: metrics by hand, then the tuning tournament (Stations 2 and 3)",
    you: "Station 2 first: compute Hit@3, Recall@3, Precision@3 and MRR yourselves. Then Station 3: four knobs, one change per run, write your bet before every run.",
  },
  { id: "hunt", t: "1:13", m: 7, page: "lab", open: [1, 2, 3, 4], slides: [26],
    title: "Hallucination hunt (Station 4)",
    you: "One source, four answers. Find the answer that says something the source doesn't, and quote the words that disprove it.",
  },
  { id: "gallery", t: "1:20", m: 6, page: "wall", open: [1, 2, 3, 4, 5], slides: [27, 28],
    title: "Drift (Station 5) and the gallery on the Wall",
    you: "Station 5 opens and stays open tonight. Read the findings: failure, fix, number. Ask one team a question.",
  },
  { id: "wallback", t: "1:26", m: 2, page: "wall", open: [1, 2, 3, 4, 5], slides: [29],
    title: "Back to the question wall",
    you: "Each Reporter answers one question on the Wall in one sentence.",
  },
  { id: "close", t: "1:28", m: 2, page: "wall", open: [1, 2, 3, 4, 5], slides: [30, 31, 32],
    title: "Closing round, awards, check-out, exit ticket",
    you: "One sentence in chat: one thing you learned or one thing you are still unsure about. Next: the Secure RAG Capstone, where you build an assistant that cites its sources and refuses to guess.",
  },
],

roles: [
  ["Driver", "Shares screen. The only one typing. Decides nothing alone."],
  ["Skeptic", "Asks “how do we know?” before every run. Writes the team's bet."],
  ["Reporter", "Posts the team's finding on the Wall: failure, fix, number."],
],
starters: [
  ["Mirror", "“So you're saying…”"],
  ["Summarize", "“What I'm hearing is…”"],
  ["Ask why", "“What made you expect that?”"],
  ["Disagree well", "“Can we test both?”"],
  ["Notice yourself", "“Wait, let me hear the rest.”"],
],
rules: ["Test before you argue.", "Everyone once before anyone twice.", "“I don't know” is a good answer, followed by a test."],

/* Same five questions at the start and the end. Not graded: it measures the session. */
check: [
  { q: "In RAG, what happens before the model writes its answer?",
    o: ["It retrieves the most relevant pieces of your documents", "It is fine-tuned on your documents", "It always searches the whole web", "Nothing: RAG is a longer prompt"] },
  { q: "The answer is wrong, and the chunk holding the right fact never came back. What failed?",
    o: ["Generation", "Retrieval", "The temperature setting", "The chatbot's memory"] },
  { q: "The only relevant chunk comes back at rank 2 of 3. What is Hit@3 for this question?",
    o: ["0.5", "0.33", "1", "2"] },
  { q: "The retrieved source says “24 hours”, the answer says “72 hours”. Which check catches it?",
    o: ["Context recall", "Context precision", "Hit@3", "Faithfulness"] },
  { q: "Why add keyword search (BM25) next to embeddings?",
    o: ["It makes training faster", "It finds exact codes and names like NET-503", "It replaces chunking", "It stops hallucinations by itself"] },
],

/* Pre-work warm-up, RAG QUEST round 1. Same pairs as the pre-work doc. */
quest: {
  concepts: ["Document", "Chunking", "Chunk", "Embedding", "Vector database", "Retrieval", "Generation", "Top-k", "Hallucination", "Hit@3"],
  defs: {
    A: "Cutting text into small pieces",
    B: "Finding the pieces closest to the question",
    C: "The text we trust, like a rules file",
    D: "The LLM writes the answer from the pieces it got",
    E: "A list of numbers that captures what a text means",
    F: "The answer contains something that is not in the sources",
    G: "A store that finds the nearest vectors fast",
    H: "One small piece of a document",
    I: "Did at least one relevant piece appear in the top 3? Yes = 1, no = 0",
    J: "How many pieces we keep, like the best 3",
  },
  forbidden: [
    ["RAG", "retrieval, generation, documents"],
    ["Embedding", "vector, numbers, meaning"],
    ["Chunking", "split, piece, cut"],
    ["Hallucination", "invent, wrong, lie"],
    ["Retrieval failure", "wrong, search, find"],
  ],
},

videos: [
  ["What is Retrieval-Augmented Generation (RAG)?", "IBM, about 6 min", "https://www.ibm.com/think/videos/rag", "Two problems with an LLM alone (old facts, no source), and how RAG fixes both."],
  ["Vector Databases Simply Explained", "AssemblyAI, about 5 min", "https://www.youtube.com/watch?v=dN0lsF2cvm4", "Text becomes numbers, and similar meanings land close together."],
],

resources: [
  ["Ragas metrics documentation", "https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/", "Exact definitions of faithfulness, response relevancy, context precision and recall."],
  ["LangChain: RAG From Scratch", "https://github.com/langchain-ai/rag-from-scratch", "Notebooks that build RAG step by step."],
  ["MLOps MENA Community", "https://mlopsmena.com/", "Free MLOps and AI learning in Arabic and English, including RAG evaluation and drift."],
  ["Google AI Studio", "https://aistudio.google.com/", "Free Gemini API key. One project per team: the limits are per project, not per key."],
  ["Gemini model deprecations", "https://ai.google.dev/gemini-api/docs/deprecations", "Check which model names still answer before the session."],
],

/* Questions students ask. Short, honest answers. */
faq: [
  ["Why not fine-tune the model instead?", "Fine-tuning changes how a model writes or behaves. RAG changes what it knows right now, and shows sources. Faculty rules change every semester, so RAG fits. Session 5 compares the two."],
  ["Models accept huge inputs now. Why not paste every PDF?", "For a few pages, do it. For a whole faculty: every question pays for every token, it gets slower, the key sentence is buried among the rest, and you get no sources. Retrieval still decides what the model reads."],
  ["How do I choose the chunk size?", "There is no universal number. Start near 300 words with a little overlap, write 20 real questions with the chunk that answers each, change one knob at a time, keep what raises recall. Station 3 is exactly this."],
  ["Does RAG stop hallucinations?", "It reduces them, it doesn't remove them. The model can still ignore, mix or misread a source. That is why faithfulness is measured, and why answers show their sources."],
  ["Why did more overlap make Recall@k go down in the simulator?", "Overlap creates near-duplicate chunks. Recall@k divides by all relevant chunks in the corpus, so the denominator can grow while the top k stays the same size. Hit@k answers a different yes/no question: did at least one relevant chunk appear in the top k?"],
  ["Cosine similarity or dot product?", "With normalised vectors they rank the same way. Use what your embedding model's documentation recommends; most models are meant for cosine."],
  ["Why keep BM25 when embeddings understand meaning?", "Embeddings blur exact strings they rarely saw: codes like NET-503, article numbers, names. BM25 matches them exactly. Hybrid search with RRF keeps both strengths."],
  ["Recall versus precision: which matters more?", "Recall first: a chunk that never comes back can't be used. Raising k raises recall and lowers precision. A reranker then restores precision by sorting the bigger list."],
  ["What is MRR, and why not just accuracy?", "MRR rewards finding the right chunk early: rank 1 scores 1, rank 2 scores 0.5, rank 4 scores 0.25. Position matters because the model reads only the top few."],
  ["Who checks faithfulness on thousands of answers?", "An LLM judge splits the answer into claims and checks each against the retrieved chunks (Ragas works this way). The judge can be wrong too, so compare it with human labels on a sample: that is the take-home."],
  ["Where do golden questions come from?", "Real questions people ask, each paired with the chunk that answers it. 20 to 50 to start. Ask classmates to write them, so they don't copy the document's wording."],
  ["Does it work in Arabic or Derja?", "Use a multilingual embedding model and test with real Derja questions. Expect more tokens per word, and keyword search missing spelling variants like waqtech and wa9tech."],
  ["Do I need a vector database?", "Not for a class project: a few thousand chunks fit in a NumPy array or FAISS in memory. You need one for persistence, metadata filters (year, faculty) and millions of chunks: Chroma, Qdrant or pgvector."],
  ["What about tables, scans and images in PDFs?", "Plain text extraction loses them. Use OCR for scans and a layout-aware parser for tables (Docling, Unstructured), then read a few pages by eye: bad parsing means silent bad retrieval."],
  ["Are my documents safe with an API?", "Your documents and questions are sent to the provider. Read its terms. For private data, run an open model locally or use a provider with a data agreement. Never put an API key in a notebook you share."],
  ["Can I use my Groq key from last session?", "Yes. In Colab add it as a secret named GROQ_API_KEY: the notebook uses Gemini if you have a key, Groq otherwise. On your laptop, groq_rag/ in the repo is last session's main.py plus retrieval, with the same .env and the same two packages."],
  ["What comes after basic RAG?", "Query rewriting, hybrid search and reranking first. Then corrective RAG (check retrieval quality, search again if poor), GraphRAG for multi-hop questions, and agentic RAG where a model decides when and where to search."],
],

transitions: [],
backups: [],
checklist: [],
};
