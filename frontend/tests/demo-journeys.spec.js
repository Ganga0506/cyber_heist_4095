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
    await page.getByRole("link", { name: "Skip intro" }).click();
    const continueOperation = page.getByRole("link", {
      name: /^(Continue|Resume) operation/,
    });
    await continueOperation.click();

    const guide = page.locator(".puzzle-guide summary");
    await expect(page.getByLabel("Submit your answer")).toBeVisible();
    await guide.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Binary encoding" })).toBeVisible();
    await guide.click();
    await page.getByRole("button", { name: /Buy hint 1/ }).click();
    const ownedHint = page.locator(".hint-owned");
    await expect(ownedHint).toHaveCount(1);
    await page.reload();
    if (!page.url().includes("#/login")) await page.goto("/#/login");
    await page.getByLabel("Agent username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Enter the operation" }).click();
    await continueOperation.click();
    await expect(ownedHint).toHaveCount(1);
    const answersByMission = [
      ["SKY", "L2"],
      ["T9", "D4"],
      ["CAESAR", "FERN"],
      ["C9", "SCRIBE"],
      ["N3", "RIEV"],
    ];
    const nextTitles = ["THE SETUP", "THE PERIMETER", "THE ENCRYPTION LAYER", "INSIDE THE SYSTEM", "THE FINAL HEIST"];
    for (const [index, [first, second]] of answersByMission.entries()) {
      const title = nextTitles[index];
      if (index > 0) await page.getByRole("link", { name: `Go to ${title}` }).click();
      const answer = page.getByLabel("Submit your answer");
      const checkAnswer = page.getByRole("button", { name: "Check answer" });
      await answer.fill("wrong 🦆");
      await checkAnswer.click();
      await expect(page.getByText(/Access denied/)).toBeVisible();
      await answer.fill(first);
      await checkAnswer.click();
      await page.getByRole("button", { name: "Next puzzle" }).click();
      await answer.fill(second);
      await checkAnswer.click();
      if (title === "THE FINAL HEIST") {
        await expect(page.getByRole("heading", { name: "Campaign complete!" })).toBeVisible();
        await expect(page.getByText("Congratulations! You completed the Cyber Heist campaign.")).toBeVisible();
      } else {
        await expect(page.getByRole("heading", { name: "Mission accomplished." })).toBeVisible();
        await expect(page.getByText(`Congratulations! ${nextTitles[index + 1]} is unlocked.`)).toBeVisible();
        await expect(page.getByRole("link", { name: `Go to ${nextTitles[index + 1]}` })).toBeVisible();
      }
    }
    await page.getByRole("link", { name: "View leaderboard" }).click();
    await expect(
      page.getByRole("rowheader", { name: `${username} YOU`, exact: true }),
    ).toBeVisible();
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
  });
}
