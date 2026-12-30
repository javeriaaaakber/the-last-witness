"""Search written by hand: cosine similarity, BM25, and both together."""
import hashlib
import math
import re
from collections import Counter

import numpy as np

from . import config, llm

STOP = set(
    "a an and are as at be been but by did do does for from had has have he her him his i in is it its me my "
    "not of on or she so that the their them there they this to was we were what when where which who why "
    "will with would you your".split()
)


def words(text):
    found = re.findall(r"[a-z0-9]+(?::\d+)?", text.lower())
    return [w[:-1] if len(w) > 3 and w.endswith("s") else w for w in found if w not in STOP]


def cosine(query, matrix):
    """How close is the query to every row? 1 means same direction."""
    top = matrix @ query
    size = np.linalg.norm(matrix, axis=1) * np.linalg.norm(query)
    return top / np.maximum(size, 1e-9)


def bm25(query, texts, k1=1.5, b=0.75):
    """Keyword score. Rare words count more, long texts count a little less."""
    docs = [Counter(words(text)) for text in texts]
    sizes = [sum(doc.values()) for doc in docs]
    average = sum(sizes) / max(len(sizes), 1) or 1
    scores = np.zeros(len(docs))
    for word in set(words(query)):
        having = sum(word in doc for doc in docs)
        if not having:
            continue
        rarity = math.log(1 + (len(docs) - having + 0.5) / (having + 0.5))
        for i, doc in enumerate(docs):
            count = doc[word]
            scores[i] += rarity * count * (k1 + 1) / (count + k1 * (1 - b + b * sizes[i] / average))
    return scores


def fuse(*score_lists, k=60):
    """Reciprocal rank fusion: join rankings without comparing their raw scores."""
    total = np.zeros(len(score_lists[0]))
    for scores in score_lists:
        for rank, i in enumerate(np.argsort(-scores, kind="stable")):
            if scores[i] > 0:
                total[i] += 1 / (k + rank + 1)
    return total


class Library:
    """All the chunks and their vectors."""

    def __init__(self, chunks):
        self.chunks = chunks
        self.vectors = self._load()

    @staticmethod
    def _passage(chunk):
        return f"{chunk.title}. {chunk.text}"

    def fingerprint(self):
        text = "\n".join(f"{c.id}|{self._passage(c)}" for c in self.chunks)
        return hashlib.sha256(f"{config.EMBED_MODEL}|{config.EMBED_SIZE}|{text}".encode()).hexdigest()

    def _load(self):
        if config.INDEX_FILE.exists():
            with np.load(config.INDEX_FILE) as saved:
                if str(saved["fingerprint"]) == self.fingerprint():
                    return saved["vectors"]
        return None

    def build(self):
        """Embed every chunk once and save the result next to the case."""
        self.vectors = llm.embed([self._passage(c) for c in self.chunks], "RETRIEVAL_DOCUMENT")
        np.savez_compressed(config.INDEX_FILE, vectors=self.vectors, fingerprint=self.fingerprint())

    def scores(self, query, rows, mode="hybrid", vector=None):
        texts = [self._passage(self.chunks[i]) for i in rows]
        keyword = bm25(query, texts)
        if mode == "keyword" or self.vectors is None:
            return keyword
        if vector is None:
            try:
                vector = llm.embed([query], "RETRIEVAL_QUERY")[0]
            except llm.LLMError:
                return keyword  # the game still works with keyword search
        meaning = cosine(vector, self.vectors[rows])
        return meaning if mode == "meaning" else fuse(meaning, keyword)

    def search(self, query, owners, top=config.TOP_K, mode="meaning", skip=(), vector=None):
        """Best chunks, but only from the files these owners may read."""
        rows = [i for i, c in enumerate(self.chunks) if c.owner in owners and c.file not in skip]
        if not rows:
            return []
        scores = self.scores(query, rows, mode, vector)
        order = np.argsort(-scores, kind="stable")[:top]
        return [self.chunks[rows[i]] for i in order]
