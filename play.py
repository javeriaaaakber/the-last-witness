"""Play in the terminal: python play.py"""
from witness.game import Game, GameError, World
from witness.llm import LLMError

HELP = """
One of these four people is lying. Find out who, and what they are hiding.
You have 40 questions and 2 accusations. Ask two people about the same moment and compare.

  mara / theo / selene / hana   choose who to talk to
  show <evidence>               put evidence on the table, for example: show roof
  board                         see the evidence you found
  accuse                        name the liar
  quit
Anything else is a question."""


def main():
    world = World()
    game = Game(world)
    people = world.cast.people
    print("\n" + "\n".join(world.case["intro"]) + "\n" + HELP)
    who, showing = "mara", None
    while not game.result:
        try:
            text = input(f"\n[{people[who]['name']}] > ").strip()
        except EOFError:
            return
        if not text:
            continue
        if text == "quit":
            return
        if text in people:
            who = text
            print(f"{people[who]['name']}: {people[who]['greeting']}")
        elif text == "board":
            for e in game.found:
                print(f"  {e}: {world.evidence[e]['text']}")
        elif text.startswith("show "):
            showing = text[5:].strip()
            print("Now ask your question.")
        elif text == "accuse":
            for a in world.case["accusations"]:
                print(f"  {a['id']}: {a['text']}")
            try:
                result = game.accuse(input("Who? ").strip(), input("What did they do? ").strip())
            except GameError as error:
                print(error)
                continue
            if not result["closed"]:
                print(result["message"])
                continue
            print("\n" + "\n".join(result["ending"]))
            for lie in result["replay"]:
                print(f"\nLIE, question {lie['turn']}: {lie['answer']}\nPROOF ({lie['source']}): {lie['proof']}")
        else:
            try:
                reply = game.ask(who, text, showing)
                print(f"{people[who]['name']}: {reply['answer']}")
                for card in reply["new_evidence"]:
                    print(f"  * new evidence [{card['id']}] {card['title']}: {card['text']}")
            except (GameError, LLMError) as error:
                print(error)
            showing = None


if __name__ == "__main__":
    main()
