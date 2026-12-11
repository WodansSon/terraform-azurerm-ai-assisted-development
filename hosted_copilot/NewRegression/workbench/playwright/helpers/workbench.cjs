async function openWorkbench(page, baseUrl) {
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(10000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  if (await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    throw new Error("Workbench validation requires normal motion");
  }
  await page.waitForFunction(() => (Number(document.querySelector("#catalog-count")?.textContent) > 0
      && !document.querySelector("#workspace")?.classList.contains("icon-paint-pending"))
    || document.querySelector("#assessment-panel .empty-state h2")?.textContent?.trim() === "Workbench Could Not Load");
  const initialize = page.getByRole("button", { name: "Initialize SQL Working Data", exact: true });
  if (await initialize.isVisible()) {
    await initialize.click();
    await page.locator("[data-initialize-working-data-dialog]").getByRole("button", { name: "Initialize", exact: true }).click();
    await page.waitForFunction(() => Number(document.querySelector("#catalog-count")?.textContent) > 0
      && !document.querySelector("#workspace")?.classList.contains("icon-paint-pending"));
  }
  const loadState = await page.evaluate(() => ({
    catalogCount: Number(document.querySelector("#catalog-count")?.textContent) || 0,
    error: document.querySelector("#assessment-panel .empty-state p")?.textContent?.trim() || ""
  }));
  if (loadState.catalogCount === 0) throw new Error(`Workbench did not load: ${loadState.error || "no catalog rules rendered"}`);
}

async function restoreFixtureDecisions(page, session) {
  await page.evaluate(async original => {
    await Promise.allSettled([persistencePromise]);
    sqlWorkingData = await requestWorkingData("load-workbench");
    state.session = sessionFromSql(sqlWorkingData);
    const keys = new Set([...Object.keys(state.session.decisions), ...Object.keys(original.decisions)]);
    for (const candidateKey of keys) {
      const saved = original.decisions[candidateKey];
      const next = structuredClone(state.session);
      if (saved) next.decisions[candidateKey] = saved;
      else delete next.decisions[candidateKey];
      await persistSession(next, null, saved
        ? { operation: "save-resolution", candidateKeys: [candidateKey] }
        : { operation: "reset", candidateKey });
      state.session = next;
    }
    renderAll();
  }, session);
}

async function getCssTokenColor(page, token) {
  return page.evaluate((tokenName) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${tokenName})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

async function getCandidateHierarchy(page, candidateKey) {
  return page.evaluate((key) => {
    const leaf = candidateHierarchicalView.model.nodes.find((node) => node.data?.candidate?.key === key);
    if (!leaf) return null;
    const parents = [];
    for (let node = leaf.parent; node; node = node.parent) {
      if (node.kind === "source" || node.kind === "folder") parents.unshift(node);
    }
    return {
      leafId: leaf.id,
      parentIds: parents.map((node) => node.id),
      parentKinds: parents.map((node) => node.kind),
      parentLabels: parents.map((node) => node.data.label),
      rootId: parents[0]?.id || null,
      folderId: parents.at(-1)?.id || null
    };
  }, candidateKey);
}

async function revealCandidate(page, candidateKey) {
  await page.evaluate((key) => revealCandidateInTree(key), candidateKey);
  await page.waitForFunction((key) => Boolean(document.querySelector(`[data-candidate-key="${CSS.escape(key)}"]`)), candidateKey);
  return getCandidateHierarchy(page, candidateKey);
}

async function waitForWorkbenchTooltip(page, timeout = 10000) {
  await page.waitForFunction(() => document.querySelector("#status-surface-tooltip")?.classList.contains("visible"), null, { timeout });
}

async function hoverForWorkbenchTooltip(page, locator, options = {}) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Workbench tooltip owner is not visible");

  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.evaluate(() => hideStatusTooltip());
    await page.mouse.move(Math.max(0, box.x - 8), Math.max(0, box.y - 8));
    await locator.hover(options);
    await locator.evaluate((node) => {
      if (!node.matches(":hover")) throw new Error("Workbench tooltip owner did not receive hover state");
    });
    try {
      await waitForWorkbenchTooltip(page, 2000);
      return;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }
}

async function getRelationshipReviewFixtureResult(page, request) {
  return page.evaluate(request => {
    const candidate = state.assessedCandidates.find(item => item.key === request.candidateKey);
    const subject = request.proposals.find(proposal => proposal.candidateKey === request.candidateKey);
    if (!candidate || !subject) throw new Error("Synthetic relationship review requires its candidate in the working set");
    const decode = value => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(value), character => character.charCodeAt(0)));
    const id = getEffectiveHostedRuleId(candidate);
    const comparisonRules = [{ id, text: decode(subject.proposedTextBase64) }];
    const add = (relatedId, text) => {
      if (relatedId !== id && !comparisonRules.some(rule => rule.id === relatedId && rule.text === text)) {
        comparisonRules.push({ id: relatedId, text });
      }
    };
    for (const rule of [...state.bundle.catalog.rules.filter(rule => rule.status === "active"), ...state.bundle.catalog.protectedRules]) add(rule.id, rule.text);
    for (const proposal of request.proposals) {
      const item = state.assessedCandidates.find(candidate => candidate.key === proposal.candidateKey);
      if (!item) throw new Error("Synthetic comparison contains an unknown candidate");
      add(getEffectiveHostedRuleId(item), decode(proposal.proposedTextBase64));
    }
    const runtime = globalThis.__HOSTED_RULE_WORKBENCH__.relationshipReview;
    return {
      schemaVersion: 1, requestId: request.requestId, candidateKey: request.candidateKey,
      authoritySha256: request.authoritySha256, snapshotKey: request.snapshotKey, inputSha256: "d".repeat(64),
      changedRuleIds: [id], removedRuleIds: [], effectiveRuleIds: [...new Set(comparisonRules.map(rule => rule.id))],
      comparisonRules, findings: [], elapsedMilliseconds: 42, model: runtime.model, reasoningEffort: runtime.reasoningEffort
    };
  }, request);
}

async function mockRelationshipReviews(page) {
  const requests = new Map();
  const reviewRoute = async route => {
    const request = JSON.parse(Buffer.from(route.request().postDataJSON().payloadBase64, "base64").toString("utf8"));
    const response = await route.fetch();
    if (!response.ok()) throw new Error(`Synthetic relationship worker failed with ${response.status()}`);
    const result = await response.json();
    requests.set(request.requestId, { request, result });
    await route.fulfill({ response, json: result });
  };
  await page.route("**/check-relationships", reviewRoute);
  return {
    get count() { return requests.size; },
    async dispose() {
      await page.unroute("**/check-relationships", reviewRoute);
    }
  };
}

async function reviewCandidateRelationships(page, candidateKey) {
  await page.evaluate(key => {
    switchView("catalog");
    setWorkspaceTab("candidate-sources");
    selectCandidate(key);
    showCandidatePane("details");
  }, candidateKey);
  if (await page.locator("#rule-assistance-panel").isVisible()) {
    await page.locator("#assist-panel-toggle").click();
  }
  if (await page.locator("#toast.visible").count()) await page.locator("#toast-close").click();
  if (!await page.locator("#assessment-panel [data-relationship-review-open]").count()) {
    const context = await page.evaluate(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      const decision = candidate && getDecision(candidate);
      return {
        candidateFound: Boolean(candidate), active: state.activeKey === key, pane: state.candidatePane,
        action: decision?.action, inPlan: decision?.inPlan, retirements: decision?.retireHostedRuleIds,
        reviewStatus: candidate && getRelationshipReviewState(candidate).status
      };
    }, candidateKey);
    throw new Error(`Synthetic relationship control is unavailable: ${JSON.stringify(context)}`);
  }
  await page.locator("#assessment-panel [data-relationship-review-open]").click();
  await page.waitForFunction(key => !activeRelationshipReviews.has(key), candidateKey);
  const completed = await page.evaluate(key => {
    const candidate = state.assessedCandidates.find(item => item.key === key);
    const review = getRelationshipReviewState(candidate);
    return { status: review.status, failureCode: review.review?.failure?.code };
  }, candidateKey);
  if (completed.status !== "current") {
    throw new Error(`Synthetic relationship check did not establish current SQL proof: ${JSON.stringify(completed)}`);
  }
  await page.evaluate(() => persistencePromise);
}

module.exports = { getRelationshipReviewFixtureResult, hoverForWorkbenchTooltip, mockRelationshipReviews, openWorkbench, getCandidateHierarchy, getCssTokenColor, restoreFixtureDecisions, revealCandidate, reviewCandidateRelationships, waitForWorkbenchTooltip };
