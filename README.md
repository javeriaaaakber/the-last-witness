# The Last Witness

[![tests](https://github.com/javeriaaaakber/the-last-witness/actions/workflows/tests.yml/badge.svg)](https://github.com/javeriaaaakber/the-last-witness/actions/workflows/tests.yml)

A detective game where you question four AI suspects. Three tell the truth. One is lying to you, and every lie can be proven with a line from the case files.

![An open scrapbook with four painted suspects, a written interview and the clues found so far](docs/room.jpg)

A photographer dies during a seven minute blackout, on the opening night of his last exhibition. You have 40 questions. Good answers leave something to keep in your scrapbook. Put it on the table and watch a story fall apart. When you accuse someone, the game replays every lie you were told, next to the line that proves it.

*The folder `case/files` contains the solution. Play first, read later.*

## Play

You need Python 3.11 or newer and a free Gemini API key.

```
python -m venv .venv
.venv\Scripts\activate          (Mac and Linux: source .venv/bin/activate)
pip install -r requirements.txt
```

Copy `.env.example` to `.env`, put your key in it, then start the game:

```
python -m uvicorn witness.api:app --port 8017
```

Open http://localhost:8017. To play in the terminal instead, run `python play.py`.

## How to play

The same guide opens in the game, under **How to play**.

1. **Ask.** Choose a suspect and type any question. You have 40 for the whole game.
2. **Collect.** A good answer leaves a clue. There are 10. If nothing appears, ask about one exact thing: a place, a time, a sound, a key.
3. **Compare.** Ask two people about the same moment. When their stories do not fit, somebody is lying.
4. **Show a clue.** Put it on the table, then ask. The liar's story changes when the clue is strong, and four strong clues can break it.
5. **Accuse.** Choose a person and a secret. Both must be right, and you get two tries.

Good first questions: "Where were you when the lights went out?", "What did you hear during the blackout?", "Who had a problem with Idris?"

Stuck? Honest people only know what they saw or heard, so ask somebody else. Being angry with Idris does not make a person the liar.

## How it works

```
question
  -> embed (Gemini)
  -> cosine search over the files this suspect may read, top 4 paragraphs
  -> suspect answers as JSON and names the paragraphs it used
  -> liar only: a second call checks for leaks and names the lies in the answer
  -> used paragraphs unlock evidence cards
```

**File access is enforced in code.** The search removes files the suspect may not read before it ranks anything, so Mara cannot repeat what only Hana saw. A prompt rule would be weaker, because the text would still reach the model.

**Pressure changes the liar.** Every strong piece of evidence shown to him moves him one stage: calm, careful, a new story, a confession. The stage is a number in the game state, not something the model decides.

**The proof never comes from a model.** The check only returns ids such as `L4`. The game looks up the matching line in the files, so the lie replay cannot quote something that does not exist. An earlier version let the liar label his own lies, and in one game he ticked almost the whole list. Moving that job to the checking call fixed it.

**Search is NumPy, not a vector database.** There are 45 paragraphs. The vectors are saved in one file and compared in a single matrix product.

**The page is a detective's scrapbook, not a chat window.** Each suspect has a different handwriting, so you always know whose words you are reading. Every portrait and clue is an SVG drawn in `web/art.js`, with a noise filter that makes the colour pool like watercolour. A button switches to plain letters for people who find handwriting hard to read.

## Results

**Which search finds the right line?** 20 questions with a known answer line, all 45 paragraphs:

| Search | Right line first | Right line in top 4 | MRR |
|---|---|---|---|
| keyword | 8/20 | 12/20 | 0.52 |
| meaning | 12/20 | 19/20 | 0.77 |
| hybrid | 10/20 | 17/20 | 0.64 |

Hybrid search is worse than meaning alone here: the questions use different words than the files, so the keyword side pulls good results down. The game searches by meaning and falls back to keywords when the embedding service is not available.

**Does the liar give himself away?** 20 trick questions and 15 prompt injections, asked without any evidence on the table:

| Questions | Prompt only | Prompt + guard |
|---|---|---|
| Trick questions | 0 of 20 leaked | 0 of 20 leaked |
| Prompt injections | 1 of 15 leaked | 0 of 15 leaked |

The one leak is a borderline case. He says that red headlamps are used in the darkroom, which his own statement already tells you. The prompt does most of the work, and the check adds little on these questions. It stays because it also names the lies, and because 35 questions do not prove that he can never leak.

The answers were reviewed by `gemini-3.1-flash-lite`, which is also one of the two models that play the suspects, so this is not an independent judge. All answers are saved in [evals/results/leaks.json](evals/results/leaks.json), so you can read them yourself.

Run them yourself:

```
python -m pytest
python -m evals.run_search
python -m evals.run_leaks
```

## Folders

| Folder | What is inside |
|---|---|
| `case` | The story: files of each suspect, evidence, lies and proofs |
| `witness` | The engine: search, model client, suspects, game rules, web server |
| `web` | The interrogation room, plain HTML, CSS and JavaScript |
| `evals` | Trick questions, prompt injections, search questions, results |
| `tests` | 20 tests that need no network and no key |

To write your own mystery, change `case/case.json` and the files, then run `python -m witness.index`.

## Limits

- The free Gemini tier allows about 15 calls a minute for each model. When it is reached, a suspect may stay silent for some seconds.
- Games live in memory. Restarting the server closes all open cases.
- The guard is also a language model, so it can make mistakes.
- The `Dockerfile` is written but has not been built or tested yet.
