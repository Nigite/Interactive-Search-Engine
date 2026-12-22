# SiftLab

**SiftLab** is a lightweight, zero-dependency document search engine built from scratch in pure Python, HTML, CSS, and JavaScript. Designed around transparency, it pairs a responsive search interface with an interactive **Algorithm Lab** so you can inspect the exact hash buckets, prefix trie paths, edit-distance matrices, and TF-IDF math behind every query.

## Document:   
https://drive.google.com/drive/folders/1Dv6BoxBlOOc6rxEAJRLQ7Fp_7iCYlQmH?usp=sharing

---

## Highlights

* **Instant Search & Relevance Ranking:** Queries a 30-document Computer Science corpus (`2,855` words, `1,164` unique terms) using normalized **TF-IDF** with smoothed inverse document frequency, title-match boosting, contextual sliding-window snippets, and collapsible per-term score breakdowns.
* **Real-Time Trie Autocomplete:** Suggests frequency-ranked word completions as you type, supporting multi-word queries and full keyboard navigation (`↑`/`↓`, `Tab`/`Enter`, `Esc`, and `/` to focus).
* **Typo-Tolerant Autocorrect:** Automatically detects out-of-vocabulary terms using **Levenshtein edit distance** and surfaces a one-click *"Did you mean?"* correction banner with edit-distance badges.
* **Interactive Algorithm Lab:** Lets you inspect live `HashTable` load factors and collision chains, trace character-by-character `Trie` traversals, look up inverted index posting lists with token offsets, and visualize full **Levenshtein dynamic programming tables** with optimal edit paths highlighted.
* **Document Library & Live Test Suite:** Includes a category-filterable reader modal for all 30 source documents and an in-browser verification runner checked against `dataset/STANDARD_TEST_CASES.md`.

---

## Under the Hood

Every core data structure and ranking algorithm in `engine/` is implemented from scratch using only Python's standard library:

| Component | Module | Implementation & Complexity |
| :--- | :--- | :--- |
| **Hash Table** | `engine/hash_table.py` | Separate chaining with 64-bit **FNV-1a** hashing and automatic $2\times$ resizing at a `0.75` load factor ($O(1)$ average lookup/insert). |
| **Inverted Index** | `engine/inverted_index.py` | Maps normalized tokens to `Posting` lists storing document IDs, term frequencies, title counts, and exact token positions. |
| **Prefix Trie** | `engine/trie.py` | Character-edge prefix tree with iterative DFS completion gathering ($O(L)$ prefix traversal). |
| **Autocorrect** | `engine/autocorrect.py` | Rolling-row Wagner–Fischer **Levenshtein DP** in $O(\min(m, n))$ space with length-difference pruning (`\|len(a) - len(b)\| <= max_distance`). |
| **TF-IDF Ranker** | `engine/ranker.py` | Combines $\text{TF} \times \text{IDF}$ with a `+0.05 * idf` title bonus, retaining Top-$K$ documents via a binary **`MinHeap`** O(n \log k) and ordering ties via stable **`merge_sort`** O(n \log n). |
| **Tokenizer & Snippets** | `engine/tokenizer.py` | ASCII alphanumeric scanner and sliding-window excerpt generator centered on peak query-term density. |

---

## Quick Start

### 1. Clone and Launch

Requires **Python 3.10+** (no third-party packages needed):

```bash
git clone [https://github.com/Nigite/Interactive-Search-Engine.git](https://github.com/Nigite/Interactive-Search-Engine.git)
cd Interactive-Search-Engine
python app.py
```

`app.py` indexes `dataset/docs/` on startup, prints live corpus metrics in the terminal, and opens `http://127.0.0.1:8000` in your default browser.

### 2. CLI Options

```bash
python app.py --host 0.0.0.0 --port 8080 --no-browser
```

* `--host` — Interface to bind (defaults to `127.0.0.1` or the `HOST` environment variable).
* `--port` — Port to listen on (defaults to `8000` or the `PORT` environment variable).
* `--no-browser` — Starts the HTTP server without launching a browser tab.

### 3. Run the Test Suite

Execute all unit tests (data structures, tokenizer, DP matrix) and end-to-end standard benchmark cases:

```bash
python test.py
```

---

## JSON API Reference

`app.py` serves both the static frontend and a lightweight JSON API powered by `ThreadingHTTPServer`:

| Method & Route | Parameters | Response |
| :--- | :--- | :--- |
| `GET /api/stats` | — | Corpus counts, index build time (ms), Trie node count, and `HashTable` health stats |
| `GET /api/search` | `q`, `limit` (`1`–`30`) | Ranked search results, snippets, per-term TF-IDF breakdowns, and autocorrect metadata |
| `GET /api/autocomplete` | `q`, `limit` (`1`–`20`) | Frequency-sorted Trie completions for the active trailing token |
| `GET /api/autocorrect` | `q` | Closest vocabulary matches ranked by edit distance and frequency |
| `GET /api/documents` | — | Metadata list for all 30 indexed documents |
| `GET /api/document` | `id` (`0`–`29`) | Full title, topic category, word count, and text body of a document |
| `GET /api/inspect/trie` | `prefix` | Node-by-node Trie traversal path and available branch edges |
| `GET /api/inspect/term` | `term` | Global/document frequencies, smoothed IDF, and posting list positions |
| `GET /api/inspect/edit-distance` | `a`, `b` | Full Levenshtein DP table and backtracked optimal edit path |
| `GET /api/tests` | — | Runs all 16 reference checks from `dataset/STANDARD_TEST_CASES.md` |

---

## Project Structure

```text
Interactive-Search-Engine/
├── dataset/
│   ├── docs/                   # 30 Computer Science source documents
│   └── STANDARD_TEST_CASES.md  # Reference queries and expected outputs
├── engine/
│   ├── __init__.py             # Exports SearchEngine
│   ├── autocorrect.py          # Levenshtein distance, DP matrix builder, Autocorrector
│   ├── data_structures.py      # Custom MinHeap and stable merge_sort
│   ├── hash_table.py           # Separate-chaining HashTable (64-bit FNV-1a)
│   ├── inverted_index.py       # InvertedIndex, DocumentRecord, and Posting models
│   ├── ranker.py               # Normalized TFIDFRanker with title boost
│   ├── search_engine.py        # Unified search, inspection, and test runner facade
│   ├── tokenizer.py            # Alphanumeric scanner and sliding-window snippet builder
│   └── trie.py                 # Prefix Trie with iterative DFS and path tracing
├── static/
│   ├── app.js                  # Vanilla JS UI controller, SERP renderer, and Algorithm Lab
│   ├── index.html              # Single-page web interface with light/dark theme support
│   └── styles.css              # Responsive stylesheet and design tokens
├── app.py                      # Standard-library HTTP server and API router
├── requirements.txt            # Empty manifest for zero-dependency cloud builds (e.g., Render)
└── test.py                     # Unit and integration test suite
```
