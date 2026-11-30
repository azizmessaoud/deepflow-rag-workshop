# DeepFlow RAG Workshop

The words we use for GenAI Session 4: a 90-minute online workshop where student teams build, test and break a RAG assistant, and learn to tell where a bad answer went wrong.

## Where students work

**Live Lab**:
The shared lab used during the session, with the join form, the five **Stations**, the live leaderboard and the Wall.
_Avoid_: the lab, lab artifact, live page

**Practice Lab**:
The public copy of the **Stations**, simulator and visual that anyone can open at any time. Progress is kept only in the student's own browser.
_Avoid_: the lab, docs lab, practice page

**Station**:
One of the five numbered exercises in the **Live Lab** and **Practice Lab**, each practising one skill.
_Avoid_: exercise, game, level

**Team Notebook**:
The beginner Colab notebook a team's Driver may run during Breakout 1. It is optional depth; the simulator and **Stations** are the default path.
_Avoid_: the notebook, Colab

**Production Notebook**:
The engineers-only notebook that rebuilds the pipeline with production tools and metrics.
_Avoid_: Production lab, advanced lab

## Diagnosing a bad answer

**Retrieval failure**:
A bad answer where the passage holding the needed fact never reached the model.
_Avoid_: search bug, missing context

**Generation failure**:
A bad answer where the needed passage was retrieved, but the model ignored, mixed up or overstated it.
_Avoid_: model bug, hallucination (too broad)

## Retrieval metrics

**Hit@k**:
Per question, 1 if at least one relevant passage appears in the top k, otherwise 0.
_Avoid_: Recall@k (for this yes/no measure), hit rate

**Recall@k**:
Relevant passages found in the top k divided by all relevant passages labelled in the corpus.
_Avoid_: hit rate, coverage
