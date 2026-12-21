
class MinHeap:
    """Binary min-heap storing (priority_key, item) tuples.

    The smallest priority_key is always kept at index 0. When used to find
    the Top-K largest scores, we push each candidate and pop the minimum whenever
    the heap size exceeds K, yielding O(n log k) time and O(k) space.
    """

    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def peek(self):
        if not self._data:
            return None
        return self._data[0]

    def push(self, key, item):
        """Insert a (key, item) entry in O(log n) time."""
        self._data.append((key, item))
        self._sift_up(len(self._data) - 1)

    def pop(self):
        """Remove and return the entry with the smallest key in O(log n) time."""
        if not self._data:
            raise IndexError("pop from empty MinHeap")
        min_entry = self._data[0]
        last_entry = self._data.pop()
        if self._data:
            self._data[0] = last_entry
            self._sift_down(0)
        return min_entry

    def _sift_up(self, index):
        while index > 0:
            parent = (index - 1) // 2
            if self._data[index][0] < self._data[parent][0]:
                self._data[index], self._data[parent] = (
                    self._data[parent],
                    self._data[index],
                )
                index = parent
            else:
                break

    def _sift_down(self, index):
        size = len(self._data)
        while True:
            left = 2 * index + 1
            right = 2 * index + 2
            smallest = index

            if left < size and self._data[left][0] < self._data[smallest][0]:
                smallest = left
            if right < size and self._data[right][0] < self._data[smallest][0]:
                smallest = right

            if smallest != index:
                self._data[index], self._data[smallest] = (
                    self._data[smallest],
                    self._data[index],
                )
                index = smallest
            else:
                break


def merge_sort(items, key=None, reverse=False):
    """Return a new sorted list using stable Merge Sort in O(n log n) time."""
    if len(items) <= 1:
        return list(items)

    key_fn = key if key is not None else (lambda x: x)
    decorated = [(key_fn(item), idx, item) for idx, item in enumerate(items)]
    sorted_decorated = _merge_sort_decorated(decorated, reverse=reverse)
    return [entry[2] for entry in sorted_decorated]


def _merge_sort_decorated(entries, reverse=False):
    if len(entries) <= 1:
        return entries

    mid = len(entries) // 2
    left = _merge_sort_decorated(entries[:mid], reverse=reverse)
    right = _merge_sort_decorated(entries[mid:], reverse=reverse)
    return _merge(left, right, reverse=reverse)


def _merge(left, right, reverse=False):
    merged = []
    i = 0
    j = 0
    len_left = len(left)
    len_right = len(right)

    while i < len_left and j < len_right:
        left_key = left[i][0]
        right_key = right[j][0]

        if not reverse:
            take_left = left_key <= right_key
        else:
            take_left = left_key >= right_key

        if take_left:
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1

    while i < len_left:
        merged.append(left[i])
        i += 1
    while j < len_right:
        merged.append(right[j])
        j += 1

    return merged
