
from engine.data_structures import merge_sort


def levenshtein_distance(source, target):
    """Compute Levenshtein edit distance in O(m*n) time and O(min(m,n)) space."""
    a = source.lower()
    b = target.lower()

    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)

    # Ensure b is the shorter string to minimize space usage
    if len(a) < len(b):
        a, b = b, a

    len_b = len(b)
    prev_row = list(range(len_b + 1))

    for i, char_a in enumerate(a, start=1):
        curr_row = [i] + [0] * len_b
        for j, char_b in enumerate(b, start=1):
            cost = 0 if char_a == char_b else 1
            delete_cost = prev_row[j] + 1
            insert_cost = curr_row[j - 1] + 1
            replace_cost = prev_row[j - 1] + cost

            best = delete_cost
            if insert_cost < best:
                best = insert_cost
            if replace_cost < best:
                best = replace_cost
            curr_row[j] = best
        prev_row = curr_row

    return prev_row[len_b]


def levenshtein_matrix(source, target):
    """Compute the full DP matrix for educational visualization in the GUI."""
    a = source.lower()
    b = target.lower()
    m = len(a)
    n = len(b)

    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j

    for i in range(1, m + 1):
        for j in range(1, n + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,        # Deletion
                dp[i][j - 1] + 1,        # Insertion
                dp[i - 1][j - 1] + cost, # Match / Substitution
            )

    # Trace back one optimal edit path so the UI can highlight cells
    path = []
    i, j = m, n
    while i > 0 or j > 0:
        path.append([i, j])
        if i > 0 and j > 0:
            cost = 0 if a[i - 1] == b[j - 1] else 1
            if dp[i][j] == dp[i - 1][j - 1] + cost:
                i -= 1
                j -= 1
                continue
        if i > 0 and dp[i][j] == dp[i - 1][j] + 1:
            i -= 1
        else:
            j -= 1
    path.append([0, 0])
    path.reverse()

    return {
        "source": a,
        "target": b,
        "distance": dp[m][n],
        "matrix": dp,
        "path": path,
    }


class Autocorrector:
    """Vocabulary-backed spell checker using Levenshtein DP with length pruning."""

    def __init__(self, vocabulary_items, max_distance=2):
        """Initialize with an iterable of (word, frequency) pairs."""
        self.vocab = list(vocabulary_items)
        self.vocab_set = set(w for w, _ in self.vocab)
        self.max_distance = max_distance

    def is_known(self, word):
        return word.lower() in self.vocab_set

    def suggest(self, word, limit=5, max_distance=None):
        """Return candidate corrections ordered by (distance, -frequency, word)."""
        clean = word.lower().strip()
        if not clean:
            return []

        limit_dist = self.max_distance if max_distance is None else max_distance
        # For very short words, keep distance tight to avoid noisy matches
        if len(clean) <= 3:
            limit_dist = min(limit_dist, 1)

        candidates = []
        clean_len = len(clean)

        for vocab_word, freq in self.vocab:
            # Lower-bound pruning: edit distance >= |len(a) - len(b)|
            if abs(len(vocab_word) - clean_len) > limit_dist:
                continue
            dist = levenshtein_distance(clean, vocab_word)
            if 0 < dist <= limit_dist:
                candidates.append((dist, freq, vocab_word))

        sorted_candidates = merge_sort(
            candidates,
            key=lambda entry: (entry[0], -entry[1], entry[2]),
        )
        return [
            {"word": vocab_word, "distance": dist, "frequency": freq}
            for dist, freq, vocab_word in sorted_candidates[:limit]
        ]

    def correct_query_tokens(self, tokens):
        """Inspect each token in a query and suggest corrections for unknown ones.

        Returns a dict describing whether a correction is suggested, the full
        corrected query string, and per-token details.
        """
        corrected_tokens = []
        token_details = []
        has_correction = False

        for tok in tokens:
            if self.is_known(tok):
                corrected_tokens.append(tok)
                token_details.append(
                    {
                        "original": tok,
                        "corrected": tok,
                        "known": True,
                        "distance": 0,
                        "alternatives": [],
                    }
                )
            else:
                suggestions = self.suggest(tok, limit=5)
                if suggestions:
                    best = suggestions[0]
                    corrected_tokens.append(best["word"])
                    has_correction = True
                    token_details.append(
                        {
                            "original": tok,
                            "corrected": best["word"],
                            "known": False,
                            "distance": best["distance"],
                            "alternatives": suggestions,
                        }
                    )
                else:
                    corrected_tokens.append(tok)
                    token_details.append(
                        {
                            "original": tok,
                            "corrected": tok,
                            "known": False,
                            "distance": None,
                            "alternatives": [],
                        }
                    )

        return {
            "has_correction": has_correction,
            "original_query": " ".join(tokens),
            "suggested_query": " ".join(corrected_tokens),
            "tokens": token_details,
        }
