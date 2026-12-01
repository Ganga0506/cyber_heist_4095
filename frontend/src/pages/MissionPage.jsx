import { CoinAmount } from "../components/CoinAmount";
import { HintShop } from "../components/HintShop";
import { PuzzleWorkspace } from "../components/PuzzleWorkspace";
import { useEffect, useState } from "react";
import { api } from "../api";
import { CodeLesson } from "../components/CodeLesson";
import { missionActions, missionPrerequisite } from "../campaign";

export function MissionPage({
  id,
  missions,
  token,
  progress,
  busy,
  perform,
  refresh,
  setNotice,
}) {
  const [mission, setMission] = useState(null),
    [locked, setLocked] = useState(false),
    [loading, setLoading] = useState(true),
    [selected, setSelected] = useState(0),
    [answers, setAnswers] = useState({}),
    [codeEdits, setCodeEdits] = useState({}),
    [feedback, setFeedback] = useState({}),
    [completion, setCompletion] = useState(null);
  const saved = progress?.missions.find((m) => m.mission_id === id);
  async function load() {
    setLoading(true);
    await perform(async () => {
      let started;
      try {
        started = await api(`/missions/${id}/start`, { token, method: "POST" });
      } catch (error) {
        if (error.status !== 403) throw error;
        setLocked(true);
        return;
      }
      setLocked(false);
      const detail = await api(`/missions/${id}`, { token });
      await refresh(token);
      setMission(detail);
      const firstUnsolved = detail.puzzles.findIndex((p) =>
        started.puzzles.some((item) => item.puzzle_id === p.id && !item.solved),
      );
      setSelected(Math.max(0, firstUnsolved));
    });
    setLoading(false);
  }
  useEffect(() => {
    if (token) load();
    else setLoading(false);
  }, [id, token]);
  if (!token)
    return (
      <section className="empty panel">
        <p className="eyebrow">AGENT ACCESS REQUIRED</p>
        <h1>Identify yourself, agent.</h1>
        <p>Log in to start this mission or resume saved progress.</p>
        <a className="button primary" href="#/login">
          Log in ↗
        </a>
      </section>
    );
  if (loading)
    return (
      <div className="empty panel" role="status">
        Retrieving mission briefing…
      </div>
    );
  if (!mission) {
    const entry = missions.find((item) => item.id === id);
    const prerequisite = locked && missionPrerequisite(missions, entry);
    const prerequisiteStatus = progress?.missions.find(
      (item) => item.mission_id === prerequisite?.id,
    )?.status;
    const action = missionActions[prerequisiteStatus];
    return (
      <section className="empty panel">
        <h1>
          {locked
            ? `${entry?.title ?? "Mission"} is locked`
            : "Mission unavailable"}
        </h1>
        {locked && (
          <p>
            {prerequisite
              ? `Complete ${prerequisite.title} to unlock this mission.`
              : "Check mission control for available missions."}
          </p>
        )}
        <div className="actions">
          {action && (
            <a
              className="button primary"
              href={`#/missions/${prerequisite.id}`}
            >
              {action} ↗
            </a>
          )}
          <a className="button" href="#/">
            Back to missions
          </a>
          {!locked && (
            <button disabled={busy} onClick={load}>
              Retry briefing
            </button>
          )}
        </div>
      </section>
    );
  }
  const puzzle = mission.puzzles[selected],
    puzzleProgress = saved?.puzzles.find((p) => p.puzzle_id === puzzle?.id),
    solved = puzzleProgress?.solved,
    complete = saved?.status === "completed";
  const lessons = mission.puzzles.filter((p) => p.lesson);
  const next = progress?.missions.find(
    (item) => item.mission_order > mission.mission_order &&
      ["available", "in_progress"].includes(item.status),
  );
  const unlockedId = completion?.missionId === id
    ? completion.unlockedIds[0]
    : null;
  const nextId = unlockedId ?? next?.mission_id;
  const nextTitle = missions.find((item) => item.id === nextId)?.title ?? next?.title;
  function recordCompletion(attempt) {
    if (attempt.mission.status === "completed" && !attempt.already_solved)
      setCompletion({ missionId: id, unlockedIds: attempt.unlocked_mission_ids });
  }
  const lessonSolved = (p) =>
    saved?.puzzles.some((item) => item.puzzle_id === p.id && item.solved);
  async function submit(e) {
    e.preventDefault();
    await perform(async () => {
      const result = await api(`/puzzles/${puzzle.id}/attempts`, {
        token,
        method: "POST",
        body: { answer: answers[puzzle.id] || "" },
      });
      recordCompletion(result);
      setFeedback((old) => ({
        ...old,
        [puzzle.id]: {
          correct: result.is_correct,
          text: result.is_correct
            ? result.already_solved
              ? "Puzzle already solved."
              : "Access granted. Puzzle solved."
            : "Access denied. Take another look at the clues and try again.",
        },
      }));
      if (result.coins_awarded > 0 || result.mission.status === "completed")
        setNotice(
          <span>
            {result.mission.status !== "completed"
              ? "Puzzle cleared!"
              : result.unlocked_mission_ids.length
                ? "Mission complete. Your next mission is now unlocked."
                : "Mission complete."}
            {result.coins_awarded > 0 && (
              <>
                {" "}
                <CoinAmount amount={result.coins_awarded} reward />
              </>
            )}
          </span>,
        );
      await refresh(token);
    });
  }
  return (
    <>
      <a className="back-link" href="#/">
        ← Back to mission control
      </a>
      <div className="page-heading mission-briefing">
        <div>
          <p className="eyebrow">
            MISSION {String(mission.mission_order).padStart(2, "0")} /{" "}
            {mission.topic}
          </p>
          <h1>{mission.title}</h1>
          <p>{mission.description}</p>
        </div>
        <span className={`badge ${complete ? "success" : ""}`}>
          {complete ? "Completed" : "In progress"}
        </span>
      </div>
      {complete && (
        <section className="victory-screen" aria-labelledby="victory-title">
          <div className="victory-crest" aria-hidden="true">
            &#10003;
          </div>
          <h2 id="victory-title">
            {mission.mission_order === 5 ? "Campaign complete!" : "Mission accomplished."}
          </h2>
          <p>
            {mission.mission_order === 5
              ? "Congratulations! You completed the Cyber Heist campaign."
              : unlockedId
                ? `Congratulations! ${nextTitle} is unlocked.`
                : nextId
                  ? `Congratulations! Continue to ${nextTitle}.`
                  : "Congratulations! Mission complete."}
          </p>
          <div className="victory-rewards">
            <span>{mission.puzzles.length} puzzles cleared</span>
            {progress?.mission_coin_reward > 0 && (
              <span>
                Mission bonus{" "}
                <CoinAmount amount={progress.mission_coin_reward} reward />
              </span>
            )}
          </div>
          {lessons.length > 0 && (
            <details>
              <summary>Mission recap</summary>
              <ul>
                {lessons.map(({ id, lesson }) => (
                  <li key={id}>{lesson.recap}</li>
                ))}
              </ul>
            </details>
          )}
          <a
            className="button primary"
            href={nextId && mission.mission_order !== 5 ? `#/missions/${nextId}` : "#/leaderboard"}
          >
            {nextId && mission.mission_order !== 5
              ? `Go to ${nextTitle}`
              : "View leaderboard"}{" "}
            <span aria-hidden="true">&#9654;</span>
          </a>
        </section>
      )}
      <div className="play-layout">
        <aside className="panel puzzle-nav">
          <p className="eyebrow">MISSION OBJECTIVES</p>
          {progress?.mission_coin_reward != null && (
            <p>
              Mission reward{" "}
              <CoinAmount amount={progress.mission_coin_reward} reward />
            </p>
          )}
          <p>
            {mission.puzzles.filter(lessonSolved).length} of{" "}
            {mission.puzzles.length} {lessons.length ? "lessons" : "puzzles"}{" "}
            complete
          </p>
          {mission.puzzles.length > 0 && (
            <progress
              className="puzzle-track"
              aria-label="Puzzles completed"
              value={mission.puzzles.filter(lessonSolved).length}
              max={mission.puzzles.length}
            />
          )}
          {mission.puzzles.map((p, i) => (
            <button
              key={p.id}
              aria-current={selected === i ? "step" : undefined}
              disabled={Boolean(
                p.lesson &&
                !lessonSolved(p) &&
                mission.puzzles
                  .slice(0, i)
                  .some((previous) => !lessonSolved(previous)),
              )}
              onClick={() => setSelected(i)}
            >
              <span className="objective-number">
                {saved?.puzzles.find((s) => s.puzzle_id === p.id)?.solved
                  ? "✓"
                  : `0${i + 1}`}
              </span>
              <span>{p.lesson?.title ?? p.title}</span>
            </button>
          ))}
          <p className="save-note">
            {lessons.length
              ? "Run tests, submit code, or save a draft to resume from another visit."
              : "Progress saves after every answer. You can leave and return any time."}
          </p>
        </aside>
        {puzzle ? (
          <article className="panel puzzle-panel" key={puzzle.id}>
            <div className="card-top">
              <span className="eyebrow">
                PUZZLE {selected + 1} OF {mission.puzzles.length}
              </span>
              {puzzleProgress?.coin_reward > 0 && (
                <span className="puzzle-reward">
                  {solved ? "Reward earned" : "Puzzle reward"}{" "}
                  <CoinAmount amount={puzzleProgress.coin_reward} reward />
                </span>
              )}
            </div>
            <h2>{puzzle.lesson?.title ?? puzzle.title}</h2>
            <PuzzleWorkspace missionId={id} puzzle={puzzle}>
              {puzzle.lesson ? (
                <CodeLesson
                  puzzle={puzzle}
                  code={
                    codeEdits[puzzle.id] ??
                    puzzleProgress?.draft ??
                    puzzle.lesson.starter
                  }
                  onEdit={(code) =>
                    setCodeEdits((old) => ({ ...old, [puzzle.id]: code }))
                  }
                  solved={solved}
                  token={token}
                  busy={busy}
                  perform={perform}
                  refresh={refresh}
                  setNotice={setNotice}
                  onAttempt={recordCompletion}
                  onNext={solved && selected < mission.puzzles.length - 1
                    ? () => setSelected(selected + 1)
                    : null}
                />
              ) : (
                <>
                  {solved ? (
                    <div className="solved-message" role="status">
                      <span aria-hidden="true">&#10003;</span>
                      <span>
                        <strong>Puzzle solved.</strong> You can check another answer without changing your score.
                      </span>
                    </div>
                  ) : null}
                  <form onSubmit={submit} aria-busy={busy}>
                      <label htmlFor="answer">Submit your answer</label>
                      <p id="answer-help" className="muted">
                        Submit the format requested in the briefing. Capitalization
                        and surrounding spaces don’t matter.
                      </p>
                      <input
                        id="answer"
                        value={answers[puzzle.id] || ""}
                        onChange={(e) =>
                          setAnswers((old) => ({
                            ...old,
                            [puzzle.id]: e.target.value,
                          }))
                        }
                        required
                        maxLength={4096}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Enter your answer"
                        aria-describedby="answer-help"
                      />
                      <div className="actions puzzle-actions">
                        <button
                          className={!solved || selected === mission.puzzles.length - 1 ? "primary" : undefined}
                          disabled={busy || !answers[puzzle.id]?.trim()}
                        >
                          {busy ? "Checking…" : solved ? "Check answer again" : "Check answer"} ↗
                        </button>
                        {solved && selected < mission.puzzles.length - 1 && (
                          <button className="primary" type="button" onClick={() => setSelected(selected + 1)}>
                            Next puzzle →
                          </button>
                        )}
                      </div>
                    </form>
                  {feedback[puzzle.id] && !feedback[puzzle.id].correct && (
                    <p
                      className="answer-feedback incorrect"
                      role="status"
                    >
                      {feedback[puzzle.id].text}
                    </p>
                  )}
                </>
              )}
            </PuzzleWorkspace>
          </article>
        ) : (
          <div className="empty panel">
            No puzzles are available for this mission.
          </div>
        )}
        {puzzleProgress?.hint_prices?.length > 0 && (
          <aside className="mission-tools" aria-label="Mission tools">
            <HintShop
              puzzleId={puzzle.id}
              prices={puzzleProgress.hint_prices}
              hints={puzzleProgress.purchased_hints ?? []}
              coins={progress.coins}
              token={token}
              busy={busy}
              perform={perform}
              refresh={refresh}
            />
          </aside>
        )}
      </div>
    </>
  );
}
