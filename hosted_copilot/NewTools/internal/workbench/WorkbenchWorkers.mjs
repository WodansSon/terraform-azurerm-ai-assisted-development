import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";

const supervisor = fileURLToPath(new URL("./Invoke-WorkbenchHttpWorker.ps1", import.meta.url));

export class WorkbenchWorkers {
  constructor(config, store) {
    this.config = config;
    this.store = store;
    this.lanes = new Map();
    this.pending = new Set();
    this.stopping = false;
  }

  async run(endpoint, data, response) {
    const lane = endpoint === "/working-data" ? "models" : "evaluation";
    const abort = new AbortController();
    const disconnect = () => abort.abort();
    response.once("close", disconnect);
    this.pending.add(abort);
    const execute = async () => {
      try {
        if (this.stopping || abort.signal.aborted || response.destroyed) return;
        const directory = mkdtempSync(join(tmpdir(), "hosted-workbench-worker-"));
        try {
          const request = join(directory, "request.json"), output = join(directory, "response.json");
          writeFileSync(request, JSON.stringify(data), { mode: 0o600 });
          const child = spawn("pwsh", ["-NoLogo", "-NoProfile", "-NonInteractive", "-File", supervisor,
            "-Endpoint", endpoint, "-RequestPath", request, "-OutputPath", output, "-RepositoryRoot", this.config.repositoryRoot,
            "-WorkingDatabasePath", this.config.databasePath, "-EvaluatorCommand", this.config.evaluatorCommand],
          { windowsHide: true, stdio: ["pipe", "ignore", "ignore"] });
          const cancel = () => child.stdin.end();
          abort.signal.addEventListener("abort", cancel, { once: true });
          try {
            const [code] = await once(child, "close");
            if (abort.signal.aborted) return;
            if (![0, 1, 2].includes(code)) throw new Error("Workbench worker did not confirm an outcome");
            return { status: code === 0 ? 200 : code === 2 ? 409 : 500, body: readFileSync(output) };
          } finally {
            abort.signal.removeEventListener("abort", cancel);
          }
        } finally { rmSync(directory, { recursive: true, force: true }); }
      } finally {
        this.settle(endpoint, data);
      }
    };
    const task = (this.lanes.get(lane) ?? Promise.resolve()).then(execute, execute);
    this.lanes.set(lane, task);
    try { return await task; }
    finally {
      response.removeListener("close", disconnect);
      this.pending.delete(abort);
      if (this.lanes.get(lane) === task) this.lanes.delete(lane);
    }
  }

  settle(endpoint, data) {
    if (!data || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.requestId)) return;
    if (endpoint === "/check-relationships" && typeof data.candidateKey === "string") {
      this.store.settleRequest({ kind: "check", candidateKey: data.candidateKey, requestId: data.requestId });
    } else if (endpoint === "/assist-rule") {
      const viewKind = Object.hasOwn(data, "viewKind") ? data.viewKind : "candidate-sources";
      const targetKey = viewKind === "rule-issues" ? data.ruleIssueId : data.candidateKey;
      if (["candidate-sources", "assessment-results", "rule-issues"].includes(viewKind)
        && Number.isSafeInteger(data.conversationId) && data.conversationId > 0 && typeof targetKey === "string") {
        this.store.settleRequest({ kind: "chat", viewKind, targetKey, conversationId: data.conversationId, requestId: data.requestId });
      }
    }
  }

  stop() {
    this.stopping = true;
    for (const controller of this.pending) controller.abort();
  }

  finished() { return Promise.allSettled([...this.lanes.values()]); }
}
