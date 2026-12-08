"use strict";

const DATABASE_NAME = "hosted-rule-new-workbench";
const DATABASE_VERSION = 1;
const ACTIVE_SESSION_KEY = "hosted-rule-new-workbench.active-session";
const WORKBENCH_DISPLAY_SCHEMA_VERSION = 4;
const WORKBENCH_RULE_ISSUES_SCHEMA_VERSION = 4;
const SESSION_SCHEMA_VERSION = 7;
const APPROVED_RULES_SCHEMA_VERSION = 4;
const DECISION_RATIONALE_MAX_LENGTH = 500;
const OVERRIDE_RATIONALE_MAX_LENGTH = 500;
const WORKBENCH_TOOLTIP_DELAY_MS = 500;
const WORKBENCH_TOOLTIP_HIDE_DELAY_MS = 150;
const PREVIEW_CONTEXT_LINE_COUNT = 2;
const PREVIEW_DIRECTIONAL_EXPAND_COUNT = 10;
const PREVIEW_TREE_DEFAULT_WIDTH = 380;
const PREVIEW_TREE_MIN_WIDTH = 296;
const PREVIEW_TREE_MAX_WIDTH = 520;
const PREVIEW_TREE_KEYBOARD_STEP = 16;
const PREVIEW_VIRTUALIZATION_BUFFER_VIEWPORTS = 2;
const PREVIEW_SCOPE_LABELS = {
  proposed: "Proposed changes",
  payload: "Payload changes",
  raw: "Resulting catalog",
  protected: "Protected rules"
};
const IMPLEMENTATION_MODELS = ["legacy", "typed", "framework"];
const RULE_ISSUE_FILTERS = [
  { key: "protected", label: "Protected", classifications: ["protected-integrity", "protected-conflict", "protected-coverage"] },
  { key: "contradiction", label: "Contradictions", classifications: ["contradiction"] },
  { key: "duplicate", label: "Duplicates", classifications: ["duplicate"] },
  { key: "overlap", label: "Overlaps", classifications: ["overlap"] }
];
const GUIDANCE_CAPACITY_BUCKETS = [
  { reportName: "repository", label: "Repository-wide Guidance", surface: "repository" },
  { reportName: "go", label: "Implementation Instructions", surface: "implementation" },
  { reportName: "test", label: "Testing Supplement", surface: "testing" },
  { reportName: "documentation", label: "Documentation Instructions", surface: "documentation" },
  { reportName: "skill", label: "Review Skill", surface: "review-skill" }
];
const FACTORS = [
  ["severity", "Severity", "Harm caused when this defect is missed", "value", 6],
  ["frequency", "Frequency", "How often this defect appears in provider changes", "value", 3],
  ["breadth", "Breadth", "How widely the rule applies across the provider", "value", 3],
  ["hostedDetectability", "Hosted detectability", "How reliably Hosted review can prove the defect", "value", 4],
  ["evidenceStrength", "Evidence strength", "How authoritative and durable the supporting evidence is", "value", 4],
  ["falsePositiveRisk", "False-positive risk", "Chance of producing unsupported findings", "penalty", -5],
  ["redundancy", "Existing coverage", "How completely current Hosted rules already cover it", "penalty", -3]
];

function toUtcTimestamp(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid timestamp: ${value}`);
  return date.toISOString().replace(/Z$/, "0000Z");
}

function normalizeTimestampProperty(target, property) {
  if (typeof target?.[property] === "string") target[property] = toUtcTimestamp(target[property]);
}

function normalizeSessionTimestamps(session) {
  const normalized = structuredClone(session);
  normalizeTimestampProperty(normalized, "createdAt");
  normalizeTimestampProperty(normalized, "updatedAt");
  Object.values(normalized.decisions || {}).forEach((decision) => normalizeTimestampProperty(decision, "updatedAt"));
  Object.values(normalized.applicabilityOverrides || {}).forEach((override) => normalizeTimestampProperty(override, "recordedAt"));
  (normalized.bulkOperations || []).forEach((operation) => normalizeTimestampProperty(operation, "createdAt"));
  return normalized;
}

const state = {
  bundle: null,
  ruleIssueBundle: null,
  session: null,
  assessedCandidates: [],
  candidates: [],
  protectedRules: [],
  ruleIssues: [],
  excludedCandidateCount: 0,
  activeKey: null,
  activeProtectedRuleId: null,
  assessmentActiveKey: null,
  assessmentOverrideEditingKey: null,
  candidatePane: "candidates",
  assessmentPane: "assessments",
  activeRuleIssueKey: null,
  ruleIssueFilter: null,
  ruleIssueTabPage: 0,
  ruleIssueSelections: {},
  ruleIssueResolutionHistory: [],
  dismissedRuleIssueBannerKeys: new Set(),
  rationaleReturnView: null,
  workspaceTab: "candidate-sources",
  currentView: "catalog",
  queries: {
    "candidate-sources": "",
    "assessment-results": "",
    "rule-issues": ""
  },
  candidateSorts: {},
  assessmentSorts: {},
  planSort: { field: "candidate", direction: "ascending" },
  planAttentionOnly: false
};

const elements = {};
let databasePromise;
let persistencePromise = Promise.resolve();
let sqlWorkingData = null;
let pendingWorkingWrites = 0;
let workingSaveOutcomeUnknown = false;
let toastTimer;
let truncationTooltipFrame;
let ruleIssueTabPaginationFrame;
let candidateHierarchicalView;
let assessmentHierarchicalView;
let previewFilesByScope = { proposed: [], payload: [], raw: [], protected: [] };
let previewBodyVirtualizer;
let previewVirtualizationResizeTimer;
const previewExpandedScopes = new Set(Object.keys(PREVIEW_SCOPE_LABELS));
let previewSelectedFilePath = "";
let previewTreeSplitter;
let ruleIssuesListSplitter;
let ruleIssuesListWidth = 360;
const candidateExpansionState = new Map();
const assessmentExpansionState = new Map();
const ruleAssistanceChats = new Map();
let ruleAssistance = null;
let ruleAssistanceRenderState = null;
let ruleAssistanceExpanded = true;
let ruleAssistanceSidebarWidth = 420;
let assistanceSidebarSplitter;
let ruleAssistanceWaitingPhrases;
let ruleAssistanceWaitingPhraseBag = [];
let ruleAssistanceLastWaitingPhrase = null;
let llmBrandMap = [];
const expandedEvidencePanels = new Set();
const sourceRuleDisclosureStates = new Map();
const activeRuleIssueRecommendations = new Set();
const recheckEditors = new Map();
const activeRelationshipReviews = new Map();
const dismissedRelationshipFailures = new Set();
const shimmerHeadingAnimations = new Set();
let shimmerHeadingStyleSheet;
const waitingPanels = new Map();
let waitingPanelStyleSheet;
let waitingPanelResizeObserver;
let waitingPanelMutationObserver;
let waitingPanelSequence = 0;
let waitingPanelGeometryFrame = 0;
const workbenchTooltip = {
  anchorX: 0,
  owner: null,
  hideTimer: 0,
  showTimer: 0,
  suppressedOwner: null
};
function icon(name) {
  if (typeof name !== "string" || !/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid Codicon name: ${name}`);
  return `<svg class="codicon" aria-hidden="true"><use href="sprite/sprite.svg#codicon-${name}"></use></svg>`;
}

function customIcon(name) {
  if (typeof name !== "string" || !/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid custom icon name: ${name}`);
  return `<svg class="codicon" aria-hidden="true"><use href="sprite/sprite.svg#custom-${name}"></use></svg>`;
}

function llmIcon(name) {
  if (typeof name !== "string" || !/^[a-z0-9]+$/.test(name)) throw new Error(`Invalid LLM icon name: ${name}`);
  return `<svg class="llm-icon" aria-hidden="true"><use href="sprite/sprite.svg#llm-${name}"></use></svg>`;
}

function validateLlmBrandMap(entries) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 128) throw new Error("LLM branding map requires a bounded nonempty array");
  const prefixes = [];
  for (const entry of entries) {
    if (!entry || Object.keys(entry).sort().join(",") !== "icon,prefix"
      || typeof entry.prefix !== "string" || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*-$/.test(entry.prefix)
      || typeof entry.icon !== "string" || !/^[a-z0-9]+$/.test(entry.icon)) throw new Error("LLM branding map contains an invalid prefix or icon");
    if (prefixes.some(prefix => prefix.startsWith(entry.prefix) || entry.prefix.startsWith(prefix))) throw new Error("LLM branding map contains duplicate or ambiguous prefixes");
    prefixes.push(entry.prefix);
  }
  return entries;
}

function renderLlmModelIcon(model) {
  const brand = typeof model === "string" ? llmBrandMap.find(entry => model.startsWith(entry.prefix)) : null;
  return brand ? llmIcon(brand.icon) : icon("question");
}

function renderShimmerHeading(text) {
  const characters = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((item) => item.segment);
  const steps = characters.length + 7;
  const animationName = `shimmer-heading-${steps}`;
  if (!shimmerHeadingStyleSheet) {
    shimmerHeadingStyleSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, shimmerHeadingStyleSheet];
  }
  if (!shimmerHeadingAnimations.has(steps)) {
    // Length-dependent timing keeps one seven-character band across the complete label.
    const stops = [[0, "soft"], [1, "bright"], [2, "peak"], [5, "bright"], [6, "soft"], [7, "base"], [steps, "base"]];
    const keyframes = stops.map(([step, color]) => `${100 * step / steps}% { color: var(--shimmer-${color}-color); }`).join(" ");
    shimmerHeadingStyleSheet.insertRule(`@keyframes ${animationName} { ${keyframes} }`);
    const selector = `.shimmer-heading[data-shimmer-steps="${steps}"]`;
    shimmerHeadingStyleSheet.insertRule(`${selector} { --shimmer-animation: ${animationName}; --shimmer-cycle-steps: ${steps}; }`);
    characters.forEach((character, index) => {
      shimmerHeadingStyleSheet.insertRule(`${selector} .shimmer-character:nth-child(${index + 1}) { --shimmer-index: ${index}; }`);
    });
    shimmerHeadingAnimations.add(steps);
  }
  const visual = characters.map((character) => `<span class="shimmer-character">${escapeHtml(character)}</span>`).join("");
  return `<strong class="shimmer-heading" data-shimmer-steps="${steps}"><span class="sr-only">${escapeHtml(text)}</span><span class="shimmer-characters" aria-hidden="true">${visual}</span></strong>`;
}

function renderWaitingPanel({ title, body, elapsed = null, action = "" }) {
  if (typeof title !== "string" || !title.trim() || typeof body !== "string" || !body.trim()) {
    throw new Error("Waiting panels require non-empty title and body text");
  }
  if (!waitingPanelStyleSheet) {
    waitingPanelStyleSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, waitingPanelStyleSheet];
    waitingPanelResizeObserver = new ResizeObserver(scheduleWaitingPanelGeometry);
    waitingPanelMutationObserver = new MutationObserver(syncWaitingPanels);
    waitingPanelMutationObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    window.addEventListener("resize", scheduleWaitingPanelGeometry, { passive: true });
    window.addEventListener("scroll", scheduleWaitingPanelGeometry, { passive: true, capture: true });
  }
  return `<div class="waiting-panel" role="status" aria-live="polite" aria-atomic="true">
    <div class="waiting-panel-heading"><span class="waiting-panel-spinner" aria-hidden="true"></span>${renderShimmerHeading(title)}</div>
    <div class="waiting-panel-body"><span class="waiting-panel-copy">${escapeHtml(body)}${elapsed === null ? "" : ` <span class="waiting-panel-elapsed" role="timer" aria-live="off">${escapeHtml(elapsed)}</span>`}</span>${action}</div>
    <span class="waiting-panel-frame waiting-panel-glow" aria-hidden="true"></span>
    <span class="waiting-panel-frame waiting-panel-border" aria-hidden="true"></span>
  </div>`;
}

function syncWaitingPanels() {
  for (const [panel, record] of waitingPanels) {
    if (panel.isConnected) continue;
    waitingPanelResizeObserver.unobserve(panel);
    waitingPanelStyleSheet.deleteRule([...waitingPanelStyleSheet.cssRules].indexOf(record.rule));
    panel.removeAttribute("data-waiting-panel");
    panel.removeAttribute("data-waiting-panel-ready");
    waitingPanels.delete(panel);
  }
  for (const panel of document.querySelectorAll(".waiting-panel")) {
    if (waitingPanels.has(panel)) continue;
    const frame = panel.querySelector(".waiting-panel-border");
    if (!frame) throw new Error("Waiting panel is missing its border frame");
    panel.dataset.waitingPanel = String(++waitingPanelSequence);
    const index = waitingPanelStyleSheet.insertRule(`.waiting-panel[data-waiting-panel="${waitingPanelSequence}"] {}`, waitingPanelStyleSheet.cssRules.length);
    waitingPanels.set(panel, { rule: waitingPanelStyleSheet.cssRules[index], frame, signature: "", paletteSize: "" });
    waitingPanelResizeObserver.observe(panel);
  }
  if (!waitingPanels.size) {
    cancelAnimationFrame(waitingPanelGeometryFrame);
    waitingPanelGeometryFrame = 0;
    return;
  }
  scheduleWaitingPanelGeometry();
}

function scheduleWaitingPanelGeometry() {
  if (!waitingPanels.size || waitingPanelGeometryFrame) return;
  waitingPanelGeometryFrame = requestAnimationFrame(() => {
    waitingPanelGeometryFrame = 0;
    for (const [panel, record] of waitingPanels) updateWaitingPanelGeometry(panel, record);
  });
}

function updateWaitingPanelGeometry(panel, record) {
  const rect = panel.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    record.signature = "";
    return;
  }
  const scale = window.devicePixelRatio;
  const signature = [rect.left, rect.top, rect.right, rect.bottom, scale].join(",");
  if (record.signature === signature) return;
  const snap = (value) => Math.round(value * scale) / scale;
  const left = snap(rect.left);
  const top = snap(rect.top);
  const width = snap(rect.right) - left;
  const height = snap(rect.bottom) - top;
  const computed = getComputedStyle(panel);
  const style = record.rule.style;
  style.setProperty("--waiting-panel-pixel", `${1 / scale}px`);
  style.setProperty("--waiting-panel-left", `${left - rect.left - parseFloat(computed.borderLeftWidth)}px`);
  style.setProperty("--waiting-panel-top", `${top - rect.top - parseFloat(computed.borderTopWidth)}px`);
  style.setProperty("--waiting-panel-width", `${width}px`);
  style.setProperty("--waiting-panel-height", `${height}px`);
  style.setProperty("--waiting-panel-length", `${2 * (width + height)}px`);
  style.setProperty("--waiting-panel-band", `${Math.max(8, 2 * parseFloat(computed.borderTopLeftRadius))}px`);
  style.setProperty("--waiting-panel-translate-x", "0px");
  style.setProperty("--waiting-panel-translate-y", "0px");
  // Correct layout-unit rounding without scaling the one-device-pixel stroke.
  const frame = record.frame.getBoundingClientRect();
  style.setProperty("--waiting-panel-translate-x", `${left - frame.left}px`);
  style.setProperty("--waiting-panel-translate-y", `${top - frame.top}px`);
  const paletteSize = `${width},${height}`;
  if (record.paletteSize !== paletteSize) {
    style.setProperty("--waiting-panel-palette", panel.hasAttribute("data-waiting-panel-linear")
      ? "linear-gradient(to right in srgb, var(--waiting-panel-blue), var(--waiting-panel-green), var(--waiting-panel-purple))"
      : buildWaitingPanelPalette(width, height));
    record.paletteSize = paletteSize;
  }
  panel.setAttribute("data-waiting-panel-ready", "");
  record.signature = signature;
}

function buildWaitingPanelPalette(width, height) {
  const perimeter = 2 * (width + height);
  const anchors = [[-0.125, "blue"], [0.125, "green"], [0.375, "purple"], [0.625, "green"], [0.875, "blue"], [1.125, "green"]];
  const fractions = new Set(Array.from({ length: 129 }, (_, index) => index / 128));
  for (const corner of [width / 2, width / 2 + height, 1.5 * width + height, 1.5 * width + 2 * height]) fractions.add(corner / perimeter);
  const stops = [...fractions].sort((a, b) => a - b).map((fraction) => {
    let distance = fraction * perimeter;
    let x;
    let y;
    if (distance <= width / 2) [x, y] = [width / 2 + distance, 0];
    else if ((distance -= width / 2) <= height) [x, y] = [width, distance];
    else if ((distance -= height) <= width) [x, y] = [width - distance, height];
    else if ((distance -= width) <= height) [x, y] = [0, height - distance];
    else [x, y] = [distance - height, 0];
    const angle = fraction === 0 ? 0 : fraction === 1 ? 360 : (Math.atan2(x - width / 2, height / 2 - y) * 180 / Math.PI + 360) % 360;
    let index = 0;
    while (fraction > anchors[index + 1][0]) index += 1;
    const [start, startColor] = anchors[index];
    const [end, endColor] = anchors[index + 1];
    const mix = (fraction - start) / (end - start);
    const color = `color-mix(in srgb, var(--waiting-panel-${startColor}) ${(100 * (1 - mix)).toFixed(6)}%, var(--waiting-panel-${endColor}))`;
    return `${color} ${angle.toFixed(7)}deg`;
  });
  return `conic-gradient(from 0deg in srgb, ${stops.join(", ")})`;
}

function octicon(name) {
  if (typeof name !== "string" || !/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid Octicon name: ${name}`);
  return `<svg class="octicon" aria-hidden="true"><use href="sprite/sprite.svg#octicon-${name}-16"></use></svg>`;
}

function fluentIcon(name, className = "") {
  if (typeof name !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*-(16|20)-(regular|filled)$/.test(name)) throw new Error(`Invalid Fluent icon name: ${name}`);
  return `<svg class="fluent-icon ${escapeHtml(className)}" aria-hidden="true"><use href="sprite/sprite.svg#fluent-${name}"></use></svg>`;
}

function renderBannerHeading(label) {
  return `<strong class="banner-heading">${escapeHtml(String(label).trim().replace(/[:.]+$/, ""))}:</strong>`;
}

function renderInformationPanel(content, { iconMarkup, className = "", dataAttributes = {} } = {}) {
  if (typeof iconMarkup !== "string" || !iconMarkup.trim()) throw new Error("Information panel requires an explicit icon");
  const attributes = Object.entries(dataAttributes)
    .map(([name, value]) => ` data-${name}="${escapeHtml(value)}"`)
    .join("");
  return `<div class="information-panel${className ? ` ${escapeHtml(className)}` : ""}"${attributes}>${iconMarkup}${content}</div>`;
}

function renderPreviewEmptyState(iconName, title, message, className = "") {
  return `<div class="empty-state compact preview-empty-state ${escapeHtml(className)}">${icon(iconName)}<h3>${escapeHtml(title)}</h3><p>${escapeHtml(message)}</p></div>`;
}

function renderSortButton(column, sort, dataAttributes) {
  const [key, label, accessibleLabel, help] = column;
  const active = sort.field === key;
  const nextDirection = active && sort.direction === "ascending" ? "descending" : "ascending";
  const attributes = Object.entries(dataAttributes)
    .map(([name, value]) => `data-${name}="${escapeHtml(value)}"`)
    .join(" ");
  return `<button class="candidate-sort-button clickable ${active ? "active" : ""}" type="button" ${attributes} aria-label="Sort by ${escapeHtml(accessibleLabel)}, ${nextDirection}" data-workbench-tooltip="${escapeHtml(help)}" ${active ? 'aria-pressed="true"' : ""}><span class="sort-label">${escapeHtml(label)}</span><span class="sort-indicator" aria-hidden="true">${icon(`chevron-${active && sort.direction === "ascending" ? "up" : "down"}`)}</span></button>`;
}

const mobileDeviceDetected = window.matchMedia("(max-width: 767.98px)").matches || navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
if (mobileDeviceDetected) document.documentElement.classList.add("mobile-unsupported");

document.addEventListener("DOMContentLoaded", async () => {
  if (mobileDeviceDetected) return;
  workbenchStatusBar.render();
  captureElements();
  bindEvents();
  await loadBundle();
  refreshPresentation();
});

let activeSplitterCancel = null;

function createWorkbenchSplitter({ element, owner, edge, label, controls, getSize, getBounds, onResize, onResizeEnd = () => {}, defaultSize, keyboardStep = 16, formatValue = value => `${value} pixels`, isEnabled = () => owner.getClientRects().length > 0 && getComputedStyle(element).display !== "none" }) {
  if (!["left", "right", "top", "bottom"].includes(edge)) throw new Error("Invalid splitter edge");
  const orientation = ["left", "right"].includes(edge) ? "vertical" : "horizontal";
  const direction = ["right", "bottom"].includes(edge) ? 1 : -1;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let drag = null;
  let idleTimer = null;
  let hoverTimer = null;
  let lastPoint = null;
  let keyboardInput = false;
  element.classList.add("workbench-splitter");
  element.dataset.splitterEdge = edge;
  element.setAttribute("role", "separator");
  element.setAttribute("aria-orientation", orientation);
  element.setAttribute("aria-label", label);
  element.setAttribute("aria-controls", controls.join(" "));
  element.innerHTML = icon(orientation === "vertical" ? "kebab-vertical" : "ellipsis");

  const hideGrip = () => {
    clearTimeout(idleTimer);
    idleTimer = null;
    delete element.dataset.splitterGripVisible;
  };
  const clearHover = () => {
    clearTimeout(hoverTimer);
    hoverTimer = null;
    delete element.dataset.splitterHover;
  };
  const sync = () => {
    const bounds = getBounds();
    const value = getSize();
    element.setAttribute("aria-valuemin", String(bounds.min));
    element.setAttribute("aria-valuemax", String(bounds.max));
    element.setAttribute("aria-valuenow", String(value));
    element.setAttribute("aria-valuetext", formatValue(value));
  };
  const resizeTo = value => {
    const bounds = getBounds();
    onResize(Math.round(Math.max(bounds.min, Math.min(bounds.max, value))));
    sync();
  };
  const revealGrip = event => {
    if (event.buttons !== 0 || drag || !isEnabled()) return;
    const point = { x: event.clientX, y: event.clientY };
    if (lastPoint?.x === point.x && lastPoint?.y === point.y) return;
    lastPoint = point;
    clearTimeout(idleTimer);
    element.dataset.splitterGripVisible = "";
    idleTimer = setTimeout(hideGrip, 1200);
  };
  const scheduleHover = () => {
    clearHover();
    if (drag || !isEnabled() || !element.matches(":hover")) return;
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      if (!drag && isEnabled() && element.matches(":hover")) element.dataset.splitterHover = "";
    }, 300);
  };
  const cancel = () => {
    const pointerId = drag?.pointerId;
    drag = null;
    hideGrip();
    clearHover();
    delete element.dataset.splitterActive;
    if (activeSplitterCancel === cancel) {
      activeSplitterCancel = null;
      delete document.documentElement.dataset.workbenchSplitterDragging;
    }
    if (pointerId !== undefined && element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
    if (pointerId !== undefined) onResizeEnd();
  };
  document.addEventListener("keydown", () => { keyboardInput = true; }, { ...options, capture: true });
  document.addEventListener("pointerdown", () => {
    keyboardInput = false;
    delete element.dataset.splitterKeyboardFocus;
  }, { ...options, capture: true });
  owner.addEventListener("pointerenter", revealGrip, options);
  owner.addEventListener("pointermove", revealGrip, options);
  owner.addEventListener("pointerleave", event => {
    if (!owner.contains(event.relatedTarget) && !element.contains(event.relatedTarget)) lastPoint = null;
  }, options);
  element.addEventListener("pointerenter", event => {
    revealGrip(event);
    scheduleHover();
  }, options);
  element.addEventListener("pointerleave", event => {
    clearHover();
    if (!owner.contains(event.relatedTarget)) lastPoint = null;
  }, options);
  element.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !isEnabled()) return;
    event.preventDefault();
    activeSplitterCancel?.();
    hideStatusTooltip();
    clearHover();
    hideGrip();
    drag = { pointerId: event.pointerId, start: orientation === "vertical" ? event.clientX : event.clientY, size: getSize() };
    activeSplitterCancel = cancel;
    element.setPointerCapture(event.pointerId);
    element.focus({ preventScroll: true });
    element.dataset.splitterActive = "";
    document.documentElement.dataset.workbenchSplitterDragging = orientation;
  }, options);
  element.addEventListener("pointermove", event => {
    if (drag?.pointerId !== event.pointerId) {
      revealGrip(event);
      return;
    }
    lastPoint = { x: event.clientX, y: event.clientY };
    const coordinate = orientation === "vertical" ? event.clientX : event.clientY;
    resizeTo(drag.size + direction * (coordinate - drag.start));
  }, options);
  const finish = event => {
    if (drag?.pointerId !== event.pointerId) return;
    lastPoint = { x: event.clientX, y: event.clientY };
    cancel();
    if (event.type === "pointerup") scheduleHover();
  };
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) element.addEventListener(eventName, finish, options);
  element.addEventListener("focus", () => {
    if (keyboardInput) element.dataset.splitterKeyboardFocus = "";
  }, options);
  element.addEventListener("blur", () => {
    delete element.dataset.splitterKeyboardFocus;
    if (!drag) delete element.dataset.splitterActive;
  }, options);
  element.addEventListener("keydown", event => {
    keyboardInput = true;
    element.dataset.splitterKeyboardFocus = "";
    if (!isEnabled()) return;
    const step = keyboardStep * (event.shiftKey ? 3 : 1);
    const value = getSize();
    const bounds = getBounds();
    const arrows = orientation === "vertical"
      ? { ArrowLeft: value - direction * step, ArrowRight: value + direction * step }
      : { ArrowUp: value - direction * step, ArrowDown: value + direction * step };
    const requested = { ...arrows, Home: bounds.min, End: bounds.max }[event.key];
    if (requested === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    hideGrip();
    clearHover();
    element.dataset.splitterActive = "";
    resizeTo(requested);
    onResizeEnd();
  }, options);
  element.addEventListener("keyup", () => { if (!drag) delete element.dataset.splitterActive; }, options);
  element.addEventListener("dblclick", event => {
    if (!isEnabled()) return;
    event.preventDefault();
    hideGrip();
    clearHover();
    resizeTo(defaultSize);
    onResizeEnd();
  }, options);
  const observer = new ResizeObserver(() => {
    if (!isEnabled()) cancel();
  });
  observer.observe(owner);
  window.addEventListener("blur", cancel, options);
  resizeTo(getSize());
  return {
    sync,
    cancel,
    refresh: () => { if (!isEnabled()) cancel(); resizeTo(getSize()); },
    dispose: () => { cancel(); observer.disconnect(); controller.abort(); }
  };
}

function captureElements() {
  for (const id of [
    "target-chip", "status-target", "status-surface-tooltip", "close-button", "catalog-count", "plan-count",
    "assist-panel-toggle", "relationship-review-stop", "rule-assistance-panel", "assist-sidebar-content", "assist-sidebar-resizer",
    "promotion-plan-stage", "promotion-plan-stage-icon", "plan-activity-count",
    "status-excluded", "status-mapped", "status-unmapped", "status-headroom", "preview-status", "save-indicator", "search-input",
    "candidate-list", "candidate-panel", "candidate-sticky-stack", "assessment-panel", "candidate-pane-candidates", "candidate-pane-details", "candidate-sources-panel", "assessment-results-panel", "rule-issues-panel",
    "bulk-actions", "bulk-scope-count", "bulk-add-count", "bulk-update-count", "bulk-actionable-count", "bulk-undo", "bulk-undo-count", "bulk-actions-note",
    "assessment-results-list", "assessment-sticky-stack", "assessment-results-detail", "rule-issues-tab-count", "rule-issue-tab-pager", "rule-issue-tab-viewport", "rule-issues-previous", "rule-issues-filters", "rule-issues-next", "rule-issues-list", "rule-issues-list-resizer", "rule-issues-detail", "rule-issues-status", "rule-issues-status-count",
    "return-catalog-button", "plan-attention-filter", "plan-attention-count", "plan-undo-menu", "plan-undo-trigger", "plan-undo-all-count", "plan-undo-manual-count", "plan-undo-bulk-count", "plan-undo-override-count", "plan-table-head", "plan-table-body", "empty-plan", "capacity-panel", "approval-badge",
    "preview-summary", "preview-tree-resizer", "preview-diff", "preview-payload-diff", "preview-json", "preview-protected", "preview-protected-section", "preview-code",
    "preview-review-toolbar",
    "preview-review-context", "preview-review-toggle", "preview-review-popover", "preview-review-close", "approval-requirements",
    "approve-export-button", "workspace", "toast", "toast-message", "toast-close"
  ]) {
    elements[id] = document.getElementById(id);
  }
}

function bindEvents() {
  document.addEventListener("pointerover", handleWorkbenchTooltipPointerOver);
  document.addEventListener("pointermove", handleWorkbenchTooltipPointerMove);
  document.addEventListener("pointerout", handleWorkbenchTooltipPointerOut);
  document.addEventListener("pointerdown", handleWorkbenchTooltipPointerDown);
  document.addEventListener("focusin", handleWorkbenchTooltipFocusIn);
  document.addEventListener("focusout", handleWorkbenchTooltipFocusOut);
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });
  elements["return-catalog-button"].addEventListener("click", () => switchView("catalog"));
  elements["plan-attention-filter"].addEventListener("click", () => {
    state.planAttentionOnly = !state.planAttentionOnly;
    renderPlan();
  });
  elements["plan-undo-menu"].addEventListener("click", handlePlanUndoMenuClick);
  elements["plan-undo-menu"].addEventListener("mouseleave", () => elements["plan-undo-menu"].removeAttribute("open"));
  elements["close-button"].addEventListener("click", closeWorkbench);
  elements["relationship-review-stop"].addEventListener("click", () => {
    const active = activeRelationshipReviews.get(getActiveCandidate()?.key) || [...activeRelationshipReviews.values()].at(-1);
    active?.controller.abort();
  });
  elements["assist-panel-toggle"].addEventListener("click", () => setRuleAssistanceExpanded(!ruleAssistanceExpanded));
  assistanceSidebarSplitter = createWorkbenchSplitter({
    element: elements["assist-sidebar-resizer"],
    owner: elements["rule-assistance-panel"],
    edge: "left",
    label: "Resize AI assistance panel",
    controls: ["rule-assistance-panel"],
    getSize: () => ruleAssistanceSidebarWidth,
    getBounds: getAssistanceSidebarBounds,
    onResize: setAssistanceSidebarWidth,
    defaultSize: 420,
    formatValue: value => `Panel width ${value} pixels`
  });
  setRuleAssistanceExpanded(ruleAssistanceExpanded);
  elements["search-input"].addEventListener("input", (event) => updateFilter(event.target.value));
  document.querySelector(".ide-statusbar").addEventListener("click", handleStatusNavigation);
  elements["rule-issues-filters"].addEventListener("click", (event) => {
    const filter = event.target.closest("[data-rule-issue-filter]")?.dataset.ruleIssueFilter;
    if (!filter || filter === state.ruleIssueFilter) return;
    if (state.activeRuleIssueKey) rememberRuleIssueSelection(state.activeRuleIssueKey);
    state.ruleIssueFilter = filter;
    state.activeRuleIssueKey = state.ruleIssueSelections[filter]?.issueId || null;
    renderRuleIssues();
  });
  elements["rule-issues-previous"].addEventListener("click", () => changeRuleIssueTabPage(-1));
  elements["rule-issues-next"].addEventListener("click", () => changeRuleIssueTabPage(1));
  let ruleIssuePagerWidth = 0;
  const ruleIssuePagerObserver = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width === ruleIssuePagerWidth) return;
    ruleIssuePagerWidth = width;
    if (width > 0) scheduleRuleIssueTabPagination(true);
  });
  ruleIssuePagerObserver.observe(elements["rule-issue-tab-pager"]);
  elements["rule-issues-list"].addEventListener("click", (event) => {
    const key = event.target.closest("[data-rule-issue-key]")?.dataset.ruleIssueKey;
    if (!key || key === state.activeRuleIssueKey) return;
    state.activeRuleIssueKey = key;
    rememberRuleIssueSelection(key);
    renderRuleIssues();
  });
  elements["rule-issues-detail"].addEventListener("click", handleRuleIssueDetailClick);
  elements["rule-issues-detail"].addEventListener("input", handleRecheckInput);
  elements["bulk-actions"].addEventListener("click", handleBulkActionsClick);
  elements["bulk-actions"].addEventListener("mouseleave", handleBulkActionsMouseLeave);
  document.querySelectorAll("[data-workspace-tab]").forEach((button) => {
    button.addEventListener("click", () => setWorkspaceTab(button.dataset.workspaceTab));
  });
  document.querySelectorAll("[data-candidate-pane]").forEach((button) => {
    button.addEventListener("click", () => showCandidatePane(button.dataset.candidatePane));
  });
  document.querySelectorAll("[data-assessment-pane]").forEach((button) => {
    button.addEventListener("click", () => showAssessmentPane(button.dataset.assessmentPane));
  });
  elements["candidate-list"].addEventListener("click", (event) => {
    const sortButton = event.target.closest("[data-candidate-sort]");
    if (sortButton) {
      updateCandidateSort(sortButton);
      return;
    }
    if (event.target.closest('input[type="checkbox"], summary')) return;
    const protectedRow = event.target.closest("[data-protected-rule-id]");
    if (protectedRow) {
      selectProtectedRule(protectedRow.dataset.protectedRuleId);
      showCandidatePane("details");
      return;
    }
    const row = event.target.closest("[data-candidate-key]");
    if (row) {
      selectCandidate(row.dataset.candidateKey);
      showCandidatePane("details");
    }
  });
  elements["candidate-list"].addEventListener("change", handleTreeSelection);
  elements["candidate-list"].addEventListener("keydown", (event) => {
    const protectedRow = event.target.closest("[data-protected-rule-id]");
    if (protectedRow && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      selectProtectedRule(protectedRow.dataset.protectedRuleId);
      showCandidatePane("details");
      return;
    }
    handleRowKeyboardNavigation(event, elements["candidate-list"], "candidateKey", selectCandidate, () => showCandidatePane("details"));
  });
  elements["assessment-results-list"].addEventListener("click", (event) => {
    const sortButton = event.target.closest("[data-assessment-sort]");
    if (sortButton) {
      updateAssessmentSort(sortButton);
      return;
    }
    const overrideDetail = event.target.closest("[data-assessment-override-detail]");
    if (overrideDetail) {
      openAssessmentOverride(overrideDetail.dataset.assessmentOverrideDetail);
      return;
    }
    const row = event.target.closest("[data-assessment-key]");
    if (row) {
      selectAssessmentResult(row.dataset.assessmentKey);
      showAssessmentPane("details");
    }
  });
  elements["assessment-results-list"].addEventListener("keydown", (event) => {
    if (event.target.closest("button, input, a, label")) return;
    handleRowKeyboardNavigation(event, elements["assessment-results-list"], "assessmentKey", selectAssessmentResult, () => showAssessmentPane("details"));
  });
  elements["assessment-results-detail"].addEventListener("click", handleApplicabilityOverrideClick);
  elements["assessment-results-detail"].addEventListener("click", handleRuleIssueDetailClick);
  elements["assessment-results-detail"].addEventListener("input", handleApplicabilityOverrideInput);
  elements["assessment-panel"].addEventListener("click", handleAssessmentClick);
  elements["assessment-panel"].addEventListener("input", handleAssessmentInput);
  elements["assessment-panel"].addEventListener("keydown", handleAssessmentEditorKeydown);
  elements["assist-sidebar-content"].addEventListener("click", handleRuleAssistanceClick);
  elements["assist-sidebar-content"].addEventListener("input", handleRuleAssistanceInput);
  elements["assist-sidebar-content"].addEventListener("scroll", handleDetailContentScroll, true);
  elements["assist-sidebar-content"].addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" && event.target.matches("[data-assist-model], [data-assist-effort]")) {
      event.preventDefault();
      void openAssistanceModelPicker(event.target.matches("[data-assist-effort]") ? "effort" : "models");
      return;
    }
    if (!event.target.matches(".assist-goal") || event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.repeat) return;
    event.preventDefault();
    if (!ruleAssistance?.active) void sendRuleAssistance();
  });
  for (const panel of [elements["assessment-panel"], elements["assessment-results-detail"]]) {
    panel.addEventListener("click", handleEvidenceDisclosureClick);
    panel.addEventListener("toggle", (event) => {
      if (event.target.matches("details[data-source-rule-key]")) sourceRuleDisclosureStates.set(event.target.dataset.sourceRuleKey, event.target.open);
    }, true);
  }
  [elements["assessment-panel"], elements["assessment-results-detail"]].forEach((panel) => {
    panel.addEventListener("click", handleDetailBackToTopClick);
    panel.addEventListener("scroll", handleDetailContentScroll, true);
  });
  elements["plan-table-body"].addEventListener("click", (event) => {
    const undo = event.target.closest("[data-plan-undo]");
    if (undo) {
      const candidate = state.assessedCandidates.find((item) => item.key === undo.dataset.planUndo);
      if (candidate) undoDecision(candidate);
      return;
    }
    const detail = event.target.closest("[data-plan-detail]");
    if (detail) {
      openPlanCandidate(detail.dataset.planDetail, "attention");
      return;
    }
    const action = event.target.closest("[data-plan-action]");
    if (action) {
      openPlanCandidate(action.dataset.planAction, "attention");
      return;
    }
    if (event.target.closest("button, input, a, label")) return;
    const row = event.target.closest("[data-plan-row]");
    if (row) openPlanCandidate(row.dataset.planRow);
  });
  elements["plan-table-body"].addEventListener("keydown", handlePlanRowKeyboardNavigation);
  elements["plan-table-head"].addEventListener("click", (event) => {
    const sortButton = event.target.closest("[data-plan-sort]");
    if (sortButton) updatePlanSort(sortButton);
  });
  elements["preview-summary"].addEventListener("input", handlePreviewFileFilter);
  elements["preview-summary"].addEventListener("click", handlePreviewFileNavigation);
  previewTreeSplitter = createWorkbenchSplitter({
    element: elements["preview-tree-resizer"],
    owner: elements["preview-summary"].parentElement,
    edge: "right",
    label: "Resize preview file tree",
    controls: ["preview-summary", "preview-code"],
    getSize: () => parseFloat(elements["preview-tree-resizer"].parentElement.style.getPropertyValue("--preview-tree-width")) || PREVIEW_TREE_DEFAULT_WIDTH,
    getBounds: getPreviewTreeBounds,
    onResize: setPreviewTreeWidth,
    onResizeEnd: refreshPreviewBodyVirtualizer,
    defaultSize: PREVIEW_TREE_DEFAULT_WIDTH,
    keyboardStep: PREVIEW_TREE_KEYBOARD_STEP,
    formatValue: value => `Pane width ${value} pixels`
  });
  ruleIssuesListSplitter = createWorkbenchSplitter({
    element: elements["rule-issues-list-resizer"],
    owner: elements["rule-issues-list"].parentElement,
    edge: "right",
    label: "Resize rule issues list",
    controls: ["rule-issues-list", "rule-issues-detail"],
    getSize: () => ruleIssuesListWidth,
    getBounds: getRuleIssuesListBounds,
    onResize: setRuleIssuesListWidth,
    defaultSize: 360
  });
  elements["preview-review-toolbar"].addEventListener("click", handlePreviewReviewClick);
  document.addEventListener("click", handlePreviewReviewOutsideInteraction, true);
  document.addEventListener("pointerdown", handlePreviewReviewOutsideInteraction, { passive: true, capture: true });
  document.addEventListener("wheel", handlePreviewReviewOutsideInteraction, { passive: true, capture: true });
  document.addEventListener("touchmove", handlePreviewReviewOutsideInteraction, { passive: true, capture: true });
  document.addEventListener("keydown", handlePreviewReviewOutsideInteraction, true);
  elements["preview-code"].addEventListener("click", handlePreviewReviewClick);
  elements["preview-code"].addEventListener("change", handlePreviewReviewChange);
  elements["approve-export-button"].addEventListener("click", approveAndExport);
  elements["toast-close"].addEventListener("click", dismissNotification);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && workbenchTooltip.owner) {
      workbenchTooltip.suppressedOwner = workbenchTooltip.owner;
      hideStatusTooltip();
    }
    if (event.key === "Escape" && elements.toast.classList.contains("visible")) dismissNotification();
    if (event.key === "Escape") elements["preview-review-popover"].hidden = true;
  });
  window.addEventListener("resize", hideStatusTooltip);
  window.addEventListener("resize", scheduleTruncationTooltips);
  window.addEventListener("resize", () => {
    candidateHierarchicalView?.refreshLayout();
    assessmentHierarchicalView?.refreshLayout();
    previewTreeSplitter.refresh();
    assistanceSidebarSplitter.refresh();
    ruleIssuesListSplitter.refresh();
    schedulePreviewBodyVirtualizerRefresh();
  });
}

function isWorkbenchTooltipDisabled(owner) {
  return Boolean(owner?.closest(":disabled, [aria-disabled='true'], .disabled"));
}

function getWorkbenchPixelMetric(name) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const pixels = Number.parseFloat(value);
  if (!value.endsWith("px") || !Number.isFinite(pixels) || pixels <= 0) throw new Error(`Invalid Workbench pixel metric: ${name}`);
  return pixels;
}

function showWorkbenchTooltip(item, anchorX = item.getBoundingClientRect().left + item.getBoundingClientRect().width / 2) {
  if (isWorkbenchTooltipDisabled(item)) {
    hideStatusTooltip();
    return;
  }
  if (workbenchTooltip.suppressedOwner === item) return;
  const value = item.dataset.workbenchTooltip || (item.hasAttribute("data-truncation-tooltip") ? item.textContent.trim() : "");
  if (!value) return;

  cancelWorkbenchTooltipShow();
  cancelWorkbenchTooltipHide();
  workbenchTooltip.owner = item;
  const tooltip = elements["status-surface-tooltip"];
  const inset = getWorkbenchPixelMetric("--tooltip-viewport-inset");
  const gap = getWorkbenchPixelMetric("--tooltip-gap");
  tooltip.classList.toggle("preserve-case", item.dataset.workbenchTooltipCase === "preserve");
  if (!tooltip.matches(":popover-open")) tooltip.showPopover();
  tooltip.textContent = value;
  tooltip.style.left = `${inset}px`;
  tooltip.style.top = `${inset}px`;
  tooltip.classList.add("visible");
  tooltip.setAttribute("aria-hidden", "false");

  const itemRect = item.getBoundingClientRect();
  const tooltipRect = tooltip.getBoundingClientRect();
  const preferredLeft = anchorX - tooltipRect.width / 2;
  const left = Math.floor(Math.min(Math.max(inset, preferredLeft), Math.max(inset, window.innerWidth - tooltipRect.width - inset)));
  const below = itemRect.bottom + gap;
  const above = itemRect.top - tooltipRect.height - gap;
  let top;
  if (item.dataset.workbenchTooltipPlacement === "above") {
    top = Math.floor(above);
  } else {
    const preferredTop = below + tooltipRect.height + inset <= window.innerHeight ? below : above;
    top = Math.floor(Math.min(Math.max(inset, preferredTop), Math.max(inset, window.innerHeight - tooltipRect.height - inset)));
  }
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function getWorkbenchTooltipOwner(target) {
  const owner = target.closest?.("[data-workbench-tooltip], [data-truncation-tooltip]");
  return owner && !isWorkbenchTooltipDisabled(owner) ? owner : null;
}

function cancelWorkbenchTooltipShow() {
  if (workbenchTooltip.showTimer) window.clearTimeout(workbenchTooltip.showTimer);
  workbenchTooltip.showTimer = 0;
}

function cancelWorkbenchTooltipHide() {
  if (workbenchTooltip.hideTimer) window.clearTimeout(workbenchTooltip.hideTimer);
  workbenchTooltip.hideTimer = 0;
}

function isWorkbenchTooltipActive() {
  const owner = workbenchTooltip.owner;
  return Boolean(owner?.isConnected && !isWorkbenchTooltipDisabled(owner)
    && (owner.matches(":hover, :focus-within") || elements["status-surface-tooltip"].matches(":hover")));
}

function scheduleWorkbenchTooltipHide() {
  if (isWorkbenchTooltipActive()) { cancelWorkbenchTooltipHide(); return; }
  cancelWorkbenchTooltipShow();
  if (!workbenchTooltip.owner || workbenchTooltip.hideTimer) return;
  workbenchTooltip.hideTimer = window.setTimeout(() => {
    workbenchTooltip.hideTimer = 0;
    if (!isWorkbenchTooltipActive()) hideStatusTooltip();
  }, WORKBENCH_TOOLTIP_HIDE_DELAY_MS);
}

function scheduleWorkbenchTooltip(owner, anchorX) {
  hideStatusTooltip();
  workbenchTooltip.owner = owner;
  workbenchTooltip.anchorX = anchorX;
  workbenchTooltip.showTimer = window.setTimeout(() => {
    workbenchTooltip.showTimer = 0;
    if (workbenchTooltip.owner !== owner) return;
    if (workbenchTooltip.suppressedOwner === owner || !owner.isConnected || !owner.matches(":hover, :focus-within")) {
      hideStatusTooltip();
      return;
    }
    showWorkbenchTooltip(owner, workbenchTooltip.anchorX);
  }, WORKBENCH_TOOLTIP_DELAY_MS);
}

function handleWorkbenchTooltipPointerOver(event) {
  if (elements["status-surface-tooltip"].contains(event.target)) { cancelWorkbenchTooltipHide(); return; }
  const owner = getWorkbenchTooltipOwner(event.target);
  if (!owner) { scheduleWorkbenchTooltipHide(); return; }
  if (workbenchTooltip.owner === owner) { cancelWorkbenchTooltipHide(); return; }
  if (workbenchTooltip.suppressedOwner === owner) return;
  workbenchTooltip.suppressedOwner = null;
  scheduleWorkbenchTooltip(owner, event.clientX);
}

function handleWorkbenchTooltipPointerMove(event) {
  if (elements["status-surface-tooltip"].contains(event.target)) { cancelWorkbenchTooltipHide(); return; }
  const owner = getWorkbenchTooltipOwner(event.target);
  if (!owner) { scheduleWorkbenchTooltipHide(); return; }
  if (workbenchTooltip.suppressedOwner === owner) return;
  if (workbenchTooltip.owner === owner) {
    cancelWorkbenchTooltipHide();
    return;
  }
  scheduleWorkbenchTooltip(owner, event.clientX);
}

function handleWorkbenchTooltipPointerOut(event) {
  const tooltip = elements["status-surface-tooltip"];
  const owner = getWorkbenchTooltipOwner(event.target);
  if (owner?.contains(event.relatedTarget)) return;
  if (tooltip.contains(event.relatedTarget) || workbenchTooltip.owner?.contains(event.relatedTarget)) {
    cancelWorkbenchTooltipHide();
    return;
  }
  if (workbenchTooltip.suppressedOwner === owner) workbenchTooltip.suppressedOwner = null;
  scheduleWorkbenchTooltipHide();
}

function handleWorkbenchTooltipPointerDown(event) {
  const owner = getWorkbenchTooltipOwner(event.target);
  if (!owner) return;
  workbenchTooltip.suppressedOwner = owner;
  hideStatusTooltip();
}

function handleWorkbenchTooltipFocusIn(event) {
  const owner = getWorkbenchTooltipOwner(event.target);
  if (!owner) { scheduleWorkbenchTooltipHide(); return; }
  if (workbenchTooltip.suppressedOwner === owner) return;
  if (workbenchTooltip.owner === owner) { cancelWorkbenchTooltipHide(); return; }
  workbenchTooltip.suppressedOwner = null;
  const rect = owner.getBoundingClientRect();
  scheduleWorkbenchTooltip(owner, rect.left + rect.width / 2);
}

function handleWorkbenchTooltipFocusOut(event) {
  const owner = getWorkbenchTooltipOwner(event.target);
  if (owner?.contains(event.relatedTarget)) return;
  if (workbenchTooltip.suppressedOwner === owner) workbenchTooltip.suppressedOwner = null;
  scheduleWorkbenchTooltipHide();
}

function hideStatusTooltip() {
  cancelWorkbenchTooltipShow();
  cancelWorkbenchTooltipHide();
  workbenchTooltip.owner = null;
  elements["status-surface-tooltip"].classList.remove("visible");
  elements["status-surface-tooltip"].setAttribute("aria-hidden", "true");
  if (elements["status-surface-tooltip"].matches(":popover-open")) elements["status-surface-tooltip"].hidePopover();
}

function setWorkbenchTooltip(node, value) {
  if (value) {
    if (node.dataset.workbenchTooltip !== value) node.dataset.workbenchTooltip = value;
  } else if (node.hasAttribute("data-workbench-tooltip")) delete node.dataset.workbenchTooltip;
  if (node.hasAttribute("title")) node.removeAttribute("title");
}

function handleRowKeyboardNavigation(event, container, keyProperty, selectRow, activateRow = null) {
  if (event.target.matches('input[type="checkbox"]')) return;
  const keyAttribute = keyProperty.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const row = event.target.closest(`[data-${keyAttribute}]`);
  if (!row) return;
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    selectRow(row.dataset[keyProperty]);
    activateRow?.();
    return;
  }
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const rows = Array.from(container.querySelectorAll(`[data-${keyAttribute}]`))
    .filter((candidateRow) => candidateRow.getClientRects().length > 0);
  const currentIndex = rows.indexOf(row);
  if (currentIndex < 0) return;
  const offset = event.key === "ArrowDown" ? 1 : -1;
  const target = rows[Math.max(0, Math.min(rows.length - 1, currentIndex + offset))];
  event.preventDefault();
  selectRow(target.dataset[keyProperty]);
  target.focus();
  target.scrollIntoView({ block: "nearest" });
}

async function validateIconSpriteReferences(references, sprites = new Map()) {
  const namespace = "http://www.w3.org/2000/svg";
  const resolved = references.map(([path, symbol]) => {
    const url = new URL(path, document.baseURI);
    if (url.origin !== location.origin) throw new Error("Icon sprite references must use the Workbench origin");
    return { path: url.href, symbol };
  });
  const paths = [...new Set(resolved.map(reference => reference.path))];
  await Promise.all(paths.filter(path => !sprites.has(path)).map(async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Icon sprite request failed for ${new URL(path).pathname} with ${response.status}`);
    const sprite = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    if (sprite.getElementsByTagNameNS("*", "parsererror").length > 0
      || sprite.documentElement.localName !== "svg" || sprite.documentElement.namespaceURI !== namespace) {
      throw new Error(`Icon sprite is not valid SVG: ${new URL(path).pathname}`);
    }
    sprites.set(path, sprite);
  }));
  for (const { path, symbol } of resolved) {
    const element = sprites.get(path).getElementById(symbol);
    if (!element || element.localName !== "symbol" || element.namespaceURI !== namespace) {
      throw new Error(`Icon sprite ${new URL(path).pathname} is missing required symbol: ${symbol}`);
    }
  }
  return sprites;
}

async function preloadIconSprites() {
  const brandingResponse = await fetch("llm-brands.json", { cache: "no-store" });
  if (!brandingResponse.ok) throw new Error(`LLM branding map request failed with ${brandingResponse.status}`);
  llmBrandMap = validateLlmBrandMap(await brandingResponse.json());
  const sprites = [
    ["sprite/sprite.svg", "codicon-diff-modified"],
    ["sprite/sprite.svg", "octicon-shield-check-16"],
    ["sprite/sprite.svg", "fluent-info-20-regular"],
    ...[...new Set(llmBrandMap.map(entry => entry.icon))].map(name => ["sprite/sprite.svg", `llm-${name}`]),
    ["sprite/sprite.svg", "codicon-question"]
  ];
  const validated = await validateIconSpriteReferences(sprites);
  registerWorkbenchIconSymbols(validated.get(new URL("sprite/sprite.svg", document.baseURI).href));
  return validated;
}

async function validateCandidateDecorationIcons(sprites) {
  const references = [...elements["candidate-list"].querySelectorAll(".candidate-parent-decoration-icon:not([hidden]) use, .candidate-decoration-icon:not([hidden]) use")].map(use => {
    const url = new URL(use.getAttribute("href"), document.baseURI);
    const symbol = url.hash.slice(1);
    url.hash = "";
    return [url.href, symbol];
  });
  await validateIconSpriteReferences(references, sprites);
}

function setWorkbenchLoadState(status) {
  if (!["loading", "ready", "failed"].includes(status)) throw new Error("Invalid Workbench load state");
  const ready = status === "ready";
  const loading = status === "loading";
  elements.workspace.inert = loading;
  elements.workspace.setAttribute("aria-busy", String(loading));
  elements["rule-assistance-panel"].inert = !ready;
  document.querySelectorAll("[data-view], [data-status-navigation], [data-workspace-tab], [data-candidate-pane], [data-assessment-pane], #search-input, #assist-panel-toggle")
    .forEach(control => { control.disabled = !ready; });
  if (loading) {
    performance.clearMeasures("workbench-startup");
    performance.mark("workbench-load-start");
  } else if (ready) {
    performance.mark("workbench-load-ready");
    performance.measure("workbench-startup", "workbench-load-start", "workbench-load-ready");
  }
}

async function loadBundle() {
  setWorkbenchLoadState("loading");
  setSaveIndicator("Loading display", { kind: "standard", icon: "ellipsis" });
  try {
    const iconSprites = await preloadIconSprites();
    const waitingPhrasesResponse = await fetch("assistance-waiting-phrases.json", { cache: "no-store" });
    if (!waitingPhrasesResponse.ok) throw new Error(`Assistance waiting phrases request failed with ${waitingPhrasesResponse.status}`);
    ruleAssistanceWaitingPhrases = validateRuleAssistanceWaitingPhrases(await waitingPhrasesResponse.json());
    ruleAssistanceWaitingPhraseBag = [];
    await loadWorkbenchRuntimeConfig(undefined, true);
    const working = await requestWorkingData("load-workbench");
    const display = working.display;
    const ruleIssueBundle = working.ruleIssues;
    validateDisplay(display);
    validateRuleIssueBundle(ruleIssueBundle);
    if (!sourceFilesEqual(display.sourceFiles, ruleIssueBundle.sourceFiles)) {
      throw new Error("The Workbench display and Rule Issues source files do not match.");
    }
    const runtime = working.runtime;
    if (!isLlmProfile(runtime?.ruleAssistance) || !isLlmProfile(runtime?.relationshipReview)
      || !/^[0-9a-f]{64}$/.test(runtime.ruleAssistance.authoritySha256)
      || !/^[0-9a-f]{64}$/.test(runtime.relationshipReview.authoritySha256)) {
      throw new Error("The Workbench startup runtime metadata is incomplete");
    }
    globalThis.__HOSTED_RULE_WORKBENCH__ = { ...globalThis.__HOSTED_RULE_WORKBENCH__, ...runtime, workingDataInitialized: true };
    sqlWorkingData = working;
    state.bundle = display;
    state.ruleIssueBundle = ruleIssueBundle;
    state.ruleIssues = structuredClone(ruleIssueBundle.issues);
    state.protectedRules = display.catalog.protectedRules;
    const discoveredCandidates = normalizeDisplayCandidates(display);
    const sessionId = getSessionId(display);
    state.session = sessionFromSql(working);
    restoreSqlConversations(working.conversations);
    const assessedCandidates = discoveredCandidates.map((candidate) => ({ candidate, assessment: getBaselineAssessment(candidate, getDecision(candidate)) }));
    const evaluatedCount = assessedCandidates.filter(({ assessment }) => assessment).length;
    if (evaluatedCount !== discoveredCandidates.length) {
      throw new Error(`AI assessment bundle is incomplete: ${evaluatedCount} of ${discoveredCandidates.length} candidates are evaluated.`);
    }
    state.assessedCandidates = assessedCandidates.map(({ candidate, assessment }) => ({
      ...candidate,
      assessment,
      category: candidate.sourceType === "upstream"
        ? getUpstreamCategory(candidate)
        : candidate.sourceType === "maintainer"
          ? capitalize(candidate.surface)
          : assessment.hostedApplicable
            ? formatHostedCategory(assessment.hostedCategory)
            : formatContractCategory(candidate.sourcePath)
    }));
    await loadAssistanceModelOptions();
          repairNoOpPlanMembership();
          repairOverridePlanMembership();
        for (const candidate of state.assessedCandidates) state.session.ruleBaselines[candidate.key] ||= createOriginalRuleBaseline(candidate);
    state.excludedCandidateCount = assessedCandidates.filter(({ assessment }) => !assessment.hostedApplicable).length;
    refreshEffectiveCandidates();
    localStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
    confirmSavedChanges(state.session.updatedAt);
    state.activeKey = null;
    state.activeProtectedRuleId = null;
    state.assessmentActiveKey = null;
    state.candidatePane = "candidates";
    state.assessmentPane = "assessments";
    renderAll();
    showCandidatePane("candidates");
    showAssessmentPane("assessments");
    await validateCandidateDecorationIcons(iconSprites);
    elements.workspace.classList.remove("icon-paint-pending");
    setWorkbenchLoadState("ready");
    showToast("Saved Workbench loaded");
  } catch (error) {
    renderFatalError(error);
  }
}

async function closeWorkbench() {
  let shutdownConfig;
  try {
    const configResponse = await fetch("/shutdown-config", { cache: "no-store" });
    if (!configResponse.ok) throw new Error(`Workbench shutdown configuration failed with ${configResponse.status}`);
    shutdownConfig = await configResponse.json();
    if (!/^[0-9a-f]{64}$/.test(shutdownConfig?.shutdownToken || "")) {
      throw new Error("Workbench shutdown configuration is invalid");
    }
  } catch (error) {
    showToast(error.message, true);
    return;
  }
  const shutdownToken = shutdownConfig.shutdownToken;
  elements["close-button"].disabled = true;
  try {
    const response = await fetch("/shutdown", {
      method: "POST",
      headers: { "X-Workbench-Shutdown-Token": shutdownToken }
    });
    if (!response.ok) throw new Error(`Shutdown request failed with ${response.status}`);
    document.body.innerHTML = `
      <main class="shutdown-state">
        <div class="shutdown-brand-lockup">
          <svg class="shutdown-brand-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2C3.89543 2 3 2.89543 3 4V6.00469C3 6.53494 2.99231 6.79889 2.91088 7.00209C2.84826 7.15835 2.71576 7.33309 2.2764 7.55276C2.10701 7.63745 2 7.81058 2 7.99997C2 8.18935 2.10699 8.36249 2.27638 8.44719C2.71569 8.66685 2.84809 8.84151 2.91076 8.99819C2.99233 9.20211 3 9.46732 3 10L3 12C3 13.1046 3.89543 14 5 14C5.27614 14 5.5 13.7761 5.5 13.5C5.5 13.2239 5.27614 13 5 13C4.44772 13 4 12.5523 4 12L4.00003 9.94145C4.00033 9.49235 4.00065 9.03033 3.83924 8.6268C3.74212 8.384 3.59654 8.17962 3.40072 8.00002C3.59646 7.82057 3.74199 7.61645 3.83912 7.37408C4.00065 6.971 4.00033 6.51001 4.00003 6.063L4 4C4 3.44772 4.44772 3 5 3C5.27614 3 5.5 2.77614 5.5 2.5C5.5 2.22386 5.27614 2 5 2ZM11 2C12.1046 2 13 2.89543 13 4V6.00469C13 6.53494 13.0077 6.79889 13.0891 7.00209C13.1517 7.15835 13.2842 7.33309 13.7236 7.55276C13.893 7.63745 14 7.81058 14 7.99997C14 8.18935 13.893 8.36249 13.7236 8.44719C13.2843 8.66685 13.1519 8.84151 13.0892 8.99819C13.0077 9.20211 13 9.46732 13 10V12C13 13.1046 12.1046 14 11 14C10.7239 14 10.5 13.7761 10.5 13.5C10.5 13.2239 10.7239 13 11 13C11.5523 13 12 12.5523 12 12L12 9.94145C11.9997 9.49235 11.9994 9.03033 12.1608 8.6268C12.2579 8.384 12.4035 8.17962 12.5993 8.00002C12.4035 7.82057 12.258 7.61645 12.1609 7.37408C11.9993 6.971 11.9997 6.51001 12 6.063L12 4C12 3.44772 11.5523 3 11 3C10.7239 3 10.5 2.77614 10.5 2.5C10.5 2.22386 10.7239 2 11 2Z"/></svg>
          <p class="shutdown-product-name">HOSTED COPILOT RULE MANAGER</p>
        </div>
        <h1>Workbench Closed</h1>
        <p>The local server has stopped. This tab can be closed.</p>
      </main>
    `;
  } catch (error) {
    elements["close-button"].disabled = false;
    showToast(error.message, true);
  }
}

function validateDisplay(display) {
  if (!display || display.schemaVersion !== WORKBENCH_DISPLAY_SCHEMA_VERSION || display.kind !== "hosted-rule-workbench-display" || display.readOnly !== true || !Array.isArray(display.sourceFiles) || display.sourceFiles.length === 0) {
    throw new Error("The Workbench display does not satisfy the read-only display contract.");
  }
  if (!Array.isArray(display.candidates) || !display.catalog || !Array.isArray(display.catalog.rules) || !Array.isArray(display.catalog.protectedRules) || !Array.isArray(display.catalog.protectedRuleFiles)) {
    throw new Error("The Workbench display does not contain candidates and a catalog projection.");
  }
  if (display.candidates.some((candidate) => !Array.isArray(candidate.members) || candidate.members.length === 0
    || candidate.members.some((member) => !member.source || !member.assessment || !member.meaningCoverageRationale || !member.catalogMapping))) {
    throw new Error("The Workbench display contains an invalid contributing-rule projection.");
  }
  if (display.catalog.protectedRuleFiles.some((file) => typeof file.path !== "string" || typeof file.content !== "string" || !file.content || !Array.isArray(file.ruleIds) || file.ruleIds.length === 0)) {
    throw new Error("The Workbench display contains an invalid protected rule file projection.");
  }
  if (!display.guidanceCapacity || !Array.isArray(display.guidanceCapacity.reports)
    || display.guidanceCapacity.reportCount !== display.guidanceCapacity.reports.length
    || display.guidanceCapacity.reportCount < 1
    || new Set(display.guidanceCapacity.reports.map((report) => report.name)).size !== display.guidanceCapacity.reportCount
    || !/^[a-f0-9]{64}$/.test(display.guidanceCapacity.tokenPolicySha256)
    || !Number.isInteger(display.guidanceCapacity.safetyMarginPercent)
    || display.guidanceCapacity.safetyMarginPercent < 0 || display.guidanceCapacity.safetyMarginPercent > 100
    || !Number.isInteger(display.guidanceCapacity.maximumGuidanceTokens) || display.guidanceCapacity.maximumGuidanceTokens < 1) {
    throw new Error("The Workbench display does not contain all guidance capacity reports.");
  }
  if (!display.reconciliation || display.reconciliation.status !== "ready") {
    throw new Error("The Workbench display does not contain reconciliation status.");
  }
}

function validateRuleIssueBundle(bundle) {
  const classifications = new Set(RULE_ISSUE_FILTERS.flatMap((filter) => filter.classifications));
  const wordingStatuses = new Set(["canonical", "selected", "unresolved"]);
  if (!bundle || bundle.schemaVersion !== WORKBENCH_RULE_ISSUES_SCHEMA_VERSION || bundle.kind !== "hosted-rule-workbench-rule-issues" || bundle.readOnly !== true || !Array.isArray(bundle.sourceFiles) || bundle.sourceFiles.length === 0) {
    throw new Error("The Workbench Rule Issues artifact does not satisfy its read-only contract.");
  }
  if (!Array.isArray(bundle.issues) || bundle.issues.some((issue) => !classifications.has(issue.classification)
    || !Array.isArray(issue.rules)
    || !Array.isArray(issue.relationships)
    || typeof issue.assessmentSummary !== "string"
    || issue.assessmentSummary.length < 1
    || issue.assessmentSummary.length > 600
    || !wordingStatuses.has(issue.wording?.status)
    || !["section", "member"].includes(issue.wording?.presentation)
    || (issue.wording.status === "unresolved" ? !issue.wording.reason : !issue.wording.text))) {
    throw new Error("The Workbench Rule Issues artifact does not contain display-ready issues.");
  }
}

function normalizeDisplayCandidates(display) {
  return display.candidates.map((candidate) => {
    const { source, recommendation, reviewState } = candidate;
    const normalizedRecommendation = recommendation
      ? { ...recommendation, retireHostedRuleIds: [...recommendation.retireHostedRuleIds] }
      : null;
    const sourceType = source.lane === "contributor" ? "upstream" : source.lane;
    const targetHostedRuleId = normalizedRecommendation?.targetHostedId || null;
    const proposedHostedRuleId = normalizedRecommendation?.hostedId || "";
    const hostedCategory = normalizedRecommendation?.category
      || candidate.assessment.affectedSurfaces.find((surface) => ["repository", "implementation", "testing", "documentation"].includes(surface))
      || "repository";
    const mappedHostedRuleId = candidate.catalogMapping.hostedRuleId;
    const assessment = {
      ...candidate.assessment,
      status: "evaluated",
      assessmentId: candidate.assessment.id,
      summary: candidate.assessment.sourceMeaning,
      assessmentConfidence: candidate.assessment.confidence,
      sourceContentSha256: source.contentSha256,
      relatedHostedCoverage: normalizedRecommendation.relatedHostedCoverage,
      recommendation: normalizedRecommendation?.action || (reviewState === "excluded" ? "exclude" : "defer"),
      proposedHostedRuleId,
      targetHostedRuleId,
      proposedText: normalizedRecommendation.ruleText,
      hostedCategory,
      guardedTokenDelta: normalizedRecommendation?.guardedTokenDelta || 0
    };
    const members = candidate.members.map((member) => {
      const memberSourceType = member.source.lane === "contributor" ? "upstream" : member.source.lane;
      return {
        source: member.source,
        assessment: member.assessment,
        meaningCoverageRationale: member.meaningCoverageRationale,
        catalogMapping: member.catalogMapping,
        sourceLabel: memberSourceType === "upstream" ? "Contributor guidance" : memberSourceType === "interactive" ? "Interactive rule" : "Maintainer proposal"
      };
    });
    return {
      key: `${source.lane}:${source.id}:${candidate.assessment.id}`,
      id: proposedHostedRuleId || targetHostedRuleId || candidate.assessment.id,
      sourceId: source.id,
      sourceTitle: source.title,
      sourceType,
      sourceLabel: sourceType === "upstream" ? "Contributor guidance" : sourceType === "interactive" ? "Interactive rule" : "Maintainer proposal",
      category: sourceType === "upstream" ? (source.transition === "changed" ? "Changed guidance (drift)" : "Current guidance") : sourceType === "maintainer" ? capitalize(source.surface) : formatContractCategory(source.location),
      title: candidate.assessment.title,
      state: source.transition,
      requiresReview: Boolean(normalizedRecommendation?.needsReview) || members.some((member) => member.assessment.confidence.level !== "high"),
      provenance: source.provenance,
      sourcePath: source.location,
      sourceRationale: source.rationale,
      surface: source.surface,
      revision: source.revision,
      hash: source.contentSha256,
      text: source.text,
      baselineText: source.priorText || null,
      priorDecision: null,
      recommendation: normalizedRecommendation,
      assessment,
      members,
      catalogMapping: candidate.catalogMapping,
      mappedHostedRules: mappedHostedRuleId ? display.catalog.rules.filter((rule) => rule.id === mappedHostedRuleId) : []
    };
  });
}

function getRuleIssues() {
  const issues = [];
  for (const candidate of state.assessedCandidates) {
    const review = state.session.relationshipReviews?.[candidate.key];
    if (!Array.isArray(review?.result?.findings)) continue;
    const subjectId = getEffectiveHostedRuleId(candidate);
    const subject = { id: subjectId, text: review.checkedWording };
    for (const [index, finding] of review.result.findings.entries()) {
      const classification = { conflicts: "contradiction", equivalent: "duplicate", "partial-overlap": "overlap" }[finding.relationship];
      const label = { contradiction: "Contradiction", duplicate: "Duplicate", overlap: "Overlap" }[classification];
      const rules = [subject, { id: finding.relatedRuleId, text: finding.relatedText }].map(rule => {
        const baseline = [...state.bundle.catalog.rules, ...state.bundle.catalog.protectedRules]
          .find(item => item.id === rule.id && item.text === rule.text);
        return {
          id: rule.id, text: rule.text, status: baseline?.status || "proposed", disposition: "review",
          candidateKeys: rule.id === subjectId ? [candidate.key] : state.assessedCandidates.filter(item =>
            getEffectiveHostedRuleId(item) === rule.id && getDecision(item).proposedText === rule.text).map(item => item.key)
        };
      });
      issues.push({
        id: `relationship-review:${review.result.requestId}:${index}`,
        classification, label, title: `${label} Found on Recheck`,
        bannerTitle: label, bannerMessage: finding.rationale, assessmentSummary: finding.rationale,
        blocking: false, rules, ruleIds: rules.map(rule => rule.id),
        protectedRuleIds: rules.filter(rule => rule.status === "protected").map(rule => rule.id),
        candidateKeys: [...new Set(rules.flatMap(rule => rule.candidateKeys))],
        relationships: [{ sourceRuleId: subjectId, relatedRuleId: finding.relatedRuleId, relationship: finding.relationship,
          kind: classification, rationale: finding.rationale, candidateKey: candidate.key }],
        recheck: { candidateKey: candidate.key, requestId: review.result.requestId, finding }
      });
    }
  }
  return issues.concat(state.ruleIssues);
}

function matchesRuleIssueSearch(issue, search) {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  return [issue.title, issue.label, getRuleIssueState(issue).label, issue.bannerTitle, issue.bannerMessage, issue.assessmentSummary, issue.wording?.text, getRuleIssueRecommendation(issue)?.summary, ...issue.ruleIds, ...issue.rules.map((rule) => rule.text)]
    .some((value) => String(value || "").toLowerCase().includes(query));
}

function getFilteredRuleIssues(filterKey = state.ruleIssueFilter, search = state.queries["rule-issues"]) {
  const activeFilter = RULE_ISSUE_FILTERS.find((filter) => filter.key === filterKey);
  return getRuleIssues().filter((issue) => {
    if (!activeFilter?.classifications.includes(issue.classification)) return false;
    if (issue.recheck && issue.id !== state.activeRuleIssueKey && !recheckEditors.get(issue.id)?.buffers.size
      && getRuleIssueState(issue).status === "outside-plan") return false;
    return matchesRuleIssueSearch(issue, search);
  });
}

function getRuleIssueFilterKey(issue) {
  return RULE_ISSUE_FILTERS.find((filter) => filter.classifications.includes(issue.classification))?.key || null;
}

function rememberRuleIssueSelection(issueId, filter = state.ruleIssueFilter, preferredIndex = null) {
  if (!filter || !issueId) return;
  const issues = getFilteredRuleIssues();
  const index = preferredIndex ?? issues.findIndex((issue) => issue.id === issueId);
  state.ruleIssueSelections[filter] = { issueId, preferredIndex: Math.max(0, index) };
}

function rememberResolvedRuleIssue(issue, preferredIndex) {
  const filter = getRuleIssueFilterKey(issue);
  if (!filter) return;
  state.ruleIssueResolutionHistory = state.ruleIssueResolutionHistory.filter((entry) => entry.issueId !== issue.id);
  state.ruleIssueResolutionHistory.push({ issueId: issue.id, filter, preferredIndex });
}

function prepareRuleIssueRestore(candidateKeys) {
  const affectedKeys = new Set(candidateKeys);
  const affectedIssues = getRuleIssues().filter((issue) => getRuleIssueOperations(issue).some((operation) => affectedKeys.has(operation.candidateKey) && isRuleIssueOperationApplied(operation)));
  if (!affectedIssues.length) return;
  const affectedIds = new Set(affectedIssues.map((issue) => issue.id));
  const remembered = [...state.ruleIssueResolutionHistory].reverse().find((entry) => affectedIds.has(entry.issueId));
  const issue = remembered ? affectedIssues.find((item) => item.id === remembered.issueId) : affectedIssues[0];
  const filter = remembered?.filter || getRuleIssueFilterKey(issue);
  const preferredIndex = remembered?.preferredIndex || 0;
  state.ruleIssueFilter = filter;
  state.activeRuleIssueKey = issue.id;
  state.ruleIssueSelections[filter] = { issueId: issue.id, preferredIndex };
}

function formatRuleIssueSummary(issues) {
  const counts = Object.fromEntries(RULE_ISSUE_FILTERS.map((filter) => [filter.key, issues.filter((issue) => filter.classifications.includes(issue.classification)).length]));
  const protectedCount = counts.protected;
  return `Rule Issues: ${protectedCount} Protected, ${formatCountLabel(counts.contradiction, "Contradiction")}, ${formatCountLabel(counts.duplicate, "Duplicate")}, ${formatCountLabel(counts.overlap, "Overlap")}`;
}

function getValidationProblems() {
  if (!state.session) return [];
  return getPlanCandidates().filter((candidate) => !getPlanReadiness(candidate).ready)
    .map((candidate) => ({ kind: "warning", candidateKey: candidate.key }));
}

function renderValidationIssues() {
  const problems = getValidationProblems();
  const errors = problems.filter((problem) => problem.kind === "error").length;
  const warnings = problems.filter((problem) => problem.kind === "warning").length;
  const tooltip = errors || warnings
    ? `Validation Issues: ${formatCountLabel(errors, "Error")}, ${formatCountLabel(warnings, "Warning")}`
    : "No Problems";
  workbenchStatusBar.update("validationIssues", {
    tooltip,
    ariaLabel: tooltip === "No Problems" ? "Validation Issues: No Problems" : tooltip,
    segments: {
      errors: { text: formatNumber(errors), kind: errors ? "error" : "standard" },
      warnings: { text: formatNumber(warnings), kind: warnings ? "warning" : "standard" }
    }
  });
}

function getRuleIssueTabPages(tabs, availableWidth) {
  const pages = [];
  let page = [];
  let pageWidth = 0;
  tabs.forEach((tab, index) => {
    const tabWidth = tab.getBoundingClientRect().width + Number.parseFloat(getComputedStyle(tab).marginRight || "0");
    if (page.length && pageWidth + tabWidth > availableWidth) {
      pages.push(page);
      page = [];
      pageWidth = 0;
    }
    page.push(index);
    pageWidth += tabWidth;
  });
  if (page.length) pages.push(page);
  if (pages.length > 1) {
    for (let index = page[0] - 1; index >= 0; index -= 1) {
      const tabWidth = tabs[index].getBoundingClientRect().width + Number.parseFloat(getComputedStyle(tabs[index]).marginRight || "0");
      if (pageWidth + tabWidth > availableWidth) break;
      page.unshift(index);
      pageWidth += tabWidth;
    }
  }
  return pages;
}

function renderRuleIssueTabPagination(revealSelected = false) {
  const pager = elements["rule-issue-tab-pager"];
  const viewport = elements["rule-issue-tab-viewport"];
  const previous = elements["rule-issues-previous"];
  const next = elements["rule-issues-next"];
  const tabs = [...elements["rule-issues-filters"].querySelectorAll('[role="tab"]')];
  tabs.forEach((tab) => tab.classList.remove("rule-issue-tab-page-hidden"));
  pager.classList.remove("paging");
  previous.hidden = true;
  next.hidden = true;
  previous.disabled = true;
  next.disabled = true;
  previous.tabIndex = -1;
  next.tabIndex = -1;
  if (!tabs.length) return;

  const totalWidth = tabs.reduce((total, tab) => total + tab.getBoundingClientRect().width + Number.parseFloat(getComputedStyle(tab).marginRight || "0"), 0);
  if (totalWidth <= pager.clientWidth + 0.5) {
    state.ruleIssueTabPage = 0;
    return;
  }

  pager.classList.add("paging");
  previous.hidden = false;
  next.hidden = false;
  const pages = getRuleIssueTabPages(tabs, viewport.clientWidth);
  if (revealSelected) {
    const selectedPage = pages.findIndex((page) => page.some((index) => tabs[index].getAttribute("aria-selected") === "true"));
    state.ruleIssueTabPage = selectedPage >= 0 ? selectedPage : 0;
  }
  state.ruleIssueTabPage = Math.max(0, Math.min(state.ruleIssueTabPage, pages.length - 1));
  const visibleTabs = new Set(pages[state.ruleIssueTabPage]);
  tabs.forEach((tab, index) => tab.classList.toggle("rule-issue-tab-page-hidden", !visibleTabs.has(index)));
  previous.disabled = state.ruleIssueTabPage === 0;
  next.disabled = state.ruleIssueTabPage === pages.length - 1;
  previous.tabIndex = previous.disabled ? -1 : 0;
  next.tabIndex = next.disabled ? -1 : 0;
}

function scheduleRuleIssueTabPagination(revealSelected = false) {
  cancelAnimationFrame(ruleIssueTabPaginationFrame);
  ruleIssueTabPaginationFrame = requestAnimationFrame(() => renderRuleIssueTabPagination(revealSelected));
}

function changeRuleIssueTabPage(direction) {
  state.ruleIssueTabPage += direction;
  renderRuleIssueTabPagination();
}

const renderedRuleIssueMarkup = new WeakMap();

function syncRuleIssueMarkup(target, markup, keyAttribute = null) {
  if (renderedRuleIssueMarkup.get(target) === markup) return false;
  const template = document.createElement("template");
  template.innerHTML = markup;
  if (keyAttribute) {
    const existing = new Map([...target.children].map((child) => [child.getAttribute(keyAttribute), child]));
    [...template.content.children].forEach((source, index) => {
      const key = source.getAttribute(keyAttribute);
      const current = existing.get(key);
      const node = current && current.tagName === source.tagName ? current : source;
      const itemMarkup = source.outerHTML;
      if (node === current && renderedRuleIssueMarkup.get(node) !== itemMarkup) WorkbenchHierarchicalView.patchNode(node, source, false);
      if (target.children[index] !== node) target.insertBefore(node, target.children[index] || null);
      renderedRuleIssueMarkup.set(node, itemMarkup);
      if (node === current) existing.delete(key);
    });
    existing.forEach((node) => node.remove());
  } else {
    const source = target.cloneNode(false);
    source.appendChild(template.content);
    WorkbenchHierarchicalView.patchNode(target, source, false);
  }
  renderedRuleIssueMarkup.set(target, markup);
  return true;
}

function renderRuleIssueFilters() {
  const issues = getRuleIssues();
  const projection = getProjectedRuleCatalog();
  const statuses = new Map(issues.map(issue => [issue.id, getRuleIssueState(issue, projection).status]));
  const counts = Object.fromEntries(RULE_ISSUE_FILTERS.map(filter => [filter.key, issues.filter(issue =>
    filter.classifications.includes(issue.classification) && ["unresolved", "needs-review"].includes(statuses.get(issue.id))).length]));
  const visibleFilters = RULE_ISSUE_FILTERS.filter(filter => issues.some(issue => filter.classifications.includes(issue.classification)
    && (statuses.get(issue.id) !== "outside-plan" || issue.id === state.activeRuleIssueKey || recheckEditors.get(issue.id)?.buffers.size)));
  if (!visibleFilters.some((filter) => filter.key === state.ruleIssueFilter)) {
    state.ruleIssueFilter = visibleFilters[0]?.key || RULE_ISSUE_FILTERS[0].key;
  }
  const markup = visibleFilters.map((filter) => `
    <button class="candidate-pane-tab clickable ${state.ruleIssueFilter === filter.key ? "active" : ""}" type="button" role="tab" data-rule-issue-filter="${filter.key}" aria-selected="${state.ruleIssueFilter === filter.key}">${escapeHtml(filter.label)} <span class="ui-badge count-badge count-badge--compact count-badge--warning">${formatNumber(counts[filter.key])}</span></button>
  `).join("");
  if (syncRuleIssueMarkup(elements["rule-issues-filters"], markup, "data-rule-issue-filter")) renderRuleIssueTabPagination(true);
}

function renderRuleReferences(value, ruleIds, referenceClass = "rule-reference") {
  const text = String(value || "");
  const references = [...new Set(ruleIds)].filter(Boolean).sort((left, right) => right.length - left.length);
  let offset = 0;
  let output = "";
  while (offset < text.length) {
    let match = null;
    let matchIndex = -1;
    references.forEach((reference) => {
      const index = text.indexOf(reference, offset);
      if (index < 0 || (matchIndex >= 0 && index > matchIndex)) return;
      if (index === matchIndex && match && reference.length <= match.length) return;
      match = reference;
      matchIndex = index;
    });
    if (!match) break;
    output += escapeHtml(text.slice(offset, matchIndex));
    output += `<span class="${escapeHtml(referenceClass)}">${escapeHtml(match)}</span>`;
    offset = matchIndex + match.length;
  }
  return `${output}${escapeHtml(text.slice(offset))}`;
}

function renderRuleIssueIds(ruleIds) {
  return ruleIds.map((id) => `<span class="rule-reference">${escapeHtml(id)}</span>`).join('<span class="rule-issue-id-separator" aria-hidden="true">·</span>');
}

function getRuleIssueOperations(issue) {
  return issue.recheck ? [] : getRuleIssueRecommendation(issue).operations;
}

function getRuleIssueRecommendation(issue) {
  if (issue.recheck) return null;
  const recommendation = issue.recommendedMaintainerAction;
  const isExcluded = key => {
    const candidate = state.assessedCandidates.find(item => item.key === key);
    return candidate && !getEffectiveHostedApplicability(candidate);
  };
  const excludedRuleIds = [...new Set([
    ...issue.rules.filter(rule => rule.disposition !== "exclude" && rule.candidateKeys.some(isExcluded)).map(rule => rule.id),
    ...recommendation.operations.filter(operation => (operation.action !== "exclude" || operation.retireHostedRuleIds.length)
      && isExcluded(operation.candidateKey)).map(operation => operation.ruleId)
  ])];
  if (!excludedRuleIds.length) return recommendation;
  return {
    excludedRuleIds,
    operations: [],
    summary: `The saved recommendation conflicts with the assessment exclusion for ${excludedRuleIds.join(", ")}. No part of this recommendation can be applied. Review the exclusion in Assessment Results.`
  };
}

function getRuleIssueAncillaryRetirements(operation) {
  return [...operation.retireHostedRuleIds].filter((ruleId) => ruleId !== operation.ruleId).sort();
}

function isRuleIssueOperationApplied(operation) {
  const candidate = state.assessedCandidates.find((item) => item.key === operation.candidateKey);
  if (!candidate) return false;
  const decision = getDecision(candidate);
  return decision.inPlan
    && decision.action === operation.action
    && decision.proposedText === operation.proposedText
    && JSON.stringify([...decision.retireHostedRuleIds].sort()) === JSON.stringify(getRuleIssueAncillaryRetirements(operation));
}

function getRuleIssueOperationStates(issue) {
  return new Map(getRuleIssueOperations(issue).map((operation) => [operation.candidateKey, {
    operation,
    applied: isRuleIssueOperationApplied(operation)
  }]));
}

function getPendingRuleIssueOperations(issue) {
  return [...getRuleIssueOperationStates(issue).values()].filter((entry) => !entry.applied).map((entry) => entry.operation);
}

function getVisibleRuleIssueRules(issue) {
  return issue.rules;
}

function isRuleIssueRecommendationStaged(issue) {
  const operationStates = [...getRuleIssueOperationStates(issue).values()];
  return operationStates.length > 0 && operationStates.every((entry) => entry.applied);
}

function getCurrentRelationshipReview(candidate) {
  const review = state.session.relationshipReviews?.[candidate.key];
  return review?.status === "current"
    && review.snapshot === getRelationshipReviewSnapshot(candidate, getDecision(candidate).proposedText)
    && Array.isArray(review.result?.comparisonRules) && Array.isArray(review.result?.findings) ? review : null;
}

function getRelationshipPairReview(first, second) {
  let covered = false;
  const findings = [];
  for (const candidate of state.assessedCandidates) {
    const review = getCurrentRelationshipReview(candidate);
    if (!review) continue;
    const subjectId = getEffectiveHostedRuleId(candidate);
    const subject = subjectId === first.id ? first : subjectId === second.id ? second : null;
    if (!subject || getDecision(candidate).proposedText !== subject.text) continue;
    const related = subject === first ? second : first;
    if (![subject, related].every(rule => review.result.comparisonRules.some(item => item.id === rule.id && item.text === rule.text))) continue;
    covered = true;
    findings.push(...review.result.findings.filter(finding => finding.ruleId === subject.id
      && finding.relatedRuleId === related.id && finding.relatedText === related.text));
  }
  return { covered, findings };
}

function getRuleIssuePairs(issue, projection = getProjectedRuleCatalog()) {
  const rules = issue.rules.filter(rule => {
    if (!projection.rules.has(rule.id)) return false;
    return rule.status !== "proposed" || rule.candidateKeys.some(key => {
      const candidate = state.assessedCandidates.find(item => item.key === key);
      return candidate && getDecision(candidate).inPlan;
    });
  }).map(rule => projection.rules.get(rule.id));
  return issue.relationships.flatMap(pair => {
    const first = rules.find(rule => rule.id === pair.sourceRuleId);
    const second = rules.find(rule => rule.id === pair.relatedRuleId);
    return first && second ? [[first, second, pair]] : [];
  });
}

function isRuleIssueSupersededByReview(issue, projection = getProjectedRuleCatalog()) {
  if (issue.blocking || issue.classification === "protected-integrity" || !issue.relationships?.length) return false;
  const pairs = getRuleIssuePairs(issue, projection);
  return pairs.length > 0 && pairs.every(([first, second, pair]) => {
    const review = getRelationshipPairReview(first, second);
    const sameWording = [first, second].every(rule => issue.rules.some(original => original.id === rule.id && original.text === rule.text));
    return review.covered && (!sameWording || !review.findings.some(finding =>
      pair.relationship === finding.relationship && !isAcceptedOverlap(finding)));
  });
}

function isAcceptedOverlap(finding) {
  return finding.relationship === "partial-overlap" && typeof finding.keepBoth?.note === "string";
}

function canKeepRecheckWording(issue, issueState) {
  return issueState.status === "unresolved" && issue.recheck.finding.relationship === "partial-overlap" && !issue.protectedRuleIds.length;
}

function getRecheckIssueState(issue, projection) {
  const { candidateKey, finding } = issue.recheck;
  const candidate = state.assessedCandidates.find(item => item.key === candidateKey);
  const needsCheck = { status: "needs-review", label: "Recheck Required" };
  const outside = { status: "outside-plan", label: "Outside Plan" };
  if (issue.ruleIds.some(id => projection.ambiguousIds.has(id))) return needsCheck;
  const [subject, related] = issue.rules.map(rule => projection.rules.get(rule.id));
  if (!subject || !related) return outside;
  if (!getDecision(candidate).inPlan && subject.text !== issue.rules[0].text) return outside;
  if (related.text !== finding.relatedText && state.session.relationshipReviews[candidateKey].result.comparisonRules
    .some(rule => rule.id === related.id && rule.text === related.text)) return outside;
  const current = getCurrentRelationshipReview(candidate);
  if (!current || activeRelationshipReviews.has(candidateKey)) return needsCheck;
  if (subject.text !== issue.rules[0].text) return getDecision(candidate).inPlan ? needsCheck : outside;
  if (related.text !== finding.relatedText) {
    return getRelationshipPairReview(subject, related).covered ? outside : needsCheck;
  }
  if (isAcceptedOverlap(finding)) return { status: "resolved", label: "Resolved" };
  return { status: "unresolved", label: "Needs Review" };
}

function getProjectedRuleCatalog() {
  const rules = new Map([...state.bundle.catalog.rules.filter(rule => rule.status === "active"), ...state.bundle.catalog.protectedRules]
    .map(rule => [rule.id, { id: rule.id, text: rule.text, status: rule.status }]));
  const mutatedIds = new Set();
  const ambiguousIds = new Set();
  const mutate = (id, text) => {
    if (mutatedIds.has(id)) ambiguousIds.add(id);
    mutatedIds.add(id);
    if (text === null) rules.delete(id);
    else rules.set(id, { id, text, status: "active" });
  };
  for (const candidate of getPlanCandidates()) {
    const decision = getDecision(candidate);
    const id = getEffectiveHostedRuleId(candidate);
    if (decision.action === "retire") mutate(id, null);
    else if (["add", "update", "restore"].includes(decision.action)) mutate(id, decision.proposedText);
    for (const rule of getAncillaryRetirementRules(decision)) mutate(rule.id, null);
  }
  return { rules, ambiguousIds };
}

function getRuleIssueState(issue, projection = getProjectedRuleCatalog()) {
  if (issue.blocking || issue.classification === "protected-integrity") return { status: "unresolved", label: issue.label };
  if (issue.recheck) return getRecheckIssueState(issue, projection);
  if (issue.relationships?.length) {
    const pairs = getRuleIssuePairs(issue, projection);
    if (!pairs.length) {
      const pendingProposals = new Set(issue.rules.filter(rule => rule.status === "proposed" && rule.candidateKeys.some(key => {
        const candidate = state.assessedCandidates.find(item => item.key === key);
        if (!candidate || getDecision(candidate).inPlan) return false;
        const saved = state.session.decisions[key];
        return !(saved?.sourceHash === candidate.hash && ["exclude", "defer"].includes(saved.action)
          && hasRequiredRationale(saved.rationale));
      })).map(rule => rule.id));
      const present = id => pendingProposals.has(id) || projection.rules.has(id);
      const pendingConflict = issue.relationships.some(pair => present(pair.sourceRuleId) && present(pair.relatedRuleId)
        && (pendingProposals.has(pair.sourceRuleId) || pendingProposals.has(pair.relatedRuleId)));
      return pendingConflict ? { status: "unresolved", label: issue.label } : { status: "resolved", label: "Resolved" };
    }
    if (issue.ruleIds.some(id => projection.ambiguousIds.has(id))) return { status: "needs-review", label: "Needs Review" };
    if (isRuleIssueSupersededByReview(issue, projection)) return { status: "resolved", label: "Resolved" };
    const unchangedConflict = pairs.some(([first, second, pair]) => {
      if (![first, second].every(rule => issue.rules.some(original => original.id === rule.id && original.text === rule.text))) return false;
      const review = getRelationshipPairReview(first, second);
      return !review.covered || review.findings.some(finding => finding.relationship === pair.relationship && !isAcceptedOverlap(finding));
    });
    if (unchangedConflict) return { status: "unresolved", label: issue.label };
    return { status: "needs-review", label: "Needs Review" };
  }
  const explicit = issue.candidateKeys.some(key => {
    const candidate = state.assessedCandidates.find(item => item.key === key);
    if (!candidate) return false;
    const decision = getDecision(candidate);
    const saved = state.session.decisions[key];
    const declinedProposal = saved?.sourceHash === candidate.hash && ["exclude", "defer"].includes(saved.action)
      && hasRequiredRationale(saved.rationale) && issue.rules.some(rule => rule.status === "proposed" && rule.candidateKeys.includes(key));
    return decision.inPlan && (isPromotionAction(decision.action) || decision.retireHostedRuleIds.length > 0)
      || declinedProposal;
  });
  if (!explicit) return { status: "unresolved", label: issue.label };
  if (issue.ruleIds.some(id => projection.ambiguousIds.has(id))) return { status: "needs-review", label: "Needs Review" };
  return isRuleIssueRecommendationStaged(issue) ? { status: "resolved", label: "Resolved" } : { status: "unresolved", label: issue.label };
}

function getOpenRuleIssues() {
  const projection = getProjectedRuleCatalog();
  return getRuleIssues().filter(issue => ["unresolved", "needs-review"].includes(getRuleIssueState(issue, projection).status));
}

function getCandidateOpenRuleIssues(candidate) {
  const projection = getProjectedRuleCatalog();
  const ruleId = getEffectiveHostedRuleId(candidate);
  return getOpenRuleIssues().filter(issue => {
    if (!issue.candidateKeys.includes(candidate.key)) return false;
    if (!issue.relationships?.length) return true;
    if (issue.recheck) return issue.ruleIds.includes(ruleId);
    return getRuleIssuePairs(issue, projection).some(([first, second, relationship]) => {
      const ruleIds = [first.id, second.id];
      if (!ruleIds.includes(ruleId)) return false;
      return getRuleIssueState({
        ...issue,
        ruleIds,
        relationships: [relationship],
        rules: issue.rules.filter(rule => ruleIds.includes(rule.id))
      }, projection).status !== "resolved";
    });
  });
}

function getProjectedCatalogIssues() {
  const projection = getProjectedRuleCatalog();
  return getOpenRuleIssues().filter(issue => {
    if (issue.blocking || issue.classification === "protected-integrity" || issue.recheck) return true;
    if (issue.relationships?.length) {
      return getRuleIssuePairs(issue, projection).length > 0;
    }
    return issue.ruleIds.some(id => projection.rules.has(id));
  });
}

function renderRuleIssuePlanAction(issue) {
  const operations = getRuleIssueOperations(issue);
  const pendingOperations = getPendingRuleIssueOperations(issue);
  const candidates = pendingOperations.map((operation) => state.assessedCandidates.find((candidate) => candidate.key === operation.candidateKey));
  const staged = isRuleIssueRecommendationStaged(issue);
  const partiallyStaged = !staged && pendingOperations.length < operations.length;
  const checking = activeRuleIssueRecommendations.has(issue.id);
  const identity = getValidatedCodeOwnerIdentity();
  const unavailableReason = checking
    ? "Recommended actions are being applied."
    : issue.blocking
    ? "Protected integrity issues must be resolved in the protected source files."
    : !operations.length || candidates.some((candidate) => !candidate)
      ? "The supplied maintainer operations cannot be mapped to current candidates."
    : globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.";
  const disabled = checking || staged || issue.blocking || !operations.length || candidates.some((candidate) => !candidate) || !identity;
  const tooltip = disabled && !staged ? ` data-workbench-tooltip="${escapeHtml(unavailableReason)}"` : "";
  const label = checking ? "Applying Recommended Actions" : staged ? "Recommended Actions Applied" : partiallyStaged ? `Apply ${formatCountLabel(pendingOperations.length, "Remaining Action")}` : "Apply Recommended Actions";
  return `<div class="rule-recommendation-actions"><button class="button primary rule-issue-plan-action ${disabled ? "" : "clickable"}" type="button" data-rule-issue-plan="${escapeHtml(issue.id)}" ${disabled ? "disabled" : ""}${tooltip}>${icon(staged ? "pass-filled" : "new-session")}<span class="button-label">${label}</span></button></div>`;
}

async function stageRuleIssueRecommendation(issue) {
  const recommendation = getRuleIssueRecommendation(issue);
  if (recommendation?.excludedRuleIds) {
    const ids = recommendation.excludedRuleIds.join(", ");
    showToast(`The Workbench could not apply the recommended actions because the assessment excludes ${ids}. Your Promotion Plan has not changed. To review the exclusion, open Assessment Results and select ${ids}.`,
      true, [...recommendation.excludedRuleIds, "Assessment Results"]);
    return;
  }
  const identity = getValidatedCodeOwnerIdentity();
  if (!identity) {
    showToast(globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.", true);
    return;
  }
  const operations = getPendingRuleIssueOperations(issue);
  if (issue.blocking || !operations.length) {
    showToast(issue.blocking ? "Resolve protected integrity in the protected source files." : "The artifact does not contain maintainer operations for this issue.", true);
    return;
  }
  const candidateOperations = operations.map((operation) => {
    const candidate = state.assessedCandidates.find((item) => item.key === operation.candidateKey);
    if (!candidate) throw new Error(`Rule Issues operation references an unknown candidate: ${operation.candidateKey}`);
    return { candidate, operation };
  });
  activeRuleIssueRecommendations.add(issue.id);
  if (state.activeRuleIssueKey === issue.id) renderRuleIssueDetail(issue);
  try {
    const editorIsSaved = () => {
      const active = getActiveCandidate();
      const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
      return !editor || !active || editor.value === getDecision(active).proposedText;
    };
    if (!editorIsSaved()) throw new Error("Save the current wording before applying recommended actions.");
    const before = JSON.stringify(state.session);
    const assertCurrent = () => {
      if (JSON.stringify(state.session) !== before || !editorIsSaved()
        || getValidatedCodeOwnerIdentity()?.login !== identity.login) {
        throw new Error("The draft or maintainer identity changed. Review and apply the recommendation again.");
      }
    };
    const updatedAt = toUtcTimestamp();
    const rationale = issue.recommendedMaintainerAction.summary.slice(0, DECISION_RATIONALE_MAX_LENGTH);
    const visibleIssues = getFilteredRuleIssues();
    const resolvedIndex = Math.max(0, visibleIssues.findIndex((item) => item.id === issue.id));
    const nextSession = structuredClone(state.session);
    candidateOperations.forEach(({ candidate, operation }) => {
      const { assessment, ...decision } = getDecision(candidate);
      removeCandidateFromBulkOperations(candidate.key, nextSession);
      nextSession.decisions[candidate.key] = {
        ...decision,
        action: operation.action,
        rationale,
        proposedText: operation.proposedText,
        retireHostedRuleIds: getRuleIssueAncillaryRetirements(operation),
        ...createPlanMembership("manual"),
        sourceHash: candidate.hash,
        updatedAt
      };
    });
    nextSession.updatedAt = updatedAt;
    assertCurrent();
    await persistSession(nextSession, assertCurrent, {
      operation: "save-resolution", candidateKeys: candidateOperations.map(({ candidate }) => candidate.key)
    });
    state.session = nextSession;
    if (isRuleIssueRecommendationStaged(issue)) {
      rememberResolvedRuleIssue(issue, resolvedIndex);
    }
    syncCandidateTreeRows();
    renderBulkActions();
    renderDecisionOutputs();
    renderAssessment();
    showToast(`${formatCountLabel(operations.length, "Resolution")} added to the promotion plan.`);
  }
  catch (error) {
    showToast(`Recommended actions were not applied: ${error.message}`, true);
  }
  finally {
    activeRuleIssueRecommendations.delete(issue.id);
    renderRuleIssues();
  }
}

async function handleRuleIssueDetailClick(event) {
  const action = event.target.closest("[data-recheck-action]");
  if (action) {
    await handleRecheckAction(action);
    return;
  }
  const open = event.target.closest("[data-rule-issue-open]");
  if (open) {
    const issue = getRuleIssues().find(item => item.id === open.dataset.ruleIssueOpen);
    if (!issue) return;
    state.ruleIssueFilter = getRuleIssueFilterKey(issue);
    state.activeRuleIssueKey = issue.id;
    if (!matchesRuleIssueSearch(issue, state.queries["rule-issues"])) state.queries["rule-issues"] = "";
    switchView("catalog");
    setWorkspaceTab("rule-issues");
    return;
  }
  const copy = event.target.closest("[data-copy-consolidated-wording]");
  if (copy) {
    const issue = getRuleIssues().find(item => item.id === copy.dataset.copyConsolidatedWording);
    await copyConsolidatedWording(issue?.wording?.text);
    return;
  }
  const resolution = event.target.closest("[data-rule-issue-resolve]");
  if (resolution) {
    const issue = getRuleIssues().find((item) => item.id === resolution.dataset.ruleIssueResolve);
    const rule = issue?.rules.find((item) => item.id === resolution.dataset.ruleIssueRule);
    if (rule) openRuleIssueResolutionDialog(issue, rule, resolution);
    return;
  }
  const dismiss = event.target.closest("[data-dismiss-rule-issue-banner]");
  if (dismiss) {
    state.dismissedRuleIssueBannerKeys.add(dismiss.dataset.dismissRuleIssueBanner);
    dismiss.closest(".rule-issue-banner")?.remove();
    return;
  }
  const planAction = event.target.closest("[data-rule-issue-plan]");
  if (!planAction) return;
  const issue = getRuleIssues().find((item) => item.id === planAction.dataset.ruleIssuePlan);
  if (issue) await stageRuleIssueRecommendation(issue);
}

function renderRuleIssueRule(rule, issue, resolutionControls = true, recommendation = getRuleIssueRecommendation(issue)) {
  const isProtected = rule.status === "protected" || state.protectedRules.some((item) => item.id === rule.id);
  const operation = recommendation.operations.find((item) => item.ruleId === rule.id);
  let disposition = rule.disposition;
  if (recommendation.excludedRuleIds) {
    if (recommendation.excludedRuleIds.includes(rule.id)) disposition = "exclude";
    else if (!["keep", "exclude"].includes(disposition)) disposition = "review";
  }
  const candidateKeys = operation ? [operation.candidateKey] : rule.candidateKeys;
  const candidate = state.assessedCandidates.find(item => candidateKeys.includes(item.key));
  const saved = candidate && state.session.decisions[candidate.key];
  const action = candidate && saved?.sourceHash === candidate.hash ? getDecision(candidate).action
    : operation?.action || ({ promote: "add", replace: "update", retire: "retire", exclude: "exclude", defer: "defer" })[disposition];
  const actionBadge = isProtected
    ? `<span class="ui-badge status-capsule recommendation-badge immutable"><span>Immutable</span></span>`
    : action
      ? `<span class="ui-badge status-capsule decision-badge ${escapeHtml(action)}"><span>${escapeHtml(formatRecommendation(action))}</span></span>`
      : `<span class="ui-badge status-capsule decision-badge ${disposition === "keep" ? "no-change" : "defer"}"><span>${escapeHtml(capitalize(disposition))}</span></span>`;
  return renderRuleTextPanel({
    id: `rule-issue-${issue.id}-${rule.id}`,
    title: rule.id,
    titleClassName: "rule-reference",
    text: rule.text,
    ruleIds: issue.ruleIds,
    statusMarkup: `<span class="ui-badge status-capsule catalog-status ${isProtected ? "protected" : escapeHtml(rule.status)}"><span>${isProtected ? "Protected" : escapeHtml(capitalize(rule.status))}</span></span>${actionBadge}`,
    accent: ({ keep: "success", promote: "success", retire: "danger", replace: "danger", exclude: "danger" })[disposition] || "none",
    disabled: isProtected,
    className: isProtected ? "protected-reference" : "",
    sectionLabel: isProtected ? `Protected rule ${rule.id}` : "",
    bodyLabel: isProtected ? "Protected rule text, read only" : "",
    headerAction: resolutionControls && !isProtected ? {
      icon: "open-in-window",
      label: `Resolve ${rule.id}`,
      tooltip: "Resolve rule",
      attributes: { "data-rule-issue-resolve": issue.id, "data-rule-issue-rule": rule.id }
    } : null
  });
}

async function copyConsolidatedWording(text) {
  if (typeof text !== "string" || !text.trim()) {
    showToast("Nothing to copy.");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast("Consolidated wording copied.");
  } catch {
    showToast("Copy failed.", true);
  }
}

function renderRuleIssueWording(wording, ruleIds, issueId = "") {
  const unresolved = wording.status === "unresolved";
  const text = unresolved ? wording.reason : wording.text;
  const copy = !unresolved && issueId && typeof wording.text === "string" && wording.text.trim()
    ? `<button type="button" class="consolidated-wording-copy" data-copy-consolidated-wording="${escapeHtml(issueId)}" aria-label="Copy Consolidated Wording" data-workbench-tooltip="Copy Consolidated Wording">${icon("copy")}</button>` : "";
  return `<section class="rule-issue-suggestion ${unresolved ? "rule-issue-wording-unresolved" : ""}"><div class="consolidated-wording-heading">${icon("edit")}<h3>${escapeHtml(wording.label.trim().replace(/:+$/, ""))}:</h3>${copy}</div><p>${renderRuleReferences(text, ruleIds)}</p></section>`;
}

function renderRationaleField({ id, label, value = "", maxLength = DECISION_RATIONALE_MAX_LENGTH, disabled = false, readOnly = false, placeholder = "", actionsMarkup = "", className = "", textareaAttributes = {}, showCounter = true }) {
  const attributes = Object.entries(textareaAttributes).map(([name, attributeValue]) => `${name}="${escapeHtml(attributeValue)}"`).join(" ");
  return `<div class="rationale-field ${escapeHtml(className)}"><div class="rationale-heading"><label class="control-subtitle" id="${escapeHtml(id)}-label" for="${escapeHtml(id)}">${escapeHtml(label)}</label>${actionsMarkup}</div><textarea class="evidence-box scroll-surface" id="${escapeHtml(id)}" maxlength="${maxLength}" aria-labelledby="${escapeHtml(id)}-label" ${showCounter ? `aria-describedby="${escapeHtml(id)}-limit"` : ""} placeholder="${escapeHtml(placeholder)}" ${disabled ? "disabled" : ""} ${readOnly ? "readonly" : ""} ${attributes}>${escapeHtml(value)}</textarea>${showCounter ? `<small class="rationale-limit" id="${escapeHtml(id)}-limit">${value.length} / ${maxLength} characters</small>` : ""}</div>`;
}

function syncRationaleCounter(textarea) {
  const counter = textarea?.closest(".rationale-field")?.querySelector(".rationale-limit");
  if (counter) counter.textContent = `${textarea.value.length} / ${textarea.maxLength} characters`;
}

function hasRequiredRationale(value, maxLength = DECISION_RATIONALE_MAX_LENGTH) {
  return typeof value === "string" && Boolean(value.trim()) && value.length <= maxLength;
}

function createOriginalRuleBaseline(candidate) {
  const defaults = defaultDecision(candidate);
  return {
    sourceHash: candidate.hash,
    catalogContentSha256: state.bundle.catalog.contentSha256,
    action: candidate.assessment?.recommendation || defaults.action,
    proposedText: candidate.recommendation.ruleText || defaults.proposedText,
    rationale: "",
    retireHostedRuleIds: [...defaults.retireHostedRuleIds].sort(),
    implementationModels: [...defaults.implementationModels].sort()
  };
}

function originalRuleBaselinesEqual(left, right) {
  return Boolean(left && right)
    && Object.keys(left).length === Object.keys(right).length
    && ["sourceHash", "catalogContentSha256", "action", "proposedText", "rationale"].every(key => left[key] === right[key])
    && ["retireHostedRuleIds", "implementationModels"].every(key => Array.isArray(left[key]) && Array.isArray(right[key])
      && JSON.stringify([...left[key]].sort()) === JSON.stringify([...right[key]].sort()));
}

function getOriginalRuleBaseline(candidate) {
  const expected = createOriginalRuleBaseline(candidate);
  const saved = state.session.ruleBaselines?.[candidate.key];
  return saved ? originalRuleBaselinesEqual(saved, expected) ? saved : null : expected;
}

function isOriginalRuleRevert(candidate, decision) {
  const baseline = getOriginalRuleBaseline(candidate);
  return Boolean(baseline) && decision.action === baseline.action
    && String(decision.proposedText).replace(/\r\n/g, "\n") === baseline.proposedText.replace(/\r\n/g, "\n")
    && typeof decision.rationale === "string" && decision.rationale.trim() === baseline.rationale.trim()
    && ["retireHostedRuleIds", "implementationModels"].every(key => Array.isArray(decision[key])
      && JSON.stringify([...decision[key]].sort()) === JSON.stringify([...baseline[key]].sort()));
}

function renderRuleTextPanel({ id, title, text, ruleIds = [], statusMarkup = "", choice = null, accent = "none", headerAction = null, disabled = false, className = "", titleClassName = "", sectionLabel = "", bodyLabel = "" }) {
  const actionAttributes = Object.entries(headerAction?.attributes || {}).map(([name, value]) => `${name}="${escapeHtml(value)}"`).join(" ");
  const actionMarkup = headerAction ? `<button class="titlebar-icon rule-text-panel-action clickable" type="button" ${actionAttributes} aria-label="${escapeHtml(headerAction.label)}" data-workbench-tooltip="${escapeHtml(headerAction.tooltip)}">${icon(headerAction.icon)}</button>` : "";
  return `<section class="rule-text-panel rule-issue-rule ${escapeHtml(className)}" data-rule-panel-accent="${escapeHtml(accent)}"${disabled ? " data-rule-panel-disabled" : ""}${sectionLabel ? ` role="group" aria-label="${escapeHtml(sectionLabel)}"` : ""}>
    <h3 class="rule-text-panel-header"><span class="rule-text-panel-title ${escapeHtml(titleClassName)}" id="${escapeHtml(id)}-title">${escapeHtml(title)}</span>${statusMarkup || actionMarkup ? `<span class="rule-text-panel-statuses rule-issue-rule-statuses">${statusMarkup}${actionMarkup}</span>` : ""}</h3>
    ${choice ? `<div class="rule-resolution-wording-choice action-plan-group"><label class="action-option clickable"><input type="radio" name="${escapeHtml(choice.name)}" value="${escapeHtml(choice.value)}" aria-controls="${escapeHtml(id)}-body" ${choice.selected ? "checked" : ""} ${choice.disabled ? "disabled" : ""}><span>${escapeHtml(choice.label)}</span></label></div>` : ""}
    <div class="rule-issue-rule-body scroll-surface" id="${escapeHtml(id)}-body" role="document" ${bodyLabel ? `aria-label="${escapeHtml(bodyLabel)}"` : `aria-labelledby="${escapeHtml(id)}-title"`}><p>${renderRuleReferences(text, ruleIds)}</p></div>
  </section>`;
}

function openRuleIssueResolutionDialog(issue, rule, trigger) {
  if (rule.status === "protected" || state.protectedRules.some((item) => item.id === rule.id)) return;
  const operation = getRuleIssueOperations(issue).find((item) => item.ruleId === rule.id);
  const candidateKeys = operation ? [operation.candidateKey] : rule.candidateKeys;
  const candidate = state.assessedCandidates.find((item) => candidateKeys.includes(item.key));
  if (!candidate) {
    showToast("This rule cannot be mapped to a current candidate.", true);
    return;
  }
  const original = getDecision(candidate);
  const originalBaseline = getOriginalRuleBaseline(candidate);
  const originalText = originalBaseline?.proposedText ?? rule.text;
  const textChanged = String(original.proposedText).replace(/\r\n/g, "\n") !== String(originalText).replace(/\r\n/g, "\n");
  const allowedActions = getAllowedActions(candidate, original.proposedText);
  const availableActions = [...new Set([...allowedActions, ...(originalBaseline ? [originalBaseline.action] : [])])];
  const saved = state.session.decisions[candidate.key];
  const currentRule = state.bundle.catalog.rules.find(item => item.id === rule.id && item.status === "active");
  const opening = {
    action: original.action,
    proposedText: saved?.sourceHash !== candidate.hash && original.action === "no-change" && currentRule
      ? currentRule.text : original.proposedText,
    rationale: original.rationale,
    retireHostedRuleIds: [...original.retireHostedRuleIds],
    implementationModels: [...original.implementationModels],
    wording: textChanged ? "updated" : "original"
  };
  let pending = structuredClone(opening);
  const sessionSnapshot = JSON.stringify(state.session);
  const candidateHash = candidate.hash;
  const identity = getValidatedCodeOwnerIdentity();
  const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  const editorText = editor?.value;
  const activeCandidate = getActiveCandidate();
  if (editor && activeCandidate && editorText !== getDecision(activeCandidate).proposedText) {
    showToast("Save the current wording before resolving a rule issue.", true);
    return;
  }
  const hasChanges = () => pending.action !== opening.action || pending.proposedText !== opening.proposedText || pending.rationale !== opening.rationale || ["retireHostedRuleIds", "implementationModels"].some(key => JSON.stringify([...pending[key]].sort()) !== JSON.stringify([...opening[key]].sort()));
  const isRevert = () => isOriginalRuleRevert(candidate, pending);
  const isNoChange = () => pending.action === "no-change" && pending.retireHostedRuleIds.length === 0;
  const stagesMutation = () => !isRevert() && (isPromotionAction(pending.action) || pending.retireHostedRuleIds.length > 0);
  const needsSave = () => hasChanges() || stagesMutation() !== original.inPlan;
  const actionIsAllowed = () => getAllowedActions(candidate, pending.proposedText).includes(pending.action) || isRevert();
  const rationaleIsValid = () => pending.rationale.length <= DECISION_RATIONALE_MAX_LENGTH
    && (hasRequiredRationale(pending.rationale) || isRevert() || isNoChange());

  const dialog = openWorkbenchDialog({
    name: "rule-resolution",
    title: "Resolve Rule Issue",
    iconMarkup: icon("git-branch-conflicts"),
    trigger,
    closeLabel: "Close resolution",
    bodyHtml: `
      <div class="rule-resolution-meta"><strong class="rule-reference">${escapeHtml(rule.id)}</strong></div>
      <p class="rule-resolution-context">${escapeHtml(issue.title)}</p>
      <div class="rule-resolution-comparison" role="group" aria-label="Rule decision comparison"></div>
      <div class="field-stack rule-resolution-state"><span class="control-subtitle" id="rule-resolution-state-label">Rule Action:</span><div class="control-group action-plan-group"><fieldset class="action-options" aria-labelledby="rule-resolution-state-label">${availableActions.map(action => `<label class="action-option clickable"><input type="radio" name="rule-resolution-action" value="${escapeHtml(action)}"><span>${escapeHtml(formatRecommendation(action))}</span></label>`).join("")}</fieldset></div></div>
      ${renderRationaleField({id:"rule-resolution-rationale", label:"Resolution Rationale:", value:pending.rationale, disabled:issue.blocking, className:"rule-resolution-rationale"})}`,
    actions: [
      { label: "Cancel", variant: "", iconMarkup: icon("close") },
      { label: "Save Resolution", variant: "primary", iconMarkup: icon("save"), attribute: "data-resolution-save", onConfirm: async () => {
        const assertCurrent = () => {
          const current = state.assessedCandidates.find(item => item.key === candidate.key);
          if (issue.blocking || !needsSave() || !rationaleIsValid() || !current || current.hash !== candidateHash
            || JSON.stringify(state.session) !== sessionSnapshot
            || (editor?.isConnected && editor.value !== editorText)
            || state.protectedRules.some(item => item.id === rule.id)
            || ((original.inPlan || stagesMutation()) && (!identity || getValidatedCodeOwnerIdentity()?.login !== identity.login))
            || !actionIsAllowed()) {
            throw new Error("The resolution changed or is not valid. Review the current draft and protected integrity.");
          }
        };
        try {
          assertCurrent();
          const nextSession = structuredClone(state.session);
          const changedOutcome = pending.action !== original.action || pending.proposedText !== original.proposedText;
          const { assessment, ...decision } = original;
          removeCandidateFromBulkOperations(candidate.key, nextSession);
          const updatedAt = toUtcTimestamp();
          nextSession.decisions[candidate.key] = {
            ...decision,
            action: pending.action,
            proposedText: pending.proposedText,
            rationale: pending.rationale,
            retireHostedRuleIds: [...pending.retireHostedRuleIds],
            implementationModels: [...pending.implementationModels],
            ...(stagesMutation() ? createPlanMembership("manual") : createPlanMembership()),
            sourceHash: candidate.hash,
            updatedAt
          };
          nextSession.updatedAt = updatedAt;
          await persistSession(nextSession, assertCurrent, { operation: "save-resolution", candidateKeys: [candidate.key] });
          if (changedOutcome && original.inPlan) prepareRuleIssueRestore([candidate.key]);
          state.session = nextSession;
          syncCandidateTreeRows();
          renderBulkActions();
          renderRuleIssues();
          renderAssessment();
          renderAssessmentResults();
          renderDecisionOutputs();
          showToast("Resolution saved.");
        } catch (error) {
          showToast(`Resolution was not saved: ${error.message}`, true);
        }
      } }
    ]
  });
  if (!dialog) return;
  dialog.append(dialog.querySelector(".modal-dialog-actions"));
  const save = dialog.querySelector("[data-resolution-save]");
  const close = dialog.querySelector("[data-dialog-close]");
  const comparison = dialog.querySelector(".rule-resolution-comparison");
  const rationale = dialog.querySelector("#rule-resolution-rationale");
  const titleActions = document.createElement("div");
  titleActions.className = "rule-resolution-header-actions";
  const resetDialog = document.createElement("button");
  resetDialog.type = "button";
  resetDialog.className = "titlebar-icon clickable";
  resetDialog.setAttribute("data-resolution-dialog-reset", "");
  resetDialog.setAttribute("aria-label", "Reset Dialog");
  resetDialog.setAttribute("data-workbench-tooltip", "Reset Dialog");
  resetDialog.innerHTML = icon("debug-restart-frame");
  const restoreBaseline = document.createElement("button");
  restoreBaseline.type = "button";
  restoreBaseline.className = "titlebar-icon clickable";
  restoreBaseline.setAttribute("data-resolution-reset", "");
  restoreBaseline.setAttribute("aria-label", "Restore Rule to Baseline");
  restoreBaseline.setAttribute("data-workbench-tooltip", "Restore Rule to Baseline");
  restoreBaseline.innerHTML = icon("discard");
  close.before(titleActions);
  titleActions.append(resetDialog, restoreBaseline, close);
  const normalizeText = text => text.replace(/\r\n/g, "\n");
  let displayedLayout;
  const renderPanel = (version, title, decision, active) => {
    const markup = renderRuleTextPanel({
      id: "rule-resolution-" + version,
      title,
      text: decision.proposedText,
      ruleIds: issue.ruleIds,
      className: "rule-resolution-text" + (active ? " wording-selected" : ""),
      titleClassName: "rule-resolution-text-title",
      statusMarkup: '<span class="ui-badge status-capsule decision-badge ' + escapeHtml(decision.action) + '" data-resolution-panel-action data-workbench-tooltip="' + (version === "pending" ? "Pending Resolution Action" : "Assessment Baseline Action") + '"><span>' + escapeHtml(formatRecommendation(decision.action)) + '</span></span>'
    });
    return markup.replace('</section>', '<div class="rule-resolution-decision-summary"><span class="control-subtitle">Resolution Rationale:</span><p class="rule-resolution-decision-rationale" data-resolution-panel-rationale></p><div data-resolution-panel-metadata></div></div></section>');
  };
  const syncPanel = (panel, decision) => {
    const badge = panel.querySelector('[data-resolution-panel-action]');
    const badgeClass = 'ui-badge status-capsule decision-badge ' + decision.action;
    if (badge.className !== badgeClass) badge.className = badgeClass;
    const actionText = formatRecommendation(decision.action);
    if (badge.firstElementChild.textContent !== actionText) badge.firstElementChild.textContent = actionText;
    const rationaleText = decision.rationale || 'None';
    const rationaleValue = panel.querySelector('[data-resolution-panel-rationale]');
    if (rationaleValue.textContent !== rationaleText) rationaleValue.textContent = rationaleText;
    const metadata = panel.querySelector('[data-resolution-panel-metadata]');
    const metadataMarkup = ['retireHostedRuleIds', 'implementationModels'].filter(key => originalBaseline && JSON.stringify([...pending[key]].sort()) !== JSON.stringify([...originalBaseline[key]].sort())).map(key => '<div class="rule-resolution-decision-metadata"><span class="control-subtitle">' + (key === 'retireHostedRuleIds' ? 'Rules to Retire:' : 'Implementation Models:') + '</span><p>' + escapeHtml(decision[key].join(', ') || 'None') + '</p></div>').join('');
    if (metadata.innerHTML !== metadataMarkup) metadata.innerHTML = metadataMarkup;
  };
  const refresh = () => {
    const reverting = isRevert();
    const layout = JSON.stringify([reverting, normalizeText(pending.proposedText)]);
    if (displayedLayout !== layout) {
      displayedLayout = layout;
      comparison.innerHTML = reverting
        ? renderPanel('baseline', 'BASELINE DECISION', originalBaseline, true)
        : renderPanel('pending', 'PENDING RESOLUTION', pending, true) + (originalBaseline ? renderPanel('baseline', 'BASELINE DECISION', originalBaseline, false) : '');
      comparison.querySelector('.wording-selected').setAttribute('aria-current', 'true');
    }
    const baselinePanel = comparison.querySelector('#rule-resolution-baseline-title')?.closest('.rule-text-panel');
    if (baselinePanel) syncPanel(baselinePanel, originalBaseline);
    const pendingPanel = comparison.querySelector('#rule-resolution-pending-title')?.closest('.rule-text-panel');
    if (pendingPanel) syncPanel(pendingPanel, pending);
    const saveDisabled = issue.blocking || !needsSave() || !actionIsAllowed() || !rationaleIsValid() || (stagesMutation() && !identity);
    if (save.disabled !== saveDisabled) save.disabled = saveDisabled;
    const resetDisabled = issue.blocking || Object.keys(opening).every(key => JSON.stringify(pending[key]) === JSON.stringify(opening[key]));
    if (resetDialog.disabled !== resetDisabled) resetDialog.disabled = resetDisabled;
    const baselineDisabled = issue.blocking || !originalBaseline || reverting;
    if (restoreBaseline.disabled !== baselineDisabled) restoreBaseline.disabled = baselineDisabled;
    const allowed = getAllowedActions(candidate, pending.proposedText);
    for (const input of dialog.querySelectorAll('input[name="rule-resolution-action"]')) {
      const checked = input.value === pending.action;
      if (input.checked !== checked) input.checked = checked;
      const disabled = issue.blocking || (!allowed.includes(input.value) && !isOriginalRuleRevert(candidate, {...pending, action: input.value}));
      if (input.disabled !== disabled) input.disabled = disabled;
      const label = input.closest("label");
      if (label.classList.contains("selected") !== checked) label.classList.toggle("selected", checked);
      const hidden = disabled && !issue.blocking;
      if (label.hidden !== hidden) label.hidden = hidden;
    }
    const required = !reverting && !isNoChange();
    if (rationale.required !== required) rationale.required = required;
    const ariaRequired = String(required);
    if (rationale.getAttribute("aria-required") !== ariaRequired) rationale.setAttribute("aria-required", ariaRequired);
    if (rationale.value !== pending.rationale) rationale.value = pending.rationale;
    const counter = rationale.closest(".rationale-field").querySelector(".rationale-limit");
    const counterText = rationale.value.length + " / " + rationale.maxLength + " characters";
    if (counter.textContent !== counterText) syncRationaleCounter(rationale);
  };
  dialog.addEventListener("change", event => {
    if (!event.target.matches('input[name="rule-resolution-action"]')) return;
    pending.action = event.target.value;
    refresh();
  });
  rationale.addEventListener("input", event => {
    pending.rationale = event.target.value;
    refresh();
  });
  resetDialog.addEventListener("click", () => {
    pending = structuredClone(opening);
    refresh();
  });
  restoreBaseline.addEventListener("click", () => {
    if (!originalBaseline) return;
    pending = {...structuredClone(originalBaseline), wording:"original"};
    refresh();
  });
  refresh();
  dialog.querySelector(".modal-dialog-actions button").focus();
  return dialog;
}

function renderRuleIssueResolutionPreview(issue, proposedText) {
  if (issue.wording.status === "unresolved") return renderRuleIssueWording(issue.wording, issue.ruleIds, issue.id);
  const file = createPreviewFile("", "Resolution wording", proposedText.split("\n"), issue.wording.text.split("\n"));
  return `<section class="rule-issue-resolution-preview" aria-label="Resolution wording preview">
    <div class="rule-issue-resolution-preview-heading"><h3>${escapeHtml(issue.wording.label)}</h3><span class="preview-change-summary" aria-label="${file.additions} additions and ${file.deletions} deletions"><b>+${file.additions}</b><i>-${file.deletions}</i></span></div>
    <div class="rule-issue-resolution-columns"><span>Saved Wording</span><span>Recommended Wording</span></div>
    <div class="preview-contextual-diff">${file.rows.map(row => renderPreviewDiffRow({ type: "line", row })).join("")}</div>
  </section>`;
}

function getRecheckWordingOwner(issue, id) {
  if (!issue.ruleIds.includes(id) || issue.protectedRuleIds.includes(id) || state.protectedRules.some(rule => rule.id === id)) return null;
  const owners = state.candidates.filter(candidate => getEffectiveHostedRuleId(candidate) === id
    && (id !== issue.recheck.finding.ruleId || candidate.key === issue.recheck.candidateKey));
  if (owners.length === 1) return owners[0];
  const projectedOwners = owners.filter(candidate => {
    const decision = getDecision(candidate);
    return decision.inPlan && ["add", "update", "restore"].includes(decision.action) && decision.proposedText === issue.recheck.finding.relatedText;
  });
  return projectedOwners.length === 1 ? projectedOwners[0] : null;
}

function renderComparedPassages(issue, showRoles = false) {
  const { finding } = issue.recheck;
  const quotes = issue.ruleIds.map((id, index) => renderRuleTextPanel({
    id: `${showRoles ? "dialog-" : ""}${issue.id}-${index}`, title: id, titleClassName: "rule-reference",
    statusMarkup: showRoles ? `<span class="comparison-role">${index === 0 ? "Checked rule" : "Compared rule"}</span>` : "",
    text: index === 0 ? finding.ruleQuote : finding.relatedQuote, ruleIds: issue.ruleIds
  })).join("");
  return `<div class="rule-issue-comparison" role="group" aria-label="Compared passages">${quotes}</div>`;
}

function renderIssueSection(title, body, className = "") {
  return `<section class="section-block issue-section ${className}"><h3 class="section-label">${escapeHtml(title)}</h3><div class="issue-section-body">${body}</div></section>`;
}

function renderRecheckIssue(issue, issueState, candidateDetails) {
  const { finding } = issue.recheck;
  const evidence = renderIssueSection("Relationship Check:", `<p>${renderRuleReferences(finding.rationale, issue.ruleIds)}</p>${renderComparedPassages(issue)}`);
  if (candidateDetails) return evidence;
  if (issueState.status === "resolved") {
    const note = finding.keepBoth.note;
    return renderIssueSection("How This Issue Was Resolved:", "<p>Kept Both as Written</p>")
      + (note ? renderIssueSection("Decision Note:", `<p class="decision-note">${escapeHtml(note)}</p>`) : "") + evidence;
  }
  const editor = recheckEditors.get(issue.id);
  const pending = Boolean(editor?.pending);
  const keep = canKeepRecheckWording(issue, issueState);
  const button = (action, label, variant, disabled = false, ruleId = "") => `<button type="button" class="button ${variant} neutral clickable" data-recheck-action="${action}"${ruleId ? ` data-rule-id="${escapeHtml(ruleId)}"` : ""}${pending || disabled ? " disabled" : ""}>${escapeHtml(label)}</button>`;
  const tool = (action, glyph, label, disabled = false) => `<button type="button" class="titlebar-icon clickable${action === "save" ? " proposed-rule-save" : ""}" data-recheck-action="${action}" aria-label="${label}" data-workbench-tooltip="${label}"${pending || disabled ? " disabled" : ""}>${icon(glyph)}</button>`;
  let tools = "";
  let content;
  const owner = editor?.ruleId && getRecheckWordingOwner(issue, editor.ruleId);
  if (editor?.view === "wording" && owner && owner.key === editor.candidateKey) {
    const saved = getDecision(owner).proposedText;
    const draft = editor.buffers.get(owner.key);
    const text = draft?.text ?? saved;
    tools = tool("pick", "arrow-left", "Back to rule selection") + tool("undo", "discard", "Undo wording changes", text === saved)
      + tool("save", "save", "Save wording", text === saved || !text.trim());
    content = `<label class="control-subtitle">Full Wording: <strong class="rule-reference">${escapeHtml(editor.ruleId)}</strong>
      <textarea class="evidence-box proposed-rule scroll-surface" data-recheck-wording aria-label="Full wording for ${escapeHtml(editor.ruleId)}"${pending ? " readonly" : ""}>${escapeHtml(text)}</textarea></label>`;
  } else if (editor?.view === "picker") {
    tools = tool("home", "arrow-left", "Back to maintainer decision");
    content = `<p>Select the rule whose full wording you want to edit.</p><div class="rule-recommendation-actions">${issue.ruleIds.map(id => button("edit", id, "primary", !getRecheckWordingOwner(issue, id), id)).join("")}</div>`;
  } else if (editor?.view === "confirm" && keep) {
    tools = tool("home", "arrow-left", "Back to maintainer decision");
    content = `<p>Keep both rules with this wording. This records your decision about the overlap; it does not approve the Plan.</p>
      ${renderRationaleField({ id: "recheck-decision-note", label: "Decision note (optional)", value: editor.note, disabled: pending, textareaAttributes: { "data-recheck-note": "" } })}
      <div class="rule-recommendation-actions">${button("accept", "Confirm Decision", "review", !getValidatedCodeOwnerIdentity())}</div>`;
  } else {
    const message = {
      "outside-plan": "This comparison is outside the current Plan.",
      "needs-review": "This evidence does not establish a current decision. Check the saved wording again.",
      unresolved: keep ? "Keep both rules if the overlap is useful, or edit the wording to distinguish their scopes." : "Review the compared passages and edit the affected wording."
    }[issueState.status];
    content = `<p>${escapeHtml(message)}</p>${isAcceptedOverlap(finding) && finding.keepBoth.note ? `<p>Decision note: ${escapeHtml(finding.keepBoth.note)}</p>` : ""}
      ${keep && !getValidatedCodeOwnerIdentity() ? "<p>A validated Hosted CODEOWNER is required to confirm this decision.</p>" : ""}
      <div class="rule-recommendation-actions">${keep ? button("confirm", "Keep Both as Written", "review", !getValidatedCodeOwnerIdentity()) : ""}${button("pick", "Edit Wording…", "primary", !issue.ruleIds.some(id => getRecheckWordingOwner(issue, id)))}</div>`;
  }
  return `${evidence}<section class="section-block issue-section recheck-decision" data-recheck-issue="${escapeHtml(issue.id)}"><div class="proposed-rule-heading"><h3 class="section-label">Maintainer Decision:</h3>
    <span class="proposed-rule-actions">${tools}</span></div><div class="issue-section-body">${content}</div></section>`;
}

function handleRecheckInput(event) {
  const input = event.target;
  const panel = input.closest("[data-recheck-issue]");
  const editor = panel && recheckEditors.get(panel.dataset.recheckIssue);
  if (!editor || editor.pending) return;
  if (input.matches("[data-recheck-note]")) {
    editor.note = input.value;
    syncRationaleCounter(input);
  } else if (input.matches("[data-recheck-wording]")) {
    const candidate = state.candidates.find(item => item.key === editor.candidateKey);
    const saved = getDecision(candidate).proposedText;
    if (input.value === saved) editor.buffers.delete(candidate.key);
    else editor.buffers.set(candidate.key, { base: editor.buffers.get(candidate.key)?.base ?? saved, text: input.value });
    panel.querySelector('[data-recheck-action="undo"]').disabled = input.value === saved;
    panel.querySelector('[data-recheck-action="save"]').disabled = input.value === saved || !input.value.trim();
  }
}

async function handleRecheckAction(button) {
  const issue = getRuleIssues().find(item => item.id === button.closest("[data-recheck-issue]")?.dataset.recheckIssue);
  if (!issue?.recheck || button.disabled || getRuleIssueState(issue).status === "resolved") return;
  const editor = recheckEditors.get(issue.id) || { view: "home", buffers: new Map(), note: "" };
  recheckEditors.set(issue.id, editor);
  if (editor.pending) return;
  const { candidateKey, requestId, finding } = issue.recheck;
  const action = button.dataset.recheckAction;
  const owner = getRecheckWordingOwner(issue, button.dataset.ruleId || editor.ruleId);
  if (action === "edit" && owner) {
    editor.ruleId = button.dataset.ruleId;
    editor.candidateKey = owner.key;
    editor.view = "wording";
  } else if (action === "undo" && owner && owner.key === editor.candidateKey) {
    editor.buffers.delete(owner.key);
  } else if (action === "save" && owner && owner.key === editor.candidateKey) {
    const draft = editor.buffers.get(owner.key);
    if (!draft?.text.trim()) return;
    const otherEditor = elements["assessment-panel"].querySelector("[data-proposed-candidate-key]");
    if (getDecision(owner).proposedText !== draft.base || (otherEditor?.dataset.proposedCandidateKey === owner.key && otherEditor.value !== draft.base)) {
      showToast("The wording changed in another editor. Review the saved wording before replacing it.", true);
      return;
    }
    editor.pending = true;
    renderRuleIssueDetail(issue);
    try {
      if (await persistProposedRuleText(owner, draft.text)) {
        editor.buffers.delete(owner.key);
        if (otherEditor?.isConnected && otherEditor.dataset.proposedCandidateKey === owner.key && otherEditor.value === draft.base) otherEditor.value = draft.text;
        renderDecisionOutputs();
        showToast("Rule wording saved. No relationship check was run.");
      }
    } finally { editor.pending = false; }
  } else if (action === "accept" || action === "confirm") {
    if (!canKeepRecheckWording(issue, getRuleIssueState(issue)) || !getValidatedCodeOwnerIdentity()) return;
    if (editor.buffers.size) {
      showToast("Save or undo your wording edits before keeping both rules as written.", true);
      return;
    }
    if (action === "confirm") editor.view = "confirm";
    else {
      editor.pending = true;
      renderRuleIssueDetail(issue);
      const next = structuredClone(state.session);
      try {
        await persistSession(next, null, { operation: "accept-overlap", candidateKey, requestId, ruleId: finding.ruleId,
          relatedRuleId: finding.relatedRuleId, relatedText: finding.relatedText, note: editor.note.trim() });
        state.session = next;
        editor.view = "home";
        renderDecisionOutputs();
        showToast("Decision saved: both rules kept as written.");
      } catch {
        // persistSession reports the save failure and retains the unconfirmed note.
      } finally { editor.pending = false; }
    }
  } else if (action === "pick" || action === "home") editor.view = action === "pick" ? "picker" : "home";
  renderRuleIssues();
  const detail = elements["rule-issues-detail"];
  if (state.activeRuleIssueKey === issue.id && action === "edit") detail.querySelector("[data-recheck-wording]")?.focus({ preventScroll: true });
}

function renderRuleIssueContent(issue, { candidateDetails = false, proposedText = null } = {}) {
  const visibleRules = getVisibleRuleIssueRules(issue);
  const issueState = getRuleIssueState(issue);
  const resolved = issueState.status === "resolved";
  const protectedNotice = RULE_ISSUE_FILTERS.find((filter) => filter.key === "protected").classifications.includes(issue.classification)
    ? renderInformationPanel("<p>Protected rules cannot be changed in the Workbench. Edit the protected source file directly in the repository. Relaunch with <code>-Rebuild</code> to refresh the Workbench snapshot and analysis. Rebuilding refreshes assessments and Rule Issues and may require significant processing time.</p>", { iconMarkup: fluentIcon("info-20-regular"), className: "protected-rule-information" })
    : "";
  const ordinaryRelationship = candidateDetails && !issue.blocking && !issue.classification.includes("conflict") && issue.classification !== "contradiction";
  const bannerTitle = resolved ? "Resolved" : issueState.status === "needs-review" ? "Relationships Need Review"
    : ordinaryRelationship ? `Rule Relationship Review / ${formatRuleIssueTitle(issue.classification)}` : formatRuleIssueTitle(issue.bannerTitle);
  const bannerMessage = resolved && issue.recheck ? "The maintainer kept both rules as written."
    : resolved ? "The current Plan addresses this relationship. Catalog validation remains separate."
    : issueState.status === "needs-review" ? "The current draft differs from the original relationship evidence. Check the current projected catalog."
    : issue.recheck ? issueState.status === "outside-plan" ? "These versions would not be published together." : "Review the compared passages before deciding how to address this finding."
    : issue.bannerMessage;
  const bannerIcon = resolved ? "git-pull-request-done" : ordinaryRelationship ? "info"
    : issue.blocking || issue.classification.includes("conflict") || issue.classification === "contradiction" ? "chat-sparkle-error" : "warning";
  const banner = state.dismissedRuleIssueBannerKeys.has(`${issue.id}:${issueState.status}`) ? "" : `
    <div class="rule-issue-banner ${resolved ? "banner-success" : escapeHtml(issue.classification)}${ordinaryRelationship && !resolved ? " relationship-review" : ""}"${resolved ? ' role="status" aria-live="polite"' : ""}>${icon(bannerIcon)}<div>${renderBannerHeading(bannerTitle)}<p>${renderRuleReferences(bannerMessage, issue.ruleIds, "rule-issue-banner-reference")}</p></div><button class="rule-issue-banner-dismiss clickable" type="button" data-dismiss-rule-issue-banner="${escapeHtml(issue.id)}:${issueState.status}" aria-label="Dismiss issue message" data-workbench-tooltip="Dismiss">${icon("close")}</button></div>`;

  const frame = content => candidateDetails ? banner + content : `${banner}<div class="rule-issue-frame">
    <header class="assessment-title"><div><div class="source-line detail-identity"><span>Rule Issue</span><span>/</span><span>${escapeHtml(issue.label)}</span></div>
      <h2 class="detail-rule-title">${renderRuleReferences(formatRuleIssueTitle(issue.title), issue.ruleIds)}</h2></div></header>
    <div class="assessment-content scroll-surface">${content}</div></div>`;
  if (issue.recheck) return frame(renderRecheckIssue(issue, issueState, candidateDetails));
  if (resolved) {
    const projection = getProjectedRuleCatalog();
    const pairs = issue.relationships?.length ? getRuleIssuePairs(issue, projection) : [];
    const reviewCleared = Boolean(issue.relationships?.length) && isRuleIssueSupersededByReview(issue, projection);
    const resolutionBasis = isRuleIssueRecommendationStaged(issue)
      ? "Recommended Actions Applied. The saved Plan addresses the original issue."
      : reviewCleared
      ? "The original relationship has been addressed in the current Plan. Findings for the checked wording are shown separately."
      : issue.relationships?.length && !pairs.length
        ? "The affected rules no longer form a pair in the current projected catalog."
        : "Recorded decisions address this issue.";
    const normalize = text => String(text).replace(/\r\n/g, "\n");
    const records = visibleRules.map(rule => {
      const ownCandidates = state.assessedCandidates.filter(candidate => rule.candidateKeys.includes(candidate.key) || getEffectiveHostedRuleId(candidate) === rule.id);
      const ownRecords = ownCandidates.flatMap(candidate => {
        const saved = state.session.decisions[candidate.key];
        if (!saved || saved.sourceHash !== candidate.hash || !isValidPlanMembership(saved, candidate.key)) return [];
        const decision = getDecision(candidate);
        return decision.action && decision.action === saved.action ? [{candidate, decision}] : [];
      });
      const ancillaryRecords = getPlanCandidates().flatMap(candidate => {
        const decision = getDecision(candidate);
        return getAncillaryRetirementRules(decision).some(retired => retired.id === rule.id) ? [{candidate, decision}] : [];
      });
      const renderAssessedValueHtml = (field, valueHtml, originalValue, changed) => {
        if (changed && originalValue === null) throw new Error('a changed assessment value requires its original value');
        const baselineAttributes = originalValue === null ? '' : ' data-original-assessment-value="' + escapeHtml(originalValue) + '" data-workbench-tooltip="' + escapeHtml('Original assessment: ' + originalValue) + '"';
        return '<span class="rule-issue-resolution-value" data-assessment-field="' + escapeHtml(field) + '"' + baselineAttributes + (changed ? ' data-assessment-changed="true"' : '') + '>' + valueHtml + '</span>';
      };
      const unavailableBaseline = '<p><strong>Assessment Baseline</strong><strong class="rule-issue-resolution-colon">:</strong> <span class="rule-issue-resolution-value">Unavailable. Changes from the original assessment cannot be determined.</span></p>';
      const ownMarkup = ownRecords.map(({candidate, decision}) => {
        const baseline = getOriginalRuleBaseline(candidate);
        const action = renderAssessedValueHtml('action', escapeHtml(formatRecommendation(decision.action)), baseline ? formatRecommendation(baseline.action) : null, Boolean(baseline && decision.action !== baseline.action));
        const rationale = renderAssessedValueHtml('rationale', escapeHtml(decision.rationale.trim() ? decision.rationale : 'No rationale recorded.'), baseline ? baseline.rationale.trim() ? baseline.rationale : 'No rationale recorded.' : null, Boolean(baseline && decision.rationale.trim() !== baseline.rationale.trim()));
        return '<p><strong>Recorded Action</strong><strong class="rule-issue-resolution-colon">:</strong> ' + action + '</p><p><strong>Plan Membership</strong><strong class="rule-issue-resolution-colon">:</strong> <span class="rule-issue-resolution-value">' + (decision.inPlan ? 'Included' : 'Not included') + '</span></p><p class="rule-issue-resolution-rationale"><strong>Decision Rationale</strong><strong class="rule-issue-resolution-colon">:</strong> ' + rationale + '</p>' + (baseline ? '' : unavailableBaseline);
      }).join('');
      const ancillaryMarkup = ancillaryRecords.map(({candidate, decision}) => {
        const baseline = getOriginalRuleBaseline(candidate);
        const originallyRetired = Boolean(baseline && baseline.retireHostedRuleIds.includes(rule.id));
        const changeHtml = 'Retired by the saved decision for <span class="rule-reference">' + escapeHtml(getEffectiveHostedRuleId(candidate)) + '</span>.';
        const change = renderAssessedValueHtml('retirement', changeHtml, baseline ? originallyRetired ? 'Marked for retirement' : 'Not marked for retirement' : null, Boolean(baseline && !originallyRetired));
        const rationale = renderAssessedValueHtml('rationale', escapeHtml(decision.rationale.trim() ? decision.rationale : 'No rationale recorded.'), baseline ? baseline.rationale.trim() ? baseline.rationale : 'No rationale recorded.' : null, Boolean(baseline && decision.rationale.trim() !== baseline.rationale.trim()));
        return '<p><strong>Recorded Change</strong><strong class="rule-issue-resolution-colon">:</strong> ' + change + '</p><p class="rule-issue-resolution-rationale"><strong>Decision Rationale</strong><strong class="rule-issue-resolution-colon">:</strong> ' + rationale + '</p>' + (baseline ? '' : unavailableBaseline);
      }).join('');
      const hasOutdatedRecord = ownCandidates.some(candidate => Boolean(state.session.decisions[candidate.key]));
      const recordedMarkup = ownMarkup + ancillaryMarkup || '<p><strong>Recorded Decision</strong><strong class="rule-issue-resolution-colon">:</strong> <span class="rule-issue-resolution-value">' + (hasOutdatedRecord ? 'No valid current saved decision is available for this rule.' : 'No direct maintainer decision is recorded for this rule.') + '</span></p>';
      const currentRule = projection.rules.get(rule.id);
      const currentText = currentRule?.text ?? ownRecords[0]?.decision.proposedText ?? null;
      const currentOutcome = currentRule ? 'Present in the current projected catalog.' : 'Absent from the current projected catalog.';
      let wordingMarkup;
      if (currentText === null) {
        wordingMarkup = '<p><strong>Wording</strong><strong class="rule-issue-resolution-colon">:</strong> <span class="rule-issue-resolution-value">No current Plan wording or current saved draft is available.</span></p>';
      } else if (normalize(currentText) === normalize(rule.text)) {
        wordingMarkup = '<p><strong>Wording</strong><strong class="rule-issue-resolution-colon">:</strong> <span class="rule-issue-resolution-value">Unchanged from the issue evidence.</span></p>';
      } else {
        const id = 'rule-issue-outcome-' + issue.id + '-' + rule.id;
        wordingMarkup = '<div class="rule-issue-comparison rule-issue-outcome-wording">' + renderRuleTextPanel({id:id + '-current', title:currentRule ? 'CURRENT PLAN WORDING' : 'SAVED DRAFT WORDING', text:currentText, ruleIds:issue.ruleIds, accent:'success'}) + renderRuleTextPanel({id:id + '-original', title:'ISSUE WORDING', text:rule.text, ruleIds:issue.ruleIds, accent:'danger'}) + '</div>';
      }
      return '<section class="rule-issue-resolution-record rule-text-panel"><h4 class="rule-text-panel-header"><span class="rule-text-panel-title rule-reference">' + escapeHtml(rule.id) + '</span></h4><div class="rule-issue-rule-body"><p><strong>Current Outcome</strong><strong class="rule-issue-resolution-colon">:</strong> <span class="rule-issue-resolution-value">' + currentOutcome + '</span></p>' + recordedMarkup + wordingMarkup + '</div></section>';
    }).join('');
    const originalTitle = typeof issue.title === 'string' && issue.title.trim() ? renderRuleReferences(issue.title, issue.ruleIds) : 'The captured issue title is unavailable.';
    const originalAssessment = typeof issue.assessmentSummary === 'string' && issue.assessmentSummary.trim() ? renderRuleReferences(issue.assessmentSummary, issue.ruleIds) : 'The captured original assessment is unavailable.';
    const originalScope = issue.ruleIds.length > visibleRules.length ? '<p>This captured assessment covers the full original issue; the records below show the selected rules.</p>' : '';
    const outcome = renderIssueSection("How This Issue Was Resolved:", `<p class="rule-issue-resolution-basis">${escapeHtml(resolutionBasis)}</p>`);
    const conflict = renderIssueSection("Original Conflict:", `<p class="rule-issue-original-title">${originalTitle}</p><p class="rule-issue-original-assessment">${originalAssessment}</p>${originalScope}`, "rule-issue-original-conflict");
    return frame(`<div class="rule-issue-resolution-outcome">${outcome}${conflict}${renderIssueSection("Affected Rules:", records, "rule-issue-resolution-records")}</div>`);
  }

  const recommendation = getRuleIssueRecommendation(issue);
  const recommendationText = `<p>${renderRuleReferences(recommendation.summary, issue.ruleIds)}</p>`;
  const affected = `<div class="rule-issue-comparison">${visibleRules.map(rule => renderRuleIssueRule(rule, issue, !candidateDetails, recommendation)).join("")}</div>`;
  if (candidateDetails) return frame(protectedNotice + affected
    + (proposedText !== null && !recommendation.excludedRuleIds ? renderRuleIssueResolutionPreview(issue, proposedText) : "")
    + renderInformationPanel(recommendationText, { iconMarkup: fluentIcon("info-20-regular") }));
  return frame(protectedNotice + renderIssueSection("Affected Rules:", affected)
    + renderIssueSection("Original Assessment:", `<p>${renderRuleReferences(issue.assessmentSummary, issue.ruleIds)}</p>`, "issue-original-assessment")
    + (recommendation.excludedRuleIds ? "" : renderRuleIssueWording(issue.wording, issue.ruleIds, issue.id))
    + renderIssueSection("Recommended Maintainer Action:", recommendationText + (recommendation.excludedRuleIds ? "" : renderRuleIssuePlanAction(issue)), "rule-issue-recommendation-section"));
}

function renderRuleIssueDetail(issue) {
  const markup = issue
    ? renderRuleIssueContent(issue)
    : renderPreviewEmptyState("warning-compact", "Select a Rule Issue", "Relationship evidence, affected rules, consolidated wording, and advisory actions will appear here.");
  const changed = syncRuleIssueMarkup(elements["rule-issues-detail"], markup);
  const editor = issue && recheckEditors.get(issue.id);
  const textarea = elements["rule-issues-detail"].querySelector("[data-recheck-wording]");
  if (textarea && editor) {
    const candidate = state.candidates.find(item => item.key === editor.candidateKey);
    const value = editor.buffers.get(candidate.key)?.text ?? getDecision(candidate).proposedText;
    if (textarea.value !== value) textarea.value = value;
    const dirty = value !== getDecision(candidate).proposedText;
    elements["rule-issues-detail"].querySelector('[data-recheck-action="undo"]').disabled = editor.pending || !dirty;
    elements["rule-issues-detail"].querySelector('[data-recheck-action="save"]').disabled = editor.pending || !dirty || !value.trim();
  }
  if (state.workspaceTab === "rule-issues") setRuleAssistanceIssue(issue);
  if (changed) scheduleTruncationTooltips();
  return changed;
}

function renderRelatedRuleIssues(candidate, scope = "") {
  const issues = getRuleIssues().filter(issue => issue.candidateKeys.includes(candidate.key));
  if (!issues.length) return "";
  const projection = getProjectedRuleCatalog();
  const related = [], comparisons = [];
  for (const issue of issues) {
    const current = getRuleIssueState(issue, projection);
    if (issue.recheck && current.status === "outside-plan") comparisons.push(issue);
    else related.push({ issue, current });
  }
  const subjectId = getEffectiveHostedRuleId(candidate);
  const rows = related.sort((a, b) => Number(a.current.status === "resolved") - Number(b.current.status === "resolved")).map(({issue, current}) => {
    const others = issue.ruleIds.filter(id => id !== subjectId);
    const ids = others.length ? others : issue.ruleIds;
    return `<li class="related-issue-row"><span class="comparison-row-label"><strong>${escapeHtml(issue.label)}</strong> ${renderRuleIssueIds(ids)}</span>
      <span class="ui-badge status-capsule status-badge ${current.status === "resolved" ? "success" : "warning"}"><span>${escapeHtml(current.label)}</span></span>
      <button type="button" class="titlebar-icon clickable" data-rule-issue-open="${escapeHtml(issue.id)}" aria-label="Open ${escapeHtml(issue.label)}: ${escapeHtml(ids.join(", "))}" data-workbench-tooltip="Open Rule Issue">${icon("open-in-window")}</button></li>`;
  });
  const relatedSection = rows.length ? renderEvidenceDisclosure(candidate, "rule-issues", "Related Rule Issues", rows.length,
    `<ul class="comparison-rows">${rows.join("")}</ul>`, scope) : "";
  if (!comparisons.length) return relatedSection;
  const counts = new Map();
  const findings = comparisons.map(issue => {
    const kind = issue.label.toLowerCase();
    counts.set(kind, (counts.get(kind) || 0) + 1);
    const pair = escapeHtml(issue.ruleIds.join(" ↔ "));
    return `<li><div class="comparison-row-heading"><span class="comparison-row-label"><strong>${escapeHtml(issue.label)}</strong> <span class="rule-reference">${pair}</span></span>
      <button type="button" class="titlebar-icon clickable" aria-haspopup="dialog" data-view-comparison="${escapeHtml(issue.id)}" aria-label="View comparison: ${escapeHtml(issue.label)} — ${pair}" data-workbench-tooltip="View comparison">${icon("open-preview")}</button></div>
      <p>${escapeHtml(issue.recheck.finding.rationale)}</p></li>`;
  });
  const phrases = [...counts].sort((a, b) => b[1] - a[1]).map(([kind, count]) => formatCountLabel(count, kind));
  const breakdown = new Intl.ListFormat("en").formatToParts(phrases).map(part => part.type === "element"
    ? `<strong class="type-emphasis">${escapeHtml(part.value)}</strong>` : escapeHtml(part.value)).join("");
  const summary = `<p class="comparison-summary">The AI found ${breakdown} when it compared this rule with other rules in the catalog, including saved drafts. With your selected changes, the versions in each pair would not be published together. ${findings.length === 1 ? "This comparison is" : "These comparisons are"} shown for reference, not as open Rule Issues.</p>`;
  return relatedSection + renderEvidenceDisclosure(candidate, "comparisons", "AI-Detected Duplicates, Overlaps, and Conflicts", findings.length,
    `<ul class="comparison-rows">${findings.join("")}</ul>`, scope, summary);
}

function formatRuleIssueTitle(value) {
  const minorWords = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "nor", "of", "on", "or", "the", "to", "up", "with"]);
  const words = String(value || "").split(/(\s+)/);
  const significantWords = words.filter((word) => word.trim());
  let significantIndex = 0;
  return words.map((word) => {
    if (!word.trim()) return word;
    const lower = word.toLowerCase();
    const first = significantIndex === 0;
    const last = significantIndex === significantWords.length - 1;
    significantIndex += 1;
    if (!first && !last && minorWords.has(lower)) return lower;
    return `${word[0].toUpperCase()}${word.slice(1)}`;
  }).join("");
}

function renderRuleIssues() {
  if (!elements["rule-issues-list"]) return;
  const displayedIssueKey = elements["rule-issues-list"].querySelector(".rule-issue-row.active")?.dataset.ruleIssueKey;
  const requestedFilter = state.ruleIssueFilter;
  renderRuleIssueFilters();
  if (state.ruleIssueFilter !== requestedFilter) {
    state.activeRuleIssueKey = state.ruleIssueSelections[state.ruleIssueFilter]?.issueId || null;
  }
  const issues = getFilteredRuleIssues();
  const remembered = state.ruleIssueSelections[state.ruleIssueFilter];
  if (!issues.some((issue) => issue.id === state.activeRuleIssueKey)) {
    const rememberedIssue = issues.find((issue) => issue.id === remembered?.issueId);
    const fallbackIndex = Math.min(remembered?.preferredIndex || 0, Math.max(0, issues.length - 1));
    state.activeRuleIssueKey = rememberedIssue?.id || issues[fallbackIndex]?.id || null;
  }
  if (!issues.length) {
    syncRuleIssueMarkup(elements["rule-issues-list"], renderPreviewEmptyState("pass-compact", "No Rule Issues", "No rule relationships match the current filter and search."), "data-rule-issue-key");
    renderRuleIssueDetail(null);
    return;
  }
  const markup = issues.map((issue) => {
    const issueState = getRuleIssueState(issue);
    const tone = issueState.status === "resolved" ? "resolved" : issueState.status === "needs-review" ? "warning"
      : issue.blocking || issue.classification.includes("conflict") || issue.classification === "contradiction" ? "excluded" : "warning";
    return `
    <button class="rule-issue-row clickable ${issueState.status === "resolved" ? "resolved" : ""} ${issue.id === state.activeRuleIssueKey ? "active" : ""}" type="button" data-rule-issue-key="${escapeHtml(issue.id)}"${issue.recheck ? " data-recheck-row" : ""} data-resolution-status="${issueState.status}" aria-pressed="${issue.id === state.activeRuleIssueKey}">
      <span class="rule-issue-row-heading"><strong>${renderRuleReferences(formatRuleIssueTitle(issue.title), issue.ruleIds, "rule-reference type-emphasis")}</strong><span class="ui-badge status-capsule rule-issue-kind ${escapeHtml(issue.classification)} status-badge ${tone} type-compact"><span>${escapeHtml(issueState.label)}</span></span></span>
      <span class="rule-issue-ids">${renderRuleIssueIds(getVisibleRuleIssueRules(issue).map((rule) => rule.id))}</span>
    </button>
  `;
  }).join("");
  const listChanged = syncRuleIssueMarkup(elements["rule-issues-list"], markup, "data-rule-issue-key");
  const detailChanged = renderRuleIssueDetail(issues.find((issue) => issue.id === state.activeRuleIssueKey));
  if (listChanged && !detailChanged) scheduleTruncationTooltips();
  if (!state.queries["rule-issues"].trim() && state.activeRuleIssueKey && !remembered) {
    rememberRuleIssueSelection(state.activeRuleIssueKey);
  }
  if (displayedIssueKey !== state.activeRuleIssueKey) {
    scrollApprovalTargetIntoView(elements["rule-issues-list"].querySelector(`[data-rule-issue-key="${CSS.escape(state.activeRuleIssueKey)}"]`), elements["rule-issues-list"]);
  }
}

function getSessionId(display) {
  return "current";
}

function sourceFilesEqual(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return false;
  const ordered = (sourceFiles) => [...sourceFiles].sort((first, second) =>
    String(first.sourceDefinitionId).localeCompare(String(second.sourceDefinitionId))
    || String(first.sourceId).localeCompare(String(second.sourceId)));
  return JSON.stringify(ordered(left)) === JSON.stringify(ordered(right));
}

function createSession(id, display) {
  const timestamp = toUtcTimestamp();
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    id,
    createdAt: timestamp,
    updatedAt: timestamp,
    sourceFiles: structuredClone(display.sourceFiles),
    approverName: "",
    decisions: {},
    ruleBaselines: {},
    applicabilityOverrides: {},
    bulkOperations: [],
    relationshipReviews: {}
  };
}

function migrateSession(session, candidates, display) {
  if (!session) return null;
  if (session.id !== "current" || session.schemaVersion !== SESSION_SCHEMA_VERSION || !sourceFilesEqual(session.sourceFiles, display.sourceFiles)) return null;
  const { manualRelationshipChecks, savedRuleEvaluations, ...currentSession } = session;
  currentSession.relationshipReviews ||= {};
  currentSession.ruleBaselines ||= {};
  return currentSession;
}

function createPlanMembership(source = "none", bulkOperationId = null) {
  return {
    inPlan: source !== "none",
    planMembershipSource: source,
    bulkOperationId: source === "bulk" ? bulkOperationId : null
  };
}

function isValidBulkOperation(operation) {
  return operation
    && typeof operation.id === "string"
    && Boolean(operation.id)
    && typeof operation.createdAt === "string"
    && ["add", "update", "actionable"].includes(operation.action)
    && Array.isArray(operation.candidateKeys)
    && operation.candidateKeys.length > 0
    && new Set(operation.candidateKeys).size === operation.candidateKeys.length
    && operation.candidateKeys.every((key) => typeof key === "string" && Boolean(key));
}

function isValidPlanMembership(decision, candidateKey, operations = state.session.bulkOperations) {
  if (decision.inPlan === false) return decision.planMembershipSource === "none" && decision.bulkOperationId === null;
  if (decision.inPlan !== true) return false;
  if (["manual", "override"].includes(decision.planMembershipSource)) return decision.bulkOperationId === null;
  if (decision.planMembershipSource !== "bulk" || typeof decision.bulkOperationId !== "string") return false;
  return operations.some((operation) => operation.id === decision.bulkOperationId && operation.candidateKeys.includes(candidateKey));
}

function getValidatedCodeOwnerIdentity() {
  const identity = globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity;
  return identity?.status === "validated" && identity.isCodeOwner === true && Boolean(identity.login) ? identity : null;
}

function getApplicabilityOverride(candidate) {
  const override = state.session.applicabilityOverrides?.[candidate.key];
  if (!override || override.sourceContentSha256 !== candidate.hash) return null;
  const valid = override.state === "provisional"
    && override.originalHostedApplicable === false
    && override.effectiveHostedApplicable === true
    && typeof override.rationale === "string"
    && Boolean(override.rationale.trim())
    && override.rationale.length <= OVERRIDE_RATIONALE_MAX_LENGTH
    && typeof override.recordedAt === "string"
    && Boolean(override.recordedBy?.login);
  return valid ? override : null;
}

function getEffectiveHostedApplicability(candidate) {
  return candidate.assessment.hostedApplicable || Boolean(getApplicabilityOverride(candidate));
}

function refreshEffectiveCandidates() {
  state.candidates = state.assessedCandidates.filter((candidate) => getEffectiveHostedApplicability(candidate));
}

function repairOverridePlanMembership() {
  state.assessedCandidates.forEach((candidate) => {
    if (!getApplicabilityOverride(candidate)) return;
    const decision = getDecision(candidate);
    if (decision.inPlan && decision.planMembershipSource === "override") return;
    const { assessment, ...maintainerDecision } = decision;
    state.session.decisions[candidate.key] = {
      ...maintainerDecision,
      ...createPlanMembership("override"),
      sourceHash: candidate.hash,
      updatedAt: toUtcTimestamp()
    };
  });
}

function repairNoOpPlanMembership() {
  state.assessedCandidates.forEach((candidate) => {
    const savedDecision = state.session.decisions[candidate.key];
    if (!savedDecision?.inPlan || savedDecision.action !== "no-change" || savedDecision.retireHostedRuleIds.length
      || !isCurrentMappedNoChangeNoOp(candidate)) return;
    removeCandidateFromBulkOperations(candidate.key);
    state.session.decisions[candidate.key] = { ...savedDecision, ...createPlanMembership() };
  });
}

function getActiveExcludedCandidates() {
  return state.assessedCandidates.filter((candidate) => !candidate.assessment.hostedApplicable && !getApplicabilityOverride(candidate));
}

function defaultDecision(candidate) {
  const assessment = candidate.assessment || getPriorAssessment(candidate);
  const existingRule = getCatalogStatus(candidate).rules[0] || null;
  return {
    sourceHash: candidate.hash,
    action: "no-change",
    ...createPlanMembership(),
    rationale: "",
    proposedText: assessment?.proposedText || (candidate.sourceType === "upstream" ? "" : extractRuleBody(candidate.text)),
    retireHostedRuleIds: [...candidate.recommendation.retireHostedRuleIds],
    proposedHostedRuleId: String(assessment?.proposedHostedRuleId || ""),
    implementationModels: candidate.recommendation?.category === "implementation"
      ? [...(existingRule?.implementationModels || ["legacy", "typed"])]
      : [],
    assessment,
    updatedAt: toUtcTimestamp()
  };
}

function getPriorAssessment(candidate) {
  const prior = candidate.priorDecision;
  if (candidate.state !== "current" || prior?.selectionFactors?.scoringStatus !== "scored") return null;
  const factors = Object.fromEntries(FACTORS.map(([name]) => [name, Number(prior.selectionFactors[name])]));
  if (Object.values(factors).some((value) => !Number.isInteger(value) || value < 0 || value > 5)) return null;
  return {
    status: "evaluated",
    sourceContentSha256: candidate.hash,
    selectionFactors: factors,
    selectionRationale: String(prior.selectionRationale || ""),
    source: "approved-ledger",
    assessedAt: prior.reviewedOn || null
  };
}

function extractRuleBody(text) {
  return String(text || "").replace(/^### [^\n]+\n+/, "").replace(/^- Rule:\s*/m, "").trim();
}

function getDecision(candidate) {
  const saved = state.session.decisions[candidate.key];
  if (!saved || saved.sourceHash !== candidate.hash) return defaultDecision(candidate);
  const defaults = defaultDecision(candidate);
  const proposedText = String(saved.proposedText ?? defaults.proposedText);
  const ownRuleId = candidate.catalogMapping.hostedRuleId || candidate.recommendation.hostedId;
  const availableRetirementIds = new Set(state.bundle.catalog.rules
    .filter((rule) => rule.status === "active" && rule.id !== ownRuleId).map((rule) => rule.id));
  const retireHostedRuleIds = saved.retireHostedRuleIds.filter((ruleId) => availableRetirementIds.has(ruleId));
  const allowedActions = getAllowedActions(candidate, proposedText);
  if (![null, "no-change", "add", "update", "retire", "restore", "exclude", "defer"].includes(saved.action)
    || !isValidPlanMembership(saved, candidate.key)) return defaultDecision(candidate);
  return {
    ...saved,
    action: allowedActions.includes(saved.action) || (!saved.inPlan && isOriginalRuleRevert(candidate, {
      ...saved, proposedText, retireHostedRuleIds, implementationModels: saved.implementationModels || defaults.implementationModels
    })) ? saved.action : null,
    proposedText,
    retireHostedRuleIds,
    proposedHostedRuleId: defaults.proposedHostedRuleId,
    inPlan: saved.inPlan,
    planMembershipSource: saved.planMembershipSource,
    bulkOperationId: saved.bulkOperationId,
    rationale: String(saved.rationale || "").slice(0, DECISION_RATIONALE_MAX_LENGTH),
    implementationModels: candidate.recommendation?.category === "implementation"
      ? IMPLEMENTATION_MODELS.filter((model) => (saved.implementationModels || defaults.implementationModels).includes(model))
      : [],
    assessment: candidate.assessment || getPriorAssessment(candidate),
  };
}

function hasMaintainerEditedRuleText(candidate, proposedText = getDecision(candidate).proposedText) {
  return String(proposedText || "").replace(/\r\n/g, "\n") !== String(candidate.recommendation.ruleText || "").replace(/\r\n/g, "\n");
}

function encodeBase64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function getAvailableRetirementRuleIds(candidate, decision = getDecision(candidate)) {
  return [...new Set([
    ...candidate.recommendation.retireHostedRuleIds,
    ...decision.retireHostedRuleIds
  ])];
}

function syncProposedRuleControls(candidate) {
  if (getActiveCandidate()?.key !== candidate.key) return;
  const textarea = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  const save = elements["assessment-panel"].querySelector("[data-proposed-text-save]");
  const reset = elements["assessment-panel"].querySelector("[data-proposed-text-reset]");
  const undo = elements["assessment-panel"].querySelector("[data-proposed-text-undo]");
  if (!textarea || !save) return;
  const decision = getDecision(candidate);
  const dirty = textarea.value !== decision.proposedText;
  const openIssues = getCandidateOpenRuleIssues(candidate);
  const locked = dirty || openIssues.length > 0;
  const actionsSection = elements["assessment-panel"].querySelector(".rule-actions");
  actionsSection.classList.toggle("section-disabled", locked);
  actionsSection.setAttribute("aria-disabled", String(locked));
  const issueNotice = actionsSection.querySelector("[data-rule-actions-issue-lock]");
  issueNotice.hidden = openIssues.length === 0;
  const selectedAction = elements["assessment-panel"].querySelector("[data-rule-action]:checked")?.dataset.ruleAction || null;
  const rationale = elements["assessment-panel"].querySelector('[data-decision-field="rationale"]');
  if (undo) undo.disabled = !dirty && selectedAction === decision.action &&
    (!rationale?.value || rationale.value === decision.rationale);
  if (reset) reset.disabled = !hasOriginalRuleResetChanges(candidate, textarea.value) &&
    selectedAction === defaultDecision(candidate).action && !rationale?.value;
  save.disabled = !dirty;
  const allowedActions = getAllowedActions(candidate, decision.proposedText);
  let action = elements["assessment-panel"].querySelector("[data-rule-action]:checked")?.dataset.ruleAction;
  if (!allowedActions.includes(action)) action = null;
  const actionFieldset = elements["assessment-panel"].querySelector(".action-options");
  const renderedActions = [...actionFieldset.querySelectorAll("[data-rule-action]")].map(control => control.dataset.ruleAction);
  if (JSON.stringify(renderedActions) !== JSON.stringify(allowedActions)) {
    actionFieldset.innerHTML = '<legend class="sr-only">Rule action</legend>' + allowedActions.map(value => renderRuleActionChoice(value, action)).join("");
  }
  elements["assessment-panel"].querySelectorAll("[data-rule-action]").forEach(control => {
    const allowed = allowedActions.includes(control.dataset.ruleAction);
    control.disabled = locked || !allowed;
    control.closest(".action-option").hidden = !allowed;
    if (!allowed && control.checked) {
      control.checked = false;
      action = null;
    }
  });
  syncAssessmentActionControls(candidate, action || null);
  syncAssessmentRationaleControls(action || null, candidate);
  syncImplementationModelControls(candidate, action || null);
  actionsSection.querySelectorAll("fieldset").forEach(fieldset => {
    fieldset.disabled = locked;
    fieldset.setAttribute("aria-disabled", String(locked));
  });
  elements["assessment-panel"].querySelectorAll("[data-implementation-model]").forEach(control => {
    if (locked) control.disabled = true;
  });
  elements["assessment-panel"].querySelectorAll("[data-retire-hosted-rule]").forEach(control => { control.disabled = locked; });
  if (rationale) rationale.setAttribute("aria-keyshortcuts", "Control+S");
  if (locked) {
    if (rationale) rationale.disabled = true;
    const decisionSave = elements["assessment-panel"].querySelector("[data-rationale-save]");
    if (decisionSave) decisionSave.disabled = true;
  }
  const guidance = elements["assessment-panel"].querySelector(".rule-actions-guidance p");
  if (guidance) guidance.textContent = dirty
    ? "Save or undo the wording changes before changing Rule Actions."
    : getCatalogStatus(candidate).key === "mapped" && !hasHostedTextChange(candidate, textarea.value)
    ? "Current and proposed Hosted rule text are identical, so Update is unavailable."
    : "Choose one action. Hosted catalog status determines which actions are available.";
  const active = activeRelationshipReviews.get(candidate.key);
  if (active && textarea.value !== decision.proposedText) {
    active.reason = "snapshot-changed";
    active.controller.abort();
  }
  syncRelationshipReviewControls(candidate, textarea.value);
  renderPlan();
  renderPreview();
}

let runtimeConfigurationRequest = 0;

async function loadWorkbenchRuntimeConfig(signal, startup = false) {
  const request = ++runtimeConfigurationRequest;
  const response = await fetch(startup ? "/runtime-config?startup=1" : "/runtime-config", { cache: "no-store", signal });
  if (!response.ok) throw new Error(`Workbench runtime configuration failed with ${response.status}`);
  const config = await response.json();
  if (!/^[0-9a-f]{64}$/.test(config?.operationToken || "")) throw new Error("Workbench runtime configuration is invalid");
  if (request === runtimeConfigurationRequest) {
    globalThis.__HOSTED_RULE_WORKBENCH__ = config;
    syncAssistanceModelProfile();
  }
  return config;
}

function isLlmProfile(profile) {
  return [profile?.model, profile?.reasoningEffort].every(value => typeof value === "string"
    && value.length > 0 && value.length <= 200 && value.trim() === value && !/[\u0000-\u001f\u007f]/.test(value));
}

function getRelationshipReviewProposals(candidate, proposedText = getDecision(candidate).proposedText) {
  return state.assessedCandidates.map(item => {
    const decision = getDecision(item);
    return {
      candidateKey: item.key, sourceHash: item.hash, action: decision.action, inPlan: decision.inPlan,
      proposedText: item.key === candidate.key ? proposedText : decision.proposedText,
      retireHostedRuleIds: [...decision.retireHostedRuleIds].sort()
    };
  }).filter(proposal => {
    const item = state.assessedCandidates.find(candidate => candidate.key === proposal.candidateKey);
    return Boolean(item.catalogMapping.hostedRuleId || item.recommendation?.hostedId);
  }).sort((first, second) => first.candidateKey < second.candidateKey ? -1 : first.candidateKey > second.candidateKey ? 1 : 0);
}

function getRelationshipReviewSnapshot(candidate, proposedText = getDecision(candidate).proposedText) {
  return JSON.stringify({
    authoritySha256: globalThis.__HOSTED_RULE_WORKBENCH__?.relationshipReview?.authoritySha256 || null,
    candidateKey: candidate.key, sourceFiles: state.bundle.sourceFiles, catalog: state.bundle.catalog,
    sourceHash: candidate.hash, proposedText
  });
}

function getApplicableRelationshipFindings(candidate, result) {
  const catalog = getProjectedRuleCatalog().rules;
  const rule = catalog.get(getEffectiveHostedRuleId(candidate));
  const decision = getDecision(candidate);
  if (decision.inPlan && (!rule || rule.text !== decision.proposedText)) return [];
  return result.findings.filter(finding => {
    const related = catalog.get(finding.relatedRuleId);
    return related && related.text === finding.relatedText && !isAcceptedOverlap(finding);
  });
}

function hasMissingRelationshipCoverage(candidate) {
  const decision = getDecision(candidate);
  if (!decision.inPlan) return false;
  const projection = getProjectedRuleCatalog().rules;
  const subject = projection.get(getEffectiveHostedRuleId(candidate));
  if (!subject || subject.text !== decision.proposedText) return false;
  return [...projection.values()].some(related => {
    if (related.id === subject.id || getRelationshipPairReview(subject, related).covered) return false;
    const pending = getPlanCandidates().find(item => getEffectiveHostedRuleId(item) === related.id);
    return !pending || Boolean(getCurrentRelationshipReview(pending));
  });
}

function getRelationshipReviewWording(candidate) {
  const editor = elements["assessment-panel"]?.querySelector('[data-decision-field="proposedText"]');
  return getActiveCandidate()?.key === candidate.key && editor ? editor.value : getDecision(candidate).proposedText;
}

function getRelationshipReviewState(candidate, proposedText = getRelationshipReviewWording(candidate)) {
  const active = activeRelationshipReviews.get(candidate.key);
  const review = state.session.relationshipReviews?.[candidate.key];
  const decision = getDecision(candidate);
  const required = hasMaintainerEditedRuleText(candidate, proposedText)
    || (decision.inPlan && (isPromotionAction(decision.action) || decision.retireHostedRuleIds.length > 0)) || Boolean(active);
  if (!required) return { status: "unchanged", required: false, review: null };
  const snapshot = getRelationshipReviewSnapshot(candidate, proposedText);
  if (active) return { status: active.snapshot === snapshot ? "checking" : "stale", required: true, review };
  if (!review) return { status: "required", required: true, review: null };
  if (review.status === "failed") return { status: "failed", required: true, review };
  if (review.status === "stale" || review.snapshot !== snapshot) return { status: "stale", required: true, review };
  if (review.status !== "current" || !Array.isArray(review.result?.findings)) return { status: "required", required: true, review: null };
  const findings = getApplicableRelationshipFindings(candidate, review.result);
  if (!findings.length && hasMissingRelationshipCoverage(candidate)) return { status: "incomplete", required: true, review, findings };
  return { status: findings.length ? "findings" : "current", required: findings.length > 0, review, findings };
}

function getRelationshipReviewAttention(candidate, proposedText = getRelationshipReviewWording(candidate)) {
  const current = getRelationshipReviewState(candidate, proposedText);
  if (!current.required) return null;
  const labels = { checking: "Checking Relationships", stale: "Revalidation Required", incomplete: "Relationship Check Required", required: "Relationship Check Required", failed: "Relationship Check Failed", findings: "Relationships Need Review" };
  return { reason: "relationships", label: labels[current.status], actionIcon: "edit", target: ["required", "stale", "incomplete"].includes(current.status) ? "[data-relationship-review-status]" : "[data-relationship-review-panel]", review: current };
}

function renderRelationshipReviewStatus(candidate, proposedText) {
  const current = getRelationshipReviewState(candidate, proposedText);
  if (current.status === "unchanged") return "";
  if (current.status === "current") return '<span class="ui-badge status-capsule status-badge success" data-relationship-review-status><span>Relationships Checked</span></span>';
  if (current.status === "findings") return '<span class="ui-badge status-capsule status-badge warning" data-relationship-review-status><span>Relationships Checked</span></span>';
  const attention = getRelationshipReviewAttention(candidate, proposedText);
  return `<button class="ui-badge status-capsule status-badge warning clickable" type="button" data-relationship-review-status data-relationship-review-open aria-label="${escapeHtml(attention.label)}" data-workbench-tooltip="${escapeHtml(attention.label)}"><span>${escapeHtml(attention.label)}</span></button>`;
}

function getRelationshipReviewElapsed(candidate) {
  const elapsed = Math.floor((performance.now() - activeRelationshipReviews.get(candidate.key).startedAt) / 1000);
  return `[Elapsed: ${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}]`;
}

function getRelationshipReviewClientFailure(code) {
  const policies = {
    "snapshot-changed": ["The rule or catalog changed. Save the current wording or reload, then run a new check.", false, "refresh-snapshot"],
    "invalid-response": ["The checker could not complete a usable result. Your saved rule is unchanged. Try again.", true, "retry"],
    deadline: ["The relationship check reached its five-minute limit. No result was accepted. Try again.", true, "retry"],
    "runtime-missing": ["The running Workbench does not provide the relationship-check runtime. Restart it with the current source, then reload the Workbench. Your saved rule is unchanged.", false, "restart-and-reload"],
    "unexpected-failure": ["The relationship check could not be completed. No result was accepted. Report the failure code and recovery action shown below; no raw evaluator output is exposed.", false, "report-failure"]
  };
  const failureCode = Object.hasOwn(policies, code) ? code : "unexpected-failure";
  const [message, retryable, recovery] = policies[failureCode];
  return { code: failureCode, message, retryable, recovery };
}

function renderRelationshipReviewPanel(candidate, proposedText = getRelationshipReviewWording(candidate)) {
  const current = getRelationshipReviewState(candidate, proposedText);
  if (current.status === "checking") {
    return renderWaitingPanel({ title: "Checking Rule Relationships...", body: "Comparing the saved wording with the proposed catalog.", elapsed: getRelationshipReviewElapsed(candidate), action: `<button class="titlebar-icon clickable waiting-panel-stop" type="button" data-relationship-review-cancel aria-label="Cancel relationship check" data-workbench-tooltip="Cancel relationship check">${icon("stop-circle")}</button>` });
  }
  if (current.status === "failed" && !dismissedRelationshipFailures.has(current.review)) {
    const recordedFailure = current.review.failure;
    const legacyRuntimeFailure = recordedFailure.code === "runtime-unavailable" && recordedFailure.recovery === "correct-and-recheck";
    const failure = legacyRuntimeFailure ? getRelationshipReviewClientFailure("runtime-missing") : recordedFailure;
    return `<div class="error-banner" role="alert" aria-atomic="true">${icon("error").replace('class="codicon"', 'class="codicon error-banner-icon"')}<div class="error-banner-message">${renderBannerHeading("Relationship Check Failed")} <span>${escapeHtml(failure.message)}</span><details data-relationship-review-failure-details><summary>Failure details</summary><p>Failure code: <code>${escapeHtml(failure.code)}</code></p><p>Recovery: <code>${escapeHtml(failure.recovery)}</code></p></details></div><div class="banner-actions" role="group" aria-label="Error banner actions">${failure.retryable ? `<button class="banner-action error-banner-dismiss clickable" type="button" data-relationship-review-run aria-label="Retry relationship check" data-workbench-tooltip="Retry relationship check">${icon("debug-restart")}</button>` : ""}<button class="banner-action error-banner-dismiss clickable" type="button" data-relationship-review-dismiss aria-label="Dismiss relationship check error" data-workbench-tooltip="Dismiss error">${icon("close")}</button></div></div>`;
  }
  const openIssues = getCandidateOpenRuleIssues(candidate);
  const findingIssue = current.status === "findings" && getRuleIssues().find(item => item.recheck?.candidateKey === candidate.key
    && current.findings.includes(item.recheck.finding));
  const issue = findingIssue || openIssues.find(item => item.id === state.activeRuleIssueKey) || openIssues[0];
  return issue ? `<div class="rule-issues-action"><button class="button error-action clickable" type="button" data-rule-issue-open="${escapeHtml(issue.id)}" aria-label="Open Rule Issues" data-workbench-tooltip="Open Rule Issues">${icon("git-branch-conflicts")}Rule Issues</button></div>` : "";
}

function syncRelationshipReviewControls(candidate, proposedText = getRelationshipReviewWording(candidate)) {
  const panel = elements["assessment-panel"];
  const status = panel.querySelector("[data-relationship-review-status-slot]");
  const content = panel.querySelector("[data-relationship-review-panel]");
  const statusMarkup = renderRelationshipReviewStatus(candidate, proposedText);
  if (status && status.dataset.reviewMarkup !== statusMarkup) {
    status.innerHTML = statusMarkup;
    status.dataset.reviewMarkup = statusMarkup;
  }
  if (content) {
    if (getRelationshipReviewState(candidate, proposedText).status === "checking" && content.querySelector(".waiting-panel")) {
      content.querySelector(".waiting-panel-elapsed").textContent = getRelationshipReviewElapsed(candidate);
    } else {
      content.innerHTML = renderRelationshipReviewPanel(candidate, proposedText);
      content.hidden = !content.innerHTML;
    }
  }
  const stop = elements["relationship-review-stop"];
  if (stop) stop.hidden = activeRelationshipReviews.size === 0;
}

function isRelationshipReviewResponse(result, request, runtime) {
  const keys = ["schemaVersion", "requestId", "candidateKey", "authoritySha256", "snapshotKey", "inputSha256", "changedRuleIds", "removedRuleIds", "effectiveRuleIds", "comparisonRules", "findings", "elapsedMilliseconds", "model", "reasoningEffort"];
  return result && JSON.stringify(Object.keys(result).sort()) === JSON.stringify(keys.sort())
    && result.schemaVersion === 1 && result.requestId === request.requestId && result.candidateKey === request.candidateKey
    && result.snapshotKey === request.snapshotKey && result.authoritySha256 === runtime.authoritySha256
    && isLlmProfile(result)
    && /^[a-f0-9]{64}$/.test(result.inputSha256) && Number.isInteger(result.elapsedMilliseconds) && result.elapsedMilliseconds >= 0 && result.elapsedMilliseconds <= 300000
    && Array.isArray(result.findings) && Array.isArray(result.changedRuleIds) && Array.isArray(result.removedRuleIds) && Array.isArray(result.effectiveRuleIds)
    && Array.isArray(result.comparisonRules) && result.comparisonRules.every(rule => typeof rule.id === "string" && typeof rule.text === "string")
    && result.findings.every(finding => result.changedRuleIds.includes(finding.ruleId) && result.effectiveRuleIds.includes(finding.relatedRuleId)
      && finding.ruleId !== finding.relatedRuleId && ["equivalent", "partial-overlap", "conflicts"].includes(finding.relationship)
      && [finding.ruleQuote, finding.relatedQuote, finding.relatedText, finding.rationale].every(value => typeof value === "string" && value.length > 0)
      && finding.relatedText.includes(finding.relatedQuote)
      && result.comparisonRules.some(rule => rule.id === finding.relatedRuleId && rule.text === finding.relatedText));
}

async function checkRuleRelationships(candidate) {
  if (activeRelationshipReviews.has(candidate.key)) return;
  for (const [issueId, editor] of recheckEditors) {
    if (editor.buffers.size && (editor.buffers.has(candidate.key) || issueId.startsWith(`relationship-review:${state.session.relationshipReviews[candidate.key]?.result?.requestId}:`))) {
      showToast("Save or undo the wording edits in Rule Issues before checking relationships.", true);
      return;
    }
  }
  const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  if (getActiveCandidate()?.key === candidate.key && editor && editor.value !== getDecision(candidate).proposedText) {
    showToast("Save the current wording before checking relationships.", true);
    return;
  }
  const prior = getRelationshipReviewState(candidate);
  const previousReview = state.session.relationshipReviews[candidate.key];
  if (!prior.required) return;
  if (prior.status === "failed" && !prior.review.failure.retryable) return;
  const controller = new AbortController();
  const active = { controller, candidate, snapshot: getRelationshipReviewSnapshot(candidate), startedAt: performance.now(), reason: null };
  activeRelationshipReviews.set(candidate.key, active);
  const deadline = setTimeout(() => { active.reason = "deadline"; controller.abort(); }, 300000);
  const timer = setInterval(() => { if (getActiveCandidate()?.key === candidate.key) syncRelationshipReviewControls(candidate); }, 1000);
  try {
    await persistencePromise;
    if (hasUnconfirmedWorkingEdits()) throw new Error("Save pending working changes before checking relationships.");
    syncRelationshipReviewControls(candidate);
    if (elements["relationship-review-stop"]) elements["relationship-review-stop"].hidden = false;
    renderDecisionOutputs();
    const config = await loadWorkbenchRuntimeConfig(controller.signal);
    const runtime = config.relationshipReview;
    if (!runtime || !/^[a-f0-9]{64}$/.test(runtime.authoritySha256)) throw new Error("runtime-missing");
    if (getRelationshipReviewSnapshot(candidate) !== active.snapshot) throw new Error("snapshot-changed");
    const request = { schemaVersion: 1, requestId: crypto.randomUUID(), authoritySha256: runtime.authoritySha256,
      snapshotKey: Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(active.snapshot))), byte => byte.toString(16).padStart(2, "0")).join(""),
      candidateKey: candidate.key, sourceFiles: state.bundle.sourceFiles,
      proposals: getRelationshipReviewProposals(candidate).map(({ proposedText, ...proposal }) => ({ ...proposal, proposedTextBase64: encodeBase64Utf8(proposedText) })) };
    active.requestId = request.requestId;
    controller.signal.throwIfAborted();
    if (getRelationshipReviewSnapshot(candidate) !== active.snapshot) throw new Error("snapshot-changed");
    const response = await fetch("/check-relationships", { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json", "X-Workbench-Operation-Token": config.operationToken }, body: JSON.stringify({ payloadBase64: encodeBase64Utf8(JSON.stringify(request)) }) });
    const result = await response.json();
    if (!response.ok) {
      const failure = result.error;
      if (typeof failure?.code !== "string" || typeof failure.message !== "string" || typeof failure.retryable !== "boolean" || typeof failure.recovery !== "string") throw new Error("unexpected-failure");
      throw Object.assign(new Error(failure.code), { reviewFailure: failure });
    }
    controller.signal.throwIfAborted();
    if (getRelationshipReviewSnapshot(candidate) !== active.snapshot) throw new Error("snapshot-changed");
    if (!isRelationshipReviewResponse(result, request, runtime)) throw new Error("invalid-response");
    const saved = await requestWorkingData("get-check", { candidateKey: candidate.key });
    controller.signal.throwIfAborted();
    if (getRelationshipReviewSnapshot(candidate) !== active.snapshot) throw new Error("snapshot-changed");
    if (saved?.status !== "current" || saved.accepted?.requestId !== request.requestId
      || saved.accepted.validationState !== "backend-validated") throw new Error("invalid-response");
    const confirmed = sessionFromSql({
      ...sqlWorkingData, relationshipChecks: [{ candidateKey: candidate.key, ...saved }]
    }).relationshipReviews[candidate.key];
    state.session.relationshipReviews[candidate.key] = confirmed;
    confirmSavedChanges(confirmed.checkedAt);
  } catch (error) {
    if (controller.signal.aborted && !active.reason) return;
    const code = active.reason || error.message;
    const failure = error.reviewFailure || getRelationshipReviewClientFailure(code);
    state.session.relationshipReviews[candidate.key] = { ...previousReview, status: "failed", snapshot: previousReview?.snapshot || active.snapshot, failure, checkedAt: toUtcTimestamp() };
  } finally {
    if (controller.signal.aborted && active.requestId) {
      try { await requestWorkingData("cancel-check", { candidateKey: candidate.key, requestId: active.requestId }); }
      catch (error) {
        if (error.code !== "conflict") showToast(`Relationship request completion could not be confirmed: ${error.message}`, true);
      }
    }
    clearTimeout(deadline);
    clearInterval(timer);
    activeRelationshipReviews.delete(candidate.key);
    if (elements["relationship-review-stop"]) elements["relationship-review-stop"].hidden = activeRelationshipReviews.size === 0;
    renderDecisionOutputs();
  }
}

function isActionableDecision(decision) {
  return ["add", "update", "retire", "restore", "exclude", "defer"].includes(decision.action)
    || decision.retireHostedRuleIds.length > 0;
}

function formatPlanAction(decision) {
  return formatRecommendation(decision.action) || "Not selected";
}

function getPlanRows(candidates = getPlanCandidates()) {
  return candidates.flatMap(candidate => [
    { candidate, linkedRule: null },
    ...getAncillaryRetirementRules(getDecision(candidate)).map(linkedRule => ({ candidate, linkedRule }))
  ]);
}

function getPlanLinkTooltip(candidate, decision = getDecision(candidate)) {
  const ids = getAncillaryRetirementRules(decision).map(rule => rule.id);
  const linkedIds = ids.length > 2 ? `${ids.slice(0, -1).join(", ")}, and ${ids.at(-1)}` : ids.join(" and ");
  const retirement = `retire the linked ${linkedIds} ${ids.length === 1 ? "rule" : "rules"}`;
  const ownerId = getEffectiveHostedRuleId(candidate);
  const primary = decision.action === "no-change" ? `Leave ${ownerId} unchanged`
    : decision.action ? `${formatRecommendation(decision.action)} ${ownerId}` : "";
  return primary ? `${primary} and ${retirement}.` : `${capitalize(retirement)} for the ${ownerId} decision.`;
}

function getAncillaryRetirementRules(decision) {
  const retirementIds = new Set(decision.retireHostedRuleIds);
  return state.bundle.catalog.rules.filter((rule) => retirementIds.has(rule.id) && rule.status === "active");
}

function canEditImplementationModels(candidate, action = getDecision(candidate).action) {
  return candidate.recommendation?.category === "implementation" && ["add", "update"].includes(action);
}

function getEffectiveHostedRuleId(candidate) {
  return candidate.assessment.proposedHostedRuleId || candidate.assessment.targetHostedRuleId || candidate.assessment.assessmentId;
}

function getCatalogStatus(candidate) {
  if (candidate.catalogMapping.state === "active") return { key: "mapped", label: "Mapped", rules: candidate.mappedHostedRules };
  if (candidate.catalogMapping.state === "retired") return { key: "retired", label: "Retired", rules: candidate.mappedHostedRules };
  return { key: "unmapped", label: "Not Mapped", rules: [] };
}

function renderCatalogStatusBadge(catalogStatus) {
  return `<span class="ui-badge status-capsule catalog-status ${escapeHtml(catalogStatus.key)}"><span>${escapeHtml(catalogStatus.label)}</span></span>`;
}

function renderDetailHeaderActions(statuses) {
  return `
    <div class="detail-header-actions">
      <span class="assessment-title-statuses">${statuses}</span>
      <button class="scroll-edge-button clickable detail-back-to-top" type="button" data-detail-back-to-top aria-label="Back to top" data-workbench-tooltip="Back to top" disabled>${icon("chevron-up")}</button>
    </div>
  `;
}

function renderCurrentHostedRules(catalogStatus) {
  if (!catalogStatus.rules.length) return "";
  return catalogStatus.rules.map((rule) => {
    return `<div class="current-hosted-rule">
      <div class="current-hosted-rule-heading"><span class="section-label">Current Hosted Rule: <strong class="rule-reference">${escapeHtml(rule.id)}</strong></span><span class="current-hosted-rule-statuses"><span class="ui-badge status-capsule catalog-status ${escapeHtml(rule.status)}"><span>${escapeHtml(capitalize(rule.status))}</span></span></span></div>
      <pre class="evidence-box scroll-surface">${escapeHtml(rule.text)}</pre></div>`;
  }).join("");
}

function renderRuleActionChoice(action, selectedAction) {
  return `<label class="action-option clickable ${selectedAction === action ? "selected" : ""}"><input type="radio" name="rule-action" data-rule-action="${escapeHtml(action)}" value="${escapeHtml(action)}" ${selectedAction === action ? "checked" : ""}><span>${escapeHtml(formatRecommendation(action))}</span></label>`;
}

function getAllowedActions(candidate, proposedText = defaultDecision(candidate).proposedText) {
  const catalogStatus = getCatalogStatus(candidate).key;
  const noChangeActions = hasMaintainerEditedRuleText(candidate, proposedText) ? [] : ["no-change"];
  if (catalogStatus === "mapped") {
    const hasRetirements = state.session.decisions[candidate.key]?.retireHostedRuleIds?.length > 0;
    const actions = isCurrentMappedNoChangeNoOp(candidate) && !hasRetirements ? [] : noChangeActions;
    if (hasHostedTextChange(candidate, proposedText)) actions.push("update");
    return [...actions, "retire", "defer"];
  }
  if (catalogStatus === "retired") return [...noChangeActions, "restore", "defer"];
  return [...noChangeActions, "add", "exclude", "defer"];
}

function isCurrentMappedNoChangeNoOp(candidate) {
  return candidate.state === "current"
    && getCatalogStatus(candidate).key === "mapped"
    && candidate.assessment?.recommendation === "no-change"
    && candidate.recommendation.retireHostedRuleIds.length === 0
    && !getApplicabilityOverride(candidate);
}

function canSelectCandidateForPlan(candidate, decision = getDecision(candidate)) {
  return !isCurrentMappedNoChangeNoOp(candidate) || isPromotionAction(decision.action) || decision.retireHostedRuleIds.length > 0;
}

function getCurrentHostedText(candidate) {
  return getCatalogStatus(candidate).rules[0]?.text || "";
}

function hasHostedTextChange(candidate, proposedText) {
  const normalize = (value) => String(value || "").replace(/\r\n/g, "\n");
  return normalize(getCurrentHostedText(candidate)) !== normalize(proposedText);
}

function getDefaultPlanAction(candidate, recommendation) {
  const allowedActions = getAllowedActions(candidate, defaultDecision(candidate).proposedText);
  if (isPromotionAction(recommendation) && allowedActions.includes(recommendation)) return recommendation;
  if (allowedActions.includes("restore")) return "restore";
  if (allowedActions.includes("update")) return "update";
  if (allowedActions.includes("add")) return "add";
  return "no-change";
}

function isPromotionAction(action) {
  return ["add", "update", "retire", "restore"].includes(action);
}

function getBaselineAssessment(candidate, decision) {
  const assessment = decision.assessment || candidate.assessment;
  if (assessment?.status !== "evaluated" || !assessment.selectionRationale?.trim() || !assessment.summary?.trim()) return null;
  const factors = assessment.selectionFactors;
  const valid = factors
    && FACTORS.every(([name]) => Number.isInteger(factors[name]) && factors[name] >= 0 && factors[name] <= 5)
    && ["add", "update", "retire", "restore", "no-change", "exclude", "defer"].includes(assessment.recommendation)
    && Number.isInteger(assessment.guardedTokenDelta)
    && typeof assessment.hostedApplicable === "boolean"
    && Boolean(assessment.applicabilityRationale?.trim())
    && Boolean(assessment.hostedCategory)
    && assessment.sourceContentSha256 === candidate.hash;
  return valid ? { ...assessment, factors, rationale: assessment.selectionRationale } : null;
}

function getAssessment(candidate, decision = getDecision(candidate)) {
  return getBaselineAssessment(candidate, decision);
}

function updateDecision(candidate, changes) {
  const current = getDecision(candidate);
  if (changes.inPlan === true && !canSelectCandidateForPlan(candidate, { ...current, ...changes })) return;
  const { assessment, ...maintainerDecision } = current;
  const promotesManualMembership = changes.inPlan === true
    || (current.inPlan && current.planMembershipSource === "bulk" && Object.keys(changes).some((key) => key !== "inPlan"));
  if (promotesManualMembership) removeCandidateFromBulkOperations(candidate.key);
  saveDecision(candidate, {
    ...maintainerDecision,
    ...changes,
    ...(promotesManualMembership ? createPlanMembership("manual") : {})
  });
}

function removePlanMembership(candidate) {
  const { assessment, ...maintainerDecision } = getDecision(candidate);
  prepareRuleIssueRestore([candidate.key]);
  removeCandidateFromBulkOperations(candidate.key);
  saveDecision(candidate, { ...maintainerDecision, ...createPlanMembership() });
}

function removeCandidateFromBulkOperations(candidateKey, session = state.session) {
  session.bulkOperations = session.bulkOperations
    .map((operation) => ({ ...operation, candidateKeys: operation.candidateKeys.filter((key) => key !== candidateKey) }))
    .filter((operation) => operation.candidateKeys.length > 0);
}

function restoreBulkOperationMembership(candidateKey, operationSnapshot) {
  if (!operationSnapshot) return;
  const existing = state.session.bulkOperations.find((operation) => operation.id === operationSnapshot.id);
  if (existing) {
    if (!existing.candidateKeys.includes(candidateKey)) {
      existing.candidateKeys.push(candidateKey);
    }
    return;
  }
  state.session.bulkOperations.push({
    ...operationSnapshot,
    candidateKeys: [candidateKey]
  });
}

function clearCandidateDecision(candidateKey) {
  delete state.session.decisions[candidateKey];
}

function hasOriginalRuleResetChanges(candidate, proposedText = getDecision(candidate).proposedText) {
  const decision = getDecision(candidate);
  return hasMaintainerEditedRuleText(candidate, proposedText) || hasMaintainerEditedRuleText(candidate) ||
    decision.action !== defaultDecision(candidate).action || Boolean(decision.rationale) || decision.inPlan;
}

async function persistProposedRuleText(candidate, proposedText, restoreOriginal = false) {
  if (!restoreOriginal && proposedText === getDecision(candidate).proposedText) return true;
  const savedDecision = () => {
    const decision = getDecision(candidate);
    return JSON.stringify({ sourceHash: decision.sourceHash, proposedText: decision.proposedText, ...sqlDecisionFields(decision) });
  };
  const before = savedDecision();
  const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  const editorText = editor?.value;
  const assertCurrent = () => {
    if (savedDecision() !== before || (editor?.isConnected && editor.value !== editorText)) {
      throw new Error("The draft changed. Review the wording and try again.");
    }
  };
  const nextSession = structuredClone(state.session);
  const { assessment, ...decision } = restoreOriginal ? defaultDecision(candidate) : getDecision(candidate);
  const updatedAt = toUtcTimestamp();
  nextSession.decisions[candidate.key] = {
    ...decision,
    action: getAllowedActions(candidate, proposedText).includes(decision.action) ? decision.action : null,
    proposedText,
    sourceHash: candidate.hash,
    updatedAt
  };
  nextSession.updatedAt = updatedAt;
  if (proposedText !== getDecision(candidate).proposedText && nextSession.relationshipReviews[candidate.key]) {
    nextSession.relationshipReviews[candidate.key].status = "stale";
  }
  if (restoreOriginal) removeCandidateFromBulkOperations(candidate.key, nextSession);
  try {
    await persistSession(nextSession, assertCurrent, {
      operation: restoreOriginal ? "restore" : "save-wording", candidateKey: candidate.key, proposedText
    });
    state.session = nextSession;
    return true;
  } catch (error) {
    showToast(`Rule wording was not saved: ${error.message}`, true);
    return false;
  }
}

async function resetOriginalRule(candidate) {
  const content = elements["assessment-panel"].querySelector(".assessment-content");
  const scrollTop = content?.scrollTop || 0;
  if (!await persistProposedRuleText(candidate, defaultDecision(candidate).proposedText, true)) return;
  renderAll();
  showCandidatePane("details");
  const refreshedContent = elements["assessment-panel"].querySelector(".assessment-content");
  if (refreshedContent) refreshedContent.scrollTop = scrollTop;
  elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]')?.focus({ preventScroll: true });
  showToast("Original rule proposal restored.");
}

function openWorkbenchDialog({ name, title, iconMarkup, bodyHtml, trigger, warning = false, actions = [], closeLabel = "Close confirmation", focusTarget = () => trigger }) {
  if (document.querySelector(`[data-${name}-dialog]`)) return;
  if (typeof iconMarkup !== "string" || !iconMarkup.trim()) throw new Error("Dialog requires an explicit icon");
  const dialog = document.createElement("dialog");
  dialog.className = `modal-dialog${warning ? " modal-dialog-warning" : ""}`;
  dialog.setAttribute(`data-${name}-dialog`, "");
  dialog.setAttribute("aria-labelledby", `${name}-dialog-title`);
  dialog.innerHTML = `<div class="modal-dialog-heading"><div class="modal-dialog-title">${iconMarkup}<h2 id="${name}-dialog-title">${escapeHtml(title)}</h2></div><button class="titlebar-icon clickable" type="button" data-dialog-close aria-label="${escapeHtml(closeLabel)}" data-workbench-tooltip="${escapeHtml(closeLabel)}">${icon("close")}</button></div><div class="modal-dialog-content scroll-surface">${bodyHtml}</div>`;
  const close = dialog.querySelector("[data-dialog-close]");
  close.addEventListener("click", () => dialog.close());
  if (actions.length) {
    const buttons = document.createElement("div");
    buttons.className = "modal-dialog-actions";
    for (const action of actions) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `button ${action.variant} clickable`;
      if (action.attribute) button.setAttribute(action.attribute, "");
      button.innerHTML = `${action.iconMarkup || ""}<span class="button-label">${escapeHtml(action.label)}</span>`;
      button.addEventListener("click", async () => {
        if (!dialog.open) return;
        dialog.close();
        await action.onConfirm?.();
      });
      buttons.append(button);
    }
    dialog.querySelector(".modal-dialog-content").append(buttons);
  }
  dialog.addEventListener("close", () => {
    dialog.remove();
    hideStatusTooltip();
    const target = focusTarget();
    if (target?.isConnected && !target.disabled) {
      const owner = getWorkbenchTooltipOwner(target);
      workbenchTooltip.suppressedOwner = owner;
      target.focus({ preventScroll: true });
      if (!owner?.matches(":hover")) workbenchTooltip.suppressedOwner = null;
    }
  }, { once: true });
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  });
  dialog.addEventListener("click", event => {
    if (!dialog.open || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  hideStatusTooltip();
  document.body.append(dialog);
  dialog.showModal();
  (dialog.querySelector(".modal-dialog-actions button") || close).focus();
  return dialog;
}

function openOriginalRuleResetDialog(candidate, trigger) {
  const dialog = openWorkbenchDialog({
    name: "rule-reset",
    title: "Restore Original Baseline?",
    iconMarkup: customIcon("restore"),
    bodyHtml: `<p>Restore the original proposed wording and Rule Actions for <strong class="rule-reference">${escapeHtml(getEffectiveHostedRuleId(candidate))}</strong>?</p><p>This replaces this candidate's saved draft and pending edits. Other candidates are not changed.</p>`,
    trigger,
    focusTarget: () => elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]'),
    warning: true,
    actions: [
      { label: "Cancel", variant: "primary", attribute: "data-rule-reset-cancel" },
      {
        label: "Restore Original", variant: "review", attribute: "data-rule-reset-confirm", iconMarkup: customIcon("restore"),
        onConfirm: async () => {
          const current = getActiveCandidate();
          if (current?.key === candidate.key) await resetOriginalRule(current);
        }
      }
    ]
  });
  if (dialog) {
    dialog.dataset.candidateKey = candidate.key;
    dialog.querySelector("[data-dialog-close]").setAttribute("data-rule-reset-cancel", "");
  }
}

function openScoringLegendDialog(trigger) {
  const key = trigger.closest("[data-assessment-candidate]")?.dataset.assessmentCandidate;
  const candidate = state.assessedCandidates.find(item => item.key === key);
  if (!candidate) return;
  const decision = getDecision(candidate);
  const evidence = getAssessment(candidate, decision) || getBaselineAssessment(candidate, decision);
  const factors = evidence.selectionFactors || evidence.factors;
  const priority = calculateImpact(factors);
  const contributions = FACTORS.map(([name, label, , kind, weight]) => ({ label, kind, rating: Number(factors[name]), weight, points: weight * Number(factors[name]) }));
  const valuePoints = contributions.filter(item => item.kind === "value").reduce((total, item) => total + item.points, 0);
  const riskPoints = -contributions.filter(item => item.kind === "penalty").reduce((total, item) => total + item.points, 0);
  const total = valuePoints - riskPoints;
  const summary = total < 0
    ? `${valuePoints} value points - ${riskPoints} risk points = ${total}. The Priority Score has a minimum of 0.`
    : `${valuePoints} value points - ${riskPoints} risk points = ${priority} Priority Score`;
  const dialog = openWorkbenchDialog({
    name: "scoring-legend",
    title: "Assessment Details Legend",
    iconMarkup: icon("json"),
    trigger,
    closeLabel: "Close assessment details legend",
    bodyHtml: `<div class="assessment-legend-sections">
      <section class="assessment-legend-section">
        <strong>Priority Score:</strong>
        <p>A weighted score from 0 to 100. Higher means a stronger candidate to consider, not an instruction to add the rule.</p>
        <div class="assessment-legend-key"><strong>Assessed Priority:</strong>
          <span><i class="legend-swatch priority-low" aria-hidden="true"></i>Low payoff</span>
          <span><i class="legend-swatch priority-potential" aria-hidden="true"></i>Potential value</span>
          <span><i class="legend-swatch priority-promising" aria-hidden="true"></i>Promising</span>
          <span><i class="legend-swatch priority-strong" aria-hidden="true"></i>Strong</span>
        </div>
      </section>
      <section class="assessment-legend-section"><strong>Token Cost:</strong><p>Estimated space your selected change adds (+) or frees (-).</p></section>
      <section class="assessment-legend-section"><strong>Token Headroom:</strong><p>Room left after your planned changes and the action selected here. Below zero means over budget.</p></section>
      <hr class="assessment-legend-divider">
      <section class="assessment-legend-section"><strong>Rule Value:</strong>
        <p>How much useful guidance this rule could add. Higher ratings mean a stronger reason to include it.</p>
        <div class="assessment-legend-key"><strong>Assessed Value:</strong>
          <span><i class="legend-swatch value-low" aria-hidden="true"></i>Low</span>
          <span><i class="legend-swatch value-moderate" aria-hidden="true"></i>Moderate</span>
          <span><i class="legend-swatch value-high" aria-hidden="true"></i>Strong</span>
        </div>
      </section>
      <section class="assessment-legend-section"><strong>Review Risk:</strong>
        <p>What could reduce the rule's value: unhelpful review comments or guidance that is already covered. Higher ratings mean more concern.</p>
        <div class="assessment-legend-key"><strong>Assessed Risk:</strong>
          <span><i class="legend-swatch risk-low" aria-hidden="true"></i>Low</span>
          <span><i class="legend-swatch risk-moderate" aria-hidden="true"></i>Moderate</span>
          <span><i class="legend-swatch risk-high" aria-hidden="true"></i>High</span>
        </div>
      </section>
    </div>
    <section class="assessment-legend-breakdown evidence-disclosure">
      <div class="evidence-disclosure-heading"><strong>Why does this rule have a priority score of ${priority}?</strong>
        <button class="titlebar-icon clickable evidence-disclosure-toggle" type="button" data-assessment-score-toggle aria-controls="assessment-score-breakdown" aria-expanded="false" aria-label="Expand score breakdown" data-workbench-tooltip="Expand score breakdown">${icon("chevron-down")}</button>
      </div>
      <div id="assessment-score-breakdown" class="evidence-disclosure-body" hidden>
        <p>A rating multiplied by its weight gives the points. Value adds points; risk and existing coverage subtract them.</p>
        <table class="assessment-legend-table"><thead><tr><th scope="col">Factor</th><th scope="col">Rating</th><th scope="col">Weight</th><th scope="col">Points</th></tr></thead>
          <tbody>${contributions.map(item => `<tr><th scope="row">${escapeHtml(item.label)}</th><td>${item.rating}</td><td>${Math.abs(item.weight)}</td><td>${item.points > 0 ? "+" : ""}${item.points}</td></tr>`).join("")}</tbody>
        </table>
        <p class="assessment-legend-total">${summary}</p>
      </div>
    </section>`
  });
  if (!dialog) return;
  dialog.querySelector("[data-dialog-close]").setAttribute("data-scoring-legend-close", "");
  const toggle = dialog.querySelector("[data-assessment-score-toggle]");
  const breakdown = dialog.querySelector("#assessment-score-breakdown");
  toggle.addEventListener("click", () => {
    breakdown.hidden = !breakdown.hidden;
    const expanded = !breakdown.hidden;
    const action = `${expanded ? "Collapse" : "Expand"} score breakdown`;
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.setAttribute("aria-label", action);
    setWorkbenchTooltip(toggle, action);
    toggle.innerHTML = icon(expanded ? "chevron-up" : "chevron-down");
  });
}

function saveDecision(candidate, decision) {
  if (decision) {
    const { assessment, ...maintainerDecision } = decision;
    state.session.decisions[candidate.key] = {
      ...maintainerDecision,
      sourceHash: candidate.hash,
      updatedAt: toUtcTimestamp()
    };
  } else {
    clearCandidateDecision(candidate.key);
  }
  state.session.updatedAt = toUtcTimestamp();
  persistSession(state.session, null, {
    operation: decision ? "save-decisions" : "reset", candidateKey: candidate.key, candidateKeys: [candidate.key]
  });
  renderBulkActions();
  renderDecisionOutputs();
}

function clearCandidateSelection(candidate) {
  if (state.activeKey === candidate.key) state.activeKey = null;
  if (state.assessmentActiveKey === candidate.key) state.assessmentActiveKey = null;
  state.rationaleReturnView = null;
}

async function updateOverrideLifecycle(candidate, override, decision) {
  if (override) state.session.applicabilityOverrides[candidate.key] = structuredClone(override);
  else delete state.session.applicabilityOverrides[candidate.key];
  if (decision) {
    const { assessment, ...maintainerDecision } = decision;
    state.session.decisions[candidate.key] = {
      ...maintainerDecision,
      sourceHash: candidate.hash,
      updatedAt: toUtcTimestamp()
    };
  } else {
    clearCandidateDecision(candidate.key);
  }
  clearCandidateSelection(candidate);
  state.session.updatedAt = toUtcTimestamp();
  refreshEffectiveCandidates();
  await persistSession(state.session, null, {
    operation: override ? "save-override" : "remove-override", candidateKey: candidate.key,
    ...(override ? { rationale: override.rationale } : {})
  });
  renderAll();
  showCandidatePane("candidates");
}

async function resetCandidate(candidate) {
  removeCandidateFromBulkOperations(candidate.key);
  if (getApplicabilityOverride(candidate)) {
    await updateOverrideLifecycle(candidate, null, null);
    return;
  }
  saveDecision(candidate, null);
  clearCandidateSelection(candidate);
  await persistencePromise;
  renderAll();
  showCandidatePane("candidates");
}

function renderDecisionOutputs() {
  syncCandidateTreeRows();
  const candidate = getActiveCandidate();
  if (candidate) syncProposedRuleControls(candidate);
  renderRuleIssues();
  renderMetrics();
  renderPlan();
  renderCapacity();
  renderPreview();
  renderCounts();
  refreshPresentation();
}

function calculateImpact(factors) {
  const score = FACTORS.reduce((total, [name, , , , weight]) => total + weight * factors[name], 0);
  return Math.max(0, score);
}

function getPriorityClass(score) {
  return score <= 25 ? "priority-low" : score <= 49 ? "priority-potential" : score <= 75 ? "priority-promising" : "priority-strong";
}

function estimateGuardedTokens(text) {
  const estimated = Math.ceil(String(text || "").length / 4);
  return Math.ceil(estimated * (1 + state.bundle.guidanceCapacity.safetyMarginPercent / 100));
}

function getAssessmentTokenValue(candidate, assessment, decision = getDecision(candidate)) {
  if (!getApplicabilityOverride(candidate) || assessment.guardedTokenDelta !== 0) return assessment.guardedTokenDelta;
  return estimateGuardedTokens(decision.proposedText || candidate.text);
}

function getActionTokenDelta(candidate, action, decision = getDecision(candidate)) {
  if (!isPromotionAction(action)) return 0;
  if (action === "retire") return -estimateGuardedTokens(getCurrentHostedText(candidate));
  const assessment = getAssessment(candidate, decision);
  if (assessment && assessment.guardedTokenDelta !== 0) return assessment.guardedTokenDelta;
  const proposedTokens = estimateGuardedTokens(decision.proposedText || candidate.text);
  if (action === "update") return proposedTokens - estimateGuardedTokens(getCurrentHostedText(candidate));
  return proposedTokens;
}

function getDecisionTokenDelta(candidate, decision = getDecision(candidate)) {
  const retirementDelta = getAncillaryRetirementRules(decision)
    .reduce((sum, rule) => sum - estimateGuardedTokens(rule.text), 0);
  return getActionTokenDelta(candidate, decision.action, decision) + retirementDelta;
}

function getCandidateTokenValue(candidate, assessment) {
  const decision = getDecision(candidate);
  if (getApplicabilityOverride(candidate)) {
    if (decision.action === "retire") return -estimateGuardedTokens(getCurrentHostedText(candidate));
    return getAssessmentTokenValue(candidate, assessment, decision);
  }
  if (assessment.recommendation === "retire") return -estimateGuardedTokens(getCurrentHostedText(candidate));
  if (["add", "update", "restore"].includes(assessment.recommendation)) return assessment.guardedTokenDelta;
  return estimateGuardedTokens(getCurrentHostedText(candidate));
}

function formatCandidateTokenValue(candidate, assessment) {
  const value = getCandidateTokenValue(candidate, assessment);
  if (getApplicabilityOverride(candidate)) return isActionableDecision(getDecision(candidate)) ? formatSignedNumber(value) : formatNumber(value);
  return ["add", "update", "retire", "restore"].includes(assessment.recommendation) ? formatSignedNumber(value) : formatNumber(value);
}

function renderAll(shouldRenderAssessment = true) {
  if (!state.bundle || !state.session) return;
  renderTarget();
  renderMetrics();
  renderCandidateList();
  if (shouldRenderAssessment) renderAssessment();
  renderAssessmentResults();
  renderRuleIssues();
  renderPlan();
  renderCapacity();
  renderPreview();
  renderCounts();
  refreshPresentation();
}

function renderTarget() {
  const target = globalThis.__HOSTED_RULE_WORKBENCH__?.targetRepository;
  if (target?.status === "validated") {
    const targetLabel = `${target.repository} ${target.branch}@${target.commit.slice(0, 8)}`;
    const behindBy = Number(target.behindBy) || 0;
    const aheadBy = Number(target.aheadBy) || 0;
    const syncIndicators = [];
    if (behindBy > 0) syncIndicators.push(`↓ ${behindBy}`);
    if (aheadBy > 0) syncIndicators.push(`↑ ${aheadBy}`);
    elements["status-target"].removeAttribute("title");
    elements["status-target"].removeAttribute("data-truncation-tooltip");
    workbenchStatusBar.update("target", {
      text: targetLabel,
      tooltip: [targetLabel, ...syncIndicators].join(" | "),
      ariaLabel: `${targetLabel}.${behindBy > 0 ? ` ${behindBy} commits behind ${target.upstreamRepository} ${target.upstreamBranch}.` : ""}${aheadBy > 0 ? ` ${aheadBy} commits ahead.` : ""}`,
      kind: behindBy > 0 ? "warning" : "standard"
    });
    return;
  }
  const reason = target?.reason || "Promotion target could not be resolved";
  workbenchStatusBar.update("target", { text: "Target unavailable", tooltip: reason, ariaLabel: reason, kind: "error" });
}

function renderMetrics() {
  const excludedCount = getActiveExcludedCandidates().length;
  const capacity = getGuidanceCapacityProjection();
  workbenchStatusBar.update("excluded", { text: formatNumber(excludedCount) });
  workbenchStatusBar.update("mapped", { text: formatNumber(state.candidates.filter((candidate) => getCatalogStatus(candidate).key === "mapped").length) });
  workbenchStatusBar.update("unmapped", { text: formatNumber(state.candidates.filter((candidate) => getCatalogStatus(candidate).key === "unmapped").length) });
  workbenchStatusBar.update("capacity", { text: formatNumber(capacity.projectedHeadroomTokens) });
  const openIssues = getOpenRuleIssues();
  const issueCount = openIssues.length;
  const issueSummary = formatRuleIssueSummary(openIssues);
  workbenchStatusBar.update("ruleIssues", {
    text: formatNumber(issueCount),
    tooltip: issueSummary,
    ariaLabel: `Open ${formatCountLabel(issueCount, "Rule Issue")}. ${issueSummary}`,
    hidden: false,
    kind: issueCount > 0 ? "warning" : "standard"
  });
  renderValidationIssues();
}

function getFilteredCandidates() {
  const query = state.queries["candidate-sources"].trim().toLowerCase();
  const catalogStatusFilter = getCandidateCatalogStatusFilter(query);
  return state.candidates.filter((candidate) => {
    if (catalogStatusFilter && getCatalogStatus(candidate).key !== catalogStatusFilter) return false;
    if (!query || catalogStatusFilter) return true;
    return [getEffectiveHostedRuleId(candidate), candidate.id, candidate.title, candidate.sourceId, candidate.sourceTitle, candidate.sourcePath, candidate.text, candidate.category, candidate.sourceLabel,
      ...candidate.members.flatMap((member) => [member.source.id, member.source.title, member.source.location, member.source.text, member.assessment.sourceMeaning, member.meaningCoverageRationale])]
      .some((value) => String(value || "").toLowerCase().includes(query));
  });
}

function getCandidateCatalogStatusFilter(query = state.queries["candidate-sources"].trim().toLowerCase()) {
  const match = /^status:(mapped|unmapped)$/.exec(query);
  return match?.[1] || null;
}

function getBestCandidateSearchMatch() {
  const query = state.queries["candidate-sources"].trim().toLowerCase();
  if (!query) return null;
  const rank = (candidate) => {
    const values = [getEffectiveHostedRuleId(candidate), candidate.id, candidate.sourceId, candidate.title, candidate.sourceTitle]
      .map((value) => String(value || "").toLowerCase());
    if (values.some((value) => value === query)) return 0;
    if (values.some((value) => value.startsWith(query))) return 1;
    return 2;
  };
  return getFilteredCandidates().sort((left, right) => rank(left) - rank(right) || getEffectiveHostedRuleId(left).localeCompare(getEffectiveHostedRuleId(right)))[0] || null;
}

function revealCandidateInTree(key) {
  if (!candidateHierarchicalView) return null;
  const node = candidateHierarchicalView.model.nodes.find((item) => item.data?.candidate?.key === key);
  if (!node) return null;
  let changed = false;
  for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
    if (!ancestor.children.length || ancestor.expanded) continue;
    ancestor.expanded = true;
    candidateExpansionState.set(ancestor.id, true);
    changed = true;
  }
  if (changed) {
    candidateHierarchicalView.model.flatten();
    candidateHierarchicalView.layout.recalculate();
    candidateHierarchicalView.renderNaturalRows();
    candidateHierarchicalView.stickyController.update();
  }
  return node;
}

function navigateCandidateSearch({ scroll = true } = {}) {
  elements["candidate-list"].querySelectorAll(".candidate-tree-row.search-match").forEach((row) => row.classList.remove("search-match"));
  const candidate = getBestCandidateSearchMatch();
  if (!candidate) return;
  if (candidateHierarchicalView) {
    const node = revealCandidateInTree(candidate.key);
    if (!node) return;
    const row = elements["candidate-list"].querySelector(`[data-candidate-key="${CSS.escape(candidate.key)}"]`);
    row?.classList.add("search-match");
    if (scroll) elements["candidate-list"].scrollTop = Math.max(0, node.layoutTop - (elements["candidate-list"].clientHeight - node.rowHeight) / 2);
    return;
  }
  const row = elements["candidate-list"].querySelector(`[data-candidate-key="${CSS.escape(candidate.key)}"]`);
  if (!row) return;
  for (let ancestor = row.parentElement; ancestor && ancestor !== elements["candidate-list"]; ancestor = ancestor.parentElement) {
    if (ancestor.matches("details.candidate-category, details.candidate-source-root")) ancestor.setAttribute("open", "");
  }
  row.classList.add("search-match");
  if (scroll) row.scrollIntoView({ block: "center" });
}

function getBulkActionCandidates(recommendationScope) {
  const recommendations = recommendationScope === "actionable" ? ["add", "update"] : [recommendationScope];
  return getFilteredCandidates().filter((candidate) => {
    if (state.session.decisions[candidate.key]) return false;
    const decision = getDecision(candidate);
    const assessment = getAssessment(candidate, decision);
    return !decision.inPlan
      && assessment && recommendations.includes(assessment.recommendation)
      && getAllowedActions(candidate, decision.proposedText).includes(assessment.recommendation);
  });
}

function getLatestBulkOperation() {
  return state.session.bulkOperations.at(-1) || null;
}

function renderBulkActions() {
  const identity = getValidatedCodeOwnerIdentity();
  const unavailableReason = globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.";
  const filtered = getFilteredCandidates();
  const addCandidates = getBulkActionCandidates("add");
  const updateCandidates = getBulkActionCandidates("update");
  const actionableCandidates = getBulkActionCandidates("actionable");
  elements["bulk-scope-count"].textContent = formatCountLabel(filtered.length, "Candidate");
  elements["bulk-add-count"].textContent = formatCountLabel(addCandidates.length, "Candidate");
  elements["bulk-update-count"].textContent = formatCountLabel(updateCandidates.length, "Candidate");
  elements["bulk-actionable-count"].textContent = formatCountLabel(actionableCandidates.length, "Candidate");
  const setBulkCommandState = (selector, count) => {
    const button = elements["bulk-actions"].querySelector(selector);
    button.disabled = !identity || count === 0;
    setWorkbenchTooltip(button, identity ? "" : unavailableReason);
  };
  setBulkCommandState('[data-bulk-scope="add"]', addCandidates.length);
  setBulkCommandState('[data-bulk-scope="update"]', updateCandidates.length);
  setBulkCommandState('[data-bulk-scope="actionable"]', actionableCandidates.length);
  const latest = getLatestBulkOperation();
  elements["bulk-undo"].disabled = !identity || !latest;
  setWorkbenchTooltip(elements["bulk-undo"], identity ? "" : unavailableReason);
  elements["bulk-undo-count"].textContent = latest ? formatCountLabel(latest.candidateKeys.length, "Candidate") : "None";
  elements["bulk-actions-note"].textContent = identity
    ? "Bulk actions accept evaluated recommendations with attributed decision rationale."
    : unavailableReason;
}

function handleBulkActionsClick(event) {
  const scopeButton = event.target.closest("[data-bulk-scope]");
  if (scopeButton) {
    applyBulkSelection(scopeButton.dataset.bulkScope);
    return;
  }
  if (event.target.closest("[data-bulk-undo]")) undoBulkOperation(getLatestBulkOperation()?.id);
}

function handleBulkActionsMouseLeave() {
  elements["bulk-actions"].removeAttribute("open");
}

function renderBulkSelectionOutputs() {
  syncCandidateTreeRows();
  renderBulkActions();
  renderAssessment();
  renderDecisionOutputs();
}

function getBulkDecisionRationale(candidate, recommendation) {
  if (recommendation === "add") {
    const coverage = getCatalogStatus(candidate).key === "retired"
      ? "has only retired Hosted catalog coverage"
      : "has no active Hosted catalog mapping";
    return `Bulk accepted the AI recommendation to Add. This candidate is applicable and ${coverage}.`;
  }
  if (recommendation === "update") {
    return "Bulk accepted the AI recommendation to Update. This candidate is applicable, has active Hosted catalog coverage, and the evaluated source guidance differs.";
  }
  throw new Error(`Unsupported bulk recommendation: ${recommendation}`);
}

function applyBulkSelection(recommendationScope) {
  const identity = getValidatedCodeOwnerIdentity();
  if (!identity) {
    showToast(globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.", true);
    return;
  }
  const candidates = getBulkActionCandidates(recommendationScope);
  if (!candidates.length) return;
  const selections = candidates.map((candidate) => {
    const decision = getDecision(candidate);
    const assessment = getAssessment(candidate, decision);
    if (!assessment) throw new Error("A current complete assessment is required before accepting bulk recommendations");
    delete decision.assessment;
    return { candidate, decision, recommendation: assessment.recommendation };
  });
  const operation = {
    id: crypto.randomUUID(),
    createdAt: toUtcTimestamp(),
    action: recommendationScope,
    candidateKeys: candidates.map((candidate) => candidate.key)
  };
  state.session.bulkOperations.push(operation);
  selections.forEach(({ candidate, decision, recommendation }) => {
    state.session.decisions[candidate.key] = {
      ...decision,
      action: recommendation,
      rationale: getBulkDecisionRationale(candidate, recommendation),
      ...createPlanMembership("bulk", operation.id),
      sourceHash: candidate.hash,
      updatedAt: operation.createdAt
    };
  });
  state.session.updatedAt = operation.createdAt;
  persistSession(state.session, null, {
    operation: "save-bulk", operationId: operation.id, action: recommendationScope, candidateKeys: operation.candidateKeys
  });
  elements["bulk-actions"].removeAttribute("open");
  renderBulkSelectionOutputs();
  showToast(`${formatCountLabel(candidates.length, "Candidate")} added to the promotion plan.`);
}

function undoBulkOperation(operationId) {
  if (!getValidatedCodeOwnerIdentity()) {
    showToast(globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.", true);
    return;
  }
  const operation = state.session.bulkOperations.find((item) => item.id === operationId);
  if (!operation) return;
  let removed = 0;
  operation.candidateKeys.forEach((key) => {
    const decision = state.session.decisions[key];
    if (decision?.planMembershipSource !== "bulk" || decision.bulkOperationId !== operation.id) return;
    clearCandidateDecision(key);
    removed += 1;
  });
  state.session.bulkOperations = state.session.bulkOperations.filter((item) => item.id !== operation.id);
  state.session.updatedAt = toUtcTimestamp();
  persistSession(state.session, null, {
    operation: "undo-bulk", operationId, storeId: operation.storeId, expectedRevision: operation.revision
  });
  renderBulkSelectionOutputs();
  showToast(`${formatCountLabel(removed, "Candidate")} removed by bulk Undo.`);
}

function getPlanUndoCandidates(scope) {
  const candidates = getPlanCandidates();
  return scope === "all"
    ? candidates
    : candidates.filter((candidate) => getDecision(candidate).planMembershipSource === scope);
}

function handlePlanUndoMenuClick(event) {
  if (event.target.closest("summary") && elements["plan-undo-trigger"].getAttribute("aria-disabled") === "true") {
    event.preventDefault();
    return;
  }
  const command = event.target.closest("[data-plan-undo-scope]");
  if (!command || command.disabled) return;
  undoPlan(command.dataset.planUndoScope);
}

async function undoPlan(scope) {
  if (!["all", "manual", "bulk", "override"].includes(scope)) return;
  const candidates = getPlanUndoCandidates(scope);
  if (!candidates.length) return;
  prepareRuleIssueRestore(candidates.map((candidate) => candidate.key));
  candidates.forEach((candidate) => {
    removeCandidateFromBulkOperations(candidate.key);
    clearCandidateDecision(candidate.key);
    delete state.session.applicabilityOverrides[candidate.key];
    clearCandidateSelection(candidate);
  });
  state.session.updatedAt = toUtcTimestamp();
  refreshEffectiveCandidates();
  elements["plan-undo-menu"].removeAttribute("open");
  await persistSession(state.session, null, { operation: "undo-plan", scope, candidateKeys: candidates.map(candidate => candidate.key) });
  renderAll();
  showCandidatePane("candidates");
  showToast(`${formatCountLabel(candidates.length, "Candidate")} removed and reset.`);
}

function getCandidateDecoration(candidate) {
  const selected = getDecision(candidate).inPlan;
  if (!selected) return null;
  const ready = getPlanReadiness(candidate).ready;
  return {
    status: ready ? "ready" : "needs-input",
    description: ready ? "Selected, ready for promotion" : "Selected, needs input before promotion"
  };
}

function getCandidateAggregateDecoration(candidates) {
  const selected = candidates.filter((candidate) => getDecision(candidate).inPlan);
  if (!selected.length) return null;
  const needsInput = selected.filter((candidate) => !getPlanReadiness(candidate).ready).length;
  return {
    status: needsInput ? "needs-input" : "ready",
    description: needsInput
        ? `${formatNumber(selected.length)} selected, ${formatNumber(needsInput)} ${needsInput === 1 ? "needs" : "need"} input`
        : `${formatNumber(selected.length)} selected, all ready for promotion`
  };
}

function renderCandidateDecoration(decoration, className, includeTooltip = true) {
  const hidden = decoration ? "" : " hidden";
  const tooltip = decoration && includeTooltip ? ` data-workbench-tooltip="${escapeHtml(decoration.description)}"` : "";
  const description = decoration ? escapeHtml(decoration.description) : "";
  return `<svg class="codicon ${className}" aria-hidden="true"${tooltip}${hidden}><use href="sprite/sprite.svg#codicon-diff-modified"></use></svg><span class="candidate-decoration-description sr-only">${description}</span>`;
}

function renderCandidateAggregateDecoration(decoration) {
  return renderCandidateDecoration(decoration, "candidate-parent-decoration-icon", false);
}

function renderCandidateAggregateAttributes(decoration) {
  return decoration ? ` data-selection-status="${decoration.status}"` : "";
}

function renderCandidateCountBadge(count, singular, decoration) {
  const tooltip = decoration ? ` data-workbench-tooltip="${escapeHtml(decoration.description)}"` : "";
  return `<span class="ui-badge count-badge type-compact"${tooltip}>${formatCountLabel(count, singular)}</span>`;
}

function candidateAggregateClass(decoration) {
  return decoration ? ` candidate-aggregate-${decoration.status}` : "";
}

function getCandidateExpansion(nodeId, expandedByDefault = false) {
  return candidateExpansionState.has(nodeId) ? candidateExpansionState.get(nodeId) : expandedByDefault;
}

function buildCandidateLeafNodes(sectionKey, candidates, override = false) {
  const headerId = `candidate:header:${sectionKey}`;
  return [{
    id: headerId,
    kind: "header",
    expanded: true,
    data: { sectionKey, override },
    children: sortCandidates(candidates, getCandidateSort(sectionKey)).map((candidate) => ({
      id: `candidate:leaf:${candidate.key}`,
      kind: "leaf",
      stickyEligible: false,
      data: { candidate, override }
    }))
  }];
}

function buildCandidateFolderNode({ id, label, sourceType, candidates, sectionKey, override = false, expandedByDefault = false, extraClass = "" }) {
  return {
    id,
    kind: "folder",
    expanded: getCandidateExpansion(id, expandedByDefault || Boolean(state.queries["candidate-sources"])),
    data: { label, sourceType, candidates, decoration: getCandidateAggregateDecoration(candidates), override, extraClass },
    children: buildCandidateLeafNodes(sectionKey, candidates, override)
  };
}

function buildCandidateTreeNodes() {
  const sources = [
    ["interactive", "Interactive Toolkit"],
    ["upstream", "Contributor Guidance"],
    ["maintainer", "Maintainer Proposals"]
  ];
  const query = state.queries["candidate-sources"].trim().toLowerCase();
  const catalogStatusFilter = getCandidateCatalogStatusFilter(query);
  const visibleCandidates = catalogStatusFilter
    ? state.candidates.filter((candidate) => getCatalogStatus(candidate).key === catalogStatusFilter)
    : state.candidates;
  const overrideCandidates = visibleCandidates.filter((candidate) => getApplicabilityOverride(candidate));
  const regularCandidates = visibleCandidates.filter((candidate) => !getApplicabilityOverride(candidate));
  const protectedRules = state.protectedRules.filter((rule) => !catalogStatusFilter && (!query || [rule.id, rule.title, rule.text, rule.surfaceId, rule.provenance, rule.protectionReason, rule.sourcePath]
    .some((value) => String(value || "").toLowerCase().includes(query))));
  const nodes = [];
  if (overrideCandidates.length || protectedRules.length) {
    const overrideRootId = "candidate:source:overrides";
    const protectedRulesBySurface = protectedRules.reduce((groups, rule) => {
      (groups[rule.surfaceId] ||= []).push(rule);
      return groups;
    }, {});
    const protectedFolders = Object.entries(protectedRulesBySurface).sort(([left], [right]) => left.localeCompare(right)).map(([surfaceId, rules]) => ({
      id: `candidate:protected-folder:${surfaceId}`,
      kind: "protected-folder",
      expanded: getCandidateExpansion(`candidate:protected-folder:${surfaceId}`),
      data: { label: capitalize(surfaceId), rules },
      children: [{
        id: `candidate:protected-header:${surfaceId}`,
        kind: "protected-header",
        expanded: true,
        data: { sectionKey: `protected:${surfaceId}` },
        children: sortProtectedRules(rules, getCandidateSort(`protected:${surfaceId}`)).map((rule) => ({
          id: `candidate:protected-leaf:${rule.id}`,
          kind: "protected-leaf",
          stickyEligible: false,
          data: { rule }
        }))
      }]
    }));
    nodes.push({
      id: overrideRootId,
      kind: "source",
      expanded: getCandidateExpansion(overrideRootId),
      data: { label: "OVERRIDES", sourceType: "overrides", candidates: overrideCandidates, protectedRuleCount: protectedRules.length, decoration: getCandidateAggregateDecoration(overrideCandidates), override: true },
      children: [
        ...(protectedFolders.length ? [{
          id: "candidate:override-source:protected",
          kind: "protected-folder",
          expanded: getCandidateExpansion("candidate:override-source:protected"),
          data: { label: "PROTECTED", rules: protectedRules },
          children: protectedFolders
        }] : []),
        ...sources.map(([sourceType, label]) => {
          const sourceCandidates = overrideCandidates.filter((candidate) => candidate.sourceType === sourceType);
          if (!sourceCandidates.length) return null;
          const sourceId = `candidate:override-source:${sourceType}`;
          const origins = sourceType === "upstream"
            ? Object.entries(groupCandidatesBySource(sourceCandidates)).sort(([left], [right]) => left.localeCompare(right)).map(([, members]) => [members[0].sourceId, members[0].sourceTitle, members])
            : Object.entries(groupOverrideCandidatesByCategory(sourceCandidates)).sort(([left], [right]) => left.localeCompare(right)).map(([category, members]) => [category, category, members]);
          return {
            id: sourceId,
            kind: "folder",
            expanded: getCandidateExpansion(sourceId),
            data: { label, sourceType, candidates: sourceCandidates, decoration: getCandidateAggregateDecoration(sourceCandidates), override: true, extraClass: "override-source-folder" },
            children: origins.map(([originKey, originLabel, members]) => buildCandidateFolderNode({
              id: `candidate:override-origin:${sourceType}:${originKey}`,
              label: originLabel,
              sourceType,
              candidates: members,
              sectionKey: `overrides:${sourceType}:${originKey}`,
              override: true,
              extraClass: "override-origin-folder"
            }))
          };
        }).filter(Boolean)
      ]
    });
  }
  sources.forEach(([sourceType, label]) => {
    const candidates = regularCandidates.filter((candidate) => candidate.sourceType === sourceType);
    if (!candidates.length) return;
    const sourceId = `candidate:source:${sourceType}`;
    const groups = sourceType === "upstream" ? groupCandidatesBySource(candidates) : groupCandidatesByCategory(candidates);
    nodes.push({
      id: sourceId,
      kind: "source",
      expanded: getCandidateExpansion(sourceId, Boolean(state.queries["candidate-sources"])),
      data: { label, sourceType, candidates, decoration: getCandidateAggregateDecoration(candidates), override: false },
      children: Object.entries(groups).sort(([left], [right]) => left.localeCompare(right)).map(([groupKey, members]) => buildCandidateFolderNode({
        id: `candidate:folder:${sourceType}:${groupKey}`,
        label: sourceType === "upstream" ? members[0].sourceTitle : groupKey,
        sourceType,
        candidates: members,
        sectionKey: sourceType === "upstream" ? `upstream:${members[0].sourceId}` : `${sourceType}:${groupKey}`,
        extraClass: sourceType === "upstream" ? "contributor-document" : ""
      }))
    });
  });
  return nodes;
}

function elementFromHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function renderCandidateHierarchyRow(node) {
  if (node.kind === "header") return elementFromHtml(renderCandidateListHeader(node.data.sectionKey, node.depth));
  if (node.kind === "protected-header") return elementFromHtml(renderCandidateListHeader(node.data.sectionKey, node.depth));
  if (node.kind === "protected-leaf") return elementFromHtml(renderProtectedRuleTreeRow(node.data.rule));
  if (node.kind === "protected-folder") {
    return elementFromHtml(`
      <button class="hierarchical-parent-row candidate-folder-row candidate-protected-folder clickable" type="button" data-hierarchical-toggle aria-expanded="${node.expanded}">
        ${icon("lock")}<span class="candidate-parent-label"><strong>${escapeHtml(node.data.label)}</strong></span>${renderCandidateCountBadge(node.data.rules.length, "Rule")}
      </button>
    `);
  }
  if (node.kind === "leaf") {
    const row = elementFromHtml(renderCandidateTreeRow(node.data.candidate));
    if (node.data.override) row.classList.add("candidate-override-row");
    return row;
  }
  const { candidates, decoration, extraClass = "", label, override, protectedRuleCount = 0, sourceType } = node.data;
  const source = node.kind === "source";
  const labelHtml = source && !override
    ? renderSourceSummaryLabel(sourceType, label, decoration)
    : `<span class="candidate-parent-label"><strong>${escapeHtml(label)}</strong>${renderCandidateAggregateDecoration(decoration)}</span>`;
  const countLabel = override ? "Override" : "Candidate";
  return elementFromHtml(`
    <button class="hierarchical-parent-row ${source ? "candidate-source-row" : "candidate-folder-row"} ${extraClass}${candidateAggregateClass(decoration)} clickable" type="button" data-hierarchical-toggle aria-expanded="${node.expanded}"${renderCandidateAggregateAttributes(decoration)}>
      ${icon(source && override ? "shield" : "folder")}${labelHtml}${renderCandidateCountBadge(candidates.length + protectedRuleCount, countLabel, decoration)}
    </button>
  `);
}

function ensureCandidateHierarchicalView() {
  if (candidateHierarchicalView) return candidateHierarchicalView;
  candidateHierarchicalView = new WorkbenchHierarchicalView.HierarchicalView({
    viewport: elements["candidate-list"],
    stickyContainer: elements["candidate-sticky-stack"],
    adapter: {
      accumulateRoots: true,
      keepLastRowVisible: true,
      buildNodes: buildCandidateTreeNodes,
      getDefaultRowHeight: () => getWorkbenchPixelMetric("--tree-row-height"),
      getInput: () => state.candidates,
      shouldCascadeTransition: ({ incomingRoot, stickyNodes }) => incomingRoot.data.override === true || stickyNodes.some((node) => node.depth === 0 && node.data.override === true),
      renderRow: renderCandidateHierarchyRow,
      onRendered: scheduleTruncationTooltips,
      onExpandedChange: (node, expanded) => candidateExpansionState.set(node.id, expanded),
      handleAction: (_node, event, target) => {
        if (target !== "sticky") return;
        const sortButton = event.target.closest("[data-candidate-sort]");
        if (sortButton) updateCandidateSort(sortButton);
      }
    }
  });
  return candidateHierarchicalView;
}

function renderCandidateList() {
  renderBulkActions();
  if (!state.candidates.length) {
    candidateHierarchicalView?.destroy();
    candidateHierarchicalView = null;
    elements["candidate-list"].innerHTML = `<div class="empty-state compact"><h3>No Candidates Available</h3><p>No AI-evaluated candidates are present in this bundle.</p></div>`;
    return;
  }
  ensureCandidateHierarchicalView().setInput(state.candidates);
  navigateCandidateSearch({ scroll: false });
}

function groupOverrideCandidatesByCategory(candidates) {
  return candidates.reduce((groups, candidate) => {
    const category = candidate.sourceType === "interactive"
      ? formatHostedCategory(candidate.assessment.hostedCategory)
      : candidate.category;
    (groups[category] ||= []).push(candidate);
    return groups;
  }, {});
}

function groupCandidatesBySource(candidates) {
  return candidates.reduce((groups, candidate) => {
    (groups[candidate.sourceId] ||= []).push(candidate);
    return groups;
  }, {});
}

function renderSourceSummaryLabel(sourceType, label, decoration) {
  const revision = state.assessedCandidates.find((candidate) => candidate.sourceType === "upstream")?.revision;
  const shortCommit = revision?.resolvedCommit?.slice(0, 8);
  const provenanceLabel = revision?.repository && revision?.configuredRef && shortCommit
    ? `${revision.repository} · ${revision.configuredRef}@${shortCommit}`
    : "";
  const provenance = sourceType === "upstream" && provenanceLabel
    ? `<span class="ui-badge status-capsule source-provenance-pill type-compact" data-workbench-tooltip="${escapeHtml(provenanceLabel)}"><span>${escapeHtml(provenanceLabel)}</span></span>`
    : "";
  const selection = decoration === undefined ? "" : renderCandidateAggregateDecoration(decoration);
  return `<span class="source-summary-label"><strong>${escapeHtml(label)}</strong>${provenance}${selection}</span>`;
}

function renderCandidateListHeader(sectionKey, treeDepth = 2) {
  const sort = getCandidateSort(sectionKey);
  const columns = [
    ["candidate", "Candidate", "Candidate", "Proposed or mapped Hosted rule ID and title."],
    ["state", "State", "Source State", "Lifecycle state of the source rule."],
    ["catalog", "Status", "Catalog Status", "Current mapping in the Hosted catalog."],
    ["impact", "Impact", "Impact", "Priority score balancing rule value and review risk."],
    ["cost", "Tokens", "Token Usage", "Unsigned values show current guarded-token usage. Signed values show the estimated change if the recommended action is promoted."],
    ["recommendation", "Recommended", "Recommendation", "AI-recommended action for maintainer review."]
  ];
  const button = (column) => renderSortButton(column, sort, { "candidate-sort": column[0], "candidate-section": sectionKey });
  return `<div class="candidate-list-header" data-tree-depth="${treeDepth}"><span aria-hidden="true"></span>${button(columns[0])}<span class="candidate-list-header-summary">${columns.slice(1).map(button).join("")}</span></div>`;
}

function getCandidateSort(sectionKey) {
  return state.candidateSorts[sectionKey] || { field: "candidate", direction: "ascending" };
}

function updateCandidateSort(button) {
  const sectionKey = button.dataset.candidateSection;
  const field = button.dataset.candidateSort;
  const current = getCandidateSort(sectionKey);
  state.candidateSorts[sectionKey] = {
    field,
    direction: current.field === field && current.direction === "ascending" ? "descending" : "ascending"
  };
  if (candidateHierarchicalView) {
    candidateHierarchicalView.refresh();
    refreshPresentation();
    return;
  }
}

function sortCandidates(candidates, sort) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const value = (candidate) => {
    const assessment = getAssessment(candidate, getDecision(candidate));
    if (sort.field === "candidate") return `${getEffectiveHostedRuleId(candidate)} ${candidate.title}`;
    if (sort.field === "state") return candidate.state;
    if (sort.field === "catalog") return getCatalogStatus(candidate).label;
    if (sort.field === "impact") return assessment ? calculateImpact(assessment.factors) : Number.NEGATIVE_INFINITY;
    if (sort.field === "cost") return assessment ? getCandidateTokenValue(candidate, assessment) : Number.NEGATIVE_INFINITY;
    return assessment ? formatRecommendation(assessment.recommendation) : "Rebuild assessment missing";
  };
  return [...candidates].sort((left, right) => {
    const leftValue = value(left);
    const rightValue = value(right);
    const compared = typeof leftValue === "number" ? leftValue - rightValue : collator.compare(leftValue, rightValue);
    const directed = sort.direction === "ascending" ? compared : -compared;
    return directed || collator.compare(getEffectiveHostedRuleId(left), getEffectiveHostedRuleId(right));
  });
}

function sortProtectedRules(rules, sort) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const value = (rule) => {
    if (sort.field === "candidate") return `${rule.id} ${rule.title}`;
    if (sort.field === "state") return "Required";
    if (sort.field === "catalog") return "Protected";
    if (sort.field === "impact") return rule.impact;
    if (sort.field === "cost") return rule.guardedTokens;
    return "Immutable";
  };
  return [...rules].sort((left, right) => {
    const leftValue = value(left);
    const rightValue = value(right);
    const compared = typeof leftValue === "number" ? leftValue - rightValue : collator.compare(leftValue, rightValue);
    return (sort.direction === "ascending" ? compared : -compared) || collator.compare(left.id, right.id);
  });
}

function getFilteredAssessmentCandidates() {
  const query = state.queries["assessment-results"].trim().toLowerCase();
  return state.assessedCandidates.filter((candidate) => !candidate.assessment.hostedApplicable).filter((candidate) => {
    if (!query) return true;
    return [getEffectiveHostedRuleId(candidate), candidate.id, candidate.title, candidate.sourcePath, candidate.text, candidate.category, candidate.sourceLabel, candidate.assessment.applicabilityRationale]
      .some((value) => String(value || "").toLowerCase().includes(query));
  });
}

function getAssessmentExpansion(nodeId, expandedByDefault = false) {
  return assessmentExpansionState.has(nodeId) ? assessmentExpansionState.get(nodeId) : expandedByDefault;
}

function buildAssessmentTreeNodes() {
  const filtered = getFilteredAssessmentCandidates();
  const sources = [
    ["interactive", "Interactive Toolkit"],
    ["upstream", "Contributor Guidance"],
    ["maintainer", "Maintainer Proposals"]
  ];
  return sources.map(([sourceType, label]) => {
    const candidates = filtered.filter((candidate) => candidate.sourceType === sourceType);
    if (!candidates.length) return null;
    const sourceId = `assessment:source:${sourceType}`;
    return {
      id: sourceId,
      kind: "source",
      expanded: getAssessmentExpansion(sourceId, Boolean(state.queries["assessment-results"])),
      data: { label, sourceType, candidates },
      children: Object.entries(candidates.reduce((groups, candidate) => {
        const category = candidate.assessment.hostedCategory;
        (groups[category] ||= []).push(candidate);
        return groups;
      }, {}))
        .sort(([left], [right]) => formatHostedCategory(left).localeCompare(formatHostedCategory(right)))
        .map(([category, members]) => {
          const categoryId = `assessment:category:${sourceType}:${category}`;
          const sectionKey = `assessment:${sourceType}:${category}`;
          return {
            id: categoryId,
            kind: "category",
            expanded: getAssessmentExpansion(categoryId, Boolean(state.queries["assessment-results"])),
            data: { label: formatHostedCategory(category), candidates: members },
            children: [{
              id: `assessment:header:${sourceType}:${category}`,
              kind: "header",
              expanded: true,
              data: { sectionKey },
              children: sortAssessmentCandidates(members, getAssessmentSort(sectionKey)).map((candidate) => ({
                id: `assessment:leaf:${candidate.key}`,
                kind: "leaf",
                stickyEligible: false,
                expanded: false,
                data: { candidate }
              }))
            }]
          };
        })
    };
  }).filter(Boolean);
}

function renderAssessmentHierarchyRow(node) {
  if (node.kind === "header") return elementFromHtml(renderAssessmentResultsHeader(node.data.sectionKey));
  if (node.kind === "source") {
    const { candidates, label, sourceType } = node.data;
    return elementFromHtml(`
      <button class="hierarchical-parent-row candidate-source-row clickable" type="button" data-hierarchical-toggle aria-expanded="${node.expanded}">
        ${icon("folder")}${renderSourceSummaryLabel(sourceType, label)}<span class="ui-badge count-badge type-compact">${formatNumber(candidates.length)} Excluded</span>
      </button>
    `);
  }
  if (node.kind === "category") {
    const { candidates, label } = node.data;
    return elementFromHtml(`
      <button class="hierarchical-parent-row candidate-folder-row clickable" type="button" data-hierarchical-toggle aria-expanded="${node.expanded}">
        ${icon("folder")}<span class="candidate-parent-label"><strong>${escapeHtml(label)}</strong></span><span class="ui-badge count-badge type-compact">${formatCountLabel(candidates.length, "Excluded")}</span>
      </button>
    `);
  }
  return elementFromHtml(`<div>${renderAssessmentResultRow(node.data.candidate)}</div>`).querySelector("[data-assessment-key]");
}

function ensureAssessmentHierarchicalView() {
  if (assessmentHierarchicalView) return assessmentHierarchicalView;
  assessmentHierarchicalView = new WorkbenchHierarchicalView.HierarchicalView({
    viewport: elements["assessment-results-list"],
    stickyContainer: elements["assessment-sticky-stack"],
    adapter: {
      accumulateRoots: true,
      buildNodes: buildAssessmentTreeNodes,
      getDefaultRowHeight: () => getWorkbenchPixelMetric("--tree-row-height"),
      getInput: () => state.assessedCandidates,
      renderRow: renderAssessmentHierarchyRow,
      onRendered: scheduleTruncationTooltips,
      onExpandedChange: (node, expanded) => assessmentExpansionState.set(node.id, expanded),
      handleAction: (_node, event, target) => {
        if (target !== "sticky") return;
        const sortButton = event.target.closest("[data-assessment-sort]");
        if (sortButton) updateAssessmentSort(sortButton);
      }
    }
  });
  return assessmentHierarchicalView;
}

function renderAssessmentResults() {
  if (!state.assessedCandidates.length) return;
  if (!getFilteredAssessmentCandidates().length) {
    assessmentHierarchicalView?.destroy();
    assessmentHierarchicalView = null;
    elements["assessment-sticky-stack"].hidden = true;
    elements["assessment-results-list"].innerHTML = `<div class="empty-state compact"><h3>No Assessment Results</h3><p>No candidates match this outcome and search.</p></div>`;
  }
  else {
    ensureAssessmentHierarchicalView().setInput(state.assessedCandidates);
    syncAssessmentResultRows();
  }
  renderAssessmentResultDetail();
}

function renderAssessmentResultsHeader(sectionKey) {
  const sort = getAssessmentSort(sectionKey);
  const columns = [
    ["candidate", "Candidate", "Candidate", "Source rule ID and title."],
    ["state", "State", "Source State", "Lifecycle state relative to the source baseline."],
    ["recommendation", "Recommendation", "Recommendation", "AI-recommended action for maintainer review."],
    ["override", "Override", "Override", "Maintainer override state."]
  ];
  const button = (column) => renderSortButton(column, sort, { "assessment-sort": column[0], "assessment-section": sectionKey });
  return `<div class="assessment-results-header">${button(columns[0])}<span>${columns.slice(1).map(button).join("")}</span></div>`;
}

function getAssessmentSort(sectionKey) {
  return state.assessmentSorts[sectionKey] || { field: "candidate", direction: "ascending" };
}

function updateAssessmentSort(button) {
  const sectionKey = button.dataset.assessmentSection;
  const field = button.dataset.assessmentSort;
  const current = getAssessmentSort(sectionKey);
  state.assessmentSorts[sectionKey] = {
    field,
    direction: current.field === field && current.direction === "ascending" ? "descending" : "ascending"
  };
  if (assessmentHierarchicalView) {
    assessmentHierarchicalView.refresh();
    refreshPresentation();
    return;
  }
}

function sortAssessmentCandidates(candidates, sort) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const value = (candidate) => {
    if (sort.field === "candidate") return `${getEffectiveHostedRuleId(candidate)} ${candidate.title}`;
    if (sort.field === "state") return candidate.state;
    if (sort.field === "category") return formatHostedCategory(candidate.assessment.hostedCategory);
    if (sort.field === "recommendation") return formatRecommendation(getAssessment(candidate)?.recommendation || "Rebuild assessment missing");
    return getApplicabilityOverride(candidate) ? "contested" : "none";
  };
  return [...candidates].sort((left, right) => {
    const compared = collator.compare(value(left), value(right));
    const directed = sort.direction === "ascending" ? compared : -compared;
    return directed || collator.compare(getEffectiveHostedRuleId(left), getEffectiveHostedRuleId(right));
  });
}

function renderAssessmentResultRow(candidate) {
  const assessment = getAssessment(candidate);
  const override = getApplicabilityOverride(candidate);
  const overrideStatus = override
    ? `<button class="ui-badge status-capsule status-badge warning assessment-override-pill clickable" type="button" data-assessment-override-detail="${escapeHtml(candidate.key)}" aria-label="Open Maintainer Override for ${escapeHtml(getEffectiveHostedRuleId(candidate))}"><span>Contested</span></button>`
    : `<span class="ui-badge status-capsule status-badge neutral assessment-override-pill"><span>None</span></span>`;
  return `
    <div class="assessment-result-row clickable ${candidate.key === state.assessmentActiveKey ? "active" : ""}" role="button" tabindex="0" data-assessment-key="${escapeHtml(candidate.key)}" ${candidate.key === state.assessmentActiveKey ? 'aria-current="true"' : ""}>
      <span class="candidate-tree-copy"><strong>${escapeHtml(getEffectiveHostedRuleId(candidate))}</strong><small>${escapeHtml(candidate.title)}</small></span>
      <span class="assessment-result-summary"><span class="ui-badge status-capsule candidate-lifecycle ${escapeHtml(candidate.state)}"><span>${escapeHtml(formatCandidateLifecycle(candidate.state))}</span></span>${renderAssessmentRecommendation(assessment, false)}<span class="assessment-override-cell">${overrideStatus}</span></span>
    </div>
  `;
}

function renderAssessmentResultDetail() {
  const candidate = state.assessedCandidates.find((item) => item.key === state.assessmentActiveKey);
  if (!candidate) {
    elements["assessment-results-detail"].innerHTML = `<div class="empty-state">${icon("checklist")}<h2>Select an Assessment Result</h2><p>The source rule, applicability decision, AI rationale, and Hosted coverage will appear here.</p></div>`;
    return;
  }
  const assessment = getAssessment(candidate);
  const decision = getDecision(candidate);
  const evidence = assessment || getBaselineAssessment(candidate, getDecision(candidate));
  const eligible = candidate.assessment.hostedApplicable;
  const override = getApplicabilityOverride(candidate);
  const included = Boolean(override && state.candidates.some((item) => item.key === candidate.key));
  const catalogStatus = getCatalogStatus(candidate);
  elements["assessment-results-detail"].innerHTML = `
    <div class="assessment-title">
      <div>
        <div class="source-line detail-identity"><span>${escapeHtml(candidate.sourceLabel)}</span><span>/</span><span>${escapeHtml(getEffectiveHostedRuleId(candidate))}</span></div>
        <h2 class="detail-rule-title">${escapeHtml(candidate.title)}</h2>
        <div class="source-line"><span>${escapeHtml(candidate.sourcePath)}</span><span>${escapeHtml(candidate.hash.slice(0, 12))}</span></div>
      </div>
      ${renderDetailHeaderActions(`
        <span class="ui-badge status-capsule status-badge ${eligible ? "success" : "excluded"}"><span>${eligible ? "Eligible" : "Excluded"}</span></span>
        ${override ? `<button class="ui-badge status-capsule status-badge warning clickable" type="button" data-override-jump="${escapeHtml(candidate.key)}" aria-label="Go to Maintainer Override" data-workbench-tooltip="Go to maintainer override"><span>Contested</span></button>` : ""}
        ${included ? `<button class="ui-badge status-capsule status-badge success clickable" type="button" data-override-jump="${escapeHtml(candidate.key)}" aria-label="Go to Maintainer Override" data-workbench-tooltip="Go to maintainer override"><span>Maintainer Included</span></button>` : ""}
        ${renderCatalogStatusBadge(catalogStatus)}
      `)}
    </div>
    <div class="assessment-content scroll-surface">
      ${renderEvidenceDisclosure(candidate, "sources", "Source Rules", candidate.members.length, `${renderContributingRules(candidate)}${candidate.sourceRationale ? `<div class="assessment-rationale proposal-rationale"><strong>Proposal rationale</strong><p>${escapeHtml(candidate.sourceRationale)}</p></div>` : ""}`, "results")}
      ${renderRelatedHostedCoverage(candidate, assessment, "results")}
      ${renderRelatedRuleIssues(candidate, "results")}
      <div class="section-block" data-assessment-evidence>${renderAssessmentEvidence(candidate, assessment, decision)}</div>
      <div class="section-block"><span class="section-label">Applicability Decision:</span><p class="coverage-summary">${assessment ? "" : "<strong>Original assessment:</strong> "}${escapeHtml(evidence.applicabilityRationale)}</p></div>
      <div class="section-block hosted-rule-comparison">${renderCurrentHostedRules(catalogStatus)}
        <div class="proposed-rule-heading"><span class="section-label">Proposed Hosted Rule:</span>${renderProposedRuleRecommendation(candidate, assessment)}</div>
        ${renderAssessmentExplanation(candidate, assessment)}
        <pre class="evidence-box scroll-surface">${escapeHtml(decision.proposedText)}</pre>
      </div>
      ${renderApplicabilityOverride(candidate)}
    </div>
  `;
}

function renderApplicabilityOverride(candidate) {
  const override = getApplicabilityOverride(candidate);
  const identity = globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity;
  const readOnlyBanner = renderInformationPanel(`<p>${override
    ? "The AI assessment is read-only. This provisional maintainer correction does not erase the original result."
    : "The AI assessment is read-only. A maintainer override records a separate correction without erasing the original result."}</p>`, {
    iconMarkup: icon("lock"),
    className: "section-guidance"
  });
  if (override) {
    const editing = state.assessmentOverrideEditingKey === candidate.key;
    const fieldId = `saved-override-rationale-${candidate.key}`;
    const actions = editing
      ? `<button class="titlebar-icon clickable rationale-save" type="button" data-override-save aria-label="Save Override Rationale" data-workbench-tooltip="Save override rationale" disabled>${icon("save")}</button><button class="titlebar-icon clickable" type="button" data-override-edit-cancel aria-label="Cancel Override Rationale Changes" data-workbench-tooltip="Cancel override rationale changes">${icon("close")}</button>`
      : `<button class="titlebar-icon clickable" type="button" data-override-edit aria-label="Edit Override Rationale" data-workbench-tooltip="Edit override rationale">${icon("edit")}</button><button class="titlebar-icon clickable" type="button" data-override-remove aria-label="Remove Override" data-workbench-tooltip="Remove override">${icon("discard")}</button>`;
    return `
      <div class="section-block maintainer-override" data-override-key="${escapeHtml(candidate.key)}">
        <span class="section-label">Maintainer Override:</span>
        ${readOnlyBanner}
        <div class="override-record subcontext-container">
          ${renderRationaleField({ id: fieldId, label: "Override Rationale:", value: override.rationale, maxLength: OVERRIDE_RATIONALE_MAX_LENGTH, readOnly: !editing, actionsMarkup: `<span class="override-record-actions">${actions}</span>`, className: "override-rationale", textareaAttributes: { "data-saved-override-rationale": "" }, showCounter: editing })}
          <small class="override-record-audit">Last saved by @${escapeHtml(override.recordedBy.login)} on ${escapeHtml(formatTimestamp(override.recordedAt))}. The original AI exclusion remains in this audit.</small>
        </div>
      </div>
    `;
  }
  const canOverride = Boolean(getValidatedCodeOwnerIdentity());
  const reason = canOverride ? "" : identity?.reason || "GitHub CLI authentication and Hosted CODEOWNER membership are required.";
  return `
    <div class="section-block maintainer-override" data-override-key="${escapeHtml(candidate.key)}">
      <span class="section-label">Maintainer Override:</span>
      ${readOnlyBanner}
      <div class="override-summary subcontext-container">
        <div><strong>Disagree with this exclusion?</strong><p>Contest the AI applicability decision and record a separate provisional maintainer correction.</p>${reason ? `<small>${escapeHtml(reason)}</small>` : ""}</div>
        <button class="button warning-action clickable" type="button" data-override-open ${canOverride ? "" : "disabled"}>${icon("chat-sparkle-error")}Contest Assessment</button>
      </div>
      <div class="override-form subcontext-container" hidden>
        <span class="control-subtitle">Corrected Outcome:</span>
        <label class="override-outcome clickable"><input type="radio" name="corrected-outcome" value="eligible" checked><span>Eligible for Candidate Sources</span></label>
        ${renderRationaleField({ id: `override-rationale-${candidate.key}`, label: "Override Rationale:", maxLength: OVERRIDE_RATIONALE_MAX_LENGTH, placeholder: "Briefly explain why the AI exclusion is incorrect.", className: "override-rationale", actionsMarkup: `<span class="override-inline-actions"><button class="titlebar-icon clickable" type="button" data-override-apply aria-label="Save Override" data-workbench-tooltip="Save override" disabled>${icon("save")}</button><button class="titlebar-icon clickable" type="button" data-override-cancel aria-label="Cancel Override" data-workbench-tooltip="Cancel override">${icon("close")}</button></span>` })}
        <p class="override-audit-note">The original AI result remains in the assessment audit. This provisional override records the corrected outcome, rationale, authenticated maintainer, and timestamp.</p>
      </div>
    </div>
  `;
}

function handleApplicabilityOverrideInput(event) {
  if (!event.target.matches(".override-rationale textarea")) return;
  const form = event.target.closest(".override-form");
  if (form) {
    syncRationaleCounter(event.target);
    form.querySelector("[data-override-apply]").disabled = !event.target.value.trim();
    return;
  }
  const record = event.target.closest(".override-record");
  const candidate = state.assessedCandidates.find((item) => item.key === record?.closest(".maintainer-override")?.dataset.overrideKey);
  const override = candidate ? getApplicabilityOverride(candidate) : null;
  if (!record || !override) return;
  syncRationaleCounter(event.target);
  record.querySelector("[data-override-save]").disabled = !event.target.value.trim() || event.target.value.trim() === override.rationale;
}

async function handleApplicabilityOverrideClick(event) {
  const scoringLegendTrigger = event.target.closest("[data-scoring-legend-open]");
  if (scoringLegendTrigger) {
    openScoringLegendDialog(scoringLegendTrigger);
    return;
  }
  const overrideJump = event.target.closest("[data-override-jump]");
  if (overrideJump) {
    elements["assessment-results-detail"].querySelector(`.maintainer-override[data-override-key="${CSS.escape(overrideJump.dataset.overrideJump)}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    return;
  }
  const section = event.target.closest(".maintainer-override");
  if (!section) return;
  if (event.target.closest("[data-override-open]")) {
    section.querySelector(".override-summary").hidden = true;
    section.querySelector(".override-form").hidden = false;
    section.querySelector("textarea").focus();
    return;
  }
  if (event.target.closest("[data-override-cancel]")) {
    section.querySelector(".override-form").hidden = true;
    section.querySelector(".override-summary").hidden = false;
    return;
  }
  const candidate = state.assessedCandidates.find((item) => item.key === section.dataset.overrideKey);
  if (!candidate) return;
  if (event.target.closest("[data-override-edit]")) {
    state.assessmentOverrideEditingKey = candidate.key;
    renderAssessmentResultDetail();
    requestAnimationFrame(() => elements["assessment-results-detail"].querySelector("[data-saved-override-rationale]")?.focus());
    return;
  }
  if (event.target.closest("[data-override-edit-cancel]")) {
    state.assessmentOverrideEditingKey = null;
    renderAssessmentResultDetail();
    return;
  }
  if (event.target.closest("[data-override-remove]")) {
    state.assessmentOverrideEditingKey = null;
    await updateOverrideLifecycle(candidate, null, null);
    showToast("Provisional override removed");
    return;
  }
  if (event.target.closest("[data-override-save]")) {
    const identity = getValidatedCodeOwnerIdentity();
    const rationale = section.querySelector("[data-saved-override-rationale]").value.trim();
    const currentOverride = getApplicabilityOverride(candidate);
    if (!identity) {
      showToast(globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.", true);
      return;
    }
    if (!rationale || rationale === currentOverride.rationale) return;
    const recordedAt = toUtcTimestamp();
    state.session.applicabilityOverrides[candidate.key] = {
      ...currentOverride,
      rationale: rationale.slice(0, OVERRIDE_RATIONALE_MAX_LENGTH),
      recordedAt,
      recordedBy: { type: "github-cli", login: identity.login }
    };
    state.session.updatedAt = recordedAt;
    state.assessmentOverrideEditingKey = null;
    await persistSession(state.session, null, { operation: "save-override", candidateKey: candidate.key, rationale });
    renderAssessmentResultDetail();
    showToast("Override rationale saved");
    return;
  }
  if (!event.target.closest("[data-override-apply]")) return;
  const identity = getValidatedCodeOwnerIdentity();
  const rationale = section.querySelector("textarea").value.trim();
  if (!identity) {
    showToast(globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity?.reason || "A validated Hosted CODEOWNER identity is required.", true);
    return;
  }
  if (!rationale) return;
  const override = {
    state: "provisional",
    sourceContentSha256: candidate.hash,
    originalHostedApplicable: false,
    effectiveHostedApplicable: true,
    rationale: rationale.slice(0, OVERRIDE_RATIONALE_MAX_LENGTH),
    recordedAt: toUtcTimestamp(),
    recordedBy: { type: "github-cli", login: identity.login }
  };
  await updateOverrideLifecycle(candidate, override, { ...defaultDecision(candidate), ...createPlanMembership("override") });
  setWorkspaceTab("candidate-sources");
  showToast("Candidate moved to Overrides and added to plan");
}

function renderCandidateTreeRow(candidate) {
  const decision = getDecision(candidate);
  const assessment = getAssessment(candidate, decision);
  const displayId = getEffectiveHostedRuleId(candidate);
  const impact = assessment ? calculateImpact(assessment.factors) : "—";
  const catalogStatus = getCatalogStatus(candidate);
  const inPlan = decision.inPlan;
  const planSelectable = canSelectCandidateForPlan(candidate, decision);
  const planAriaLabel = planSelectable
    ? `${inPlan ? "Remove" : "Add"} ${displayId} ${inPlan ? "from" : "to"} promotion plan`
    : `${displayId} has no recommended change`;
  const planTooltip = planSelectable
    ? inPlan ? "Remove candidate from promotion plan" : "Add candidate to promotion plan"
    : "No change is recommended";
  const decoration = getCandidateDecoration(candidate);
  return `
    <div class="candidate-tree-row clickable ${candidate.key === state.activeKey ? "active" : ""} ${inPlan ? "in-plan" : ""} ${decoration ? `candidate-decoration-${decoration.status}` : ""}" role="button" tabindex="0" data-candidate-key="${escapeHtml(candidate.key)}" ${candidate.key === state.activeKey ? 'aria-current="true"' : ""}>
      <input class="${planSelectable ? "" : "candidate-plan-unavailable"}" type="checkbox" data-decision-key="${escapeHtml(candidate.key)}" aria-label="${escapeHtml(planAriaLabel)}" data-workbench-tooltip="${escapeHtml(planTooltip)}" ${inPlan ? "checked" : ""} ${planSelectable ? "" : 'disabled aria-hidden="true" tabindex="-1"'}>
      <span class="candidate-tree-copy"><strong>${escapeHtml(displayId)}</strong><small>${escapeHtml(candidate.title)}</small>${renderCandidateDecoration(decoration, "candidate-decoration-icon")}</span>
      <span class="candidate-tree-summary"><span class="ui-badge status-capsule candidate-lifecycle ${escapeHtml(candidate.state)}"><span>${escapeHtml(formatCandidateLifecycle(candidate.state))}</span></span><span class="ui-badge status-capsule catalog-status ${catalogStatus.key}"><span>${escapeHtml(catalogStatus.label)}</span></span><span class="tree-impact">${impact}</span><span class="tree-cost">${assessment ? formatCandidateTokenValue(candidate, assessment) : "—"}</span>${renderAssessmentRecommendation(assessment, false)}</span>
    </div>
  `;
}

function renderProtectedRuleTreeRow(rule) {
  return `
    <div class="candidate-tree-row clickable protected-rule-row ${rule.id === state.activeProtectedRuleId ? "active" : ""}" role="button" tabindex="0" data-protected-rule-id="${escapeHtml(rule.id)}" ${rule.id === state.activeProtectedRuleId ? 'aria-current="true"' : ""}>
      ${icon("lock")}<span class="candidate-tree-copy"><strong>${escapeHtml(rule.id)}</strong><small>${escapeHtml(rule.title)}</small></span>
      <span class="candidate-tree-summary"><span class="ui-badge status-capsule candidate-lifecycle required"><span>Required</span></span><span class="ui-badge status-capsule catalog-status protected"><span>Protected</span></span><span class="tree-impact">${rule.impact}</span><span class="tree-cost">${formatNumber(rule.guardedTokens)}</span><span class="ui-badge status-capsule recommendation-badge immutable"><span>Immutable</span></span></span>
    </div>
  `;
}

function renderProtectedRuleDetails(rule) {
  elements["assessment-panel"].innerHTML = `
    <div class="assessment-title">
      <div>
        <div class="source-line detail-identity"><span>Protected rule</span><span>/</span><span>${escapeHtml(rule.id)}</span></div>
        <h2 class="detail-rule-title">${escapeHtml(rule.title)}</h2>
        <div class="source-line"><span>${escapeHtml(capitalize(rule.surfaceId))}</span><span>${escapeHtml(rule.provenance)}</span></div>
      </div>
      ${renderDetailHeaderActions('<span class="ui-badge status-capsule candidate-state required"><span>Required</span></span><span class="ui-badge status-capsule catalog-status protected"><span>Protected</span></span>')}
    </div>
    <div class="assessment-content scroll-surface">
      <div class="section-block"><span class="section-label">Protected Instruction:</span><pre class="evidence-box scroll-surface">${escapeHtml(rule.text)}</pre></div>
      <div class="section-block"><span class="section-label">Protection:</span><div class="protected-rule-notice">${icon("lock")}<div><strong>${escapeHtml(rule.protectionReason)}</strong><p>This rule is always generated and cannot be changed through the promotion workflow.</p></div></div></div>
      <div class="section-block"><span class="section-label">Authored Source:</span><div class="subcontext-container">${escapeHtml(rule.sourcePath)}</div></div>
      <div class="score-strip protected-rule-score-strip"><div class="score-item impact"><span>Impact</span><strong>${rule.impact}</strong></div><div class="score-item cost"><span>Token cost</span><strong>${formatNumber(rule.guardedTokens)}</strong></div><div class="score-item efficiency"><span>Recommended</span><strong>Immutable</strong></div></div>
    </div>
  `;
  scheduleTruncationTooltips();
}

function renderEvidenceDisclosure(candidate, kind, title, count, content, view = "details", summary = "") {
  const key = `${view}:${candidate.key}:${kind}`;
  const id = `evidence-${encodeURIComponent(key)}`;
  const expanded = expandedEvidencePanels.has(key);
  const subject = kind === "coverage" ? "related Hosted coverage" : title.toLowerCase();
  const action = `${expanded ? "Collapse" : "Expand"} ${subject}`;
  return `<section class="section-block evidence-disclosure" data-evidence-disclosure="${escapeHtml(key)}" data-evidence-kind="${escapeHtml(kind)}">
    <div class="evidence-disclosure-heading"><span class="section-label evidence-disclosure-label">${escapeHtml(title)}${count === null ? "" : `<span class="ui-badge count-badge count-badge--compact type-compact">${formatNumber(count)}</span>`}</span>
      <button class="titlebar-icon clickable evidence-disclosure-toggle" type="button" data-evidence-toggle="${escapeHtml(key)}" data-evidence-title="${escapeHtml(subject)}" aria-controls="${escapeHtml(id)}" aria-expanded="${expanded}" aria-label="${escapeHtml(action)}" data-workbench-tooltip="${escapeHtml(action)}">${icon(expanded ? "chevron-up" : "chevron-down")}</button>
    </div>${summary}<div id="${escapeHtml(id)}" class="evidence-disclosure-body" ${expanded ? "" : "hidden"}>${content}</div></section>`;
}

function handleEvidenceDisclosureClick(event) {
  const trigger = event.target.closest("[data-view-comparison]");
  if (trigger) {
    const issue = getRuleIssues().find(item => item.id === trigger.dataset.viewComparison);
    if (!issue?.recheck) {
      showToast("This comparison is no longer available.", true);
      return;
    }
    openWorkbenchDialog({ name: "saved-comparison", title: `AI Comparison: ${issue.label}`, iconMarkup: icon("open-preview"),
      trigger, closeLabel: "Close comparison", bodyHtml:
        renderIssueSection("What the AI Found", `<p>${renderRuleReferences(issue.recheck.finding.rationale, issue.ruleIds)}</p>`)
        + renderIssueSection("Compared Passages", renderComparedPassages(issue, true)) });
    return;
  }
  const summary = event.target.closest(".contributing-rule > summary");
  if (summary) {
    const details = summary.parentElement;
    sourceRuleDisclosureStates.set(details.dataset.sourceRuleKey, !details.open);
    return;
  }
  const button = event.target.closest("[data-evidence-toggle]");
  if (!button) return;
  const key = button.dataset.evidenceToggle;
  const expanded = button.getAttribute("aria-expanded") !== "true";
  if (expanded) expandedEvidencePanels.add(key);
  else expandedEvidencePanels.delete(key);
  button.setAttribute("aria-expanded", String(expanded));
  const action = `${expanded ? "Collapse" : "Expand"} ${button.dataset.evidenceTitle}`;
  button.setAttribute("aria-label", action);
  setWorkbenchTooltip(button, action);
  button.innerHTML = icon(expanded ? "chevron-up" : "chevron-down");
  document.getElementById(button.getAttribute("aria-controls")).hidden = !expanded;
}

function renderRelatedHostedCoverage(candidate, assessment, view = "details") {
  const evidence = assessment || getBaselineAssessment(candidate, getDecision(candidate));
  const coverage = evidence.relatedHostedCoverage;
  if (!coverage.length) return "";
  const content = `${assessment ? "" : `<p class="coverage-summary">${renderBannerHeading("Original Assessment Coverage")} Edited wording has not yet been reassessed.</p>`}${coverage.length ? `<div class="related-hosted-coverage">${coverage.map((item) => `<p><strong class="rule-reference">${escapeHtml(item.hostedRuleId)}</strong> ${escapeHtml(item.rationale)}</p>`).join("")}</div>` : ""}`;
  return renderEvidenceDisclosure(candidate, "coverage", "Related Hosted Coverage", coverage.length, content, view);
}

function renderAssessmentRecommendation(assessment, prefix = true) {
  return assessment
    ? `<span class="ui-badge status-capsule recommendation-badge ${escapeHtml(assessment.recommendation)}"><span>${prefix ? "Recommend " : ""}${escapeHtml(formatRecommendation(assessment.recommendation))}</span></span>`
    : '<span class="ui-badge status-capsule status-badge warning"><span>Rebuild assessment missing</span></span>';
}

function renderProposedRuleRecommendation(candidate, assessment, proposedText = getDecision(candidate).proposedText) {
  return `<span data-assessment-recommendation>${hasMaintainerEditedRuleText(candidate, proposedText)
    ? '<span class="ui-badge status-capsule status-badge neutral"><span>Maintainer edited</span></span>'
    : renderAssessmentRecommendation(assessment)}</span>`;
}

function renderAssessmentExplanation(candidate, assessment, proposedText = getDecision(candidate).proposedText, compact = false) {
  const evidence = assessment || getBaselineAssessment(candidate, getDecision(candidate));
  const label = hasMaintainerEditedRuleText(candidate, proposedText) ? "Original Assessment Rationale" : "Assessment Rationale";
  return renderInformationPanel(`<p>${renderBannerHeading(label)} ${escapeHtml(evidence.rationale)}</p>`, {
    iconMarkup: fluentIcon("info-20-regular"),
    className: "assessment-explanation",
    dataAttributes: { "assessment-explanation": "" }
  });
}

function syncProposedRuleAssessment(candidate, assessment, proposedText) {
  const panel = elements["assessment-panel"];
  const recommendation = panel.querySelector("[data-assessment-recommendation]");
  if (recommendation) recommendation.outerHTML = renderProposedRuleRecommendation(candidate, assessment, proposedText);
  const explanationSlot = panel.querySelector("[data-proposed-rule-explanation]");
  if (explanationSlot) {
    explanationSlot.innerHTML = renderAssessmentExplanation(candidate, assessment, proposedText);
    return;
  }
  const explanation = panel.querySelector("[data-assessment-explanation]");
  if (explanation) explanation.outerHTML = renderAssessmentExplanation(candidate, assessment, proposedText, Boolean(explanation.closest("[data-maintainer-resolution]")));
}

function renderContributingRules(candidate) {
  return `
    ${renderInformationPanel("<p>These are the source requirements used to form the original Hosted proposal. Expand a rule to inspect its original wording and contribution. These references are evidence, not additional Hosted rules selected for the Promotion Plan.</p>", { iconMarkup: fluentIcon("info-20-regular"), className: "section-guidance" })}
    <div class="contributing-rules">
      ${candidate.members.map((member, index) => {
        const mappedRuleId = member.catalogMapping.hostedRuleId;
        const key = `${candidate.key}:${index}`;
        const open = sourceRuleDisclosureStates.get(key) ?? candidate.members.length === 1;
        return `
          <details class="contributing-rule" data-source-rule-key="${escapeHtml(key)}" ${open ? "open" : ""}>
            <summary>
              <span class="contributing-rule-identity"><strong class="rule-reference">${escapeHtml(member.source.id)}</strong><small>${escapeHtml(member.assessment.title)}</small></span>
              <span class="contributing-rule-badges"><span class="ui-badge status-capsule status-badge neutral"><span>${escapeHtml(member.sourceLabel)}</span></span>${mappedRuleId && mappedRuleId !== member.source.id ? `<span class="ui-badge status-capsule catalog-status mapped"><span>${escapeHtml(mappedRuleId)}</span></span>` : ""}${icon("chevron-down")}</span>
            </summary>
            <div class="contributing-rule-content">
              <div class="source-line"><span>${escapeHtml(member.source.location)}</span><span>${escapeHtml(member.source.contentSha256.slice(0, 12))}</span></div>
              <pre class="evidence-box scroll-surface">${escapeHtml(member.source.text)}</pre>
              <div class="contributing-rule-meaning"><strong>Source meaning</strong><p>${escapeHtml(member.assessment.sourceMeaning)}</p></div>
              <div class="contributing-rule-meaning"><strong>Meaning preserved in parent</strong><p>${escapeHtml(member.meaningCoverageRationale)}</p></div>
            </div>
          </details>
        `;
      }).join("")}
    </div>
  `;
}

function validateRuleAssistanceWaitingPhrases(phrases) {
  if (!Array.isArray(phrases) || !phrases.length
    || phrases.some((phrase) => typeof phrase !== "string" || !phrase.trim() || phrase !== phrase.trim() || /[\r\n]/.test(phrase))
    || new Set(phrases).size !== phrases.length) {
    throw new Error("Assistance waiting phrases must be a non-empty array of unique, trimmed, single-line strings.");
  }
  return phrases;
}

function nextRuleAssistanceWaitingPhrase() {
  if (ruleAssistanceWaitingPhraseBag.length === 0) {
    ruleAssistanceWaitingPhraseBag = [...ruleAssistanceWaitingPhrases];
    for (let index = ruleAssistanceWaitingPhraseBag.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [ruleAssistanceWaitingPhraseBag[index], ruleAssistanceWaitingPhraseBag[target]] = [ruleAssistanceWaitingPhraseBag[target], ruleAssistanceWaitingPhraseBag[index]];
    }
    const lastIndex = ruleAssistanceWaitingPhraseBag.length - 1;
    if (lastIndex > 0 && ruleAssistanceWaitingPhraseBag[lastIndex] === ruleAssistanceLastWaitingPhrase) {
      const target = Math.floor(Math.random() * lastIndex);
      [ruleAssistanceWaitingPhraseBag[lastIndex], ruleAssistanceWaitingPhraseBag[target]] = [ruleAssistanceWaitingPhraseBag[target], ruleAssistanceWaitingPhraseBag[lastIndex]];
    }
  }
  ruleAssistanceLastWaitingPhrase = ruleAssistanceWaitingPhraseBag.pop();
  return ruleAssistanceLastWaitingPhrase;
}

function syncRuleAssistanceScrollControl() {
  const root = elements["assist-sidebar-content"].querySelector("[data-rule-assistance]");
  const transcript = root?.querySelector(".assist-chat-response");
  const button = root?.querySelector("[data-assist-scroll-latest]");
  if (transcript && button) button.hidden = transcript.scrollHeight - transcript.clientHeight - transcript.scrollTop <= 4;
}

function setRuleAssistanceCandidate(candidate, viewKind = state.workspaceTab) {
  setRuleAssistanceContext(candidate, viewKind);
}

function setRuleAssistanceIssue(issue) {
  setRuleAssistanceContext(issue?.recheck ? null : issue, "rule-issues");
}

function setRuleAssistanceContext(target, viewKind) {
  const isIssue = viewKind === "rule-issues";
  const contextKey = target ? JSON.stringify([viewKind, isIssue ? target.id : target.key]) : null;
  if (ruleAssistance?.contextKey === contextKey) {
    if (!elements["assist-sidebar-content"].hasChildNodes()) renderRuleAssistanceSidebar();
    else syncRuleAssistanceVisibility();
    return;
  }
  const transcript = elements["assist-sidebar-content"].querySelector(".assist-chat-response");
  if (ruleAssistance && transcript) ruleAssistance.scrollTop = transcript.scrollTop;
  if (target && !ruleAssistanceChats.has(contextKey)) {
    ruleAssistanceChats.set(contextKey, { contextKey, viewKind, candidateKey: isIssue ? null : target.key, ruleIssueId: isIssue ? target.id : null, input: "", turns: [], active: null, followOutput: true, scrollTop: 0,
      conversationId: null, composerRevision: 0, persistence: Promise.resolve(), persistenceError: null });
  }
  ruleAssistance = contextKey ? ruleAssistanceChats.get(contextKey) : null;
  renderRuleAssistanceSidebar();
}

function restoreSqlConversations(conversations) {
  for (const saved of conversations) {
    const contextKey = JSON.stringify([saved.viewKind, saved.targetKey]);
    const turns = [];
    for (const message of saved.messages) {
      if (message.role === "user") {
        turns.push({
          question: message.content, proposedText: message.proposedText, requestId: message.requestId, answer: null,
          failed: ["failed", "interrupted"].includes(message.status),
          status: message.status === "pending" ? "Request in progress." : "",
          error: ["failed", "interrupted"].includes(message.status) ? {
            code: message.errorCode || "interrupted",
            message: message.status === "interrupted" ? "The request was interrupted. It was not automatically replayed." : "The AI chat request could not be completed.",
            diagnosticId: null
          } : null
        });
      } else {
        const turn = turns.at(-1);
        if (!turn || turn.requestId !== message.requestId) throw new Error("Saved chat messages do not match their originating question.");
        turn.answer = {
          requestId: message.requestId, message: message.content, suggestedWording: message.suggestedWording,
          model: message.model, reasoningEffort: message.reasoningEffort, elapsedMilliseconds: message.elapsedMilliseconds
        };
        turn.duration = formatElapsedTime(message.elapsedMilliseconds);
      }
    }
    ruleAssistanceChats.set(contextKey, {
      contextKey, viewKind: saved.viewKind, candidateKey: saved.viewKind === "rule-issues" ? null : saved.targetKey,
      ruleIssueId: saved.viewKind === "rule-issues" ? saved.targetKey : null,
      input: saved.input, turns, active: null, followOutput: true, scrollTop: 0,
      conversationId: saved.id, composerRevision: saved.revision, persistence: Promise.resolve(), persistenceError: null
    });
  }
}

async function reconcileChatComposer(chat) {
  if (!chat.persistenceError) return;
  const saved = await requestWorkingData("get-chat", {
    viewKind: chat.viewKind, targetKey: chat.ruleIssueId || chat.candidateKey
  });
  if (chat.conversationId !== null && saved?.id !== chat.conversationId) {
    throw new Error("The conversation was replaced. Preserve current input before loading its saved history.");
  }
  chat.conversationId = saved?.id ?? null;
  chat.composerRevision = saved?.revision ?? 0;
}

function persistChatComposer(chat, input = chat.input, coalesce = false) {
  if (coalesce && chat.pendingComposerSave) {
    chat.pendingComposerSave.input = input;
    return chat.persistence;
  }
  const pending = { input };
  chat.pendingComposerSave = coalesce ? pending : null;
  const save = async () => {
    if (chat.pendingComposerSave === pending) {
      chat.pendingComposerSave = null;
    }
    await reconcileChatComposer(chat);
    const saved = await requestWorkingData("save-composer", {
      viewKind: chat.viewKind, targetKey: chat.ruleIssueId || chat.candidateKey,
      conversationId: chat.conversationId, expectedRevision: chat.composerRevision, input: pending.input
    });
    chat.conversationId = saved.id;
    chat.composerRevision = saved.revision;
    chat.persistenceError = null;
    confirmSavedChanges();
    return saved;
  };
  chat.persistence = chat.persistence.then(save, save);
  chat.persistence.catch(error => {
    chat.persistenceError = error;
    setSaveIndicator("Chat save failed", { kind: "error", icon: "error", tooltip: error.message });
    showToast(`Chat input could not be confirmed as saved: ${error.message}`, true);
  });
  return chat.persistence;
}

function isCurrentRuleAssistanceRequest(chat, active) {
  return ruleAssistanceChats.get(chat.contextKey) === chat && chat.active === active;
}

function getRuleAssistanceCandidate() {
  return state.assessedCandidates.find(candidate => candidate.key === ruleAssistance?.candidateKey) || null;
}

function getRuleAssistanceTarget() {
  return ruleAssistance?.viewKind === "rule-issues"
    ? state.ruleIssueBundle.issues.find(issue => issue.id === ruleAssistance.ruleIssueId) || null
    : getRuleAssistanceCandidate();
}

function renderRuleAssistanceSidebar() {
  const target = getRuleAssistanceTarget();
  const content = elements["assist-sidebar-content"];
  if (!target) {
    const empty = '<div class="empty-state compact"><h2>AI Assistance</h2><p>No context selected.</p></div>';
    if (content.innerHTML !== empty) content.innerHTML = empty;
    ruleAssistanceRenderState = null;
    syncRuleAssistanceVisibility();
    return;
  }
  const template = document.createElement("template");
  template.innerHTML = renderRuleAssistance(target);
  const next = template.content.querySelector("[data-rule-assistance]");
  let root = content.querySelector("[data-rule-assistance]");
  if (!root) {
    content.replaceChildren(next);
    root = next;
  } else {
    const response = root.querySelector(".assist-chat-response");
    const scrollTop = response.scrollTop;
    for (const selector of [".assist-chat-response", ".section-guidance", "[data-assist-send]"]) {
      const current = root.querySelector(selector);
      const fresh = next.querySelector(selector);
      if (current.innerHTML !== fresh.innerHTML) current.innerHTML = fresh.innerHTML;
    }
    const labels = root.querySelectorAll(".assist-chat-context-label");
    const nextLabels = next.querySelectorAll(".assist-chat-context-label");
    labels.forEach((label, index) => {
      if (label.textContent !== nextLabels[index].textContent) label.textContent = nextLabels[index].textContent;
    });
    const input = root.querySelector(".assist-goal");
    const nextInput = next.querySelector(".assist-goal");
    if (input.value !== nextInput.value) input.value = nextInput.value;
    if (input.readOnly !== nextInput.readOnly) input.readOnly = nextInput.readOnly;
    for (const attribute of ["aria-label", "placeholder"]) {
      if (input.getAttribute(attribute) !== nextInput.getAttribute(attribute)) input.setAttribute(attribute, nextInput.getAttribute(attribute));
    }
    for (const selector of ["[data-assist-clear]", "[data-assist-send]"]) {
      const current = root.querySelector(selector);
      const fresh = next.querySelector(selector);
      if (current.disabled !== fresh.disabled) current.disabled = fresh.disabled;
    }
    const send = root.querySelector("[data-assist-send]");
    const nextSend = next.querySelector("[data-assist-send]");
    if (send.className !== nextSend.className) send.className = nextSend.className;
    if (send.getAttribute("aria-label") !== nextSend.getAttribute("aria-label")) send.setAttribute("aria-label", nextSend.getAttribute("aria-label"));
    const composer = root.querySelector(".assist-chat-composer");
    composer.classList.toggle("assist-chat-running", Boolean(ruleAssistance.active));
    if (ruleAssistanceRenderState?.active !== ruleAssistance.active || ruleAssistanceRenderState?.status !== ruleAssistance.active?.turn.status) {
      composer.querySelector(".assist-chat-animation-layer")?.remove();
      const waiting = next.querySelector(".assist-chat-animation-layer");
      if (waiting) composer.prepend(waiting);
    }
    response.scrollTop = ruleAssistance.followOutput ? response.scrollHeight
      : ruleAssistanceRenderState?.contextKey !== ruleAssistance.contextKey ? ruleAssistance.scrollTop : scrollTop;
  }
  if (newRuleAssistanceDialog && (newRuleAssistanceDialog.chat !== ruleAssistance
    || ruleAssistance.active || ruleAssistance.clearing || !newRuleAssistanceDialog.trigger.isConnected)) {
    closeNewRuleAssistanceDialog(false);
  }
  syncAssistanceModelProfile();
  const context = root.querySelector(".assist-chat-context");
  setWorkbenchTooltip(context, context.querySelector(".assist-chat-context-label").textContent);
  ruleAssistanceRenderState = { contextKey: ruleAssistance.contextKey, active: ruleAssistance.active, status: ruleAssistance.active?.turn.status };
  syncRuleAssistanceVisibility();
  requestAnimationFrame(syncRuleAssistanceScrollControl);
}

function setRuleAssistanceExpanded(expanded) {
  ruleAssistanceExpanded = expanded;
  syncRuleAssistanceVisibility();
}

function syncRuleAssistanceVisibility() {
  const target = getRuleAssistanceTarget();
  const isIssue = state.workspaceTab === "rule-issues";
  const detail = state.workspaceTab === "candidate-sources" ? elements["assessment-panel"]
    : state.workspaceTab === "assessment-results" ? elements["assessment-results-detail"] : isIssue ? elements["rule-issues-detail"] : null;
  const selectedKey = state.workspaceTab === "candidate-sources" ? state.activeKey : isIssue ? state.activeRuleIssueKey : state.assessmentActiveKey;
  const available = Boolean(target && (isIssue ? target.id : target.key) === selectedKey && ruleAssistance.viewKind === state.workspaceTab
    && detail?.dataset.sidebarEnabled === "true" && !detail.hidden
    && detail.closest("[data-view-panel]")?.classList.contains("active")
    && !detail.closest(".workspace-tab-panel")?.hidden);
  const expanded = available && ruleAssistanceExpanded;
  if (!expanded) {
    closeAssistanceModelPicker(false);
    closeNewRuleAssistanceDialog(false);
  }
  const transcript = elements["assist-sidebar-content"].querySelector(".assist-chat-response");
  if (!expanded && !elements["rule-assistance-panel"].hidden && ruleAssistance && transcript) ruleAssistance.scrollTop = transcript.scrollTop;
  if (!expanded) assistanceSidebarSplitter?.cancel();
  if (elements["rule-assistance-panel"].hidden === expanded) elements["rule-assistance-panel"].hidden = !expanded;
  document.querySelector(".app-shell").classList.toggle("assist-sidebar-open", expanded);
  const toggle = elements["assist-panel-toggle"];
  const label = `${ruleAssistanceExpanded ? "Hide" : "Show"} AI assistance`;
  for (const [attribute, value] of [["aria-expanded", String(expanded)], ["aria-pressed", String(ruleAssistanceExpanded)], ["aria-label", label]]) {
    if (toggle.getAttribute(attribute) !== value) toggle.setAttribute(attribute, value);
  }
  if (toggle.getAttribute("data-workbench-tooltip") !== label) setWorkbenchTooltip(toggle, label);
  const toggleIcon = icon(ruleAssistanceExpanded ? "layout-sidebar-right" : "layout-sidebar-right-off");
  if (toggle.innerHTML !== toggleIcon) toggle.innerHTML = toggleIcon;
  if (expanded) requestAnimationFrame(() => {
    const response = elements["assist-sidebar-content"].querySelector(".assist-chat-response");
    if (response && ruleAssistance) response.scrollTop = ruleAssistance.followOutput ? response.scrollHeight : ruleAssistance.scrollTop;
    syncRuleAssistanceScrollControl();
  });
}

function getAssistanceSidebarBounds() {
  return { min: 320, max: Math.max(320, Math.min(680, document.documentElement.clientWidth - 400)) };
}

function setAssistanceSidebarWidth(value) {
  const bounds = getAssistanceSidebarBounds();
  ruleAssistanceSidebarWidth = Math.round(Math.max(bounds.min, Math.min(bounds.max, value)));
  document.documentElement.style.setProperty("--assist-sidebar-width", `${ruleAssistanceSidebarWidth}px`);
  assistanceSidebarSplitter?.sync();
  requestAnimationFrame(syncRuleAssistanceScrollControl);
}

function cancelRuleAssistance() {
  const chat = ruleAssistance;
  const active = chat?.active;
  if (!active) return;
  active.controller.abort();
  active.turn.status = "Operation canceled.";
  active.turn.failed = false;
  if (active.submittedInput !== null && chat.input === "") chat.input = active.submittedInput;
  syncRuleAssistance();
}

function getAssistanceEditorText() {
  if (ruleAssistance?.viewKind === "rule-issues") {
    const issue = getRuleAssistanceTarget();
    return issue ? JSON.stringify(issue) : undefined;
  }
  const candidate = getRuleAssistanceCandidate();
  if (!candidate) return undefined;
  const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  return ruleAssistance.viewKind === "candidate-sources" && editor?.dataset.proposedCandidateKey === candidate.key
    ? editor.value : getDecision(candidate).proposedText;
}

function renderAssistanceSendIcon(running) {
  return running
    ? icon("stop-circle")
    : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V4m-5 5 5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

function renderAssistanceContextNote(message, iconName) {
  return `<p class="assist-chat-scope">${icon(iconName)}<span>${escapeHtml(message)}</span></p>`;
}

function canRetryRuleAssistance(turn) {
  return Boolean(turn?.failed && !turn.answer && ruleAssistance && !ruleAssistance.active
    && ruleAssistance.turns.at(-1) === turn && getAssistanceEditorText() === turn.proposedText);
}

function renderRuleAssistanceError(turn, index) {
  const failure = turn.error || { message: "The AI chat request could not be completed." };
  return `<div class="assist-chat-error" role="alert" aria-atomic="true">${icon("error")}<div class="assist-chat-error-content"><div class="assist-chat-error-message"><p>${escapeHtml(failure.message)}</p>${failure.diagnosticId ? `<p class="assist-chat-error-reference"><span class="assist-chat-error-reference-label">Diagnostic Reference:</span> ${escapeHtml(failure.diagnosticId)}</p>` : ""}</div><div class="assist-chat-error-actions"><button class="button clickable assist-chat-error-retry" type="button" data-assist-error-retry="${index}" ${canRetryRuleAssistance(turn) ? "" : "disabled"}>Try again</button></div></div></div>`;
}

function createRuleAssistanceError(message, code = "rule-assistance-failed", diagnosticId = null) {
  return Object.assign(new Error(message), { assistanceError: { code, message, diagnosticId } });
}

function renderAssistanceModelProfile(profile) {
  const model = assistanceModelLabel(profile?.model);
  return `${renderLlmModelIcon(profile?.model)}${escapeHtml(model)}${profile?.reasoningEffort ? ` · ${escapeHtml(capitalize(profile.reasoningEffort))}` : ""}`;
}

let assistanceModelOptions = null;
let assistanceModelConfiguration = null;
let assistanceModelOptionsLoading = false;
let assistanceModelOptionsRefreshing = false;
let assistanceModelOptionsError = "";
let assistanceModelPicker = null;
let newRuleAssistanceDialog = null;

function assistanceModelLabel(model) {
  if (!model) return "Unavailable";
  const parts = model.split("-");
  return parts[0] === "gpt" ? `GPT-${parts.slice(1).map(capitalize).join(" ")}` : parts.map(capitalize).join(" ");
}

function assistanceEffortLabel(effort) {
  return effort === "xhigh" ? "Extra High" : capitalize(effort || "");
}

function getAssistanceModelProfile(chat = ruleAssistance, config = globalThis.__HOSTED_RULE_WORKBENCH__) {
  if (chat?.active?.profile) return chat.active.profile;
  const runtime = config?.ruleAssistance;
  const selection = runtime?.profiles?.[chat?.viewKind];
  return selection ? { ...runtime, ...selection } : null;
}

function resolveAssistanceModelEffort(model, profile = getAssistanceModelProfile(), draft = ruleAssistance?.modelSelectionDraft) {
  if (!model) throw new Error("The requested model is absent from supported choices.");
  for (const choice of [draft, profile]) {
    if (choice?.model === model.model) return { effort: choice.reasoningEffort, source: "configured" };
  }
  const effort = ["medium", "low", "high", "xhigh"].find(value => model.reasoningEfforts.includes(value));
  if (!effort) throw new Error("The requested model has no supported reasoning effort.");
  return { effort, source: "fallback" };
}

async function requestAssistanceModelOperation(operation, args = {}) {
  return requestWorkingData(operation, args);
}

async function requestWorkingData(operation, args = {}) {
  const config = globalThis.__HOSTED_RULE_WORKBENCH__;
  if (!config?.operationToken) throw new Error("Workbench authorization is unavailable. Read runtime settings before retrying.");
  const response = await fetch("/working-data", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Workbench-Operation-Token": config.operationToken },
    body: JSON.stringify({ payloadBase64: encodeBase64Utf8(JSON.stringify({ operation, args })) })
  });
  const result = await response.json();
  if (!response.ok || result.error) {
    const error = new Error(result.error?.message || `Working-data operation failed with HTTP ${response.status}`);
    error.code = result.error?.code || "unknown-outcome";
    throw error;
  }
  if (!Object.hasOwn(result, "value")) {
    const error = new Error("The operation returned an unconfirmed result. Read saved state before retrying.");
    error.code = "unknown-outcome";
    throw error;
  }
  return result.value;
}

function applyAssistanceModelConfiguration(configuration) {
  const names = ["default", "ruleEvaluation", "chat-details", "assessment-details", "rule-issue"];
  const views = ["candidate-sources", "assessment-results", "rule-issues"];
  if (!Number.isSafeInteger(configuration?.revision) || configuration.revision < 0
    || !names.every(name => isLlmProfile(configuration.effectiveProfiles?.[name]))
    || !views.every(view => isLlmProfile(configuration.chatProfiles?.[view])
      && names.includes(configuration.chatProfiles[view].profile) && typeof configuration.chatProfiles[view].inherited === "boolean")) {
    throw new Error("Model configuration returned invalid profile settings. No selection was accepted.");
  }
  if (assistanceModelConfiguration && configuration.revision < assistanceModelConfiguration.revision) return;
  assistanceModelConfiguration = configuration;
  ++runtimeConfigurationRequest;
  const runtime = globalThis.__HOSTED_RULE_WORKBENCH__?.ruleAssistance;
  if (runtime) runtime.profiles = configuration.chatProfiles;
}

async function loadAssistanceModelOptions(refresh = false) {
  if (assistanceModelOptionsLoading) return;
  assistanceModelOptionsLoading = true;
  assistanceModelOptionsRefreshing = refresh;
  assistanceModelOptionsError = "";
  syncAssistanceModelProfile();
  if (refresh) showToast("Checking CLI model availability...");
  try {
    const result = await requestAssistanceModelOperation(refresh ? "model-options" : "cached-model-options");
    if (!Array.isArray(result.models) || !result.models.length || result.models.length > 2048
      || new Set(result.models.map(model => model.model)).size !== result.models.length
      || !result.models.every(model => isLlmProfile({ model: model.model, reasoningEffort: "high" })
        && Array.isArray(model.reasoningEfforts) && model.reasoningEfforts.length > 0
        && model.reasoningEfforts.every(effort => ["low", "medium", "high", "xhigh"].includes(effort))
        && [0, 1, 2].includes(model.retirementStatusId))) {
      throw new Error("Supported model choices are invalid or unavailable. Refresh the model list; no fallback was selected.");
    }
    applyAssistanceModelConfiguration(result.configuration);
    assistanceModelOptions = result.models;
    if (refresh) {
      confirmSavedChanges();
      showToast("Supported model choices refreshed and saved.");
    }
  } catch (error) {
    assistanceModelOptionsError = error.message;
    showToast(error.message, true);
  } finally {
    assistanceModelOptionsLoading = false;
    assistanceModelOptionsRefreshing = false;
    syncAssistanceModelProfile();
  }
}

function isDefaultAssistanceModelSelection(settings) {
  const defaults = assistanceModelConfiguration?.effectiveProfiles.default;
  return Boolean(settings && defaults && settings.model === defaults.model && settings.reasoningEffort === defaults.reasoningEffort);
}

function getAssistanceModelControlLabels(profile) {
  const draft = ruleAssistance?.modelSelectionDraft;
  const selected = draft || profile;
  const knownEffort = assistanceModelOptions?.some(model => model.model === selected.model && model.reasoningEfforts.includes(selected.reasoningEffort));
  const model = assistanceModelLabel(selected.model);
  const effort = draft && !knownEffort ? "Choose effort" : assistanceEffortLabel(selected.reasoningEffort);
  const inherited = draft ? isDefaultAssistanceModelSelection(draft) : profile.inherited;
  return {
    model, effort, settings: inherited ? "Default" : "User defined",
    details: `${model} details, Effort Level: ${effort}, Chat LLM Settings: ${inherited ? "Default" : "User Defined"}`
  };
}

function renderAssistanceModelControls(profile) {
  if (!profile) return renderAssistanceModelProfile(profile);
  const selected = ruleAssistance?.modelSelectionDraft || profile;
  const labels = getAssistanceModelControlLabels(profile);
  return `<span class="assist-model-controls" role="group" aria-label="Chat model and effort">
    <button type="button" data-assist-model aria-label="Choose chat model" aria-haspopup="dialog" aria-expanded="false" aria-controls="assist-model-picker" data-workbench-tooltip="${escapeHtml(labels.model)}" data-workbench-tooltip-case="preserve">
      <span data-assist-model-brand data-model="${escapeHtml(selected.model)}">${renderLlmModelIcon(selected.model)}</span><span data-assist-model-label>${escapeHtml(labels.model)}</span>
    </button><button type="button" data-assist-effort aria-label="Configure reasoning effort" aria-haspopup="dialog" aria-expanded="false" aria-controls="assist-model-picker" data-workbench-tooltip="${escapeHtml(labels.details)}" data-workbench-tooltip-case="preserve"><span data-assist-effort-label>${escapeHtml(labels.effort)}</span><span class="assist-model-settings"><span aria-hidden="true">·</span><span data-assist-settings-label>${escapeHtml(labels.settings)}</span></span></button>
    </span><small class="assist-model-status" data-assist-model-status hidden></small>`;
}

async function changeAssistanceModelSelection(field, value, model) {
  const chat = ruleAssistance;
  const profile = getAssistanceModelProfile();
  if (!chat || chat.active || chat.modelSelectionSaving || !profile || !assistanceModelOptions) return false;
  const settings = { model: profile.model, reasoningEffort: profile.reasoningEffort, ...chat.modelSelectionDraft };
  if (field === "model") {
    const model = assistanceModelOptions.find(choice => choice.model === value);
    if (!model) {
      showToast("This model is not in the supported choices. Refresh the model list before selecting it.", true);
      return false;
    }
    settings.model = value;
    settings.reasoningEffort = resolveAssistanceModelEffort(model, profile, chat.modelSelectionDraft).effort;
  }
  else {
    settings.model = model || settings.model;
    settings.reasoningEffort = value;
  }
  chat.modelSelectionDraft = settings;
  if (!assistanceModelOptions.some(model => model.model === settings.model && model.reasoningEfforts.includes(settings.reasoningEffort))) {
    syncAssistanceModelProfile();
    showToast("Choose a supported effort for this model. The saved selection has not changed.");
    return false;
  }
  return saveAssistanceModelSelection(chat, settings);
}

async function saveAssistanceModelSelection(chat, settings) {
  const profile = getAssistanceModelProfile(chat);
  if (!profile || chat.active || chat.modelSelectionSaving) return false;
  if (!assistanceModelConfiguration) {
    showToast("Read supported model choices before saving a selection.");
    return false;
  }
  if (["chat-details", "assessment-details", "rule-issue"].includes(profile.profile) && isDefaultAssistanceModelSelection(settings)) settings = null;
  const unchanged = settings === null ? profile.inherited
    : !profile.inherited && settings.model === profile.model && settings.reasoningEffort === profile.reasoningEffort;
  if (unchanged && !chat.modelSelectionError) {
    delete chat.modelSelectionDraft;
    syncAssistanceModelProfile();
    return true;
  }
  chat.modelSelectionSaving = true;
  if (chat.modelSelectionError && elements["toast-message"]?.textContent === chat.modelSelectionError) dismissNotification();
  delete chat.modelSelectionError;
  syncAssistanceModelProfile();
  try {
    const result = await requestAssistanceModelOperation("save-model-profile", {
      expectedRevision: assistanceModelConfiguration.revision, profile: profile.profile, settings
    });
    applyAssistanceModelConfiguration(result);
    delete chat.modelSelectionDraft;
    confirmSavedChanges();
    return true;
  } catch (error) {
    chat.modelSelectionError = error.message;
    showToast(error.message, true);
    return false;
  } finally {
    chat.modelSelectionSaving = false;
    if (ruleAssistance === chat) syncAssistanceModelProfile();
  }
}

function setAssistanceControlAttribute(control, name, value) {
  if (control.getAttribute(name) !== value) control.setAttribute(name, value);
}

function updateAssistanceModelControls(chip, profile) {
  const chat = ruleAssistance;
  const selected = chat?.modelSelectionDraft || profile;
  const brand = chip.querySelector("[data-assist-model-brand]");
  if (brand.dataset.model !== selected.model) {
    brand.innerHTML = renderLlmModelIcon(selected.model);
    brand.dataset.model = selected.model;
  }
  const label = chip.querySelector("[data-assist-model-label]");
  const labels = getAssistanceModelControlLabels(profile);
  if (label.textContent !== labels.model) label.textContent = labels.model;
  setWorkbenchTooltip(label, null);
  const effort = chip.querySelector("[data-assist-effort-label]");
  if (effort.textContent !== labels.effort) effort.textContent = labels.effort;
  const settings = chip.querySelector("[data-assist-settings-label]");
  if (settings.textContent !== labels.settings) settings.textContent = labels.settings;
  const status = chip.querySelector("[data-assist-model-status]");
  const statusText = chat?.modelSelectionError ? "Unsaved" : "";
  if (status.textContent !== statusText) status.textContent = statusText;
  if (status.hidden !== !statusText) status.hidden = !statusText;
  for (const selector of ["[data-assist-model]", "[data-assist-effort]"]) {
    const button = chip.querySelector(selector);
    setWorkbenchTooltip(button, selector === "[data-assist-model]" ? labels.model : labels.details);
    setAssistanceControlAttribute(button, "data-workbench-tooltip-case", "preserve");
    const disabled = Boolean(chat?.active || chat?.modelSelectionSaving || assistanceModelOptionsLoading);
    if (button.disabled !== disabled) button.disabled = disabled;
    setAssistanceControlAttribute(button, "aria-expanded", String(assistanceModelPicker?.chat === chat));
  }
}

function closeAssistanceModelPicker(restoreFocus = true) {
  const picker = assistanceModelPicker;
  if (!picker) return;
  assistanceModelPicker = null;
  picker.resizeObserver.disconnect();
  picker.element.remove();
  document.removeEventListener("pointerdown", dismissAssistanceModelPicker, true);
  document.removeEventListener("focusin", dismissAssistanceModelPicker, true);
  document.removeEventListener("scroll", positionAssistanceModelPicker, true);
  window.removeEventListener("resize", positionAssistanceModelPicker);
  syncAssistanceModelProfile();
  if (restoreFocus && ruleAssistance === picker.chat) {
    elements["assist-sidebar-content"].querySelector(picker.origin === "effort" ? "[data-assist-effort]" : "[data-assist-model]")?.focus({ preventScroll: true });
  }
}

function dismissAssistanceModelPicker(event) {
  const picker = assistanceModelPicker;
  if (!picker || picker.element.contains(event.target)
    || elements["assist-sidebar-content"].querySelector(".assist-chat-profile")?.contains(event.target)) return;
  closeAssistanceModelPicker(false);
}

function positionAssistanceModelPicker(event) {
  const picker = assistanceModelPicker;
  if (!picker || (event?.type === "scroll" && picker.element.contains(event.target))) return;
  const anchor = elements["assist-sidebar-content"].querySelector("[data-assist-model]")?.getBoundingClientRect();
  if (!anchor) return;
  const above = anchor.top - 12;
  const below = window.innerHeight - anchor.bottom - 12;
  const width = Math.min(360, window.innerWidth - 24);
  const heightLimit = Math.max(above, below);
  for (const [name, value] of [["width", `${width}px`], ["maxHeight", `${Math.max(0, heightLimit)}px`]]) {
    if (picker.element.style[name] !== value) picker.element.style[name] = value;
  }
  const bounds = picker.element.getBoundingClientRect();
  const left = Math.max(12, Math.min(anchor.left, window.innerWidth - bounds.width - 12));
  const top = above >= below ? Math.max(12, anchor.top - bounds.height) : anchor.bottom;
  for (const [name, value] of [["left", `${left}px`], ["top", `${top}px`]]) {
    if (picker.element.style[name] !== value) picker.element.style[name] = value;
  }
}

function revealAssistanceModelPickerRow(button) {
  const list = button?.closest(".assist-model-list");
  if (!list) return;
  const top = list.getBoundingClientRect().top + list.clientTop;
  const bottom = top + list.clientHeight;
  const bounds = button.getBoundingClientRect();
  if (bounds.top < top) list.scrollTop += bounds.top - top;
  else if (bounds.bottom > bottom) list.scrollTop += bounds.bottom - bottom;
}

async function openAssistanceModelPicker(view) {
  const chat = ruleAssistance;
  const profile = getAssistanceModelProfile();
  if (!chat || !profile || chat.active || chat.modelSelectionSaving) return;
  if (assistanceModelPicker?.chat === chat && assistanceModelPicker.view === view) {
    closeAssistanceModelPicker();
    return;
  }
  closeNewRuleAssistanceDialog(false);
  closeAssistanceModelPicker(false);
  const element = document.createElement("div");
  element.id = "assist-model-picker";
  element.className = "assist-model-picker frosted-glass";
  element.setAttribute("role", "dialog");
  element.tabIndex = -1;
  element.addEventListener("click", handleAssistanceModelPickerClick);
  element.addEventListener("input", event => {
    if (!event.target.matches("[data-assist-picker-search]")) return;
    assistanceModelPicker.query = event.target.value;
    syncAssistanceModelPicker();
  });
  element.addEventListener("keydown", handleAssistanceModelPickerKeydown);
  assistanceModelPicker = { chat, element, view, origin: view, model: (chat.modelSelectionDraft || profile).model, query: "" };
  const picker = assistanceModelPicker;
  picker.resizeObserver = new ResizeObserver(() => {
    if (assistanceModelPicker === picker) positionAssistanceModelPicker();
  });
  document.body.append(element);
  picker.resizeObserver.observe(element);
  document.addEventListener("pointerdown", dismissAssistanceModelPicker, true);
  document.addEventListener("focusin", dismissAssistanceModelPicker, true);
  document.addEventListener("scroll", positionAssistanceModelPicker, true);
  window.addEventListener("resize", positionAssistanceModelPicker);
  syncAssistanceModelProfile();
  const initialFocus = element.querySelector('[aria-pressed="true"], [aria-checked="true"]') || element.querySelector("button");
  initialFocus?.focus({ preventScroll: true });
  revealAssistanceModelPickerRow(initialFocus);
  if (!assistanceModelOptions) {
    await loadAssistanceModelOptions();
    if (assistanceModelPicker?.element === element && document.activeElement === initialFocus) {
      const selected = element.querySelector('[aria-pressed="true"], [aria-checked="true"]');
      selected?.focus({ preventScroll: true });
      revealAssistanceModelPickerRow(selected);
    }
  }
}

function syncAssistanceModelPicker() {
  const picker = assistanceModelPicker;
  if (!picker) return;
  if (picker.chat !== ruleAssistance || picker.chat.active || !getAssistanceModelProfile()) {
    closeAssistanceModelPicker(false);
    return;
  }
  const { element, chat } = picker;
  const profile = getAssistanceModelProfile();
  const selected = chat.modelSelectionDraft || profile;
  const busy = Boolean(chat.modelSelectionSaving || assistanceModelOptionsLoading);
  if (picker.renderedView !== picker.view) {
    element.innerHTML = `<div class="assist-model-picker-header">${picker.view === "models"
      ? `<div class="assist-model-picker-leading"><span class="assist-model-picker-provider">${icon("copilot")}Copilot</span><input id="assist-model-picker-search" class="assist-model-picker-search" data-assist-picker-search aria-label="Search chat models" placeholder="Search models" autocomplete="off" hidden></div><div class="assist-model-picker-actions"><button class="assist-model-picker-icon" type="button" data-assist-picker-search-toggle aria-label="Search models" aria-controls="assist-model-picker-search" aria-expanded="false" data-workbench-tooltip="Search models">${icon("search")}</button><button class="assist-model-picker-icon" type="button" data-assist-picker-refresh aria-label="Refresh supported model choices" data-workbench-tooltip="Refresh supported model choices">${customIcon("restore")}</button></div>`
      : `<div class="assist-model-picker-config-title"><button class="assist-model-picker-icon" type="button" data-assist-picker-back aria-label="Back to models">${icon("arrow-left")}</button><span data-assist-picker-model-name></span></div><button class="assist-model-picker-icon" type="button" data-assist-picker-default aria-label="Use default model and effort" title="Restore this panel's default model and effort">${icon("discard")}</button>`}</div>
      ${picker.view === "models" ? '<div class="assist-model-list scroll-surface" role="menu" aria-label="Chat models"></div>'
        : '<div class="assist-model-picker-section"><span class="assist-model-picker-section-label">Effort Level</span><div class="assist-effort-segments" role="group" aria-label="Effort level"></div></div>'}
      <div class="assist-model-picker-footer" hidden><button class="assist-model-picker-save" type="button" data-assist-picker-save hidden>${icon("save")}Save selection</button></div>`;
    picker.renderedView = picker.view;
    picker.renderedOptions = null;
    picker.renderedQuery = null;
    picker.renderedModel = null;
  }
  setAssistanceControlAttribute(element, "aria-label", picker.view === "models" ? "Choose a chat model" : `Configure ${assistanceModelLabel(picker.model)}`);
  if (picker.view === "models") {
    const list = element.querySelector(".assist-model-list");
    if (picker.renderedOptions !== assistanceModelOptions || picker.renderedQuery !== picker.query) {
      const models = (assistanceModelOptions || []).filter(model => assistanceModelLabel(model.model).toLowerCase().includes(picker.query.toLowerCase())
        || model.model.toLowerCase().includes(picker.query.toLowerCase()));
      list.innerHTML = models.map((model, index) => {
        const retirement = model.retirementStatusId === 1 ? "Retiring" : model.retirementStatusId === 2 ? "Retired" : "";
        const retirementId = `assist-model-retirement-${index}`;
        return `<div class="assist-model-row${model.retirementStatusId === 1 ? " llm-status-retiring" : ""}" data-retirement-status="${model.retirementStatusId}" data-assist-picker-row="${escapeHtml(model.model)}">
          <button type="button" role="menuitemradio" aria-checked="false" data-assist-picker-model="${escapeHtml(model.model)}"${retirement ? ` aria-describedby="${retirementId}"` : ""}><span class="assist-model-check"></span>${model.retirementStatusId === 1 ? `<span class="llm-retirement-warning">${icon("warning")}</span>` : ""}<span class="assist-model-name" title="${escapeHtml(model.model)}">${escapeHtml(assistanceModelLabel(model.model))}</span>${retirement ? `<span class="ui-badge status-capsule${model.retirementStatusId === 2 ? " status-capsule--compact" : ""} llm-retirement-status" id="${retirementId}" title="The CLI reports that this model ${model.retirementStatusId === 1 ? "is scheduled for retirement" : "is retired"}."><span>${retirement}</span></span>` : ""}<span class="assist-model-detail"></span></button>
          <button type="button" tabindex="-1" data-assist-picker-configure="${escapeHtml(model.model)}" aria-label="Configure ${escapeHtml(assistanceModelLabel(model.model))}" title="Configure model">${icon("chevron-right-compact")}</button></div>`;
      }).join("")
        || (assistanceModelOptions ? '<p class="assist-model-list-empty" role="status">No models match your search.</p>' : "");
      picker.renderedOptions = assistanceModelOptions;
      picker.renderedQuery = picker.query;
    }
    for (const row of list.querySelectorAll("[data-assist-picker-row]")) {
      const active = row.dataset.assistPickerRow === selected.model;
      row.classList.toggle("is-selected", active);
      setAssistanceControlAttribute(row.querySelector("[data-assist-picker-model]"), "aria-checked", String(active));
      const check = row.querySelector(".assist-model-check");
      const markup = active ? icon("check-compact") : "";
      if (check.innerHTML !== markup) check.innerHTML = markup;
      const detail = row.querySelector(".assist-model-detail");
      const model = assistanceModelOptions.find(model => model.model === row.dataset.assistPickerRow);
      const resolution = resolveAssistanceModelEffort(model, profile, chat.modelSelectionDraft);
      const label = assistanceEffortLabel(resolution.effort);
      if (detail.textContent !== label) detail.textContent = label;
      if (detail.dataset.effortSource !== resolution.source) detail.dataset.effortSource = resolution.source;
    }
  } else {
    const model = assistanceModelOptions?.find(model => model.model === picker.model);
    const label = element.querySelector("[data-assist-picker-model-name]");
    if (label.textContent !== assistanceModelLabel(picker.model)) label.textContent = assistanceModelLabel(picker.model);
    if (picker.renderedModel !== picker.model || picker.renderedOptions !== assistanceModelOptions) {
      element.querySelector(".assist-effort-segments").innerHTML = ["low", "medium", "high", "xhigh"]
        .filter(effort => model?.reasoningEfforts.includes(effort))
        .map(effort => `<button type="button" data-assist-picker-effort="${effort}" aria-pressed="false">${assistanceEffortLabel(effort)}</button>`).join("");
      picker.renderedModel = picker.model;
      picker.renderedOptions = assistanceModelOptions;
    }
    const resolution = model ? resolveAssistanceModelEffort(model, profile, chat.modelSelectionDraft) : null;
    for (const button of element.querySelectorAll("[data-assist-picker-effort]")) {
      setAssistanceControlAttribute(button, "aria-pressed", String(button.dataset.assistPickerEffort === resolution?.effort));
    }
  }
  const header = element.querySelector(".assist-model-picker-header");
  const footer = element.querySelector(".assist-model-picker-footer");
  const progress = header.querySelector(".assist-model-picker-progress");
  header.classList.toggle("is-refreshing", assistanceModelOptionsRefreshing);
  if (assistanceModelOptionsRefreshing && !progress) {
    const template = document.createElement("template");
    template.innerHTML = renderWaitingPanel({ title: "Refreshing supported models", body: "Checking CLI model availability." });
    const line = template.content.firstElementChild;
    line.classList.add("assist-model-picker-progress");
    for (const attribute of ["role", "aria-live", "aria-atomic"]) line.removeAttribute(attribute);
    line.setAttribute("aria-hidden", "true");
    line.setAttribute("data-waiting-panel-linear", "");
    header.append(line);
    syncWaitingPanels();
  } else if (!assistanceModelOptionsRefreshing && progress) {
    progress.remove();
    syncWaitingPanels();
  }
  const save = element.querySelector("[data-assist-picker-save]");
  if (!chat.modelSelectionSaving && save.hidden !== !chat.modelSelectionDraft) save.hidden = !chat.modelSelectionDraft;
  if (footer.hidden !== save.hidden) footer.hidden = save.hidden;
  for (const button of element.querySelectorAll("button")) {
    const unavailable = button === save && !assistanceModelOptions?.some(model => model.model === selected.model && model.reasoningEfforts.includes(selected.reasoningEffort));
    const inherited = button.hasAttribute("data-assist-picker-default") && profile.inherited && !chat.modelSelectionDraft;
    setAssistanceControlAttribute(button, "aria-disabled", String(busy || unavailable || inherited));
  }
  setAssistanceControlAttribute(element, "aria-busy", String(busy));
  positionAssistanceModelPicker();
}

function setAssistanceModelPickerSearchVisible(visible) {
  const picker = assistanceModelPicker;
  const search = picker.element.querySelector("[data-assist-picker-search]");
  if (!visible) {
    picker.query = "";
    search.value = "";
  }
  search.hidden = !visible;
  picker.element.querySelector(".assist-model-picker-provider").hidden = visible;
  setAssistanceControlAttribute(picker.element.querySelector("[data-assist-picker-search-toggle]"), "aria-expanded", String(visible));
  syncAssistanceModelPicker();
}

async function handleAssistanceModelPickerClick(event) {
  const picker = assistanceModelPicker;
  const button = event.target.closest("button");
  if (!picker || !button || !picker.element.contains(button)) return;
  event.preventDefault();
  if (button.getAttribute("aria-disabled") === "true") return;
  if (button.hasAttribute("data-assist-picker-back")) {
    picker.view = "models";
    syncAssistanceModelPicker();
    (picker.element.querySelector('[aria-checked="true"]') || picker.element.querySelector("[data-assist-picker-model]"))?.focus({ preventScroll: true });
  } else if (button.hasAttribute("data-assist-picker-search-toggle")) {
    const search = picker.element.querySelector("[data-assist-picker-search]");
    setAssistanceModelPickerSearchVisible(search.hidden);
    if (!search.hidden) search.focus({ preventScroll: true });
  } else if (button.hasAttribute("data-assist-picker-refresh")) {
    await loadAssistanceModelOptions(true);
  } else if (button.hasAttribute("data-assist-picker-configure")) {
    configureAssistanceModelPicker(button.dataset.assistPickerConfigure);
  } else if (button.hasAttribute("data-assist-picker-model")) {
    picker.model = button.dataset.assistPickerModel;
    const saved = await changeAssistanceModelSelection("model", picker.model);
    if (assistanceModelPicker !== picker) return;
    if (saved) closeAssistanceModelPicker();
    else if (!assistanceModelOptions.some(model => model.model === picker.model && model.reasoningEfforts.includes(picker.chat.modelSelectionDraft?.reasoningEffort))) {
      picker.view = "effort";
      syncAssistanceModelPicker();
      picker.element.querySelector("[data-assist-picker-effort]")?.focus({ preventScroll: true });
    }
  } else if (button.hasAttribute("data-assist-picker-effort")) {
    await changeAssistanceModelSelection("effort", button.dataset.assistPickerEffort, picker.model);
  } else if (button.hasAttribute("data-assist-picker-default")) {
    if (await saveAssistanceModelSelection(picker.chat, null) && assistanceModelPicker === picker) {
      picker.model = getAssistanceModelProfile().model;
      syncAssistanceModelPicker();
    }
  } else if (button.hasAttribute("data-assist-picker-save")) {
    if (await saveAssistanceModelSelection(picker.chat, picker.chat.modelSelectionDraft) && assistanceModelPicker === picker) closeAssistanceModelPicker();
  }
}

function configureAssistanceModelPicker(model) {
  const picker = assistanceModelPicker;
  if (!picker || picker.chat.modelSelectionSaving || assistanceModelOptionsLoading) return;
  if (picker.view === "models") setAssistanceModelPickerSearchVisible(false);
  picker.model = model;
  picker.view = "effort";
  syncAssistanceModelPicker();
  (picker.element.querySelector('[aria-pressed="true"]')
    || picker.element.querySelector("[data-assist-picker-effort], [data-assist-picker-back]"))?.focus({ preventScroll: true });
}

function handleAssistanceModelPickerKeydown(event) {
  const picker = assistanceModelPicker;
  if (!picker) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    const search = picker.element.querySelector("[data-assist-picker-search]");
    if (search && !search.hidden) {
      setAssistanceModelPickerSearchVisible(false);
      const selected = picker.element.querySelector('[data-assist-picker-model][aria-checked="true"]')
        || picker.element.querySelector("[data-assist-picker-model]")
        || picker.element.querySelector("[data-assist-picker-search-toggle]");
      selected.focus({ preventScroll: true });
      revealAssistanceModelPickerRow(selected);
    } else {
      closeAssistanceModelPicker(false);
      if (ruleAssistance === picker.chat) elements["assist-sidebar-content"].querySelector(".assist-goal")?.focus({ preventScroll: true });
    }
    return;
  }
  if (picker.view === "models" && event.key === "ArrowRight" && event.target.matches("[data-assist-picker-model]")) {
    event.preventDefault();
    configureAssistanceModelPicker(event.target.dataset.assistPickerModel);
    return;
  }
  if (picker.view === "models" && event.key === "ArrowLeft" && event.target.matches("[data-assist-picker-configure]")) {
    event.preventDefault();
    event.target.closest(".assist-model-row").querySelector("[data-assist-picker-model]").focus({ preventScroll: true });
    return;
  }
  const selector = picker.view === "models" ? "[data-assist-picker-model]" : "[data-assist-picker-effort]";
  const buttons = [...picker.element.querySelectorAll(selector)];
  const target = picker.view === "models" ? event.target.closest(".assist-model-row")?.querySelector(selector) : event.target;
  const index = buttons.indexOf(target);
  const keys = picker.view === "models" ? ["ArrowDown", "ArrowUp", "Home", "End"] : ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"];
  if (index < 0 || !keys.includes(event.key)) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
    : (index + (["ArrowUp", "ArrowLeft"].includes(event.key) ? -1 : 1) + buttons.length) % buttons.length;
  buttons[next].focus({ preventScroll: true });
  revealAssistanceModelPickerRow(buttons[next]);
}

function syncAssistanceModelProfile() {
  const sidebar = elements["assist-sidebar-content"];
  const chip = sidebar?.querySelector(".assist-chat-profile");
  const profile = getAssistanceModelProfile();
  if (chip) {
    if (!profile || !chip.querySelector("[data-assist-model]")) {
      const markup = renderAssistanceModelControls(profile);
      if (chip.innerHTML !== markup) chip.innerHTML = markup;
    }
    if (profile && chip.querySelector("[data-assist-model]")) updateAssistanceModelControls(chip, profile);
  }
  syncAssistanceModelPicker();
  const send = sidebar?.querySelector("[data-assist-send]");
  if (send && ruleAssistance && !ruleAssistance.active) {
    const ready = Boolean(ruleAssistance.input.trim() && isLlmProfile(profile)
      && !ruleAssistance.clearing && !ruleAssistance.modelSelectionDraft && !ruleAssistance.modelSelectionSaving);
    send.disabled = !ready;
    send.classList.toggle("assist-chat-send-ready", ready);
    send.classList.toggle("clickable", ready);
  }
}

function renderRuleAssistance(target) {
  const chat = ruleAssistance;
  const isIssue = chat.viewKind === "rule-issues";
  const contextLabel = isIssue ? target.title : getEffectiveHostedRuleId(target);
  const scope = isIssue ? "Issue, affected rules, recorded evidence, and catalog snapshot; excludes drafts and Plan changes."
    : "Assessment, sources, and catalog snapshot; excludes other drafts and Plan changes.";
  const profile = getAssistanceModelProfile();
  const running = Boolean(chat.active);
  const ready = Boolean(chat.input.trim() && profile?.model && !chat.clearing && !chat.modelSelectionDraft && !chat.modelSelectionSaving);
  const messages = chat.turns.map((turn, index) => `
    <div class="assist-chat-user-message">${escapeHtml(turn.question)}</div>
    ${turn.answer ? `<div class="assist-chat-ai-message">
      <div class="assist-chat-message-author">${turn.duration ? `Completed in ${escapeHtml(turn.duration)}` : "Completion time unavailable"}</div>
      ${renderAssistanceContextNote(scope, "tools")}
      <div class="assist-chat-message-text">${escapeHtml(turn.answer.message)}</div>
      ${turn.answer.suggestedWording ? `<section class="assist-chat-inline-wording">
        <p>I suggest updating the rule to:</p>
        <div class="assist-chat-wording-block">
          <pre class="evidence-box">${escapeHtml(turn.answer.suggestedWording)}</pre>
          <div class="assist-chat-floating-toolbar" role="toolbar" aria-label="Suggested wording actions">
            <button class="titlebar-icon clickable assist-chat-floating-action" type="button" data-assist-copy="${index}" aria-label="Copy suggested rule wording" data-workbench-tooltip="Copy suggested wording">${icon("copy")}</button>
          </div>
        </div>
      </section>` : ""}
    </div>` : ""}
    ${turn.failed ? renderRuleAssistanceError(turn, index) : turn.status ? `<div class="assist-chat-operation-message" role="status">${chat.active?.turn === turn ? renderShimmerHeading(turn.status) : escapeHtml(turn.status)}</div>` : ""}
  `).join("");
  const waiting = running ? renderWaitingPanel({ title: chat.active.turn.status, body: "Preparing rule assistance." })
    .replace('class="waiting-panel"', 'class="waiting-panel assist-chat-animation-layer" aria-hidden="true"') : "";
  return `<section class="rule-assistance" data-rule-assistance>
    <div class="assist-header"><span class="section-label">AI Assistance:</span><div class="assist-sidebar-heading-actions">
      <button class="titlebar-icon clickable" type="button" data-assist-clear aria-label="New chat" data-workbench-tooltip="New chat" aria-haspopup="dialog" aria-controls="assist-new-chat-dialog" aria-expanded="${newRuleAssistanceDialog?.chat === chat}" ${running || chat.clearing || !chat.turns.length ? "disabled" : ""}>${icon("add")}</button>
      <button class="titlebar-icon clickable" type="button" data-assist-sidebar-close aria-label="Close AI assistance" data-workbench-tooltip="Close AI assistance">${icon("close")}</button>
    </div></div>
    <div id="rule-assistance-body" data-assist-body>
    ${renderInformationPanel(`<p>${profile?.model ? "This response is AI-generated. Please review it for accuracy and relevance before use." : "AI assistance is unavailable. Restart the Workbench with the current source."}</p>`, { iconMarkup: fluentIcon("info-20-regular"), className: "section-guidance" })}
    <div class="assist-chat-reply-window">
      <div class="assist-chat-conversation-toolbar">
        <span class="assist-chat-identity">${icon("copilot")}<span>Copilot ·</span><em class="assist-chat-context-label">Chat</em></span>
      </div>
      <div class="assist-chat-response scroll-surface" id="rule-assistance-conversation" role="region" aria-label="AI assistance conversation">${messages}</div>
      <button class="scroll-edge-button assist-chat-scroll-latest clickable" type="button" data-assist-scroll-latest aria-label="Scroll to latest reply" data-workbench-tooltip="Scroll to latest reply" aria-controls="rule-assistance-conversation" hidden>${icon("chevron-down")}</button>
    </div>
    <div class="assist-chat-composer ${running ? "assist-chat-running" : ""}">
      ${waiting}
      <span class="assist-chat-context" role="group" aria-label="Current Hosted rule context" data-workbench-tooltip-placement="above">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><ellipse cx="10" cy="10" rx="3.25" ry="7.5"/><path d="M2.5 10h15M4 5.5h12M4 14.5h12"/></svg>
        <em class="assist-chat-context-label">${escapeHtml(contextLabel)}</em>
      </span>
      <textarea class="assist-goal scroll-surface" maxlength="8000" aria-label="Message AI about this ${isIssue ? "rule issue" : "rule"}" placeholder="Chat with Copilot" ${running ? "readonly" : ""}>${escapeHtml(chat.input)}</textarea>
      <div class="assist-chat-toolbar"><span class="assist-chat-profile">${renderAssistanceModelControls(profile)}</span>
      <button class="assist-chat-send ${!running && ready ? "assist-chat-send-ready clickable" : ""}" type="button" data-assist-send aria-label="${running ? "Cancel operation" : "Send request"}" ${!running && !ready ? "disabled" : ""}>${renderAssistanceSendIcon(running)}</button></div>
    </div>
    </div>
  </section>`;
}

function syncRuleAssistance() {
  renderRuleAssistanceSidebar();
  syncRuleAssistanceScrollControl();
  refreshPresentation();
}

async function sendRuleAssistance(retryTurn = null) {
  const chat = ruleAssistance;
  const target = getRuleAssistanceTarget();
  const isIssue = chat?.viewKind === "rule-issues";
  if (!chat || chat.active || chat.clearing || chat.modelSelectionDraft || chat.modelSelectionSaving || !target || (isIssue ? target.id !== chat.ruleIssueId : target.key !== chat.candidateKey) || (retryTurn ? !canRetryRuleAssistance(retryTurn) : !chat.input.trim())) return;
  const proposedText = getAssistanceEditorText();
  const composerSave = persistChatComposer(chat, retryTurn ? retryTurn.question : chat.input);
  const controller = new AbortController();
  const turn = retryTurn || { question: chat.input.trim(), answer: null, proposedText };
  turn.failed = false;
  turn.error = null;
  turn.status = nextRuleAssistanceWaitingPhrase();
  const submittedInput = !retryTurn || chat.input.trim() === turn.question ? chat.input : null;
  const active = { controller, turn, submittedInput, profile: getAssistanceModelProfile() };
  const preparation = composerSave.then(async composer => {
    const config = await loadWorkbenchRuntimeConfig(controller.signal);
    controller.signal.throwIfAborted();
    const profile = getAssistanceModelProfile({ viewKind: chat.viewKind }, config);
    if (!isLlmProfile(profile) || !/^[0-9a-f]{64}$/.test(profile.authoritySha256 || "")) {
      throw createRuleAssistanceError("Rule assistance runtime configuration is unavailable.");
    }
    const messages = chat.turns.filter(item => item.answer).flatMap(item => [
      { role: "user", content: item.question },
      { role: "assistant", content: item.answer.message + (item.answer.suggestedWording ? `\n\nSuggested wording:\n${item.answer.suggestedWording}` : "") }
    ]);
    messages.push({ role: "user", content: turn.question });
    const request = {
      schemaVersion: 1, requestId: crypto.randomUUID(), authoritySha256: profile.authoritySha256,
      viewKind: chat.viewKind, messages, conversationId: composer.id, composerRevision: composer.revision,
      ...(isIssue ? { ruleIssueId: target.id, ruleIssuesSha256: profile.ruleIssuesSha256 }
        : { candidateKey: target.key, sourceHash: target.hash, proposedText })
    };
    active.requestId = request.requestId;
    active.conversationId = composer.id;
    const prepared = await requestWorkingData("prepare-chat", request);
    chat.composerRevision = prepared.composerRevision;
    active.requestId = prepared.requestId;
    active.conversationId = prepared.conversationId;
    active.profile = { ...profile, model: prepared.model, reasoningEffort: prepared.reasoningEffort };
    return { request, config, profile: active.profile };
  });
  chat.persistence = preparation;
  chat.active = active;
  if (submittedInput !== null) chat.input = "";
  if (!retryTurn) chat.turns.push(turn);
  const startedAt = performance.now();
  syncRuleAssistance();
  try {
    const { request, config, profile } = await preparation;
    controller.signal.throwIfAborted();
    if (profile.catalogSha256 !== state.bundle.catalog.contentSha256 || profile.protectedRulesSha256 !== state.bundle.catalog.protectedRulesContentSha256) {
      throw createRuleAssistanceError("The Hosted catalog changed. Reload the Workbench before asking again.");
    }
    if (isIssue && !/^[0-9a-f]{64}$/.test(profile.ruleIssuesSha256 || "")) {
      throw createRuleAssistanceError("Rule Issue assistance requires the current Workbench server. Close and restart the Workbench before asking again.");
    }
    active.profile = profile;
    if (ruleAssistance === chat) syncAssistanceModelProfile();
    const response = await fetch("/assist-rule", {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", "X-Workbench-Operation-Token": config.operationToken },
      body: JSON.stringify({ payloadBase64: encodeBase64Utf8(JSON.stringify(request)) })
    });
    if (!response.ok) {
      const failure = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
      const details = failure?.error;
      if (details && typeof details === "object" && typeof details.code === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(details.code)
        && typeof details.message === "string" && details.message.trim() && details.message.length <= 2000
        && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(details.message)
        && (details.diagnosticId === null || (typeof details.diagnosticId === "string" && /^[a-f0-9]{32}$/.test(details.diagnosticId)))) {
        throw createRuleAssistanceError(details.message, details.code, details.diagnosticId);
      }
      throw createRuleAssistanceError(`Rule assistance failed with HTTP ${response.status}. No reply was accepted.`);
    }
    const answer = await response.json();
    controller.signal.throwIfAborted();
    if (!isCurrentRuleAssistanceRequest(chat, active)) return;
    const hash = isIssue ? null : Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(proposedText))), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const expectedIds = [...state.bundle.catalog.rules.filter((rule) => rule.status === "active"), ...state.bundle.catalog.protectedRules].map((rule) => rule.id).sort();
    const targetMatches = isIssue
      ? answer?.ruleIssueId === target.id && answer.ruleIssuesSha256 === request.ruleIssuesSha256 && answer.suggestedWording === null
      : answer?.candidateKey === target.key && answer.proposedTextSha256 === hash;
    if (answer?.schemaVersion !== 1 || answer.requestId !== request.requestId || answer.viewKind !== chat.viewKind || !targetMatches
      || answer.authoritySha256 !== request.authoritySha256
      || answer.catalogSha256 !== profile.catalogSha256 || answer.protectedRulesSha256 !== profile.protectedRulesSha256
      || !isLlmProfile(answer)
      || !Array.isArray(answer.catalogRuleIds) || JSON.stringify([...answer.catalogRuleIds].sort()) !== JSON.stringify(expectedIds)
      || typeof answer.message !== "string" || !answer.message.trim() || answer.message.length > 20000
      || (answer.suggestedWording !== null && (typeof answer.suggestedWording !== "string" || !answer.suggestedWording.trim() || answer.suggestedWording.length > 20000))) {
      throw createRuleAssistanceError("Rule assistance returned a stale or invalid reply.");
    }
    controller.signal.throwIfAborted();
    if (!isCurrentRuleAssistanceRequest(chat, active)) return;
    turn.answer = answer;
    turn.duration = formatElapsedTime(answer.elapsedMilliseconds);
    turn.status = "";
  } catch (error) {
    if (controller.signal.aborted) turn.status = "Operation canceled.";
    else {
      turn.status = "";
      turn.error = error?.assistanceError || { code: "rule-assistance-failed", message: "The AI chat request could not be completed.", diagnosticId: null };
    }
    turn.failed = !controller.signal.aborted;
  } finally {
    if (ruleAssistanceChats.get(chat.contextKey) === chat) {
      if (!turn.answer && active.requestId) {
        try {
          await requestWorkingData("cancel-chat", {
            conversationId: active.conversationId, requestId: active.requestId,
            viewKind: chat.viewKind, targetKey: chat.ruleIssueId || chat.candidateKey
          });
        } catch (error) {
          if (error.code !== "conflict") {
            chat.persistenceError = error;
            showToast(`Chat request completion could not be confirmed: ${error.message}`, true);
          }
        }
      }
      try {
        const reconcile = async () => {
          if (!isCurrentRuleAssistanceRequest(chat, active)) return;
          const working = await requestWorkingData("load-workbench");
          const saved = working.conversations.find(conversation => conversation.id === chat.conversationId);
          if (!saved) throw new Error("The originating saved conversation is unavailable.");
          const accepted = saved.messages.find(message => message.requestId === active.requestId
            && message.role === "assistant" && message.status === "accepted");
          if (accepted) {
            const question = saved.messages.find(message => message.requestId === active.requestId && message.role === "user");
            if (question?.status !== "accepted" || question.content !== turn.question || question.proposedText !== (isIssue ? "" : proposedText)
              || accepted.model !== active.profile.model || accepted.reasoningEffort !== active.profile.reasoningEffort) {
              throw new Error("The saved answer does not match the originating question and model assignment.");
            }
            turn.answer = {
              requestId: accepted.requestId, message: accepted.content, suggestedWording: accepted.suggestedWording,
              model: accepted.model, reasoningEffort: accepted.reasoningEffort, elapsedMilliseconds: accepted.elapsedMilliseconds
            };
            turn.duration = formatElapsedTime(accepted.elapsedMilliseconds);
            turn.failed = false;
            turn.error = null;
            turn.status = "";
          }
          if (!turn.answer && active.submittedInput !== null && chat.input === "") chat.input = active.submittedInput;
          chat.composerRevision = saved.revision;
          if (chat.input !== saved.input) {
            const composer = await requestWorkingData("save-composer", {
              viewKind: chat.viewKind, targetKey: chat.ruleIssueId || chat.candidateKey,
              conversationId: chat.conversationId, expectedRevision: chat.composerRevision, input: chat.input
            });
            chat.composerRevision = composer.revision;
          }
          chat.persistenceError = null;
        };
        chat.persistence = chat.persistence.then(reconcile, reconcile);
        await chat.persistence;
      } catch (error) {
        if (!turn.answer && active.submittedInput !== null && chat.input === "") chat.input = active.submittedInput;
        chat.persistenceError = error;
        showToast(`Saved chat state needs recovery: ${error.message}`, true);
      } finally {
        if (chat.active === active) chat.active = null;
      }
      if (ruleAssistance === chat) syncRuleAssistance();
    }
  }
}

function formatElapsedTime(milliseconds) {
  if (milliseconds === null || milliseconds === undefined) return null;
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function closeNewRuleAssistanceDialog(restoreFocus = true) {
  const dialog = newRuleAssistanceDialog;
  if (!dialog) return;
  newRuleAssistanceDialog = null;
  dialog.resizeObserver.disconnect();
  dialog.element.remove();
  dialog.trigger.setAttribute("aria-expanded", "false");
  document.removeEventListener("pointerdown", dismissNewRuleAssistanceDialog, true);
  document.removeEventListener("focusin", dismissNewRuleAssistanceDialog, true);
  document.removeEventListener("scroll", positionNewRuleAssistanceDialog, true);
  window.removeEventListener("resize", positionNewRuleAssistanceDialog);
  hideStatusTooltip();
  if (restoreFocus && ruleAssistance === dialog.chat) {
    const target = dialog.trigger.isConnected && !dialog.trigger.disabled ? dialog.trigger
      : !elements["rule-assistance-panel"].hidden ? elements["assist-sidebar-content"].querySelector(".assist-goal")
        : elements["assist-panel-toggle"];
    if (target) {
      workbenchTooltip.suppressedOwner = getWorkbenchTooltipOwner(target);
      target.focus({ preventScroll: true, focusVisible: false });
    }
  }
}

function dismissNewRuleAssistanceDialog(event) {
  const dialog = newRuleAssistanceDialog;
  if (!dialog || dialog.element.contains(event.target) || dialog.trigger.contains(event.target)) return;
  closeNewRuleAssistanceDialog(false);
}

function positionNewRuleAssistanceDialog(event) {
  const dialog = newRuleAssistanceDialog;
  if (!dialog || (event?.type === "scroll" && dialog.element.contains(event.target))) return;
  const anchor = dialog.trigger.getBoundingClientRect();
  const above = Math.max(0, anchor.top - 20);
  const below = Math.max(0, window.innerHeight - anchor.bottom - 20);
  const sizing = { width: `${Math.min(360, window.innerWidth - 24)}px`, maxHeight: `${Math.max(above, below)}px` };
  for (const [name, value] of Object.entries(sizing)) {
    if (dialog.element.style[name] !== value) dialog.element.style[name] = value;
  }
  const bounds = dialog.element.getBoundingClientRect();
  const left = Math.max(12, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - 12));
  const preferredTop = below >= bounds.height || below >= above ? anchor.bottom + 8 : anchor.top - bounds.height - 8;
  const top = Math.max(12, Math.min(preferredTop, window.innerHeight - bounds.height - 12));
  for (const [name, value] of [["left", `${left}px`], ["top", `${top}px`]]) {
    if (dialog.element.style[name] !== value) dialog.element.style[name] = value;
  }
}

async function startNewRuleAssistanceChat(chat) {
  if (ruleAssistanceChats.get(chat.contextKey) !== chat || chat.active || chat.clearing) return;
  chat.clearing = true;
  chat.pendingComposerSave = null;
  syncRuleAssistance();
  const clear = async () => {
    await reconcileChatComposer(chat);
    const saved = await requestWorkingData("new-chat", {
      viewKind: chat.viewKind, targetKey: chat.ruleIssueId || chat.candidateKey,
      conversationId: chat.conversationId, expectedRevision: chat.composerRevision, input: chat.input
    });
    chat.conversationId = saved.id;
    chat.composerRevision = saved.revision;
    chat.persistenceError = null;
    chat.turns = [];
    chat.followOutput = true;
    chat.scrollTop = 0;
  };
  chat.persistence = chat.persistence.then(clear, clear);
  try {
    await chat.persistence;
    confirmSavedChanges();
    showToast("New chat started.");
  } catch (error) {
    chat.persistenceError = error;
    showToast(`Chat was not cleared: ${error.message}`, true);
  } finally {
    chat.clearing = false;
    if (ruleAssistance === chat) syncRuleAssistance();
  }
}

function openNewRuleAssistanceDialog(chat, trigger) {
  if (chat.active || chat.clearing || !chat.turns.length) return;
  if (newRuleAssistanceDialog?.chat === chat) {
    closeNewRuleAssistanceDialog();
    return;
  }
  closeNewRuleAssistanceDialog(false);
  closeAssistanceModelPicker(false);
  hideStatusTooltip();
  const element = document.createElement("div");
  element.id = "assist-new-chat-dialog";
  element.className = "assist-new-chat-confirmation frosted-glass";
  element.setAttribute("data-assist-new-chat-dialog", "");
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "false");
  element.setAttribute("aria-labelledby", "assist-new-chat-title");
  element.setAttribute("aria-describedby", "assist-new-chat-description");
  element.tabIndex = -1;
  element.innerHTML = `<div class="assist-new-chat-heading"><div class="assist-new-chat-title">${icon("chat-sparkle")}<span id="assist-new-chat-title">Start a New Copilot Chat?</span></div><button class="assist-new-chat-close clickable" type="button" data-assist-new-chat-cancel aria-label="Close New Chat confirmation">${icon("close")}</button></div><p class="assist-new-chat-description" id="assist-new-chat-description">Starting a new chat will permanently clear the current chat history. This cannot be undone. Your unsent message will be kept.</p><div class="assist-new-chat-actions"><button class="button primary neutral clickable" type="button" data-assist-new-chat-cancel><span class="button-label">Cancel</span></button><button class="button review clickable" type="button" data-assist-new-chat-confirm>${icon("add")}<span class="button-label">New Chat</span></button></div>`;
  const dialog = { chat, trigger, element };
  newRuleAssistanceDialog = dialog;
  dialog.resizeObserver = new ResizeObserver(() => {
    if (newRuleAssistanceDialog === dialog) positionNewRuleAssistanceDialog();
  });
  element.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    closeNewRuleAssistanceDialog();
  });
  element.addEventListener("click", async event => {
    if (newRuleAssistanceDialog !== dialog) return;
    if (event.target.closest("[data-assist-new-chat-cancel]")) {
      closeNewRuleAssistanceDialog();
    } else if (event.target.closest("[data-assist-new-chat-confirm]")) {
      closeNewRuleAssistanceDialog();
      await startNewRuleAssistanceChat(chat);
    }
  });
  document.body.append(element);
  trigger.setAttribute("aria-expanded", "true");
  dialog.resizeObserver.observe(element);
  dialog.resizeObserver.observe(trigger);
  document.addEventListener("pointerdown", dismissNewRuleAssistanceDialog, true);
  document.addEventListener("focusin", dismissNewRuleAssistanceDialog, true);
  document.addEventListener("scroll", positionNewRuleAssistanceDialog, true);
  window.addEventListener("resize", positionNewRuleAssistanceDialog);
  positionNewRuleAssistanceDialog();
  element.querySelector(".button[data-assist-new-chat-cancel]").focus({ preventScroll: true });
}

async function handleRuleAssistanceClick(event) {
  const modelControl = event.target.closest("[data-assist-model], [data-assist-effort]");
  if (modelControl) {
    if (!modelControl.disabled) await openAssistanceModelPicker(modelControl.matches("[data-assist-effort]") ? "effort" : "models");
    return;
  }
  const chat = ruleAssistance;
  if (!chat) return;
  const retry = event.target.closest("[data-assist-error-retry]");
  if (retry) {
    const turn = chat.turns[Number(retry.dataset.assistErrorRetry)];
    if (canRetryRuleAssistance(turn)) await sendRuleAssistance(turn);
  } else if (event.target.closest("[data-assist-sidebar-close]")) {
    setRuleAssistanceExpanded(false);
    elements["assist-panel-toggle"].focus({ preventScroll: true });
  } else if (event.target.closest("[data-assist-clear]") && !chat.active) {
    openNewRuleAssistanceDialog(chat, event.target.closest("[data-assist-clear]"));
  } else if (event.target.closest("[data-assist-send]")) {
    if (chat.active) {
      cancelRuleAssistance();
    } else await sendRuleAssistance();
  } else if (event.target.closest("[data-assist-scroll-latest]")) {
    const transcript = elements["assist-sidebar-content"].querySelector(".assist-chat-response");
    if (!transcript) return;
    transcript.scrollTop = transcript.scrollHeight;
    chat.scrollTop = transcript.scrollTop;
    chat.followOutput = true;
    syncRuleAssistanceScrollControl();
  } else if (event.target.closest("[data-assist-copy]")) {
    const button = event.target.closest("[data-assist-copy]");
    const turn = chat.turns[Number(button.dataset.assistCopy)];
    if (!turn?.answer?.suggestedWording) return;
    try {
      await navigator.clipboard.writeText(turn.answer.suggestedWording);
      button.innerHTML = icon("check");
      button.setAttribute("aria-label", "Suggested rule wording copied");
      button.dataset.workbenchTooltip = "Copied";
    } catch {
      button.innerHTML = icon("copy");
      button.setAttribute("aria-label", "Unable to copy suggested rule wording");
      button.dataset.workbenchTooltip = "Unable to copy";
    }
  }
}

function renderAssessment() {
  if (state.workspaceTab === "candidate-sources") setRuleAssistanceCandidate(getActiveCandidate(), "candidate-sources");
  const protectedRule = getActiveProtectedRule();
  if (protectedRule) {
    renderProtectedRuleDetails(protectedRule);
    return;
  }
  const candidate = getActiveCandidate();
  if (!candidate) {
    elements["assessment-panel"].innerHTML = `<div class="empty-state">${icon("tasklist")}<h2>Select a Candidate</h2><p>The full source rule, AI evaluation, impact details, Hosted coverage, and maintainer actions will appear here.</p></div>`;
    refreshPresentation();
    return;
  }
  const decision = getDecision(candidate);
  const assessment = getAssessment(candidate, decision);
  if (!getBaselineAssessment(candidate, decision)) {
    elements["assessment-panel"].innerHTML = `<div class="empty-state"><h2>AI Assessment Unavailable</h2><p>This candidate is not ready for maintainer review and should not appear in the evaluated candidate tree.</p></div>`;
    return;
  }
  const catalogStatus = getCatalogStatus(candidate);
  const allowedActions = getAllowedActions(candidate, decision.proposedText);
  const unchangedMappedRule = catalogStatus.key === "mapped" && !hasHostedTextChange(candidate, decision.proposedText);
  const displayId = getEffectiveHostedRuleId(candidate);
  const hasSelectedRuleAction = allowedActions.includes(decision.action);
  const rationaleDisabled = !hasSelectedRuleAction || (decision.action === "no-change" && decision.retireHostedRuleIds.length === 0);
  const rationalePlaceholder = hasSelectedRuleAction ? "No rationale is required for No Change." : "Select a rule action to record rationale.";

  elements["assessment-panel"].innerHTML = `
    <div class="assessment-title">
      <div>
        <div class="source-line detail-identity">
          <span>Synthesized recommendation</span>
          <span>/</span>
          <span>${escapeHtml(displayId)}</span>
        </div>
        <h2 class="detail-rule-title">${escapeHtml(candidate.title)}</h2>
        <div class="source-line"><span>${escapeHtml(formatCountLabel(candidate.members.length, "source rule"))}</span><span>${escapeHtml(formatHostedCategory(candidate.assessment.hostedCategory))}</span><span>${escapeHtml(candidate.recommendation.placement)}</span></div>
      </div>
      ${renderDetailHeaderActions(`
        <span class="ui-badge status-capsule candidate-state ${escapeHtml(candidate.state)}"><span>${escapeHtml(capitalize(candidate.state))}</span></span>
        <span class="ui-badge status-capsule decision-badge ${escapeHtml(decision.action)}"><span>${escapeHtml(formatRecommendation(decision.action))}</span></span>
        ${renderCatalogStatusBadge(catalogStatus)}
      `)}
    </div>

    <div class="assessment-content scroll-surface">
      ${renderEvidenceDisclosure(candidate, "sources", "Source Rules", candidate.members.length, renderContributingRules(candidate))}
      ${renderRelatedRuleIssues(candidate)}
      <div class="section-block" data-assessment-evidence>${renderAssessmentEvidence(candidate, assessment, decision)}</div>

      <div class="section-block hosted-rule-comparison">
        ${renderCurrentHostedRules(catalogStatus)}
        <div class="proposed-rule-heading">
          <span class="section-label">Proposed Hosted Rule:</span>
          <span class="proposed-rule-statuses" role="group" aria-label="Proposed rule status">
            ${renderProposedRuleRecommendation(candidate, assessment)}
            <span class="relationship-review-status-slot" data-relationship-review-status-slot>${renderRelationshipReviewStatus(candidate, decision.proposedText)}</span>
          </span>
          <span class="proposed-rule-actions" role="group" aria-label="Proposed rule actions">
            <button class="titlebar-icon proposed-rule-save" type="button" data-proposed-text-save aria-label="Save proposed Hosted rule" data-workbench-tooltip="Save proposed Hosted rule" aria-keyshortcuts="Control+S" disabled>${icon("save")}</button>
            <button class="titlebar-icon clickable" type="button" data-proposed-text-undo aria-label="Undo Current Changes" data-workbench-tooltip="Undo Current Changes" aria-keyshortcuts="Control+U" disabled>${icon("discard")}</button>
            <button class="titlebar-icon clickable" type="button" data-proposed-text-reset aria-label="Restore original baseline" data-workbench-tooltip="Restore original baseline" aria-keyshortcuts="Control+R" ${hasOriginalRuleResetChanges(candidate) ? "" : "disabled"}>${customIcon("restore")}</button>
          </span>
        </div>
        <div data-proposed-rule-explanation>${renderAssessmentExplanation(candidate, assessment)}</div>
        <label><textarea class="evidence-box proposed-rule scroll-surface" data-decision-field="proposedText" data-proposed-candidate-key="${escapeHtml(candidate.key)}" aria-label="Proposed Hosted rule wording">${escapeHtml(decision.proposedText || "")}</textarea></label>
        <div class="relationship-review-panel" data-relationship-review-panel ${renderRelationshipReviewPanel(candidate) ? "" : "hidden"}>${renderRelationshipReviewPanel(candidate)}</div>
      </div>

      <div class="section-block rule-actions">
        <span class="section-label">Rule Actions: <strong class="rule-reference">${escapeHtml(displayId)}</strong></span>
        ${renderInformationPanel(`<p>${unchangedMappedRule ? "Current and proposed Hosted rule text are identical, so Update is unavailable." : "Choose one action. Hosted catalog status determines which actions are available."}</p>`, { iconMarkup: fluentIcon("info-20-regular"), className: "rule-actions-guidance section-guidance" })}
        <div class="rule-actions-content">
          <span class="control-subtitle">Rule Action:</span>
          <div class="control-group action-plan-group">
            <p class="section-help" data-rule-actions-issue-lock hidden>Resolve the applicable Rule Issues before changing Rule Actions or Decision Rationale. Wording editing remains available.</p>
            <fieldset class="action-options">
              <legend class="sr-only">Rule action</legend>
              ${allowedActions.map(action => renderRuleActionChoice(action, decision.action)).join("")}
            </fieldset>
          </div>
          ${candidate.recommendation?.category === "implementation" ? `<div class="control-group implementation-model-control-group">
            <span class="control-subtitle" id="implementation-models-label">Rule Applies to Resource Type(s):</span>
            <div class="action-plan-group">
              <fieldset class="action-options implementation-model-options" aria-labelledby="implementation-models-label">
                <legend class="sr-only">Rule applies to resource types</legend>
                ${IMPLEMENTATION_MODELS.map((model) => `
                  <label class="action-option implementation-model-option ${canEditImplementationModels(candidate, decision.action) ? "clickable" : ""}">
                    <input type="checkbox" data-implementation-model="${escapeHtml(model)}" value="${escapeHtml(model)}" ${decision.implementationModels.includes(model) ? "checked" : ""} ${canEditImplementationModels(candidate, decision.action) ? "" : "disabled"}>
                    <span>${escapeHtml(capitalize(model))}</span>
                  </label>
                `).join("")}
              </fieldset>
            </div>
          </div>` : ""}
          ${getAvailableRetirementRuleIds(candidate, decision).length ? `<div class="control-group ancillary-retirement-control-group">
            <span class="control-subtitle" id="ancillary-retirements-label">Related Hosted Rules to Retire:</span>
            <p class="section-help">Reconciliation supplied these lifecycle actions. Clear a rule to keep it active.</p>
            <div class="action-plan-group">
              <fieldset class="action-options ancillary-retirement-options" aria-labelledby="ancillary-retirements-label">
                <legend class="sr-only">Related Hosted rules to retire</legend>
                ${getAvailableRetirementRuleIds(candidate, decision).map((ruleId) => `
                  <label class="action-option clickable">
                    <input type="checkbox" data-retire-hosted-rule="${escapeHtml(ruleId)}" value="${escapeHtml(ruleId)}" ${decision.retireHostedRuleIds.includes(ruleId) ? "checked" : ""}>
                    <span>Retire ${escapeHtml(ruleId)}</span>
                  </label>
                `).join("")}
              </fieldset>
            </div>
          </div>` : ""}
          ${renderRationaleField({ id: "decision-rationale", label: "Decision Rationale:", value: rationaleDisabled ? "" : decision.rationale, disabled: rationaleDisabled, placeholder: rationaleDisabled ? rationalePlaceholder : "Record why this action is appropriate.", className: "rationale-control-group", textareaAttributes: { "data-decision-field": "rationale" }, actionsMarkup: `<button class="titlebar-icon clickable rationale-save" type="button" data-rationale-save aria-label="${state.rationaleReturnView === "plan" ? "Save decision and return to Promotion Plan" : "Save decision"}" data-workbench-tooltip="${state.rationaleReturnView === "plan" ? "Save decision and return to Promotion Plan" : "Save decision"}" disabled>${icon("save")}</button>` })}
        </div>
      </div>
    </div>
  `;
  syncProposedRuleControls(candidate);
}

function renderAssessmentEvidence(candidate, assessment, decision) {
  const evidence = assessment || getBaselineAssessment(candidate, decision);
  const factors = evidence.selectionFactors || evidence.factors;
  const cost = getDecisionTokenDelta(candidate, decision);
  const priority = calculateImpact(factors);
  return `
    <div data-assessment-candidate="${escapeHtml(candidate.key)}" data-assessment-origin="${assessment && !hasMaintainerEditedRuleText(candidate) ? "current" : "original"}">
    <div class="assessment-details-heading">
      <div class="assessment-details-title-row"><strong class="section-label">Assessment Details:</strong><button class="titlebar-icon clickable scoring-legend-trigger" type="button" data-scoring-legend-open aria-label="Show assessment details legend" data-workbench-tooltip="Show assessment details legend">${icon("question")}</button></div>
    </div>
    ${renderInformationPanel(`<p ${assessment && !hasMaintainerEditedRuleText(candidate) ? "" : "data-assessment-history"}>${renderBannerHeading("Assessment")} ${assessment && !hasMaintainerEditedRuleText(candidate) ? "Priority and factor scores are AI-adjudicated evidence. Maintainers can review these values but cannot edit them." : `Priority and factor scores describe the original rebuild proposal, whose recommendation was ${escapeHtml(formatRecommendation(evidence.recommendation))}; they do not validate the maintainer-edited wording.`} Token Cost and Token Headroom reflect the current draft.</p>`, { iconMarkup: fluentIcon("info-20-regular"), className: "assessment-context section-guidance" })}
    <div class="score-strip">
      <div class="score-item impact"><span class="control-subtitle">Priority Score:</span><strong class="${getPriorityClass(priority)}">${priority}</strong></div>
      <div class="score-item cost"><span class="control-subtitle">Token Cost:</span><strong>${cost === 0 ? "0" : formatSignedNumber(cost)}</strong></div>
      <div class="score-item efficiency"><span class="control-subtitle">Token Headroom:</span><strong>${formatNumber(getAssessmentProjectedHeadroom(candidate, decision.action, decision))}</strong></div>
    </div>
    <div class="factor-groups">
      <section class="factor-group value">
        <div class="factor-group-heading"><strong>Rule Value:</strong><span class="ui-badge status-capsule direction-badge positive"><span>Adds to Impact</span></span></div>
        <div class="factor-grid">
          ${FACTORS.filter(([, , , kind]) => kind === "value").map(([name, label, description, kind]) => factorReadout(label, description, kind, factors[name])).join("")}
        </div>
      </section>
      <section class="factor-group penalty">
        <div class="factor-group-heading"><strong>Review Risk:</strong><span class="ui-badge status-capsule direction-badge negative"><span>Reduces Impact</span></span></div>
        <div class="factor-grid">
          ${FACTORS.filter(([, , , kind]) => kind === "penalty").map(([name, label, description, kind]) => factorReadout(label, description, kind, factors[name])).join("")}
        </div>
      </section>
    </div>
    </div>
  `;
}

function factorReadout(label, description, kind, value) {
  const riskClass = kind === "penalty" ? ` risk-${value <= 2 ? "low" : value === 3 ? "moderate" : "high"}` : "";
  const valueClass = kind === "value" ? ` value-${value <= 2 ? "low" : value === 3 ? "moderate" : "high"}` : "";
  return `
    <div class="factor-line ${kind}${riskClass}${valueClass}">
      <span class="factor-copy"><strong class="control-subtitle">${escapeHtml(label)}:</strong><small>${escapeHtml(description)}</small></span>
      <progress class="factor-meter" max="5" value="${Number(value)}">${Number(value)} of 5</progress>
      <span class="factor-value" aria-label="${escapeHtml(label)} score">${Number(value)}</span>
    </div>
  `;
}

function undoDecision(candidate) {
  const savedDecision = state.session.decisions[candidate.key];
  if (!getDecision(candidate).inPlan || !savedDecision) return;
  const override = getApplicabilityOverride(candidate);
  prepareRuleIssueRestore([candidate.key]);
  resetCandidate(candidate).then(() => {
    showToast(override ? "Override and plan item removed." : "Candidate removed and reset.");
  });
}

function handleRuleAssistanceInput(event) {
  if (event.target.matches(".assist-goal") && ruleAssistance) {
    ruleAssistance.input = event.target.value;
    persistChatComposer(ruleAssistance, ruleAssistance.input, true);
    const button = event.target.closest("[data-rule-assistance]").querySelector("[data-assist-send]");
    const ready = Boolean(event.target.value.trim() && isLlmProfile(getAssistanceModelProfile()) && !ruleAssistance.active
      && !ruleAssistance.modelSelectionDraft && !ruleAssistance.modelSelectionSaving);
    button.disabled = !ruleAssistance.active && !ready;
    button.classList.toggle("assist-chat-send-ready", ready);
    button.classList.toggle("clickable", ready);
    return;
  }
}

function handleAssessmentInput(event) {
  const candidate = getActiveCandidate();
  if (!candidate) return;
  if (event.target.dataset.ruleAction) {
    const action = event.target.dataset.ruleAction;
    syncAssessmentActionControls(candidate, action);
    syncImplementationModelControls(candidate, action);
    syncAssessmentRationaleControls(action, candidate);
    syncProposedRuleControls(candidate);
    return;
  }
  if (event.target.dataset.retireHostedRule) {
    const retireHostedRuleIds = [...elements["assessment-panel"].querySelectorAll("[data-retire-hosted-rule]:checked")]
      .map((control) => control.dataset.retireHostedRule);
    updateDecision(candidate, { retireHostedRuleIds });
    renderAssessment();
    return;
  }
  if (event.target.dataset.implementationModel) {
    const implementationModels = [...elements["assessment-panel"].querySelectorAll("[data-implementation-model]:checked")]
      .map((control) => control.dataset.implementationModel);
    updateDecision(candidate, { implementationModels });
    return;
  }
  if (event.target.dataset.decisionField) {
    const value = event.target.dataset.decisionField === "rationale"
      ? event.target.value.slice(0, DECISION_RATIONALE_MAX_LENGTH)
      : event.target.value;
    event.target.value = value;
    if (event.target.dataset.decisionField === "proposedText") {
      elements["assist-sidebar-content"].querySelectorAll("[data-assist-error-retry]").forEach(button => {
        button.disabled = !canRetryRuleAssistance(ruleAssistance?.turns[Number(button.dataset.assistErrorRetry)]);
      });
      syncProposedRuleControls(candidate);
    }
    if (event.target.dataset.decisionField === "rationale") {
      syncRationaleCounter(event.target);
      syncProposedRuleControls(candidate);
    }
  }
}

function handleAssessmentEditorKeydown(event) {
  if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const wording = event.target.matches('[data-decision-field="proposedText"]');
  const rationale = event.target.matches('[data-decision-field="rationale"]');
  const key = event.key.toLowerCase();
  const selector = key === "s" && (wording || rationale)
    ? wording ? "[data-proposed-text-save]" : "[data-rationale-save]"
    : wording && key === "u" ? "[data-proposed-text-undo]"
      : wording && key === "r" ? "[data-proposed-text-reset]" : null;
  if (!selector) return;
  const button = elements["assessment-panel"].querySelector(selector);
  if (key === "s" && (!button || button.disabled)) return;
  event.preventDefault();
  if (!event.repeat && button && !button.disabled) button.click();
}

function handleDetailBackToTopClick(event) {
  const button = event.target.closest("[data-detail-back-to-top]");
  if (!button || button.disabled) return;
  const content = button.closest(".assessment-panel")?.querySelector(":scope > .assessment-content");
  content?.scrollTo({ top: 0, behavior: "smooth" });
}

function handleDetailContentScroll(event) {
  const content = event.target;
  if (content instanceof Element && content.matches(".assist-chat-response") && ruleAssistance) {
    if (!ruleAssistanceExpanded) return;
    ruleAssistance.scrollTop = content.scrollTop;
    ruleAssistance.followOutput = content.scrollHeight - content.clientHeight - content.scrollTop <= 4;
    syncRuleAssistanceScrollControl();
    return;
  }
  if (!(content instanceof Element) || !content.matches(".assessment-content")) return;
  const button = content.parentElement?.querySelector(":scope > .assessment-title [data-detail-back-to-top]");
  if (button) button.disabled = content.scrollTop <= 1;
}
function syncAssessmentActionControls(candidate, action = getDecision(candidate).action) {
  elements["assessment-panel"].querySelectorAll("[data-rule-action]").forEach((control) => {
    const selected = control.dataset.ruleAction === action;
    control.checked = selected;
    control.closest(".action-option")?.classList.toggle("selected", selected);
  });
  const badge = elements["assessment-panel"].querySelector(":scope > .assessment-title .decision-badge");
  if (badge) {
    badge.className = `ui-badge status-capsule decision-badge ${action || "warning"}`;
    badge.firstElementChild.textContent = action ? formatRecommendation(action) : "Action Required";
  }
  refreshAssessmentScores(candidate, action);
}

function syncImplementationModelControls(candidate, action = getDecision(candidate).action) {
  const selectedModels = getDecision(candidate).implementationModels;
  const editable = canEditImplementationModels(candidate, action)
    && !elements["assessment-panel"].querySelector(".rule-actions")?.classList.contains("section-disabled");
  elements["assessment-panel"].querySelectorAll("[data-implementation-model]").forEach((control) => {
    control.checked = selectedModels.includes(control.dataset.implementationModel);
    control.disabled = !editable;
    control.closest(".implementation-model-option")?.classList.toggle("clickable", editable);
  });
}

function syncDecisionSaveState(candidate = getActiveCandidate()) {
  const save = elements["assessment-panel"].querySelector("[data-rationale-save]");
  const rationale = elements["assessment-panel"].querySelector('[data-decision-field="rationale"]');
  const action = elements["assessment-panel"].querySelector("[data-rule-action]:checked")?.dataset.ruleAction;
  if (!save || !rationale || !candidate) return;
  if (!action) {
    save.disabled = true;
    return;
  }
  const persisted = getDecision(candidate);
  const value = rationale.value.trim();
  const dirty = action !== persisted.action || (value !== "" && value !== persisted.rationale.trim());
  const wording = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  save.disabled = elements["assessment-panel"].querySelector(".rule-actions")?.classList.contains("section-disabled")
    || wording?.value !== persisted.proposedText || (action !== "no-change" && !value) || !dirty;
  const saveLabel = state.rationaleReturnView === "plan" ? "Save decision and return to Promotion Plan" : "Save decision";
  save.setAttribute("aria-label", saveLabel);
  setWorkbenchTooltip(save, saveLabel);
}

function syncAssessmentRationaleControls(action, candidate = getActiveCandidate()) {
  const rationale = elements["assessment-panel"].querySelector('[data-decision-field="rationale"]');
  const save = elements["assessment-panel"].querySelector("[data-rationale-save]");
  if (!rationale) return;
  const noChange = action === "no-change" && (!candidate || getDecision(candidate).retireHostedRuleIds.length === 0);
  if (noChange) rationale.value = "";
  rationale.disabled = !action || noChange
    || elements["assessment-panel"].querySelector(".rule-actions")?.classList.contains("section-disabled");
  rationale.placeholder = !action ? "Select a rule action to record rationale."
    : noChange ? "No rationale is required for No Change." : "Record why this action is appropriate.";
  syncRationaleCounter(rationale);
  if (save) {
    if (!action) save.disabled = true;
    else syncDecisionSaveState(candidate);
  }
}

async function handleAssessmentClick(event) {
  if (event.target.closest("[data-proposed-text-undo]")) {
    const candidate = getActiveCandidate();
    if (!candidate) return;
    const content = elements["assessment-panel"].querySelector(".assessment-content");
    const scrollTop = content?.scrollTop || 0;
    renderAssessment();
    const rationale = elements["assessment-panel"].querySelector('[data-decision-field="rationale"]');
    if (rationale) rationale.value = "";
    syncProposedRuleControls(candidate);
    const refreshedContent = elements["assessment-panel"].querySelector(".assessment-content");
    if (refreshedContent) refreshedContent.scrollTop = scrollTop;
    elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]')?.focus({ preventScroll: true });
    return;
  }
  const reviewControl = event.target.closest("[data-relationship-review-open], [data-relationship-review-run], [data-relationship-review-cancel], [data-relationship-review-dismiss]");
  if (reviewControl) {
    const candidate = getActiveCandidate();
    if (!candidate) return;
    const current = getRelationshipReviewState(candidate);
    if (reviewControl.hasAttribute("data-relationship-review-cancel")) activeRelationshipReviews.get(candidate.key)?.controller.abort();
    else if (reviewControl.hasAttribute("data-relationship-review-dismiss")) {
      dismissedRelationshipFailures.add(current.review);
      syncRelationshipReviewControls(candidate);
    } else if (reviewControl.hasAttribute("data-relationship-review-run") || ["required", "stale"].includes(current.status)) await checkRuleRelationships(candidate);
    else {
      dismissedRelationshipFailures.delete(current.review);
      syncRelationshipReviewControls(candidate);
      const target = elements["assessment-panel"].querySelector("[data-relationship-review-panel]");
      scrollCandidateDetailTargetIntoView(target);
    }
    return;
  }
  const resetTrigger = event.target.closest("[data-proposed-text-reset]");
  if (resetTrigger) {
    const candidate = getActiveCandidate();
    if (candidate && !resetTrigger.disabled) openOriginalRuleResetDialog(candidate, resetTrigger);
    return;
  }
  if (event.target.closest("[data-rule-assistance]")) {
    await handleRuleAssistanceClick(event);
    return;
  }
  if (event.target.closest("[data-rule-issue-plan], [data-dismiss-rule-issue-banner], [data-copy-consolidated-wording], [data-rule-issue-open]")) {
    await handleRuleIssueDetailClick(event);
    return;
  }
  const scoringLegendTrigger = event.target.closest("[data-scoring-legend-open]");
  if (scoringLegendTrigger) {
    openScoringLegendDialog(scoringLegendTrigger);
    return;
  }
  if (event.target.closest("[data-proposed-text-save]")) {
    const candidate = getActiveCandidate();
    if (!candidate) return;
    const proposedText = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]')?.value;
    if (proposedText === undefined) return;
    const content = elements["assessment-panel"].querySelector(".assessment-content");
    const scrollTop = content?.scrollTop || 0;
    if (!await persistProposedRuleText(candidate, proposedText)) return;
    syncCandidateTreeRows();
    renderBulkActions();
    syncProposedRuleControls(candidate);
    renderAssessment();
    const refreshedContent = elements["assessment-panel"].querySelector(".assessment-content");
    if (refreshedContent) refreshedContent.scrollTop = scrollTop;
    renderRuleIssues();
    renderAssessmentResults();
    renderDecisionOutputs();
    elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]')?.focus({ preventScroll: true });
    showToast("Proposed Hosted rule saved.");
    return;
  }
  if (!event.target.closest("[data-rationale-save]")) return;
  const candidate = getActiveCandidate();
  if (!candidate) return;
  const rationale = elements["assessment-panel"].querySelector('[data-decision-field="rationale"]')?.value.trim() || "";
  const action = elements["assessment-panel"].querySelector("[data-rule-action]:checked")?.dataset.ruleAction;
  if (!rationale && action !== "no-change") {
    showToast("Record a decision rationale before saving this action.", true);
    return;
  }
  if (!action) return;
  const current = getDecision(candidate);
  const proposedText = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]')?.value || current.proposedText;
  if (!getAllowedActions(candidate, proposedText).includes(action)) {
    showToast("Choose an action that applies to the current rule wording.", true);
    return;
  }
  const retireHostedRuleIds = [...elements["assessment-panel"].querySelectorAll("[data-retire-hosted-rule]:checked")]
    .map((control) => control.dataset.retireHostedRule);
  const { assessment, ...maintainerDecision } = current;
  removeCandidateFromBulkOperations(candidate.key);
  saveDecision(candidate, {
    ...maintainerDecision,
    action,
    rationale,
    proposedText,
    retireHostedRuleIds,
    implementationModels: current.implementationModels,
    proposedHostedRuleId: candidate.assessment.proposedHostedRuleId,
    ...createPlanMembership(isPromotionAction(action) || retireHostedRuleIds.length ? "manual" : "none")
  });
  const submittedDecision = state.session.decisions[candidate.key];
  const returnToPlan = state.rationaleReturnView === "plan";
  await persistencePromise;
  if (state.session.decisions[candidate.key] !== submittedDecision) return;
  renderAssessment();
  showToast("Decision saved");
  if (returnToPlan) {
    state.rationaleReturnView = null;
    switchView("plan");
  }
}

function refreshAssessmentScores(candidate, action = getDecision(candidate).action) {
  const decision = { ...getDecision(candidate), action };
  const cost = getDecisionTokenDelta(candidate, decision);
  const readouts = [
    [".score-item.cost strong", cost === 0 ? "0" : formatSignedNumber(cost)],
    [".score-item.efficiency strong", formatNumber(getAssessmentProjectedHeadroom(candidate, action, decision))]
  ];
  for (const [selector, value] of readouts) {
    const readout = elements["assessment-panel"].querySelector(selector);
    if (readout && readout.textContent !== String(value)) readout.textContent = value;
  }
}

function syncAssessmentEvaluation(candidate, decision = getDecision(candidate)) {
  const assessment = getAssessment(candidate, decision);
  const panel = elements["assessment-panel"];
  const displayDecision = decision;
  const evidence = panel.querySelector("[data-assessment-evidence]");
  if (evidence) evidence.innerHTML = renderAssessmentEvidence(candidate, assessment, displayDecision);
  const coverage = panel.querySelector('[data-evidence-kind="coverage"]');
  if (coverage) coverage.outerHTML = renderRelatedHostedCoverage(candidate, assessment);
  syncProposedRuleAssessment(candidate, assessment, displayDecision.proposedText);
}

function renderPlan() {
  const allPlanCandidates = sortPlanCandidates(getPlanCandidates(), state.planSort);
  const attentionCandidates = allPlanCandidates.filter((candidate) => !getPlanReadiness(candidate).ready);
  const attentionCount = getPlanRows(attentionCandidates).length;
  if (!attentionCandidates.length) state.planAttentionOnly = false;
  const attentionTooltip = !attentionCandidates.length
    ? "No promotion plan items need attention"
    : state.planAttentionOnly
      ? "Show all promotion plan items"
      : "Show only promotion plan items needing attention";
  elements["plan-attention-filter"].disabled = attentionCandidates.length === 0;
  elements["plan-attention-filter"].setAttribute("aria-pressed", String(state.planAttentionOnly));
  elements["plan-attention-filter"].setAttribute("aria-label", attentionCandidates.length ? `${attentionTooltip}, ${formatCountLabel(attentionCount, "Item")}` : attentionTooltip);
  setWorkbenchTooltip(elements["plan-attention-filter"], attentionTooltip);
  elements["plan-attention-count"].hidden = attentionCandidates.length === 0;
  elements["plan-attention-count"].textContent = formatNumber(attentionCount);
  const planCandidates = state.planAttentionOnly ? attentionCandidates : allPlanCandidates;
  const undoCounts = Object.fromEntries(["all", "manual", "bulk", "override"].map((scope) => [scope, getPlanUndoCandidates(scope).length]));
  const undoLabel = undoCounts.all ? `Undo promotion plan decisions, ${formatCountLabel(undoCounts.all, "Decision")}` : "No plan items to undo";
  elements["plan-undo-trigger"].setAttribute("aria-disabled", String(undoCounts.all === 0));
  elements["plan-undo-trigger"].setAttribute("aria-label", undoLabel);
  elements["plan-undo-trigger"].tabIndex = undoCounts.all ? 0 : -1;
  setWorkbenchTooltip(elements["plan-undo-trigger"], undoLabel);
  if (!undoCounts.all) elements["plan-undo-menu"].removeAttribute("open");
  ["all", "manual", "bulk", "override"].forEach((scope) => {
    const button = elements["plan-undo-menu"].querySelector(`[data-plan-undo-scope="${scope}"]`);
    button.disabled = undoCounts[scope] === 0;
    elements[`plan-undo-${scope}-count`].textContent = formatCountLabel(undoCounts[scope], "Decision");
  });
  elements["plan-table-head"].innerHTML = renderPlanHeader();
  elements["empty-plan"].hidden = planCandidates.length > 0;
  elements["plan-table-body"].innerHTML = getPlanRows(planCandidates).map(({ candidate, linkedRule }) => {
    const decision = getDecision(candidate);
    const assessment = getAssessment(candidate, decision);
    const impact = !linkedRule && assessment ? calculateImpact(assessment.factors) : "&mdash;";
    const cost = getPlanTokenDisplay(candidate, linkedRule);
    const readiness = getPlanReadiness(candidate);
    const ownerId = getEffectiveHostedRuleId(candidate);
    const displayId = linkedRule ? linkedRule.id : ownerId;
    const action = linkedRule ? "retire" : decision.action;
    const actionTooltip = action === "no-change" ? "Leave this candidate unchanged."
      : action ? `${formatRecommendation(action)} this ${["exclude", "defer"].includes(action) ? "candidate" : "rule"}.` : "No primary action selected.";
    const title = linkedRule ? `Retirement linked to ${ownerId}` : candidate.title;
    const linkTooltip = linkedRule ? getPlanLinkTooltip(candidate, decision) : "";
    const rowLabel = linkedRule ? `Open the ${ownerId} decision that retires ${displayId}` : `Open ${displayId} candidate`;
    const readinessLabel = readiness.attention?.actionLabel || readiness.label;
    const readinessIcon = readiness.attention?.actionIcon;
    const detailLabel = `${readiness.attention?.reason === "pending" ? "Checking rule relationships" : readinessLabel} for ${ownerId}`;
    const detailTooltip = `Open ${linkedRule ? `owning decision ${ownerId}` : "candidate"}: ${readiness.attention?.reason === "pending" ? "Checking rule relationships" : readiness.label}`;
    const undoLabel = `Undo the ${ownerId} decision${decision.retireHostedRuleIds.length ? " and all linked changes" : ""}.`;
    return `
      <tr class="plan-candidate-row clickable${linkedRule ? " plan-linked-row" : ""}" tabindex="0" data-plan-row="${escapeHtml(candidate.key)}" data-plan-rule-id="${escapeHtml(displayId)}"${linkedRule ? ` data-plan-linked="${escapeHtml(ownerId)}"` : ""} aria-label="${escapeHtml(rowLabel)}">
        <td class="plan-candidate"><span class="plan-candidate-heading">${linkedRule ? `<span class="plan-linked-icon" role="img" tabindex="0" aria-label="${escapeHtml(linkTooltip)}" data-workbench-tooltip="${escapeHtml(linkTooltip)}" data-workbench-tooltip-case="preserve">${icon("link")}</span>` : ""}<span class="candidate-link">${escapeHtml(displayId)}</span></span><br><span class="plan-candidate-title">${escapeHtml(title)}</span></td>
        <td class="plan-source"><span class="ui-badge status-capsule status-badge neutral plan-source-pill type-compact"><span>${escapeHtml(formatTitleCase(candidate.sourceLabel))}</span></span></td>
        <td class="plan-type"><span class="ui-badge status-capsule status-badge neutral plan-membership-badge"><span>${escapeHtml(formatTitleCase(decision.planMembershipSource))}</span></span></td>
        <td class="plan-action"><span class="ui-badge status-capsule recommendation-badge ${escapeHtml(action)}" data-workbench-tooltip="${escapeHtml(actionTooltip)}"><span>${escapeHtml(linkedRule ? "Retire" : formatPlanAction(decision))}</span></span></td>
        <td class="mono">${impact}</td>
        <td class="mono">${cost}</td>
        <td>${readiness.ready ? `<span class="ui-badge status-capsule status-badge success"><span>${readiness.label}</span></span>` : readiness.actionRequired ? `<button class="ui-badge status-capsule status-badge warning plan-detail-link clickable" type="button" data-plan-action="${escapeHtml(candidate.key)}" aria-label="Choose a rule action for ${escapeHtml(ownerId)}" data-workbench-tooltip="Open candidate and choose a rule action">${icon("edit")}<span>${readiness.label}</span></button>` : `<button class="ui-badge status-capsule status-badge warning plan-detail-link clickable" type="button" data-plan-detail="${escapeHtml(candidate.key)}" aria-label="${escapeHtml(detailLabel)}" data-workbench-tooltip="${escapeHtml(detailTooltip)}">${icon(readinessIcon)}<span>${readinessLabel}</span></button>`}</td>
        <td class="plan-actions">${linkedRule ? "" : `<span class="plan-action-controls"><button class="titlebar-icon clickable" type="button" data-plan-undo="${escapeHtml(candidate.key)}" aria-label="${escapeHtml(undoLabel)}" data-workbench-tooltip="${escapeHtml(undoLabel)}" data-workbench-tooltip-case="preserve">${icon("discard")}</button></span>`}</td>
      </tr>
    `;
  }).join("");
}

function renderPlanHeader() {
  const columns = [
    ["candidate", "Rule", "Rule", "Rule ID and title. Linked mutations stay beneath their owning decision."],
    ["source", "Source", "Source", "Origin of the owning candidate decision."],
    ["type", "Type", "Type", "How the owning decision entered the promotion plan."],
    ["action", "Action", "Action", "Selected promotion action."],
    ["impact", "Impact", "Impact", "Priority score for the candidate."],
    ["cost", "Draft Cost", "Draft Cost", "Estimated guarded-token change. Groups sort by their combined decision delta."],
    ["readiness", "Readiness", "Readiness", "Remaining work before approval."]
  ];
  const headers = columns.map((column) => {
    const active = state.planSort.field === column[0];
    return `<th scope="col" ${active ? `aria-sort="${state.planSort.direction}"` : ""}>${renderSortButton(column, state.planSort, { "plan-sort": column[0] })}</th>`;
  }).join("");
  return `<tr>${headers}<th scope="col">Controls</th></tr>`;
}

function updatePlanSort(button) {
  const field = button.dataset.planSort;
  state.planSort = {
    field,
    direction: state.planSort.field === field && state.planSort.direction === "ascending" ? "descending" : "ascending"
  };
  renderPlan();
}

function sortPlanCandidates(candidates, sort) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const value = (candidate) => {
    const decision = getDecision(candidate);
    const assessment = getAssessment(candidate, decision);
    if (sort.field === "candidate") return `${getEffectiveHostedRuleId(candidate)} ${candidate.title}`;
    if (sort.field === "source") return candidate.sourceLabel;
    if (sort.field === "type") return decision.planMembershipSource;
    if (sort.field === "action") return formatPlanAction(decision);
    if (sort.field === "impact") return assessment ? calculateImpact(assessment.factors) : Number.NEGATIVE_INFINITY;
    if (sort.field === "cost") return getPlanTokenValue(candidate);
    return getPlanReadiness(candidate).label;
  };
  return [...candidates].sort((left, right) => {
    const leftValue = value(left);
    const rightValue = value(right);
    const compared = typeof leftValue === "number" ? leftValue - rightValue : collator.compare(leftValue, rightValue);
    const directed = sort.direction === "ascending" ? compared : -compared;
    return directed || collator.compare(getEffectiveHostedRuleId(left), getEffectiveHostedRuleId(right));
  });
}

function getPlanReadiness(candidate) {
  const decision = getDecision(candidate);
  const assessment = getAssessment(candidate, decision);
  const actionRequired = !isActionableDecision(decision);
  const rationaleRequired = isActionableDecision(decision) && !decision.rationale.trim();
  const resourceTypeRequired = canEditImplementationModels(candidate, decision.action) && decision.implementationModels.length === 0;
  const attention = actionRequired ? { reason: "action", label: "Needs action", actionIcon: "edit", target: ".action-options input:checked, .action-options input" }
    : resourceTypeRequired ? { reason: "resource-type", label: "Needs resource type", actionIcon: "edit", target: "[data-implementation-model]" }
    : rationaleRequired ? { reason: "rationale", label: "Needs rationale", actionIcon: "edit", target: '[data-decision-field="rationale"]' }
    : !assessment ? { reason: "assessment", label: "Needs AI assessment", actionIcon: "edit", target: "[data-assessment-evidence]" }
      : getRelationshipReviewAttention(candidate);
  return {
    actionRequired,
    rationaleRequired,
    resourceTypeRequired,
    attention,
    ready: Boolean(assessment) && !attention,
    label: attention?.label || "Ready"
  };
}

function getPlanTokenValue(candidate) {
  return getPlanTokenDelta(candidate);
}

function getPlanTokenDisplay(candidate, linkedRule = null) {
  const decision = getDecision(candidate);
  return formatSignedNumber(linkedRule ? -estimateGuardedTokens(linkedRule.text) : getActionTokenDelta(candidate, decision.action, decision));
}

function scrollCandidateDetailTargetIntoView(target) {
  const scroller = elements["assessment-panel"].querySelector(":scope > .assessment-content");
  if (!target || !scroller) return;
  const scrollerRect = scroller.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const targetTop = scroller.scrollTop + targetRect.top - scrollerRect.top;
  const centeredOffset = Math.max(0, (scroller.clientHeight - targetRect.height) / 2);
  scroller.scrollTo({ top: Math.max(0, targetTop - centeredOffset), behavior: "smooth" });
}

function openPlanCandidate(key, focusTarget = null) {
  const candidateHasTreeRow = state.candidates.some((candidate) => candidate.key === key);
  setWorkspaceTab("candidate-sources");
  selectCandidate(key, "plan");
  switchView("catalog");
  showCandidatePane(focusTarget || !candidateHasTreeRow ? "details" : "candidates");
  requestAnimationFrame(() => {
    revealCandidateInTree(key);
    const row = elements["candidate-list"].querySelector(`[data-candidate-key="${CSS.escape(key)}"]`);
    requestAnimationFrame(() => {
      if (focusTarget === "attention") {
        const candidate = getActiveCandidate();
        focusCandidateAttention(getPlanReadiness(candidate).attention);
        return;
      }
      if (!row) return;
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      row.focus({ preventScroll: true });
    });
  });
}

function focusCandidateAttention(attention) {
  if (!attention) {
    showToast("This candidate no longer needs attention.");
    return;
  }
  const target = elements["assessment-panel"].querySelector(attention.target);
  if (!target) {
    showToast(`The review control for ${attention.label.toLowerCase()} is unavailable.`, true);
    return;
  }
  if (!target.matches("button, input, textarea, select, [tabindex]")) {
    target.tabIndex = -1;
    target.setAttribute("role", "region");
    target.setAttribute("aria-label", attention.label);
  }
  scrollCandidateDetailTargetIntoView(target);
  target.focus({ preventScroll: true });
}

function handlePlanRowKeyboardNavigation(event) {
  const row = event.target.closest("[data-plan-row]");
  if (!row || event.target !== row || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  openPlanCandidate(row.dataset.planRow);
}

function getPlanTokenDelta(candidate) {
  const decision = getDecision(candidate);
  return getDecisionTokenDelta(candidate, decision);
}

function getActionAffectedSurfaces(candidate, action, decision = getDecision(candidate)) {
  const assessment = getAssessment(candidate, decision);
  const surfaces = [];
  if (["add", "update", "restore"].includes(action)) surfaces.push(...(assessment?.affectedSurfaces || candidate.assessment.affectedSurfaces));
  if (action === "retire") {
    surfaces.push(...getCatalogStatus(candidate).rules.flatMap((rule) => (rule.placements || []).map((placement) => placement.surfaceId)));
  }
  surfaces.push(...getAncillaryRetirementRules(decision).flatMap((rule) => (rule.placements || []).map((placement) => placement.surfaceId)));
  return [...new Set(surfaces)];
}

function getPlanAffectedSurfaces(candidate) {
  const decision = getDecision(candidate);
  return getActionAffectedSurfaces(candidate, decision.action, decision);
}

function getAssessmentProjectedHeadroom(candidate, action, decision = getDecision(candidate)) {
  const capacity = getGuidanceCapacityProjection();
  const savedContribution = decision.inPlan
    ? getPlanTokenDelta(candidate) * getActionCapacityBucketNames(candidate, decision.action, decision).length
    : 0;
  const stagedDecision = { ...decision, action };
  const stagedContribution = getDecisionTokenDelta(candidate, stagedDecision) * getActionCapacityBucketNames(candidate, action, stagedDecision).length;
  return capacity.projectedHeadroomTokens + savedContribution - stagedContribution;
}

function renderCapacity() {
  const capacity = getGuidanceCapacityProjection();
  elements["capacity-panel"].innerHTML = `
    <p class="eyebrow">Plan projection</p>
    <h3>Guidance Capacity</h3>
    ${renderCapacityGroup("Overall Hosted Guidance", capacity.currentGuardedTokens, capacity.draftDeltaTokens, capacity.budgetTokens, true)}
    <div class="score-item"><span>Draft item estimate</span><strong>${formatNumber(capacity.draftDeltaTokens)} tokens</strong></div>
    <span class="control-subtitle guidance-capacity-buckets">Bucket Limits:</span>
    ${capacity.buckets.map((bucket) => renderCapacityGroup(bucket.label, bucket.currentGuardedTokens, bucket.draftDeltaTokens, bucket.budgetTokens)).join("")}
    <p class="capacity-footnote">Projected guarded-token usage. Each guidance file counts once toward the 25,000-token total and must also remain within its own bucket limit.</p>
  `;
}

function renderCapacityGroup(label, currentGuardedTokens, draftDeltaTokens, budgetTokens, overall = false) {
  const projectedGuardedTokens = Math.max(0, currentGuardedTokens + draftDeltaTokens);
  const projectedHeadroomTokens = budgetTokens - projectedGuardedTokens;
  const utilizationPercent = Math.round((projectedGuardedTokens / budgetTokens) * 10000) / 100;
  const percent = Math.min(100, utilizationPercent);
  const fillClass = percent > 85 ? "danger" : percent > 65 ? "warning" : "";
  const operator = draftDeltaTokens < 0 ? "&minus;" : "+";
  const projectedLabel = `${formatNumber(projectedGuardedTokens)} projected of ${formatNumber(budgetTokens)}`;
  return `
    <div class="capacity-group${overall ? " capacity-overall" : ""}" data-workbench-tooltip="${escapeHtml(projectedLabel)}">
      <div class="capacity-line"><strong class="capacity-label">${escapeHtml(label)}</strong><strong>${formatNumber(projectedHeadroomTokens)} free</strong></div>
      <progress class="capacity-progress ${fillClass}" max="100" value="${percent}" tabindex="0" aria-label="${escapeHtml(projectedLabel)}">${percent}%</progress>
      <div class="capacity-line"><span>${formatNumber(currentGuardedTokens)} current ${operator} ${formatNumber(Math.abs(draftDeltaTokens))} draft</span><span>${utilizationPercent}%</span></div>
    </div>
  `;
}

function getActionCapacityBucketNames(candidate, action, decision = getDecision(candidate)) {
  if (!isPromotionAction(action) && !decision.retireHostedRuleIds.length) return [];
  const surfaces = getActionAffectedSurfaces(candidate, action, decision);
  const reportNamesBySurface = Object.fromEntries(GUIDANCE_CAPACITY_BUCKETS.map((bucket) => [bucket.surface, bucket.reportName]));
  return [...new Set(surfaces.map((surface) => reportNamesBySurface[surface]).filter(Boolean))];
}

function getGuidanceCapacityProjection() {
  const reportsByName = Object.fromEntries(getCapacityReports().filter((report) => report.kind === "file").map((report) => [report.name, report]));
  const deltasByName = Object.fromEntries(GUIDANCE_CAPACITY_BUCKETS.map((bucket) => [bucket.reportName, 0]));
  getPlanCandidates().forEach((candidate) => {
    const decision = getDecision(candidate);
    const tokenDelta = getPlanTokenDelta(candidate);
    getActionCapacityBucketNames(candidate, decision.action, decision).forEach((reportName) => {
      deltasByName[reportName] += tokenDelta;
    });
  });
  const buckets = GUIDANCE_CAPACITY_BUCKETS.map((bucket) => {
    const report = reportsByName[bucket.reportName];
    return {
      ...bucket,
      currentGuardedTokens: report.guardedTokens,
      draftDeltaTokens: deltasByName[bucket.reportName],
      budgetTokens: report.budgetTokens
    };
  });
  const currentGuardedTokens = buckets.reduce((sum, bucket) => sum + bucket.currentGuardedTokens, 0);
  const draftDeltaTokens = buckets.reduce((sum, bucket) => sum + bucket.draftDeltaTokens, 0);
  const bucketNames = new Set(buckets.map((bucket) => bucket.reportName));
  const reservedTokens = getCapacityReports().filter((report) => report.kind === "file" && !bucketNames.has(report.name))
    .reduce((sum, report) => sum + report.guardedTokens, 0);
  const budgetTokens = Math.min(buckets.reduce((sum, bucket) => sum + bucket.budgetTokens, 0),
    state.bundle.guidanceCapacity.maximumGuidanceTokens - reservedTokens);
  return {
    buckets,
    currentGuardedTokens,
    draftDeltaTokens,
    budgetTokens,
    projectedGuardedTokens: currentGuardedTokens + draftDeltaTokens,
    projectedHeadroomTokens: budgetTokens - currentGuardedTokens - draftDeltaTokens
  };
}

function getProjectedCapacityDelta(report) {
  const paths = new Set(report.paths);
  const fileReports = new Map(getCapacityReports().filter((item) => item.kind === "file").map((item) => [item.name, item]));
  return getGuidanceCapacityProjection().buckets.reduce((sum, bucket) => {
    return fileReports.get(bucket.reportName).paths.some((path) => paths.has(path)) ? sum + bucket.draftDeltaTokens : sum;
  }, 0);
}

function renderPreview() {
  disconnectPreviewBodyVirtualizer();
  const readiness = getPreviewReadiness();
  const planCandidates = readiness.planCandidates;
  const ready = readiness.ready;
  const blocked = readiness.openRuleIssueCount > 0;
  const approvalState = blocked
    ? { text: "Blocked", kind: "error", badge: "Blocked by Rule Issues" }
    : ready
      ? { text: "Ready", kind: "success", badge: "Ready to export" }
      : { text: "Draft", kind: "warning", badge: "Not ready" };
  elements["approval-badge"].className = `ui-badge status-capsule status-badge ${approvalState.kind}`;
  elements["approval-badge"].firstElementChild.textContent = approvalState.badge;
  workbenchStatusBar.update("promotionApproval", { text: approvalState.text, kind: approvalState.kind });
  renderApprovalRequirements(readiness);
  elements["approve-export-button"].disabled = !ready;
  previewFilesByScope = buildPreviewFiles(planCandidates);
  elements["preview-diff"].innerHTML = renderPreviewFiles(previewFilesByScope.proposed, "No Proposed Changes", "Add an available rule action to review its line-level diff.");
  elements["preview-payload-diff"].innerHTML = renderPreviewFiles(previewFilesByScope.payload, "No Payload Changes", "Add or update a Promotion Plan item to review its selection payload changes.");
  elements["preview-json"].innerHTML = planCandidates.some((candidate) => !getAssessment(candidate))
    ? renderPreviewEmptyState("warning", "Rebuild Assessment Missing", "The source display must contain a complete rebuild assessment before generating the resulting catalog.", "warning-state")
    : renderPreviewFiles(previewFilesByScope.raw, "No Resulting Catalog", "Add, update, or retire a Promotion Plan item to review the resulting catalog mutations.");
  elements["preview-protected"].innerHTML = previewFilesByScope.protected.map(renderPreviewFile).join("");
  elements["preview-protected-section"].hidden = previewFilesByScope.protected.length === 0;
  renderPreviewReview();
  initializePreviewBodyVirtualizer();
}

function buildPreviewFiles(candidates) {
  const proposed = candidates.flatMap((candidate) => {
    const decision = getDecision(candidate);
    const id = getEffectiveHostedRuleId(candidate);
    const files = isPromotionAction(decision.action) ? [createPreviewFile(
      `rules/${id}.md`, candidate.title,
      decision.action === "add" ? [] : splitDiffLines(getCurrentHostedText(candidate)),
      decision.action === "retire" ? [] : splitDiffLines(decision.proposedText),
      false, candidate.sourceId, "proposed"
    )] : [];
    for (const rule of getAncillaryRetirementRules(decision)) files.push(createPreviewFile(
      `rules/${rule.id}.md`, candidate.title, splitDiffLines(rule.text), [], false, candidate.sourceId, "proposed"
    ));
    return files;
  });
  const payload = candidates.map((candidate) => {
    const current = getDecision(candidate);
    const baseline = defaultDecision(candidate);
    const before = {
      action: baseline.action,
      inPlan: baseline.inPlan,
      planMembership: { source: baseline.planMembershipSource, bulkOperationId: baseline.bulkOperationId },
      rationale: baseline.rationale,
      proposedText: baseline.proposedText,
      retireHostedRuleIds: baseline.retireHostedRuleIds,
      proposedHostedRuleId: baseline.proposedHostedRuleId,
      applicabilityOverride: null
    };
    const after = {
      action: current.action,
      inPlan: current.inPlan,
      planMembership: { source: current.planMembershipSource, bulkOperationId: current.bulkOperationId },
      rationale: current.rationale,
      proposedText: current.proposedText,
      retireHostedRuleIds: current.retireHostedRuleIds,
      proposedHostedRuleId: current.proposedHostedRuleId,
      applicabilityOverride: getApplicabilityOverride(candidate)
    };
    const changedKeys = Object.keys(after).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
    if (!changedKeys.length) return null;
    const changedBefore = Object.fromEntries(changedKeys.map((key) => [key, before[key]]));
    const changedAfter = Object.fromEntries(changedKeys.map((key) => [key, after[key]]));
    return createPreviewFile(`selection/${getEffectiveHostedRuleId(candidate)}.json`, candidate.title, JSON.stringify(changedBefore, null, 2).split("\n"), JSON.stringify(changedAfter, null, 2).split("\n"), false, "", "payload");
  }).filter(Boolean);
  const requiresAssessment = candidates.some((candidate) => !getAssessment(candidate));
  const proposedPayload = requiresAssessment ? null : buildApprovedRules();
  const currentPayload = proposedPayload ? { ...structuredClone(proposedPayload), mutations: [] } : null;
  const raw = proposedPayload?.mutations.length
    ? [createPreviewFile("approval/approved-rules.json", "Approved catalog mutations", JSON.stringify(currentPayload, null, 2).split("\n"), JSON.stringify(proposedPayload, null, 2).split("\n"), true, "", "raw")]
    : [];
  const protectedFiles = state.bundle.catalog.protectedRuleFiles.map((file) => {
    const lines = splitDiffLines(file.content);
    return {
      ...createPreviewFile(file.path, `${capitalize(file.surfaceId)} protected instructions`, lines, lines, false, "", "protected"),
      reference: true,
      content: file.content
    };
  });
  return { proposed, payload, raw, protected: protectedFiles };
}

function copyCatalogRule(rule) {
  return Object.fromEntries(["id", "origin", "status", "text", "provenance", "evidenceIds", "implementationModels", "documentationGap", "retirementReason", "lastPlacement", "selectionFactors", "selectionRationale"]
    .filter((property) => rule?.[property] !== undefined)
    .map((property) => [property, structuredClone(rule[property])]));
}

function buildApprovedMutation(candidate) {
  const decision = getDecision(candidate);
  const assessment = getAssessment(candidate, decision);
  if (!assessment) throw new Error("A current complete assessment is required before building approved rule mutations");
  const recommendation = candidate.recommendation;
  const existingRule = getCatalogStatus(candidate).rules[0] || null;
  const placement = { surfaceId: recommendation.category, sectionHeading: recommendation.placement };
  let rule;
  let placements;
  let canonicalCandidate;
  if (decision.action === "add") {
    rule = {
      id: getEffectiveHostedRuleId(candidate),
      origin: "hosted-catalog-addition",
      status: "active",
      text: decision.proposedText,
      provenance: [...recommendation.provenance],
      evidenceIds: [...recommendation.evidenceIds],
      ...(recommendation.category === "implementation" ? { implementationModels: [...decision.implementationModels] } : {}),
      selectionFactors: { scoringStatus: "scored", ...assessment.factors },
      selectionRationale: assessment.rationale
    };
    placements = [placement];
    canonicalCandidate = {
      sourceDefinitionId: candidate.sourceType === "upstream" ? "contributor-guidance" : candidate.sourceType === "interactive" ? "interactive-toolkit" : "maintainer-proposals",
      sourceId: candidate.sourceId,
      assessmentId: candidate.assessment.assessmentId
    };
  }
  else if (decision.action === "update") {
    rule = {
      ...copyCatalogRule(existingRule),
      status: "active",
      text: decision.proposedText,
      provenance: [...new Set([...(existingRule.provenance || []), ...recommendation.provenance])],
      evidenceIds: [...new Set([...(existingRule.evidenceIds || []), ...recommendation.evidenceIds])],
      ...(recommendation.category === "implementation" ? { implementationModels: [...decision.implementationModels] } : {}),
      selectionFactors: { scoringStatus: "scored", ...assessment.factors },
      selectionRationale: assessment.rationale
    };
    delete rule.retirementReason;
    delete rule.lastPlacement;
    placements = [placement];
    canonicalCandidate = structuredClone(existingRule.canonicalCandidate);
  }
  else if (decision.action === "retire") {
    rule = {
      ...copyCatalogRule(existingRule),
      status: "retired",
      retirementReason: decision.rationale.trim(),
      lastPlacement: existingRule.placements[0]
    };
    placements = [];
    canonicalCandidate = structuredClone(existingRule.canonicalCandidate);
  }
  else if (decision.action === "restore") {
    rule = {
      ...copyCatalogRule(existingRule),
      status: "active"
    };
    delete rule.retirementReason;
    delete rule.lastPlacement;
    placements = [placement];
    canonicalCandidate = structuredClone(existingRule.canonicalCandidate);
  }
  else {
    throw new Error(`Unsupported approved mutation action: ${decision.action}`);
  }
  return {
    action: decision.action,
    rationale: decision.rationale.trim(),
    rule,
    canonicalCandidate,
    placements,
    sourceRelationships: structuredClone(recommendation.sourceRelationships)
  };
}

function buildAncillaryRetirementMutation(candidate, existingRule) {
  const decision = getDecision(candidate);
  return {
    action: "retire",
    rationale: decision.rationale.trim(),
    rule: {
      ...copyCatalogRule(existingRule),
      status: "retired",
      retirementReason: decision.rationale.trim(),
      lastPlacement: existingRule.placements[0]
    },
    canonicalCandidate: structuredClone(existingRule.canonicalCandidate),
    placements: [],
    sourceRelationships: structuredClone(candidate.recommendation.sourceRelationships)
  };
}

function buildApprovedMutations(candidate) {
  const decision = getDecision(candidate);
  const mutations = isPromotionAction(decision.action) ? [buildApprovedMutation(candidate)] : [];
  getAncillaryRetirementRules(decision).forEach((rule) => mutations.push(buildAncillaryRetirementMutation(candidate, rule)));
  return mutations;
}

function createPreviewFile(path, title, beforeLines, afterLines, contextual = false, sourceId = "", scope = "") {
  const rows = alignPreviewLines(beforeLines, afterLines);
  return {
    path,
    displayPath: scope ? `${PREVIEW_SCOPE_LABELS[scope].toUpperCase()}/${path.split("/").at(-1)}` : path,
    title,
    sourceId,
    rows,
    contextual,
    beforeLineCount: beforeLines.length,
    afterLineCount: afterLines.length,
    additions: rows.filter((row) => row.changed && row.newText !== undefined).length,
    deletions: rows.filter((row) => row.changed && row.oldText !== undefined).length
  };
}

function alignPreviewLines(beforeLines, afterLines) {
  const rows = [];
  let beforeIndex = 0;
  let afterIndex = 0;
  let beforeLine = 1;
  let afterLine = 1;
  const lookahead = 300;
  const appendChanges = (before, after) => {
    const count = Math.max(before.length, after.length);
    for (let index = 0; index < count; index += 1) {
      rows.push({ changed: before[index] !== after[index], oldText: before[index], oldLine: before[index] === undefined ? undefined : beforeLine++, newText: after[index], newLine: after[index] === undefined ? undefined : afterLine++ });
    }
  };
  while (beforeIndex < beforeLines.length || afterIndex < afterLines.length) {
    if (beforeIndex < beforeLines.length && afterIndex < afterLines.length && beforeLines[beforeIndex] === afterLines[afterIndex]) {
      rows.push({ changed: false, oldText: beforeLines[beforeIndex], oldLine: beforeLine++, newText: afterLines[afterIndex], newLine: afterLine++ });
      beforeIndex += 1;
      afterIndex += 1;
      continue;
    }
    let match = null;
    const beforeLimit = Math.min(lookahead, beforeLines.length - beforeIndex);
    const afterLimit = Math.min(lookahead, afterLines.length - afterIndex);
    for (let distance = 1; distance <= beforeLimit + afterLimit && !match; distance += 1) {
      for (let beforeOffset = 0; beforeOffset <= Math.min(distance, beforeLimit); beforeOffset += 1) {
        const afterOffset = distance - beforeOffset;
        if (afterOffset > afterLimit || beforeLines[beforeIndex + beforeOffset] !== afterLines[afterIndex + afterOffset]) continue;
        const nextMatches = beforeLines[beforeIndex + beforeOffset + 1] === afterLines[afterIndex + afterOffset + 1]
          || beforeIndex + beforeOffset + 1 >= beforeLines.length
          || afterIndex + afterOffset + 1 >= afterLines.length;
        if (nextMatches) {
          match = { beforeOffset, afterOffset };
          break;
        }
      }
    }
    if (!match) {
      appendChanges(beforeLines.slice(beforeIndex), afterLines.slice(afterIndex));
      break;
    }
    appendChanges(beforeLines.slice(beforeIndex, beforeIndex + match.beforeOffset), afterLines.slice(afterIndex, afterIndex + match.afterOffset));
    beforeIndex += match.beforeOffset;
    afterIndex += match.afterOffset;
  }
  return rows;
}

function renderPreviewFiles(files, emptyTitle, emptyMessage) {
  if (!files.length) return renderPreviewEmptyState("diff", emptyTitle, emptyMessage);
  return files.map(renderPreviewFile).join("");
}

function renderPreviewFile(file) {
  if (file.reference) return renderPreviewReferenceFile(file);
  const rows = file.contextual ? createContextualPreviewRows(file.rows) : file.rows.map((row) => ({ type: "line", row }));
  const topHunk = file.contextual ? "" : renderPreviewTopHunk(file);
  const hasContextGaps = rows.some((row) => row.type === "gap");
  return `
    <section class="preview-review-file${file.path === previewSelectedFilePath ? " selected" : ""}" data-preview-file-path="${escapeHtml(file.path)}" data-preview-file-display-path="${escapeHtml(file.displayPath)}" ${file.sourceId ? `data-preview-source-id="${escapeHtml(file.sourceId)}"` : ""}>
      <div class="preview-file-heading-wrapper">
        <div class="preview-file-heading">
          <button class="preview-icon-button clickable" type="button" data-preview-file-collapse aria-label="Collapse ${escapeHtml(file.displayPath)}" aria-expanded="true">${octicon("chevron-down")}</button>
          <svg class="octicon preview-review-status-icon" aria-label="Owned by CODEOWNERS"><use href="sprite/sprite.svg#octicon-shield-lock-16"></use></svg>
          <code class="preview-file-path">${escapeHtml(file.displayPath)}</code>
          <button class="preview-icon-button clickable" type="button" data-preview-copy-path="${escapeHtml(file.displayPath)}" aria-label="Copy ${escapeHtml(file.displayPath)} path" data-workbench-tooltip="Copy path">${octicon("copy")}</button>
          ${hasContextGaps ? `<button class="preview-icon-button clickable" type="button" data-preview-lines-toggle aria-label="Expand all lines: ${escapeHtml(file.displayPath)}" aria-pressed="false" data-workbench-tooltip="Expand all lines">${octicon("unfold")}</button>` : ""}
          <div class="preview-file-actions">
            <span class="preview-change-summary"><b>+${file.additions}</b><i>-${file.deletions}</i></span>
            ${renderPreviewDiffStat(file.additions, file.deletions)}
            <label class="preview-viewed clickable" aria-label="Not Viewed" aria-pressed="false">
              <input type="checkbox" data-preview-viewed>
              ${octicon("square")}
              ${octicon("checkbox-fill")}
              <span>Viewed</span>
            </label>
          </div>
        </div>
      </div>
      <div class="preview-file-body"><div class="preview-contextual-diff">${topHunk}${rows.map(renderPreviewDiffRow).join("")}</div></div>
    </section>
  `;
}

function renderPreviewReferenceFile(file) {
  const lines = splitDiffLines(file.content);
  return `
    <section class="preview-review-file preview-reference-file${file.path === previewSelectedFilePath ? " selected" : ""}" data-preview-file-path="${escapeHtml(file.path)}" data-preview-file-display-path="${escapeHtml(file.displayPath)}">
      <div class="preview-file-heading-wrapper">
        <div class="preview-file-heading">
          <button class="preview-icon-button clickable" type="button" data-preview-file-collapse aria-label="Collapse ${escapeHtml(file.displayPath)}" aria-expanded="true">${octicon("chevron-down")}</button>
          <svg class="octicon preview-review-status-icon protected" aria-label="Protected"><use href="sprite/sprite.svg#octicon-shield-lock-16"></use></svg>
          <code class="preview-file-path">${escapeHtml(file.displayPath)}</code>
          <button class="preview-icon-button clickable" type="button" data-preview-copy-path="${escapeHtml(file.displayPath)}" aria-label="Copy ${escapeHtml(file.displayPath)} path" data-workbench-tooltip="Copy path">${octicon("copy")}</button>
          <div class="preview-file-actions"><span class="ui-badge status-capsule preview-reference-status">${icon("lock")}<span>Protected</span></span></div>
        </div>
      </div>
      <div class="preview-file-body"><div class="preview-reference-content preview-reference-lines">${lines.map((line, index) => `<div class="preview-reference-row"><span class="preview-reference-line-number" aria-hidden="true">${index + 1}</span><code>${line ? escapeHtml(line) : " "}</code></div>`).join("")}</div></div>
    </section>
  `;
}

function hydratePreviewFileBody(file) {
  const body = file.querySelector(".preview-file-body");
  const entry = previewBodyVirtualizer?.cache.get(file.dataset.previewFilePath);
  if (!body || !entry || body.dataset.previewVirtualized !== "true") return;
  body.innerHTML = entry.html;
  body.style.height = "";
  delete body.dataset.previewVirtualized;
  body.removeAttribute("aria-hidden");
}

function virtualizePreviewFileBody(file) {
  const body = file.querySelector(".preview-file-body");
  const entry = previewBodyVirtualizer?.cache.get(file.dataset.previewFilePath);
  if (!body || !entry || body.dataset.previewVirtualized === "true") return;
  if (!body.hidden) {
    entry.html = body.innerHTML;
    entry.height = body.getBoundingClientRect().height;
  }
  body.replaceChildren();
  body.style.height = `${entry.height}px`;
  body.dataset.previewVirtualized = "true";
  body.setAttribute("aria-hidden", "true");
}

function disconnectPreviewBodyVirtualizer(hydrate = false) {
  clearTimeout(previewVirtualizationResizeTimer);
  if (!previewBodyVirtualizer) return;
  previewBodyVirtualizer.observer.disconnect();
  if (hydrate) previewBodyVirtualizer.files.forEach(hydratePreviewFileBody);
  previewBodyVirtualizer = null;
}

function initializePreviewBodyVirtualizer() {
  disconnectPreviewBodyVirtualizer();
  const scroller = elements["preview-code"];
  const files = [...scroller.querySelectorAll("[data-preview-file-path]")];
  if (!files.length || typeof IntersectionObserver !== "function") return;
  const cache = new Map(files.map((file) => {
    const body = file.querySelector(".preview-file-body");
    return [file.dataset.previewFilePath, { html: body.innerHTML, height: body.getBoundingClientRect().height }];
  }));
  const margin = scroller.clientHeight * PREVIEW_VIRTUALIZATION_BUFFER_VIEWPORTS;
  const viewport = scroller.getBoundingClientRect();
  previewBodyVirtualizer = { cache, files, observer: null };
  files.forEach((file) => {
    const rect = file.getBoundingClientRect();
    if (rect.bottom < viewport.top - margin || rect.top > viewport.bottom + margin) virtualizePreviewFileBody(file);
  });
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const body = entry.target.querySelector(".preview-file-body");
      if (entry.isIntersecting && !body.hidden) hydratePreviewFileBody(entry.target);
      else if (!entry.isIntersecting) virtualizePreviewFileBody(entry.target);
    });
  }, { root: scroller, rootMargin: `${margin}px 0px` });
  previewBodyVirtualizer.observer = observer;
  files.forEach((file) => observer.observe(file));
}

function refreshPreviewBodyVirtualizer() {
  if (!previewBodyVirtualizer) return;
  const files = previewBodyVirtualizer.files;
  previewBodyVirtualizer.observer.disconnect();
  files.forEach(hydratePreviewFileBody);
  previewBodyVirtualizer = null;
  requestAnimationFrame(initializePreviewBodyVirtualizer);
}

function schedulePreviewBodyVirtualizerRefresh() {
  clearTimeout(previewVirtualizationResizeTimer);
  previewVirtualizationResizeTimer = setTimeout(refreshPreviewBodyVirtualizer, 100);
}

function renderPreviewTopHunk(file) {
  const beforeRange = file.beforeLineCount ? `1,${file.beforeLineCount}` : "0,0";
  const afterRange = file.afterLineCount ? `1,${file.afterLineCount}` : "0,0";
  return `<div class="preview-hunk-header"><span>${octicon("kebab-horizontal")}</span><code>@@ -${beforeRange} +${afterRange} @@</code></div>`;
}

function renderPreviewDiffStat(additions, deletions) {
  const total = Math.max(1, additions + deletions);
  const additionBlocks = Math.floor(5 * additions / total);
  const deletionBlocks = Math.floor(5 * deletions / total);
  return `<span class="preview-diff-stat" aria-label="${additions} additions and ${deletions} deletions">${Array.from({ length: 5 }, (_, index) => `<i class="${index < additionBlocks ? "add" : index < additionBlocks + deletionBlocks ? "delete" : "neutral"}"></i>`).join("")}</span>`;
}

function createContextualPreviewRows(rows) {
  const visible = new Set();
  rows.forEach((row, index) => {
    if (!row.changed) return;
    for (let offset = -PREVIEW_CONTEXT_LINE_COUNT; offset <= PREVIEW_CONTEXT_LINE_COUNT; offset += 1) {
      if (index + offset >= 0 && index + offset < rows.length) visible.add(index + offset);
    }
  });
  const rendered = [];
  let index = 0;
  while (index < rows.length) {
    if (rows[index].changed || visible.has(index)) {
      rendered.push({ type: "line", row: rows[index] });
      index += 1;
      continue;
    }
    const start = index;
    while (index < rows.length && !rows[index].changed && !visible.has(index)) index += 1;
    rendered.push({ type: "gap", direction: start === 0 ? "up" : index === rows.length ? "down" : "all", rows: rows.slice(start, index) });
  }
  return rendered;
}

function renderPreviewDiffRow(item) {
  if (item.type === "gap") return renderPreviewContextGap(item);
  const row = item.row;
  return `<div class="preview-split-row ${row.changed ? "changed" : "context"}">${renderPreviewDiffCell(row.oldText, row.oldLine, row.changed ? "delete" : "context")}${renderPreviewDiffCell(row.newText, row.newLine, row.changed ? "add" : "context")}</div>`;
}

function renderPreviewDiffCell(text, line, type) {
  if (text === undefined) return '<div class="preview-diff-cell empty"></div>';
  const marker = type === "add" ? "+" : type === "delete" ? "-" : "";
  return `<div class="preview-diff-cell ${type}"><span class="preview-line-number">${line}</span><span class="preview-line-marker" aria-hidden="true">${marker}</span><code>${escapeHtml(text)}</code></div>`;
}

function renderPreviewContextGap(gap) {
  const iconName = gap.direction === "up" ? "fold-up" : gap.direction === "down" ? "fold-down" : "unfold";
  const label = gap.direction === "up" ? "Expand Up" : gap.direction === "down" ? "Expand Down" : "Expand All";
  return `<div class="preview-context-gap" data-preview-context-gap><button class="preview-context-expand clickable" type="button" data-preview-context-direction="${gap.direction}" aria-label="${label}" data-workbench-tooltip="${label} (${gap.rows.length} hidden lines)">${octicon(iconName)}</button><code>@@ -${gap.rows[0]?.oldLine || 0},${gap.rows.length} +${gap.rows[0]?.newLine || 0},${gap.rows.length} @@</code><template>${gap.rows.map((row) => renderPreviewDiffRow({ type: "line", row })).join("")}</template></div>`;
}

function renderPreviewReview() {
  const files = Object.values(previewFilesByScope).flat();
  const changedFiles = files.filter((file) => !file.reference);
  const additions = changedFiles.reduce((sum, file) => sum + file.additions, 0);
  const deletions = changedFiles.reduce((sum, file) => sum + file.deletions, 0);
  elements["preview-review-context"].innerHTML = `<strong>${changedFiles.length} file${changedFiles.length === 1 ? "" : "s"} changed</strong><span class="preview-change-summary"><b>+${additions}</b><i>-${deletions}</i></span>${renderPreviewDiffStat(additions, deletions)}`;
  document.querySelectorAll(".preview-proposed-review, .payload-review, .preview-raw-payload").forEach((section) => {
    section.hidden = false;
  });
  elements["preview-protected-section"].hidden = previewFilesByScope.protected.length === 0;
  if (!files.some((file) => file.path === previewSelectedFilePath)) previewSelectedFilePath = files[0]?.path || "";
  renderPreviewFileTree();
  updatePreviewSelectedFile();
}

function renderPreviewFileTree() {
  const groups = Object.entries(previewFilesByScope).map(([scope, files]) => renderPreviewArtifactGroup(scope, files)).join("");
  let tree = elements["preview-summary"].querySelector(".preview-artifact-tree");
  if (!tree) {
    elements["preview-summary"].innerHTML = `<label class="preview-file-filter">${icon("search")}<input class="editable-text" type="search" placeholder="Filter preview files" aria-label="Filter preview files"></label><nav class="preview-artifact-tree" aria-label="Review artifacts"></nav>`;
    tree = elements["preview-summary"].querySelector(".preview-artifact-tree");
  }
  tree.innerHTML = groups;
  applyPreviewFileFilter(elements["preview-summary"].querySelector('.preview-file-filter input')?.value || "");
}

function renderPreviewIconBuffer(closedName, openName, expanded, className) {
  for (const name of [closedName, openName]) {
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid Octicon name: ${name}`);
  }
  return `<span class="preview-icon-buffer ${escapeHtml(className)}" data-state="${expanded ? "open" : "closed"}" aria-hidden="true"><svg class="octicon buffer-closed"><use href="sprite/sprite.svg#octicon-${closedName}-16"></use></svg><svg class="octicon buffer-open"><use href="sprite/sprite.svg#octicon-${openName}-16"></use></svg></span>`;
}

function renderPreviewArtifactGroup(scope, files) {
  if (!files.length) return "";
  const expanded = previewExpandedScopes.has(scope);
  const children = files.map((file) => renderPreviewTreeFile(scope, { ...file, name: file.path.split("/").at(-1) })).join("");
  return `
    <section class="preview-artifact-group" data-preview-artifact-group="${escapeHtml(scope)}">
      <button class="preview-artifact-parent clickable" type="button" data-preview-artifact-scope="${escapeHtml(scope)}" aria-expanded="${expanded}">${renderPreviewIconBuffer("chevron-right", "chevron-down", expanded, "preview-chevron-buffer")}${renderPreviewIconBuffer("file-directory-fill", "file-directory-open-fill", expanded, "preview-folder-buffer")}<span class="preview-artifact-label">${escapeHtml(PREVIEW_SCOPE_LABELS[scope])}</span></button>
      <div class="preview-artifact-children" ${expanded ? "" : "hidden"}>${children}</div>
    </section>
  `;
}

function renderPreviewTreeFile(scope, file) {
  if (file.reference) {
    return `<button class="preview-file-tree-item clickable ${file.path === previewSelectedFilePath ? "active" : ""}" type="button" data-preview-artifact-file-scope="${escapeHtml(scope)}" data-preview-file-jump="${escapeHtml(file.path)}" data-workbench-tooltip="${escapeHtml(file.path)}"><svg class="octicon preview-tree-file-icon protected" aria-label="Protected"><use href="sprite/sprite.svg#octicon-shield-lock-16"></use></svg><span>${escapeHtml(file.name)}</span></button>`;
  }
  const status = file.additions > 0 && file.deletions === 0 ? "added" : file.deletions > 0 && file.additions === 0 ? "removed" : "modified";
  const iconName = status === "modified" ? "file-diff" : `file-${status}`;
  const label = status[0].toUpperCase() + status.slice(1);
  return `<button class="preview-file-tree-item clickable ${file.path === previewSelectedFilePath ? "active" : ""}" type="button" data-preview-artifact-file-scope="${escapeHtml(scope)}" data-preview-file-jump="${escapeHtml(file.path)}" data-workbench-tooltip="${escapeHtml(file.path)}"><svg class="octicon preview-tree-file-icon ${status}" aria-label="${label}"><use href="sprite/sprite.svg#octicon-${iconName}-16"></use></svg><span>${escapeHtml(file.name)}</span></button>`;
}

function updatePreviewSelectedFile() {
  elements["preview-code"].querySelectorAll("[data-preview-file-path]").forEach((file) => {
    file.classList.toggle("selected", file.dataset.previewFilePath === previewSelectedFilePath);
  });
}

function applyPreviewFileFilter(value) {
  const query = String(value || "").trim().toLowerCase();
  elements["preview-summary"].querySelectorAll("[data-preview-file-jump]").forEach((button) => {
    button.hidden = !button.dataset.previewFileJump.toLowerCase().includes(query);
  });
  elements["preview-summary"].querySelectorAll(".preview-artifact-group").forEach((group) => {
    const hasMatches = [...group.querySelectorAll("[data-preview-file-jump]")].some((button) => !button.hidden);
    group.hidden = Boolean(query) && !hasMatches;
    group.querySelector(".preview-artifact-children").hidden = !hasMatches || (!query && !previewExpandedScopes.has(group.dataset.previewArtifactGroup));
  });
}

function handlePreviewFileFilter(event) {
  if (!event.target.matches('input[type="search"]')) return;
  applyPreviewFileFilter(event.target.value);
}

function handlePreviewFileNavigation(event) {
  const parent = event.target.closest("[data-preview-artifact-scope]");
  if (parent) {
    const scope = parent.dataset.previewArtifactScope;
    if (previewExpandedScopes.has(scope)) previewExpandedScopes.delete(scope);
    else previewExpandedScopes.add(scope);
    requestAnimationFrame(() => {
      const expanded = previewExpandedScopes.has(scope);
      parent.setAttribute("aria-expanded", String(expanded));
      parent.querySelectorAll(".preview-icon-buffer").forEach((buffer) => {
        buffer.dataset.state = expanded ? "open" : "closed";
      });
      parent.closest(".preview-artifact-group").querySelector(".preview-artifact-children").hidden = !expanded;
    });
    return;
  }
  const button = event.target.closest("[data-preview-file-jump]");
  if (!button) return;
  const path = button.dataset.previewFileJump;
  const file = elements["preview-code"].querySelector(`[data-preview-file-path="${CSS.escape(path)}"]`);
  if (!file) return;
  hydratePreviewFileBody(file);
  previewSelectedFilePath = path;
  updatePreviewSelectedFile();
  file.scrollIntoView({ block: "start", behavior: "auto" });
  elements["preview-summary"].querySelectorAll("[data-preview-file-jump]").forEach((item) => item.classList.toggle("active", item === button));
}

function getPreviewTreeBounds() {
  const layout = elements["preview-tree-resizer"].parentElement;
  const availableMaximum = layout.clientWidth > 0 ? layout.clientWidth - 640 - 16 : PREVIEW_TREE_MAX_WIDTH;
  return { min: PREVIEW_TREE_MIN_WIDTH, max: Math.max(PREVIEW_TREE_MIN_WIDTH, Math.min(PREVIEW_TREE_MAX_WIDTH, availableMaximum)) };
}

function setPreviewTreeWidth(value) {
  const bounds = getPreviewTreeBounds();
  const width = Math.round(Math.max(bounds.min, Math.min(bounds.max, value || PREVIEW_TREE_DEFAULT_WIDTH)));
  elements["preview-tree-resizer"].parentElement.style.setProperty("--preview-tree-width", `${width}px`);
  previewTreeSplitter?.sync();
}

function getRuleIssuesListBounds() {
  const width = elements["rule-issues-panel"].querySelector(".rule-issues-layout").clientWidth;
  return { min: 260, max: Math.max(260, Math.min(640, width > 0 ? width - 480 : 640)) };
}

function setRuleIssuesListWidth(value) {
  const bounds = getRuleIssuesListBounds();
  ruleIssuesListWidth = Math.round(Math.max(bounds.min, Math.min(bounds.max, value)));
  elements["rule-issues-panel"].querySelector(".rule-issues-layout").style.setProperty("--rule-issues-list-width", `${ruleIssuesListWidth}px`);
  ruleIssuesListSplitter?.sync();
}

function setPreviewFileCollapsed(file, collapsed) {
  const body = file.querySelector(".preview-file-body");
  const toggle = file.querySelector("[data-preview-file-collapse]");
  if (!collapsed) hydratePreviewFileBody(file);
  body.hidden = collapsed;
  toggle.setAttribute("aria-expanded", String(!collapsed));
  toggle.setAttribute("aria-label", `${collapsed ? "Expand" : "Collapse"} ${file.dataset.previewFileDisplayPath}`);
  toggle.innerHTML = octicon(`chevron-${collapsed ? "right" : "down"}`);
}

function setPreviewLinesExpanded(file, expanded) {
  const toggle = file.querySelector("[data-preview-lines-toggle]");
  if (!toggle) return;
  const action = expanded ? "Collapse all lines" : "Expand all lines";
  toggle.dataset.previewLinesExpanded = String(expanded);
  toggle.setAttribute("aria-label", `${action}: ${file.dataset.previewFileDisplayPath}`);
  toggle.setAttribute("aria-pressed", String(expanded));
  setWorkbenchTooltip(toggle, action);
  toggle.innerHTML = octicon(expanded ? "fold" : "unfold");
}

function expandAllPreviewLines(file) {
  file.querySelectorAll("[data-preview-context-gap]").forEach((gap) => {
    const fragment = document.createDocumentFragment();
    [...gap.querySelector("template").content.children].forEach((row) => fragment.appendChild(row));
    gap.before(fragment);
    gap.remove();
  });
  setPreviewLinesExpanded(file, true);
}

function collapseAllPreviewLines(file) {
  const previewFile = Object.values(previewFilesByScope).flat().find((item) => item.path === file.dataset.previewFilePath);
  if (!previewFile) return;
  const rows = createContextualPreviewRows(previewFile.rows);
  file.querySelector(".preview-contextual-diff").innerHTML = rows.map(renderPreviewDiffRow).join("");
  setPreviewLinesExpanded(file, false);
}

function handlePreviewReviewOutsideInteraction(event) {
  const popover = elements["preview-review-popover"];
  if (popover.hidden || popover.contains(event.target) || elements["preview-review-toggle"].contains(event.target)) return;
  if (event.type === "wheel" && (event.ctrlKey || (!event.deltaX && !event.deltaY))) return;
  if (event.type === "touchmove" && event.touches.length !== 1) return;
  if (event.type === "keydown") {
    const scrollKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " "];
    if (!scrollKeys.includes(event.key) || event.ctrlKey || event.metaKey || event.altKey
      || event.target.closest("input, textarea, select, button, a, [contenteditable]:not([contenteditable='false'])")) return;
  }
  popover.hidden = true;
  hideStatusTooltip();
}

async function handlePreviewReviewClick(event) {
  const requirement = event.target.closest("[data-approval-target]");
  if (requirement) {
    await navigateApprovalRequirement(requirement.dataset.approvalTarget);
    return;
  }
  if (event.target.closest("#preview-review-toggle")) {
    elements["preview-review-popover"].hidden = !elements["preview-review-popover"].hidden;
    return;
  }
  if (event.target.closest("#preview-review-close")) {
    elements["preview-review-popover"].hidden = true;
    return;
  }
  const collapse = event.target.closest("[data-preview-file-collapse]");
  if (collapse) {
    const file = collapse.closest("[data-preview-file-path]");
    setPreviewFileCollapsed(file, !file.querySelector(".preview-file-body").hidden);
    return;
  }
  const copyPath = event.target.closest("[data-preview-copy-path]");
  if (copyPath) {
    await navigator.clipboard.writeText(copyPath.dataset.previewCopyPath);
    showToast("File path copied");
    return;
  }
  const linesToggle = event.target.closest("[data-preview-lines-toggle]");
  if (linesToggle) {
    const file = linesToggle.closest("[data-preview-file-path]");
    if (linesToggle.dataset.previewLinesExpanded === "true") collapseAllPreviewLines(file);
    else expandAllPreviewLines(file);
    return;
  }
  const expand = event.target.closest("[data-preview-context-direction]");
  if (!expand) return;
  const gap = expand.closest("[data-preview-context-gap]");
  const file = gap.closest("[data-preview-file-path]");
  const rows = [...gap.querySelector("template").content.children];
  const direction = expand.dataset.previewContextDirection;
  const selectedRows = direction === "all" ? rows : direction === "up" ? rows.slice(-PREVIEW_DIRECTIONAL_EXPAND_COUNT) : rows.slice(0, PREVIEW_DIRECTIONAL_EXPAND_COUNT);
  const fragment = document.createDocumentFragment();
  selectedRows.forEach((row) => fragment.appendChild(row));
  if (direction === "up") gap.after(fragment);
  else gap.before(fragment);
  updatePreviewContextGap(gap);
  setPreviewLinesExpanded(file, true);
}

function updatePreviewContextGap(gap) {
  const rows = [...gap.querySelector("template").content.children];
  if (!rows.length) {
    gap.remove();
    return;
  }
  const firstOld = rows[0].querySelector(".preview-diff-cell:first-child .preview-line-number")?.textContent || "0";
  const firstNew = rows[0].querySelector(".preview-diff-cell:last-child .preview-line-number")?.textContent || "0";
  gap.querySelector(":scope > code").textContent = `@@ -${firstOld},${rows.length} +${firstNew},${rows.length} @@`;
  const button = gap.querySelector("[data-preview-context-direction]");
  button.dataset.workbenchTooltip = `${button.getAttribute("aria-label")} (${rows.length} hidden lines)`;
}

function handlePreviewReviewChange(event) {
  const viewed = event.target.closest("[data-preview-viewed]");
  if (!viewed) return;
  const file = viewed.closest("[data-preview-file-path]");
  const control = viewed.closest(".preview-viewed");
  file.classList.toggle("viewed", viewed.checked);
  control.setAttribute("aria-label", viewed.checked ? "Viewed" : "Not Viewed");
  control.setAttribute("aria-pressed", String(viewed.checked));
  if (viewed.checked && !file.querySelector(".preview-file-body").hidden) setPreviewFileCollapsed(file, true);
}

function splitDiffLines(text) {
  const normalized = String(text || "").replace(/\r\n/g, "\n");
  return normalized ? normalized.split("\n") : [];
}

function diffTextLines(beforeText, afterText) {
  const before = splitDiffLines(beforeText);
  const after = splitDiffLines(afterText);
  const lengths = Array.from({ length: before.length + 1 }, () => Array(after.length + 1).fill(0));
  for (let beforeIndex = before.length - 1; beforeIndex >= 0; beforeIndex -= 1) {
    for (let afterIndex = after.length - 1; afterIndex >= 0; afterIndex -= 1) {
      lengths[beforeIndex][afterIndex] = before[beforeIndex] === after[afterIndex]
        ? lengths[beforeIndex + 1][afterIndex + 1] + 1
        : Math.max(lengths[beforeIndex + 1][afterIndex], lengths[beforeIndex][afterIndex + 1]);
    }
  }
  const lines = [];
  let beforeIndex = 0;
  let afterIndex = 0;
  while (beforeIndex < before.length && afterIndex < after.length) {
    if (before[beforeIndex] === after[afterIndex]) {
      lines.push({ type: "context", text: before[beforeIndex] });
      beforeIndex += 1;
      afterIndex += 1;
    }
    else if (lengths[beforeIndex + 1][afterIndex] >= lengths[beforeIndex][afterIndex + 1]) {
      lines.push({ type: "delete", text: before[beforeIndex] });
      beforeIndex += 1;
    }
    else {
      lines.push({ type: "add", text: after[afterIndex] });
      afterIndex += 1;
    }
  }
  while (beforeIndex < before.length) lines.push({ type: "delete", text: before[beforeIndex++] });
  while (afterIndex < after.length) lines.push({ type: "add", text: after[afterIndex++] });
  return lines;
}

function getUnsavedApprovalEditor() {
  const candidate = getActiveCandidate();
  const editor = elements["assessment-panel"].querySelector('[data-decision-field="proposedText"]');
  if (candidate && editor && editor.value !== getDecision(candidate).proposedText) return { candidate, editor };
  for (const [issueId, recheck] of recheckEditors) {
    if (!recheck.buffers.size) continue;
    const issue = getRuleIssues().find(item => item.id === issueId);
    if (issue) return { kind: "issue-wording", issue, candidateKey: recheck.buffers.keys().next().value };
  }
  return null;
}

function getCandidateMutationRuleIds(candidate) {
  const decision = getDecision(candidate);
  return [...(isPromotionAction(decision.action) ? [getEffectiveHostedRuleId(candidate)] : []), ...getAncillaryRetirementRules(decision).map((rule) => rule.id)];
}

function getPreviewReadiness() {
  const planCandidates = getPlanCandidates();
  const openRuleIssueCount = getProjectedCatalogIssues().length;
  const missingActionCount = planCandidates.filter((candidate) => !isActionableDecision(getDecision(candidate))).length;
  const missingResourceTypeCount = planCandidates.filter((candidate) => {
    const decision = getDecision(candidate);
    return canEditImplementationModels(candidate, decision.action) && decision.implementationModels.length === 0;
  }).length;
  const missingAssessmentCount = planCandidates.filter((candidate) => !getAssessment(candidate)).length;
  const missingRationaleCount = planCandidates.filter((candidate) => !getDecision(candidate).rationale.trim()).length;
  const missingRelationshipReviewCount = planCandidates.filter(candidate => getRelationshipReviewAttention(candidate)).length;
  const missingRationale = missingRationaleCount > 0;
  const unsavedRuleText = Boolean(getUnsavedApprovalEditor());
  const unsavedWorkingData = hasUnconfirmedWorkingEdits();
  const mutationRuleIds = planCandidates.flatMap(getCandidateMutationRuleIds);
  const mutationCount = mutationRuleIds.length;
  const conflictingMutationCount = mutationRuleIds.length - new Set(mutationRuleIds).size;
  const approvalIdentity = getValidatedCodeOwnerIdentity();
  let status = "ready";
  if (openRuleIssueCount) status = "blocked by rule issues";
  else if (planCandidates.length === 0) status = "no actions";
  else if (missingActionCount) status = "needs action";
  else if (missingResourceTypeCount) status = "needs resource type";
  else if (missingAssessmentCount) status = "needs assessment";
  else if (missingRationale) status = "needs rationale";
  else if (missingRelationshipReviewCount) status = "needs relationship review";
  else if (unsavedRuleText) status = "unsaved rule wording";
  else if (unsavedWorkingData) status = "unsaved working data";
  else if (mutationCount === 0) status = "no catalog mutations";
  else if (conflictingMutationCount) status = "conflicting mutations";
  else if (!approvalIdentity) status = "needs verified CODEOWNER";
  return {
    planCandidates,
    openRuleIssueCount,
    approvalIdentity,
    missingActionCount,
    missingResourceTypeCount,
    missingAssessmentCount,
    missingRationaleCount,
    missingRelationshipReviewCount,
    unsavedRuleText,
    unsavedWorkingData,
    mutationCount,
    conflictingMutationCount,
    status,
    ready: openRuleIssueCount === 0 && planCandidates.length > 0 && missingActionCount === 0 && missingResourceTypeCount === 0 && missingAssessmentCount === 0 && !missingRationale && !missingRelationshipReviewCount && !unsavedRuleText && !unsavedWorkingData && mutationCount > 0 && conflictingMutationCount === 0 && Boolean(approvalIdentity)
  };
}

function getApprovalRequirements(readiness) {
  const hasPlan = readiness.planCandidates.length > 0;
  const missingAssessment = hasPlan && readiness.missingAssessmentCount > 0;
  const metadata = globalThis.__HOSTED_RULE_WORKBENCH__?.maintainerIdentity;
  const identityReason = metadata?.login && metadata.isCodeOwner === false
    ? "This account is not a CODEOWNER for this repository."
    : "GitHub identity or CODEOWNERS authorization could not be verified. Check GitHub authentication and relaunch Workbench.";
  return [
    { id: "rule-issues", label: "Projected catalog issues", value: readiness.openRuleIssueCount ? `${readiness.openRuleIssueCount} blocking` : "None blocking", status: readiness.openRuleIssueCount ? "pending" : "passed" },
    { id: "plan-actions", label: "Plan actions", value: hasPlan ? `${readiness.planCandidates.length} selected` : "None selected", status: hasPlan ? "passed" : "pending" },
    { id: "rule-actions", label: "Rule actions", value: readiness.missingActionCount ? `${readiness.missingActionCount} missing` : hasPlan ? "Complete" : "None selected", status: hasPlan && !readiness.missingActionCount ? "passed" : "pending" },
    { id: "resource-types", label: "Resource types", value: hasPlan ? readiness.missingResourceTypeCount ? `${readiness.missingResourceTypeCount} missing` : "Complete" : "None selected", status: hasPlan && !readiness.missingResourceTypeCount ? "passed" : "pending" },
    { id: "assessments", label: "Rebuild assessments", value: missingAssessment ? "Not available" : hasPlan ? "Available" : "Not required", status: missingAssessment ? "failed" : "passed", description: missingAssessment ? "Required rebuild assessment evidence is missing or invalid. Close Workbench, relaunch with -Rebuild, then reload this page." : "" },
    { id: "rationales", label: "Decision rationales", value: hasPlan ? readiness.missingRationaleCount ? `${readiness.missingRationaleCount} missing` : "Complete" : "None selected", status: hasPlan && !readiness.missingRationaleCount ? "passed" : "pending" },
    { id: "wording", label: "Rule wording", value: readiness.unsavedRuleText ? "Unsaved changes" : "Saved", status: readiness.unsavedRuleText ? "pending" : "passed" },
    { id: "relationships", label: "Rule relationships", value: readiness.missingRelationshipReviewCount ? `${readiness.missingRelationshipReviewCount} pending` : "Complete", status: readiness.missingRelationshipReviewCount ? "pending" : "passed" },
    { id: "mutations", label: "Catalog mutations", value: readiness.mutationCount ? formatCountLabel(readiness.mutationCount, "mutation") : "None", status: readiness.mutationCount ? "passed" : "pending" },
    { id: "targets", label: "Mutation targets", value: hasPlan ? readiness.conflictingMutationCount ? `${readiness.conflictingMutationCount} conflicting` : "Unique" : "None selected", status: hasPlan && !readiness.conflictingMutationCount ? "passed" : "pending" },
    { id: "identity", label: "GitHub identity", value: readiness.approvalIdentity?.login || metadata?.login || "Unavailable", status: readiness.approvalIdentity ? "passed" : "failed", description: readiness.approvalIdentity ? "" : identityReason }
  ].sort((first, second) => first.id === "identity" ? 1 : second.id === "identity" ? -1 : first.label.localeCompare(second.label, "en", { sensitivity: "base" }));
}

function renderApprovalRequirements(readiness) {
  elements["approval-requirements"].innerHTML = `<strong class="approval-requirements-title">Approval Requirements</strong>${getApprovalRequirements(readiness).map((requirement) => {
    const pending = requirement.status === "pending";
    const failed = requirement.status === "failed";
    const tag = pending ? "button" : "div";
    const descriptionId = `approval-${requirement.id}-description`;
    const attributes = pending
      ? `type="button" data-approval-target="${requirement.id}" aria-label="${escapeHtml(`${requirement.label}: ${requirement.value}. Go to correction`)}"`
      : failed ? `tabindex="0" role="group" aria-label="${escapeHtml(`${requirement.label}: ${requirement.value}`)}" aria-describedby="${descriptionId}" data-workbench-tooltip="${escapeHtml(requirement.description)}"` : "";
    return `<${tag} class="approval-requirement ${requirement.status}${pending ? " clickable" : ""}" data-approval-requirement="${requirement.id}" ${attributes}>
      ${icon(pending ? "warning" : failed ? "error" : "pass")}
      <span>${escapeHtml(requirement.label)}</span>
      <strong>${escapeHtml(requirement.value)}</strong>
      ${failed ? `<span id="${descriptionId}" hidden>${escapeHtml(requirement.description)}</span>` : ""}
    </${tag}>`;
  }).join("")}`;
}

function getApprovalRepairTarget(requirementId, readiness = getPreviewReadiness()) {
  if (requirementId === "rule-issues") {
    const open = getProjectedCatalogIssues();
    const filters = [...new Set([state.ruleIssueFilter, ...RULE_ISSUE_FILTERS.map((filter) => filter.key)])];
    for (const filter of filters) {
      const issue = open.find(item => getRuleIssueFilterKey(item) === filter);
      if (issue) return { kind: "issue", issue, filter };
    }
    return null;
  }
  if (requirementId === "wording") {
    const unsaved = getUnsavedApprovalEditor();
    return unsaved ? { kind: "wording", ...unsaved } : null;
  }
  if (["assessments", "identity"].includes(requirementId)) return null;
  if (requirementId === "plan-actions" || !readiness.planCandidates.length) return { kind: "sources" };
  const candidates = sortPlanCandidates(readiness.planCandidates, state.planSort);
  const predicates = {
    "rule-actions": (candidate) => !isActionableDecision(getDecision(candidate)),
    "resource-types": (candidate) => getPlanReadiness(candidate).resourceTypeRequired,
    rationales: (candidate) => !getDecision(candidate).rationale.trim(),
    relationships: candidate => Boolean(getRelationshipReviewAttention(candidate)),
    mutations: (candidate) => getCandidateMutationRuleIds(candidate).length === 0
  };
  let candidate;
  if (requirementId === "targets") {
    const counts = new Map();
    candidates.flatMap(getCandidateMutationRuleIds).forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
    candidate = candidates.find((item) => getCandidateMutationRuleIds(item).some((id) => counts.get(id) > 1));
  } else if (predicates[requirementId]) {
    candidate = candidates.find(predicates[requirementId]);
  }
  if (!candidate) return null;
  const selector = requirementId === "resource-types" ? "[data-implementation-model]:not(:disabled)"
    : requirementId === "rationales" ? '[data-decision-field="rationale"]'
      : requirementId === "relationships" ? getRelationshipReviewAttention(candidate).target
      : ".action-options input:not(:disabled)";
  return { kind: "candidate", candidate, selector };
}

function scrollApprovalTargetIntoView(target, scroller, center = false) {
  if (!target || !scroller) return;
  const bounds = scroller.getBoundingClientRect();
  const item = target.getBoundingClientRect();
  let top = scroller.scrollTop;
  if (center) top += item.top - bounds.top - Math.max(0, (scroller.clientHeight - item.height) / 2);
  else if (item.top < bounds.top) top += item.top - bounds.top;
  else if (item.bottom > bounds.bottom) top += item.bottom - bounds.bottom;
  else return;
  scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
}

async function navigateApprovalRequirement(requirementId) {
  const readiness = getPreviewReadiness();
  const requirement = getApprovalRequirements(readiness).find((item) => item.id === requirementId);
  if (requirement?.status !== "pending") return null;
  if (getUnsavedApprovalEditor() && requirementId !== "wording") {
    showToast("Save or reset the current rule wording before navigating to another correction.", true);
    return null;
  }
  const target = getApprovalRepairTarget(requirementId, readiness);
  if (!target) {
    showToast("That requirement no longer needs a correction.");
    return null;
  }
  elements["preview-review-popover"].hidden = true;
  hideStatusTooltip();
  if (target.kind === "issue" || target.kind === "issue-wording") {
    state.queries["rule-issues"] = "";
    state.ruleIssueFilter = getRuleIssueFilterKey(target.issue);
    state.activeRuleIssueKey = target.issue.id;
    if (target.kind === "issue-wording") {
      const editor = recheckEditors.get(target.issue.id);
      const candidate = state.candidates.find(item => item.key === target.candidateKey);
      editor.view = "wording";
      editor.ruleId = getEffectiveHostedRuleId(candidate);
      editor.candidateKey = candidate.key;
    }
    switchView("catalog");
    setWorkspaceTab("rule-issues");
    const row = elements["rule-issues-list"].querySelector(`[data-rule-issue-key="${CSS.escape(target.issue.id)}"]`);
    scrollApprovalTargetIntoView(row, elements["rule-issues-list"], true);
    (target.kind === "issue-wording" ? elements["rule-issues-detail"].querySelector("[data-recheck-wording]") : row)?.focus({ preventScroll: true });
    return target;
  }
  if (target.kind === "sources") {
    state.queries["candidate-sources"] = "";
    setWorkspaceTab("candidate-sources");
    switchView("catalog");
    showCandidatePane("candidates");
    candidateHierarchicalView?.refresh();
    elements["search-input"].focus({ preventScroll: true });
    return target;
  }
  if (target.kind === "wording") {
    const value = target.editor.value;
    const selection = [target.editor.selectionStart, target.editor.selectionEnd, target.editor.selectionDirection];
    setWorkspaceTab("candidate-sources");
    switchView("catalog");
    showCandidatePane("details");
    const editor = elements["assessment-panel"].querySelector(`[data-proposed-candidate-key="${CSS.escape(target.candidate.key)}"]`);
    if (editor) {
      editor.value = value;
      scrollCandidateDetailTargetIntoView(editor);
      editor.focus({ preventScroll: true });
      editor.setSelectionRange(...selection);
    }
    return target;
  }
  state.queries["candidate-sources"] = "";
  setWorkspaceTab("candidate-sources");
  selectCandidate(target.candidate.key, "plan");
  switchView("catalog");
  showCandidatePane("details");
  candidateHierarchicalView?.refresh();
  revealCandidateInTree(target.candidate.key);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (state.currentView === "catalog" && state.workspaceTab === "candidate-sources" && state.activeKey === target.candidate.key) {
    focusCandidateAttention({ target: target.selector, label: requirement.label });
  }
  return target;
}

function renderCounts() {
  const planCount = getPlanRows().length;
  workbenchStatusBar.update("eligible", { text: formatNumber(state.candidates.length) });
  workbenchStatusBar.update("plan", { text: formatNumber(planCount) });
  elements["plan-activity-count"].textContent = planCount > 999 ? "999+" : formatNumber(planCount);
  elements["plan-activity-count"].hidden = planCount === 0;
  const openRuleIssueCount = getOpenRuleIssues().length;
  elements["rule-issues-tab-count"].textContent = formatNumber(openRuleIssueCount);
  elements["rule-issues-tab-count"].hidden = openRuleIssueCount === 0;
  const planLabel = `Promotion Plan (${formatNumber(planCount)})`;
  setWorkbenchTooltip(elements["promotion-plan-stage"], `Open promotion plan (${formatNumber(planCount)})`);
  elements["promotion-plan-stage"].setAttribute("aria-label", planLabel);
}

function formatCountLabel(count, singular) {
  return `${formatNumber(count)} ${count === 1 ? singular : `${singular}s`}`;
}

function getPlanCandidates() {
  return state.assessedCandidates.filter((candidate) => getDecision(candidate).inPlan);
}

function getCapacityReports() {
  return state.bundle.guidanceCapacity.reports;
}

function getActiveCandidate() {
  return state.assessedCandidates.find((candidate) => candidate.key === state.activeKey) || null;
}

function getActiveProtectedRule() {
  return state.protectedRules.find((rule) => rule.id === state.activeProtectedRuleId) || null;
}

function syncCandidateTreeRows() {
  elements["candidate-list"].querySelectorAll("[data-candidate-key]").forEach((row) => {
    const key = row.dataset.candidateKey;
    const candidate = state.candidates.find((item) => item.key === key);
    const inPlan = candidate && getDecision(candidate).inPlan;
    const active = key === state.activeKey;
    row.classList.toggle("active", active);
    if (active) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
    row.classList.toggle("in-plan", inPlan);
    const decoration = candidate ? getCandidateDecoration(candidate) : null;
    row.classList.toggle("candidate-decoration-ready", decoration?.status === "ready");
    row.classList.toggle("candidate-decoration-needs-input", decoration?.status === "needs-input");
    const decorationIcon = row.querySelector(".candidate-decoration-icon");
    const decorationDescription = row.querySelector(".candidate-decoration-description");
    if (decorationIcon) {
      decorationIcon.toggleAttribute("hidden", !decoration);
      setWorkbenchTooltip(decorationIcon, decoration?.description || "");
    }
    if (decorationDescription) decorationDescription.textContent = decoration?.description || "";
    const checkbox = row.querySelector("[data-decision-key]");
    if (checkbox) {
      const planSelectable = canSelectCandidateForPlan(candidate, getDecision(candidate));
      checkbox.checked = inPlan;
      checkbox.disabled = !planSelectable;
      checkbox.classList.toggle("candidate-plan-unavailable", !planSelectable);
      checkbox.toggleAttribute("aria-hidden", !planSelectable);
      checkbox.tabIndex = planSelectable ? 0 : -1;
      setWorkbenchTooltip(checkbox, planSelectable ? inPlan ? "Remove candidate from promotion plan" : "Add candidate to promotion plan" : "No change is recommended");
      checkbox.setAttribute("aria-label", planSelectable
        ? `${inPlan ? "Remove" : "Add"} ${getEffectiveHostedRuleId(candidate)} ${inPlan ? "from" : "to"} promotion plan`
        : `${getEffectiveHostedRuleId(candidate)} has no recommended change`);
    }
    const candidateId = row.querySelector(".candidate-tree-copy strong");
    if (candidateId) candidateId.textContent = getEffectiveHostedRuleId(candidate);
    const assessment = candidate && getAssessment(candidate, getDecision(candidate));
    const token = row.querySelector(".tree-cost");
    if (token) token.textContent = assessment ? formatCandidateTokenValue(candidate, assessment) : "—";
    const impact = row.querySelector(".tree-impact");
    if (impact) impact.textContent = assessment ? calculateImpact(assessment.factors) : "—";
    const recommendation = row.querySelector(".recommendation-badge, .candidate-tree-summary > .status-badge.warning");
    if (recommendation) recommendation.outerHTML = renderAssessmentRecommendation(assessment, false);
  });
  syncCandidateTreeAggregates();
}

function syncCandidateTreeAggregates() {
  if (!candidateHierarchicalView) return;
  candidateHierarchicalView.model.nodes.filter((node) => node.data?.candidates).forEach((node) => {
    const candidates = node.data.candidates;
    const decoration = getCandidateAggregateDecoration(candidates);
    node.data.decoration = decoration;
    document.querySelectorAll(`[data-node-id="${CSS.escape(node.id)}"]`).forEach((row) => {
      row.classList.toggle("candidate-aggregate-ready", decoration?.status === "ready");
      row.classList.toggle("candidate-aggregate-needs-input", decoration?.status === "needs-input");
      if (decoration) row.dataset.selectionStatus = decoration.status;
      else delete row.dataset.selectionStatus;
      const decorationIcon = row.querySelector(".candidate-parent-decoration-icon");
      const countBadge = row.querySelector(".count-badge");
      const decorationDescription = row.querySelector(".candidate-decoration-description");
      if (decorationIcon) decorationIcon.toggleAttribute("hidden", !decoration);
      if (countBadge) setWorkbenchTooltip(countBadge, decoration?.description || "");
      if (decorationDescription) decorationDescription.textContent = decoration?.description || "";
    });
  });
}

function selectCandidate(key, rationaleReturnView = null) {
  state.activeKey = key;
  state.activeProtectedRuleId = null;
  state.rationaleReturnView = rationaleReturnView;
  setRuleAssistanceCandidate(getActiveCandidate(), "candidate-sources");
  renderAssessment();
  syncCandidateTreeRows();
  refreshPresentation();
}

function selectProtectedRule(id) {
  state.activeKey = null;
  state.activeProtectedRuleId = id;
  setRuleAssistanceCandidate(null);
  candidateHierarchicalView?.refresh();
  renderAssessment();
  refreshPresentation();
}

function showCandidatePane(pane) {
  const activePane = pane === "details" ? "details" : "candidates";
  state.candidatePane = activePane;
  const detailsActive = activePane === "details";
  elements["candidate-panel"].hidden = detailsActive;
  elements["assessment-panel"].hidden = !detailsActive;
  document.querySelectorAll("[data-candidate-pane]").forEach((button) => {
    const active = button.dataset.candidatePane === activePane;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  if (!detailsActive) candidateHierarchicalView?.refreshLayout();
  syncRuleAssistanceVisibility();
}

function updateFilter(value) {
  const previousCatalogStatusFilter = state.workspaceTab === "candidate-sources" ? getCandidateCatalogStatusFilter() : null;
  state.queries[state.workspaceTab] = value;
  if (state.workspaceTab === "candidate-sources") {
    if (previousCatalogStatusFilter !== getCandidateCatalogStatusFilter()) candidateHierarchicalView?.setInput(state.candidates);
    renderBulkActions();
    navigateCandidateSearch();
  }
  else if (state.workspaceTab === "assessment-results") {
    state.assessmentActiveKey = null;
    renderAssessmentResults();
  }
  else renderRuleIssues();
  refreshPresentation();
}

function handleStatusNavigation(event) {
  const control = event.target.closest("[data-status-navigation]");
  if (!control) return;
  const destination = control.dataset.statusNavigation;
  if (["eligible", "mapped", "unmapped"].includes(destination)) {
    switchView("catalog");
    setWorkspaceTab("candidate-sources");
    showCandidatePane("candidates");
    const query = destination === "eligible" ? "" : `status:${destination}`;
    elements["search-input"].value = query;
    updateFilter(query);
    return;
  }
  if (destination === "excluded") {
    switchView("catalog");
    setWorkspaceTab("assessment-results");
    showAssessmentPane("assessments");
    elements["search-input"].value = "";
    updateFilter("");
    return;
  }
  if (destination === "issues") {
    switchView("catalog");
    setWorkspaceTab("rule-issues");
    return;
  }
  if (destination === "validation-issues") {
    const problems = getValidationProblems();
    const problem = problems.find((item) => item.kind === "error") || problems[0];
    if (!problem) return;
    switchView("catalog");
    setWorkspaceTab("candidate-sources");
    selectCandidate(problem.candidateKey);
    showCandidatePane("details");
    focusCandidateAttention(getPlanReadiness(getActiveCandidate()).attention);
    return;
  }
  if (destination === "plan" || destination === "capacity") {
    switchView("plan");
    if (destination === "capacity") requestAnimationFrame(() => elements["capacity-panel"].focus({ preventScroll: true }));
    return;
  }
  if (destination === "preview") switchView("preview");
}

function selectAssessmentResult(key) {
  if (state.assessmentActiveKey !== key) state.assessmentOverrideEditingKey = null;
  state.assessmentActiveKey = key;
  setRuleAssistanceCandidate(state.assessedCandidates.find(candidate => candidate.key === key) || null, "assessment-results");
  syncAssessmentResultRows();
  renderAssessmentResultDetail();
  refreshPresentation();
}

function openAssessmentOverride(key) {
  state.assessmentOverrideEditingKey = null;
  selectAssessmentResult(key);
  showAssessmentPane("details");
}

function syncAssessmentResultRows() {
  elements["assessment-results-list"].querySelectorAll("[data-assessment-key]").forEach((row) => {
    const active = row.dataset.assessmentKey === state.assessmentActiveKey;
    row.classList.toggle("active", active);
    if (active) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  });
}

function showAssessmentPane(pane) {
  const activePane = pane === "details" ? "details" : "assessments";
  if (activePane === "assessments" && state.assessmentPane === "details") {
    state.assessmentOverrideEditingKey = null;
    state.assessmentActiveKey = null;
    syncAssessmentResultRows();
    renderAssessmentResultDetail();
  }
  state.assessmentPane = activePane;
  const detailsActive = activePane === "details";
  elements["assessment-results-list"].closest(".candidate-panel").hidden = detailsActive;
  elements["assessment-results-detail"].hidden = !detailsActive;
  document.querySelectorAll("[data-assessment-pane]").forEach((button) => {
    const active = button.dataset.assessmentPane === activePane;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  if (!detailsActive) assessmentHierarchicalView?.refreshLayout();
  syncRuleAssistanceVisibility();
}

function setWorkspaceTab(tab) {
  if (!["candidate-sources", "assessment-results", "rule-issues"].includes(tab)) return;
  const key = tab === "candidate-sources" ? state.activeKey : tab === "assessment-results" ? state.assessmentActiveKey : null;
  const protectedTarget = tab === "candidate-sources" && Boolean(state.activeProtectedRuleId);
  dismissNotification();
  state.workspaceTab = tab;
  document.querySelectorAll("[data-workspace-tab]").forEach((button) => {
    const active = button.dataset.workspaceTab === tab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  elements["candidate-sources-panel"].classList.toggle("active", tab === "candidate-sources");
  elements["candidate-sources-panel"].hidden = tab !== "candidate-sources";
  elements["assessment-results-panel"].classList.toggle("active", tab === "assessment-results");
  elements["assessment-results-panel"].hidden = tab !== "assessment-results";
  elements["rule-issues-panel"].classList.toggle("active", tab === "rule-issues");
  elements["rule-issues-panel"].hidden = tab !== "rule-issues";
  elements["search-input"].value = state.queries[tab];
  elements["search-input"].placeholder = tab === "candidate-sources"
    ? "Search sources, categories, or rules"
    : tab === "assessment-results"
      ? "Search excluded assessment results"
      : "Search rule issues";
  elements["search-input"].setAttribute("aria-label", elements["search-input"].placeholder);
  if (tab === "rule-issues") renderRuleIssues();
  else {
    setRuleAssistanceCandidate(!protectedTarget && key ? state.assessedCandidates.find(candidate => candidate.key === key) || null : null);
    if (tab === "candidate-sources") candidateHierarchicalView?.refreshLayout();
    else assessmentHierarchicalView?.refreshLayout();
  }
  refreshPresentation();
}

function handleTreeSelection(event) {
  const candidateCheckbox = event.target.closest("[data-decision-key]");
  if (!candidateCheckbox) return;
  const candidate = state.candidates.find((item) => item.key === candidateCheckbox.dataset.decisionKey);
  if (!candidate) return;
  if (!canSelectCandidateForPlan(candidate, getDecision(candidate))) {
    candidateCheckbox.checked = false;
    return;
  }
  if (candidateCheckbox.checked) {
    updateDecision(candidate, { inPlan: true });
    selectCandidate(candidate.key);
  } else {
    removePlanMembership(candidate);
  }
}

function switchView(view) {
  dismissNotification();
  if (view !== "preview") elements["preview-review-popover"].hidden = true;
  state.currentView = view;
  document.querySelectorAll("[data-view]").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  document.querySelectorAll("[data-view-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.viewPanel === view));
  if (view === "plan") {
    renderPlan();
    renderCapacity();
  }
  if (view === "preview") renderPreview();
  refreshPresentation();
}

function buildApprovedRules() {
  const identity = getValidatedCodeOwnerIdentity();
  if (!identity) return null;
  return {
    $schema: "approved-rules-v4.schema.json",
    schemaVersion: APPROVED_RULES_SCHEMA_VERSION,
    kind: "hosted-approved-rules",
    catalogContentSha256: state.bundle.catalog.contentSha256,
    approvedAt: toUtcTimestamp(state.session.updatedAt),
    approvedBy: {
      type: "github-authenticated",
      id: identity.login,
      displayName: identity.login
    },
    mutations: getPlanCandidates().flatMap(buildApprovedMutations)
  };
}

async function approveAndExport() {
  let config;
  try {
    config = await loadWorkbenchRuntimeConfig();
  } catch (error) {
    showToast(error.message, true);
    return;
  }
  const readiness = getPreviewReadiness();
  if (!readiness.ready) {
    showToast("Complete the approval requirements before exporting.", true);
    return;
  }
  elements["approve-export-button"].disabled = true;
  try {
    const reviewedCandidates = readiness.planCandidates.filter(candidate => getRelationshipReviewState(candidate).review);
    if (reviewedCandidates.length) {
      const runtime = config.relationshipReview;
      const subject = reviewedCandidates[0];
      const snapshot = getRelationshipReviewSnapshot(subject);
      const request = { schemaVersion: 1, authoritySha256: runtime?.authoritySha256, sourceFiles: state.bundle.sourceFiles,
        proposals: getRelationshipReviewProposals(subject).map(({ proposedText, ...proposal }) => ({ ...proposal, proposedTextBase64: encodeBase64Utf8(proposedText) })),
        receipts: reviewedCandidates.map(candidate => ({ candidateKey: candidate.key, requestId: getRelationshipReviewState(candidate).review.result.requestId })) };
      const response = await fetch("/verify-relationship-reviews", { method: "POST", headers: { "Content-Type": "application/json", "X-Workbench-Operation-Token": config.operationToken }, body: JSON.stringify({ payloadBase64: encodeBase64Utf8(JSON.stringify(request)) }) });
      const verification = await response.json();
      if (!response.ok || verification.valid !== true || getRelationshipReviewSnapshot(subject) !== snapshot) {
        reviewedCandidates.forEach(candidate => { state.session.relationshipReviews[candidate.key].status = "stale"; });
        if (getActiveCandidate()) syncRelationshipReviewControls(getActiveCandidate());
        renderDecisionOutputs();
        showToast("The relationship review is no longer valid. Run a fresh check before exporting.", true);
        return;
      }
    }
    if (!getPreviewReadiness().ready) {
      showToast("The draft changed. Review the approval requirements before exporting.", true);
      return;
    }
    const approvedRules = buildApprovedRules();
    if (!approvedRules) {
      showToast("A verified CODEOWNER identity is required before exporting.", true);
      return;
    }
    downloadJson(JSON.stringify(approvedRules, null, 2) + "\n", `hosted-approved-rules-${approvedRules.approvedAt.replace(/[:.]/g, "-")}.json`);
    showToast("Approved rules exported");
  } catch {
    showToast("Approved rules could not be exported.", true);
  } finally {
    renderPreview();
  }
}

function downloadJson(content, filename) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function openDatabase() {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("sessions")) database.createObjectStore("sessions", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return databasePromise;
}

async function readBrowserSession(id) {
  if (typeof indexedDB.databases !== "function") throw new Error("This browser cannot inspect existing recovery data without creating a database.");
  if (!(await indexedDB.databases()).some(database => database.name === DATABASE_NAME)) return null;
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction("sessions", "readonly").objectStore("sessions").get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function readSession() {
  return sessionFromSql(await requestWorkingData("load-workbench"));
}

function sessionFromSql(working) {
  if (!working?.display || !Array.isArray(working.decisions) || !Array.isArray(working.conversations)
    || !Array.isArray(working.originalBaselines) || !Array.isArray(working.relationshipChecks)
    || !Array.isArray(working.applicabilityOverrides) || !Array.isArray(working.bulkOperations)) {
    throw new Error("The saved SQL working data is incomplete. No browser work was replaced.");
  }
  const session = createSession("current", working.display);
  session.createdAt = working.createdAt;
  session.approverName = working.approverName;
  for (const { candidateKey, revision, ...decision } of working.decisions) {
    if (!Number.isSafeInteger(revision) || typeof decision.hasSavedEdits !== "boolean") {
      throw new Error("The saved SQL decision revision is invalid.");
    }
    if (decision.hasSavedEdits) session.decisions[candidateKey] = decision;
  }
  for (const { candidateKey, ...baseline } of working.originalBaselines) session.ruleBaselines[candidateKey] = baseline;
  for (const { candidateKey, override } of working.applicabilityOverrides) {
    if (override) {
      const { revision, ...saved } = override;
      session.applicabilityOverrides[candidateKey] = saved;
    }
  }
  session.bulkOperations = structuredClone(working.bulkOperations);
  for (const { candidateKey, status, failureCode, accepted } of working.relationshipChecks) {
    if (!status) continue;
    const failure = failureCode ? getRelationshipReviewClientFailure(failureCode) : null;
    const review = {
      status: ["failed", "interrupted"].includes(status) ? "failed" : status === "checking" ? "stale" : status,
      checkedAt: accepted?.checkedAt || working.createdAt,
      ...(failure ? { failure } : {})
    };
    if (accepted) {
      const decision = working.decisions.find(item => item.candidateKey === candidateKey);
      review.checkedWording = accepted.proposedText;
      const snapshot = {
        authoritySha256: accepted.authoritySha256, candidateKey, sourceFiles: working.display.sourceFiles,
        catalog: working.display.catalog, sourceHash: accepted.sourceHash, proposedText: accepted.proposedText
      };
      review.snapshot = JSON.stringify(snapshot);
      review.result = {
        schemaVersion: 1, candidateKey, requestId: accepted.requestId, authoritySha256: accepted.authoritySha256,
        snapshotKey: accepted.snapshotKey, inputSha256: accepted.inputSha256,
        changedRuleIds: [decision.proposedHostedRuleId], removedRuleIds: [],
        effectiveRuleIds: [...new Set(accepted.comparisonRules.map(rule => rule.id))],
        comparisonRules: accepted.comparisonRules.map(({ id, text }) => ({ id, text })),
        findings: accepted.findings, elapsedMilliseconds: accepted.elapsedMilliseconds,
        model: accepted.model, reasoningEffort: accepted.reasoningEffort
      };
      if (accepted.validationState !== "backend-validated" && review.status === "current") review.status = "stale";
    }
    session.relationshipReviews[candidateKey] = review;
  }
  session.updatedAt = [working.createdAt, ...working.decisions.map(decision => decision.updatedAt)].sort().at(-1);
  return normalizeSessionTimestamps(session);
}

function sqlDecisionFields(decision) {
  return {
    action: decision.action, rationale: decision.rationale, inPlan: decision.inPlan,
    planMembershipSource: decision.planMembershipSource, bulkOperationId: decision.bulkOperationId,
    retireHostedRuleIds: [...decision.retireHostedRuleIds].sort(), implementationModels: [...decision.implementationModels].sort()
  };
}

function hasUnconfirmedWorkingEdits() {
  if (!sqlWorkingData) return false;
  if (pendingWorkingWrites || workingSaveOutcomeUnknown) return true;
  const confirmed = sessionFromSql(sqlWorkingData);
  const keys = new Set([...Object.keys(confirmed.decisions), ...Object.keys(state.session.decisions)]);
  for (const key of keys) {
    const current = state.session.decisions[key];
    const saved = confirmed.decisions[key];
    if (!current || !saved || current.sourceHash !== saved.sourceHash || current.proposedText !== saved.proposedText
      || JSON.stringify(sqlDecisionFields(current)) !== JSON.stringify(sqlDecisionFields(saved))) return true;
  }
  return JSON.stringify(state.session.applicabilityOverrides) !== JSON.stringify(confirmed.applicabilityOverrides);
}

function workingChangeArguments(change, session) {
  const { operation, candidateKeys, ...args } = change;
  const revision = key => {
    const saved = sqlWorkingData?.decisions.find(decision => decision.candidateKey === key);
    if (!saved) throw new Error("The candidate has no confirmed SQL revision. Reload saved work before retrying.");
    return saved.revision;
  };
  if (candidateKeys && ["save-decisions", "save-resolution", "save-bulk", "undo-plan"].includes(operation)) args.entries = candidateKeys.map(candidateKey => ({
    candidateKey, expectedRevision: revision(candidateKey),
    ...(operation === "undo-plan" ? {} : {
      decision: sqlDecisionFields(session.decisions[candidateKey]),
      ...(operation === "save-resolution" ? { proposedText: session.decisions[candidateKey].proposedText } : {})
    })
  }));
  if (["save-wording", "restore", "reset"].includes(operation)) args.expectedRevision = revision(args.candidateKey);
  if (["save-override", "remove-override"].includes(operation)) {
    args.expectedDecisionRevision = revision(args.candidateKey);
    args.expectedOverrideRevision = sqlWorkingData.applicabilityOverrides.find(entry => entry.candidateKey === args.candidateKey)?.override?.revision ?? null;
  }
  return args;
}

function mergeConfirmedSession(confirmed, opening, current) {
  const merged = structuredClone(current);
  for (const domain of ["decisions", "ruleBaselines", "applicabilityOverrides", "relationshipReviews"]) {
    const keys = new Set([...Object.keys(opening[domain]), ...Object.keys(confirmed[domain])]);
    for (const key of keys) {
      if (JSON.stringify(current[domain][key]) !== JSON.stringify(opening[domain][key])) continue;
      if (Object.hasOwn(confirmed[domain], key)) merged[domain][key] = structuredClone(confirmed[domain][key]);
      else delete merged[domain][key];
    }
  }
  if (JSON.stringify(current.bulkOperations) === JSON.stringify(opening.bulkOperations)) merged.bulkOperations = confirmed.bulkOperations;
  merged.updatedAt = confirmed.updatedAt;
  return merged;
}

function persistSession(session, beforeWrite, change) {
  if (!session || !change?.operation) throw new Error("Saving requires an explicit named SQL operation.");
  const snapshot = normalizeSessionTimestamps(session);
  const opening = structuredClone(state.session);
  pendingWorkingWrites += 1;
  const writeSnapshot = async () => {
    if (workingSaveOutcomeUnknown) throw new Error("The previous save outcome is unknown. Reload saved state before retrying.");
    beforeWrite?.();
    let response;
    try {
      response = await requestWorkingData(change.operation, workingChangeArguments(change, snapshot));
    } catch (error) {
      if (error.code === "unknown-outcome" || !error.code) workingSaveOutcomeUnknown = true;
      throw error;
    }
    let confirmed;
    try { confirmed = sessionFromSql(response.working); }
    catch (error) {
      workingSaveOutcomeUnknown = true;
      throw error;
    }
    sqlWorkingData = response.working;
    Object.assign(session, mergeConfirmedSession(confirmed, opening, state.session));
    confirmSavedChanges(confirmed.updatedAt);
  };
  persistencePromise = persistencePromise.then(writeSnapshot, writeSnapshot).finally(() => {
    pendingWorkingWrites -= 1;
    renderCapacity();
    renderPreview();
  });
  persistencePromise.catch((error) => {
    setSaveIndicator("Save failed", { kind: "error", icon: "error", tooltip: `Save Failed: ${error.message}` });
    showToast(`Work could not be confirmed as saved: ${error.message}`, true);
  });
  return persistencePromise;
}

function confirmSavedChanges(updatedAt = toUtcTimestamp()) {
  setSaveIndicator(`Saved ${formatTime(updatedAt)}`, { icon: "check-compact" });
}

function setSaveIndicator(text, { kind = "success", icon, tooltip = "Save Status" } = {}) {
  if (typeof icon !== "string" || !/^[a-z0-9-]+$/.test(icon)) throw new Error("Save indicator requires an explicit icon");
  workbenchStatusBar.update("save", { text, kind, icon, tooltip });
}

function renderFatalError(error) {
  setWorkbenchLoadState("failed");
  elements.workspace.classList.remove("icon-paint-pending");
  elements["candidate-list"].innerHTML = "";
  elements["assessment-panel"].innerHTML = `<div class="empty-state"><h2>Workbench Could Not Load</h2><p>${escapeHtml(error.message)}</p></div>`;
  if (error.code === "not-initialized") {
    const initialize = document.createElement("button");
    initialize.type = "button";
    initialize.className = "button primary clickable";
    initialize.textContent = "Initialize SQL Working Data";
    initialize.addEventListener("click", () => openWorkbenchDialog({
      name: "initialize-working-data", title: "Initialize SQL Working Data", iconMarkup: icon("warning"),
      warning: true, trigger: initialize,
      bodyHtml: "<p>This explicitly initializes SQL from the current assessment. Existing browser saves are copied transactionally and left intact. Conversations that exist only in another open page must be recovered from that page before it is reloaded.</p>",
      actions: [
        { label: "Cancel", variant: "" },
        { label: "Initialize", variant: "primary", iconMarkup: icon("save"), onConfirm: async () => {
          try {
            const session = await readBrowserSession("current");
            if (session) throw new Error("Existing browser work needs recovery from its originating page, including its conversations. Nothing was replaced. Keep that page open.");
            await requestWorkingData("initialize", {});
            await loadBundle();
          } catch (failure) { showToast(`Working data was not initialized: ${failure.message}`, true); }
        } }
      ]
    }));
    elements["assessment-panel"].querySelector(".empty-state").append(initialize);
  }
  showCandidatePane("details");
  setSaveIndicator("Bundle unavailable", { kind: "error", icon: "error", tooltip: "Bundle Unavailable" });
  showToast(error.message, true);
}

function dismissNotification() {
  clearTimeout(toastTimer);
  toastTimer = undefined;
  elements.toast.classList.remove("visible");
}

function showToast(message, error = false, emphasis = []) {
  dismissNotification();
  const content = elements["toast-message"];
  if (emphasis.length) content.innerHTML = renderRuleReferences(message, emphasis, "type-emphasis");
  else content.textContent = message;
  elements.toast.classList.toggle("error", error);
  elements.toast.setAttribute("role", error ? "alert" : "status");
  elements.toast.setAttribute("aria-live", error ? "assertive" : "polite");
  elements.toast.classList.add("visible");
  if (!error) toastTimer = setTimeout(dismissNotification, 8000);
}

function refreshPresentation() {
  syncRuleAssistanceVisibility();
  scheduleTruncationTooltips();
}

function scheduleTruncationTooltips() {
  cancelAnimationFrame(truncationTooltipFrame);
  truncationTooltipFrame = requestAnimationFrame(syncTruncationTooltips);
}

function syncTruncationTooltips() {
  document.querySelectorAll("[data-truncation-tooltip]").forEach((node) => {
    if (node.closest("[data-workbench-tooltip], [data-truncation-owner]")) {
      node.removeAttribute("data-truncation-tooltip");
      return;
    }
    const clipped = node.getClientRects().length > 0
      && (node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight);
    if (clipped) return;
    node.removeAttribute("data-truncation-tooltip");
  });
  document.querySelectorAll(".app-shell *, dialog[open] *").forEach((node) => {
    if (!node.getClientRects().length || !node.textContent.trim() || node.closest("[data-workbench-tooltip], [data-truncation-owner]")) return;
    if (getComputedStyle(node).textOverflow !== "ellipsis") return;
    if (node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight) return;
    if (!node.hasAttribute("data-truncation-tooltip")) node.setAttribute("data-truncation-tooltip", "");
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Number(value || 0));
}

function formatSignedNumber(value) {
  const number = Number(value || 0);
  return `${number > 0 ? "+" : ""}${formatNumber(number)}`;
}

function capitalize(value) {
  const text = String(value || "");
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

function formatTitleCase(value) {
  return String(value || "").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function formatRecommendation(value) {
  return value === "no-change" ? "No Change" : capitalize(value);
}

function formatCandidateLifecycle(value) {
  if (value === "added") return "New";
  if (value === "source-lifecycle-changed") return "Lifecycle Changed";
  return capitalize(value);
}

function formatHostedCategory(value) {
  const categories = {
    repository: "Repository",
    "review-classification-and-evidence": "Review classification & evidence",
    implementation: "Implementation",
    testing: "Testing",
    documentation: "Documentation"
  };
  return categories[value] || "Other";
}

function getUpstreamCategory(candidate) {
  return candidate.state === "changed" ? "Changed guidance (drift)" : "Current guidance";
}

function formatContractCategory(path) {
  return String(path).split("/").pop()
    .replace("-compliance-contract.instructions.md", "")
    .split("-")
    .map(capitalize)
    .join(" ");
}

function groupCandidatesByCategory(candidates) {
  return candidates.reduce((groups, candidate) => {
    (groups[candidate.category] ||= []).push(candidate);
    return groups;
  }, {});
}

function formatTime(value) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date(value));
}

function formatTimestamp(value) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
