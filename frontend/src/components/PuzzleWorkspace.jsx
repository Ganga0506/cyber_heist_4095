import { useRef, useState } from "react";
import { guides, topics } from "../puzzleGuides";

function SourceLink({ source }) {
  return (
    <a href={source[1]} target="_blank" rel="noopener noreferrer">
      {source[0]} (opens in a new tab)
    </a>
  );
}

export function PuzzleWorkspace({ missionId, puzzle, children }) {
  const [view, setView] = useState("guide");
  const [topicId, setTopicId] = useState(null);
  const heading = useRef(null);
  const key = `${missionId}:${puzzle.puzzle_order}`;
  const guide = guides[puzzle.lesson ? `${key}:code` : key];
  const topic = topics[topicId];

  function openTopic(id) {
    setTopicId(id);
    heading.current.focus();
  }

  function topicLink(id) {
    return (
      <button
        type="button"
        className="topic-link"
        onClick={() => openTopic(id)}
      >
        {topics[id].title}
      </button>
    );
  }

  return (
    <>
      <div className="puzzle-views" role="group" aria-label="Puzzle views">
        <button
          type="button"
          aria-pressed={view === "guide"}
          onClick={() => setView("guide")}
        >
          Guide
        </button>
        <button
          type="button"
          aria-pressed={view === "console"}
          onClick={() => setView("console")}
        >
          Answer console
        </button>
      </div>
      <section
        className="puzzle-guide"
        hidden={view !== "guide"}
        aria-labelledby="guide-title"
      >
        {topic && (
          <button
            type="button"
            className="topic-link"
            onClick={() => openTopic(null)}
          >
            Back to puzzle guide
          </button>
        )}
        <h3 id="guide-title" ref={heading} tabIndex={-1}>
          {topic?.title ?? "Puzzle guide"}
        </h3>
        {topic ? (
          <>
            <p>{topic.explanation}</p>
            <h4>Worked example</h4>
            <pre>{topic.example}</pre>
            <h4>Related concepts</h4>
            <ul>
              {topic.related.map((id) => (
                <li key={id}>{topicLink(id)}</li>
              ))}
            </ul>
            <h4>Learn more</h4>
            <SourceLink source={topic.source} />
          </>
        ) : (
          <>
            <p>{puzzle.lesson?.objective ?? puzzle.description}</p>
            <div className="puzzle-guide-action">
              <button
                type="button"
                className="button primary"
                onClick={() => setView("console")}
              >
                {puzzle.lesson ? "Open code editor to submit" : "Open answer form to submit"}
              </button>
            </div>
            {puzzle.lesson ? (
              <p>{puzzle.lesson.explanation}</p>
            ) : (
              <>
                <h4>Puzzle briefing</h4>
                <pre>{puzzle.instructions}</pre>
              </>
            )}
            {guide && (
              <>
                <h4>What you need to know</h4>
                <ul>
                  {guide.topics.map((id) => (
                    <li key={id}>{topicLink(id)}</li>
                  ))}
                </ul>
                <h4>How to approach it</h4>
                <ol>
                  {guide.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <h4>Learn more</h4>
                <ul>
                  {guide.topics.map((id) => (
                    <li key={id}>
                      <SourceLink source={topics[id].source} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
      <section
        className="puzzle-console"
        hidden={view !== "console"}
        aria-label="Answer console"
      >
        {children}
      </section>
    </>
  );
}
