import { useEffect, useRef, useState } from "react";
import { RelayMark } from "../components/RelayMark";
import { missionStory, prologueScenes } from "../story";
import { playTypedLines } from "../typing";

const TITLE_DECODE_MS = 1750;
const BODY_START_MS = TITLE_DECODE_MS;
const SCENE_LEAVE_MS = 250;
const REDUCED_FADE_MS = 150;
const glyphs = "#%+?01<>";
const cityNodes = [
  { id: 1, x: 65, y: 272, labelX: 42, labelY: 304 },
  { id: 2, x: 160, y: 177, labelX: 130, labelY: 151 },
  { id: 3, x: 255, y: 250, labelX: 202, labelY: 283 },
  { id: 4, x: 344, y: 135, labelX: 290, labelY: 109 },
  { id: 5, x: 428, y: 220, labelX: 385, labelY: 251 },
];
const mapSignal = "SIGNAL FOUND";
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function scramble(text, resolved, tick) {
  return Array.from(text, (char, index) =>
    char === " " || index < resolved ? char : glyphs[(index * 5 + tick) % glyphs.length],
  ).join("");
}

function magnetic(event) {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const bounds = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mag-x", `${((event.clientX - bounds.left) / bounds.width - 0.5) * 10}px`);
  event.currentTarget.style.setProperty("--mag-y", `${((event.clientY - bounds.top) / bounds.height - 0.5) * 8}px`);
}

function clearMagnet(event) {
  event.currentTarget.style.removeProperty("--mag-x");
  event.currentTarget.style.removeProperty("--mag-y");
}

export function StoryIntro({ onFinish }) {
  const [step, setStep] = useState(0);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const [hidden, setHidden] = useState(document.hidden);
  const [leaving, setLeaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const root = useRef(null);
  const cityMap = useRef(null);
  const cityNodeVisuals = useRef([]);
  const mapSignalVisual = useRef(null);
  const overMap = useRef(false);
  const heading = useRef(null);
  const labelVisual = useRef(null);
  const titleVisual = useRef(null);
  const lineVisuals = useRef([]);
  const textAnimation = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const pointerFrame = useRef(0);
  const timer = useRef(null);
  const scene = prologueScenes[step];

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const visibility = () => {
      setHidden(document.hidden);
      const active = timer.current;
      if (!active) return;
      cancelAnimationFrame(active.frame);
      active.frame = 0;
      active.last = 0;
      if (!document.hidden) active.frame = requestAnimationFrame(active.tick);
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      if (timer.current) cancelAnimationFrame(timer.current.frame);
    };
  }, []);

  function waitVisible(duration, done) {
    if (timer.current) cancelAnimationFrame(timer.current.frame);
    const active = { frame: 0, last: 0, elapsed: 0, tick: null };
    active.tick = (time) => {
      if (document.hidden) return;
      if (active.last) active.elapsed += time - active.last;
      active.last = time;
      if (active.elapsed >= duration) {
        timer.current = null;
        done();
      } else {
        active.frame = requestAnimationFrame(active.tick);
      }
    };
    timer.current = active;
    if (!document.hidden) active.frame = requestAnimationFrame(active.tick);
  }

  useEffect(() => {
    heading.current?.focus();
    let activeLine = -1;
    const typing = playTypedLines({
      lines: scene.lines,
      targets: lineVisuals.current,
      options: {
        startMs: BODY_START_MS,
        characterMs: 28,
        commaPauseMs: 90,
        periodPauseMs: 150,
        linePauseMs: 180,
      },
      onActiveLine: (active) => {
        if (active === activeLine) return;
        activeLine = active;
        lineVisuals.current.forEach((line, index) => {
          line?.classList.toggle("story-line-active", index === active);
        });
      },
    });
    textAnimation.current = typing;
    if (reduced) {
      labelVisual.current.textContent = scene.signal;
      titleVisual.current.textContent = scene.title;
      mapSignalVisual.current.textContent = mapSignal;
      return () => {
        typing.stop();
        textAnimation.current = null;
      };
    }
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    function paint(time) {
      const labelProgress = Math.min(1, time / 700);
      labelVisual.current.textContent = scramble(scene.signal, Math.floor(labelProgress * scene.signal.length), Math.floor(time / 75));
      const resolved = Math.min(scene.title.length, Math.floor(time / TITLE_DECODE_MS * scene.title.length));
      const display = scramble(scene.title, resolved, Math.floor(time / 75));
      if (titleVisual.current.textContent !== display) titleVisual.current.textContent = display;
      if (step === 1) {
        const mapProgress = Math.min(1, time / 700);
        mapSignalVisual.current.textContent = scramble(mapSignal, Math.floor(mapProgress * mapSignal.length), Math.floor(time / 75));
      }
    }
    function draw(time) {
      if (document.hidden) {
        frame = 0;
        return;
      }
      if (last) elapsed += time - last;
      last = time;
      paint(elapsed);
      if (elapsed < TITLE_DECODE_MS)
        frame = requestAnimationFrame(draw);
      else frame = 0;
    }
    frame = requestAnimationFrame(draw);
    const visibility = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (!document.hidden && elapsed < TITLE_DECODE_MS)
        frame = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
      typing.stop();
      textAnimation.current = null;
    };
  }, [step, reduced, scene]);

  useEffect(() => {
    if (reduced) return;
    const node = root.current;
    const size = { width: node.clientWidth, height: node.clientHeight };
    const resize = new ResizeObserver(() => {
      size.width = node.clientWidth;
      size.height = node.clientHeight;
    });
    resize.observe(node);
    const animate = () => {
      pointerFrame.current = 0;
      if (document.hidden) return;
      const x = current.current.x += (pointer.current.x - current.current.x) * 0.13;
      const y = current.current.y += (pointer.current.y - current.current.y) * 0.13;
      node.style.setProperty("--spot-dx", `${x * size.width / 2}px`);
      node.style.setProperty("--spot-dy", `${y * size.height / 2}px`);
      node.style.setProperty("--shift-x", `${x * 15}px`);
      node.style.setProperty("--shift-y", `${y * 10}px`);
      const mapBounds = cityMap.current?.getBoundingClientRect();
      if (mapBounds?.width) {
        const bounds = node.getBoundingClientRect();
        const cursorX = bounds.left + (x + 1) * bounds.width / 2;
        const cursorY = bounds.top + (y + 1) * bounds.height / 2;
        cityNodes.forEach((district, index) => {
          const distance = Math.hypot(
            cursorX - (mapBounds.left + district.x / 500 * mapBounds.width),
            cursorY - (mapBounds.top + district.y / 430 * mapBounds.height),
          );
          const near = overMap.current ? Math.max(0, 0.45 * (1 - distance / 150)) : 0;
          cityNodeVisuals.current[index]?.style.setProperty("--near", near.toFixed(2));
        });
      }
      if (Math.abs(pointer.current.x - x) > 0.003 || Math.abs(pointer.current.y - y) > 0.003)
        pointerFrame.current = requestAnimationFrame(animate);
    };
    const move = (event) => {
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      const bounds = node.getBoundingClientRect();
      pointer.current = {
        x: Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1)),
        y: Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1)),
      };
      overMap.current = true;
      if (!pointerFrame.current && !document.hidden) pointerFrame.current = requestAnimationFrame(animate);
    };
    const leave = () => {
      pointer.current = { x: 0, y: 0 };
      overMap.current = false;
      if (!pointerFrame.current && !document.hidden) pointerFrame.current = requestAnimationFrame(animate);
    };
    const visibility = () => {
      if (document.hidden) cancelAnimationFrame(pointerFrame.current);
      pointerFrame.current = 0;
      if (!document.hidden) pointerFrame.current = requestAnimationFrame(animate);
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", visibility);
      resize.disconnect();
      cancelAnimationFrame(pointerFrame.current);
    };
  }, [reduced]);

  function ripple(event) {
    if (reduced || !event.isPrimary) return;
    const bounds = root.current.getBoundingClientRect();
    const mark = document.createElement("span");
    mark.className = "story-ripple";
    mark.style.left = `${event.clientX - bounds.left}px`;
    mark.style.top = `${event.clientY - bounds.top}px`;
    mark.setAttribute("aria-hidden", "true");
    mark.addEventListener("animationend", () => mark.remove(), { once: true });
    root.current.append(mark);
  }

  function finish() {
    onFinish();
    window.location.hash = "/";
  }

  function next() {
    if (leaving) return;
    setEntering(false);
    setLeaving(true);
    waitVisible(reduced ? REDUCED_FADE_MS : SCENE_LEAVE_MS, () => {
      if (step === prologueScenes.length - 1) return finish();
      setStep((value) => value + 1);
      setLeaving(false);
      setEntering(true);
      waitVisible(reduced ? REDUCED_FADE_MS : SCENE_LEAVE_MS, () => {
        setEntering(false);
      });
    });
  }

  useEffect(() => {
    const keydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
        return;
      }
      if (!["Enter", " "].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
      const control = event.target instanceof Element
        ? event.target.closest("button, a, input, textarea, select, summary")
        : null;
      if (control?.textContent === "Skip intro") return;
      if (textAnimation.current?.finishLine()) {
        event.preventDefault();
        return;
      }
      if (control) return;
      event.preventDefault();
      next();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  return (
    <section ref={root} onPointerDown={ripple}
      className={`story-intro${leaving ? " story-leaving" : ""}${entering ? " story-entering" : ""}${reduced ? " story-reduced" : ""}${hidden ? " story-paused" : ""}`}
      data-scene={step}
      aria-labelledby="story-title">
      <div className="story-backdrop" aria-hidden="true" />
      <div className="story-grid" aria-hidden="true" />
      <div className="story-scanner" aria-hidden="true" />
      <svg ref={cityMap} className="story-city-map" viewBox="0 0 500 430" aria-hidden="true" focusable="false">
        <text className="story-map-heading" x="42" y="38">SILENT CITY / DISTRICT GRID</text>
        <path className="story-city-streets" d="M36 90h121m-73 0v92m120-72h137m-54 0v83m91-35h77M34 338h145m-67-50v50m93 0h235m-72-89v89" />
        <path className="story-city-links" d="M65 272h47v-95h48h49v73h46h49V135h40h42v85h42" />
        <path className="story-city-open-route" pathLength="100" d="M65 272h47v-95h48" />
        {cityNodes.map((district, index) => (
          <g key={district.id} className={`story-city-node story-city-node-${district.id}`}
            ref={(element) => { cityNodeVisuals.current[index] = element; }}>
            <circle className="story-node-halo" cx={district.x} cy={district.y} r="16" />
            <circle className="story-node-ring" cx={district.x} cy={district.y} r="12" />
            <circle className="story-node-core" cx={district.x} cy={district.y} r="4" />
            <text x={district.labelX} y={district.labelY}>{missionStory[district.id].location.toUpperCase()}</text>
          </g>
        ))}
        <circle className="story-city-ping" cx="65" cy="272" r="20" />
        <text className="story-map-decode" ref={mapSignalVisual} x="42" y="329">{reduced ? mapSignal : scramble(mapSignal, 0, 0)}</text>
        <g className="story-map-readout story-map-readout-0"><text x="42" y="67">0/5 DISTRICTS ONLINE</text></g>
        <g className="story-map-readout story-map-readout-1"><text x="42" y="67">SIGNAL FOUND</text></g>
        <g className="story-map-readout story-map-readout-2"><text x="42" y="67">ROUTE OPEN</text></g>
        <path className="story-trace-baseline" d="M42 385H458" />
        <path className="story-trace-flat" d="M42 385h90l7-2 7 4 8-2h80l7-2 7 4 8-2h242" />
        <path className="story-trace-spike" d="M42 385h90l9-2 8 4 12-2h33l9-22 10 44 10-22h45l8-3 8 6 8-3h164" />
      </svg>
      <div className="story-copy">
        <div key={scene.signal} className="story-scene story-scene-current">
          <div className="story-channel"><RelayMark /><span>RELAY / SECURE CHANNEL</span></div>
          <p className="stage-kicker"><span className="sr-only">{scene.signal}</span><span ref={labelVisual} aria-hidden="true">{reduced ? scene.signal : scramble(scene.signal, 0, 0)}</span></p>
          <h1 id="story-title" ref={heading} tabIndex={-1}>
            <span className="sr-only">{scene.title}</span>
            <span ref={titleVisual} aria-hidden="true">{reduced ? scene.title : scramble(scene.title, 0, 0)}</span>
          </h1>
          <div className="story-message">
            {scene.lines.map((line, index) => (
              <div key={`${step}-${index}`}>
                <p className="sr-only">{line}</p>
                <p className="story-line"
                  ref={(element) => { lineVisuals.current[index] = element; }} aria-hidden="true">{reduced ? line : ""}</p>
              </div>
            ))}
          </div>
          <nav className="story-signal" aria-label="Signal progress">
            {prologueScenes.map((item, index) => (
              <span key={item.signal} className={index <= step ? "received" : ""} aria-current={index === step ? "step" : undefined}>
                <i aria-hidden="true" /> <span className="sr-only">Scene {index + 1} of {prologueScenes.length}</span>
              </span>
            ))}
          </nav>
          <div className="story-actions">
            <button type="button" className="primary story-action" disabled={leaving} onPointerMove={magnetic} onPointerLeave={clearMagnet} onClick={next}>
              {step === prologueScenes.length - 1 ? "ENTER MISSION CONTROL" : "Next scene"}
            </button>
            <button type="button" className="story-action" onPointerMove={magnetic} onPointerLeave={clearMagnet} onClick={finish}>Skip intro</button>
          </div>
        </div>
      </div>
    </section>
  );
}
