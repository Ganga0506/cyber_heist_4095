import { useRef, useState } from "react";
import { api } from "../api";

export function DailyPuzzle({ token, refresh, perform }) {
  const dialog = useRef(null);
  const [puzzle, setPuzzle] = useState(null);
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const completed = puzzle?.coins_awarded != null;

  async function load() {
    setPuzzle(null);
    setChoice(null);
    setPuzzle(await api("/daily-puzzle", { token }));
  }

  async function run(action) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await perform(async () => {
        try {
          await action();
        } catch (err) {
          if (err.status === 401) throw err;
          setError(err.message);
        }
      });
    } finally {
      setBusy(false);
    }
  }

  async function send(action) {
    await run(async () => {
      let result;
      try {
        result = await api(`/daily-puzzle/${action}`, {
          token,
          method: "POST",
          body: action === "hint" ? { day: puzzle.day } : { day: puzzle.day, choice },
        });
      } catch (err) {
        if (err.status !== 409) throw err;
        await load();
        setFeedback("A new daily puzzle is ready.");
        return;
      }
      setPuzzle(result);
      if (result.coins_awarded != null) {
        await refresh();
      } else if (action === "answer") {
        setFeedback("Incorrect. Try again.");
      }
    });
  }

  return (
    <>
      <button
        className="button primary daily-puzzle-trigger"
        type="button"
        aria-disabled={busy}
        onClick={() => {
          if (busy) return;
          dialog.current.showModal();
          void run(load);
        }}
      >
        Daily Puzzle
      </button>
      <dialog ref={dialog} className="panel daily-puzzle" aria-labelledby="daily-puzzle-title">
        <header className="daily-puzzle-header">
          <h2 id="daily-puzzle-title">Daily Puzzle</h2>
          <button type="button" className="button" aria-label="Close daily puzzle" onClick={() => dialog.current.close()}>
            ×
          </button>
        </header>
        {error && <p role="alert">{error}</p>}
        {feedback && <p role="status">{feedback}</p>}
        {!puzzle && (busy ? (
          <p role="status">Loading today’s puzzle…</p>
        ) : (
          <button type="button" className="button" onClick={() => run(load)}>Retry</button>
        ))}
        {completed && (
          <div role="status">
            <p><strong>Completed today · {puzzle.coins_awarded} coins earned</strong></p>
            <p>{puzzle.explanation}</p>
          </div>
        )}
        {puzzle && !completed && (
          <form onSubmit={(event) => { event.preventDefault(); void send("answer"); }}>
            <p>{puzzle.bonus ? "Bonus day · " : ""}{puzzle.reward} coins for solving</p>
            <fieldset className="daily-puzzle-choices" disabled={busy}>
              <legend>{puzzle.prompt}</legend>
              {puzzle.choices.map((label, index) => (
                <label key={label}>
                  <input type="radio" name="daily-choice" checked={choice === index} onChange={() => setChoice(index)} />
                  {label}
                </label>
              ))}
            </fieldset>
            {puzzle.hint && <p role="status">{puzzle.hint}</p>}
            <div className="daily-puzzle-actions">
              <button type="submit" className="button primary" disabled={busy || choice == null}>Submit answer</button>
              {!puzzle.hint && (
                <button type="button" className="button" disabled={busy} onClick={() => send("hint")}>
                  Use hint ({puzzle.hint_reward}-coin reward)
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
