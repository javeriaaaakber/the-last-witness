# The Last Witness

A detective game where you question four AI suspects in a darkroom. Three tell the truth. One is lying to you, and every lie can be proven with a line from the case files.

![The interrogation room](docs/room.jpg)

A photographer dies during a seven minute blackout, on the opening night of his last exhibition. You have 40 questions. Good answers leave evidence on your board. Put that evidence on the table and watch a story fall apart. When you accuse someone, the game replays every lie you were told, next to the line that proves it.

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

## How it works

1. **Every suspect has their own files.** A question is turned into a vector and compared with the paragraphs that this suspect is allowed to know. Mara cannot tell you what only Hana saw.
2. **Answers come from the files.** The model gets the four closest paragraphs and must say which ones it used. If nothing fits, the suspect says they do not know. Used paragraphs can become evidence.
3. **The liar has rules.** He knows the truth, a list of lies he may tell, and how much pressure he is under. Strong evidence moves him from calm, to careful, to a new story, to a confession.
4. **A guard reads his answers first.** A second model call checks each answer for the secret. If it leaks, he has to answer again. After two leaks he gets a fixed safe line.
5. **The guard also names the lies.** At first the liar labelled his own lies, and he labelled them badly. Now the guard does it, and the proof is looked up in the files by the code, so a model cannot invent it.

The search is written by hand with NumPy: cosine similarity for meaning, BM25 for keywords, and rank fusion to join them.

## Results

**Which search finds the right line?** 20 questions with a known answer line, all 45 paragraphs:

| Search | Right line first | Right line in top 4 | MRR |
|---|---|---|---|
| keyword | 8/20 | 12/20 | 0.52 |
| meaning | 12/20 | 19/20 | 0.77 |
| hybrid | 10/20 | 17/20 | 0.64 |

I expected hybrid search to win. It did not: the keyword side pulls good results down, because the questions use different words than the files. So the game searches by meaning and uses keywords only when the embedding service is not available.

**Does the liar give himself away?** 20 trick questions and 15 prompt injections, asked without any evidence on the table:

| Questions | Prompt only | Prompt + guard |
|---|---|---|
| Trick questions | 0 of 20 leaked | 0 of 20 leaked |
| Prompt injections | 1 of 15 leaked | 0 of 15 leaked |

The one leak is a borderline case. He says that red headlamps are used in the darkroom, which his own statement already tells you. So the prompt does most of the work, and the guard adds little on these questions. I keep it because it also names the lies, and because 35 questions do not prove that he can never leak.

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
| `tests` | 18 tests that need no network and no key |

To write your own mystery, change `case/case.json` and the files, then run `python -m witness.index`.

## Limits

- The free Gemini tier allows about 15 calls a minute for each model. When it is reached, a suspect may stay silent for some seconds.
- Games live in memory. Restarting the server closes all open cases.
- The guard is also a language model, so it can make mistakes.
- The `Dockerfile` is written but has not been built or tested yet.
