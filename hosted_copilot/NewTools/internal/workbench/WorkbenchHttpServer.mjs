import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { extname } from "node:path";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { WorkbenchRuntime, containedPath } from "./WorkbenchRuntime.mjs";
import { WorkingStoreError } from "./SqliteWorkingStore.mjs";
import { runWorkingOperation, storeFailure } from "./Invoke-WorkingStore.mjs";
import { WorkbenchWorkers } from "./WorkbenchWorkers.mjs";

const controls = new Set(["initialize", "load", "load-workbench", "model-configuration", "model-selections",
  "cached-model-options", "model-options", "save-model-profile", "save-composer", "new-chat", "get-chat",
  "get-check", "prepare-chat", "cancel-chat", "cancel-check"]);
const edits = new Set(["save-wording", "save-decisions", "save-resolution", "restore", "reset",
  "save-override", "remove-override", "save-bulk", "undo-bulk", "undo-plan", "accept-overlap"]);
const utf8 = new TextDecoder("utf-8", { fatal: true });
const invalid = () => new WorkingStoreError("invalid-input", "The request requires a supported operation and valid arguments");
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const keys = (value, names) => object(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));

async function payload(request, limit) {
  const length = Number(request.headers["content-length"]);
  if (!Number.isSafeInteger(length) || length < 1 || length > limit) throw invalid();
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try {
    const body = Buffer.concat(chunks);
    if (body.length !== length) throw invalid();
    const envelope = JSON.parse(utf8.decode(body));
    if (!keys(envelope, ["payloadBase64"]) || typeof envelope.payloadBase64 !== "string") throw invalid();
    const bytes = Buffer.from(envelope.payloadBase64, "base64");
    if (!bytes.length || bytes.toString("base64") !== envelope.payloadBase64
      || (limit === 1048576 && bytes.length > 524288)) throw invalid();
    return JSON.parse(utf8.decode(bytes));
  } catch { throw invalid(); }
}

function tokenMatches(candidate, expected) {
  if (typeof candidate !== "string" || !expected) return false;
  const bytes = Buffer.from(candidate), wanted = Buffer.from(expected);
  return bytes.length === wanted.length && timingSafeEqual(bytes, wanted);
}

function workingRequest(runtime, config, operation, args) {
  if ((!edits.has(operation) && !controls.has(operation)) || !object(args)) throw invalid();
  if (["cached-model-options", "load-workbench", "model-options"].includes(operation) && Object.keys(args).length) throw invalid();
  if (operation === "save-model-profile" && (!keys(args, ["expectedRevision", "profile", "settings"])
    || !["default", "ruleEvaluation", "chat-details", "assessment-details", "rule-issue"].includes(args.profile)
    || (args.settings !== null && !keys(args.settings, ["model", "reasoningEffort"])))) throw invalid();
  if (operation === "load-workbench") return runtime.load(config.evaluatorCommand);
  const context = {};
  if (!["cached-model-options", "save-model-profile"].includes(operation)) {
    const catalog = runtime.catalog();
    Object.assign(context, { catalogSha256: catalog.catalogSha256, protectedRulesSha256: catalog.protectedRulesSha256,
      rules: catalog.catalog.rules, identity: config.bootstrap.maintainerIdentity });
    if (operation === "initialize") {
      const read = name => runtime.readJson(containedPath(config.siteDirectory, `${name}.json`), `workbench/${name}-v4.schema.json`).value;
      context.display = read("workbench-display");
      context.ruleIssues = read("workbench-rule-issues");
      context.modelProfiles = runtime.store.getModelProfiles();
    } else if (operation === "accept-overlap") {
      context.authoritySha256 = runtime.load(config.evaluatorCommand).runtime.relationshipReview.authoritySha256;
    } else if (operation === "prepare-chat") {
      const { ruleAssistance } = runtime.load(config.evaluatorCommand).runtime;
      context.chatAuthoritySha256 = ruleAssistance.authoritySha256;
      context.ruleIssuesSha256 = ruleAssistance.ruleIssuesSha256;
    } else if (["model-configuration", "model-selections"].includes(operation)) {
      runtime.store.validateContext(context);
    }
  }
  const result = runWorkingOperation(runtime.store, { operation, args, context });
  if (!edits.has(operation)) return result;
  try { return { result, working: runtime.load() }; }
  catch { throw new WorkingStoreError("unknown-outcome", "The save completed, but its saved state could not be loaded; inspect saved state before retrying"); }
}

const input = createInterface({ input: process.stdin });
const [line] = await once(input, "line");
const config = JSON.parse(line);
const runtime = new WorkbenchRuntime(config.repositoryRoot, config.databasePath);
const workers = new WorkbenchWorkers(config, runtime.store);
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
const server = createServer(async (req, res) => {
  const send = (status, value, type = "application/json; charset=utf-8") => {
    if (res.destroyed) return;
    const body = Buffer.isBuffer(value) ? value : Buffer.from(typeof value === "string" ? value : JSON.stringify(value));
    res.writeHead(status, { "Content-Type": type, "Content-Length": body.length, "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    res.end(req.method === "HEAD" ? undefined : body);
  };
  const text = (code, message) => send(code, message, "text/plain; charset=utf-8");
  let workingData = false;
  try {
    if (![`127.0.0.1:${config.port}`, `localhost:${config.port}`].includes(req.headers.host)) return text(421, "Misdirected Request");
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET" || req.method === "HEAD") {
      if (url.pathname === "/shutdown-config") return send(200, { shutdownToken: config.bootstrap.shutdownToken });
      if (url.pathname === "/runtime-config") {
        if (url.search === "?startup=1") return send(200, config.bootstrap);
        try {
          const working = runtime.load(config.evaluatorCommand);
          return send(200, { ...config.bootstrap, ...working.runtime, workingDataInitialized: true });
        } catch (error) {
          if (error.code !== "not-initialized") throw error;
          return send(200, { ...config.bootstrap, ruleAssistance: null, relationshipReview: null, workingDataInitialized: false });
        }
      }
      let file;
      try { file = containedPath(config.siteDirectory, decodeURIComponent(url.pathname.slice(1)) || "index.html"); }
      catch { return text(404, "Not Found"); }
      if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return text(404, "Not Found");
      return send(200, readFileSync(file), mime[extname(file)] ?? "application/octet-stream");
    }
    if (req.method !== "POST") return text(405, "Method Not Allowed");
    if (url.pathname === "/shutdown") {
      if (!tokenMatches(req.headers["x-workbench-shutdown-token"], config.bootstrap.shutdownToken)) return text(403, "Forbidden");
      send(200, { status: "shutting-down" });
      stop();
      return;
    }
    if (!["/working-data", "/assist-rule", "/check-relationships", "/verify-relationship-reviews"].includes(url.pathname)) return text(405, "Method Not Allowed");
    if (!tokenMatches(req.headers["x-workbench-operation-token"], config.bootstrap.operationToken)) return text(403, "Forbidden");
    workingData = url.pathname === "/working-data";
    const data = await payload(req, url.pathname === "/assist-rule" ? 1048576 : 16777216);
    if (url.pathname === "/working-data") {
      if (!keys(data, ["operation", "args"])) throw invalid();
      if (data.operation !== "model-options") return send(200, { value: workingRequest(runtime, config, data.operation, data.args) });
      if (!keys(data.args, [])) throw invalid();
    }
    const job = await workers.run(url.pathname, data, res);
    if (job) send(job.status, job.body);
  } catch (error) {
    const failure = storeFailure(error);
    if (res.destroyed || !(error instanceof WorkingStoreError)) process.stderr.write(`Workbench request failed: ${failure.code}\n`);
    const status = failure.code === "invalid-input" ? (workingData ? config.invalidInputStatus : 400)
      : workingData && error instanceof WorkingStoreError ? 409 : 500;
    send(status, { error: failure });
  }
});

let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  server.close();
  workers.stop();
  server.closeAllConnections();
  input.close();
  process.stdin.destroy();
}
input.once("close", stop);
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
server.listen(config.port, "127.0.0.1");
try {
  await once(server, "listening");
  runtime.store.recoverInterruptedRequests();
  process.stdout.write("ready\n");
  await once(server, "close");
  await workers.finished();
} finally {
  runtime.close();
}
