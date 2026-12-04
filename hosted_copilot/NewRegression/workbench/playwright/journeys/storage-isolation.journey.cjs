const { openWorkbench } = require("../helpers/workbench.cjs");

const behaviorIds = ["WB-UX-ISOLATION-001"];

async function run({ page, baseUrl, assert }) {
  const artifactRequests = [];
  page.on("request", request => {
    if (/\/workbench-(?:display|rule-issues)\.json(?:\?|$)/.test(request.url())) artifactRequests.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openWorkbench(page, baseUrl);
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
