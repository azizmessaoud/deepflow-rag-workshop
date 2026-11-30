# Questions people ask

Short, honest answers from the DeepFlow RAG & Evaluation workshop. Not here? Post it on the Live Lab's Wall.

### Why not fine-tune the model instead?

Fine-tuning changes how a model writes or behaves. RAG changes what it knows right now, and shows sources. Faculty rules change every semester, so RAG fits. Session 5 compares the two.

### Models accept huge inputs now. Why not paste every PDF?

For a few pages, do it. For a whole faculty: every question pays for every token, it gets slower, the key sentence is buried among the rest, and you get no sources. Retrieval still decides what the model reads.

### How do I choose the chunk size?

There is no universal number. Start near 300 words with a little overlap, write 20 real questions with the chunk that answers each, change one knob at a time, keep what raises recall. Station 3 is exactly this.

### Does RAG stop hallucinations?

It reduces them, it doesn't remove them. The model can still ignore, mix or misread a source. That is why faithfulness is measured, and why answers show their sources.

### Why did more overlap make recall go down in the simulator?

Overlap creates near-duplicate chunks. Recall@k divides the relevant chunks retrieved by all relevant chunks in the corpus, so its denominator can grow while the top k stays the same size. Hit@k answers a different yes/no question: did at least one relevant chunk appear in the top k? Read the formula before trusting a metric's trend.

### Cosine similarity or dot product?

With normalised vectors they rank the same way. Use what your embedding model's documentation recommends; most models are meant for cosine.

### Why keep BM25 when embeddings understand meaning?

Embeddings blur exact strings they rarely saw: codes like NET-503, article numbers, names. BM25 matches them exactly. Hybrid search with RRF keeps both strengths.

### Recall versus precision: which matters more?

Recall first: a chunk that never comes back can't be used. Raising k raises recall and lowers precision. A reranker then restores precision by sorting the bigger list.

### What is MRR, and why not just accuracy?

MRR rewards finding the right chunk early: rank 1 scores 1, rank 2 scores 0.5, rank 4 scores 0.25. Position matters because the model reads only the top few.

### Who checks faithfulness on thousands of answers?

An LLM judge splits the answer into claims and checks each against the retrieved chunks (Ragas works this way). The judge can be wrong too, so compare it with human labels on a sample: that is the take-home.

### Where do golden questions come from?

Real questions people ask, each paired with the chunk that answers it. 20 to 50 to start. Ask classmates to write them, so they don't copy the document's wording.

### Does it work in Arabic or Derja?

Use a multilingual embedding model and test with real Derja questions. Expect more tokens per word, and keyword search missing spelling variants like waqtech and wa9tech.

### Do I need a vector database?

Not for a class project: a few thousand chunks fit in a NumPy array or FAISS in memory. You need one for persistence, metadata filters (year, faculty) and millions of chunks: Chroma, Qdrant or pgvector.

### What about tables, scans and images in PDFs?

Plain text extraction loses them. Use OCR for scans and a layout-aware parser for tables (Docling, Unstructured), then read a few pages by eye: bad parsing means silent bad retrieval.

### Are my documents safe with an API?

Your documents and questions are sent to the provider. Read its terms. For private data, run an open model locally or use a provider with a data agreement. Never put an API key in a notebook you share.

### Can I use my Groq key from last session?

Yes. In Colab add it as a secret named GROQ_API_KEY: the notebook uses Gemini if you have a key, Groq otherwise. On your laptop, groq_rag/ in the repo is last session's main.py plus retrieval, with the same .env and the same two packages.

### What comes after basic RAG?

Query rewriting, hybrid search and reranking first. Then corrective RAG (check retrieval quality, search again if poor), GraphRAG for multi-hop questions, and agentic RAG where a model decides when and where to search.

