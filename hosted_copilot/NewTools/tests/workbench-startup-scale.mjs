import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { SqliteWorkingStore } from "../internal/workbench/SqliteWorkingStore.mjs";

const [root, tools, temp, fixtureDb, evaluator] = process.argv.slice(2);
const require = createRequire(new URL("../../tools/npm/package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const display = JSON.parse(readFileSync(join(temp, "workbench-display.json"), "utf8"));
const issues = JSON.parse(readFileSync(join(temp, "workbench-rule-issues.json"), "utf8"));
const original = display.candidates.find(candidate => candidate.recommendation?.hostedId === "REVIEW-REPO-001");
const template = issues.issues[0];
const templateKey = template.candidateKeys[0];
while (display.candidates.length < 184) {
  const index = display.candidates.length;
  const candidate = structuredClone(original);
  const source = candidate.source;
  source.id = `startup-fixture-${index}`;
  source.text = `Synthetic passage ${index}. ` + "Synthetic supporting evidence. ".repeat(440);
  source.contentSha256 = createHash("sha256").update(source.text).digest("hex");
  candidate.assessment.id = `fixture-${index}`;
  candidate.members = [{ ...candidate.members[0], source, assessment: candidate.assessment }];
  const rule = `STARTUP-RULE-${String(index).padStart(3, "0")}`;
  candidate.recommendation.hostedId = rule;
  const binding = candidate.recommendation.sourceRelationships[0];
  binding.sourceId = source.id;
  display.sourceFiles.push({ sourceDefinitionId: binding.sourceDefinitionId, sourceId: source.id, contentSha256: source.contentSha256 });
  display.candidates.push(candidate);
  if (issues.issues.length < 14) {
    const key = `${source.lane}:${source.id}:${candidate.assessment.id}`;
    issues.issues.push(JSON.parse(JSON.stringify(template).replaceAll(templateKey, key).replaceAll(original.recommendation.hostedId, rule)));
  }
}
issues.sourceFiles = display.sourceFiles;
const path = join(temp, "scale.sqlite");
const fixture = new SqliteWorkingStore(fixtureDb);
const store = new SqliteWorkingStore(path, { initialize: true });
try {
  store.initializeFromDisplay({ display, ruleIssues: issues, modelProfiles: fixture.getModelProfiles() });
} finally { store.close(); fixture.close(); }
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const { port } = portProbe.address();
await new Promise(resolve => portProbe.close(resolve));
const url = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ executablePath: await require("puppeteer").executablePath(), headless: true });
const context = await browser.newContext({ reducedMotion: "no-preference" });
const page = await context.newPage();
assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), false);
const start = performance.now();
const launcher = spawn("pwsh", ["-NoProfile", "-File", join(tools, "Start-RuleWorkbench.ps1"), "-SiteDirectory", join(temp, "scale-site"),
  "-WorkingDatabasePath", path, "-Port", String(port), "-OwnerProcessId", String(process.pid), "-EvaluatorCommand", evaluator,
  "-SkipGitHubAuthorization", "-NoLaunch"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] });
const ended = once(launcher, "exit");
const lines = createInterface({ input: launcher.stdout });
const elapsed = () => Math.round(performance.now() - start);
let bootstrap;
try {
  const timeout = setTimeout(() => lines.close(), 30000);
  let preflightStart, preflightReady, staged, listening;
  try {
    for await (const line of lines) {
      if (/^\s*Prerequisites\s*$/i.test(line)) preflightStart = elapsed();
      if (/^\s*LLM Availability\s*$/i.test(line)) preflightReady = elapsed();
      if (/^\s*New Hosted Rule Workbench\s*$/i.test(line)) staged = elapsed();
      if (line.includes("Press Ctrl+C to stop the Workbench.")) { listening = elapsed(); break; }
    }
  } finally { clearTimeout(timeout); }
  assert.ok(listening, "The fixture's production launcher did not announce readiness");
  assert.ok(preflightStart <= preflightReady && preflightReady <= staged && staged <= listening, "Launcher phases must be present in startup order");
  console.log(`Launcher phases: process and imports ${preflightStart} ms; prerequisite and model preflight ${preflightReady - preflightStart} ms; staging ${staged - preflightReady} ms; SQL validation and listener ${listening - staged} ms.`);
  const config = await fetch(`${url}/runtime-config?startup=1`);
  assert.equal(config.status, 200);
  bootstrap = await config.json();
  const navigate = async () => {
    await page.goto(url);
    await page.waitForFunction(() => performance.getEntriesByName("workbench-startup", "measure").length === 1
      && !document.querySelector("#workspace").inert && !document.querySelector("#workspace").classList.contains("icon-paint-pending"));
    return page.evaluate(() => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) throw new Error("Expected normal motion");
      const load = performance.getEntriesByType("resource").filter(entry => new URL(entry.name).pathname === "/working-data")
        .sort((a, b) => b.decodedBodySize - a.decodedBodySize)[0];
      const ready = performance.getEntriesByName("workbench-load-ready", "mark").at(-1).startTime;
      return { readyMs: Math.round(ready), readyAt: performance.timeOrigin + ready,
        dataMs: Math.round(load.responseEnd - load.startTime), bytes: load.decodedBodySize, candidates: sqlWorkingData.display.candidates.length,
        issues: sqlWorkingData.ruleIssues.issues.length, decision: sqlWorkingData.decisions[0] };
    });
  };
  const cold = await navigate();
  assert.equal(cold.candidates, 184);
  assert.equal(cold.issues, 14);
  assert.ok(cold.bytes >= 4_600_000, "The browser must receive representative full evidence");
  const args = { candidateKey: cold.decision.candidateKey, expectedRevision: cold.decision.revision, proposedText: "Preserve the café scope in this synthetic edit." };
  const save = async () => {
    const r = await fetch(`${url}/working-data`, { method: "POST", headers: { "Content-Type": "application/json",
      "X-Workbench-Operation-Token": bootstrap.operationToken }, body: JSON.stringify({ payloadBase64: Buffer.from(JSON.stringify({ operation: "save-wording", args })).toString("base64") }) });
    return { status: r.status, body: await r.json() };
  };
  const saveStart = performance.now();
  const saved = await save();
  const saveMs = Math.round(performance.now() - saveStart);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.value.result.proposedText, args.proposedText);
  assert.equal(saved.body.value.working.decisions[0].proposedText, args.proposedText);
  assert.equal((await save()).body.error.code, "conflict");
  const reopened = await navigate();
  assert.equal(reopened.decision.proposedText, args.proposedText);
  const totalMs = Math.round(cold.readyAt - performance.timeOrigin - start);
  console.log(`Production launcher ${listening} ms before serving; launch to usable ${totalMs} ms; first navigation ${cold.readyMs} ms (data ${cold.dataMs} ms, ${cold.bytes} bytes); save ${saveMs} ms; reopen ${reopened.readyMs} ms.`);
  assert.ok(cold.readyMs <= 1000 && reopened.readyMs <= 1000, "Complete representative browser readiness exceeded one second");
} finally {
  try {
    if (bootstrap) {
      const shutdown = await fetch(`${url}/shutdown`, { method: "POST", signal: AbortSignal.timeout(5000),
        headers: { "X-Workbench-Shutdown-Token": bootstrap.shutdownToken } });
      assert.equal(shutdown.status, 200);
    }
  } finally {
    const deadline = setTimeout(() => launcher.kill(), bootstrap ? 15000 : 0);
    try {
      await browser.close();
      const [code] = await ended;
      if (bootstrap) assert.equal(code, 0, "The fixture launcher did not shut down cleanly");
    }
    finally { clearTimeout(deadline); }
  }
}
