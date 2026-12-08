import { useEffect, useRef } from "react";
import { playTypedLines } from "../typing";

const terminalLines = [
  "route --scan silent-city",
  "Scanning sealed districts...",
  "[01] signal found",
  "[02] vault route encrypted",
  "Awaiting agent input",
];

export function WelcomePage() {
  const lineRefs = useRef([]);
  const cursorRef = useRef(null);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const typing = playTypedLines({
      lines: terminalLines,
      targets: lineRefs.current,
      options: {
        startMs: 180,
        commaPauseMs: 0,
        periodPauseMs: 0,
        linePauseMs: [450, 320, 320, 320, 0],
      },
      onComplete: () => { cursorRef.current?.removeAttribute("hidden"); },
    });
    return () => typing.stop();
  }, []);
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
      <div className="welcome-city">
        <div className="welcome-terminal">
          <div className="terminal-bar" aria-hidden="true">
            <span>RELAY / SECURE CHANNEL</span>
            <span>01:04</span>
          </div>
          <div className="terminal-body">
            <p className="sr-only">{"> route --scan silent-city\nScanning sealed districts...\n[01] signal found\n[02] vault route encrypted\nAwaiting agent input"}</p>
            <div aria-hidden="true">
              <p><span className="terminal-prompt">&gt;</span> <span ref={(node) => { lineRefs.current[0] = node; }}>{reduced ? terminalLines[0] : ""}</span></p>
              <p className="terminal-muted" ref={(node) => { lineRefs.current[1] = node; }}>{reduced ? terminalLines[1] : ""}</p>
              <p className="terminal-amber" ref={(node) => { lineRefs.current[2] = node; }}>{reduced ? terminalLines[2] : ""}</p>
              <p className="terminal-amber" ref={(node) => { lineRefs.current[3] = node; }}>{reduced ? terminalLines[3] : ""}</p>
              <p className="terminal-ready">
                <span ref={(node) => { lineRefs.current[4] = node; }}>{reduced ? terminalLines[4] : ""}</span>
                <span className="terminal-cursor" ref={cursorRef} hidden={!reduced} />
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
