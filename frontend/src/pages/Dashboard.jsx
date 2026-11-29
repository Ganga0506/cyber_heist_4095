import { useState } from "react";
import { MissionMap } from "../components/MissionMap";
export function Dashboard({ missions, progress, loading }) {
  const completed =
    progress?.missions.filter((m) => m.status === "completed").length || 0;
  const next = missions.find((m) =>
    progress?.missions.some(
      (p) =>
        p.mission_id === m.id &&
        ["available", "in_progress"].includes(p.status),
    ),
  );
  const [selectedId, setSelectedId] = useState(null);
  const selected =
    missions.find((m) => m.id === (selectedId ?? next?.id)) || missions[0];
  const saved = progress?.missions.find((m) => m.mission_id === selected?.id);
  const playable = selected?.is_mvp && saved && saved.status !== "locked";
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
            href={next ? `#/missions/${next.id}` : "#/leaderboard"}
          >
            {next ? "Continue operation" : "View your ranking"}{" "}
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
              const status = progress?.missions.find(
                (p) => p.mission_id === mission.id,
              )?.status;
              const locked = !mission.is_mvp || !status || status === "locked";
              return (
                <li key={mission.id}>
                  <button
                    type="button"
                    className={`campaign-tile ${locked ? "tile-locked" : ""}`}
                    aria-pressed={selected?.id === mission.id}
                    onClick={() => setSelectedId(mission.id)}
                  >
                    <span className="tile-emblem" aria-hidden="true">
                      {status === "completed"
                        ? "\u2713"
                        : locked
                          ? "\u25c6"
                          : "\u25b6"}
                    </span>
                    <strong>{mission.title}</strong>
                    <small>
                      {!mission.is_mvp
                        ? "Coming soon"
                        : status === "completed"
                          ? "Cleared"
                          : locked
                            ? "Locked"
                            : status === "in_progress"
                              ? "In progress"
                              : "Ready"}
                    </small>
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
            progress={progress}
            selectedId={selected?.id}
            onSelect={setSelectedId}
          />
          <aside
            className="panel location-detail"
            aria-label="Selected location"
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="eyebrow">
              LOCATION {String(selected.mission_order).padStart(2, "0")}
            </p>
            <div
              className={`location-emblem ${playable ? "unlocked" : ""}`}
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
              {!selected.is_mvp
                ? "Uncharted territory"
                : saved?.status?.replaceAll("_", " ") || "Loading"}
            </span>
            <h2>{selected.title}</h2>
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
            {playable ? (
              <a className="button primary" href={`#/missions/${selected.id}`}>
                {saved.status === "completed"
                  ? "Revisit location"
                  : saved.status === "in_progress"
                    ? "Resume mission"
                    : "Enter mission"}{" "}
                ↗
              </a>
            ) : (
              <p className="lock-explanation">
                {!selected.is_mvp
                  ? "This district is coming in a future chapter. Your current route follows locations 01 → 02 → 05."
                  : `Clear ${selected.id === 2 ? "location 01" : "location 02"} to open this territory.`}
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
