import { test as base, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

const backend = fileURLToPath(new URL("../../backend/", import.meta.url));
const python =
  process.env.DEMO_TEST_PYTHON ||
  join(
    backend,
    process.platform === "win32"
      ? ".venv/Scripts/python.exe"
      : ".venv/bin/python",
  );

async function expectPuzzleButtons(page, names, primary) {
  const actions = page.locator(".puzzle-actions");
  await expect(actions.locator("button")).toHaveText(names);
  await expect(actions.locator("button.primary")).toHaveText(primary ? [primary] : []);
}

async function buyFirstHint(page, secondPrice, expectedText) {
  const shop = page.getByRole("region", { name: "Hint shop" });
  await expect(shop.locator(".hint-cards > li")).toHaveCount(3);
  const wallet = shop.locator(".hint-shop-heading .coin-amount");
  const before = Number((await wallet.getAttribute("aria-label")).split(" ")[0]);
  await expect(shop.getByRole("button", { name: `Buy hint 2 for ${secondPrice} coins` })).toBeDisabled();
  await shop.getByRole("button", { name: "Buy hint 1 for 6 coins" }).click();
  await expect(shop.locator(".hint-owned")).toContainText(expectedText);
  await expect(wallet).toHaveAttribute("aria-label", `${before - 6} coins`);
}

// Bind before announcing the port so parallel workers always get distinct listeners.
const serverScript = `
import socket
import uvicorn
from database import SessionLocal
from seed import init_db, seed

init_db()
with SessionLocal() as session:
    seed(session, demo=False)
with socket.socket() as listener:
    listener.bind(("127.0.0.1", 0))
    print(listener.getsockname()[1], flush=True)
    uvicorn.Server(uvicorn.Config("main:app", log_level="warning")).run(sockets=[listener])
`;

const test = base.extend({
  demoApi: async ({ page }, use) => {
    const directory = await mkdtemp(join(tmpdir(), "cyber-heist-journey-"));
    const dbPath = join(directory, "journey.db").replaceAll("\\", "/");
    const child = spawn(resolve(python), ["-u", "-c", serverScript], {
      cwd: backend,
      env: {
        ...process.env,
        DATABASE_URL: `sqlite:///${dbPath}`,
        CYBERHEIST_ENV: "test",
        CYBERHEIST_AUTO_CREATE: "0",
        CYBERHEIST_CONSOLE_MODE: "simulation",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const diagnostics = [];
    child.stderr
      .setEncoding("utf8")
      .on("data", (chunk) => diagnostics.push(chunk));
    const lines = createInterface({ input: child.stdout });
    const stopped = new Promise((complete) => {
      child.once("close", complete);
    });
    try {
      const port = await Promise.race([
        once(lines, "line").then(([line]) => Number(line)),
        once(child, "error").then(([error]) => Promise.reject(error)),
        stopped.then(() => {
          throw new Error(`Demo API stopped: ${diagnostics.join("")}`);
        }),
      ]);
      const origin = `http://127.0.0.1:${port}`;
      await expect
        .poll(async () => {
          try {
            return (await fetch(`${origin}/api/health`)).status;
          } catch {
            return 0;
          }
        })
        .toBe(200);
      await page.route("**/api/**", async (route) => {
        const request = route.request();
        const { pathname, search } = new URL(request.url());
        const headers = new Headers();
        for (const name of ["authorization", "content-type"]) {
          const value = request.headers()[name];
          if (value) headers.set(name, value);
        }
        const response = await fetch(origin + pathname + search, {
          method: request.method(),
          headers,
          body: request.postDataBuffer() ?? undefined,
          signal: AbortSignal.timeout(10000),
        });
        await route.fulfill({
          status: response.status,
          contentType: response.headers.get("content-type") ?? undefined,
          body: await response.text(),
        });
      });
      await use();
    } finally {
      try {
        await page.unrouteAll({ behavior: "wait" });
      } finally {
        lines.close();
        child.kill();
        await stopped;
        await rm(directory, { recursive: true, force: true, maxRetries: 5 });
      }
    }
  },
});

test.describe.configure({ timeout: 90000 });
for (const username of ["demo.reader", "demo.player"]) {
  test(`${username} completes a live demo journey`, async ({
    page,
    demoApi: _demoApi,
  }) => {
    const password = "classroom journey fixture";
    await page.goto("/#/register");
    await page.getByLabel("Agent username").fill(username);
    await page.getByLabel("Email address").fill(`${username}@example.test`);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account & enter" }).click();
    await page.getByRole("button", { name: "Skip intro" }).click();
    const dock = page.getByRole("navigation", { name: "Main navigation" });
    await expect(dock.getByRole("link", { name: "World map" })).toBeVisible();
    const continueOperation = page.getByRole("link", {
      name: /^(Enter|Resume) mission/,
    });
    await continueOperation.click();

    const guide = page.locator(".puzzle-guide summary");
    const editor = page.getByLabel("Python code");
    const firstSolution = "decode64(encoded)";
    await expect(editor).toBeVisible();
    const codeExtras = ["Run tests", "Save draft", "Reset to starter expression"];
    await expectPuzzleButtons(page, ["Submit code", ...codeExtras], "Submit code");
    await guide.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Base64", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "How to approach it" })).toBeVisible();
    await guide.click();
    await page.getByRole("button", { name: /Buy hint 1/ }).click();
    const ownedHint = page.locator(".hint-owned");
    await expect(ownedHint).toHaveCount(1);
    await editor.fill(firstSolution);
    await page.getByRole("button", { name: "Run tests" }).click();
    await expect(page.getByText("All tests passed.")).toBeVisible();
    await guide.click();
    await expect(editor).toBeVisible();
    await expect(editor).toHaveValue(firstSolution);
    await expect(page.getByText("All tests passed.")).toBeVisible();

    await page.reload();
    if (!page.url().includes("#/login")) await page.goto("/#/login");
    await page.getByLabel("Agent username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Enter the operation" }).click();
    await continueOperation.click();
    await expect(ownedHint).toHaveCount(1);
    await expect(editor).toHaveValue(firstSolution);
    await page.getByRole("button", { name: "Submit code" }).click();
    await expectPuzzleButtons(page, ["Submit code again", ...codeExtras, "Next puzzle →"], "Next puzzle →");
    await page.getByRole("button", { name: "Next puzzle" }).click();
    await expectPuzzleButtons(page, ["Submit code", ...codeExtras], "Submit code");
    await editor.fill("lower(sender_domain) == lower(trusted_domain) and lower(reply_domain) == lower(trusted_domain)");
    await page.getByRole("button", { name: "Submit code" }).click();
    await expectPuzzleButtons(page, ["Submit code again", ...codeExtras], null);
    await expect(
      page.getByRole("heading", { name: "Mission accomplished." }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Go to THE PERIMETER" }),
    ).toHaveAttribute("href", "#/missions/2");
    await expect(page.getByText("Congratulations! THE PERIMETER is unlocked.")).toBeVisible();
    const answersByMission = [
      ["PERIM-KEY-17", "a3:C82F:7K2M"],
      ["ORCHID", `reference = lower(expected_prefix)
primary_matches = lower(prefix8(digest)) == reference
mirror_matches = lower(prefix8(mirror_digest)) == reference
primary_matches and mirror_matches`],
      ["2468", `has_permissions = read_bit and export_bit
eligible_role = role == "auditor" or (role == "analyst" and approval_logged)
account_active and has_permissions and eligible_role`],
      ["north:ACCESS-POINT-A1:PERIM-KEY-17", `preserve_path = evidence_required and second == "preserve"
verify_path = evidence_required == False and second == "verify"
starts_and_ends = first == "isolate" and third == "report"
starts_and_ends and ticket_logged and (preserve_path or verify_path)`],
    ];
    const nextTitles = ["THE PERIMETER", "THE ENCRYPTION LAYER", "INSIDE THE SYSTEM", "THE FINAL HEIST"];
    for (const [index, [first, second]] of answersByMission.entries()) {
      const title = nextTitles[index];
      await page.getByRole("link", { name: `Go to ${title}` }).click();
      await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
      if (index === 1 || index === 2) {
        await buyFirstHint(
          page,
          index === 1 ? 11 : 12,
          index === 1
            ? "The binary key's set bits determine how far the letters moved."
            : "Start by keeping only the auditor rows, then check each row's permission bits.",
        );
      }
      const answer = page.getByLabel("Submit your answer");
      await expectPuzzleButtons(page, ["Submit answer"], "Submit answer");
      await expect(page.locator(".puzzle-actions").getByRole("button", { name: "Save draft" })).toHaveCount(0);
      const checkAnswer = page.getByRole("button", { name: "Submit answer" });
      await answer.fill("wrong 🦆");
      await checkAnswer.click();
      await expect(page.getByText(/Access denied/)).toBeVisible();
      await answer.fill(first);
      await checkAnswer.click();
      await expect(page.getByRole("region", { name: "Solved answer" })).toContainText(first);
      await page.locator(".puzzle-guide summary").click();
      await expect(page.locator(".guide-content h3").first()).toHaveText("Why the answer works");
      await expectPuzzleButtons(page, ["Submit answer again", "Next puzzle →"], "Next puzzle →");
      await page.getByRole("button", { name: "Next puzzle" }).click();
      await expect(page.getByText("PUZZLE 2 OF 2")).toBeVisible();
      if (index === 1 || index === 2) {
        await buyFirstHint(
          page,
          12,
          index === 1
            ? "Both recorded fingerprints need to agree with the same trusted reference."
            : "Decide which conditions every account needs and which only some roles need.",
        );
      }
      if (index === 0) {
        await expectPuzzleButtons(page, ["Submit answer"], "Submit answer");
        await answer.fill(second);
        await checkAnswer.click();
        await expectPuzzleButtons(page, ["Submit answer again"], null);
      } else {
        await expectPuzzleButtons(page, ["Submit code", ...codeExtras], "Submit code");
        if (index === 1) {
          const initialHeight = (await editor.boundingBox()).height;
          await editor.fill(Array(10).fill("reference = lower(expected_prefix)").join("\n"));
          expect((await editor.boundingBox()).height).toBeGreaterThan(initialHeight);
          await editor.fill("False");
          expect((await editor.boundingBox()).height).toBeCloseTo(initialHeight);
        }
        await editor.fill(index === 1 ? `print("<em>fingerprint</em>")\n${second}` : second);
        await page.getByRole("button", { name: "Run tests" }).click();
        if (index === 1) {
          const debug = page.getByLabel("Debug output").first();
          await expect(debug).toContainText("<em>fingerprint</em>");
          await expect(debug.locator("em")).toHaveCount(0);
        }
        await expect(page.getByText("All tests passed.")).toBeVisible();
        await expect(page.getByRole("heading", { name: "Mission accomplished." })).toHaveCount(0);
        await page.getByRole("button", { name: "Submit code" }).click();
        await expectPuzzleButtons(page, ["Submit code again", ...codeExtras], null);
      }
      if (title === "THE FINAL HEIST") {
        await expect(page.getByRole("heading", { name: "Campaign complete!" })).toBeVisible();
        await expect(page.getByText("Congratulations! You completed the Cyber Heist campaign.")).toBeVisible();
      } else {
        await expect(page.getByRole("heading", { name: "Mission accomplished." })).toBeVisible();
        await expect(page.getByText(`Congratulations! ${nextTitles[index + 1]} is unlocked.`)).toBeVisible();
        await expect(page.getByRole("link", { name: `Go to ${nextTitles[index + 1]}` })).toBeVisible();
      }
      const review = page.locator(".mission-review");
      await review.locator("summary").click();
      await expect(review.locator("dd")).toHaveCount(2);
      await expect(review.locator("dd").first()).toHaveText(first);
    }
    await dock.getByRole("link", { name: "World map" }).click();
    await page.getByRole("button", { name: "Daily Puzzle" }).click();
    const daily = page.getByRole("dialog", { name: "Daily Puzzle" });
    const hint = daily.getByRole("button", { name: /Use hint/ });
    await expect(hint).toBeVisible();
    const reward = Number((await hint.textContent()).match(/(\d+)-coin/)[1]);
    const wallet = page.locator(".lobby-account .coin-amount");
    const previousCoins = Number((await wallet.getAttribute("aria-label")).split(" ")[0]);
    await hint.click();
    await expect(daily).toContainText(`${reward} coins for solving`);
    const choices = daily.getByRole("radio");
    const choiceCount = await choices.count();
    const submit = daily.getByRole("button", { name: "Submit answer" });
    for (let index = 0; index < choiceCount; index += 1) {
      await choices.nth(index).check();
      const answered = page.waitForResponse((response) => response.url().endsWith("/api/daily-puzzle/answer"));
      await submit.click();
      const { correct } = await (await answered).json();
      if (correct) break;
      await expect(daily).toContainText("Incorrect. Try again.");
    }
    await expect(daily).toContainText(`Completed today · ${reward} coins earned`);
    await daily.getByRole("button", { name: "Close daily puzzle" }).click();
    await expect(wallet).toHaveAttribute("aria-label", `${previousCoins + reward} coins`);
    await dock.getByRole("link", { name: "Leaderboard" }).click();
    await expect(page.getByRole("region", { name: "Your ranking" })).toContainText("You're 1st of 1");
    await expect(page.getByRole("columnheader", { name: /coins/i })).toHaveCount(0);
    await expect(
      page.getByRole("rowheader", { name: `${username} YOU`, exact: true }),
    ).toBeVisible();
    await expect(dock.getByRole("link", { name: "Leaderboard" })).toHaveAttribute("aria-current", "page");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/#\/login$/);
    await page.goto("/#/missions/1");
    await expect(
      page.getByRole("heading", { name: "Welcome back, agent" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Answer console" })).toHaveCount(0);
    await page.getByLabel("Agent username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Enter the operation" }).click();
    await dock.getByRole("link", { name: "World map" }).click();
    await page.getByRole("button", { name: "Daily Puzzle" }).click();
    await expect(daily).toContainText(`Completed today · ${reward} coins earned`);
    await expect(submit).toHaveCount(0);
  });
}
