
class _ChainNode:
    """Singly linked list node stored inside a hash bucket."""

    __slots__ = ("key", "value", "next")

    def __init__(self, key, value, next_node=None):
        self.key = key
        self.value = value
        self.next = next_node


class HashTable:
    """Separate-chaining hash table with dynamic resizing.

    Load factor threshold is 0.75. When exceeded, the bucket array doubles in
    capacity and all entries are rehashed into the new buckets.
    """

    def __init__(self, initial_capacity=64, max_load_factor=0.75):
        if initial_capacity < 8:
            initial_capacity = 8
        self._capacity = initial_capacity
        self._max_load_factor = max_load_factor
        self._buckets = [None] * self._capacity
        self._size = 0
        self._resize_count = 0

    def __len__(self):
        return self._size

    def __contains__(self, key):
        return self.get(key) is not None

    @staticmethod
    def _hash_key(key):
        """Compute a 64-bit FNV-1a hash for strings or integers."""
        fnv_offset = 14695981039346656037
        fnv_prime = 1099511628211
        mask = 0xFFFFFFFFFFFFFFFF

        if isinstance(key, int):
            text = str(key)
        else:
            text = str(key)

        h = fnv_offset
        for ch in text:
            h ^= ord(ch)
            h = (h * fnv_prime) & mask
        return h

    def _bucket_index(self, key, capacity=None):
        cap = capacity if capacity is not None else self._capacity
        return self._hash_key(key) % cap

    def _resize(self, new_capacity):
        old_buckets = self._buckets
        self._capacity = new_capacity
        self._buckets = [None] * new_capacity
        self._resize_count += 1

        for head in old_buckets:
            node = head
            while node is not None:
                next_node = node.next
                idx = self._bucket_index(node.key, new_capacity)
                node.next = self._buckets[idx]
                self._buckets[idx] = node
                node = next_node

    def put(self, key, value):
        """Insert or update a key-value pair in average O(1) time."""
        if (self._size + 1) / self._capacity > self._max_load_factor:
            self._resize(self._capacity * 2)

        idx = self._bucket_index(key)
        node = self._buckets[idx]
        while node is not None:
            if node.key == key:
                node.value = value
                return
            node = node.next

        self._buckets[idx] = _ChainNode(key, value, self._buckets[idx])
        self._size += 1

    def get(self, key, default=None):
        """Retrieve value for key, or default if absent."""
        idx = self._bucket_index(key)
        node = self._buckets[idx]
        while node is not None:
            if node.key == key:
                return node.value
            node = node.next
        return default

    def items(self):
        """Yield all (key, value) pairs stored in the hash table."""
        for head in self._buckets:
            node = head
            while node is not None:
                yield node.key, node.value
                node = node.next

    def keys(self):
        """Yield all keys stored in the hash table."""
        for key, _ in self.items():
            yield key

    def stats(self):
        """Return bucket distribution metrics for inspection and reporting."""
        non_empty = 0
        collisions = 0
        max_chain = 0

        for head in self._buckets:
            chain_len = 0
            node = head
            while node is not None:
                chain_len += 1
                node = node.next
            if chain_len > 0:
                non_empty += 1
                if chain_len > 1:
                    collisions += chain_len - 1
                if chain_len > max_chain:
                    max_chain = chain_len

        return {
            "size": self._size,
            "capacity": self._capacity,
            "load_factor": round(self._size / self._capacity, 3),
            "used_buckets": non_empty,
            "collisions": collisions,
            "max_chain_length": max_chain,
            "resizes": self._resize_count,
        }