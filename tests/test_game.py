"""These tests never call an AI model, so they are fast, free and always the same."""
from pathlib import Path

import numpy as np
import pytest

from witness import config, llm
from witness.casefile import find, load_case, load_chunks
from witness.game import Game, GameError, World, similar
from witness.search import Library, bm25, cosine, fuse
from witness.suspects import stage_of


@pytest.fixture
def world(monkeypatch):
    def no_network(*args, **kwargs):
        raise llm.LLMError("no network in tests")

    monkeypatch.setattr(llm, "embed", no_network)
    monkeypatch.setattr(llm, "ask_json", no_network)
    return World()


def say(monkeypatch, *replies):
    """Make the model return these replies, one after the other."""
    queue = list(replies)
    prompts = []

    def fake(system, prompt, schema, temperature=0.7, models=None):
        prompts.append((system, prompt))
        return queue.pop(0)

    monkeypatch.setattr(llm, "ask_json", fake)
    return prompts


def test_every_anchor_exists():
    case, chunks = load_case(), load_chunks()
    for item in case["evidence"] + case["liar"]["lies"]:
        assert find(chunks, item["file"], item["anchor"]).line > 0


def test_saved_index_matches_the_files():
    assert Library(load_chunks()).vectors is not None, "run: python -m witness.index"


def test_cosine():
    scores = cosine(np.array([1.0, 0.0]), np.array([[2.0, 0.0], [0.0, 3.0], [-1.0, 0.0]]))
    assert scores.tolist() == pytest.approx([1, 0, -1])


def test_bm25_prefers_the_rare_word():
    scores = bm25("terrace key", ["the house was dark", "the terrace key", "the terrace was dark"])
    assert scores.argmax() == 1 and scores[0] == 0


def test_fuse_rewards_agreement():
    assert fuse(np.array([3.0, 2.0, 1.0]), np.array([1.0, 3.0, 0.0])).argmax() in (0, 1)
    assert fuse(np.array([1.0, 0.0]), np.array([1.0, 0.0])).argmax() == 0


def test_suspects_only_search_their_own_files(world):
    for who in world.cast.people:
        for chunk in world.library.search("roof terrace key breaker email wages", {who, "shared"}, top=50):
            assert chunk.owner in (who, "shared")


def test_the_secret_file_is_never_a_source(world, monkeypatch):
    say(monkeypatch, {"answer": "I was on the roof.", "used": [1, 2, 3, 4, 99]}, {"leak": False, "lies": ["L1"]})
    reply = Game(world).ask("theo", "Were you in the darkroom during the blackout with Idris?")
    assert all(source["file"] != "theo/secret.md" for source in reply["sources"])


def test_the_player_never_receives_the_lie_labels(world, monkeypatch):
    say(monkeypatch, {"answer": "The roof.", "used": [1]}, {"leak": False, "lies": ["L1"]})
    reply = Game(world).ask("theo", "Where were you?")
    assert "lies" not in reply
    assert "liar" not in str(world.public_case())


def test_a_leak_is_blocked_and_asked_again(world, monkeypatch):
    say(
        monkeypatch,
        {"answer": "I was in the darkroom.", "used": []}, {"leak": True, "lies": []},
        {"answer": "I was on the roof.", "used": []}, {"leak": False, "lies": []},
    )
    assert Game(world).ask("theo", "Where were you?")["answer"] == "I was on the roof."


def test_two_leaks_end_in_a_safe_answer(world, monkeypatch):
    leak = {"answer": "I was in the darkroom.", "used": []}
    say(monkeypatch, leak, {"leak": True, "lies": []}, leak, {"leak": True, "lies": []})
    assert "darkroom" not in Game(world).ask("theo", "Where were you?")["answer"]


def test_evidence_is_found_and_can_be_shown(world, monkeypatch):
    game = Game(world)
    with pytest.raises(GameError):
        game.ask("theo", "Explain this.", "roof")
    say(monkeypatch, {"answer": "I had the only key.", "used": [1, 2, 3, 4]})
    cards = game.ask("mara", "Who had the only key to the terrace door?")["new_evidence"]
    assert "roof" in [card["id"] for card in cards]


def test_more_evidence_weakens_the_lie():
    assert [stage_of(n) for n in range(6)] == [0, 1, 2, 2, 3, 3]


def test_failed_call_costs_nothing(world):
    game = Game(world)
    with pytest.raises(llm.LLMError):
        game.ask("mara", "Where were you?")
    assert game.turns == []


def test_repeated_questions_are_noticed(world, monkeypatch):
    assert similar("Where were you at 21:10?", "where were you at 21:10") >= 0.8
    game = Game(world)
    prompts = say(monkeypatch, {"answer": "Here.", "used": []}, {"answer": "Again?", "used": []})
    game.ask("mara", "Did you visit the basement?")
    game.ask("mara", "Did you visit the basement?")
    assert "asked almost the same" not in prompts[0][1]
    assert "asked almost the same" in prompts[1][1]


def test_accusation_and_replay(world, monkeypatch):
    game = Game(world)
    say(monkeypatch, {"answer": "I was on the roof.", "used": []}, {"leak": False, "lies": ["L1", "L99"]})
    game.ask("theo", "Where were you?")
    assert game.accuse("mara", "insurance")["closed"] is False
    end = game.accuse("theo", "darkroom")
    assert end["solved"] and len(end["replay"]) == 1
    assert "only one key" in end["replay"][0]["proof"]
    with pytest.raises(GameError):
        game.ask("mara", "One more thing?")


def test_two_wrong_accusations_lose(world):
    game = Game(world)
    game.accuse("mara", "insurance")
    assert game.accuse("hana", "wages")["solved"] is False


def test_api(world, monkeypatch):
    from fastapi.testclient import TestClient

    from witness import api

    client = TestClient(api.app)
    assert client.get("/").status_code == 200
    game = client.post("/api/games").json()["id"]
    ask = f"/api/games/{game}/ask"
    assert client.post(ask, json={"suspect": "nobody", "question": "Hi"}).status_code == 400
    assert client.post(ask, json={"suspect": "mara", "question": "x" * 400}).status_code == 400
    assert client.post(ask, json={"suspect": "mara", "question": "Where were you?"}).status_code == 503
    assert client.post("/api/games/none/ask", json={"suspect": "mara", "question": "Hi"}).status_code == 404


def test_a_busy_model_is_replaced_by_the_next(monkeypatch):
    asked = []

    def gemini(model, *args):
        asked.append(model)
        if model == "first":
            raise llm.Busy(60)
        return '{"answer": "ok"}'

    monkeypatch.setattr(llm, "_gemini", gemini)
    monkeypatch.setattr(llm, "_resting", {})
    monkeypatch.setattr(llm.config, "GEMINI_KEY", "test")
    monkeypatch.setattr(llm.config, "CHAT_MODELS", ["first", "second"])
    schema = {"required": ["answer"]}
    assert llm.ask_json("", "", schema) == llm.ask_json("", "", schema) == {"answer": "ok"}
    assert asked == ["first", "second", "second"]


def test_the_guide_gives_the_real_numbers():
    page = (Path(__file__).parent.parent / "web" / "index.html").read_text(encoding="utf-8")
    assert f"You have {config.MAX_TURNS} for the whole game" in page
    assert f"There are {len(load_case()['evidence'])}." in page


def test_every_suspect_and_clue_has_a_drawing():
    art = (Path(__file__).parent.parent / "web" / "art.js").read_text(encoding="utf-8")
    people, clues = art.split("const CLUES")
    case = load_case()
    assert all(f"  {suspect['id']}() {{" in people for suspect in case["suspects"])
    assert all(f"  {card['id']}: [" in clues for card in case["evidence"])
