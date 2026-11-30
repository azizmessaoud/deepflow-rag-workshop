<p align="center"><img src="assets/deepflow-logo.png" width="90" alt="DeepFlow logo"></p>

# DeepFlow RAG Workshop · GenAI Session 4

**RAG & Evaluation: build, test and break a RAG assistant.** Saturday 5 December 2026, online. Led by Aziz Messaoud, DeepFlow AI club x Pie & AI. Follows Session 3, [Understanding LLMs](https://github.com/Hamzazighni25/groq_llm_demo) by Hamza Zighni.

Every AI engineering idea in this workshop comes with one moment from real life and a tool you can open in your browser. No install needed for the tools. Engineers go deeper in the notebooks.

**The one skill to leave with:** look at a bad answer and say whether it is a **retrieval failure** (the needed fact never came back) or a **generation failure** (the fact came back and the model ignored or changed it), and point to the evidence.

**Default path:** the simulator and the five Stations, in the browser, no key needed. The Team Notebook is optional depth for teams with a coder and a working API key.

<p align="center"><img src="assets/rag-step-by-step.gif" width="760" alt="The RAG pipeline building itself step by step"></p>

## Start here

| What | Link | Who |
|---|---|---|
| **Live Lab**: join, 5 Stations, live leaderboard, Wall | [DeepFlow RAG Live Lab](https://claude.ai/artifact/JiQciQRTrakw7P5kJwn3BB) | everyone, during the session |
| Workshop guide: what RAG is, when to use it, pipeline, design trade-offs and troubleshooting | [RAG_WORKSHOP_GUIDE.md](RAG_WORKSHOP_GUIDE.md) | students and facilitators |
| **Practice Lab**: the same Stations, simulator and visual, progress kept in your browser | [docs/lab](https://azizmessaoud.github.io/deepflow-rag-workshop/lab/) | anyone, any time |
| RAG, step by step (pipeline + stack recommender) | [docs/visual](https://azizmessaoud.github.io/deepflow-rag-workshop/visual/) | everyone |
| RAG under the microscope (simulator) | [docs/simulator](https://azizmessaoud.github.io/deepflow-rag-workshop/simulator/) | everyone |
| Notebooks with their outputs | [site/notebooks](https://azizmessaoud.github.io/deepflow-rag-workshop/notebooks/) | everyone, to read before running |
| **Team Notebook** (optional depth) | [![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/azizmessaoud/deepflow-rag-workshop/blob/main/notebooks/RAG_Team_Notebook.ipynb) | a team with a coder and a working key |
| RAG on your laptop with Groq: Session 3's `main.py` plus retrieval and scoring, same `.env` key | [groq_rag/](groq_rag/) | anyone who did Session 3 |
| **Production Notebook** (LangChain, Qdrant, reranking, Ragas-style metrics) | [![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/azizmessaoud/deepflow-rag-workshop/blob/main/notebooks/RAG_Production_Lab.ipynb) | engineers |

## Try every concept yourself

| Concept | In one line | In real life | Try it |
|---|---|---|---|
| Token | The piece of text a model reads and you pay for | An SMS fits 160 Latin characters but 70 Arabic ones | [OpenAI Tokenizer](https://platform.openai.com/tokenizer): paste the same question in English, French, Derja and Arabic. Which costs most? |
| Context window | How many tokens fit in one request | The exam desk: only a few pages fit | Count the tokens of one page of your course notes in the tokenizer |
| Temperature | How adventurous the next-word pick is | Your phone keyboard's suggestions | [Google AI Studio](https://aistudio.google.com/): same question twice at temperature 0, twice at the maximum |
| Hallucination | Fluent text the sources don't support | The friend who is always sure | Station 4: find the sentence that lies |
| Embedding | Numbers that place text on a map of meaning | GPS coordinates | [Embedding Projector](https://projector.tensorflow.org/): search `football`, read its neighbours, switch PCA to UMAP |
| Cosine similarity | How close two meanings point | "Because you liked…" on YouTube | Projector: compare the neighbours of `doctor` and `nurse` |
| Vector DB + BM25 | Search by meaning, and by exact words | Asking a friend vs WhatsApp search | Simulator: compare keyword, meaning and hybrid on the same question |
| Chunking | Cutting documents into pieces to search | Fiches de révision | Simulator: move chunk size from 15 to 60 words |
| Reranking | A second, careful sort of the shortlist | HR screens 200 CVs, interviews 3 | Production Notebook: rerank on vs off |
| Hit@k, Recall@k, precision, faithfulness, relevancy | Right page found? Near the top? Answer backed by it? Every part answered? | Is the règlement in your bag, and did you cite it? | Stations 1 and 2 |
| Drift | Quietly wrong over time | Last year's timetable still pinned in the group | Station 5 |

## Run the Team Notebook (optional)

Only needed if your team chose the notebook. Everyone else stays in the simulator and the Stations, which need no key.

1. Click **Open in Colab** above, then **File → Save a copy in Drive**.
2. Keep the default CPU runtime. This workshop needs no GPU.
3. Use the Groq key from Session 3 (secret name `GROQ_API_KEY`), or get a free Gemini API key in [Google AI Studio](https://aistudio.google.com/) (secret name `GEMINI_API_KEY`). **One key per team, each from its own project:** free-tier limits count per project, so twenty people on one key hit error 429 in minutes.
4. Key icon on the left → **Add new secret** → name it `GEMINI_API_KEY` or `GROQ_API_KEY` → paste the key → turn on **Notebook access**.
5. Run the cells in order. The model cell tries Gemini models first, then Groq's, and prints `model in use`. Google retires model names over time, so check the [deprecations page](https://ai.google.dev/gemini-api/docs/deprecations) if none answers.

Only the generation steps call the API. Chunking, retrieval, Hit@k and Recall@k run without it, so a quota error never blocks the lab.

## Questions

See [FAQ.md](FAQ.md) for workshop questions and [RAG_FAQ.md](RAG_FAQ.md) for a full RAG FAQ (concepts, chunking, embeddings, vector search, retrieval, reranking, generation, evaluation, hallucinations, security) with a troubleshooting guide. Topics include fine-tuning vs RAG, long context, chunk size, why overlap lowers recall, BM25, MRR, LLM judges, Arabic and Derja, privacy.

## The rule of the workshop

> Measure retrieval before you blame the model. One change per run, and say every result the same way: *we changed Z, the score went from X to Y, because…*

## How the site updates itself

Every push to `main` runs [.github/workflows/site.yml](.github/workflows/site.yml): it runs both notebooks top to bottom on a CPU machine, renders them with their outputs, builds the home page, the FAQ, the visual and the simulator, and publishes everything to GitHub Pages. You can also start it by hand: Actions tab → *Build and publish the workshop site* → Run workflow.

- Gemini cells use the repository secret `GEMINI_API_KEY` (Settings → Secrets and variables → Actions). Without it they print an error and everything else still runs.
- First time only: Settings → Pages → Source: **GitHub Actions**. The push scripts do this for you.

### First push, one command

Needs [Git](https://git-scm.com/) and the [GitHub CLI](https://cli.github.com/) (`gh auth login` once).

- Windows (PowerShell): `powershell -ExecutionPolicy Bypass -File scripts\push.ps1`
- macOS or Linux: `bash scripts/push.sh`

Run it signed in to GitHub as `azizmessaoud`: the links already point at `azizmessaoud/deepflow-rag-workshop`. The script creates that repository as a **public** repository, commits everything in this folder that `.gitignore` does not exclude, pushes, switches Pages to GitHub Actions, asks for an optional Gemini key to store as a secret, and starts the first build. The site appears at `https://azizmessaoud.github.io/deepflow-rag-workshop/` a few minutes later.

### Repository layout

```
notebooks/            Team Notebook and Production Notebook (no outputs, no keys)
groq_rag/             RAG on your laptop with Groq (Session 3's setup)
docs/lab/             Practice Lab (Stations, simulator, visual; no shared leaderboard)
docs/visual/          RAG, step by step (static page)
docs/simulator/       RAG under the microscope (static page)
scripts/build_site.py builds _site/ from the files above
scripts/push.*        first-time setup and push
.github/workflows/    the automatic build and publish
```

## Go further

- [Ragas metrics documentation](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/)
- [LangChain: RAG From Scratch](https://github.com/langchain-ai/rag-from-scratch)
- [MLOps MENA Community](https://mlopsmena.com/)

Take-home: notebook Part 6, the AI judge. Label 5 answers yourself, run a one-sentence judge, count how often it disagrees with you. Post your table on the Live Lab's Wall.

**Next:** the Secure RAG Capstone, where you build an assistant that cites its sources and refuses to guess.
