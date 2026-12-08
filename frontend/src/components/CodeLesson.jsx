import { CoinAmount } from "./CoinAmount";
import { useState } from "react";
import { api } from "../api";
import { PuzzleActions } from "./PuzzleActions";

function formatValue(value) {
  if (typeof value === "boolean") return value ? "True" : "False";
  return JSON.stringify(value);
}

export function CodeLesson({
  puzzle,
  expandEditor,
  code,
  onEdit,
  solved,
  token,
  busy,
  perform,
  refresh,
  setNotice,
  onAttempt,
  onNext,
}) {
  const { lesson } = puzzle;
  const [report, setReport] = useState(null);
  const [saved, setSaved] = useState(false);
  function edit(value) {
    onEdit(value);
    setReport(null);
    setSaved(false);
  }

  async function run(action) {
    await perform(async () => {
      const result = await api(`/puzzles/${puzzle.id}/code`, {
        token,
        method: "POST",
        body: { action, code },
      });
      setSaved(true);
      setReport(action === "save" ? null : result);
      if (result.attempt) {
        onAttempt(result.attempt);
        await refresh(token);
        if (
          result.attempt.coins_awarded > 0 ||
          result.attempt.unlocked_mission_ids.length
        ) {
          const reward = result.attempt.coins_awarded;
          setNotice(
            <span>
              {result.attempt.unlocked_mission_ids.length
                ? "Mission complete. Your next mission is now unlocked."
                : "Puzzle cleared!"}
              {reward > 0 && (
                <>
                  {" "}
                  <CoinAmount amount={reward} reward />
                </>
              )}
            </span>,
          );
        }
      }
    });
  }

  return (
    <div className="code-lesson">
      <label htmlFor="lesson-code">Python code</label>
      <p id="console-help" className="muted">
        Use local variables and print(value) to debug. Finish with an expression
        or return value for the tests to check.
      </p>
      <textarea
        id="lesson-code"
        className={expandEditor ? "expanding-editor" : undefined}
        value={code}
        onChange={(event) => edit(event.target.value)}
        maxLength={512}
        rows={4}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        disabled={busy}
        aria-describedby="console-help"
      />
      <PuzzleActions
        coding
        solved={solved}
        busy={busy}
        canSubmit={Boolean(code.trim())}
        onSubmit={() => run("submit")}
        onRun={() => run("run")}
        onSave={() => run("save")}
        onReset={() => edit(lesson.starter)}
        onNext={onNext}
      />
      <div className="test-report" role="status">
        {saved && <p className="save-note">Draft saved.</p>}
        {report && (
          <>
            <h3>Test results</h3>
            <p>
              <strong>
                {report.status === "blocked"
                  ? "Blocked by console safety rules"
                  : report.status === "syntax_error"
                    ? "Python syntax error"
                    : `${report.cases.filter((test) => test.passed).length} of ${report.cases.length} visible tests passed`}
              </strong>
            </p>
            <p>
              {report.error ||
                (report.passed
                  ? "All tests passed."
                  : "Review the test results and try again.")}
            </p>
            {report.cases.map((test, index) => (
              <section className="test-case" key={index}>
                <h4>Test {index + 1} <span>{test.status === "skipped"
                  ? "Skipped"
                  : test.error ? "Error" : test.passed ? "Passed" : "Failed"}</span></h4>
                <dl>
                  <dt>Input</dt>
                  <dd><pre>{Object.entries(test.inputs)
                    .map(([name, value]) => `${name} = ${formatValue(value)}`)
                    .join("\n")}</pre></dd>
                  <dt>Expected</dt>
                  <dd><pre>{formatValue(test.expected)}</pre></dd>
                  <dt>{test.error ? "Error" : "Result"}</dt>
                  <dd><pre>{test.status === "skipped"
                    ? "Skipped before evaluation"
                    : test.error || formatValue(test.output)}</pre></dd>
                </dl>
                {test.debug?.length > 0 && (
                  <div className="test-debug">
                    <h5>Debug output</h5>
                    <pre aria-label="Debug output">{test.debug.join("\n")}</pre>
                  </div>
                )}
              </section>
            ))}
            {report.attempt?.is_correct && <p>Puzzle solved.</p>}
          </>
        )}
      </div>
    </div>
  );
}
