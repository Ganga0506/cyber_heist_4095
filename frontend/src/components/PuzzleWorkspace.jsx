import { useRef, useState } from "react";
import { guides, topics } from "../puzzleGuides";
import { missionStory } from "../story";
import { RelayMark } from "./RelayMark";

function SourceLink({ source }) {
  return (
    <a href={source[1]} target="_blank" rel="noopener noreferrer">
      {source[0]} (opens in a new tab)
    </a>
  );
}

export function PuzzleWorkspace({ missionId, puzzle, solution, solved, children }) {
  const [topicId, setTopicId] = useState(null);
  const heading = useRef(null);
  const key = `${missionId}:${puzzle.puzzle_order}`;
  const guide = guides[puzzle.lesson ? `${key}:code` : key];
  const topic = topics[topicId ?? guide?.topics[0]];
  const relay = missionStory[missionId]?.puzzles[puzzle.puzzle_order];

  function openTopic(id) {
    setTopicId(id);
    requestAnimationFrame(() => heading.current?.focus());
  }

  return (
    <>
      {relay && (
        <aside className="relay-note" aria-label="Relay's note">
          <RelayMark />
          <div>
            <p className="eyebrow">RELAY'S NOTE</p>
            <p>{relay.note}</p>
            {solved && <p className="relay-reaction">{relay.solved}</p>}
          </div>
        </aside>
      )}
      <section className="puzzle-briefing" aria-label="Puzzle briefing">
        <p>{puzzle.lesson?.objective ?? puzzle.description}</p>
        {puzzle.lesson ? (
          <p>{puzzle.lesson.explanation}</p>
        ) : (
          <pre>{puzzle.instructions}</pre>
        )}
      </section>
      <section className="puzzle-console" aria-label="Answer console">
        {children}
      </section>
      {solution && (
        <section className="solution-reference" aria-label="Solved answer">
          <h3>{puzzle.lesson ? "Example solution" : "Correct answer"}</h3>
          <pre>{solution.answer}</pre>
        </section>
      )}
      {(topic || solution) && (
        <details className="puzzle-guide">
          <summary>Cyber guide</summary>
          <div className="guide-content">
            {solution && (
              <section>
                <h3>Why the answer works</h3>
                <p>{solution.explanation}</p>
              </section>
            )}
            {topic && (
              <section>
                <h3 ref={heading} tabIndex={-1}>{topic.title}</h3>
                <p>{topic.explanation}</p>
                <h4>Worked example</h4>
                <pre>{topic.example}</pre>
                <h4>How to approach it</h4>
                <ol>
                  {guide.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
                {guide.topics.length > 1 && (
                  <>
                    <h4>Explore another topic</h4>
                    <ul>
                      {guide.topics.filter((id) => topics[id] !== topic).map((id) => (
                        <li key={id}>
                          <button type="button" className="topic-link" onClick={() => openTopic(id)}>
                            {topics[id].title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <h4>Learn more</h4>
                <SourceLink source={topic.source} />
              </section>
            )}
          </div>
        </details>
      )}
    </>
  );
}
