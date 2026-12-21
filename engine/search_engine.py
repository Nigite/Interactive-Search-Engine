
import os
import time

from engine.autocorrect import Autocorrector, levenshtein_matrix
from engine.data_structures import merge_sort
from engine.inverted_index import InvertedIndex
from engine.ranker import TFIDFRanker
from engine.tokenizer import tokenize
from engine.trie import Trie


class SearchEngine:
    """Interactive search engine over the shared dataset/docs/ corpus."""

    def __init__(self, docs_dir=None):
        if docs_dir is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            docs_dir = os.path.join(base_dir, "dataset", "docs")

        self.docs_dir = docs_dir
        start_time = time.perf_counter()

        # 1. Build Inverted Index (custom HashTable + custom tokenizer)
        self.index = InvertedIndex()
        self.index.load_directory(self.docs_dir)

        # 2. Build Trie (Prefix Tree) for O(L) autocomplete
        self.trie = Trie()
        vocab_items = list(self.index.vocabulary())
        for word, freq in vocab_items:
            self.trie.insert(word, freq)

        # 3. Build Autocorrector (Levenshtein DP with length pruning)
        self.autocorrector = Autocorrector(vocab_items, max_distance=2)

        # 4. Initialize TF-IDF Ranker (MinHeap + Merge Sort)
        self.ranker = TFIDFRanker(self.index)

        self.build_time_ms = round((time.perf_counter() - start_time) * 1000, 2)

    def search(self, query, top_k=10):
        """Execute a search query, returning ranked results and autocorrect info."""
        t0 = time.perf_counter()
        raw_query = (query or "").strip()
        tokens = tokenize(raw_query)

        if not tokens:
            return {
                "query": raw_query,
                "tokens": [],
                "results": [],
                "total_matches": 0,
                "elapsed_ms": 0.0,
                "autocorrect": {
                    "has_correction": False,
                    "original_query": "",
                    "suggested_query": "",
                    "tokens": [],
                },
            }

        correction = self.autocorrector.correct_query_tokens(tokens)
        results = self.ranker.rank(tokens, top_k=top_k)

        elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
        return {
            "query": raw_query,
            "tokens": tokens,
            "results": results,
            "total_matches": len(results),
            "elapsed_ms": elapsed_ms,
            "autocorrect": correction,
        }

    def autocomplete(self, prefix, limit=8):
        """Return Trie prefix suggestions for the last word being typed."""
        raw = prefix or ""
        if not raw.strip():
            return {"prefix": "", "context": "", "suggestions": []}

        # Support multi-word queries by autocompleting the active trailing word
        ends_with_space = raw.endswith(" ")
        if ends_with_space:
            return {"prefix": "", "context": raw.strip(), "suggestions": []}

        parts = raw.split()
        active_word = parts[-1]
        context = " ".join(parts[:-1])
        clean_prefix = "".join(ch for ch in active_word.lower() if ch.isalnum())

        if not clean_prefix:
            return {"prefix": "", "context": context, "suggestions": []}

        suggestions = self.trie.autocomplete(clean_prefix, limit=limit)
        return {
            "prefix": clean_prefix,
            "context": context,
            "suggestions": suggestions,
        }

    def autocorrect_word(self, word, limit=5):
        """Return edit-distance corrections for a single word."""
        clean = "".join(ch for ch in (word or "").lower() if ch.isalnum())
        if not clean:
            return {"word": "", "known": False, "suggestions": []}
        known = self.autocorrector.is_known(clean)
        suggestions = self.autocorrector.suggest(clean, limit=limit)
        return {
            "word": clean,
            "known": known,
            "suggestions": suggestions,
        }

    def get_document(self, doc_id):
        """Return full document text and metadata for the document reader modal."""
        doc = self.index.get_document(doc_id)
        if doc is None:
            return None
        return {
            "doc_id": doc.doc_id,
            "filename": doc.filename,
            "title": doc.title,
            "category": doc.category,
            "word_count": doc.word_count,
            "body": doc.body,
            "full_text": doc.full_text,
        }

    def list_documents(self):
        """Return compact metadata list for all indexed documents."""
        return [
            {
                "doc_id": doc.doc_id,
                "filename": doc.filename,
                "title": doc.title,
                "category": doc.category,
                "word_count": doc.word_count,
            }
            for doc in self.index.documents
        ]

    def inspect_term(self, term):
        """Return inverted index postings and IDF stats for a term."""
        clean = "".join(ch for ch in (term or "").lower() if ch.isalnum())
        if not clean:
            return {"term": "", "found": False, "postings": []}

        postings = self.index.get_postings(clean)
        if not postings:
            return {
                "term": clean,
                "found": False,
                "global_frequency": 0,
                "doc_frequency": 0,
                "idf": 0.0,
                "postings": [],
                "suggestions": self.autocorrector.suggest(clean, limit=5),
            }

        idf = self.ranker.compute_idf(clean)
        posting_rows = []
        for p in postings:
            doc = self.index.get_document(p.doc_id)
            posting_rows.append(
                {
                    "doc_id": p.doc_id,
                    "filename": doc.filename,
                    "title": doc.title,
                    "term_freq": p.term_freq,
                    "title_match": p.title_freq > 0,
                    "positions": p.positions,
                }
            )
        posting_rows = merge_sort(
            posting_rows,
            key=lambda row: (-row["term_freq"], row["doc_id"]),
        )
        return {
            "term": clean,
            "found": True,
            "global_frequency": self.index.get_term_frequency(clean),
            "doc_frequency": len(postings),
            "idf": round(idf, 4),
            "postings": posting_rows,
            "suggestions": [],
        }

    def inspect_edit_distance(self, source, target):
        """Expose the full Levenshtein DP table for two words."""
        a = "".join(ch for ch in (source or "").lower() if ch.isalnum())[:18]
        b = "".join(ch for ch in (target or "").lower() if ch.isalnum())[:18]
        return levenshtein_matrix(a, b)

    def inspect_trie(self, prefix):
        """Expose Trie traversal steps for a prefix."""
        clean = "".join(ch for ch in (prefix or "").lower() if ch.isalnum())
        return self.trie.trace_prefix(clean)

    def get_stats(self):
        """Return live corpus and data structure metrics."""
        return {
            "documents": self.index.doc_count,
            "total_tokens": self.index.total_tokens,
            "unique_tokens": self.index.vocab_size,
            "trie_nodes": self.trie.node_count,
            "trie_words": self.trie.word_count,
            "build_time_ms": self.build_time_ms,
            "hash_tables": self.index.hash_table_stats(),
        }

    def run_standard_tests(self):
        """Verify live results against all cases in dataset/STANDARD_TEST_CASES.md."""
        search_cases = [
            (
                "dijkstra",
                "doc10_dijkstra_shortest_path.txt",
                ["doc24_routing_protocols.txt", "doc06_heaps_priority_queues.txt"],
            ),
            (
                "binary search",
                "doc08_binary_search_algorithm.txt",
                ["doc04_binary_search_trees.txt", "doc09_graph_traversal_bfs_dfs.txt"],
            ),
            (
                "cache memory",
                "doc15_cache_memory_hierarchy.txt",
                ["doc20_virtual_memory_paging.txt", "doc14_cpu_architecture_pipelining.txt"],
            ),
            (
                "inverted index",
                "doc28_search_engines_inverted_index.txt",
                ["doc03_hash_tables.txt", "doc27_relational_databases_sql.txt"],
            ),
            (
                "microcontroller",
                "doc13_microcontrollers_and_arduino.txt",
                ["doc17_fpga_and_verilog.txt"],
            ),
        ]

        autocomplete_cases = [
            ("alg", ["algorithms", "algorithm", "algebra"]),
            ("bin", ["binary"]),
            ("net", ["network", "networks", "networking"]),
            ("mem", ["memory", "memoization"]),
        ]

        autocorrect_cases = [
            ("algoritm", "algorithm", 1),
            ("dijksta", "dijkstra", 1),
            ("binaary", "binary", 1),
            ("microcontroler", "microcontroller", 1),
            ("databse", "database", 1),
            ("compilor", "compiler", 1),
            ("netwrok", "network", 2),
        ]

        search_results = []
        for query, expected_top1, expected_others in search_cases:
            res = self.search(query, top_k=5)
            actual_files = [r["filename"] for r in res["results"]]
            top1 = actual_files[0] if actual_files else None
            others_present = all(f in actual_files[:5] for f in expected_others)
            passed = top1 == expected_top1 and others_present
            search_results.append(
                {
                    "query": query,
                    "expected_top1": expected_top1,
                    "actual_top1": top1,
                    "expected_others": expected_others,
                    "actual_top": actual_files[:3],
                    "passed": passed,
                }
            )

        ac_results = []
        for prefix, expected_words in autocomplete_cases:
            res = self.autocomplete(prefix, limit=10)
            actual_words = [s["word"] for s in res["suggestions"]]
            passed = all(w in actual_words for w in expected_words)
            ac_results.append(
                {
                    "prefix": prefix,
                    "expected": expected_words,
                    "actual": actual_words,
                    "passed": passed,
                }
            )

        spell_results = []
        for typo, expected_word, expected_dist in autocorrect_cases:
            res = self.autocorrect_word(typo, limit=5)
            top = res["suggestions"][0] if res["suggestions"] else None
            passed = (
                top is not None
                and top["word"] == expected_word
                and top["distance"] == expected_dist
            )
            spell_results.append(
                {
                    "input": typo,
                    "expected": expected_word,
                    "expected_distance": expected_dist,
                    "actual": top["word"] if top else None,
                    "actual_distance": top["distance"] if top else None,
                    "passed": passed,
                }
            )

        all_checks = search_results + ac_results + spell_results
        passed_count = sum(1 for item in all_checks if item["passed"])

        return {
            "total": len(all_checks),
            "passed": passed_count,
            "all_passed": passed_count == len(all_checks),
            "search": search_results,
            "autocomplete": ac_results,
            "autocorrect": spell_results,
        }
