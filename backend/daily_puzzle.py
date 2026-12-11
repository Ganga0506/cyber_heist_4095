"""Generate one shared, beginner-friendly puzzle per UTC day."""

from datetime import date
from random import SystemRandom

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import Field
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from database import get_db
from gameplay import RequestBody, current_user, lock_player
from models import DailyPuzzle, DailyPuzzleProgress, User, utc_now

router = APIRouter(prefix="/api/daily-puzzle")
random = SystemRandom()


def email_puzzle():
    team = random.choice(("billing", "library", "support", "events", "records"))
    trusted = f"{team}.example"
    addresses = [f"{name}@{trusted}" for name in random.sample(("help", "desk", "info", "team"), 3)]
    suspicious = f"help@{team}-{random.choice(('verify', 'update', 'notice'))}.example"
    return (
        f"Your directory lists {trusted} as the team's only email domain. Which sender address uses a lookalike domain?",
        addresses + [suspicious], suspicious,
        "Compare the full text after @ with the directory entry.",
        "A similar-looking domain can belong to someone else. Compare the full domain with a trusted directory.",
    )


def permission_puzzle():
    task, answer = random.choice((
        ("read its contents without changing it", "Read only"),
        ("change its contents without sharing it", "Read and edit"),
        ("send a read-only link without editing the file", "Read and share"),
    ))
    file = random.choice(("inventory", "schedule", "checklist", "meeting notes", "budget"))
    return (
        f"A teammate needs to {task} in the {file} file. Which option gives them only the access they need?",
        ["Read only", "Read and edit", "Read and share", "Full control"], answer,
        "Start with read access and add only the action the teammate needs.",
        "Least privilege means granting only the access needed for a task.",
    )


def timeline_puzzle():
    events = random.sample(("Settings opened", "File downloaded", "Report viewed", "Folder opened", "Profile updated"), 4)
    hour = random.randrange(24)
    minutes = random.sample(range(60), len(events))
    position = random.randrange(len(events))
    order = ("first", "second", "third", "last")[position]
    answer = events[sorted(range(len(events)), key=minutes.__getitem__)[position]]
    clues = "\n".join(f"{hour:02}:{minute:02}  {event}" for minute, event in zip(minutes, events))
    return (
        f"Which event happened {order}?\n\n{clues}", events, answer,
        "The events are in the same hour. Sort them by the minute shown.",
        "Sorting timestamps helps reconstruct what happened in an activity log.",
    )


def instructions_puzzle():
    start, added, removed = (random.randint(2, 9) for _ in range(3))
    answer = start * 2 + added - removed
    if answer < 0:
        start += 4
        answer += 8
    alternatives = random.sample([value for value in range(max(0, answer - 4), answer + 5) if value != answer], 3)
    return (
        f"A scan queue starts with {start} files. Duplicate each entry once, add {added} files, then remove {removed}. How many entries remain?",
        [str(value) for value in [answer, *alternatives]], str(answer),
        "Duplicating each entry once doubles the starting count.",
        f"Follow the instructions in order. Doubling gives {start * 2}, adding gives {start * 2 + added}, and removing leaves {answer}.",
    )


def binary_puzzle():
    number = random.randint(5, 15)
    alternatives = random.sample([value for value in range(4, 17) if value != number], 3)
    return (
        f"Which decimal number matches the binary value {number:b}?", [str(value) for value in [number, *alternatives]], str(number),
        "The place values from right to left are 1, 2, 4, and 8. Add the ones marked 1.",
        "Binary uses powers of two. Each 1 contributes its place value to the total.",
    )


GENERATORS = (email_puzzle, permission_puzzle, timeline_puzzle, instructions_puzzle, binary_puzzle)


def puzzle_for_day(db, day):
    puzzle = db.get(DailyPuzzle, day)
    if puzzle is not None:
        return puzzle
    prompt, choices, answer, hint, explanation = GENERATORS[day.toordinal() % len(GENERATORS)]()
    random.shuffle(choices)
    content = {
        "prompt": prompt, "choices": choices, "answer": choices.index(answer),
        "hint": hint, "explanation": explanation,
    }
    db.execute(insert(DailyPuzzle).values(
        day=day, content=content, reward=10 if random.randrange(5) == 0 else 5,
    ).on_conflict_do_nothing(index_elements=[DailyPuzzle.day]))
    return db.get(DailyPuzzle, day)


def puzzle_view(puzzle, progress):
    content = puzzle.content
    hint_used = bool(progress and progress.hint_used)
    awarded = progress.coins_awarded if progress else None
    return {
        "day": puzzle.day,
        "prompt": content["prompt"],
        "choices": content["choices"],
        "bonus": puzzle.reward == 10,
        "reward": puzzle.reward // 2 if hint_used else puzzle.reward,
        "hint_reward": puzzle.reward // 2,
        "hint": content["hint"] if hint_used else None,
        "coins_awarded": awarded,
        "explanation": content["explanation"] if awarded is not None else None,
    }


class PuzzleDay(RequestBody):
    day: date


class PuzzleAnswer(PuzzleDay):
    choice: int = Field(strict=True, ge=0, le=3)


@router.get("")
def get_daily_puzzle(response: Response, user: User = Depends(current_user), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store"
    day = utc_now().date()
    puzzle = puzzle_for_day(db, day)
    result = puzzle_view(puzzle, db.get(DailyPuzzleProgress, (user.id, day)))
    db.commit()
    return result


def play(db, user, day, choice=None):
    lock_player(db, user)
    if day != utc_now().date():
        raise HTTPException(409, "A new daily puzzle is available.")
    puzzle = puzzle_for_day(db, day)
    progress = db.get(DailyPuzzleProgress, (user.id, day))
    if progress is None:
        progress = DailyPuzzleProgress(user_id=user.id, day=day, hint_used=False)
    already_completed = progress.coins_awarded is not None
    correct = choice == puzzle.content["answer"] and not already_completed
    if not already_completed:
        if choice is None:
            progress.hint_used = True
            db.add(progress)
        elif correct:
            progress.coins_awarded = puzzle.reward // 2 if progress.hint_used else puzzle.reward
            db.add(progress)
    result = {**puzzle_view(puzzle, progress), "correct": correct}
    db.commit()
    return result


@router.post("/hint")
def use_hint(body: PuzzleDay, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return play(db, user, body.day)


@router.post("/answer")
def submit_answer(body: PuzzleAnswer, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return play(db, user, body.day, body.choice)
