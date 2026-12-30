"""Small client for the free Gemini API, with Groq as a backup."""
import json
import re
import time

import httpx
import numpy as np

from . import config

GEMINI = "https://generativelanguage.googleapis.com/v1beta/models/"
GROQ = "https://api.groq.com/openai/v1/chat/completions"


_resting = {}  # model name -> time when it may be asked again


class LLMError(Exception):
    """No model could answer."""


class Busy(LLMError):
    """The free limit is reached. The API says how many seconds to wait."""

    def __init__(self, seconds):
        super().__init__(f"limit reached, wait {seconds:.0f} s")
        self.seconds = seconds


def _post(url, headers, body):
    try:
        reply = httpx.post(url, headers=headers, json=body, timeout=config.TIMEOUT)
    except httpx.HTTPError as error:
        raise LLMError(type(error).__name__) from None
    if reply.status_code == 429:
        hint = re.search(r"retry in ([\d.]+)s", reply.text)
        raise Busy(float(hint[1]) + 1 if hint else 20)
    if reply.status_code != 200:
        raise LLMError(f"status {reply.status_code}")
    return reply.json()


def _gemini(model, system, prompt, schema, temperature):
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
            "responseSchema": schema,
        },
    }
    data = _post(f"{GEMINI}{model}:generateContent", {"x-goog-api-key": config.GEMINI_KEY}, body)
    parts = data["candidates"][0]["content"]["parts"]
    return "".join(part.get("text", "") for part in parts)


def _groq(system, prompt, schema, temperature):
    body = {
        "model": config.GROQ_MODEL,
        "temperature": temperature,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": f"{system}\nReply with JSON for this schema: {json.dumps(schema)}"},
            {"role": "user", "content": prompt},
        ],
    }
    data = _post(GROQ, {"Authorization": f"Bearer {config.GROQ_KEY}"}, body)
    return data["choices"][0]["message"]["content"]


def ask_json(system, prompt, schema, temperature=0.7, models=None):
    """Ask for JSON. A model that is over its limit rests, and the next one answers."""
    tries = {}
    if config.GEMINI_KEY:
        for name in models or config.CHAT_MODELS:
            tries[name] = lambda name=name: _gemini(name, system, prompt, schema, temperature)
    if config.GROQ_KEY and not models:
        tries["groq"] = lambda: _groq(system, prompt, schema, temperature)
    if not tries:
        raise LLMError("no API key in .env")

    problem = None
    deadline = time.monotonic() + config.MAX_WAIT
    while True:
        for name, attempt in tries.items():
            if _resting.get(name, 0) > time.monotonic():
                continue
            try:
                data = json.loads(attempt())
                if isinstance(data, dict) and all(key in data for key in schema.get("required", [])):
                    return data
                problem = "answer did not match the schema"
            except Busy as error:
                problem = error
                _resting[name] = time.monotonic() + error.seconds
            except (LLMError, json.JSONDecodeError, KeyError, IndexError) as error:
                problem = error
                _resting[name] = time.monotonic() + 3
        now = time.monotonic()
        pause = max(0.5, min(_resting.get(name, 0) for name in tries) - now)
        if now + pause > deadline:
            raise LLMError(f"no model could answer: {problem}")
        time.sleep(pause)


def embed(texts, task):
    """Turn texts into vectors. task is RETRIEVAL_DOCUMENT or RETRIEVAL_QUERY."""
    if not config.GEMINI_KEY:
        raise LLMError("no Gemini key for embeddings")
    model = f"models/{config.EMBED_MODEL}"
    body = {
        "requests": [
            {
                "model": model,
                "content": {"parts": [{"text": text}]},
                "taskType": task,
                "outputDimensionality": config.EMBED_SIZE,
            }
            for text in texts
        ]
    }
    data = _post(
        f"{GEMINI}{config.EMBED_MODEL}:batchEmbedContents", {"x-goog-api-key": config.GEMINI_KEY}, body
    )
    return np.array([item["values"] for item in data["embeddings"]], dtype=np.float32)
