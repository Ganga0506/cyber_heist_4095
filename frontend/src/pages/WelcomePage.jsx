export function WelcomePage() {
  return (
    <section className="welcome-page">
      <div className="welcome-copy">
        <p className="eyebrow">A CYBERSECURITY PUZZLE ADVENTURE</p>
        <h1>
          The city holds secrets.
          <br />
          <span className="accent">Crack your way in.</span>
        </h1>
        <p>
          Step into the shadows of a locked-down digital city. Decode hidden
          messages, unravel the clues, and work your way to the vault.
        </p>
        <div className="welcome-actions">
          <a className="button primary" href="#/register">
            Start your heist ↗
          </a>
          <a className="button" href="#/login">
            I already have an account →
          </a>
        </div>
        <div className="welcome-features">
          <span>Decode the evidence</span>
          <span>Unlock new territory</span>
          <span>Climb the ranks</span>
        </div>
      </div>
      <div className="welcome-city" aria-hidden="true">
        <div className="welcome-terminal">
          <div className="terminal-bar">
            <span>RELAY / SECURE CHANNEL</span>
            <span>01:04</span>
          </div>
          <div className="terminal-body">
            <p>
              <span className="terminal-prompt">&gt;</span> route --scan
              silent-city
            </p>
            <p className="terminal-muted">Scanning sealed districts...</p>
            <p>
              <span className="terminal-amber">[01]</span> signal found
            </p>
            <p>
              <span className="terminal-amber">[02]</span> vault route encrypted
            </p>
            <p className="terminal-ready">
              Awaiting agent input
              <span className="terminal-cursor" />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
