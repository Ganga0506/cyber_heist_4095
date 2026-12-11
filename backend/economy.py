"""Coin rewards and hint inventory for playable challenges."""

from sqlalchemy import and_, case, func

from models import DailyPuzzleProgress, Mission, Puzzle, PuzzleAttempt

# Mission order and puzzle order identify each challenge across database seeds.
CHALLENGES = {
    (1, 1): (
        6, (3, 5, 8),
        ("Run the starter and compare the test outputs.",
         "Replace the quoted example with the variable encoded. Leave the variable unquoted.",
         "Enter decode64(encoded) to decode the current test input."),
    ),
    (1, 2): (
        9, (4, 7, 10),
        ("Compare both the From and Reply-To domains with the trusted directory.",
         "Use lower on both sides of each exact comparison.",
         "Join the sender comparison and the reply comparison with and."),
    ),
    (2, 1): (
        12, (5, 9, 13),
        ("Match the target method and path against the route table.",
         "Follow the gateway request ID to the matching upstream record.",
         "Join the gateway scope and the matching upstream series and serial with hyphens."),
    ),
    (2, 2): (
        15, (6, 11, 16),
        ("Filter upstream rows by service and response status.",
         "Use the request ID to find the matching gateway entry.",
         "Confirm the route, then join the request ID, gateway span, and upstream receipt with colons."),
    ),
    (3, 1): (
        16, (6, 11, 17),
        ("The binary key's set bits determine how far the letters moved.",
         "Add only the place values marked one, then move letters backward.",
         "Undo that shift with alphabet wraparound before reversing the intermediate text."),
    ),
    (3, 2): (
        16, (6, 12, 17),
        ("Both recorded fingerprints need to agree with the same trusted reference.",
         "Compare the opening eight characters of each digest, ignoring letter case.",
         "Normalize the reference once, check both sources separately, and require both matches."),
    ),
    (4, 1): (
        17, (6, 12, 18),
        ("Start by keeping only the auditor rows, then check each row's permission bits.",
         "Check the auditor rows against both required and forbidden permissions.",
         "Decode each group of the matching record tag using binary place values."),
    ),
    (4, 2): (
        17, (6, 12, 19),
        ("Decide which conditions every account needs and which only some roles need.",
         "An auditor qualifies directly; an analyst also needs recorded approval.",
         "Group the eligible role paths, then require the shared account and permission checks."),
    ),
    (5, 1): (
        18, (7, 13, 19),
        ("You need one token from each earlier mission.",
         "Find the manifest row whose note suffix and key serial match the reconstructed clues.",
         "Join the bay, full access note, and full key with colons."),
    ),
    (5, 2): (
        21, (8, 15, 22),
        ("Check the first and last stages and whether the report was logged.",
         "The middle stage must be preserve when evidence_required is True and verify when it is False.",
         "Group the two middle-stage paths with or and require the shared conditions with and."),
    ),
}


def challenge(mission, puzzle):
    return CHALLENGES.get((mission.mission_order, puzzle.puzzle_order), (0, (), ())) if mission.is_mvp else (0, (), ())


def daily_reward_totals(db, user_id=None):
    rewards = db.query(DailyPuzzleProgress.user_id, func.sum(DailyPuzzleProgress.coins_awarded).label("coins"))
    if user_id is not None:
        rewards = rewards.filter(DailyPuzzleProgress.user_id == user_id)
    return rewards.group_by(DailyPuzzleProgress.user_id)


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
