export const missionLabels = {
  available: "Available",
  in_progress: "In progress",
  completed: "Complete",
  locked: "Locked",
  future: "Coming soon",
};

export const missionActions = {
  available: "Enter mission",
  in_progress: "Resume mission",
  completed: "Revisit mission",
};

export function nextMission(progress, after = 0) {
  const active = (progress?.missions ?? []).filter(
    ({ status }) => status === "available" || status === "in_progress",
  );
  return active.find((mission) => mission.mission_order > after) ?? active[0];
}

export function missionPrerequisite(missions, mission) {
  return missions.findLast(
    (item) => item.is_mvp && item.mission_order < mission?.mission_order,
  );
}
