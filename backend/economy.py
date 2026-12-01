"""Coin rewards and hint inventory for playable challenges."""

from sqlalchemy import and_, case, func

from models import Mission, Puzzle, PuzzleAttempt

# Mission order and puzzle order identify each challenge across database seeds.
CHALLENGES = {
    (1, 1): (
        6, (3, 5, 8),
        ("Each five-bit group maps to one letter.",
         "A 0 contributes nothing to the total.",
         "On scrap paper, write the total for each group before consulting the alphabet."),
    ),
    (1, 2): (
        9, (4, 7, 10),
        ("Read the part after @ on each row.",
         "Uppercase and lowercase letters represent the same domain.",
         "Mark the sender and message criteria in separate columns, then look for an overlap."),
    ),
    (2, 1): (
        12, (5, 9, 13),
        ("Start from the path in the briefing, even if it appears later in the table.",
         "A Location value names another row by its path.",
         "Write your visited paths in order and use the status column to check where to stop."),
    ),
    (2, 2): (
        15, (6, 11, 16),
        ("Keep a separate tally for each device.",
         "Leave routine status checks out of your tally.",
         "At each successful login, check how many failures that device already had."),
    ),
    (5, 1): (
        18, (7, 13, 19),
        ("A forward shift is undone by moving the opposite way.",
         "Decode the tag before using the route table.",
         "Check both columns of each candidate row before copying its route ID."),
    ),
    (5, 2): (
        21, (8, 15, 22),
        ("Start times can depend on another action finishing.",
         "Draw an arrow from a prerequisite card to the card that depends on it.",
         "Cross out each card once it is placed, then see which remaining dependencies are satisfied."),
    ),
}

def challenge(mission, puzzle):
    return CHALLENGES.get((mission.mission_order, puzzle.puzzle_order), (0, (), ())) if mission.is_mvp else (0, (), ())


def puzzle_reward_totals(db, user_id=None):
    solved_query = db.query(PuzzleAttempt.user_id, PuzzleAttempt.puzzle_id).filter(PuzzleAttempt.is_correct.is_(True))
    if user_id is not None:
        solved_query = solved_query.filter(PuzzleAttempt.user_id == user_id)
    solved = solved_query.distinct().subquery()
    reward = case(*[
        (and_(Mission.mission_order == mission_order, Puzzle.puzzle_order == puzzle_order), entry[0])
        for (mission_order, puzzle_order), entry in CHALLENGES.items()
    ], else_=0)
    return (
        db.query(solved.c.user_id, func.sum(reward).label("coins"))
        .join(Puzzle, Puzzle.id == solved.c.puzzle_id)
        .join(Mission, Mission.id == Puzzle.mission_id)
        .filter(Mission.is_mvp.is_(True))
        .group_by(solved.c.user_id)
    )
