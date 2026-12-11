import { test, expect } from "@playwright/test";

async function expectSharedMono(page, locator) {
  const fontStack = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim(),
  );
  expect(fontStack).toMatch(/^ui-monospace,.*monospace$/);
  await expect(locator).toHaveCSS("font-family", fontStack);
}

async function mockGame(page, { coding = false, returning = false, rival = false } = {}) {
  let started = rival,
    solved = returning ? [1, 2] : rival ? [1] : [],
    expired = false,
    rankingFailure = false;
  const drafts = {};
  const purchased = {};
  let coins = rival ? 26 : 20;
  const missions = [1, 2, 3, 4, 5].map((id) => ({
    id,
    mission_order: id,
    title: `MISSION ${id}`,
    description: "Investigate the clues and find the access key.",
    topic: "Encoding and investigation",
    is_mvp: true,
    puzzle_count: 2,
  }));
  const puzzles = [1, 2].map((id) => ({
    id,
    puzzle_order: id,
    title: `Puzzle ${id}`,
    description: "Decode the access note.",
    instructions: "Find the key in this fictional evidence. Submit ACCESS.",
    points: 100,
    ...(coding && {
      lesson: {
        title: `Coding lesson ${id}`,
        concept: "Function calls",
        objective: "Decode the input.",
        explanation: "Pass a variable to decode64.",
        starter: 'decode64("SEVMTE8=")',
        hint_count: 3,
        recap: `Concept practiced in lesson ${id}.`,
      },
    }),
  }));
  const finalPuzzles = puzzles.map((p) => ({ ...p, id: p.id + 8 }));
  const hintPrices = { 1: [3, 5, 8], 2: [4, 7, 10] };
  const puzzleRewards = { 1: 6, 2: 9 };
  let earned = rival ? 6 : 0;
  let spent = 0;
  function completePuzzle(id) {
    if (solved.includes(id)) return 0;
    solved.push(id);
    const reward = puzzleRewards[id] + (solved.length === 2 ? 10 : 0);
    coins += reward;
    earned += reward;
    return reward;
  }
  const missionProgress = (id) => ({
    mission_id: id,
    title: `MISSION ${id}`,
    mission_order: id,
    status:
      id === 1
        ? solved.length === 2
          ? "completed"
          : started
            ? "in_progress"
            : "available"
        : returning && id === 2
          ? "completed"
          : returning && id === 3
            ? "available"
            : returning && id === 5
              ? "in_progress"
              : id === 2 && solved.length === 2
                ? "available"
                : "locked",
    puzzles:
      id === 1
        ? puzzles.map((p) => ({
            puzzle_id: p.id,
            solved: solved.includes(p.id),
            points_earned: solved.includes(p.id) ? 100 : 0,
            draft: drafts[p.id],
            purchased_hints: purchased[p.id] ?? [],
            hint_prices: hintPrices[p.id],
            coin_reward: puzzleRewards[p.id],
          }))
        : returning && id === 5
          ? finalPuzzles.map((p) => ({ puzzle_id: p.id, solved: p.id === 9 }))
          : [],
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname,
      method = route.request().method();
    let body = {},
      status = 200;
    if (expired && route.request().headers().authorization) {
      status = 401;
      body = { detail: "Session missing or expired" };
    } else if (path.endsWith("/health")) body = { status: "ok" };
    else if (path === "/api/missions") body = missions;
    else if (path.endsWith("/leaderboard")) {
      if (rankingFailure) {
        status = 503;
        body = { detail: "Rankings unavailable" };
      } else {
        const ranked = [
          { username: "test.agent", puzzles_solved: solved.length, net: earned - spent },
          ...(rival ? [{ username: "rival.agent", puzzles_solved: 1, net: 5 }] : []),
        ].sort((a, b) => b.net - a.net || b.puzzles_solved - a.puzzles_solved || a.username.localeCompare(b.username));
        const rank = ranked.findIndex((row) => row.username === "test.agent") + 1;
        body = {
          entries: ranked.map((row, index) => ({
            rank: index + 1,
            username: row.username,
            puzzles_solved: row.puzzles_solved,
          })),
          me: {
            rank,
            total_players: ranked.length,
            rank_up_message: !solved.length
              ? "Solve a puzzle to join the ranking."
              : rank === 1
                ? "You're #1! Keep solving to stay on top."
                : "Solve your next puzzle to rank up.",
          },
        };
      }
    }
    else if (path.endsWith("/auth/register")) {
      status = 201;
      body = { id: 10, username: "test.agent" };
    } else if (path.endsWith("/auth/login"))
      body = {
        access_token: "test-token",
        user: { id: 10, username: "test.agent" },
      };
    else if (path.endsWith("/auth/logout")) {
      status = 204;
    } else if (path.endsWith("/me/progress"))
      body = {
        username: "test.agent",
        score: solved.length * 100,
        puzzles_solved: solved.length,
        missions: missions.map((m) => missionProgress(m.id)),
        coins,
        mission_coin_reward: 10,
      };
    else if (path.endsWith("/start")) {
      const id = Number(path.split("/")[3]);
      if (missionProgress(id).status === "locked") {
        status = 403;
        body = { detail: "Mission locked" };
      } else {
        if (id === 1) started = true;
        body = missionProgress(id);
      }
    } else if (path === "/api/missions/1") body = { ...missions[0], puzzles };
    else if (path === "/api/missions/2") body = { ...missions[1], puzzles: [] };
    else if (path === "/api/missions/5")
      body = { ...missions[4], puzzles: finalPuzzles };
    else if (/\/hints\/[1-3]$/.test(path) && method === "POST") {
      const id = Number(path.split("/")[3]);
      const index = Number(path.split("/").at(-1)) - 1;
      purchased[id] ??= [];
      if (!purchased[id][index]) {
        coins -= hintPrices[id][index];
        spent += hintPrices[id][index];
        purchased[id].push(
          [
            "Pass the input variable.",
            "Use the provided function.",
            "Leave the variable unquoted.",
          ][index],
        );
      }
      body = { hint: purchased[id][index], coins };
    } else if (path.endsWith("/code") && method === "POST") {
      const id = Number(path.split("/")[3]);
      const { action, code } = route.request().postDataJSON();
      const blocked = code.startsWith("import ");
      drafts[id] = code;
      const passed = code === "decode64(encoded)";
      body =
        action === "save"
          ? { saved: true }
          : {
              passed,
              ...(blocked && {
                status: "blocked",
                error: "Imports are blocked in this lesson (line 1).",
              }),
              cases: [
                {
                  inputs: { encoded: "Tk9URQ==" },
                  ...(blocked
                    ? { status: "skipped" }
                    : { output: passed ? "NOTE" : "<em>fixture output</em>" }),
                  expected: "NOTE",
                  passed,
                },
              ],
            };
      if (action === "submit") {
        const alreadySolved = solved.includes(id);
        const reward = passed ? completePuzzle(id) : 0;
        body.attempt = {
          is_correct: passed,
          already_solved: alreadySolved,
          points_awarded: passed ? 100 : 0,
          coins_awarded: reward,
          mission: missionProgress(1),
          unlocked_mission_ids: reward && solved.length === 2 ? [2] : [],
        };
      }
    } else if (path.endsWith("/attempts") && method === "POST") {
      const id = Number(path.split("/")[3]),
        correct = route.request().postDataJSON().answer === "ACCESS";
      const reward = correct ? completePuzzle(id) : 0;
      body = {
        is_correct: correct,
        already_solved: false,
        points_awarded: correct ? 100 : 0,
        coins_awarded: reward,
        mission: missionProgress(1),
        unlocked_mission_ids: solved.length === 2 ? [2] : [],
      };
    } else {
      status = 404;
      body = { detail: "Not found" };
    }
    await route.fulfill({
      status,
      contentType: "application/json",
      body: status === 204 ? "" : JSON.stringify(body),
    });
  });
  return {
    expire: () => {
      expired = true;
    },
    failRankings: () => { rankingFailure = true; },
    restoreRankings: () => { rankingFailure = false; },
  };
}
async function login(page) {
  await page.goto("/#/login");
  await page.getByLabel("Agent username").fill("test.agent");
  await page.getByLabel("Password", { exact: true }).fill("password-12345");
  await page.getByRole("button", { name: "Enter the operation" }).click();
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(
    page.getByRole("heading", { name: "World map" }),
  ).toBeVisible();
}
async function noOverflow(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test("browser completes Google handoff and password recovery", async ({
  page,
}) => {
  await mockGame(page);
  await page.route("**/api/auth/google/session", async (route) => {
    expect(route.request().method()).toBe("POST");
    await route.fulfill({
      json: {
        access_token: "test-token",
        user: { id: 10, username: "test.agent" },
      },
    });
  });
  await page.goto("/#/google");
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(
    page.getByRole("heading", { name: "World map" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back, agent" }),
  ).toBeVisible();

  await page.route("**/api/auth/recovery/request", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      email: "agent@example.net",
    });
    await route.fulfill({ status: 202, json: { accepted: true } });
  });
  await page.goto("/#/recover-password");
  await page.getByLabel("Account email").fill("agent@example.net");
  await page.getByRole("button", { name: "Send recovery email" }).click();
  await expect(page.getByText(/If an eligible account exists/)).toBeVisible();

  const ticket = "x".repeat(43);
  await page.route("**/api/auth/recovery/complete", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      token: ticket,
      password: "replacement-passphrase",
    });
    await route.fulfill({ status: 204 });
  });
  await page.goto(`/#/reset-password/${ticket}`);
  await page.getByLabel("New password").fill("replacement-passphrase");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(
    page.getByRole("heading", { name: "Password updated" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/password-updated$/);
});

test("enroll and disable an authenticator from account settings", async ({
  page,
}) => {
  await mockGame(page);
  await login(page);
  await page.route("**/api/auth/mfa", (route) =>
    route.fulfill({ json: { available: true, enabled: false } }),
  );
  await page.route("**/api/auth/mfa/start", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      password: "password-12345",
    });
    await route.fulfill({ json: { secret: "FIXTURE_SETUP_KEY" } });
  });
  await page.route("**/api/auth/mfa/confirm", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ code: "123456" });
    await route.fulfill({ json: { recovery_codes: ["fixture-backup-code"] } });
  });
  await page.route("**/api/auth/mfa/disable", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      password: "password-12345",
      code: "fixture-backup-code",
    });
    await route.fulfill({ status: 204 });
  });
  await page.goto("/#/security");
  await page.getByLabel("Current password").fill("password-12345");
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  await expect(
    page.getByText("FIXTURE_SETUP_KEY", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Six-digit authenticator code").fill("123456");
  await page.getByRole("button", { name: "Confirm authenticator" }).click();
  await expect(
    page.getByText("fixture-backup-code", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Current password").fill("password-12345");
  await page
    .getByLabel("Authenticator or backup code")
    .fill("fixture-backup-code");
  await page.getByRole("button", { name: "Disable authenticator" }).click();
  await expect(
    page.getByRole("button", { name: "Set up authenticator" }),
  ).toBeVisible();
  await noOverflow(page);
});

test("coding lessons guide, save, unlock and reset", async ({ page }) => {
  await mockGame(page, { coding: true });
  await login(page);
  await page.goto("/#/missions/1");
  const editor = page.getByLabel("Python code");
  await expect(editor).toBeVisible();
  const guideToggle = page.locator(".puzzle-guide summary");
  await guideToggle.click();
  await expect(
    page.getByRole("heading", { name: "Base64", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Python documentation · Base64/ }),
  ).toHaveAttribute("target", "_blank");
  await page
    .getByRole("button", { name: "Function calls and variables" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Function calls and variables" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "How to approach it" })).toBeVisible();
  await expect(editor).toHaveValue('decode64("SEVMTE8=")');
  await expect(
    page.getByRole("button", { name: /Coding lesson 2/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(
    page.getByText("Review the test results and try again."),
  ).toBeVisible();
  const report = page.locator(".test-case dd:last-child pre");
  await expect(report).toContainText("<em>fixture output</em>");
  await expect(report.locator("em")).toHaveCount(0);
  await editor.fill("import os");
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("Blocked by console safety rules")).toBeVisible();
  await expect(report).toContainText("Skipped before evaluation");
  await guideToggle.click();
  await expect(editor).toBeVisible();
  await expect(editor).toHaveValue("import os");
  await expect(report).toContainText("Skipped before evaluation");
  const wallet = page.locator(".lobby-account");
  await expect(
    wallet.getByRole("img", { name: "20 coins", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Buy hint 2 for 5 coins" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Buy hint 1 for 3 coins" }).click();
  await expect(
    wallet.getByRole("img", { name: "17 coins", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Buy hint 2 for 5 coins" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Buy hint 3 for 8 coins" }),
  ).toBeDisabled();
  await expect(page.getByText("Pass the input variable.")).toBeVisible();
  await editor.fill("decode64(encoded)");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  await page.getByRole("link", { name: "World map" }).click();
  await page.getByRole("link", { name: "Resume mission" }).click();
  await expect(editor).toHaveValue("decode64(encoded)");
  await expect(page.getByText("Pass the input variable.")).toBeVisible();
  await page.getByRole("button", { name: "Submit code" }).click();
  await expect(page.getByText("1 of 2 puzzles complete")).toBeVisible();
  await page.getByRole("button", { name: "Reset to starter expression" }).click();
  await expect(editor).toHaveValue('decode64("SEVMTE8=")');
  await page.getByRole("button", { name: "Next puzzle" }).click();
  await guideToggle.click();
  await expect(page.getByRole("heading", { name: "From and Reply-To", exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Buy hint 1 for 4 coins" }),
  ).toBeEnabled();
  await editor.fill("decode64(encoded)");
  await page.getByRole("button", { name: "Submit code" }).click();
  await expect(
    page.getByRole("heading", { name: "Mission accomplished." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Go to MISSION 2" }),
  ).toHaveAttribute("href", "#/missions/2");
  await expect(
    page.getByText("Your next mission is now unlocked.", { exact: false }),
  ).toBeVisible();
  await expect(
    wallet.getByRole("img", { name: "42 coins", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit code again" })).toBeVisible();
  await noOverflow(page);
});

test("daily puzzle popup supports retries, one hint, and reopening after completion", async ({ page }) => {
  await mockGame(page);
  let hinted = false;
  let completed = false;
  await page.route("**/api/daily-puzzle**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const priorCompletion = completed;
    if (path.endsWith("/hint")) hinted = true;
    if (path.endsWith("/answer")) completed ||= route.request().postDataJSON().choice === 0;
    await route.fulfill({ json: {
      day: "2026-12-10", prompt: "Which event happened first?",
      choices: ["Opened file", "Closed file"], bonus: false,
      reward: hinted ? 2 : 5, hint_reward: 2, hint: hinted ? "Sort by timestamp." : null,
      coins_awarded: completed ? 2 : null, explanation: completed ? "Logs use timestamps." : null,
      correct: completed && !priorCompletion,
    } });
  });
  await login(page);
  const trigger = page.getByRole("button", { name: "Daily Puzzle" });
  await trigger.click();
  const popup = page.getByRole("dialog", { name: "Daily Puzzle" });
  await expect(popup).toBeVisible();
  await expect(page.locator(".workspace")).toHaveCSS("filter", "blur(6px)");
  await popup.getByRole("radio", { name: "Closed file" }).check();
  await popup.getByRole("button", { name: "Submit answer" }).click();
  await expect(popup).toContainText("Incorrect. Try again.");
  await popup.getByRole("button", { name: "Use hint (2-coin reward)" }).click();
  await expect(popup).toContainText("Sort by timestamp.");
  await expect(popup.getByRole("button", { name: /use hint/i })).toHaveCount(0);
  await popup.getByRole("radio", { name: "Opened file" }).check();
  await popup.getByRole("button", { name: "Submit answer" }).click();
  await expect(popup).toContainText("2 coins earned");
  await popup.getByRole("button", { name: "Close daily puzzle" }).click();
  await expect(popup).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(popup).toContainText("2 coins earned");
  await expect(popup.getByRole("button", { name: "Submit answer" })).toHaveCount(0);
});

test("hint spending lowers rank and refreshes private guidance without revealing coins", async ({ page }) => {
  await mockGame(page, { coding: true, rival: true });
  await login(page);
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  const ownRank = page.getByRole("region", { name: "Your ranking" });
  await expect(ownRank.getByRole("heading", { name: "You're 1st of 2" })).toBeVisible();
  await expect(ownRank).toContainText("You're #1! Keep solving to stay on top.");
  await expect(page.getByRole("columnheader", { name: /coins/i })).toHaveCount(0);

  await page.goto("/#/missions/1");
  await expect(page.getByRole("button", { name: "Buy hint 1 for 4 coins" })).toBeVisible();
  const refreshed = page.waitForResponse((response) =>
    response.url().endsWith("/api/leaderboard") && response.request().method() === "GET"
  );
  await page.getByRole("button", { name: "Buy hint 1 for 4 coins" }).click();
  await refreshed;
  await expect(page.locator(".lobby-account").getByRole("img", { name: "22 coins" })).toBeVisible();
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  await expect(ownRank.getByRole("heading", { name: "You're 2nd of 2" })).toBeVisible();
  await expect(ownRank).toContainText("Solve your next puzzle to rank up.");
  await expect(page.getByRole("row", { name: /test.agent YOU/ })).toHaveClass(/your-row/);
  await expect(page.locator(".rankings .coin-amount")).toHaveCount(0);
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await noOverflow(page);
});

test("leaderboard shows a retry state when its refresh fails", async ({ page }) => {
  const game = await mockGame(page, { coding: true });
  await login(page);
  await page.goto("/#/missions/1");
  await expect(page.getByRole("button", { name: "Buy hint 1 for 3 coins" })).toBeVisible();
  game.failRankings();
  await page.getByRole("button", { name: "Buy hint 1 for 3 coins" }).click();
  await expect(page.getByRole("alert")).toContainText("Rankings unavailable");
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  await expect(page.locator(".leaderboard-me[role=status]")).toContainText("Rankings are unavailable. Retry connection.");
  await expect(page.getByRole("table")).toHaveCount(0);
  game.restoreRankings();
  await page.getByRole("button", { name: "Retry connection" }).click();
  await expect(page.getByRole("region", { name: "Your ranking" })).toContainText("You're 1st of 1");
});

test("briefing and answer stay visible beside the optional Cyber guide", async ({ page }) => {
  await mockGame(page, { coding: true });
  await login(page);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/#/missions/1");
    const editor = page.getByLabel("Python code");
    const guide = page.locator(".puzzle-guide summary");
    await expect(page.getByRole("region", { name: "Puzzle briefing" })).toBeVisible();
    await expect(editor).toBeVisible();
    await expect(page.locator(".puzzle-guide")).not.toHaveAttribute("open");
    const editorBox = await editor.boundingBox();
    const guideBox = await guide.boundingBox();
    expect(guideBox.y).toBeGreaterThan(editorBox.y + editorBox.height);
    await guide.click();
    await expect(page.locator(".puzzle-guide")).toHaveAttribute("open", "");
    await expect(page.getByRole("heading", { name: "Base64", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "How to approach it" })).toBeVisible();
    await expect(editor).toBeVisible();
    await noOverflow(page);
    await guide.click();
    await expect(page.locator(".puzzle-guide")).not.toHaveAttribute("open");
  }
});

for (const coding of [false, true]) {
  test(`${coding ? "coding" : "text"} puzzle actions match before and after solving`, async ({ page }) => {
    await mockGame(page, { coding });
    await login(page);
    await page.goto("/#/missions/1");
    const row = page.locator(".puzzle-actions");
    const submitName = coding ? "Submit code" : "Submit answer";
    const expectedExtras = coding
      ? ["Run tests", "Save draft", "Reset to starter expression"]
      : [];
    async function checkActions(solved) {
      const names = [solved ? `${submitName} again` : submitName, ...expectedExtras];
      if (solved) names.push("Next puzzle →");
      await expect(row.locator("button")).toHaveText(names);
      await expect(row.getByRole("button", { name: names[0] })).toBeEnabled();
      if (coding) {
        await expect(row.getByRole("button", { name: "Save draft" })).toBeEnabled();
        await expect(row.getByRole("button", { name: "Reset to starter expression" })).toBeEnabled();
      } else {
        await expect(row.getByRole("button", { name: "Save draft" })).toHaveCount(0);
        await expect(row.getByRole("button", { name: "Run tests" })).toHaveCount(0);
      }
      const primary = row.locator("button.primary");
      await expect(primary).toHaveCount(1);
      await expect(primary).toHaveText(solved ? "Next puzzle →" : submitName);
      await expect(row.locator("button").first()).toHaveCSS(
        "background-color",
        solved ? /rgb\((41, 46, 57|61, 69, 85)\)/ : "rgb(197, 242, 119)",
      );
      const boxes = await Promise.all((await row.locator("button").all()).map((button) => button.boundingBox()));
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          expect(a.x + a.width <= b.x || b.x + b.width <= a.x ||
            a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
        }
      }
      for (let i = 1; i < boxes.length; i++) {
        const previous = boxes[i - 1], current = boxes[i];
        const gap = Math.abs(previous.y - current.y) < 2
          ? current.x - previous.x - previous.width
          : current.y - previous.y - previous.height;
        expect(gap).toBeGreaterThanOrEqual(10);
      }
      await noOverflow(page);
    }
    if (coding) {
      await page.getByLabel("Python code").fill("decode64(encoded)");
    } else {
      await page.getByLabel("Submit your answer").fill("ACCESS");
    }
    await checkActions(false);
    await page.screenshot({ path: `test-results/puzzle-actions-${coding ? "coding" : "text"}-unsolved-${page.viewportSize().width}.png`, fullPage: true });
    await row.getByRole("button", { name: submitName, exact: true }).click();
    await checkActions(true);
    await page.screenshot({ path: `test-results/puzzle-actions-${coding ? "coding" : "text"}-solved-${page.viewportSize().width}.png`, fullPage: true });
  });
}
test("pages, puzzle feedback, completion, rankings and logout", async ({
  page,
}) => {
  await mockGame(page);
  await login(page);
  await noOverflow(page);
  await page.screenshot({
    path: `test-results/dashboard-${page.viewportSize().width}.png`,
    fullPage: true,
  });
  await page.getByRole("link", { name: /Enter mission|Resume mission/ }).click();
  await expect(
    page.getByRole("heading", { name: "Puzzle 1", exact: true }),
  ).toBeVisible();
  await noOverflow(page);
  await page.getByLabel("Submit your answer").fill("wrong");
  await page.locator(".puzzle-guide summary").click();
  await expect(page.getByRole("region", { name: "Puzzle briefing" })).toBeVisible();
  await expect(page.getByLabel("Submit your answer")).toHaveValue("wrong");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByText("Access denied.")).toBeVisible();
  await page.getByLabel("Submit your answer").fill("ACCESS");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(
    page.getByText("Puzzle solved.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("The channel has words again. Keep that note close.")).toBeVisible();
  await page.getByRole("button", { name: "Next puzzle" }).click();
  await page.getByLabel("Submit your answer").fill("ACCESS");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Mission accomplished." }),
  ).toBeVisible();
  await expect(page.getByText("Congratulations! MISSION 2 is unlocked.")).toBeVisible();
  await expect(page.getByText("The edge repeater is awake. I can hear the gatehouse answering.")).toBeVisible();
  await page.getByRole("link", { name: "Go to MISSION 2" }).click();
  await expect(page).toHaveURL(/#\/missions\/2$/);
  await expect(
    page.getByRole("heading", { name: "MISSION 2", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".lobby-account").getByRole("img", { name: "45 coins" })).toBeVisible();
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Leaderboard." }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Your ranking" })).toContainText("You're 1st of 1");
  await expect(page.getByRole("table").getByRole("rowheader", { name: "test.agent YOU" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /coins/i })).toHaveCount(0);
  await noOverflow(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back, agent" }),
  ).toBeVisible();
});
test("registration, locked route, browser back and expired session", async ({
  page,
}) => {
  const game = await mockGame(page);
  await page.goto("/#/register");
  await page.getByLabel("Agent username").fill("test.agent");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password-12345");
  await noOverflow(page);
  await page.getByRole("button", { name: "Create account & enter" }).click();
  await expect(
    page.getByRole("heading", { name: "The city went silent" }),
  ).toBeVisible();
  await noOverflow(page);
  await page.getByRole("button", { name: "Next scene" }).click();
  await expect(
    page.getByRole("heading", { name: "Follow the signal" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next scene" }).click();
  await expect(
    page.getByRole("heading", { name: "Your first assignment" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "ENTER MISSION CONTROL" }).click();
  await page.getByRole("link", { name: "Replay prologue" }).click();
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(
    page.getByRole("heading", { name: "World map" }),
  ).toBeVisible();
  await page.goto("/#/missions/3");
  await expect(
    page.getByRole("heading", { name: "MISSION 3 is locked" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "World map" }),
  ).toBeVisible();
  game.expire();
  await page.getByRole("link", { name: /Enter mission|Resume mission/ }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back, agent" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("session expired");
});

test("prologue is shown once per account, can be skipped or replayed, and supports the keyboard", async ({ page }) => {
  await mockGame(page);
  await page.goto("/#/register");
  await page.getByLabel("Agent username").fill("test.agent");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password-12345");
  await page.getByRole("button", { name: "Create account & enter" }).click();
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Relay" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Signal progress" }).locator("[aria-current='step']")).toHaveCount(1);
  if (page.viewportSize().width > 500) {
    const box = await page.locator(".story-intro").boundingBox();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.4);
    await expect.poll(() => page.locator(".story-intro").evaluate((node) =>
      node.style.getPropertyValue("--spot-dx"))).toMatch(/px$/);
    expect(await page.locator(".story-intro").evaluate((node) =>
      node.style.getPropertyValue("--spot-dx"))).not.toBe("0px");
  }
  expect(await page.evaluate(() => localStorage.getItem("cyber-heist:prologue-seen:10"))).toBeNull();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "World map" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cyber-heist:prologue-seen:10"))).toBe("1");

  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByLabel("Agent username").fill("test.agent");
  await page.getByLabel("Password", { exact: true }).fill("password-12345");
  await page.getByRole("button", { name: "Enter the operation" }).click();
  await expect(page.getByRole("heading", { name: "World map" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The city went silent" })).toHaveCount(0);

  await page.getByRole("link", { name: "Replay prologue" }).click();
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  const activeLine = page.locator(".story-line-active");
  await expect(activeLine).toHaveCount(1);
  await expect(page.locator(".story-line").first()).toHaveClass(/story-line-active/);
  expect(await activeLine.evaluate((node) => getComputedStyle(node, "::after").content)).toBe('"▍"');
  expect(await activeLine.evaluate((node) => getComputedStyle(node, "::after").textShadow)).not.toBe("none");
  const visualTitle = page.locator(".story-scene-current h1 [aria-hidden='true']");
  await page.waitForTimeout(350);
  await expect(visualTitle).not.toHaveText("The city went silent");
  await expect(visualTitle).toHaveText("The city went silent");
  await expect(page.locator(".story-scene-current .story-line").first()).not.toHaveText(
    "Every light is still on. Every screen still glows. But nothing answers.",
  );
  await expect(page.locator(".story-line").first()).toHaveClass(/story-line-active/);
  await page.getByRole("heading", { name: "The city went silent" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".story-scene-current .story-line").first()).toHaveText(
    "Every light is still on. Every screen still glows. But nothing answers.",
  );
  await expect(page.locator(".story-line").nth(1)).toHaveClass(/story-line-active/);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.locator(".story-line").last()).toHaveClass(/story-line-active/);
  expect(await activeLine.evaluate((node) => getComputedStyle(node, "::after").animationName)).toBe("story-cursor");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Follow the signal" })).toBeVisible();
  await expect(activeLine).toHaveCount(1);
  await expect(page.locator(".story-leaving")).toHaveCount(0);
  await expect(page.locator(".story-wiping")).toHaveCount(0);
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "Your first assignment" })).toBeVisible();
  await expect(activeLine).toHaveCount(1);
  await page.getByRole("button", { name: "ENTER MISSION CONTROL" }).click();
  await expect(page.getByRole("heading", { name: "World map" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await page.route("**/api/auth/login", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ access_token: "second-token", user: { id: 11, username: "other.agent" } }),
  }));
  await page.getByLabel("Agent username").fill("other.agent");
  await page.getByLabel("Password", { exact: true }).fill("password-12345");
  await page.getByRole("button", { name: "Enter the operation" }).click();
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cyber-heist:prologue-seen:11"))).toBeNull();
  await page.getByRole("button", { name: "Skip intro" }).click();
  expect(await page.evaluate(() => localStorage.getItem("cyber-heist:prologue-seen:11"))).toBe("1");
  expect(await page.evaluate(() => localStorage.getItem("cyber-heist:prologue-seen:10"))).toBe("1");
});

test("prologue is readable without animation and fits a narrow viewport", async ({ page }) => {
  await mockGame(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await login(page);
  await page.getByRole("link", { name: "Replay prologue" }).click();
  await expect(page.locator(".story-intro")).toHaveClass(/story-reduced/);
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  await expect(page.locator(".story-line").first()).toHaveText("Every light is still on. Every screen still glows. But nothing answers.");
  expect(await page.locator(".story-line-active").evaluate((node) => getComputedStyle(node, "::after").animationName)).toBe("none");
  await expect(page.locator(".story-signal [aria-current='step'] i")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".story-city-map")).toHaveCSS("animation-name", "none");
  await page.getByRole("button", { name: "Next scene" }).click();
  await expect(page.getByRole("heading", { name: "Follow the signal" })).toBeVisible();
  await expect(page.locator(".story-city-ping")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".story-map-decode")).toHaveText("SIGNAL FOUND");
  await noOverflow(page);
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(page.getByRole("heading", { name: "World map" })).toBeVisible();
});

test("prologue map and controls clear the dock at laptop heights", async ({ page }) => {
  await mockGame(page);
  await login(page);
  await page.getByRole("link", { name: "Replay prologue" }).click();
  const heading = page.getByRole("heading", { name: "The city went silent" });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS("outline-style", "none");
  await expectSharedMono(page, page.locator(".story-channel span"));
  await expectSharedMono(page, page.locator(".story-copy .stage-kicker"));

  if (page.viewportSize().width > 390) {
    const map = page.locator(".story-city-map");
    const copy = await page.locator(".story-copy").boundingBox();
    const mapBox = await map.boundingBox();
    expect(copy.x + copy.width).toBeLessThan(mapBox.x);
    const firstNode = map.locator(".story-city-node-1");
    const core = await firstNode.locator(".story-node-core").boundingBox();
    await page.mouse.move(core.x + core.width / 2, core.y + core.height / 2);
    await expect.poll(() => firstNode.evaluate((node) => Number(node.style.getPropertyValue("--near")))).toBeGreaterThan(0.1);
  }

  await page.keyboard.press("Tab");
  const next = page.getByRole("button", { name: "Next scene" });
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS("outline-style", "solid");
  for (const height of [700, 800]) {
    await page.setViewportSize({ width: page.viewportSize().width, height });
    const clearance = await page.evaluate(() => {
      const dock = document.querySelector(".game-dock").getBoundingClientRect();
      const message = document.querySelector(".story-message").getBoundingClientRect();
      const actions = document.querySelector(".story-actions").getBoundingClientRect();
      return dock.top - Math.max(message.bottom, actions.bottom);
    });
    expect(clearance).toBeGreaterThan(20);
    await noOverflow(page);
  }
});

test("three quick prologue runs keep the scanner steady through every transition", async ({ page }) => {
  await mockGame(page);
  await login(page);
  for (let run = 0; run < 3; run += 1) {
    await page.getByRole("link", { name: "Replay prologue" }).click();
    await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
    const scanner = page.locator(".story-scanner");
    await expect(scanner).toBeVisible();
    const cityMap = page.locator(".story-city-map");
    await expect(cityMap).toHaveAttribute("aria-hidden", "true");
    if (page.viewportSize().width === 390)
      await expect(scanner).toHaveCSS("animation-name", "story-spot-drift");
    if (page.viewportSize().width === 390) {
      await expect(cityMap).toBeHidden();
    } else {
      await expect(cityMap).toBeVisible();
      await expect(cityMap.locator(".story-city-node text")).toHaveText([
        "THE OUTSKIRTS", "THE GATEHOUSE", "THE CIPHER VAULTS", "CORE STATION", "THE VAULT",
      ]);
      await expect(cityMap.locator(".story-map-readout-0")).toHaveCSS("opacity", "0.75");
    }
    const initial = await scanner.evaluate((element) => ({
      background: getComputedStyle(element).backgroundImage,
      opacity: getComputedStyle(element).opacity,
    }));
    await page.locator(".story-backdrop").evaluate((element) => { window.__storyBackdrop = element; });
    await page.getByRole("button", { name: "Next scene" }).click();
    await expect(page.getByRole("heading", { name: "Follow the signal" })).toBeVisible();
    if (page.viewportSize().width > 390) {
      await expect(cityMap.locator(".story-city-ping")).toHaveCSS("animation-name", "story-map-ping");
      await expect(cityMap.locator(".story-map-decode")).toHaveText("SIGNAL FOUND");
      await expect(cityMap.locator(".story-trace-spike")).toHaveCSS("opacity", "1");
    }
    expect(await page.evaluate(() => document.querySelector(".story-backdrop") === window.__storyBackdrop)).toBe(true);
    await noOverflow(page);
    await page.getByRole("button", { name: "Next scene" }).click();
    await expect(page.getByRole("heading", { name: "Your first assignment" })).toBeVisible();
    if (page.viewportSize().width > 390) {
      await expect(cityMap.locator(".story-city-open-route")).toHaveCSS("stroke-dashoffset", "0px");
      await expect(cityMap.locator(".story-map-readout-2")).toHaveCSS("opacity", "0.75");
    }
    await expect(page.locator(".story-signal [aria-current='step'] .sr-only")).toHaveText("Scene 3 of 3");
    expect(await scanner.evaluate((element) => ({
      background: getComputedStyle(element).backgroundImage,
      opacity: getComputedStyle(element).opacity,
    }))).toEqual(initial);
    await expect(page.locator(".story-wiping")).toHaveCount(0);
    expect(await page.evaluate(() => document.querySelector(".story-backdrop") === window.__storyBackdrop)).toBe(true);
    await noOverflow(page);
    await page.getByRole("button", { name: "ENTER MISSION CONTROL" }).click();
    await expect(page.getByRole("heading", { name: "World map" })).toBeVisible();
  }
});

test("landing terminal types once without shifting and stays readable in reduced motion", async ({ page }) => {
  await mockGame(page);
  await page.goto("/");
  const body = page.locator(".terminal-body");
  const lines = body.locator("[aria-hidden='true'] p");
  const height = await body.evaluate((node) => node.getBoundingClientRect().height);
  await expect(body.locator(".sr-only")).toHaveText(
    "> route --scan silent-city\nScanning sealed districts...\n[01] signal found\n[02] vault route encrypted\nAwaiting agent input",
  );
  const command = lines.nth(0).locator("span").last();
  await expect(command).not.toHaveText("");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const pausedText = await command.textContent();
  await page.waitForTimeout(260);
  await expect(command).toHaveText(pausedText);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(lines.nth(0)).toContainText("route --scan silent-city");
  await expect(lines.nth(1)).toHaveText("Scanning sealed districts...");
  await expect(lines.nth(2)).toHaveText("[01] signal found");
  await expect(lines.nth(3)).toHaveText("[02] vault route encrypted");
  await expect(lines.nth(4)).toContainText("Awaiting agent input");
  await expect(body.locator(".terminal-cursor")).toBeVisible();
  expect(await body.evaluate((node) => node.getBoundingClientRect().height)).toBe(height);
  await page.setViewportSize({ width: page.viewportSize().width === 390 ? 390 : 1440, height: 760 });
  await expect(lines.nth(4)).toContainText("Awaiting agent input");
  await expectSharedMono(page, lines.nth(0));
  await noOverflow(page);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(lines.nth(4)).toContainText("Awaiting agent input");
  await expect(body.locator(".terminal-cursor")).toHaveCSS("animation-name", "none");
  await noOverflow(page);
});

test("every mission has its location intro and a topic-level Relay note", async ({ page }) => {
  await mockGame(page);
  await login(page);
  const locations = ["The Outskirts", "The Gatehouse", "The Cipher Vaults", "Core Station", "The Vault"];
  await page.route(/\/api\/missions\/[1-5](?:\/start)?$/, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const id = Number(path.match(/missions\/(\d+)/)[1]);
    const mission = {
      id, mission_order: id, title: `MISSION ${id}`, topic: "Security investigation",
      description: "Investigate the evidence.",
      puzzles: [{ id: id * 10 + 1, puzzle_order: 1, title: "Puzzle 1", description: "Inspect the record.", instructions: "Inspect the record.", points: 100 }],
    };
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(path.endsWith("/start") ? { mission_id: id, status: "in_progress", puzzles: [] } : mission),
    });
  });
  for (const [index, location] of locations.entries()) {
    await page.goto(`/#/missions/${index + 1}`);
    const intro = page.getByRole("region", { name: "Relay's mission intro" });
    await expect(intro.getByRole("heading", { name: location })).toBeVisible();
    const note = page.getByRole("complementary", { name: "Relay's note" });
    await expect(note).toBeVisible();
    if (index === 1)
      await expect(intro).toContainText("match the gateway log to the log from the service behind it");
    if (index === 3)
      await expect(note).toContainText("Read it to find the auditor the rule allows, then decode that record's tag.");
    await noOverflow(page);
  }
});
test("offline retry, keyboard access and labels", async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Connection lost");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.unroute("**/api/**");
  await mockGame(page);
  await page.getByRole("button", { name: "Retry connection" }).click();
  await expect(
    page.getByRole("heading", { name: "The city holds secrets." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Log in", exact: true }).click();
  await expect(page.getByLabel("Agent username")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await noOverflow(page);
});

test("guest welcome hides missions and rankings, including direct links", async ({
  page,
}) => {
  const privateRequests = [];
  page.on("request", (request) => {
    if (/\/api\/(missions|leaderboard|me)/.test(request.url()))
      privateRequests.push(request.url());
  });
  await mockGame(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "The city holds secrets." }),
  ).toBeVisible();
  await expect(page.getByText("RELAY / SECURE CHANNEL")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Start your heist/ }),
  ).toHaveAttribute("href", "#/register");
  await expect(
    page.getByRole("link", { name: /I already have an account/ }),
  ).toHaveAttribute("href", "#/login");
  const heroFits = await page.locator(".welcome-page").evaluate((hero) => {
    const copy = hero.querySelector(".welcome-copy").getBoundingClientRect();
    const art = hero.querySelector(".welcome-city").getBoundingClientRect();
    return copy.bottom <= art.top || copy.right <= art.left;
  });
  expect(heroFits).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".terminal-cursor")).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(".sidebar")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Interactive mission map" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Leaderboard", exact: true }),
  ).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({
    path: `test-results/welcome-${page.viewportSize().width}.png`,
    fullPage: true,
  });
  for (const route of ["/leaderboard", "/missions/1"]) {
    await page.goto(`/#${route}`);
    await expect(
      page.getByRole("heading", { name: "Welcome back, agent" }),
    ).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Interactive mission map" }),
    ).toHaveCount(0);
  }
  expect(privateRequests).toEqual([]);
});

test("map selection explains locks and opens available locations", async ({
  page,
}) => {
  await mockGame(page);
  await login(page);
  const map = page.getByRole("region", { name: "Interactive mission map" });
  const detail = page.getByRole("complementary", { name: "Selected location" });
  await expect(map).toBeVisible();
  const campaign = page.getByRole("region", { name: "Mission selection" });
  await campaign.getByRole("button", { name: /MISSION 3/ }).click();
  await expect(detail).toContainText("Complete MISSION 2 to unlock");
  await expect(
    campaign.getByRole("button", { name: /MISSION 3/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await map.getByRole("button", { name: "Location 02:" }).click();
  await expect(
    detail.getByRole("heading", { name: "MISSION 2", exact: true }),
  ).toBeVisible();
  await expect(detail).toContainText("Complete MISSION 1 to unlock");
  await expect(detail.getByRole("link", { name: "Enter mission" })).toHaveCount(
    0,
  );
  await map.getByRole("button", { name: "Location 03:" }).click();
  await expect(detail).toContainText("Complete MISSION 2 to unlock");
  await expect(detail.getByRole("heading", { name: "MISSION 3", exact: true })).toBeFocused();
  const available = map.getByRole("button", { name: "Location 01:" });
  await available.focus();
  await page.keyboard.press("Enter");
  await expect(available).toHaveAttribute("aria-pressed", "true");
  await expect(
    detail.getByRole("heading", { name: "MISSION 1", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    detail.getByRole("link", { name: "Enter mission" }),
  ).toBeFocused();
  await expect(
    detail.getByRole("heading", { name: "MISSION 1", exact: true }),
  ).toBeVisible();
  await noOverflow(page);
  await page.screenshot({
    path: `test-results/map-${page.viewportSize().width}.png`,
    fullPage: true,
  });
  await detail.getByRole("link", { name: "Enter mission" }).click();
  await expect(
    page.getByRole("heading", { name: "Puzzle 1", exact: true }),
  ).toBeVisible();
});

test("restyled journey fits desktop and mobile without panel overlap", async ({ page }) => {
  await mockGame(page);
  const width = page.viewportSize().width;
  async function capture(name) {
    await noOverflow(page);
    await page.screenshot({ path: `test-results/restyle-${name}-${width}.png`, fullPage: true });
  }
  async function panelsDoNotOverlap(first, second) {
    const a = await page.locator(first).boundingBox();
    const b = await page.locator(second).boundingBox();
    expect(a && b).toBeTruthy();
    expect(a.x + a.width <= b.x || b.x + b.width <= a.x ||
      a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  }

  await page.goto("/");
  await expect(page.getByText("RELAY / SECURE CHANNEL")).toBeVisible();
  await capture("landing");
  await page.goto("/#/login");
  await expect(page.getByRole("heading", { name: "Welcome back, agent" })).toBeVisible();
  await panelsDoNotOverlap(".auth-story", ".auth-panel");
  await capture("login");
  await page.goto("/#/register");
  await expect(page.getByRole("heading", { name: "Become an agent" })).toBeVisible();
  await panelsDoNotOverlap(".auth-story", ".auth-panel");
  await capture("register");

  await login(page);
  await expect(page.getByRole("region", { name: "Interactive mission map" })).toBeVisible();
  await capture("map");
  await page.goto("/#/intro");
  await expect(page.getByRole("heading", { name: "The city went silent" })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".story-intro")).toHaveClass(/story-reduced/);
  await expect(page.locator(".story-signal [aria-current='step'] i")).toHaveCSS("animation-name", "none");
  await capture("story");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await page.goto("/#/missions/1");
  await expect(page.getByRole("heading", { name: "Puzzle 1", exact: true })).toBeVisible();
  await panelsDoNotOverlap(".puzzle-nav", ".puzzle-panel");
  await expect(page.getByLabel("Submit your answer")).toBeVisible();
  await capture("mission");
  await page.locator(".puzzle-guide summary").click();
  await expect(page.getByRole("heading", { name: "Base64", exact: true })).toBeVisible();
  await capture("guide");
  await page.getByLabel("Submit your answer").fill("ACCESS");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByRole("button", { name: "Submit answer again" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next puzzle" })).toBeVisible();
  await capture("solved");
  await page.goto("/#/leaderboard");
  await expect(page.getByRole("heading", { name: "Leaderboard." })).toBeVisible();
  await capture("leaderboard");
});

test("returning player keeps Final Heist access and can resume from a copied link", async ({
  page,
}) => {
  await mockGame(page, { returning: true });
  await login(page);
  const campaign = page.getByRole("region", { name: "Mission selection" });
  await expect(
    campaign.getByRole("button", { name: "MISSION 2 Complete" }),
  ).toBeVisible();
  await expect(
    campaign.getByRole("button", { name: "MISSION 3 Available" }),
  ).toBeVisible();
  await expect(
    campaign.getByRole("button", { name: "MISSION 4 Locked" }),
  ).toBeVisible();
  await campaign.getByRole("button", { name: "MISSION 5 In progress" }).click();
  await expect(
    page.getByRole("link", { name: "Resume mission" }),
  ).toHaveAttribute("href", "#/missions/5");
  await noOverflow(page);

  await page.goto("/#/missions/4");
  await expect(
    page.getByRole("heading", { name: "MISSION 4 is locked" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Enter mission" }),
  ).toHaveAttribute("href", "#/missions/3");

  await page.goto("/#/missions/5");
  await expect(
    page.getByRole("heading", { name: "Puzzle 2", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Puzzle 1/ }).click();
  await expect(page.getByRole("button", { name: "Submit answer again" })).toBeVisible();
  await page.getByRole("button", { name: /Puzzle 2/ }).click();
  await page.reload();
  await page.getByLabel("Agent username").fill("test.agent");
  await page.getByLabel("Password", { exact: true }).fill("password-12345");
  await page.getByRole("button", { name: "Enter the operation" }).click();
  await expect(page).toHaveURL(/#\/missions\/5$/);
  await expect(
    page.getByRole("heading", { name: "Puzzle 2", exact: true }),
  ).toBeVisible();
  await noOverflow(page);
});
