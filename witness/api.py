"""The web server: python -m uvicorn witness.api:app"""
from collections import OrderedDict

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import config
from .game import Game, GameError, World
from .llm import LLMError

app = FastAPI(title="The Last Witness")
world = World()
games: OrderedDict[str, Game] = OrderedDict()
MAX_GAMES = 200


class Question(BaseModel):
    suspect: str
    question: str = Field(max_length=1000)
    evidence: str | None = None


class Accusation(BaseModel):
    suspect: str
    accusation: str


def get_game(game_id):
    if game_id not in games:
        raise HTTPException(404, "This case file is gone. Start again.")
    return games[game_id]


@app.get("/api/case")
def read_case():
    return world.public_case()


@app.post("/api/games")
def new_game():
    game = Game(world)
    games[game.id] = game
    while len(games) > MAX_GAMES:
        games.popitem(last=False)  # forget the oldest game
    return {"id": game.id}


@app.post("/api/games/{game_id}/ask")
def ask(game_id: str, body: Question):
    try:
        return get_game(game_id).ask(body.suspect, body.question, body.evidence)
    except GameError as error:
        raise HTTPException(400, str(error)) from None
    except LLMError:
        raise HTTPException(503, "They look away and say nothing. Wait a moment and ask again.") from None


@app.post("/api/games/{game_id}/accuse")
def accuse(game_id: str, body: Accusation):
    try:
        return get_game(game_id).accuse(body.suspect, body.accusation)
    except GameError as error:
        raise HTTPException(400, str(error)) from None


@app.get("/")
def home():
    return FileResponse(config.ROOT / "web" / "index.html")


app.mount("/static", StaticFiles(directory=config.ROOT / "web"), name="static")
