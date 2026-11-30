"""Score your RAG: retrieval metrics on 15 practice questions, and an optional faithfulness judge.

    python evaluate.py                                   Hit@k, Recall@k, MRR (no API key needed)
    python evaluate.py --chunk 40 --why "smaller chunks keep the question words with the answer"
    python evaluate.py --judge                           + answers and a faithfulness check with Groq

One change per run. Every run is logged to runs.csv with your reason, so you can say:
"We changed Z, the score went from X to Y, because..."
"""
import argparse
import csv
import json
import re
from datetime import datetime
from pathlib import Path

from rag_demo import HERE, ask, build_index, build_messages, make_client, retrieve

norm = lambda s: re.sub(r"\s+", " ", s.lower())


def is_relevant(text, evidence):
    t = norm(text)
    return any(norm(e) in t for e in evidence)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunk", type=int, default=80)
    ap.add_argument("--overlap", type=int, default=15)
    ap.add_argument("--k", type=int, default=3)
    ap.add_argument("--why", default="", help="why you expect this change to help (written BEFORE running)")
    ap.add_argument("--judge", action="store_true", help="generate answers and check faithfulness with Groq")
    args = ap.parse_args()

    qs = json.loads((HERE / "questions.json").read_text(encoding="utf-8"))["dev"]
    index = build_index(args.chunk, args.overlap)
    rows = []
    for q in qs:
        all_rel = sum(is_relevant(c["text"], q["evidence"]) for c in index["chunks"])
        top = retrieve(index, q["question"], args.k)
        flags = [is_relevant(r["text"], q["evidence"]) for r in top]
        first = next((i + 1 for i, f in enumerate(flags) if f), None)
        rows.append({"id": q["id"], "hit": int(any(flags)), "recall": sum(flags) / all_rel if all_rel else 0.0,
                     "rr": 1 / first if first else 0.0, "q": q["question"]})

    print(f"\nchunk={args.chunk} words · overlap={args.overlap} · k={args.k} · {len(index['chunks'])} chunks\n")
    print(f"{'id':4} {'Hit@k':>5} {'Recall@k':>8} {'RR':>5}  question")
    for r in rows:
        print(f"{r['id']:4} {r['hit']:>3} {r['recall']:>6.2f} {r['rr']:>5.2f}  {r['q'][:62]}")
    n = len(rows)
    hit, rec, mrr = (sum(r[k] for r in rows) / n for k in ("hit", "recall", "rr"))
    print(f"\nHit@{args.k} {hit:.0%} · Recall@{args.k} {rec:.2f} · MRR {mrr:.2f}")
    print("Hit@k: did at least one relevant chunk come back? Recall@k: what fraction of all relevant corpus chunks came back?")

    log = HERE / "runs.csv"
    new = not log.exists()
    with log.open("a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["time", "chunk", "overlap", "k", "hit_at_k", "recall_at_k", "mrr", "why"])
        w.writerow([datetime.now().isoformat(timespec="seconds"), args.chunk, args.overlap, args.k,
                    round(hit, 3), round(rec, 3), round(mrr, 3), args.why])
    print(f"Logged to {log.name}.")

    if args.judge:
        client = make_client()
        print("\n=== Faithfulness check on 5 questions (an LLM judges an LLM: check it against your own reading) ===")
        for q in qs[:5]:
            top = retrieve(index, q["question"], args.k)
            answer, _ = ask(client, build_messages(q["question"], top))
            context = "\n".join(r["text"] for r in top)
            verdict, _ = ask(client, [{"role": "user", "content":
                "Answer only YES or NO: is every claim in the ANSWER supported by the CONTEXT?\n\n"
                f"CONTEXT:\n{context}\n\nANSWER:\n{answer}"}])
            print(f"\n{q['id']} {q['question']}\nANSWER: {answer.strip()[:300]}\nJUDGE faithful? {verdict.strip()[:20]}")


if __name__ == "__main__":
    main()
