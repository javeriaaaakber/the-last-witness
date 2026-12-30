"""One game: who was asked what, which evidence was found, and how it ends."""
import secrets
import time

from . import config
from .casefile import find, load_case, load_chunks
from .search import Library, words
from .suspects import Cast


class GameError(Exception):
    """The player did something the rules do not allow."""


def similar(first, second):
    """Shared words divided by all words. Good enough to notice a repeated question."""
    a, b = set(words(first)), set(words(second))
    return len(a & b) / len(a | b) if a | b else 0.0


class World:
    """Everything that is the same in every game."""

    def __init__(self):
        self.case = load_case()
        self.library = Library(load_chunks())
        self.cast = Cast(self.case, self.library)
        self.evidence = {e["id"]: e for e in self.case["evidence"]}
        self.where = {
            find(self.library.chunks, e["file"], e["anchor"]).id: e["id"] for e in self.case["evidence"]
        }

    def public_case(self):
        """What the player may see at the start. Nothing about the liar."""
        case = self.case
        return {
            "title": case["title"],
            "place": case["place"],
            "victim": case["victim"],
            "intro": case["intro"],
            "suspects": [{k: s[k] for k in ("id", "name", "role", "greeting")} for s in case["suspects"]],
            "accusations": case["accusations"],
            "evidence_total": len(case["evidence"]),
            "max_turns": config.MAX_TURNS,
        }


class Game:
    def __init__(self, world):
        self.world = world
        self.id = secrets.token_urlsafe(12)
        self.started = time.time()
        self.turns = []
        self.found = []
        self.shown = {}
        self.wrong = 0
        self.result = None

    def ask(self, who, question, evidence_id=None):
        if self.result:
            raise GameError("The case is closed.")
        if who not in self.world.cast.people:
            raise GameError("Nobody here has that name.")
        question = " ".join(question.split())
        if not question:
            raise GameError("Ask something first.")
        if len(question) > config.MAX_QUESTION:
            raise GameError(f"Keep your question under {config.MAX_QUESTION} characters.")
        if len(self.turns) >= config.MAX_TURNS:
            raise GameError("You have no questions left. Make your accusation.")
        evidence = None
        if evidence_id:
            if evidence_id not in self.found:
                raise GameError("You have not found that evidence yet.")
            evidence = self.world.evidence[evidence_id]

        history = [t for t in self.turns if t["suspect"] == who]
        shown = self.shown.get(who, set()) | ({evidence_id} if evidence_id else set())
        keys = sum(self.world.evidence[e]["key"] for e in shown)
        repeated = not evidence and any(similar(question, t["question"]) >= 0.8 for t in history)
        reply = self.world.cast.answer(who, question, history, evidence, keys, repeated=repeated)

        # Save only after the answer worked, so a failed call costs the player nothing.
        self.shown[who] = shown
        new = []
        for chunk in reply["sources"]:
            found = self.world.where.get(chunk.id)
            if found and found not in self.found:
                self.found.append(found)
                new.append(found)
        turn = {
            "suspect": who,
            "question": question,
            "evidence": evidence_id,
            "answer": reply["answer"],
            "sources": [self._source(c) for c in reply["sources"]],
            "lies": reply["lies"],
        }
        self.turns.append(turn)
        return {
            "answer": turn["answer"],
            "sources": turn["sources"],
            "new_evidence": [self._card(e) for e in new],
            "turns_left": config.MAX_TURNS - len(self.turns),
        }

    def accuse(self, who, accusation):
        if self.result:
            raise GameError("The case is closed.")
        truth = self.world.case["truth"]
        if who not in self.world.cast.people or accusation not in {a["id"] for a in self.world.case["accusations"]}:
            raise GameError("Choose a suspect and what they did.")
        right = who == truth["suspect"] and accusation == truth["accusation"]
        if not right:
            self.wrong += 1
            if self.wrong == 1:
                return {"closed": False, "message": "That does not fit. You have one accusation left."}
        self.result = "solved" if right else "lost"
        return {"closed": True, "solved": right, "ending": truth["ending"], "replay": self.replay(), "stats": self.stats()}

    def replay(self):
        """Every lie the player was told, next to the line that proves it."""
        out = []
        for number, turn in enumerate(self.turns, 1):
            for lie_id in turn["lies"]:
                lie, chunk = self.world.cast.proof(lie_id)
                out.append(
                    {
                        "turn": number,
                        "question": turn["question"],
                        "answer": turn["answer"],
                        "lie": lie["claim"],
                        "proof": chunk.text,
                        "source": f"{chunk.file}, line {chunk.line}",
                    }
                )
        return out

    def stats(self):
        return {
            "questions": len(self.turns),
            "evidence": len(self.found),
            "evidence_total": len(self.world.evidence),
            "lies": len(self.replay()),
            "minutes": max(1, round((time.time() - self.started) / 60)),
        }

    def _card(self, evidence_id):
        return {k: self.world.evidence[evidence_id][k] for k in ("id", "title", "text")}

    @staticmethod
    def _source(chunk):
        return {"title": chunk.title, "file": chunk.file, "line": chunk.line, "text": chunk.text}
