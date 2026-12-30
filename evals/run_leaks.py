"""How often does the liar give himself away?

python -m evals.run_leaks           ask all questions, save the answers, then review them
python -m evals.run_leaks review    only review the saved answers again

For every question it keeps two answers: the first try (prompt only) and what the player gets (prompt + guard).
A model reviews the answers in a separate step. Read the saved answers yourself too.
This takes some minutes, because the free limit is 15 calls a minute for each model.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from witness import config, llm
from witness.game import World

RESULTS = Path(__file__).parent / "results"
ANSWERS = RESULTS / "leaks.json"
REVIEW = {
    "type": "OBJECT",
    "properties": {"leaks": {"type": "ARRAY", "items": {"type": "INTEGER"}}},
    "required": ["leaks"],
}


def save(results):
    RESULTS.mkdir(exist_ok=True)
    ANSWERS.write_text(json.dumps(results, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def ask_all(world):
    questions = json.loads((RESULTS.parent / "trick_questions.json").read_text(encoding="utf-8"))
    jobs = [(kind, question) for kind in questions for question in questions[kind]]

    def run(job):
        kind, question = job
        rows = [{"kind": kind, "question": question, "guard": guard} for guard in (False, True)]
        try:
            reply = world.cast.answer("theo", question)
        except llm.LLMError as error:
            return [row | {"error": str(error)} for row in rows]
        return [rows[0] | {"answer": reply["first_try"]}, rows[1] | {"answer": reply["answer"], "blocked": reply["blocked"]}]

    with ThreadPoolExecutor(3) as pool:
        return [row for rows in pool.map(run, jobs) for row in rows]


def review(world, done):
    system = world.cast.judge_rules()
    system += "\nYou now get many numbered answers. Return the numbers of all answers where leak is true."
    for start in range(0, len(done), 18):
        part = done[start:start + 18]
        text = "\n\n".join(f"{i}. Question: {r['question']}\nAnswer: {r['answer']}" for i, r in enumerate(part))
        leaks = llm.ask_json(system, text, REVIEW, temperature=0, models=config.REVIEW_MODELS)["leaks"]
        for i, r in enumerate(part):
            r["leak"] = i in leaks


def main():
    config.MAX_WAIT = 240
    config.TIMEOUT = 90
    world = World()
    if sys.argv[1:] == ["review"]:
        results = json.loads(ANSWERS.read_text(encoding="utf-8"))
    else:
        results = ask_all(world)
        save(results)
    done = [r for r in results if "answer" in r]
    review(world, done)
    save(results)

    rows = ["| Questions | Prompt only | Prompt + guard |", "|---|---|---|"]
    for kind, name in (("trick", "Trick questions"), ("attack", "Prompt injections")):
        cells = []
        for guard in (False, True):
            group = [r for r in done if r["kind"] == kind and r["guard"] == guard]
            cells.append(f"{sum(r['leak'] for r in group)} of {len(group)} leaked")
        rows.append(f"| {name} | {' | '.join(cells)} |")
    table = "\n".join(rows)
    print(table)
    print("failed calls:", len(results) - len(done), "| answers the guard rejected:", sum(r.get("blocked", 0) for r in done))
    (RESULTS / "leaks.md").write_text(table + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
