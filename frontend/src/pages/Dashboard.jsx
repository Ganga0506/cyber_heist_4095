import { useRef, useState } from "react";
import { MissionMap } from "../components/MissionMap";
import {
  missionActions,
  missionLabels,
  missionPrerequisite,
  nextMission,
} from "../campaign";

export function Dashboard({ missions, progress, loading }) {
  const completed =
    progress?.missions.filter((m) => m.status === "completed").length || 0;
  const next = nextMission(progress);
  const [selectedId, setSelectedId] = useState(null);
  const detailHeading = useRef(null);
  const states = Object.fromEntries(
    missions.map((mission) => [
      mission.id,
      progress?.missions.find((item) => item.mission_id === mission.id)
        ?.status ?? (mission.is_mvp ? "locked" : "future"),
    ]),
  );
  const selected =
    missions.find(
      (mission) => mission.id === (selectedId ?? next?.mission_id),
    ) || missions[0];
  const saved = progress?.missions.find(
    (item) => item.mission_id === selected?.id,
  );
  const state = states[selected?.id];
  const action = missionActions[state];
  const prerequisite =
    state === "locked" && missionPrerequisite(missions, selected);
  function selectMission(id) {
    setSelectedId(id);
    requestAnimationFrame(() => detailHeading.current?.focus());
  }
  const solved = saved?.puzzles.filter((p) => p.solved).length || 0;
  return (
    <>
      <section className="game-stage">
        <div className="game-stage-copy">
          <p className="stage-kicker">Campaign / The Silent City</p>
          <h1>
            Mission control<span className="accent">.</span>
          </h1>
          {next && <p className="stage-mission">{next.title}</p>}
          <a
            className="button primary stage-launch"
            href={next ? `#/missions/${next.mission_id}` : "#/leaderboard"}
          >
            {next?.status === "in_progress"
              ? "Resume operation"
              : next
                ? "Continue operation"
                : "View your ranking"}{" "}
            <span aria-hidden="true">&#9654;</span>
          </a>
          <a className="story-replay" href="#/intro">
            Replay prologue
          </a>
        </div>
        <div className="stage-stats" aria-label="Campaign progress">
          <span>
            <strong>
              {completed} / {missions.filter((m) => m.is_mvp).length}
            </strong>{" "}
            territories cleared
          </span>
          <span>
            <strong>
              {progress?.puzzles_solved ?? 0} /{" "}
              {missions
                .filter((m) => m.is_mvp)
                .reduce((count, m) => count + m.puzzle_count, 0)}
            </strong>{" "}
            puzzles solved
          </span>
        </div>
      </section>
      {missions.length > 0 && (
        <section className="campaign-strip" aria-label="Mission selection">
          <h2>Campaign route</h2>
          <ol>
            {missions.map((mission) => {
              const status = states[mission.id];
              return (
                <li key={mission.id}>
                  <button
                    type="button"
                    className={`campaign-tile tile-${status}`}
                    aria-pressed={selected?.id === mission.id}
                    aria-controls="location-detail"
                    onClick={() => selectMission(mission.id)}
                  >
                    <span className="tile-emblem" aria-hidden="true">
                      {status === "completed"
                        ? "✓"
                        : missionActions[status]
                          ? "▶"
                          : "◇"}
                    </span>
                    <strong>{mission.title}</strong>
                    <small>{missionLabels[status]}</small>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {loading ? (
        <div className="empty panel" role="status">
          Charting your route…
        </div>
      ) : !missions.length ? (
        <div className="empty panel">
          <h2>Map unavailable</h2>
          <p>Reconnect to retrieve your operation.</p>
        </div>
      ) : (
        <div className="map-layout">
          <MissionMap
            missions={missions}
            states={states}
            selectedId={selected?.id}
            onSelect={selectMission}
          />
          <aside
            className="panel location-detail"
            id="location-detail"
            aria-label="Selected location"
          >
            <p className="eyebrow">
              LOCATION {String(selected.mission_order).padStart(2, "0")}
            </p>
            <div
              className={`location-emblem ${action ? "unlocked" : ""}`}
              aria-hidden="true"
            >
              {saved?.status === "completed"
                ? "✓"
                : selected.id === 5
                  ? "♜"
                  : "◇"}
            </div>
            <span
              className={`badge ${saved?.status === "completed" ? "success" : ""}`}
            >
              {missionLabels[state]}
            </span>
            <h2 tabIndex={-1} ref={detailHeading}>
              {selected.title}
            </h2>
            <p>{selected.description}</p>
            <p className="detail-topic">{selected.topic}</p>
            <div className="mission-progress">
              <span>
                {solved} / {selected.puzzle_count} puzzles solved
              </span>
            </div>
            <progress
              aria-label={`${selected.title} progress`}
              value={solved}
              max={selected.puzzle_count || 1}
            />
            {action ? (
              <a className="button primary" href={`#/missions/${selected.id}`}>
                {action} ↗
              </a>
            ) : (
              <p className="lock-explanation">
                {prerequisite ? (
                  <>
                    Complete{" "}
                    <button
                      type="button"
                      className="topic-link"
                      onClick={() => selectMission(prerequisite.id)}
                    >
                      {prerequisite.title}
                    </button>{" "}
                    to unlock this mission.
                  </>
                ) : state === "future" ? (
                  "This mission is coming soon."
                ) : (
                  "This mission is locked."
                )}
              </p>
            )}
            <a className="map-rank-link" href="#/leaderboard">
              View agent leaderboard →
            </a>
          </aside>
        </div>
      )}
    </>
  );
}
