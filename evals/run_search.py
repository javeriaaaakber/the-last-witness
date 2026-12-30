"""Which search finds the right line? python -m evals.run_search"""
import json
from pathlib import Path

from witness import llm
from witness.casefile import find, load_chunks
from witness.search import Library

HERE = Path(__file__).parent


def main():
    chunks = load_chunks()
    library = Library(chunks)
    questions = json.loads((HERE / "search_questions.json").read_text(encoding="utf-8"))
    vectors = llm.embed([q for q, _, _ in questions], "RETRIEVAL_QUERY")
    everyone = {c.owner for c in chunks}
    rows = ["| Search | Right line first | Right line in top 4 | MRR |", "|---|---|---|---|"]
    for mode in ("keyword", "meaning", "hybrid"):
        ranks = []
        for (question, file, anchor), vector in zip(questions, vectors):
            result = library.search(question, everyone, top=len(chunks), mode=mode, vector=vector)
            ranks.append(result.index(find(chunks, file, anchor)) + 1)
        n = len(ranks)
        rows.append(
            f"| {mode} | {sum(r == 1 for r in ranks)}/{n} | {sum(r <= 4 for r in ranks)}/{n} "
            f"| {sum(1 / r for r in ranks) / n:.2f} |"
        )
    table = "\n".join(rows)
    print(table)
    (HERE / "results").mkdir(exist_ok=True)
    (HERE / "results" / "search.md").write_text(table + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
