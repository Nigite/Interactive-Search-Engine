
import os
from engine.hash_table import HashTable
from engine.tokenizer import tokenize


class DocumentRecord:
    """Metadata and content for an indexed text document."""

    def __init__(self, doc_id, filename, title, body, full_text, word_count, category):
        self.doc_id = doc_id
        self.filename = filename
        self.title = title
        self.body = body
        self.full_text = full_text
        self.word_count = word_count
        self.category = category


class Posting:
    """One document entry inside a term's posting list."""

    __slots__ = ("doc_id", "term_freq", "title_freq", "positions")

    def __init__(self, doc_id):
        self.doc_id = doc_id
        self.term_freq = 0
        self.title_freq = 0
        self.positions = []


def _infer_category(filename):
    """Derive a clean topic badge from document number in the shared dataset."""
    prefix = filename[:5]
    if prefix.startswith("doc") and prefix[3:5].isdigit():
        num = int(prefix[3:5])
        if 1 <= num <= 12:
            return "Data Structures & Algorithms"
        if 13 <= num <= 18:
            return "Computer Architecture"
        if 19 <= num <= 22:
            return "Operating Systems"
        if 23 <= num <= 26:
            return "Networking & Security"
        if 27 <= num <= 30:
            return "Systems & Intelligence"
    return "General"


class InvertedIndex:
    """Full-text inverted index backed by custom HashTable instances."""

    def __init__(self):
        self.documents = []
        self._postings = HashTable(initial_capacity=2048)
        self._term_freq = HashTable(initial_capacity=2048)
        self.total_tokens = 0

    @property
    def doc_count(self):
        return len(self.documents)

    @property
    def vocab_size(self):
        return len(self._term_freq)

    def load_directory(self, docs_dir):
        """Read and index all .txt files from docs_dir in sorted filename order."""
        filenames = sorted(
            name for name in os.listdir(docs_dir) if name.lower().endswith(".txt")
        )
        for doc_id, filename in enumerate(filenames):
            path = os.path.join(docs_dir, filename)
            with open(path, "r", encoding="utf-8") as handle:
                raw_text = handle.read()
            self.add_document(doc_id, filename, raw_text)

    def add_document(self, doc_id, filename, raw_text):
        """Tokenize and index a single document."""
        lines = raw_text.splitlines()
        title = ""
        body_start_idx = 0
        for i, line in enumerate(lines):
            stripped = line.strip()
            if stripped:
                title = stripped
                body_start_idx = i + 1
                break

        body = "\n".join(lines[body_start_idx:]).strip()
        full_tokens = tokenize(raw_text)
        title_tokens = tokenize(title)

        title_counts = HashTable(initial_capacity=16)
        for tok in title_tokens:
            prev = title_counts.get(tok, 0)
            title_counts.put(tok, prev + 1)

        doc = DocumentRecord(
            doc_id=doc_id,
            filename=filename,
            title=title if title else filename,
            body=body,
            full_text=raw_text,
            word_count=len(full_tokens),
            category=_infer_category(filename),
        )
        self.documents.append(doc)
        self.total_tokens += len(full_tokens)

        # Track per-document postings using a local HashTable
        seen_in_doc = HashTable(initial_capacity=128)
        for pos, tok in enumerate(full_tokens):
            self._term_freq.put(tok, self._term_freq.get(tok, 0) + 1)

            posting = seen_in_doc.get(tok)
            if posting is None:
                posting = Posting(doc_id)
                posting.title_freq = title_counts.get(tok, 0)
                seen_in_doc.put(tok, posting)
            posting.term_freq += 1
            posting.positions.append(pos)

        # Append each document posting to the global inverted index
        for tok, posting in seen_in_doc.items():
            posting_list = self._postings.get(tok)
            if posting_list is None:
                posting_list = []
                self._postings.put(tok, posting_list)
            posting_list.append(posting)

    def get_postings(self, term):
        """Return list of Posting objects for a normalized term."""
        result = self._postings.get(term.lower())
        return result if result is not None else []

    def get_doc_frequency(self, term):
        """Return how many documents contain the given term."""
        return len(self.get_postings(term))

    def get_term_frequency(self, term):
        """Return total occurrences of term across the entire corpus."""
        return self._term_freq.get(term.lower(), 0)

    def contains_term(self, term):
        """Return True if term exists in the index vocabulary."""
        return self._term_freq.get(term.lower()) is not None

    def vocabulary(self):
        """Yield (term, global_frequency) for every indexed term."""
        return self._term_freq.items()

    def get_document(self, doc_id):
        """Return DocumentRecord by numeric ID."""
        if 0 <= doc_id < len(self.documents):
            return self.documents[doc_id]
        return None

    def hash_table_stats(self):
        """Expose hash table health statistics for the Algorithm Inspector."""
        return {
            "postings_table": self._postings.stats(),
            "frequency_table": self._term_freq.stats(),
        }