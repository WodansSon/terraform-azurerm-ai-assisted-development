const { openWorkbench } = require("../helpers/workbench.cjs");

const behaviorIds = ["WB-UX-ISOLATION-001", "WB-UX-STARTUP-001"];

async function verifyStartupNavigation(page, baseUrl, assert) {
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(10000);
  let releaseWorking;
  let releaseModels;
  const workingGate = new Promise(resolve => { releaseWorking = resolve; });
  const modelGate = new Promise(resolve => { releaseModels = resolve; });
  const operation = request => JSON.parse(Buffer.from(request.postDataJSON().payloadBase64, "base64").toString("utf8")).operation;
  const delayedStartup = async route => {
    const name = operation(route.request());
    if (name === "load-workbench") await workingGate;
    if (name === "cached-model-options") await modelGate;
    await route.continue();
  };
  const pageErrors = [];
  const recordError = error => pageErrors.push(error.name);
  const inspectControls = () => page.evaluate(() => ({
    loading: elements.workspace.getAttribute("aria-busy") === "true",
    workspaceBlocked: elements.workspace.inert,
    assistanceBlocked: elements["rule-assistance-panel"].inert,
    navigationBlocked: [...document.querySelectorAll("[data-view], [data-status-navigation], [data-workspace-tab], [data-candidate-pane], [data-assessment-pane], #search-input, #assist-panel-toggle")]
      .every(control => control.disabled),
    closeAvailable: !elements["close-button"].disabled,
    view: state.currentView,
    bundleLoaded: Boolean(state.bundle),
    normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches
  }));
  const clickNavigation = async selector => {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error("Startup navigation control is not visible");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  page.on("pageerror", recordError);
  try {
    await page.route("**/working-data", delayedStartup);
    try {
      const workingRequested = page.waitForRequest(request => new URL(request.url()).pathname === "/working-data"
        && operation(request) === "load-workbench");
      await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
      await workingRequested;
      let controls = await inspectControls();
      assert(controls.loading && controls.workspaceBlocked && controls.assistanceBlocked && controls.navigationBlocked
        && controls.closeAvailable && !controls.bundleLoaded && controls.normalMotion,
      "Startup did not block data-dependent controls while leaving Close available before SQL loaded");
      await clickNavigation('[data-view="plan"]');
      await clickNavigation('[data-view="preview"]');
      await clickNavigation('[data-status-navigation="capacity"]');
      await page.locator("#search-input").focus();
      assert(await page.evaluate(() => state.currentView === "catalog"
        && document.activeElement !== elements["search-input"]), "Loading controls accepted navigation or editor focus");
      assert(pageErrors.length === 0, "Early startup navigation produced a browser exception");
      const modelsRequested = page.waitForRequest(request => new URL(request.url()).pathname === "/working-data"
        && operation(request) === "cached-model-options");
      releaseWorking();
      await modelsRequested;
      controls = await inspectControls();
      assert(controls.bundleLoaded && controls.loading && controls.navigationBlocked && controls.workspaceBlocked,
        "Startup enabled controls before model settings finished loading");
      releaseModels();
      await page.waitForFunction(() => Number(document.querySelector("#catalog-count")?.textContent) > 0
        && !document.querySelector("#workspace").inert
        && !document.querySelector("#workspace").classList.contains("icon-paint-pending"));
    } finally {
      releaseWorking();
      releaseModels();
      await page.unroute("**/working-data", delayedStartup);
    }
    let controls = await inspectControls();
    assert(!controls.loading && !controls.workspaceBlocked && !controls.assistanceBlocked && !controls.navigationBlocked
      && controls.closeAvailable && controls.normalMotion, "Successful startup did not enable normal controls");
    const savedSession = await page.evaluate(async () =>
      JSON.stringify(sessionFromSql(await requestWorkingData("load-workbench"))));
    await page.locator('[data-view="plan"]').click();
    assert(await page.locator("#capacity-panel progress").count() === 6, "Initialized Plan did not render real capacity meters");
    await page.locator('[data-view="preview"]').click();
    assert(await page.evaluate(() => state.currentView === "preview"), "Initialized Preview navigation failed");
    assert(await page.evaluate(async saved =>
      JSON.stringify(sessionFromSql(await requestWorkingData("load-workbench"))) === saved, savedSession),
      "Startup or view navigation modified saved work");

    const failedStartup = async route => {
      if (operation(route.request()) !== "load-workbench") return route.continue();
      await route.fulfill({ status: 409, json: {
        error: { code: "not-initialized", message: "Synthetic explicit SQL initialization is required" }
      } });
    };
    await page.route("**/working-data", failedStartup);
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Initialize SQL Working Data", exact: true }).waitFor({ state: "visible" });
      controls = await inspectControls();
      assert(!controls.loading && !controls.workspaceBlocked && controls.navigationBlocked
        && controls.assistanceBlocked && controls.closeAvailable, "Failed startup enabled normal controls or blocked recovery");
      await clickNavigation('[data-view="plan"]');
      assert(await page.evaluate(() => state.currentView === "catalog"), "Failed startup permitted Plan navigation");
      await page.getByRole("button", { name: "Initialize SQL Working Data", exact: true }).click();
      const recovery = page.locator("[data-initialize-working-data-dialog]");
      assert(await recovery.isVisible(), "Failed startup did not expose explicit SQL initialization");
      await recovery.getByRole("button", { name: "Cancel", exact: true }).click();
    } finally {
      await page.unroute("**/working-data", failedStartup);
    }
    await page.evaluate(() => loadBundle());
    controls = await inspectControls();
    assert(!controls.loading && !controls.workspaceBlocked && !controls.navigationBlocked && !controls.assistanceBlocked
      && controls.closeAvailable && controls.bundleLoaded && controls.normalMotion,
    "Successful recovery did not release the startup gate");
    assert(await page.evaluate(async saved =>
      JSON.stringify(sessionFromSql(await requestWorkingData("load-workbench"))) === saved, savedSession),
      "Failed startup or recovery changed saved work");
    assert(pageErrors.length === 0, "Startup, failure, or recovery produced a browser exception");
    const unauthorized = await page.request.post(new URL("/working-data", baseUrl).href, {
      data: { payloadBase64: Buffer.from(JSON.stringify({ operation: "load-workbench", args: {} })).toString("base64") }
    });
    assert(unauthorized.status() === 403, "Startup data loading bypassed operation-token authorization");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Number(document.querySelector("#catalog-count")?.textContent) > 0
      && !document.querySelector("#workspace").inert);
    const timings = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      const bootstrap = resources.filter(entry => new URL(entry.name).pathname === "/runtime-config"
        && new URL(entry.name).search === "?startup=1");
      const runtime = resources.filter(entry => new URL(entry.name).pathname === "/runtime-config"
        && !new URL(entry.name).search);
      const data = resources.filter(entry => new URL(entry.name).pathname === "/working-data");
      return {
        readiness: performance.getEntriesByName("workbench-startup", "measure").at(-1)?.duration,
        bootstrapCount: bootstrap.length, runtimeCount: runtime.length, dataCount: data.length,
        bootstrap: bootstrap[0]?.duration, load: data[0]?.duration, models: data[1]?.duration
      };
    });
    assert(timings.bootstrapCount === 1 && timings.runtimeCount === 0 && timings.dataCount === 2,
      "Startup repeated full runtime preparation or loaded working data more than once");
    assert(Number.isFinite(timings.readiness), "Startup did not measure complete validated readiness");
    console.log(`[TIMING] Initialized startup: ready ${Math.round(timings.readiness)} ms; bootstrap ${Math.round(timings.bootstrap)} ms; working data ${Math.round(timings.load)} ms; cached models ${Math.round(timings.models)} ms`);
    assert(await page.evaluate(saved => !matchMedia("(prefers-reduced-motion: reduce)").matches
      && JSON.stringify(sessionFromSql(sqlWorkingData)) === saved, savedSession),
    "Measured startup changed saved work or motion behavior");
  } finally {
    page.off("pageerror", recordError);
  }
}

async function run({ page, baseUrl, assert }) {
  const artifactRequests = [];
  page.on("request", request => {
    if (/\/workbench-(?:display|rule-issues)\.json(?:\?|$)/.test(request.url())) artifactRequests.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openWorkbench(page, baseUrl);
  await verifyStartupNavigation(page, baseUrl, assert);
  assert(await page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches),
    "Storage isolation must be exercised with normal motion");
  const expected = await page.evaluate(async () => {
    const legacy = { ...structuredClone(state.session), id: crypto.randomUUID(), approverName: "Legacy fixture" };
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("hosted-rule-workbench-new", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("sessions", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction("sessions", "readwrite");
        transaction.objectStore("sessions").put(legacy);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
    } finally { database.close(); }
    localStorage.setItem("hosted-rule-workbench-new.active-session", legacy.id);
    const candidate = state.assessedCandidates.find(item => item.assessment.hostedApplicable
      && !state.ruleIssues.some(issue => issue.candidateKeys.includes(item.key)));
    if (!candidate) throw new Error("SQL persistence requires an applicable candidate outside the published issues");
    selectCandidate(candidate.key);
    showCandidatePane("details");
    const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
    editor.value = `${getDecision(candidate).proposedText}\nKeep this unsaved editor buffer.`;
    editor.focus();
    editor.setSelectionRange(2, 5);
    const pendingText = editor.value;
    saveDecision(candidate, { ...getDecision(candidate), rationale: "Keep this SQL decision." });
    await persistencePromise;
    if (pendingWorkingWrites || workingSaveOutcomeUnknown) throw new Error("SQL save did not confirm completion");
    const buffersPreserved = editor.isConnected && editor.value === pendingText
      && document.activeElement === editor && editor.selectionStart === 2 && editor.selectionEnd === 5;
    setRuleAssistanceContext(candidate, "candidate-sources");
    ruleAssistance.input = "Keep this unsent SQL question.";
    await persistChatComposer(ruleAssistance);
    const working = await requestWorkingData("load-workbench");
    return {
      currentId: state.session.id, legacyId: legacy.id, key: candidate.key, buffersPreserved,
      conversationId: ruleAssistance.conversationId,
      revision: working.decisions.find(item => item.candidateKey === candidate.key).revision
    };
  });
  assert(expected.buffersPreserved, "A confirmed SQL decision save replaced unsaved wording, focus, or selection");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => state.session && Number(document.querySelector("#catalog-count")?.textContent) > 0);
  const actual = await page.evaluate(async (key) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("hosted-rule-workbench-new", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    let legacy;
    try {
      legacy = await new Promise((resolve, reject) => {
        const request = database.transaction("sessions", "readonly").objectStore("sessions").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { database.close(); }
    return {
      id: state.session.id,
      rationale: getDecision(state.assessedCandidates.find(item => item.key === key)).rationale,
      conversation: [...ruleAssistanceChats.values()].find(chat => chat.viewKind === "candidate-sources" && chat.candidateKey === key),
      revision: sqlWorkingData.decisions.find(item => item.candidateKey === key).revision,
      legacy: legacy.map(session => ({ id: session.id, name: session.approverName })),
      legacyActive: localStorage.getItem("hosted-rule-workbench-new.active-session"),
      normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches
    };
  }, expected.key);
  assert(actual.id === expected.currentId && actual.rationale === "Keep this SQL decision." && actual.revision === expected.revision,
    "New Workbench did not reopen its own persisted work independently of the legacy active key");
  assert(actual.conversation?.conversationId === expected.conversationId
    && actual.conversation.input === "Keep this unsent SQL question." && actual.conversation.turns.length === 0,
  "Reload did not restore the SQL-owned conversation identity and unsent composer without AI");
  assert(actual.legacy.length === 1 && actual.legacy[0].id === expected.legacyId
    && actual.legacy[0].name === "Legacy fixture" && actual.legacyActive === expected.legacyId,
  "Saving or reopening the New Workbench modified legacy storage");
  assert(actual.normalMotion, "Reload changed the required motion setting");
  assert(artifactRequests.length === 0, "Startup or saved-work reopening fetched a display or Rule Issue artifact");
  return { behaviorIds };
}

module.exports = { behaviorIds, run };
