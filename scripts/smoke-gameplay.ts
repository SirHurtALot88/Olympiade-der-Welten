import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

const DEFAULT_BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = path.join(process.cwd(), "outputs", "gameplay-smoke");
const SCREENSHOT_NAMES = {
  foundation: "smoke-foundation.png",
  transfermarkt: "smoke-transfermarkt.png",
  training: "smoke-training.png",
  lineup: "smoke-lineup.png",
  arena: "smoke-arena.png",
  preseason: "smoke-preseason.png",
} as const;

type SmokeStatus = "passed" | "warning" | "failed";

type SmokeStep = {
  id: string;
  label: string;
  status: SmokeStatus;
  details: string[];
  warnings: string[];
  screenshot?: string;
};

type ActiveSaveResponse = {
  save?: {
    saveId: string;
    name?: string;
    gameState?: {
      season?: { id?: string; currentMatchday?: number };
      matchdayState?: { matchdayId?: string };
      gamePhase?: string;
      scenarioMeta?: {
        scenarioType?: string;
        activeSeasonId?: string;
        activeMatchday?: number;
        gamePhase?: string;
        containsFinalStandings?: boolean;
        containsSeasonHistory?: boolean;
      };
      teams?: Array<{ teamId: string; cash?: number }>;
      rosters?: unknown[];
      transferHistory?: unknown[];
      playerProgressionEvents?: unknown[];
      seasonState?: {
        facilityEvents?: unknown[];
        matchdayResults?: unknown[];
        standingsApplyLogs?: unknown[];
        cashPrizeApplyLogs?: unknown[];
      };
    };
  };
  saves?: Array<{
    saveId: string;
    name?: string;
    status?: string;
  }>;
};

type DestructiveSignature = {
  saveId: string | null;
  seasonId: string | null;
  matchdayId: string | null;
  teamCashTotal: number;
  rosters: number;
  transferHistory: number;
  facilityEvents: number;
  progressionEvents: number;
  matchdayResults: number;
  standingsApplyLogs: number;
  cashPrizeApplyLogs: number;
  contentSignature: string | null;
};

function parseArgs(argv: string[]) {
  const args = new Map<string, string>();
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (!current.startsWith("--")) continue;
    const [key, inlineValue] = current.slice(2).split("=", 2);
    if (inlineValue != null) {
      args.set(key, inlineValue);
      continue;
    }
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      args.set(key, next);
      index += 1;
      continue;
    }
    args.set(key, "true");
  }

  return {
    baseUrl: (args.get("base-url") ?? process.env.OLY_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/$/, ""),
    timeoutMs: Number(args.get("timeout-ms") ?? "60000"),
    startupRetries: Number(args.get("startup-retries") ?? "50"),
    startupDelayMs: Number(args.get("startup-delay-ms") ?? "1000"),
    noStart: args.get("no-start") === "true",
    writeMode: args.get("write") === "true",
    confirmTestsave: args.get("confirm-testsave") === "true",
    includeSaveSwitch: args.get("include-save-switch") === "true",
    screenshots: args.get("screenshots") !== "false",
  };
}

async function fetchText(baseUrl: string, pathname: string, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl}${pathname}`, { cache: "no-store", signal: controller.signal });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson<T>(baseUrl: string, pathname: string, timeoutMs: number): Promise<T> {
  const response = await fetchText(baseUrl, pathname, timeoutMs);
  if (!response.ok) {
    throw new Error(`GET ${pathname} failed: ${response.status} ${response.text.slice(0, 180)}`);
  }
  return JSON.parse(response.text) as T;
}

async function isServerReachable(baseUrl: string, timeoutMs: number) {
  try {
    const response = await fetchText(baseUrl, "/foundation", timeoutMs);
    return response.ok;
  } catch {
    return false;
  }
}

function startServer() {
  const child = spawn("npm", ["run", "dev"], {
    cwd: process.cwd(),
    env: process.env,
    stdio: "pipe",
  });
  child.stdout.on("data", (chunk) => process.stdout.write(`[smoke-server] ${chunk}`));
  child.stderr.on("data", (chunk) => process.stderr.write(`[smoke-server] ${chunk}`));
  return child;
}

async function ensureServer(input: {
  baseUrl: string;
  timeoutMs: number;
  startupRetries: number;
  startupDelayMs: number;
  noStart: boolean;
}) {
  if (await isServerReachable(input.baseUrl, input.timeoutMs)) {
    return null;
  }

  if (input.noStart) {
    throw new Error(`Gameplay smoke: local server is not reachable at ${input.baseUrl}. Start it first or omit --no-start.`);
  }

  const child = startServer();
  for (let attempt = 0; attempt < input.startupRetries; attempt += 1) {
    await delay(input.startupDelayMs);
    if (await isServerReachable(input.baseUrl, input.timeoutMs)) {
      return child;
    }
  }

  child.kill("SIGTERM");
  throw new Error(`Gameplay smoke: server did not become reachable at ${input.baseUrl}.`);
}

function buildDestructiveSignature(body: ActiveSaveResponse, contentSignature: string | null = null): DestructiveSignature {
  const gameState = body.save?.gameState;
  return {
    saveId: body.save?.saveId ?? null,
    seasonId: gameState?.season?.id ?? null,
    matchdayId: gameState?.matchdayState?.matchdayId ?? null,
    teamCashTotal: Math.round((gameState?.teams ?? []).reduce((sum, team) => sum + (team.cash ?? 0), 0) * 100) / 100,
    rosters: gameState?.rosters?.length ?? 0,
    transferHistory: gameState?.transferHistory?.length ?? 0,
    facilityEvents: gameState?.seasonState?.facilityEvents?.length ?? 0,
    progressionEvents: gameState?.playerProgressionEvents?.length ?? 0,
    matchdayResults: gameState?.seasonState?.matchdayResults?.length ?? 0,
    standingsApplyLogs: gameState?.seasonState?.standingsApplyLogs?.length ?? 0,
    cashPrizeApplyLogs: gameState?.seasonState?.cashPrizeApplyLogs?.length ?? 0,
    contentSignature,
  };
}

async function fetchSaveContentSignature(baseUrl: string, saveId: string | null, timeoutMs: number) {
  if (!saveId) {
    return null;
  }
  const params = new URLSearchParams({ saveId });
  const payload = await fetchJson<{ ok?: boolean; contentSignature?: string; signature?: string }>(
    baseUrl,
    `/api/singleplayer-state/version?${params.toString()}`,
    timeoutMs,
  );
  return payload.contentSignature ?? payload.signature ?? null;
}

function signaturesEqual(left: DestructiveSignature, right: DestructiveSignature) {
  if (left.contentSignature && right.contentSignature) {
    return left.contentSignature === right.contentSignature;
  }
  return JSON.stringify({ ...left, contentSignature: null }) === JSON.stringify({ ...right, contentSignature: null });
}

function shortSaveId(saveId: string) {
  return saveId.length <= 14 ? saveId : `${saveId.slice(0, 8)}…${saveId.slice(-5)}`;
}

function isPreviewOnlyMutation(entry: { method: string; url: string; postDataJson?: unknown }) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(entry.method)) return false;
  if (entry.postDataJson && typeof entry.postDataJson === "object") {
    const body = entry.postDataJson as { dryRun?: unknown; execute?: unknown };
    return body.dryRun !== false && body.execute !== true;
  }
  return false;
}

function isDestructiveSmokeRequest(entry: { method: string; url: string; postDataJson?: unknown }) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(entry.method)) return false;
  if (isPreviewOnlyMutation(entry)) return false;
  const destructiveFragments = [
    "/api/transfermarkt/buy",
    "/api/transfermarkt/sell",
    "/api/facilities/upgrade",
    "/api/season/cash-prize-apply",
    "/api/standings/apply",
    "/api/resolve/legacy-matchday-apply",
    "/api/season/advance-matchday",
    "/api/season/matchday-auto-run",
    "/api/ai/market-plan-apply",
    "/api/ai/roster-fill",
    "/api/ai/picks-run",
    "/api/singleplayer-state/season-start-reset",
  ];
  return destructiveFragments.some((fragment) => entry.url.includes(fragment));
}

async function activeSave(baseUrl: string, timeoutMs: number) {
  return fetchJson<ActiveSaveResponse>(baseUrl, "/api/singleplayer-state", timeoutMs);
}

async function activeSaveWithRetries(baseUrl: string, timeoutMs: number, retries = 2) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await activeSave(baseUrl, Math.max(timeoutMs, 30_000));
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await delay(1000);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

// Geladen ist die Seite, wenn das Banner die Phase aus dem Spielstand zeigt ("Phase season_active"; ohne Stand steht dort
// nur "Planning") und das aktive Team feststeht. Bis 22.12. wartete diese Stelle auf Woerter, die es seit dem UI-Umbau nicht
// mehr gibt, und schluckte den Zeitablauf: rund 90 s je Ansicht, 920 von 932 s Laufzeit, ohne irgendetwas zu pruefen.
async function waitForContextBanner(page: Page, timeoutMs: number) {
  await page.getByTestId("foundation-context-banner").waitFor({ state: "visible", timeout: timeoutMs });
  await page.waitForFunction(
    () => {
      const chips = Array.from(document.querySelectorAll('[data-testid="foundation-context-banner"] .foundation-context-chips > *'));
      const team = document.querySelector('[data-testid="active-manager-team"] select') as HTMLSelectElement | null;
      return chips.some((chip) => /^Phase \S/.test(chip.textContent ?? "")) && Boolean(team?.value);
    },
    undefined,
    { timeout: timeoutMs },
  );
}

const GAME_PHASE_VISIBLE_NEEDLES = [
  "GamePhase",
  "season_active",
  "Phase",
  "Saison läuft",
  "Saisonrückblick",
  "Saison abgeschlossen",
  "Preseason-Management",
  "Nächste Saison bereit",
  "Vorbereitung",
  "Lineup Setup",
  "Preseason",
  "Transferfenster",
  "Verkaufsfenster",
  "Kaufphase",
];

const TRANSFER_MARKET_READY_NEEDLES = [
  "Wishlist & Scouting",
  "Wishlist",
  "Aktueller Kader",
  "Auf Wishlist",
  "gemerkt",
  "Verkaufen",
  "Kader",
];

const SEASON_VISIBLE_NEEDLES = [
  "season-",
  "Season 1",
  "Season 2",
  "Saison 1",
  "Saison 2",
  "Spieltag",
];

async function dismissSeasonBriefingIfOpen(page: Page, timeoutMs: number) {
  const backdrop = page.getByTestId("season-briefing-backdrop");
  const visible = await backdrop.isVisible().catch(() => false);
  if (!visible) {
    return;
  }

  const doneButton = page.getByRole("button", { name: /^Erledigt$/ });
  const laterButton = page.getByRole("button", { name: /^Später$/ });
  if (await doneButton.isVisible().catch(() => false)) {
    await doneButton.click();
  } else if (await laterButton.isVisible().catch(() => false)) {
    await laterButton.click();
  }

  await backdrop.waitFor({ state: "hidden", timeout: timeoutMs }).catch(() => undefined);
  await page.waitForTimeout(400);
}

async function waitForSaveContext(page: Page, expectedSaveId: string, timeoutMs: number) {
  await page.waitForFunction(
    ({ saveId, shortId }) => {
      const bannerText = document.querySelector('[data-testid="foundation-context-banner"]')?.textContent ?? "";
      const activeSaveText = document.querySelector('[data-testid="foundation-active-save-id"]')?.textContent ?? "";
      return bannerText.includes(shortId) || activeSaveText.includes(shortId) || bannerText.includes(saveId);
    },
    { saveId: expectedSaveId, shortId: shortSaveId(expectedSaveId) },
    { timeout: timeoutMs },
  );
}

async function pageText(page: Page) {
  return page.locator("body").innerText({ timeout: 5000 }).catch(() => "");
}

async function elementTextContent(page: Page, testId: string) {
  return page.getByTestId(testId).evaluate((element) => element.textContent ?? "").catch(() => "");
}

async function waitForGamePhaseVisible(page: Page, timeoutMs: number) {
  await page.waitForFunction(
    (needles) => {
      const banner = document.querySelector('[data-testid="foundation-context-banner"]');
      const text = `${banner?.textContent ?? ""}\n${document.body.textContent ?? ""}`;
      const normalized = text.toLowerCase();
      return needles.some((needle: string) => normalized.includes(needle.toLowerCase()));
    },
    GAME_PHASE_VISIBLE_NEEDLES,
    { timeout: timeoutMs },
  ).catch(() => undefined);
}

async function waitForTransferMarketV2Ready(page: Page, timeoutMs: number) {
  await page.waitForFunction(
    (needles) => {
      const marketRoot = document.querySelector('[data-testid="transfer-market"]');
      if (!marketRoot) {
        return false;
      }
      const text = marketRoot.textContent ?? "";
      const normalized = text.toLowerCase();
      const hasMarketBody =
        Boolean(marketRoot.querySelector(".market-v2-budget-strip")) ||
        Boolean(marketRoot.querySelector(".market-v2-context-grid")) ||
        Boolean(marketRoot.querySelector('[data-testid="transfer-candidate-card"]')) ||
        Boolean(marketRoot.querySelector('[data-testid="transfer-deal-open-button"]')) ||
        // Transfermarkt neu (18.11.): Markt-Tabelle mit Zeilen statt Kandidatenkarten.
        Boolean(marketRoot.querySelector('[data-testid="tm-zeile"]')) ||
        Boolean(marketRoot.querySelector('[data-testid="tm-markt"]'));
      return hasMarketBody && needles.some((needle: string) => normalized.includes(needle.toLowerCase()));
    },
    TRANSFER_MARKET_READY_NEEDLES,
    { timeout: timeoutMs },
  ).catch(() => undefined);
}

function hasAny(text: string, needles: string[]) {
  return needles.some((needle) => text.toLowerCase().includes(needle.toLowerCase()));
}

async function screenshot(page: Page, enabled: boolean, name: keyof typeof SCREENSHOT_NAMES) {
  if (!enabled) return undefined;
  const filePath = path.join(OUTPUT_DIR, SCREENSHOT_NAMES[name]);
  await page.screenshot({ path: filePath, fullPage: false });
  return filePath;
}

function makeStep(id: string, label: string): SmokeStep {
  return { id, label, status: "passed", details: [], warnings: [] };
}

function assertStep(step: SmokeStep, condition: unknown, detail: string) {
  if (condition) {
    step.details.push(detail);
    return;
  }
  step.status = "failed";
  step.details.push(`FAILED: ${detail}`);
}

async function runStep(input: {
  id: string;
  label: string;
  page: Page;
  screenshotName?: keyof typeof SCREENSHOT_NAMES;
  screenshots: boolean;
  run: (step: SmokeStep) => Promise<void>;
}) {
  const step = makeStep(input.id, input.label);
  console.log(`[gameplay-smoke] ${input.label} ...`);
  try {
    await input.run(step);
    if (input.screenshotName) {
      try {
        step.screenshot = await screenshot(input.page, input.screenshots, input.screenshotName);
      } catch (error) {
        step.warnings.push(error instanceof Error ? `Screenshot nicht gespeichert: ${error.message}` : `Screenshot nicht gespeichert: ${String(error)}`);
      }
    }
  } catch (error) {
    await input.page.evaluate(() => window.stop()).catch(() => undefined);
    step.status = "failed";
    step.details.push(error instanceof Error ? error.message : String(error));
  }
  console.log(`[gameplay-smoke] ${step.status.toUpperCase()} ${input.label}`);
  return step;
}

async function gotoFoundation(
  page: Page,
  baseUrl: string,
  view: string,
  teamId = "A-A",
  expectedSaveId?: string | null,
  timeoutMs = 180_000,
  fallbackTestId?: string,
) {
  const url = new URL("/foundation", baseUrl);
  url.searchParams.set("view", view);
  url.searchParams.set("team", teamId);
  if (expectedSaveId) {
    url.searchParams.set("saveId", expectedSaveId);
  }
  await page.goto(url.toString(), {
    waitUntil: "domcontentloaded",
    timeout: Math.max(timeoutMs, 60_000),
  });
  await dismissSeasonBriefingIfOpen(page, Math.max(timeoutMs, 30_000));
  try {
    await waitForContextBanner(page, Math.max(timeoutMs, 45_000));
  } catch (error) {
    if (!fallbackTestId) throw error;
    const fallbackTarget = fallbackTestId.startsWith("#")
      ? page.locator(fallbackTestId)
      : page.getByTestId(fallbackTestId);
    await fallbackTarget.first().waitFor({ state: "visible", timeout: Math.max(timeoutMs, 45_000) });
  }
  await page.waitForTimeout(400);
}

async function selectFirstUsableTeam(page: Page) {
  const selected = await page.evaluate(() => {
    const selects = Array.from(document.querySelectorAll("select"));
    const select = selects.find((entry) => Array.from(entry.options).some((option) => option.value && option.value !== "ALL"));
    const option = select ? Array.from(select.options).find((entry) => entry.value && entry.value !== "ALL") : null;
    if (!select || !option) return null;
    select.value = option.value;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return option.value;
  });
  await page.waitForTimeout(600);
  return selected;
}

async function selectTransferMarketTeam(page: Page, preferredTeamId: string) {
  const teamSelect = page.getByTestId("transfer-market-team-select");
  const legacySelectVisible = await teamSelect.isVisible().catch(() => false);
  if (!legacySelectVisible) {
    return preferredTeamId;
  }

  const optionValues = await teamSelect.locator("option").evaluateAll((options) =>
    options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
  );
  const selected = optionValues.includes(preferredTeamId) ? preferredTeamId : optionValues.find((value) => value !== "ALL") ?? optionValues[0] ?? null;
  if (!selected) return preferredTeamId;
  await teamSelect.selectOption(selected);
  await page.waitForTimeout(800);
  return selected;
}

function buildMarkdown(report: {
  startedAt: string;
  finishedAt: string;
  baseUrl: string;
  mode: string;
  activeSave: ActiveSaveResponse["save"] | undefined;
  defaultReadOnly: boolean;
  destructiveSignatureUnchanged: boolean;
  mutatingRequests: Array<{ method: string; url: string }>;
  steps: SmokeStep[];
  artifacts: Record<string, string>;
}) {
  const lines = [
    "# Gameplay Smoke Summary",
    "",
    `- Started: ${report.startedAt}`,
    `- Finished: ${report.finishedAt}`,
    `- Base URL: ${report.baseUrl}`,
    `- Mode: ${report.mode}`,
    `- Default read-only: ${report.defaultReadOnly ? "yes" : "no"}`,
    `- Destructive signature unchanged: ${report.destructiveSignatureUnchanged ? "yes" : "no"}`,
    `- Active save: ${report.activeSave?.saveId ?? "—"} (${report.activeSave?.name ?? "—"})`,
    `- Season: ${report.activeSave?.gameState?.season?.id ?? "—"}`,
    `- Matchday: ${report.activeSave?.gameState?.matchdayState?.matchdayId ?? "—"}`,
    `- GamePhase: ${report.activeSave?.gameState?.scenarioMeta?.gamePhase ?? report.activeSave?.gameState?.gamePhase ?? "—"}`,
    "",
    "## Steps",
    "",
    ...report.steps.flatMap((step) => [
      `### ${step.status === "passed" ? "OK" : step.status.toUpperCase()} ${step.label}`,
      "",
      ...step.details.map((detail) => `- ${detail}`),
      ...step.warnings.map((warning) => `- warning: ${warning}`),
      ...(step.screenshot ? [`- screenshot: ${step.screenshot}`] : []),
      "",
    ]),
    "## Mutating Requests",
    "",
    ...(report.mutatingRequests.length
      ? report.mutatingRequests.map((entry) => `- ${entry.method} ${entry.url}`)
      : ["- none observed"]),
    "",
  ];
  return `${lines.join("\n")}\n`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.writeMode && !args.confirmTestsave) {
    throw new Error("app:smoke-gameplay-write requires --confirm-testsave. Default smoke remains read-only.");
  }

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const startedServer = await ensureServer(args);
  const startedAt = new Date().toISOString();
  const mutatingRequests: Array<{ method: string; url: string; postDataJson?: unknown }> = [];
  let browser: Browser | null = null;

  try {
    const beforeBody = await activeSaveWithRetries(args.baseUrl, args.timeoutMs);
    const beforeContentSignature = await fetchSaveContentSignature(args.baseUrl, beforeBody.save?.saveId ?? null, args.timeoutMs);
    const beforeSignature = buildDestructiveSignature(beforeBody, beforeContentSignature);
    const expectedSaveId = beforeBody.save?.saveId ?? null;
    const expectedTeamId = beforeBody.save?.gameState?.teams?.[0]?.teamId ?? "A-A";

    browser = await chromium.launch({ headless: true, executablePath: process.env.PW_EXEC || undefined });
    const page = await browser.newPage({ viewport: { width: 1680, height: 1200 } });
    page.setDefaultTimeout(args.timeoutMs);
    page.setDefaultNavigationTimeout(args.timeoutMs);
    await page.route("**/api/media/**", (route) => route.abort());
    page.on("request", (request) => {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
        let postDataJson: unknown;
        try {
          postDataJson = request.postDataJSON();
        } catch {
          postDataJson = undefined;
        }
        mutatingRequests.push({ method: request.method(), url: request.url(), postDataJson });
      }
    });

    const steps: SmokeStep[] = [];
    const viewTimeoutMs = Math.max(args.timeoutMs, 90_000);

    // Warmup: the first /foundation navigation pays the Next.js dev-server cold-compile cost
    // (route + client chunks). On cold CI runners this exceeds the per-check timeout, so the first
    // timed check ("Save-Kontext") deterministically flakes while every later check — hitting the
    // already-compiled route — passes. Pre-compile the route here, outside any check, with a
    // generous timeout and swallowed errors so a slow cold start never fails the smoke; the real
    // timed checks below still assert correctness against the (now warm) route.
    const warmupTimeoutMs = Math.max(args.timeoutMs, 240_000);
    try {
      const warmupUrl = new URL("/foundation", args.baseUrl);
      warmupUrl.searchParams.set("view", "seasonV2");
      warmupUrl.searchParams.set("team", expectedTeamId);
      if (expectedSaveId) {
        warmupUrl.searchParams.set("saveId", expectedSaveId);
      }
      await page.goto(warmupUrl.toString(), { waitUntil: "domcontentloaded", timeout: warmupTimeoutMs });
      await page
        .getByTestId("foundation-context-banner")
        .waitFor({ state: "visible", timeout: warmupTimeoutMs })
        .catch(() => undefined);
    } catch {
      // Best-effort warmup only — never fail the smoke here.
    }

    steps.push(await runStep({
      id: "save-context",
      label: "Save-Kontext",
      page,
      screenshots: args.screenshots,
      screenshotName: "foundation",
      run: async (step) => {
        await gotoFoundation(page, args.baseUrl, "seasonV2", expectedTeamId, expectedSaveId, viewTimeoutMs, "foundation-context-banner");
        await waitForContextBanner(page, viewTimeoutMs);
        await waitForGamePhaseVisible(page, viewTimeoutMs);
        const bannerText = await elementTextContent(page, "foundation-context-banner");
        const text = await pageText(page);
        // Save-Name/Team/Spieltag leben seit dem UI-Umbau kompakt in der Sidebar; das
        // beibehaltene foundation-context-banner traegt jetzt nur noch Szenario-/Status-Chips.
        // Darum wie bei Season/GamePhase auch die Gesamtseite als Fallback zulassen.
        assertStep(
          step,
          hasAny(bannerText, ["Spielstand", "Team", "Aktiver Kontext", "Spieltag", "Szenario"]) ||
            hasAny(text, ["Spielstand", "Team", "Aktiver Kontext", "Spieltag"]),
          "Foundation zeigt den Kontext-Banner.",
        );
        assertStep(
          step,
          hasAny(bannerText, SEASON_VISIBLE_NEEDLES) || hasAny(text, SEASON_VISIBLE_NEEDLES),
          "Season ist sichtbar.",
        );
        assertStep(
          step,
          hasAny(bannerText, GAME_PHASE_VISIBLE_NEEDLES) || hasAny(text, GAME_PHASE_VISIBLE_NEEDLES),
          "GamePhase ist sichtbar.",
        );
      },
    }));

    steps.push(await runStep({
      id: "home-v2",
      label: "Home v2",
      page,
      screenshots: args.screenshots,
      run: async (step) => {
        await gotoFoundation(page, args.baseUrl, "homeV2", expectedTeamId, expectedSaveId, Math.max(args.timeoutMs, 90_000), "foundation-home-v2");
        // The home view carries data-testid="foundation-home-v2" on both the panel
        // wrapper and the inner client, so scope to the first (matches the audit scripts).
        await page.getByTestId("foundation-home-v2").first().waitFor({ state: "visible", timeout: Math.max(args.timeoutMs, 90_000) });
        const text = await pageText(page);
        assertStep(step, hasAny(text, ["Home", "Manager", "Weiter", "Spieltag", "Nächster Schritt"]), "Home v2 lädt mit Spieltag-Orientierung.");
      },
    }));

    steps.push(await runStep({
      id: "save-switch-context-hardening",
      label: "Save-Wechsel / Team-Kontext",
      page,
      screenshots: args.screenshots,
      run: async (step) => {
        const alternativeSave = beforeBody.saves?.find((save) => save.saveId !== expectedSaveId);
        if (!args.includeSaveSwitch) {
          step.warnings.push("Save-Wechsel-Smoke im Default deaktiviert; aktiver Sandbox-/Manager-Save bleibt unangetastet.");
          step.details.push(`Aktiver Save bleibt ${expectedSaveId}.`);
          step.details.push("Expliziter Save-Wechsel-Test bleibt mit --include-save-switch verfuegbar.");
          return;
        }
        if (!alternativeSave?.saveId || !expectedSaveId) {
          step.warnings.push("Nur ein Save vorhanden; Save-Wechsel-Browsertest uebersprungen.");
          step.details.push("Aktiver Team-Kontext bleibt fuer Single-Save-Szenario pruefbar.");
          return;
        }

        await gotoFoundation(page, args.baseUrl, "teamSettings", expectedTeamId, expectedSaveId);
        const managerTeam = page.getByTestId("active-manager-team");
        await managerTeam.waitFor({ state: "visible", timeout: args.timeoutMs });
        const managerSelect = managerTeam.locator("select").first();
        const optionValues = await managerSelect.locator("option").evaluateAll((options) =>
          options
            .map((option) => (option as HTMLOptionElement).value)
            .filter((value) => Boolean(value) && value !== "__all_teams__"),
        );
        const nextTeam = optionValues.find((value) => value !== expectedTeamId) ?? optionValues[0] ?? expectedTeamId;
        const managerSelectEnabled = await page.waitForFunction(
          () => {
            const select = document.querySelector('[data-testid="active-manager-team"] select') as HTMLSelectElement | null;
            return Boolean(select && !select.disabled);
          },
          undefined,
          { timeout: 30_000 },
        ).then(() => true).catch(() => false);
        if (managerSelectEnabled) {
          await managerSelect.selectOption(nextTeam);
        } else {
          step.warnings.push("Aktives-Team-Auswahl war im Save-Wechsel-Smoke nicht bedienbar; Kontext-Invalidierung wird ohne manuellen Vorwechsel geprueft.");
        }
        await page.waitForTimeout(500);
        const selectedBeforeSwitch = await managerSelect.inputValue();

        const saveSelect = page.getByTestId("foundation-save-switch-select");
        await saveSelect.waitFor({ state: "visible", timeout: args.timeoutMs });
        await page.waitForFunction(
          ({ saveId }) =>
            Array.from(document.querySelectorAll('[data-testid="foundation-save-switch-select"] option')).some(
              (option) => (option as HTMLOptionElement).value === saveId,
            ),
          { saveId: alternativeSave.saveId },
          { timeout: 30_000 },
        );
        await saveSelect.selectOption(alternativeSave.saveId);
        await waitForSaveContext(page, alternativeSave.saveId, Math.max(args.timeoutMs, 60_000));
        await page.waitForFunction(
          () => {
            const select = document.querySelector('[data-testid="foundation-save-switch-select"]') as HTMLSelectElement | null;
            return Boolean(select && !select.disabled);
          },
          undefined,
          { timeout: 30_000 },
        ).catch(() => undefined);
        const activeSaveText = await page.getByTestId("foundation-active-save-id").innerText();
        const managerText = await page.getByTestId("active-manager-team").innerText();
        const switchedSelectedTeam = await page.getByTestId("active-manager-team").locator("select").first().inputValue();
        assertStep(step, activeSaveText.toLowerCase().includes(shortSaveId(alternativeSave.saveId).toLowerCase()), "Banner/Admin-Kontext zeigt den gewechselten Save.");
        assertStep(step, managerText.includes("Quelle"), "Teamquelle bleibt im Banner sichtbar.");
        assertStep(step, switchedSelectedTeam.length > 0, "activeManagerTeamId wurde gegen den neuen Save validiert.");
        assertStep(step, switchedSelectedTeam !== selectedBeforeSwitch || managerText.includes("zurückgesetzt") || managerText.includes("Quelle"), "Alter Team-Kontext wird nicht blind als Autoritaet uebernommen.");

        await gotoFoundation(page, args.baseUrl, "market", switchedSelectedTeam, alternativeSave.saveId);
        const marketTextAfterSwitch = await page.getByTestId("transfer-market").innerText({ timeout: args.timeoutMs }).catch(() => "");
        assertStep(step, !marketTextAfterSwitch.includes(expectedSaveId.slice(0, 8)), "Transfer-Kontext zeigt keine alte Save-ID.");

        await gotoFoundation(page, args.baseUrl, "teamSettings", switchedSelectedTeam, alternativeSave.saveId);
        await page.waitForFunction(
          () => {
            const select = document.querySelector('[data-testid="foundation-save-switch-select"]') as HTMLSelectElement | null;
            return Boolean(select && !select.disabled);
          },
          undefined,
          { timeout: 30_000 },
        );
        await page.getByTestId("foundation-save-switch-select").selectOption(expectedSaveId);
        await waitForSaveContext(page, expectedSaveId, Math.max(args.timeoutMs, 60_000));
        await waitForContextBanner(page, args.timeoutMs);
        step.details.push("Ausgangs-Save wurde nach dem Wechseltest wieder aktiviert.");
      },
    }));

    steps.push(await runStep({
      id: "transfermarkt",
      label: "Transfermarkt",
      page,
      screenshots: args.screenshots,
      screenshotName: "transfermarkt",
      run: async (step) => {
        await gotoFoundation(page, args.baseUrl, "marketV2", expectedTeamId, expectedSaveId, viewTimeoutMs, "transfer-market");
        await page.getByTestId("transfer-market").waitFor({ state: "visible", timeout: viewTimeoutMs });
        const selectedTeam = await selectTransferMarketTeam(page, expectedTeamId);
        await waitForTransferMarketV2Ready(page, viewTimeoutMs);
        await page.waitForFunction(
          () =>
            document.querySelectorAll('[data-testid="transfer-deal-open-button"], [data-testid="transfer-buy-preview-button"], [data-testid="tm-zeile"]').length > 0 ||
            (document.querySelector('[data-testid="transfer-market"]')?.textContent ?? "").includes("Freie Spieler") ||
            (document.querySelector('[data-testid="transfer-market"]')?.textContent ?? "").includes("Keine Free Agents") ||
            (document.querySelector('[data-testid="transfer-market"]')?.textContent ?? "").includes("Keine Kandidaten") ||
            (document.querySelector('[data-testid="transfer-market"]')?.textContent ?? "").includes("Weitere Kandidaten") ||
            Boolean(document.querySelector(".market-v2-budget-strip")),
          undefined,
          { timeout: 20_000 },
        ).catch(() => undefined);
        const buyButtons =
          (await page.getByTestId("transfer-deal-open-button").count()) +
          (await page.getByTestId("transfer-buy-preview-button").count()) +
          (await page.getByTestId("tm-zeile").count());
        const text = await page.getByTestId("transfer-market").innerText({ timeout: Math.max(viewTimeoutMs, 15_000) }).catch(() => "");
        assertStep(step, selectedTeam, `Team auswählbar${selectedTeam ? `: ${selectedTeam}` : ""}.`);
        assertStep(
          step,
          buyButtons > 0 || hasAny(text, ["Buy", "Kauf", "Kaufvorschau", "Kaufen", "Transfermarkt"]) || text.includes("Keine Free Agents"),
          "Buy-/Kauf-UI oder sauberer Empty-State sichtbar.",
        );
        assertStep(
          step,
          hasAny(text, ["Merken", "Merkliste", "Wishlist", "Watchlist", "Wunschliste", "Auf Wishlist", "gemerkt", "Beobachten"]),
          "Wishlist/Merken sichtbar.",
        );
        assertStep(
          step,
          hasAny(text, ["Verkauf", "Verkaufen", "Sell", "Kader", "Roster", "Kader im Fokus"]),
          "Sell-Pfad oder Kader-Verkauf erreichbar.",
        );
      },
    }));

    steps.push(await runStep({
      id: "training-facilities",
      label: "Training & Gebäude",
      page,
      screenshots: args.screenshots,
      screenshotName: "training",
      run: async (step) => {
        // Seit 21.11. ist die moderne Seite „Entwicklung“ Standard (`training-modern`); die alte
        // (`foundation-training-compact`) bleibt per ?training=klassisch erreichbar.
        await gotoFoundation(page, args.baseUrl, "trainingCompact", expectedTeamId, expectedSaveId, viewTimeoutMs, "training-modern");
        const trainingPanel = page.getByTestId("training-modern");
        await trainingPanel.waitFor({ state: "visible", timeout: viewTimeoutMs });
        const text = await page.locator("body").innerText({ timeout: Math.max(viewTimeoutMs, 15_000) }).catch(() => "");
        assertStep(step, hasAny(text, ["Trainingshalle", "Training"]), "Training-Seite lädt.");
        assertStep(step, hasAny(text, ["Entwicklung", "Netto", "Potenzial"]), "Entwicklungs-/Forecast-UI ist sichtbar.");
        assertStep(step, hasAny(text, ["wer trainiert was", "Im Blick", "Kein aktiver Kader"]), "Kader-Tabelle/Spieler-Fokus ist sichtbar.");
        assertStep(step, hasAny(text, ["Gebäude", "Belastung", "Leicht", "Hart"]), "Training-Kontext inkl. Gebäude/Belastung ist sichtbar.");
      },
    }));

    steps.push(await runStep({
      id: "team-player-drawer",
      label: "Team / Player Drawer",
      page,
      screenshots: args.screenshots,
      run: async (step) => {
        await gotoFoundation(page, args.baseUrl, "trainingCompact", expectedTeamId, expectedSaveId, viewTimeoutMs, "training-modern");
        await page.getByTestId("training-modern").waitFor({ state: "visible", timeout: viewTimeoutMs });
        const trainingProfileSelector =
          ".training-v2-rider-portrait-button, .training-v2-rider-copy .table-link-button, [data-testid=\"training-player-profile-button\"]";
        let profileButtons = await page.locator(trainingProfileSelector).count();
        let profileButtonSelector = trainingProfileSelector;
        if (profileButtons === 0) {
          await gotoFoundation(page, args.baseUrl, "lineup", expectedTeamId, expectedSaveId, viewTimeoutMs, "foundation-lineup");
          await page.getByTestId("foundation-lineup").waitFor({ state: "visible", timeout: viewTimeoutMs });
          await selectFirstUsableTeam(page);
          profileButtonSelector = ".legacy-lineup-player-link";
          profileButtons = await page.locator(profileButtonSelector).count();
          step.details.push("Training ohne Kader — Profilbuttons aus Einsatzliste gelesen.");
        }
        assertStep(step, profileButtons > 0, `Kader-/Profilbuttons sichtbar: ${profileButtons}.`);
        if (profileButtons > 0) {
          await dismissSeasonBriefingIfOpen(page, viewTimeoutMs);
          const profileButton = page.locator(profileButtonSelector).first();
          await profileButton.waitFor({ state: "visible", timeout: viewTimeoutMs });
          await profileButton.click({ timeout: viewTimeoutMs });
          // Ablauf seit 21.12. (Chris): ein Klick auf den Spielernamen öffnet überall direkt die Profilseite, das Kurzprofil (Drawer) gibt es nur in der Arena.
          // Öffnet eine Ansicht noch das Kurzprofil, führt "Ganzes Profil öffnen" zur selben Seite.
          const kurzprofil = page.getByTestId("spielerkurzprofil");
          const profilDirekt = page.getByTestId("spielerprofil-seite");
          await Promise.race([
            profilDirekt.waitFor({ state: "visible", timeout: viewTimeoutMs }),
            kurzprofil.waitFor({ state: "visible", timeout: viewTimeoutMs }),
          ]);
          if (!(await profilDirekt.isVisible().catch(() => false))) {
            const kurzText = await kurzprofil.innerText();
            assertStep(step, kurzText.trim().length > 20, "Kurzprofil zeigt Inhalt.");
            await page.getByTestId("spielerkurzprofil-ganzes-profil").click({ timeout: viewTimeoutMs });
          }
          const profilSeite = page.getByTestId("spielerprofil-seite");
          await profilSeite.waitFor({ state: "visible", timeout: viewTimeoutMs });
          const drawerText = await profilSeite.innerText();
          // Die Reiter stehen im Regieband des App-Rahmens, nicht im Seitenelement — daher die ganze Seite lesen.
          const ganzeSeite = await page.locator("body").innerText();
          assertStep(step, drawerText.trim().length > 40, "Spielerprofil zeigt Inhalt.");
          assertStep(step, hasAny(ganzeSeite, ["Überblick", "Disziplinen", "Leistung", "Entwicklung", "Vertrag", "Karriere"]), "Spielerprofil zeigt die Reiter.");
          assertStep(step, (await page.getByTestId("spielerprofil-seite").getAttribute("data-spieler")) !== null, "Profilseite kennt den Spieler.");
          const closeButton = page.getByRole("button", { name: /^Schliessen$/ });
          if (await closeButton.isVisible().catch(() => false)) {
            await closeButton.click();
          } else {
            await gotoFoundation(page, args.baseUrl, "trainingCompact", expectedTeamId, expectedSaveId, viewTimeoutMs, "foundation-training-compact");
          }
        }
      },
    }));

    steps.push(await runStep({
      id: "lineup",
      label: "Einsatzliste",
      page,
      screenshots: args.screenshots,
      screenshotName: "lineup",
      run: async (step) => {
        await gotoFoundation(page, args.baseUrl, "lineup", expectedTeamId, expectedSaveId, viewTimeoutMs, "foundation-lineup");
        await page.getByTestId("foundation-lineup").waitFor({ state: "visible", timeout: viewTimeoutMs });
        await selectFirstUsableTeam(page);
        const text = await pageText(page);
        assertStep(step, hasAny(text, ["Taktik", "Einsatzliste"]), "Taktik (Einsatzliste) lädt.");
        assertStep(step, hasAny(text, ["Done: Player Drawer", "Spieler", "Keine", "Empty"]), "Echte Spieler oder klare Empty-State-Warning sichtbar.");
        assertStep(step, hasAny(text, ["Formkarten", "Formkarte", "Form"]), "Formkarten/Modifier-Hinweise sichtbar.");
        assertStep(step, hasAny(text, ["Arena", "Matchday Arena"]), "Arena-Link oder Arena-Hinweis sichtbar.");
      },
    }));

    steps.push(await runStep({
      id: "arena",
      label: "Arena",
      page,
      screenshots: args.screenshots,
      screenshotName: "arena",
      run: async (step) => {
        await gotoFoundation(page, args.baseUrl, "matchdayArena", expectedTeamId, expectedSaveId, viewTimeoutMs, "#foundation-matchday-arena");
        await page.locator("#foundation-matchday-arena").waitFor({ state: "attached", timeout: viewTimeoutMs });
        // Nur noch die Locator, die im App-Code tatsaechlich vergeben werden: das
        // Buehnen-Wurzelelement und die Warnliste. Die uebrigen Einträge dieser Liste
        // (.arena-v2-shell, .arena-v2-board-row, .matchday-arena-lane,
        // .matchday-arena-empty-card, .foundation-matchday-arena-panel,
        // arena-lineup-blocker) gehoerten zur entfernten Arena-v2-Panel-UI — vier davon
        // existieren nur noch als CSS-Regel in globals.css, die kein Element mehr traegt,
        // die anderen zwei gar nicht. Sie konnten also nie treffen und liessen die Liste
        // breiter aussehen, als sie war.
        await page
          .locator("[data-testid='arena-stage'], #foundation-matchday-arena .warning-list")
          .first()
          .waitFor({ state: "visible", timeout: viewTimeoutMs });
        // Die Arena (Disziplin-Bühne) lädt ihre Steuerung asynchron aus /api/matchday/arena-base.
        // Vor den (instant) Button-Checks unten warten, bis die Controls tatsächlich gerendert
        // sind — sonst racet der arena-reset-/step-Check gegen den Bühnen-Render.
        // Vor dem Anpfiff gibt es diese Steuerung bewusst nicht; der Zustand zaehlt deshalb mit, sonst laeuft die
        // Wartezeit hier voll aus (gemessen 22.12.: 90 s).
        await page
          .locator(
            "[data-arena-prematch='true'], [data-testid='arena-primary-step'], [data-testid='arena-reset'], [data-testid='arena-discipline-commit-status']",
          )
          .first()
          .waitFor({ state: "visible", timeout: viewTimeoutMs })
          .catch(() => {});
        const text = await pageText(page);
        assertStep(
          step,
          hasAny(text, [
            "Matchday Arena",
            // "Arena v2" ist raus: der Text kommt im App-Code nicht mehr vor (nur noch in
            // einem Kommentar in matchday-arena-session-cache.ts, also nie auf der Seite).
            "Zur Arena",
            "Arena noch nicht bereit",
            "Arena-Kontext fehlt",
            // Vorher stand hier "Spieltagsergebnis" — die Ueberschrift der entfernten
            // Sektion. Der Disziplin-Waehler im Buehnen-Kopf ist immer da; das Praefix
            // deckt beide Beschriftungen ab ("Disziplin (Spieltag)" bzw. Admin-Variante).
            "Disziplin (",
            "Lineup bestätigen",
            // Vor dem Anpfiff rendert die Arena nicht die Buehne, sondern den
            // Startbereitschafts-Zustand. Vorher stand dort eine alphabetisch
            // erfundene Rangliste mit Medaillen — der Zustand ist neu, nicht der Reiter.
            "Vor dem Anpfiff",
          ]),
          "Arena öffnet.",
        );
        // `blockerVisible` ist ersatzlos weg: `arena-lineup-blocker` wird im App-Code nicht
        // mehr vergeben, der Wert war also immer `false`. Er stand unten in zwei Zusagen als
        // Alternative (`stepButtonVisible || blockerVisible`) und liess sie toleranter
        // aussehen, als sie sind — an der Auswertung aendert das Entfernen nichts.
        const laneOrEmptyVisible = await page
          .locator("[data-testid='arena-stage'], #foundation-matchday-arena .warning-list")
          .first()
          .isVisible()
          .catch(() => false);
        const stepButtonVisible =
          // Neue Arena (Disziplin-Bühne): primärer ▶ Start/Etappe-Button. Gewertet wird pro
          // Disziplin — eine fertig gespielte Disziplin bucht sich selbst und meldet das
          // über den Wertungsstatus. „Spieltag abschliessen" sitzt seit #247 ebenfalls in
          // der Bühne, erscheint aber erst nach beiden Disziplinen und ist hier nicht der
          // erwartete Zustand.
          (await page.getByTestId("arena-primary-step").isVisible().catch(() => false)) ||
          (await page.getByTestId("arena-discipline-commit-status").isVisible().catch(() => false)) ||
          (await page.getByRole("button", { name: /^Step$/ }).isVisible().catch(() => false)) ||
          (await page.getByRole("button", { name: /^Weiter$/ }).first().isVisible().catch(() => false)) ||
          (await page.getByRole("button", { name: /^Play$/ }).isVisible().catch(() => false));
        const resetButtonVisible =
          (await page.getByTestId("arena-reset").isVisible().catch(() => false)) ||
          (await page.getByRole("button", { name: /^Reset$/ }).isVisible().catch(() => false));
        assertStep(
          step,
          laneOrEmptyVisible ||
            // "Spieltagsergebnis" ist raus — die Ueberschrift der mit #247 entfernten
            // Sektion. Die uebrigen Alternativen bleiben unangetastet.
            hasAny(text, ["Team-Lanes", "Noch keine", "Arena-Kontext", "Scoreboard", "Fokus-Team", "Teams", "Reveal", "Einsatzliste", "Taktik"]),
          "Lanes oder sauberer Empty-State sichtbar.",
        );
        // Fehlt die Einsatzliste, kann der Spieltag nicht starten — die Arena zeigt dann
        // bewusst KEINE Buehnensteuerung, sondern den Vor-dem-Anpfiff-Zustand mit genau
        // einer Handlung. Die beiden Zusagen unten forderten bisher unbedingt Step- und
        // Reset-Knopf und schrieben damit den alten Zustand fest, in dem die Buehne auch
        // ohne startbaren Spieltag Steuerung (und eine alphabetisch erfundene Rangliste)
        // anzeigte. Sie pruefen jetzt den Zustand, der wirklich da ist.
        const preMatchVisible = await page
          .locator("[data-arena-prematch='true']")
          .isVisible()
          .catch(() => false);
        if (preMatchVisible) {
          const lineupCtaVisible = await page
            .getByTestId("arena-prematch-lineup-cta")
            // Seit 02.01. steht „Taktik für …“ nur einmal: im Kopf (foundation-global-next-button).
            .or(page.getByTestId("foundation-global-next-button").filter({ hasText: /Taktik/ }))
            .isVisible()
            .catch(() => false);
          assertStep(step, lineupCtaVisible, "Vor dem Anpfiff: Weg zur Einsatzliste sichtbar.");
          // Die Gegenprobe gehoert dazu: waere hier doch Steuerung sichtbar, haetten wir
          // den Zustand nur uebermalt statt ihn zu loesen.
          assertStep(step, !stepButtonVisible && !resetButtonVisible, "Vor dem Anpfiff: keine Buehnensteuerung.");
        } else {
          assertStep(step, stepButtonVisible, "Step-/Weiter-Button sichtbar.");
          assertStep(step, resetButtonVisible, "Reset-Button sichtbar.");
        }
      },
    }));

    steps.push(await runStep({
      id: "preseason",
      label: "Pre-Season",
      page,
      screenshots: args.screenshots,
      screenshotName: "preseason",
      run: async (step) => {
        const url = new URL("/foundation", args.baseUrl);
        url.searchParams.set("view", "cockpit");
        url.searchParams.set("team", expectedTeamId);
        if (expectedSaveId) {
          url.searchParams.set("saveId", expectedSaveId);
        }
        await page.goto(url.toString(), {
          waitUntil: "domcontentloaded",
          timeout: Math.max(args.timeoutMs, 60_000),
        });
        await page.getByTestId("foundation-cockpit").waitFor({ state: "visible", timeout: args.timeoutMs });
        const text = await pageText(page);
        assertStep(step, text.includes("Pre-Season Workflow"), "Pre-Season Workflow sichtbar.");
        assertStep(step, hasAny(text, ["season_rewards", "player_development", "transfer_buy_phase", "Pre-Season Preview"]), "Workflow-Steps sichtbar.");
        assertStep(step, hasAny(text, ["preview", "idle", "produktiver Step nur mit Confirm"]), "Öffnen bleibt preview-/idle-orientiert.");
      },
    }));

    if (args.writeMode && args.confirmTestsave) {
      steps.push(await runStep({
        id: "inbox-status-write",
        label: "Inbox Status (Write Smoke)",
        page,
        screenshots: false,
        run: async (step) => {
          await gotoFoundation(page, args.baseUrl, "inboxV2", expectedTeamId, expectedSaveId, viewTimeoutMs, "foundation-inbox-v2");
          await page.getByTestId("foundation-inbox-v2").waitFor({ state: "visible", timeout: viewTimeoutMs });
          const dismissButton = page.getByRole("button", { name: "Ausblenden" }).first();
          const hasDismiss = await dismissButton.isVisible().catch(() => false);
          if (hasDismiss) {
            await dismissButton.click();
            step.details.push("Inbox item dismissed on testsave.");
          } else {
            step.warnings.push("No dismissable inbox item visible — skipped.");
          }
        },
      }));

      steps.push(await runStep({
        id: "training-mode-write",
        label: "Training Mode (Write Smoke)",
        page,
        screenshots: false,
        run: async (step) => {
          await gotoFoundation(page, args.baseUrl, "trainingCompact", expectedTeamId, expectedSaveId, viewTimeoutMs, "foundation-training-compact");
          await page.locator("#foundation-training-compact").waitFor({ state: "visible", timeout: viewTimeoutMs });
          // Seit Paket T5 ist die Team-Rail (.velo-intensity-segment) nur noch eine
          // VORSCHAU (Simulation) — geschrieben wird pro Spieler über die
          // Zeilen-Segmente der Steuer-Tabelle. Der Write-Smoke klickt deshalb
          // zuerst ein Zeilen-Segment; die alte Rail bleibt als Fallback für
          // Legacy-Ansichten.
          const rowSegment = page.locator(".nl-training-row-seg-btn").first();
          const legacySegment = page.locator(".velo-intensity-segment").filter({ hasText: "Leicht" }).first();
          if (await rowSegment.isVisible().catch(() => false)) {
            await rowSegment.click();
            step.details.push("Training row intensity segment clicked on testsave.");
          } else if (await legacySegment.isVisible().catch(() => false)) {
            await legacySegment.click();
            step.details.push("Training mode segment clicked on testsave (legacy rail).");
          } else {
            step.warnings.push("No training intensity segment visible — skipped.");
          }
        },
      }));

      steps.push(await runStep({
        id: "matchday-apply-dry-run",
        label: "Matchday Apply (Write Smoke)",
        page,
        screenshots: false,
        run: async (step) => {
          const saveId = beforeBody.save?.saveId;
          const seasonId = beforeBody.save?.gameState?.season?.id;
          const matchdayId = beforeBody.save?.gameState?.matchdayState?.matchdayId;
          if (!saveId || !seasonId || !matchdayId) {
            step.warnings.push("Matchday apply smoke skipped: save context incomplete.");
            return;
          }

          const dryRunResponse = await fetch(`${args.baseUrl}/api/resolve/legacy-matchday-apply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              saveId,
              seasonId,
              matchdayId,
              source: "sqlite",
              dryRun: true,
            }),
          });
          const dryRunPayload = (await dryRunResponse.json()) as { success?: boolean; error?: string; canExecute?: boolean };
          assertStep(step, dryRunResponse.ok, `Matchday apply dry-run HTTP ${dryRunResponse.status}.`);
          assertStep(step, dryRunPayload.success !== false, dryRunPayload.error ?? "Matchday apply dry-run ok.");

          if (dryRunPayload.canExecute === true) {
            const executeResponse = await fetch(`${args.baseUrl}/api/resolve/legacy-matchday-apply`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                saveId,
                seasonId,
                matchdayId,
                source: "sqlite",
                execute: true,
                confirm: "APPLY_MATCHDAY_RESULT",
              }),
            });
            const executePayload = (await executeResponse.json()) as { success?: boolean; error?: string };
            assertStep(step, executeResponse.ok && executePayload.success !== false, executePayload.error ?? "Matchday apply execute ok.");
            step.details.push("Destructive matchday apply executed on confirmed testsave.");
          } else {
            step.warnings.push("Matchday apply execute skipped: dry-run reported canExecute=false.");
          }
        },
      }));
    }

    let afterBody: ActiveSaveResponse | null = null;
    let afterSignature: DestructiveSignature | null = null;
    let destructiveSignatureUnchanged = false;
    try {
      afterBody = await activeSaveWithRetries(args.baseUrl, args.timeoutMs);
      const afterContentSignature = await fetchSaveContentSignature(args.baseUrl, afterBody.save?.saveId ?? null, args.timeoutMs);
      afterSignature = buildDestructiveSignature(afterBody, afterContentSignature);
      destructiveSignatureUnchanged = signaturesEqual(beforeSignature, afterSignature);
      const signatureStep = makeStep("write-safety-signature", "Write-Safety Signature");
      assertStep(signatureStep, destructiveSignatureUnchanged, "Destructive signature unchanged.");
      steps.push(signatureStep);
    } catch (error) {
      const signatureStep = makeStep("write-safety-signature", "Write-Safety Signature");
      signatureStep.status = "failed";
      signatureStep.details.push(error instanceof Error ? `Final save signature check failed: ${error.message}` : `Final save signature check failed: ${String(error)}`);
      steps.push(signatureStep);
    }
    const reportSave = afterBody?.save ?? beforeBody.save;
    const destructiveMutatingRequests = mutatingRequests.filter(isDestructiveSmokeRequest);
    const defaultReadOnly = !args.writeMode && destructiveMutatingRequests.length === 0 && destructiveSignatureUnchanged;
    if (!args.writeMode && !defaultReadOnly && steps.every((step) => step.status !== "failed")) {
      const readOnlyStep = makeStep("default-read-only-gate", "Default Read-only Gate");
      readOnlyStep.status = "failed";
      if (destructiveMutatingRequests.length > 0) {
        readOnlyStep.details.push(
          `FAILED: Default smoke observed destructive requests: ${destructiveMutatingRequests.map((entry) => `${entry.method} ${entry.url}`).join(" | ")}`,
        );
      }
      if (!destructiveSignatureUnchanged) {
        readOnlyStep.details.push("FAILED: Default smoke destructive signature changed.");
      }
      steps.push(readOnlyStep);
    }
    const finishedAt = new Date().toISOString();
    const artifacts = {
      markdown: path.join(OUTPUT_DIR, "gameplay-smoke-summary.md"),
      json: path.join(OUTPUT_DIR, "gameplay-smoke-proof.json"),
    };
    const report = {
      startedAt,
      finishedAt,
      baseUrl: args.baseUrl,
      mode: args.writeMode ? "write-confirmed" : "read-only",
      activeSave: reportSave,
      beforeSignature,
      afterSignature,
      defaultReadOnly,
      destructiveSignatureUnchanged,
      mutatingRequests,
      destructiveMutatingRequests,
      steps,
      artifacts,
    };

    await fs.writeFile(artifacts.json, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    await fs.writeFile(artifacts.markdown, buildMarkdown(report), "utf8");

    for (const step of steps) {
      console.log(`${step.status === "passed" ? "OK" : "ERR"} ${step.label}`);
      for (const detail of step.details) {
        console.log(`  - ${detail}`);
      }
    }
    console.log(`proof json: ${artifacts.json}`);
    console.log(`summary md: ${artifacts.markdown}`);

    const failedSteps = steps.filter((step) => step.status === "failed");
    if (failedSteps.length > 0 || (!args.writeMode && !defaultReadOnly)) {
      if (!args.writeMode && destructiveMutatingRequests.length > 0) {
        console.error(`Default smoke observed destructive requests: ${destructiveMutatingRequests.map((entry) => `${entry.method} ${entry.url}`).join(" | ")}`);
      }
      if (!destructiveSignatureUnchanged) {
        console.error("Default smoke destructive signature changed.");
      }
      process.exitCode = 1;
    }
  } finally {
    await browser?.close().catch((error) => {
      console.warn(`[gameplay-smoke] Browser cleanup warning: ${error instanceof Error ? error.message : String(error)}`);
    });
    if (startedServer) {
      await stopServer(startedServer).catch((error) => {
        console.warn(`[gameplay-smoke] Server cleanup warning: ${error instanceof Error ? error.message : String(error)}`);
      });
    }
  }
}

async function stopServer(child: ChildProcessWithoutNullStreams) {
  if (child.exitCode != null || child.signalCode != null) return;
  child.kill("SIGTERM");
  await Promise.race([
    new Promise((resolve) => child.once("exit", resolve)),
    delay(3000).then(() => {
      if (child.exitCode == null && child.signalCode == null) {
        child.kill("SIGKILL");
      }
    }),
  ]);
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
