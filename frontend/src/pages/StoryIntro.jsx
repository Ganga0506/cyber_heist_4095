import { useEffect, useRef, useState } from "react";

const scenes = [
  {
    title: "The city went silent",
    message:
      "I'm Relay, the last courier still on the route. The Silent City stopped answering an hour ago. Its emergency archives are sealed inside the vault.",
  },
  {
    title: "Follow the signal",
    message:
      "I picked up a scrambled message on the outskirts. Start there. Each cleared puzzle earns coins, and finishing a mission opens the next district.",
  },
  {
    title: "Your first assignment",
    message:
      "I'll brief you at every challenge. Use the guide to learn the rules, work through the clues, and submit what you uncover. Ready to find out who locked the city down?",
  },
];

export function StoryIntro() {
  const [step, setStep] = useState(0);
  const heading = useRef(null);
  const scene = scenes[step];
  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  return (
    <section className="story-intro" aria-labelledby="story-title">
      <div
        key={step}
        className={`story-shot story-shot-${step}`}
        aria-hidden="true"
      />
      <div className="story-copy">
        <p className="stage-kicker">
          Prologue · {step + 1} of {scenes.length}
        </p>
        <h1 id="story-title" ref={heading} tabIndex={-1}>
          {scene.title}
        </h1>
        <p className="story-message">{scene.message}</p>
        <div className="story-actions">
          {step === scenes.length - 1 ? (
            <a className="button primary" href="#/">
              Enter mission control
            </a>
          ) : (
            <>
              <button
                type="button"
                className="primary"
                onClick={() => setStep(step + 1)}
              >
                Next scene
              </button>
              <a className="button" href="#/">
                Skip intro
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
