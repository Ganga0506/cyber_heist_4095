// Shared, visibility-aware typing timeline for the prologue and landing terminal.
export function typingTimeline(lines, {
  startMs = 0,
  characterMs = 35,
  commaPauseMs = 140,
  periodPauseMs = 240,
  linePauseMs = 260,
} = {}) {
  let time = startMs;
  return lines.map((line, index) => {
    const marks = Array.from(line, (char) => {
      time += characterMs;
      const shownAt = time;
      if (char === ",") time += commaPauseMs;
      if (char === ".") time += periodPauseMs;
      return shownAt;
    });
    const end = marks.at(-1) ?? time;
    time += Array.isArray(linePauseMs) ? (linePauseMs[index] ?? 0) : linePauseMs;
    return { marks, end };
  });
}

export function playTypedLines({ lines, targets, options, onActiveLine, onComplete }) {
  const schedule = typingTimeline(lines, options);
  const end = schedule.at(-1)?.end ?? 0;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let skipped = 0;
  let playhead = 0;
  let complete = false;

  function paint(time) {
    playhead = time;
    const nextLine = schedule.findIndex((line) => time <= line.end);
    onActiveLine?.(nextLine < 0 ? lines.length - 1 : nextLine);
    lines.forEach((line, index) => {
      const count = schedule[index].marks.findIndex((mark) => mark > time);
      const visible = line.slice(0, count < 0 ? line.length : count);
      if (targets[index]?.textContent !== visible) targets[index].textContent = visible;
    });
    if (!complete && time >= end) {
      complete = true;
      onComplete?.();
    }
  }

  function tick(time) {
    if (document.hidden) {
      frame = 0;
      return;
    }
    if (last) elapsed += time - last;
    last = time;
    paint(elapsed + skipped);
    frame = complete ? 0 : requestAnimationFrame(tick);
  }

  function visibility() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (!document.hidden && !complete) frame = requestAnimationFrame(tick);
  }

  function finishAll() {
    if (complete) return;
    cancelAnimationFrame(frame);
    frame = 0;
    skipped += Math.max(0, end - playhead);
    paint(end);
  }

  function changedMotion() {
    if (motion.matches) finishAll();
  }

  document.addEventListener("visibilitychange", visibility);
  motion.addEventListener("change", changedMotion);
  if (motion.matches) finishAll();
  else {
    paint(0);
    if (!document.hidden) frame = requestAnimationFrame(tick);
  }

  return {
    finishLine() {
      if (complete) return false;
      const next = schedule.find((line) => playhead < line.end);
      if (!next) return false;
      skipped += next.end - playhead;
      paint(elapsed + skipped);
      return true;
    },
    stop() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
      motion.removeEventListener("change", changedMotion);
    },
  };
}
