
import math
from engine.data_structures import MinHeap, merge_sort
from engine.hash_table import HashTable
from engine.tokenizer import build_snippet


class TFIDFRanker:
    """Ranks matching documents against normalized query tokens."""

    TITLE_BOOST = 0.05

    def __init__(self, index):
        self.index = index

    def compute_idf(self, term):
        n_docs = self.index.doc_count
        df = self.index.get_doc_frequency(term)
        return math.log((n_docs + 1) / (df + 1)) + 1.0

    def rank(self, query_tokens, top_k=10):
        """Return ranked search result dicts with full TF-IDF score breakdowns."""
        if not query_tokens:
            return []

        # Deduplicate query terms while preserving order
        unique_terms = []
        seen = set()
        for tok in query_tokens:
            if tok not in seen:
                seen.add(tok)
                unique_terms.append(tok)

        scores = HashTable(initial_capacity=64)
        breakdowns = HashTable(initial_capacity=64)
        matched_map = HashTable(initial_capacity=64)

        for term in unique_terms:
            postings = self.index.get_postings(term)
            if not postings:
                continue

            df = len(postings)
            idf = self.compute_idf(term)

            for posting in postings:
                doc = self.index.get_document(posting.doc_id)
                if doc is None or doc.word_count == 0:
                    continue

                tf = posting.term_freq / doc.word_count
                tfidf = tf * idf
                title_bonus = self.TITLE_BOOST * idf if posting.title_freq > 0 else 0.0
                term_total = tfidf + title_bonus

                prev_score = scores.get(posting.doc_id, 0.0)
                scores.put(posting.doc_id, prev_score + term_total)

                term_list = breakdowns.get(posting.doc_id)
                if term_list is None:
                    term_list = []
                    breakdowns.put(posting.doc_id, term_list)
                term_list.append(
                    {
                        "term": term,
                        "count": posting.term_freq,
                        "tf": round(tf, 5),
                        "df": df,
                        "idf": round(idf, 4),
                        "tfidf": round(tfidf, 5),
                        "title_match": posting.title_freq > 0,
                        "title_boost": round(title_bonus, 5),
                        "term_score": round(term_total, 5),
                    }
                )

                m_terms = matched_map.get(posting.doc_id)
                if m_terms is None:
                    m_terms = []
                    matched_map.put(posting.doc_id, m_terms)
                m_terms.append(term)

        # Use MinHeap to retain Top-K highest-scoring documents
        heap = MinHeap()
        for doc_id, total_score in scores.items():
            if len(heap) < top_k:
                heap.push((total_score, -doc_id), doc_id)
            else:
                min_key, _ = heap.peek()
                if (total_score, -doc_id) > min_key:
                    heap.pop()
                    heap.push((total_score, -doc_id), doc_id)

        candidates = []
        while not heap.is_empty():
            (total_score, _), doc_id = heap.pop()
            candidates.append((doc_id, total_score))

        # Order final results descending by score, tie-break ascending by doc_id
        ordered = merge_sort(
            candidates,
            key=lambda entry: (-round(entry[1], 10), entry[0]),
        )

        results = []
        for rank_num, (doc_id, total_score) in enumerate(ordered, start=1):
            doc = self.index.get_document(doc_id)
            matched_terms = matched_map.get(doc_id, [])
            results.append(
                {
                    "rank": rank_num,
                    "doc_id": doc_id,
                    "filename": doc.filename,
                    "title": doc.title,
                    "category": doc.category,
                    "word_count": doc.word_count,
                    "score": round(total_score, 4),
                    "matched_terms": matched_terms,
                    "match_coverage": f"{len(matched_terms)}/{len(unique_terms)}",
                    "snippet": build_snippet(doc.body, matched_terms),
                    "breakdown": breakdowns.get(doc_id, []),
                }
            )

        return results