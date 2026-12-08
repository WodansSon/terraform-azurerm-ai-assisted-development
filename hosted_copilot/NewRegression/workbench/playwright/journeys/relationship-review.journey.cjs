const fs = require("node:fs");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const { openWorkbench, restoreFixtureDecisions, revealCandidate, getCssTokenColor } = require("../helpers/workbench.cjs");

const behaviorIds = ["WB-UX-RELATIONSHIPS-001"];
const relationshipFixture = { proposedRuleId: "REVIEW-REPO-001", relatedRuleId: "IMPL-PATCH-001", issueId: "relationship:REVIEW-REPO-001:fixture" };

async function exerciseOverlap({ page, baseUrl, assert, reveal }) {
  const originalId = "relationship:documentation-convention:fixture";
  const subjectId = "DOCS-IMP-002";
  const relatedId = relationshipFixture.relatedRuleId;
  const subjectQuote = "When documenting update behavior, identify the explicit clearing value when PATCH preserves omitted properties";
  const wording = `${subjectQuote}. Include an example of removing a configured value.`;
  const detail = page.locator("#rule-issues-detail");
  const button = name => detail.getByRole("button", { name, exact: true });
  const edit = detail.getByRole("button", { name: /^Edit Wording(?:…)?$/ });
  const row = id => page.locator(`[data-rule-issue-key="${id}"]`);
  const showOverlaps = async () => {
    await page.getByRole("tab", { name: /^Rule Issues\b/ }).click();
    await page.getByRole("tab", { name: /^Overlaps\b/ }).click();
  };
  await showOverlaps();
  await row(originalId).click();
  await button("Apply Recommended Actions").click();
  await page.waitForFunction(id => {
    const issue = getRuleIssues().find(item => item.id === id);
    return isRuleIssueRecommendationStaged(issue) && getRuleIssueState(issue).status === "resolved";
  }, originalId);
  const key = await page.evaluate(id => {
    const candidate = state.candidates.find(item => getEffectiveHostedRuleId(item) === id);
    setWorkspaceTab("candidate-sources");
    selectCandidate(candidate.key);
    showCandidatePane("details");
    return candidate.key;
  }, subjectId);
  await (await reveal('[data-decision-field="proposedText"]')).fill(wording);
  await page.locator("#assessment-panel [data-proposed-text-save]").click();
  await (await reveal('[data-rule-action="update"]')).check();
  await (await reveal('[data-decision-field="rationale"]')).fill("Document the removal behavior for this rule.");
  await page.locator("#assessment-panel [data-rationale-save]").click();
  await (await reveal("[data-relationship-review-open]")).click();
  await page.waitForFunction(key => !activeRelationshipReviews.has(key), key);
  const { issueId, finding, requestId, baselineTitle } = await page.evaluate(({ key, originalId }) => {
    const original = getRuleIssues().find(issue => issue.id === originalId);
    const issue = getRuleIssues().find(issue => issue.recheck?.candidateKey === key && issue.classification === "overlap");
    if (!issue || !isRuleIssueRecommendationStaged(original) || getRuleIssueState(original).status !== "resolved") {
      throw new Error("The applied recommendation and new overlap did not retain independent outcomes");
    }
    return { issueId: issue.id, finding: issue.recheck.finding, requestId: issue.recheck.requestId, baselineTitle: original.title };
  }, { key, originalId });
  const readSql = () => page.evaluate(async key => {
    const { decisions, relationshipChecks } = await requestWorkingData("load-workbench");
    const check = relationshipChecks.find(item => item.candidateKey === key);
    return { decisions, check };
  }, key);
  const before = await readSql();
  assert(before.check.status === "current" && before.check.accepted.requestId === requestId
    && isDeepStrictEqual(before.check.accepted.findings, [finding]) && finding.relationship === "partial-overlap"
    && finding.ruleId === subjectId && finding.relatedRuleId === relatedId && finding.ruleQuote === subjectQuote
    && finding.relatedQuote !== finding.relatedText && !finding.keepBoth, "The offline checker did not persist the expected exact raw comparison");
  await showOverlaps();
  assert(await row(originalId).getAttribute("data-resolution-status") === "resolved"
    && await row(issueId).getAttribute("data-resolution-status") === "unresolved"
    && await row(issueId).getByText("Needs Review", { exact: true }).isVisible(),
  "An applied original recommendation was reopened or hid the new actionable overlap");
  const stripe = id => row(id).evaluate(node => getComputedStyle(node).boxShadow);
  const background = id => row(id).evaluate(node => getComputedStyle(node).backgroundColor);
  const amber = `${await getCssTokenColor(page, "--warning-action-border")} 2px 0px 0px 0px inset`;
  const green = `${await getCssTokenColor(page, "--success")} 2px 0px 0px 0px inset`;
  await row(originalId).click();
  await detail.hover();
  const selectedBackground = await background(originalId);
  const restingBackground = await background(issueId);
  assert(await stripe(issueId) === amber && await stripe(originalId) === green, "An unselected open issue lost its amber stripe");
  await row(issueId).click();
  await detail.hover();
  assert(await stripe(issueId) === amber && await stripe(originalId) === green, "Changing selection changed a status stripe");
  assert(selectedBackground !== restingBackground && await background(issueId) === selectedBackground
    && await background(originalId) === restingBackground, "The selection background did not move independently of the status stripes");
  const passages = detail.getByLabel("Compared passages");
  const assertEvidence = async () => {
    assert(await passages.getByRole("document").count() === 2
      && await passages.getByRole("document", { name: subjectId, exact: true }).innerText() === finding.ruleQuote
      && await passages.getByRole("document", { name: relatedId, exact: true }).innerText() === finding.relatedQuote
      && await detail.getByText(finding.rationale, { exact: true }).isVisible(), "The overlap must show the two compared passages and the checker's rationale");
    const contents = await detail.innerText();
    assert(!contents.includes(baselineTitle) && !contents.includes("DOCS-CAND-001") && !contents.includes("Recommended Actions Applied")
      && !contents.includes("Apply Recommended Actions"), "The current finding displayed the original issue or its recommended actions");
  };
  await assertEvidence();
  const operations = [];
  const observe = request => {
    if (request.method() !== "POST") return;
    const endpoint = new URL(request.url()).pathname;
    if (endpoint === "/working-data") {
      const { operation } = JSON.parse(Buffer.from(request.postDataJSON().payloadBase64, "base64").toString("utf8"));
      operations.push(operation);
    } else operations.push(endpoint);
  };
  const mutations = () => operations.filter(op => !["load-workbench", "get-check", "get-chat", "model-configuration", "cached-model-options"].includes(op));
  page.on("request", observe);
  try {
    const keep = button("Keep Both as Written");
    const confirm = button("Confirm Decision");
    assert(await keep.isEnabled() && await edit.isEnabled() && !await confirm.count(), "Current overlap did not offer two independent maintainer choices");
    await edit.click();
    assert(await button(subjectId).isEnabled() && await button(relatedId).isEnabled() && !await button("DOCS-CAND-001").count(),
      "The picker offered the original recommendation's rule or hid an editable comparison participant");
    await button(subjectId).click();
    const textarea = detail.getByRole("textbox", { name: `Full wording for ${subjectId}`, exact: true });
    const back = button("Back to rule selection"), undo = button("Undo wording changes"), save = button("Save wording");
    const header = detail.getByRole("heading", { name: "Maintainer Decision:" }).locator("..");
    assert(isDeepStrictEqual(await header.getByRole("button").evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label"))),
      ["Back to rule selection", "Undo wording changes", "Save wording"]) && await textarea.inputValue() === wording
      && await undo.isDisabled() && await save.isDisabled(), "The full wording editor did not open cleanly with the ordered header controls");
    const revised = `${wording} Distinguish documented examples from implementation requirements.`;
    await textarea.fill(revised);
    assert(await undo.isEnabled() && await save.isEnabled(), "A wording change did not enable Undo and Save");
    await back.click();
    await button(relatedId).click();
    assert(await detail.getByRole("textbox", { name: `Full wording for ${relatedId}`, exact: true }).inputValue() !== revised,
      "The other rule inherited the unsaved draft");
    await back.click();
    await button("Back to maintainer decision").click();
    await keep.click();
    assert(!await confirm.count() && !mutations().length, "A pending wording edit could be silently bypassed with Keep Both");
    await page.getByText("Save or undo your wording edits before keeping both rules as written.", { exact: true }).waitFor();
    await page.locator("#toast-close").click();
    await edit.click();
    await button(subjectId).click();
    assert(await textarea.inputValue() === revised, "Back navigation discarded unsaved wording");
    await undo.click();
    assert(await textarea.inputValue() === wording && await undo.isDisabled() && await save.isDisabled() && !mutations().length,
      "Undo failed to restore the saved text locally");
    await back.click();
    await button("Back to maintainer decision").click();
    await keep.click();
    const note = detail.getByRole("textbox", { name: "Decision note (optional)", exact: true });
    assert(await note.inputValue() === "" && await confirm.isEnabled() && mutations().length === 0,
      "Keep Both saved before confirmation or required a note");
    const decisionNote = "The documentation example and implementation rule cover distinct obligations.";
    await note.fill(decisionNote);
    await confirm.click();
    await page.waitForFunction(id => getRuleIssueState(getRuleIssues().find(issue => issue.id === id)).status === "resolved", issueId);
    const acceptedFinding = { ...finding, keepBoth: { note: decisionNote } };
    const checkAfterReload = async expectedStatus => {
      await openWorkbench(page, baseUrl);
      const saved = await readSql();
      assert(saved.check.status === expectedStatus && saved.check.accepted.requestId === requestId
        && isDeepStrictEqual(saved.check.accepted.findings, [acceptedFinding]),
      "Reopening SQL lost the accepted pair, its note, or the original checker evidence");
      await showOverlaps();
      await row(issueId).click();
      await assertEvidence();
      return saved;
    };
    const confirmed = await checkAfterReload("current");
    assert(isDeepStrictEqual(before.decisions, confirmed.decisions) && await row(originalId).getAttribute("data-resolution-status") === "resolved"
      && await row(issueId).getAttribute("data-resolution-status") === "resolved"
      && await detail.getByRole("heading", { name: "Decision Note:" }).isVisible()
      && await detail.getByText(decisionNote, { exact: true }).isVisible()
      && await detail.getByText("Kept Both as Written", { exact: true }).isVisible()
      && !await edit.count() && !await keep.count() && isDeepStrictEqual(mutations(), ["accept-overlap"]),
    "Keep Both did not persist independently of plan actions and the original recommendation");

    await page.evaluate(key => {
      setWorkspaceTab("candidate-sources");
      selectCandidate(key);
      showCandidatePane("details");
    }, key);
    if (await page.locator("#assist-panel-toggle").getAttribute("aria-pressed") === "true") await page.locator("#assist-panel-toggle").click();
    await (await reveal('[data-decision-field="proposedText"]')).fill(revised);
    await page.locator("#assessment-panel [data-proposed-text-save]").click();
    await page.waitForFunction(key => state.session.relationshipReviews[key]?.status === "stale", key);
    const reopened = await checkAfterReload("stale");
    const subject = reopened.decisions.find(item => item.candidateKey === key);
    const priorSubject = before.decisions.find(item => item.candidateKey === key);
    const { proposedText, revision, updatedAt, ...rest } = subject;
    assert(proposedText === revised && revision > priorSubject.revision
      && isDeepStrictEqual({ ...rest, proposedText: priorSubject.proposedText, revision: priorSubject.revision, updatedAt: priorSubject.updatedAt }, priorSubject)
      && isDeepStrictEqual(reopened.decisions.filter(item => item.candidateKey !== key), before.decisions.filter(item => item.candidateKey !== key)),
    "Direct wording save changed a plan decision, modified another rule, or was not durable");
    assert(await row(issueId).getByText("Recheck Required", { exact: true }).isVisible()
      && await row(originalId).getAttribute("data-resolution-status") === "resolved" && !await keep.count()
      && isDeepStrictEqual(mutations(), ["accept-overlap", "save-wording"]),
    "Saving wording reused stale approval, called AI, or automatically applied a rule action");
    await row(originalId).click();
    assert(await stripe(issueId) === amber, "A recheck-required row lost its amber stripe when unselected");
  } finally { page.off("request", observe); }
}

async function run({ page, baseUrl, assert, fixtureControlDirectory }) {
  if (!fixtureControlDirectory) throw new Error("Relationship validation requires an isolated evaluator control directory");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let mode = "success";
  let calls = 0;
  let releasePending = null;
  let markResponseHeld;
  const pendingResponseHeld = new Promise(resolve => { markResponseHeld = resolve; });
  let groupedRelatedRuleId = null;
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on("pageerror", onError);
  await page.route("**/check-relationships", async route => {
    calls += 1;
    if (["transient", "hard"].includes(mode)) {
      const failure = mode === "transient"
        ? { code: "invalid-response", message: "The checker could not produce a usable result. Your saved rule is unchanged. Try again.", retryable: true, recovery: "retry" }
        : { code: "runtime-unavailable", message: "Check GitHub Copilot authentication and Luna access, then restart the Workbench.", retryable: false, recovery: "restart" };
      await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: failure }) });
      return;
    }
    fs.writeFileSync(path.join(fixtureControlDirectory, "relationship-mode"), mode === "pending" ? "success" : mode);
    if (mode === "grouped-conflict") {
      if (!groupedRelatedRuleId) throw new Error("Grouped conflict fixture requires its third-rule comparison");
      fs.writeFileSync(path.join(fixtureControlDirectory, "relationship-third-rule"), groupedRelatedRuleId);
    }
    const response = await route.fetch();
    if (!response.ok()) {
      const { error } = await response.json();
      const code = /^[a-z-]{1,60}$/.test(error?.code) ? error.code : "unclassified";
      errors.push(`Synthetic ${mode} worker returned HTTP ${response.status()} (${code})`);
      if (mode === "pending") markResponseHeld(false);
      await route.fulfill({ response });
      return;
    }
    if (mode === "pending") await new Promise(resolve => { releasePending = resolve; markResponseHeld(true); });
    await route.fulfill({ response });
  });
  await openWorkbench(page, baseUrl);
  const fixture = await page.evaluate(({ proposedRuleId, relatedRuleId, issueId }) => {
    const candidate = state.candidates.find(item => item.recommendation?.hostedId === proposedRuleId);
    const issue = state.ruleIssues.find(item => item.id === issueId);
    if (!candidate || getCatalogStatus(candidate).key !== "unmapped" || !candidate.assessment.hostedApplicable
      || !issue || issue.blocking || !issue.candidateKeys.includes(candidate.key)
      || !issue.relationships.some(pair => pair.sourceRuleId === proposedRuleId && pair.relatedRuleId === relatedRuleId)) {
      throw new Error("The permanent synthetic relationship scenario is missing or incompatible.");
    }
    const originalSession = structuredClone(state.session);
    delete state.session.decisions[candidate.key];
    selectCandidate(candidate.key);
    showCandidatePane("details");
    return { key: candidate.key, text: getDecision(candidate).proposedText, id: getEffectiveHostedRuleId(candidate), issueId, originalSession };
  }, relationshipFixture);
  if (await page.locator("#assist-panel-toggle").getAttribute("aria-pressed") === "true") await page.locator("#assist-panel-toggle").click();
  if (await page.locator("#toast.visible").count()) await page.locator("#toast-close").click();
  const reveal = async selector => {
    await page.evaluate(async () => { await persistencePromise; });
    if (await page.locator("#toast.visible").count()) await page.locator("#toast-close").click();
    await page.evaluate(value => scrollCandidateDetailTargetIntoView(elements["assessment-panel"].querySelector(value)), selector);
    try { await page.waitForFunction(value => {
      const target = elements["assessment-panel"].querySelector(value);
      const pane = elements["assessment-panel"].querySelector(".assessment-content");
      if (!target || !pane) return false;
      const box = target.getBoundingClientRect();
      const bounds = pane.getBoundingClientRect();
      return box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1;
    }, selector); } catch (error) {
      const geometry = await page.evaluate(value => {
        const target = elements["assessment-panel"].querySelector(value);
        const pane = elements["assessment-panel"].querySelector(".assessment-content");
        return { view: state.currentView, pane: state.candidatePane, selector: value, targetFound: Boolean(target), targetVisible: Boolean(target?.getClientRects().length), targetTop: target?.getBoundingClientRect().top, targetBottom: target?.getBoundingClientRect().bottom, paneTop: pane?.getBoundingClientRect().top, paneBottom: pane?.getBoundingClientRect().bottom };
      }, selector);
      throw new Error(`Relationship control reveal failed: ${JSON.stringify(geometry)}`, { cause: error });
    }
    return page.locator(`#assessment-panel ${selector}`);
  };
  const editAndSave = async suffix => {
    await page.evaluate(key => {
      switchView("catalog");
      setWorkspaceTab("candidate-sources");
      selectCandidate(key);
      showCandidatePane("details");
    }, fixture.key);
    const editor = await reveal('[data-decision-field="proposedText"]');
    await editor.fill(fixture.text + suffix);
    await page.locator("#assessment-panel [data-proposed-text-save]").click();
    await page.waitForFunction(({ key, text }) => getDecision(state.assessedCandidates.find(candidate => candidate.key === key)).proposedText === text, { key: fixture.key, text: fixture.text + suffix });
  };
  const setMembership = async selected => {
    await page.locator('[data-candidate-pane="candidates"]').click();
    await revealCandidate(page, fixture.key);
    await page.locator(`[data-candidate-key="${fixture.key}"] [data-decision-key]`).setChecked(selected);
    await page.evaluate(() => persistencePromise);
    await page.evaluate(key => { selectCandidate(key); showCandidatePane("details"); }, fixture.key);
  };
  try {
    assert(await page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches), "Relationship checks must retain normal motion");
    const noChange = await reveal('[data-rule-action="no-change"]');
    await noChange.check();
    assert(await page.evaluate(({ key, issueId }) => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      return getRelationshipReviewState(candidate).status === 'unchanged' && getRuleIssues().some(issue => issue.id === issueId);
    }, fixture), "Untouched off-Plan baseline became a new validation obligation or lost its original issue");
    assert(await page.locator('#assessment-panel [data-relationship-review-status]').count() === 0, "Untouched baseline exposes a fresh relationship task");
    assert(await page.evaluate(() => getPreviewReadiness().openRuleIssueCount === 0), "Off-Plan proposal conflict blocks the projected catalog despite remaining visible as baseline evidence");
    await page.evaluate(key => checkRuleRelationships(state.assessedCandidates.find(item => item.key === key)), fixture.key);
    assert(calls === 0, "An untouched proposal launched a relationship request");
    await (await reveal('[data-rule-action="add"]')).check();
    await (await reveal('[data-decision-field="rationale"]')).fill('Add the selected proposal after resolving its existing relationship issue.');
    await page.locator('#assessment-panel [data-rationale-save]').click();
    assert(await page.evaluate(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      return getDecision(candidate).inPlan && getRelationshipReviewState(candidate).status === 'required' && !getPlanReadiness(candidate).ready;
    }, fixture.key), "Add of unchanged wording bypassed current relationship validation");
    assert(await page.evaluate(() => getPreviewReadiness().openRuleIssueCount === 1 && !getPreviewReadiness().ready), "Planned Add did not make its existing baseline conflict relevant to publication");
    mode = 'conflict';
    await (await reveal('[data-relationship-review-open]')).click();
    await page.waitForFunction(key => !activeRelationshipReviews.has(key), fixture.key);
    const conflict = await page.evaluate(key => {
      const review = getRelationshipReviewState(state.assessedCandidates.find(item => item.key === key));
      return { status: review.status, failureCode: review.review?.failure?.code };
    }, fixture.key);
    assert(conflict.status === "findings", `The active catalog conflict was not retained: ${JSON.stringify(conflict)} ${errors.join("; ")}`);
    assert(await page.evaluate(key => !getPlanReadiness(state.assessedCandidates.find(item => item.key === key)).ready, fixture.key), "An unresolved conflict allowed the planned Add to become Ready");
    assert(await page.evaluate(() => !getPreviewReadiness().ready && getPreviewReadiness().missingRelationshipReviewCount === 1), "Current relationship findings did not block Review Changes");
    assert(await page.evaluate(({ id, relatedRuleId }) => getRuleIssues().some(issue => issue.classification === "contradiction"
      && issue.ruleIds.includes(id) && issue.ruleIds.includes(relatedRuleId) && getRuleIssueState(issue).status === "unresolved"),
    { id: fixture.id, relatedRuleId: relationshipFixture.relatedRuleId }),
      "A current conflict finding did not produce its active contradiction issue");
    const savedConflict = await page.evaluate(key => ({
      action: getDecision(state.assessedCandidates.find(item => item.key === key)).action,
      rationale: getDecision(state.assessedCandidates.find(item => item.key === key)).rationale,
      reviews: JSON.stringify(state.session.relationshipReviews)
    }), fixture.key);
    assert(await page.locator("#assessment-panel .rule-actions").evaluate(section => section.classList.contains("section-disabled")
      && section.getAttribute("aria-disabled") === "true"
      && [...section.querySelectorAll("fieldset, input, textarea, [data-rationale-save]")].every(control => control.disabled)),
      "Active issues did not lock the entire decision section");
    assert(await page.locator('#assessment-panel [data-decision-field="proposedText"]').isEnabled()
      && await page.locator('#assessment-panel [data-decision-field="rationale"]').inputValue() === savedConflict.rationale,
      "Issue locking disabled wording editing or erased the saved rationale");
    assert(await page.locator("#assessment-panel .rule-actions").evaluate(section => {
      const heading = section.querySelector(".section-label");
      const reference = heading.querySelector(".rule-reference");
      const radio = section.querySelector('input[type="radio"]:checked');
      const paint = getComputedStyle(radio);
      const banner = section.querySelector(".information-panel");
      return getComputedStyle(heading).color === "rgb(92, 92, 92)"
        && getComputedStyle(reference).color === "rgb(64, 64, 64)" && getComputedStyle(reference).fontWeight === "600"
        && paint.width === "16px" && paint.height === "16px" && paint.appearance === "none"
        && paint.backgroundColor === "rgb(59, 59, 59)" && paint.backgroundOrigin === "border-box"
        && paint.backgroundImage.includes("radial-gradient") && paint.borderRadius === "50%"
        && getComputedStyle(banner).backgroundColor === "rgb(20, 20, 20)"
        && getComputedStyle(banner.querySelector(".fluent-icon")).color === "rgb(92, 92, 92)";
    }), "Disabled headers, guidance, or selected radio did not retain the approved shared appearance");
    assert(await page.locator("#assessment-panel [data-relationship-review-status]").evaluate(node => node.tagName === "SPAN"
      && node.textContent === "Relationships Checked") && await page.locator("#assessment-panel .relationship-review-panel blockquote").count() === 0,
      "Details duplicated conflict explanations or conflated a current check with promotion readiness");
    const issueButton = await reveal(".rule-issues-action [data-rule-issue-open]");
    const targetIssueId = await issueButton.getAttribute("data-rule-issue-open");
    await issueButton.click();
    assert(await page.evaluate(id => state.workspaceTab === "rule-issues" && state.activeRuleIssueKey === id, targetIssueId),
      "Rule Issues navigation did not open the exact related issue");
    await page.evaluate(key => {
      const unrelated = state.candidates.find(candidate => candidate.key !== key
        && getCandidateOpenRuleIssues(candidate).length === 0 && getAllowedActions(candidate).includes("no-change"));
      if (!unrelated) throw new Error("The fixture requires an unrelated editable candidate");
      setWorkspaceTab("candidate-sources");
      selectCandidate(unrelated.key);
      showCandidatePane("details");
    }, fixture.key);
    assert(await page.locator('#assessment-panel [data-rule-action="no-change"]').isEnabled()
      && await page.locator('#assessment-panel [data-rule-action="no-change"]').evaluate(control => getComputedStyle(control).appearance === "auto")
      && await page.locator("#assessment-panel .rule-actions").evaluate(section => !section.classList.contains("section-disabled")),
      "An unrelated issue disabled another candidate or changed its enabled radio appearance");
    await (await reveal('[data-rule-action="no-change"]')).check();
    assert(await page.locator('#assessment-panel [data-decision-field="rationale"]').isDisabled(), "Issue styling broke native No Change rationale disablement");
    await page.evaluate(key => { selectCandidate(key); showCandidatePane("details"); }, fixture.key);
    assert(await page.evaluate(({ key, saved }) => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      syncAssessmentRationaleControls(getDecision(candidate).action, candidate);
      syncImplementationModelControls(candidate);
      syncDecisionSaveState(candidate);
      return getDecision(candidate).action === saved.action && getDecision(candidate).rationale === saved.rationale
        && JSON.stringify(state.session.relationshipReviews) === saved.reviews
        && elements["assessment-panel"].querySelector('[data-decision-field="rationale"]').disabled
        && elements["assessment-panel"].querySelector("[data-rationale-save]").disabled;
    }, { key: fixture.key, saved: savedConflict }), "Navigation or subordinate control synchronization changed saved work or bypassed the issue lock");
    const callsBeforeSelection = calls;
    await setMembership(false);
    assert(await page.locator('#assessment-panel [data-rule-action="add"]').isEnabled()
      && await page.locator('#assessment-panel [data-decision-field="rationale"]').inputValue() === savedConflict.rationale
      && await page.locator("#assessment-panel .rule-actions").evaluate(section => !section.classList.contains("section-disabled")),
      "Removing the applicable conflict did not restore normal controls and saved rationale");
    const savedFinding = await page.evaluate(key => state.session.relationshipReviews[key].result.findings[0], fixture.key);
    for (const owner of ["assessment-panel", "assessment-results-detail"]) {
      if (owner === "assessment-results-detail") await page.evaluate(key => {
        setWorkspaceTab("assessment-results");
        selectAssessmentResult(key);
        showAssessmentPane("details");
      }, fixture.key);
      const panel = page.locator(`#${owner}`);
      const evidence = panel.locator('[data-evidence-kind="comparisons"]');
      const comparisonId = await evidence.locator("[data-view-comparison]").getAttribute("data-view-comparison");
      const toggle = evidence.getByRole("button", { name: /expand AI-detected/i });
      assert(await evidence.locator(".count-badge").innerText() === "1"
        && await evidence.locator(".comparison-summary strong").innerText() === "1 contradiction"
        && !await panel.locator(`[data-rule-issue-open="${comparisonId}"]`).count(),
      "An outside-plan comparison was hidden, miscounted, or presented as a navigable Rule Issue");
      await toggle.click();
      const open = evidence.getByRole("button", { name: /^View comparison:/ });
      await open.click();
      const dialog = page.getByRole("dialog", { name: "AI Comparison: Contradiction" });
      assert(isDeepStrictEqual(await dialog.locator(".rule-issue-rule-body p").allTextContents(), [savedFinding.ruleQuote, savedFinding.relatedQuote])
        && isDeepStrictEqual(await dialog.locator(".rule-text-panel-title").allTextContents(), [savedFinding.ruleId, savedFinding.relatedRuleId])
        && await dialog.getByText(savedFinding.rationale, { exact: true }).isVisible()
        && await dialog.getByRole("button").count() === 1, "The read-only modal did not show the exact saved pair and rationale");
      await dialog.press("Escape");
      await dialog.waitFor({ state: "detached" });
      assert(await open.evaluate(b => b === document.activeElement) && calls === callsBeforeSelection, "Inspecting saved evidence lost focus or ran another check");

      const detailsTab = page.locator(`[data-workspace-tab="${owner === "assessment-panel" ? "candidate-sources" : "assessment-results"}"]`);
      const issuesTab = page.locator('[data-workspace-tab="rule-issues"]');
      const search = page.locator("#search-input");
      const matchingQuery = owner === "assessment-results-detail" ? `  ${fixture.id.toLowerCase()}  ` : "";
      const query = matchingQuery || "no matching relationship issue";
      await issuesTab.click();
      await search.fill(query);
      await detailsTab.click();
      await issuesTab.click();
      assert(await search.inputValue() === query, "Ordinary tab navigation discarded the Rule Issues search");
      await detailsTab.click();
      const related = panel.locator('[data-evidence-kind="rule-issues"]');
      await related.getByRole("button", { name: /expand related rule issues/i }).click();
      await related.locator(`[data-rule-issue-open="${fixture.issueId}"]`).click();
      const selectedRow = page.locator('#rule-issues-list .rule-issue-row[aria-pressed="true"]');
      assert(await issuesTab.getAttribute("aria-selected") === "true" && await search.inputValue() === matchingQuery
        && await selectedRow.isVisible() && await selectedRow.getAttribute("data-rule-issue-key") === fixture.issueId,
        `Opening a related issue from ${owner} did not select the linked row with the expected search`);
    }
    await page.locator("#search-input").fill("");
    await page.evaluate(() => setWorkspaceTab("candidate-sources"));
    await setMembership(true);
    assert(await page.locator('#assessment-panel [data-rule-action="add"]').isDisabled()
      && await page.evaluate(saved => JSON.stringify(state.session.relationshipReviews) === saved.reviews, savedConflict)
      && calls === callsBeforeSelection, "Reselecting unchanged wording did not restore the retained issue lock without another check");
    await setMembership(false);
    await (await reveal('[data-rule-action="no-change"]')).check();
    await page.locator('#assessment-panel [data-rationale-save]').click();
    await page.evaluate(() => persistencePromise);
    assert(await page.evaluate(({ key, issueId }) => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      return !getDecision(candidate).inPlan && getRelationshipReviewState(candidate).status === 'unchanged'
        && Boolean(state.session.relationshipReviews[key]) && getRuleIssues().some(issue => issue.id === issueId);
    }, fixture), "Removing an untouched proposal from Plan left a fresh task or hid baseline issues through an old review");
    assert(await page.locator('#assessment-panel [data-relationship-review-status]').count() === 0, "Retained review records forced untouched baseline validation");
    assert(await page.evaluate(() => getPreviewReadiness().openRuleIssueCount === 0), "Returning the untouched proposal off-Plan left a projected catalog issue blocker");
    mode = 'success';
    const editor = await reveal('[data-decision-field="proposedText"]');
    await editor.fill(fixture.text + " Preserve explicit edited wording.");
    assert(await page.locator('#assessment-panel [data-rule-action="no-change"]').isChecked()
      && await page.locator("#assessment-panel [data-rule-action]").evaluateAll(controls => controls.every(control => control.disabled))
      && await page.locator('#assessment-panel [data-decision-field="rationale"]').isDisabled()
      && await page.locator("#assessment-panel [data-rationale-save]").isDisabled(),
      "Unsaved wording changed the saved action or failed to lock decision controls");
    await page.locator("#assessment-panel [data-proposed-text-save]").click();
    await page.waitForFunction(({ key, text }) => getDecision(state.assessedCandidates.find(item => item.key === key)).proposedText === text,
      { key: fixture.key, text: fixture.text + " Preserve explicit edited wording." });
    assert(await page.locator('#assessment-panel [data-rule-action="no-change"]').count() === 0
      && await page.locator("#assessment-panel [data-rule-action]:checked").count() === 0,
      "Saved edited wording retained an unavailable No Change action or silently chose another action");
    await (await reveal("[data-relationship-review-open]")).click();
    await page.waitForFunction(key => getRelationshipReviewState(state.assessedCandidates.find(item => item.key === key)).status === "current", fixture.key);
    assert(await page.evaluate(({ key, issueId }) => !getDecision(state.assessedCandidates.find(item => item.key === key)).inPlan
      && getRuleIssues().some(issue => issue.id === issueId), fixture), "Off-Plan edited preview cleared original adjudicated issue evidence");
    const add = await reveal('[data-rule-action="add"]');
    await add.check();
    assert(await page.locator("#assessment-panel [data-rationale-save]").isDisabled(), "An empty rationale can save a changed rule decision");
    const rationale = await reveal('[data-decision-field="rationale"]');
    await rationale.fill("Retain the original obligations while making the proposed wording explicit.");
    await page.locator("#assessment-panel [data-rationale-save]").click();
    await page.waitForFunction(key => getDecision(state.assessedCandidates.find(candidate => candidate.key === key)).inPlan, fixture.key);
    const checkedBeforeSelection = calls;
    assert(await page.evaluate(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      const readiness = getPlanReadiness(candidate);
      return getRelationshipReviewState(candidate).status === "current" && readiness.ready;
    }, fixture.key) && calls === checkedBeforeSelection, "Selecting already-checked saved wording invalidated it or launched another check");
    assert(await page.evaluate(key => getPlanReadiness(state.assessedCandidates.find(candidate => candidate.key === key)).ready, fixture.key), "A clean check did not satisfy Plan relationship readiness");
    assert(await page.evaluate(issueId => getRuleIssueState(state.ruleIssues.find(issue => issue.id === issueId)).status === "resolved"
      && state.ruleIssues.some(issue => issue.id === issueId), fixture.issueId), "Current clean review lost retained issue history or failed to derive resolved state");
    assert(await page.locator("#assessment-panel [data-relationship-review-status]").evaluate(node => node.tagName === "SPAN" && node.textContent === "Relationships Checked"), "Details success is not a static checked pill");
    await page.evaluate(() => switchView("plan"));
    assert(await page.locator("#plan-table-body").getByText("Ready", { exact: true }).count() === 1
      && await page.locator("#plan-table-body").getByRole("button", { name: "Ready", exact: true }).count() === 0, "Plan success is not the native noninteractive Ready pill");
    await page.evaluate(key => openPlanCandidate(key, '[data-decision-field="proposedText"]'), fixture.key);
    const changed = await reveal('[data-decision-field="proposedText"]');
    await changed.fill(fixture.text + " Preserve another explicit edit.");
    assert(await page.locator("#assessment-panel [data-relationship-review-status]").textContent() === "Revalidation Required"
      && await page.evaluate(key => getPlanReadiness(state.assessedCandidates.find(candidate => candidate.key === key)).label === "Revalidation Required", fixture.key), "Unsaved wording makes Details and Plan disagree");
    await page.locator("#assessment-panel [data-proposed-text-save]").click();
    mode = "transient";
    await (await reveal("[data-relationship-review-open]")).click();
    await page.locator("#assessment-panel .error-banner").waitFor();
    const beforeDismiss = calls;
    const banner = page.locator("#assessment-panel .error-banner");
    assert(await banner.evaluate(node => {
      const retry = node.querySelector("[data-relationship-review-run]");
      const close = node.querySelector("[data-relationship-review-dismiss]");
      return retry.nextElementSibling === close && retry.getBoundingClientRect().right <= close.getBoundingClientRect().left && node.querySelector(".banner-heading").textContent === "Relationship Check Failed:";
    }), "Retry is not immediately left of Close using the shared banner heading/actions");
    await banner.locator("[data-relationship-review-dismiss]").click();
    assert(calls === beforeDismiss && await page.evaluate(key => getRelationshipReviewState(state.assessedCandidates.find(candidate => candidate.key === key)).status === "failed", fixture.key), "Dismissal retried or cleared failure");
    await (await reveal("[data-relationship-review-open]")).click();
    assert(calls === beforeDismiss, "Reopening a failure implicitly retried");
    mode = "success";
    await page.locator("#assessment-panel [data-relationship-review-run]").click();
    await page.waitForFunction(key => getRelationshipReviewState(state.assessedCandidates.find(candidate => candidate.key === key)).status === "current", fixture.key);
    await editAndSave(" Preserve a fix-first example.");
    mode = "hard";
    await (await reveal("[data-relationship-review-open]")).click();
    await page.locator("#assessment-panel .error-banner").waitFor();
    assert(await page.locator("#assessment-panel [data-relationship-review-run]").count() === 0, "Fix-first error offers a blind retry");
    const hardDetails = page.locator('#assessment-panel [data-relationship-review-failure-details]');
    await hardDetails.locator('summary').click();
    assert((await hardDetails.textContent()).includes('runtime-unavailable') && (await hardDetails.textContent()).includes('restart'), "Fix-first failure does not expose its bounded code and recovery action");
    const clientPolicies = await page.evaluate(() => {
      const missing = getRelationshipReviewClientFailure('runtime-missing');
      const unexpected = getRelationshipReviewClientFailure('SYNTHETIC_SENSITIVE_VALUE');
      return { missing, unexpected };
    });
    assert(clientPolicies.missing.code === 'runtime-missing' && !clientPolicies.missing.retryable && clientPolicies.missing.recovery === 'restart-and-reload'
      && !clientPolicies.missing.message.includes('diagnostics'), "Missing runtime is misclassified as a proposal correction or inaccessible diagnostics");
    assert(clientPolicies.unexpected.code === 'unexpected-failure' && clientPolicies.unexpected.recovery === 'report-failure'
      && !clientPolicies.unexpected.message.includes('SYNTHETIC_SENSITIVE_VALUE'), "Unknown client errors expose arbitrary exception text or nonexistent diagnostics");
    await page.evaluate(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      globalThis.__relationshipJourneyHardFailure = structuredClone(state.session.relationshipReviews[key].failure);
      state.session.relationshipReviews[key].failure = { code: 'runtime-unavailable', message: 'Check Workbench diagnostics before trying again.', retryable: false, recovery: 'correct-and-recheck' };
      syncRelationshipReviewControls(candidate);
    }, fixture.key);
    const legacyBanner = page.locator('#assessment-panel .error-banner');
    assert((await legacyBanner.textContent()).includes('Restart it with the current source') && !(await legacyBanner.textContent()).includes('Check Workbench diagnostics'), "Retained missing-runtime failure still points to nonexistent diagnostics");
    await page.evaluate(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      state.session.relationshipReviews[key].failure = globalThis.__relationshipJourneyHardFailure;
      delete globalThis.__relationshipJourneyHardFailure;
      syncRelationshipReviewControls(candidate);
    }, fixture.key);
    const hardCalls = calls;
    await page.evaluate(key => checkRuleRelationships(state.assessedCandidates.find(candidate => candidate.key === key)), fixture.key);
    assert(calls === hardCalls, "Programmatic retry bypassed the fix-first guard");
    await editAndSave(" Preserve cancellation behavior.");
    mode = "pending";
    await (await reveal("[data-relationship-review-open]")).click();
    await page.waitForFunction(() => activeRelationshipReviews.size === 1);
    const stableWaiting = await page.evaluate(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      const active = activeRelationshipReviews.get(key);
      const container = elements["assessment-panel"].querySelector("[data-relationship-review-panel]");
      const waiting = container.querySelector(".waiting-panel");
      const cancel = container.querySelector("[data-relationship-review-cancel]");
      cancel.focus();
      active.startedAt -= 2000;
      syncRelationshipReviewControls(candidate);
      return { samePanel: waiting === container.querySelector(".waiting-panel"), sameCancel: cancel === container.querySelector("[data-relationship-review-cancel]"),
        focusRetained: document.activeElement === cancel, elapsed: container.querySelector(".waiting-panel-elapsed").textContent,
        normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches };
    }, fixture.key);
    assert(stableWaiting.samePanel && stableWaiting.sameCancel && stableWaiting.focusRetained, "Elapsed-time updates replaced the waiting panel or focused Cancel control");
    assert(/^\[Elapsed: 00:0[2-9]\]$/.test(stableWaiting.elapsed) && stableWaiting.normalMotion, "Waiting updates did not advance elapsed time with normal motion");
    assert(await pendingResponseHeld, "The fixture failed before its pending response could be canceled");
    await page.evaluate(() => switchView("plan"));
    await page.locator("#relationship-review-stop").click();
    await page.waitForFunction(() => activeRelationshipReviews.size === 0);
    releasePending?.();
    assert(await page.evaluate(key => !getPlanReadiness(state.assessedCandidates.find(candidate => candidate.key === key)).ready, fixture.key), "Cancellation left a false Ready state");
    groupedRelatedRuleId = await page.evaluate(({ id, relatedRuleId }) => {
      const rule = state.bundle.catalog.rules.find(rule => rule.status === "active" && rule.id !== id && rule.id !== relatedRuleId
        && state.candidates.some(candidate => getEffectiveHostedRuleId(candidate) === rule.id));
      if (!rule) throw new Error("Grouped conflict fixture requires an independently managed third catalog rule");
      return rule.id;
    }, { id: fixture.id, relatedRuleId: relationshipFixture.relatedRuleId });
    mode = "grouped-conflict";
    await editAndSave(" Preserve the synthetic grouped-conflict scenario.");
    await (await reveal("[data-relationship-review-open]")).click();
    await page.waitForFunction(key => getRelationshipReviewState(state.assessedCandidates.find(candidate => candidate.key === key)).status === "findings", fixture.key);
    const grouped = await page.evaluate(key => getRuleIssues().filter(issue => issue.recheck?.candidateKey === key)
      .map(issue => ({ id: issue.id, ruleIds: issue.ruleIds, status: getRuleIssueState(issue).status })), fixture.key);
    assert(grouped.length === 2 && grouped.every(issue => issue.status === "unresolved" && issue.ruleIds.length === 2)
      && [relationshipFixture.relatedRuleId, groupedRelatedRuleId].every(id => grouped.some(issue => issue.ruleIds[0] === fixture.id && issue.ruleIds[1] === id)),
    "Two findings about one subject must remain two separately evidenced comparison pairs");
    await setMembership(false);
    assert(await page.evaluate(({ key, issueIds, baselineId }) => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      const issues = getRuleIssues();
      const baseline = issues.find(issue => issue.id === baselineId);
      return baseline && getRuleIssueState(baseline).status === "unresolved" && getCandidateOpenRuleIssues(candidate).length === 0
        && issueIds.every(id => getRuleIssueState(issues.find(issue => issue.id === id)).status === "outside-plan")
        && getPreviewReadiness().openRuleIssueCount === 0;
    }, { key: fixture.key, issueIds: grouped.map(issue => issue.id), baselineId: fixture.issueId })
      && await page.locator('#assessment-panel [data-rule-action="add"]').isEnabled(),
      "Removing the subject must deactivate both recheck pairs without erasing its original baseline concern");
    await page.evaluate(id => {
      const candidate = state.candidates.find(candidate => getEffectiveHostedRuleId(candidate) === id);
      selectCandidate(candidate.key);
      showCandidatePane("details");
    }, groupedRelatedRuleId);
    assert(await page.locator("#assessment-panel .rule-actions").evaluate(section => !section.classList.contains("section-disabled")),
      "An invented relationship between the remaining rules locked their decisions");
    mode = "partial-overlap";
    await exerciseOverlap({ page, baseUrl, assert, reveal });
    assert(await page.evaluate(() => document.querySelector(".app-shell").scrollTop === 0 && document.querySelector("footer").getBoundingClientRect().bottom <= visualViewport.offsetTop + visualViewport.height), "Interaction scrolled the fixed shell or displaced the footer");
    assert(errors.length === 0, `Relationship journey raised browser errors: ${errors.join("; ")}`);
  } catch (error) {
    if (errors.length) throw new Error(`${error.message}; ${errors.join("; ")}`, { cause: error });
    throw error;
  } finally {
    releasePending?.();
    await page.unroute("**/check-relationships");
    page.off("pageerror", onError);
    await page.evaluate(() => {
      for (const active of activeRelationshipReviews.values()) active.controller.abort();
    });
    await restoreFixtureDecisions(page, fixture.originalSession);
  }
  return { behaviorIds };
}

module.exports = { behaviorIds, run };
