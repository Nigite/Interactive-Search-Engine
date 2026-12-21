
import unittest

from engine.autocorrect import levenshtein_distance, levenshtein_matrix
from engine.data_structures import MinHeap, merge_sort
from engine.hash_table import HashTable
from engine.search_engine import SearchEngine
from engine.tokenizer import tokenize
from engine.trie import Trie


class TestCoreDataStructures(unittest.TestCase):
    """Unit tests for custom from-scratch data structures and algorithms."""

    def test_hash_table_put_get_resize(self):
        ht = HashTable(initial_capacity=8, max_load_factor=0.75)
        for i in range(100):
            ht.put(f"key_{i}", i * 2)
        self.assertEqual(len(ht), 100)
        for i in range(100):
            self.assertEqual(ht.get(f"key_{i}"), i * 2)
        ht.put("key_10", 999)
        self.assertEqual(ht.get("key_10"), 999)
        self.assertEqual(len(ht), 100)
        self.assertIsNone(ht.get("missing"))
        self.assertGreater(ht.stats()["resizes"], 0)

    def test_min_heap_ordering(self):
        heap = MinHeap()
        for val in [14, 3, 27, 1, 9, 1, 42]:
            heap.push(val, f"item-{val}")
        ordered = [heap.pop()[0] for _ in range(len(heap))]
        self.assertEqual(ordered, [1, 1, 3, 9, 14, 27, 42])

    def test_merge_sort_stability(self):
        data = [("b", 1), ("a", 1), ("c", 2), ("d", 1)]
        sorted_asc = merge_sort(data, key=lambda x: x[1])
        self.assertEqual(sorted_asc, [("b", 1), ("a", 1), ("d", 1), ("c", 2)])

        sorted_desc = merge_sort([5, 2, 9, 1, 5], reverse=True)
        self.assertEqual(sorted_desc, [9, 5, 5, 2, 1])

    def test_trie_prefix_and_frequency_ranking(self):
        trie = Trie()
        trie.insert("algorithm", 7)
        trie.insert("algorithms", 10)
        trie.insert("algebra", 1)
        trie.insert("array", 5)

        self.assertTrue(trie.contains("algorithm"))
        self.assertFalse(trie.contains("algo"))
        self.assertEqual(trie.get_frequency("algorithms"), 10)

        results = [item["word"] for item in trie.autocomplete("alg")]
        self.assertEqual(results, ["algorithms", "algorithm", "algebra"])

    def test_levenshtein_distance_and_matrix(self):
        self.assertEqual(levenshtein_distance("algoritm", "algorithm"), 1)
        self.assertEqual(levenshtein_distance("netwrok", "network"), 2)
        self.assertEqual(levenshtein_distance("same", "same"), 0)
        self.assertEqual(levenshtein_distance("", "abc"), 3)

        info = levenshtein_matrix("netwrok", "network")
        self.assertEqual(info["distance"], 2)
        self.assertEqual(info["matrix"][-1][-1], 2)
        self.assertEqual(info["path"][0], [0, 0])
        self.assertEqual(info["path"][-1], [7, 7])

    def test_tokenizer(self):
        self.assertEqual(
            tokenize("Hello, World! O(log n) -- Cache-Memory 101."),
            ["hello", "world", "o", "log", "n", "cache", "memory", "101"],
        )


class TestStandardDatasetCases(unittest.TestCase):
    """End-to-end checks matching dataset/STANDARD_TEST_CASES.md."""

    @classmethod
    def setUpClass(cls):
        cls.engine = SearchEngine()

    def test_corpus_counts(self):
        stats = self.engine.get_stats()
        self.assertEqual(stats["documents"], 30)
        self.assertEqual(stats["total_tokens"], 2855)
        self.assertEqual(stats["unique_tokens"], 1164)

    def test_all_search_ranking_cases(self):
        cases = [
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
        for query, expected_top1, expected_others in cases:
            with self.subTest(query=query):
                res = self.engine.search(query, top_k=5)
                ranked_files = [item["filename"] for item in res["results"]]
                self.assertGreater(len(ranked_files), 0)
                self.assertEqual(ranked_files[0], expected_top1)
                for other in expected_others:
                    self.assertIn(other, ranked_files[:3])

    def test_all_autocomplete_cases(self):
        cases = [
            ("alg", ["algorithms", "algorithm", "algebra"]),
            ("bin", ["binary"]),
            ("net", ["network", "networks", "networking"]),
            ("mem", ["memory", "memoization"]),
        ]
        for prefix, expected_words in cases:
            with self.subTest(prefix=prefix):
                res = self.engine.autocomplete(prefix, limit=10)
                actual = [item["word"] for item in res["suggestions"]]
                for word in expected_words:
                    self.assertIn(word, actual)

    def test_all_autocorrect_cases(self):
        cases = [
            ("algoritm", "algorithm", 1),
            ("dijksta", "dijkstra", 1),
            ("binaary", "binary", 1),
            ("microcontroler", "microcontroller", 1),
            ("databse", "database", 1),
            ("compilor", "compiler", 1),
            ("netwrok", "network", 2),
        ]
        for typo, expected_word, expected_dist in cases:
            with self.subTest(typo=typo):
                res = self.engine.autocorrect_word(typo, limit=5)
                self.assertGreater(len(res["suggestions"]), 0)
                top = res["suggestions"][0]
                self.assertEqual(top["word"], expected_word)
                self.assertEqual(top["distance"], expected_dist)

    def test_multiword_autocorrect(self):
        res = self.engine.search("binaary seach")
        self.assertTrue(res["autocorrect"]["has_correction"])
        self.assertEqual(res["autocorrect"]["suggested_query"], "binary search")


if __name__ == "__main__":
    unittest.main(verbosity=2)
