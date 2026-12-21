
def _is_alnum_ascii(ch):
    code = ord(ch)
    return (
        (48 <= code <= 57)   # 0-9
        or (65 <= code <= 90)  # A-Z
        or (97 <= code <= 122)  # a-z
    )


def tokenize(text):
    """Return a list of lowercase alphanumeric tokens from text."""
    tokens = []
    start = -1
    length = len(text)

    for i in range(length):
        if _is_alnum_ascii(text[i]):
            if start == -1:
                start = i
        else:
            if start != -1:
                tokens.append(text[start:i].lower())
                start = -1

    if start != -1:
        tokens.append(text[start:length].lower())

    return tokens


def tokenize_with_offsets(text):
    """Return list of (token, start_char, end_char) tuples."""
    results = []
    start = -1
    length = len(text)

    for i in range(length):
        if _is_alnum_ascii(text[i]):
            if start == -1:
                start = i
        else:
            if start != -1:
                results.append((text[start:i].lower(), start, i))
                start = -1

    if start != -1:
        results.append((text[start:length].lower(), start, length))

    return results


def build_snippet(body_text, matched_terms, max_chars=230):
    """Extract the most informative passage around matched query terms.

    Scores sliding windows centered on matching token positions to return a
    clean, sentence-friendly excerpt for the search results UI.
    """
    clean_body = " ".join(body_text.split())
    if not clean_body:
        return ""
    if len(clean_body) <= max_chars:
        return clean_body

    term_set = set(t.lower() for t in matched_terms)
    token_offsets = tokenize_with_offsets(clean_body)

    match_positions = [
        (tok, s, e) for tok, s, e in token_offsets if tok in term_set
    ]
    if not match_positions:
        cut = clean_body.rfind(" ", 0, max_chars)
        if cut == -1:
            cut = max_chars
        return clean_body[:cut].rstrip(" ,;:") + "..."

    # Pick the window start that covers the most distinct matched terms
    best_score = -1
    best_start = max(0, match_positions[0][1] - 50)
    for _, s, _ in match_positions:
        win_start = max(0, s - 60)
        win_end = win_start + max_chars
        seen = set()
        hits = 0
        for tok, ms, me in match_positions:
            if ms >= win_start and me <= win_end:
                seen.add(tok)
                hits += 1
        score = len(seen) * 10 + hits
        if score > best_score:
            best_score = score
            best_start = win_start

    # Snap window start forward to a word boundary if cutting mid-word
    if best_start > 0:
        prev_space = clean_body.find(" ", best_start)
        if prev_space != -1 and prev_space - best_start < 20:
            best_start = prev_space + 1

    end = min(len(clean_body), best_start + max_chars)
    if end < len(clean_body):
        next_space = clean_body.rfind(" ", best_start, end)
        if next_space > best_start + 80:
            end = next_space

    prefix = "..." if best_start > 0 else ""
    suffix = "..." if end < len(clean_body) else ""
    return prefix + clean_body[best_start:end].strip(" ,;:") + suffix
