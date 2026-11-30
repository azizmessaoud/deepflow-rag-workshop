"""Session 4: last session's main.py, plus your documents.

Session 3 (groq_llm_demo): you sent a prompt to openai/gpt-oss-20b on Groq and it answered from memory.
Session 4 (this file):      we first FIND the right pages in 14 faculty documents, then the model answers from them.

Run:
    python rag_demo.py              ask questions, see the retrieved chunks, the answer and its sources
    python rag_demo.py --no-llm     retrieval only, no API key needed
    python rag_demo.py --chunk 40 --overlap 10 --k 5     try other settings

Same setup as Session 3: a virtual environment, `pip install -r requirements.txt`, and GROQ_API_KEY in a .env file.
"""
import argparse
import math
import os
import re
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent

# ---------------------------------------------------------------------------
# STEP 1 · Load the documents (the "open book")
# ---------------------------------------------------------------------------
def load_documents():
    docs = []
    for path in sorted((HERE / "docs").glob("*.txt")):
        docs.append({"source": path.name, "text": path.read_text(encoding="utf-8")})
    return docs


# ---------------------------------------------------------------------------
# STEP 2 · Chunk: cut each document into pieces of N words, with some overlap
# ---------------------------------------------------------------------------
def chunk_words(text, size=80, overlap=15):
    if size <= 0 or not 0 <= overlap < size:
        raise ValueError("need size > 0 and 0 <= overlap < size")
    words = text.split()
    chunks, start = [], 0
    while start < len(words):
        chunks.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
        start += size - overlap
    return chunks


# ---------------------------------------------------------------------------
# STEP 3 · Index with BM25 (keyword search). No extra install: it's 20 lines.
# ---------------------------------------------------------------------------
STOP = set("""a an and are as at be by can do does for from has have how i if in into is it its may of on or
our than that the their them then there these this to was we what when where which who will with you your""".split())


def tokenize(text):
    return [w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOP]


class BM25:
    def __init__(self, texts, k1=1.5, b=0.75):
        self.docs = [tokenize(t) for t in texts]
        self.k1, self.b = k1, b
        self.avg = sum(len(d) for d in self.docs) / max(1, len(self.docs))
        df = Counter(w for d in self.docs for w in set(d))
        n = len(self.docs)
        self.idf = {w: math.log(1 + (n - f + 0.5) / (f + 0.5)) for w, f in df.items()}
        self.tf = [Counter(d) for d in self.docs]

    def scores(self, query):
        q = tokenize(query)
        out = []
        for tf, d in zip(self.tf, self.docs):
            s = 0.0
            for w in q:
                if w in tf:
                    f = tf[w]
                    s += self.idf[w] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * len(d) / self.avg))
            out.append(s)
        return out


def build_index(chunk=80, overlap=15):
    chunks = []
    for doc in load_documents():
        for i, piece in enumerate(chunk_words(doc["text"], chunk, overlap)):
            chunks.append({"source": doc["source"], "part": i + 1, "text": piece})
    return {"chunks": chunks, "bm25": BM25([c["text"] for c in chunks]), "chunk": chunk, "overlap": overlap}


# ---------------------------------------------------------------------------
# STEP 4 · Retrieve the top-k chunks for a question
# ---------------------------------------------------------------------------
def retrieve(index, question, k=3):
    scores = index["bm25"].scores(question)
    best = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:k]
    return [{**index["chunks"][i], "score": round(scores[i], 2)} for i in best if scores[i] > 0]


# ---------------------------------------------------------------------------
# STEP 5 · Generate: same Groq call as Session 3, but the prompt carries the sources
# ---------------------------------------------------------------------------
SYSTEM = ("You answer questions about the Faculty of Digital Sciences using ONLY the sources given. "
          "Cite the source label, like [S1], after each fact. "
          "If the sources do not contain the answer, say: I could not find this in the documents.")

MODELS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b"]  # tried in order; check console.groq.com/docs/models


def build_messages(question, results):
    sources = "\n\n".join(f"[S{i}] ({r['source']}) {r['text']}" for i, r in enumerate(results, 1))
    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": f"SOURCES:\n{sources or '(no sources found)'}\n\nQUESTION: {question}"},
    ]


def make_client():
    from dotenv import load_dotenv
    from groq import Groq

    load_dotenv()
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise SystemExit("Missing GROQ_API_KEY in your .env file (same file as Session 3).")
    # Session 3 used verify=False for some Windows SSL errors. Don't: run `pip install pip-system-certs` instead.
    return Groq(api_key=api_key)


def ask(client, messages):
    last = None
    for model in MODELS:
        try:
            r = client.chat.completions.create(model=model, messages=messages, temperature=0)
            return r.choices[0].message.content, model
        except Exception as exc:  # model retired (404), rate limit (429), ...
            last = exc
    return f"[Groq error: no model answered] {last}", None


def answer_question(client, question, results):
    if not results:
        return "I could not find this in the documents.", None
    return ask(client, build_messages(question, results))


def main():
    ap = argparse.ArgumentParser(description="RAG over the faculty documents with Groq")
    ap.add_argument("--chunk", type=int, default=80, help="words per chunk")
    ap.add_argument("--overlap", type=int, default=15, help="words shared by consecutive chunks")
    ap.add_argument("--k", type=int, default=3, help="chunks sent to the model")
    ap.add_argument("--no-llm", action="store_true", help="retrieval only, no API key needed")
    args = ap.parse_args()

    index = build_index(args.chunk, args.overlap)
    print(f"Indexed {len(index['chunks'])} chunks from {len(load_documents())} documents "
          f"(chunk={args.chunk} words, overlap={args.overlap}, k={args.k}).")
    client = None

    while True:
        try:
            question = input("\nYour question (Enter to quit): ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not question:
            break
        results = retrieve(index, question, args.k)
        print("\n=== Retrieved chunks ===")
        for i, r in enumerate(results, 1):
            print(f"[S{i}] {r['source']} part {r['part']} · BM25 {r['score']}\n     {r['text'][:180]}...")
        if not results:
            print("\n=== Answer ===\nI could not find this in the documents.")
            continue
        if not args.no_llm:
            if client is None:
                client = make_client()
            answer, model = answer_question(client, question, results)
            print(f"\n=== Answer ({model}) ===\n{answer}")


if __name__ == "__main__":
    main()
