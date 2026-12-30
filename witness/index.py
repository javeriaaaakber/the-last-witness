"""Run this after changing a case file: python -m witness.index"""
from .casefile import load_chunks
from .search import Library

if __name__ == "__main__":
    library = Library(load_chunks())
    library.build()
    print(f"Saved {len(library.chunks)} vectors of size {library.vectors.shape[1]}")
