export function PuzzleActions({
  coding,
  solved,
  busy,
  canSubmit,
  onSubmit,
  onRun,
  onSave,
  onReset,
  onNext,
}) {
  return (
    <div className="puzzle-actions">
      <button
        type={coding ? "button" : "submit"}
        className={solved ? undefined : "primary"}
        onClick={onSubmit}
        disabled={busy || !canSubmit}
      >
        {coding
          ? solved ? "Submit code again" : "Submit code"
          : solved ? "Submit answer again" : "Submit answer"}
      </button>
      {coding && (
        <>
          <button type="button" onClick={onRun} disabled={busy || !canSubmit}>
            Run tests
          </button>
          <button type="button" onClick={onSave} disabled={busy}>
            Save draft
          </button>
          <button type="button" onClick={onReset} disabled={busy}>
            Reset to starter expression
          </button>
        </>
      )}
      {onNext && (
        <button type="button" className="primary" onClick={onNext} disabled={busy}>
          Next puzzle →
        </button>
      )}
    </div>
  );
}
