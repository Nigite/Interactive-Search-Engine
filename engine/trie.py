
from engine.data_structures import merge_sort


class TrieNode:
    """Single node representing one character edge in the Trie."""

    __slots__ = ("char", "children", "is_end", "frequency", "word")

    def __init__(self, char=""):
        self.char = char
        self.children = {}
        self.is_end = False
        self.frequency = 0
        self.word = None


class Trie:
    """Prefix tree storing normalized vocabulary words and global frequencies."""

    def __init__(self):
        self.root = TrieNode()
        self.node_count = 1
        self.word_count = 0

    def insert(self, word, frequency=1):
        """Insert a word (or add to its frequency if already present)."""
        clean = word.lower()
        if not clean:
            return

        node = self.root
        for ch in clean:
            child = node.children.get(ch)
            if child is None:
                child = TrieNode(ch)
                node.children[ch] = child
                self.node_count += 1
            node = child

        if not node.is_end:
            node.is_end = True
            node.word = clean
            self.word_count += 1
        node.frequency += frequency

    def _find_node(self, prefix):
        node = self.root
        for ch in prefix.lower():
            node = node.children.get(ch)
            if node is None:
                return None
        return node

    def contains(self, word):
        node = self._find_node(word)
        return node is not None and node.is_end

    def get_frequency(self, word):
        node = self._find_node(word)
        if node is not None and node.is_end:
            return node.frequency
        return 0

    def autocomplete(self, prefix, limit=8):
        """Return up to `limit` suggestions starting with `prefix`.

        Each suggestion is a dict: {"word": str, "frequency": int}.
        """
        clean_prefix = prefix.lower().strip()
        if not clean_prefix:
            return []

        node = self._find_node(clean_prefix)
        if node is None:
            return []

        matches = []
        # Iterative DFS avoids recursion limits on very long words
        stack = [node]
        while stack:
            current = stack.pop()
            if current.is_end:
                matches.append((current.word, current.frequency))
            for child in current.children.values():
                stack.append(child)

        sorted_matches = merge_sort(
            matches,
            key=lambda pair: (-pair[1], pair[0]),
        )
        return [
            {"word": word, "frequency": freq}
            for word, freq in sorted_matches[:limit]
        ]

    def trace_prefix(self, prefix):
        """Return the step-by-step character traversal path for the UI inspector."""
        clean_prefix = prefix.lower().strip()
        steps = []
        node = self.root
        found = True

        for ch in clean_prefix:
            child = node.children.get(ch)
            if child is None:
                steps.append(
                    {
                        "char": ch,
                        "found": False,
                        "available_branches": sorted(node.children.keys()),
                        "is_end": False,
                    }
                )
                found = False
                break
            node = child
            steps.append(
                {
                    "char": ch,
                    "found": True,
                    "available_branches": sorted(node.children.keys()),
                    "is_end": node.is_end,
                    "word": node.word if node.is_end else None,
                    "frequency": node.frequency if node.is_end else 0,
                }
            )

        return {
            "prefix": clean_prefix,
            "found": found and len(clean_prefix) > 0,
            "steps": steps,
            "suggestions": self.autocomplete(clean_prefix, limit=10) if found else [],
        }
