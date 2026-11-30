"""Build the static workshop site into _site/.

Pages:
  index.html               README, rendered, with cards to everything else
  visual/, simulator/      copied from docs/
  faq/index.html           FAQ.md + RAG_FAQ.md
  notebooks/<name>.html    each notebook, with outputs if the CI run executed it
  notebooks/<name>.ipynb   the notebook itself, for download

Run locally:  python scripts/build_site.py   (needs: pip install markdown nbconvert)
"""
import html
import json
import re
import shutil
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "_site"
EXECUTED = ROOT / "_executed"

CSS = """
:root{--bg:#0B183B;--card:#12275A;--line:#24407F;--ink:#F4F7FD;--muted:#9DB0D6;--orange:#FF9F40;--blue:#7FA6FF}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Inter,system-ui,sans-serif}
header{border-bottom:1px solid var(--line);background:linear-gradient(135deg,#05378E,#0B183B 75%)}
.wrap{max-width:1060px;margin:0 auto;padding:0 24px}
header .wrap{display:flex;align-items:center;gap:18px;padding-top:18px;padding-bottom:18px;flex-wrap:wrap}
header img{width:44px;height:44px;border-radius:10px}
header b{font-family:"Space Grotesk",system-ui,sans-serif;font-size:20px}
nav{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
nav a{color:var(--muted);text-decoration:none;padding:6px 12px;border-radius:8px;font-size:14px}
nav a:hover,nav a.on{background:var(--orange);color:#0B183B}
main{padding:28px 0 60px}
h1,h2,h3{font-family:"Space Grotesk",system-ui,sans-serif;line-height:1.2}
h1{font-size:36px}h2{font-size:26px;margin-top:40px;border-top:1px solid var(--line);padding-top:24px}h3{font-size:19px;margin-top:26px}
a{color:var(--blue)}
table{border-collapse:collapse;width:100%;margin:14px 0;font-size:14.5px;display:block;overflow-x:auto}
th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
th{background:var(--card)}
code{font-family:"JetBrains Mono",ui-monospace,monospace;background:#0A1733;padding:1px 5px;border-radius:5px;font-size:.92em}
pre{background:#0A1733;border:1px solid var(--line);border-radius:10px;padding:14px;overflow-x:auto}
pre code{background:none;padding:0}
blockquote{border-left:4px solid var(--orange);margin:16px 0;padding:6px 16px;background:rgba(255,159,64,.08)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:18px 0 8px}
.card{display:block;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;text-decoration:none;color:var(--ink)}
.card:hover{border-color:var(--orange)}
.card b{color:var(--orange);font-family:"Space Grotesk",system-ui,sans-serif;font-size:17px}
.card span{display:block;color:var(--muted);font-size:14px;margin-top:4px}
.toc{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px 18px;margin:16px 0}
footer{border-top:1px solid var(--line);color:var(--muted);font-size:13px;padding:18px 0}
iframe.nb{width:100%;height:85vh;border:1px solid var(--line);border-radius:12px;background:#fff}
"""

NAV = [("", "Home"), ("guide/", "Workshop guide"), ("lab/", "Practice Lab"), ("visual/", "RAG step by step"), ("simulator/", "Simulator"),
       ("notebooks/", "Notebooks"), ("faq/", "FAQ")]
LAB = "https://claude.ai/artifact/JiQciQRTrakw7P5kJwn3BB"


def page(title, body, depth, active):
    up = "../" * depth
    nav = "".join(f'<a href="{up}{href}" class="{"on" if href == active else ""}">{label}</a>' for href, label in NAV)
    nav += f'<a href="{LAB}">The lab ↗</a>'
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{html.escape(title)} · DeepFlow RAG</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;600&family=JetBrains+Mono&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>
<header><div class="wrap"><img src="{up}assets/deepflow-logo.png" alt="DeepFlow logo"><b>DeepFlow · RAG &amp; Evaluation</b><nav>{nav}</nav></div></header>
<main><div class="wrap">{body}</div></main>
<footer><div class="wrap">DeepFlow AI club · GenAI Session 4 · built automatically from the repository on every push</div></footer>
</body></html>"""


def md(text):
    return markdown.markdown(text, extensions=["tables", "fenced_code", "toc", "sane_lists"])


REPO = "https://github.com/azizmessaoud/deepflow-rag-workshop"


def site_links(text, depth=0):
    """README links point at github.io paths; inside the site, use relative ones.
    depth is how many folders below the site root the page lives."""
    up = "../" * depth
    text = re.sub(r"https://[\w-]+\.github\.io/deepflow-rag-workshop/", up, text)
    text = text.replace("](groq_rag/)", f"]({REPO}/tree/main/groq_rag)")
    text = text.replace("](.github/workflows/site.yml)", f"]({REPO}/blob/main/.github/workflows/site.yml)")
    return (text.replace("](FAQ.md)", f"]({up}faq/)").replace("](RAG_FAQ.md)", f"]({up}faq/#rag-faq-and-troubleshooting)")
            .replace("](RAG_WORKSHOP_GUIDE.md)", f"]({up}guide/)"))


def build_notebooks():
    out = SITE / "notebooks"
    out.mkdir(parents=True, exist_ok=True)
    try:
        from nbconvert import HTMLExporter
        exporter = HTMLExporter(template_name="lab")
    except Exception as exc:  # nbconvert missing: link the raw notebooks only
        print("nbconvert unavailable:", exc)
        exporter = None
    rows = []
    for nb in sorted((ROOT / "notebooks").glob("*.ipynb")):
        shutil.copy(nb, out / nb.name)
        src = EXECUTED / nb.name if (EXECUTED / nb.name).exists() else nb
        ran = src != nb
        if exporter:
            body, _ = exporter.from_filename(str(src))
            (out / f"{nb.stem}.html").write_text(body, encoding="utf-8")
        cells = json.loads(nb.read_text(encoding="utf-8"))["cells"]
        title = next(("".join(c["source"]).splitlines()[0].lstrip("# ") for c in cells if c["cell_type"] == "markdown"), nb.stem)
        rows.append((nb, title, ran))
    link = (lambda nb: f"{nb.stem}.html") if exporter else (lambda nb: nb.name)
    items = "".join(
        f'<a class="card" href="{link(nb)}"><b>{html.escape(title)}</b>'
        f'<span>{"With outputs from the latest automatic run" if ran else "Without outputs (not executed in this build)"} · '
        f'download <u>{nb.name}</u> below</span></a>' for nb, title, ran in rows)
    downloads = "".join(f'<li><a href="{nb.name}" download>{nb.name}</a></li>' for nb, _, _ in rows)
    body = f"""<h1>Notebooks</h1>
<p>Each notebook runs top to bottom on a CPU machine every time the repository changes, so you can read real outputs here before opening it yourself.
Cells that call Gemini need the repository's <code>GEMINI_API_KEY</code> secret; without it they show an error and every retrieval and metric cell still runs.</p>
<div class="cards">{items}</div>
<h2>Download or open in Colab</h2><ul>{downloads}</ul>
<p>Open in Colab from the <a href="../">home page</a> badges, then File → Save a copy in Drive.</p>"""
    groq = EXECUTED / "groq_eval.txt"
    if groq.exists():
        body += ("<h2>groq_rag/evaluate.py, latest automatic run</h2>"
                 "<p>BM25 retrieval on the 15 practice questions at three chunk sizes (no API key needed).</p>"
                 f"<pre><code>{html.escape(groq.read_text(encoding='utf-8'))}</code></pre>")
    (out / "index.html").write_text(page("Notebooks", body, 1, "notebooks/"), encoding="utf-8")


def main():
    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir()
    for name in ("visual", "simulator", "lab"):
        shutil.copytree(ROOT / "docs" / name, SITE / name)
    shutil.copytree(ROOT / "assets", SITE / "assets")

    readme = site_links((ROOT / "README.md").read_text(encoding="utf-8"))
    readme = re.sub(r"^<p align=\"center\"><img src=\"assets/deepflow-logo.png\"[^\n]*\n", "", readme)
    cards = f"""<div class="cards">
<a class="card" href="{LAB}"><b>Live Lab</b><span>During the session: join your team, live leaderboard, Wall</span></a>
<a class="card" href="guide/"><b>Workshop guide</b><span>What RAG is, when to use it, design trade-offs and troubleshooting</span></a>
<a class="card" href="lab/"><b>Practice Lab</b><span>The same 5 Stations, simulator and visual, any time. Progress stays in your browser</span></a>
<a class="card" href="visual/"><b>RAG, step by step</b><span>The pipeline in 14 steps + a stack picked for your project</span></a>
<a class="card" href="simulator/"><b>Simulator</b><span>Change chunk size and search method, watch retrieval</span></a>
<a class="card" href="notebooks/"><b>Notebooks</b><span>Read the outputs, then open them in Colab</span></a>
<a class="card" href="faq/"><b>FAQ</b><span>RAG questions, short and deep answers, troubleshooting</span></a>
</div>"""
    (SITE / "index.html").write_text(page("Home", cards + md(readme), 0, ""), encoding="utf-8")

    guide = (ROOT / "RAG_WORKSHOP_GUIDE.md").read_text(encoding="utf-8")
    guide = site_links(guide, 1)
    for source, target in (
        ("](docs/visual/index.html)", "](../visual/)"),
        ("](docs/lab/index.html)", "](../lab/)"),
    ):
        guide = guide.replace(source, target)
    (SITE / "guide").mkdir()
    (SITE / "guide" / "index.html").write_text(page("Workshop guide", md(guide), 1, "guide/"), encoding="utf-8")

    faq = (ROOT / "FAQ.md").read_text(encoding="utf-8") + "\n\n" + (ROOT / "RAG_FAQ.md").read_text(encoding="utf-8")
    (SITE / "faq").mkdir()
    (SITE / "faq" / "index.html").write_text(page("FAQ", md(site_links(faq, 1)), 1, "faq/"), encoding="utf-8")

    build_notebooks()
    (SITE / ".nojekyll").write_text("")
    print("site built:", sorted(str(p.relative_to(SITE)) for p in SITE.rglob("*.html")))


if __name__ == "__main__":
    main()
