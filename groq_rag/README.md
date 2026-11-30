# Session 4 on your laptop: RAG with Groq

**Last session** (Hamza's [groq_llm_demo](https://github.com/Hamzazighni25/groq_llm_demo)) you sent a prompt to `openai/gpt-oss-20b` on Groq and it answered **from memory**.
**This session** we give it the right pages first. Same Groq key, same `.env`, same two packages. Nothing new to install.

```
question → find the right chunks in 14 faculty documents (BM25) → send them with the question to Groq → answer + [S1] sources
```

## Setup (if you did Session 3, you already have all of this)

```bash
python -m venv venv
venv\Scripts\activate          # Windows
source venv/bin/activate       # macOS / Linux
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and paste your Groq key from [console.groq.com/keys](https://console.groq.com/keys). `.env` never goes to GitHub.

## 1. Ask questions with sources

```bash
python rag_demo.py
```

Try: `When is the retake session?` · `What does NET-503 mean?` · `What is the official color of the faculty?` (not in the documents: it should say so).

No key yet? `python rag_demo.py --no-llm` shows retrieval only.

## 2. Score it, one change per run

```bash
python evaluate.py
python evaluate.py --chunk 40 --why "smaller chunks keep the question words next to the answer"
python evaluate.py --k 5 --why "more chunks, more chances to include the answer"
python evaluate.py --judge          # + answers and a YES/NO faithfulness judge (uses Groq)
```

Every run is saved in `runs.csv` with your reason. Say each result the same way: *we changed Z, the score went from X to Y, because…*

What you'll see with BM25 on these documents (overlap 10, k 3):

| Chunk size | Hit@3 | Recall@3 | MRR |
|---|---|---|---|
| 40 words | 87% | 0.70 | 0.79 |
| 80 words | 93% | 0.87 | 0.82 |
| 200 words | 100% | 0.97 | 0.93 |

Bigger looks better here, because nothing limits how much text you send. In Station 3 you get a 250-word budget per question, and the trade-off appears. That budget is the real world: tokens cost money and time.

## What each file does

| File | Step |
|---|---|
| `docs/*.txt` | The 14 documents of the Faculty of Digital Sciences (same as the Live Lab, Practice Lab and Team Notebook) |
| `rag_demo.py` | Load → chunk → BM25 index → retrieve → Groq answers with sources |
| `evaluate.py` | Hit@k, Recall@k, MRR on 15 practice questions; optional LLM judge |
| `questions.json` | Practice questions with the evidence that answers each |

## Windows SSL error?

If you see `CERTIFICATE_VERIFY_FAILED`, don't switch off certificate checks (`verify=False`): it lets anyone between you and the server read your key. Run `pip install pip-system-certs` once; Python then trusts the same certificates as Windows.

## Next steps

- Add meaning-based search: the Team Notebook uses `all-MiniLM-L6-v2` embeddings and hybrid search.
- Try your own PDFs: put `.txt` files in `docs/` and write 10 questions in `questions.json`.
