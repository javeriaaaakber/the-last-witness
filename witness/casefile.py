"""Load the case and cut the files into small pieces that remember their line."""
import json
from dataclasses import dataclass

from . import config


@dataclass(frozen=True)
class Chunk:
    file: str   # for example "hana/fuse-board.md"
    line: int   # line number, starting at 1
    title: str
    text: str

    @property
    def owner(self):
        return self.file.split("/")[0]

    @property
    def id(self):
        return f"{self.file}:{self.line}"


def load_case():
    return json.loads((config.CASE_DIR / "case.json").read_text(encoding="utf-8"))


def load_chunks():
    """One paragraph is one chunk. Paragraphs in the files are short on purpose."""
    chunks = []
    for path in sorted(config.FILES_DIR.glob("*/*.md")):
        title = ""
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            line = line.strip()
            if line.startswith("# "):
                title = line[2:]
            elif line:
                file = f"{path.parent.name}/{path.name}"
                chunks.append(Chunk(file, number, title, line))
    return chunks


def find(chunks, file, anchor):
    """The chunk of one file that contains the anchor words."""
    for chunk in chunks:
        if chunk.file == file and anchor in chunk.text:
            return chunk
    raise ValueError(f"'{anchor}' is not in {file}")
