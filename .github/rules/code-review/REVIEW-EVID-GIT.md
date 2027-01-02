Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-EVID-GIT-EOF` as the final marker.

<a name="review-evid-002"></a>

### REVIEW-EVID-002: Verify display artifacts before flagging formatting or encoding issues
- Rule: Terminal wrapping, diff truncation, and chat rendering artifacts must be verified against actual file content before being reported as Issues.
- Reviewer behavior: use file reads to confirm the content before flagging syntax, formatting, encoding, or line-break corruption.

<a name="review-evid-003"></a>

### REVIEW-EVID-003: Attribute policies to real sources
- Rule: Do not claim that a style or implementation rule is mandatory unless it is supported by a current contributor document, instruction file, skill, implementation pattern, or this contract.
- Reviewer behavior: avoid invented policy language such as "must" or "required" when the source only supports a preference.

<a name="review-evid-004"></a>

### REVIEW-EVID-004: Discover contributor-guidance paths before claiming absence
- Rule: Do not assume repo-level contributor guidance always lives at `CONTRIBUTING.md`.
- Rule: Check common workspace locations such as `CONTRIBUTING.md` and `contributing/README.md` before claiming contributor guidance is absent.
- Rule: When reviewing a `terraform-provider-azurerm` style workspace, treat `contributing/README.md` as repo-level contributor guidance when present.

<a name="review-evid-005"></a>

### REVIEW-EVID-005: Perform post-tool verification silently
- Rule: When tool output needs confirmation against current file content, diff context, or surrounding code, perform that verification silently.
- Rule: Do not narrate intermediate verification steps such as reading files, checking lines, confirming linter findings, or comparing tool output against workspace content.
- Rule: Reviews should present only the final evidence-backed conclusions, not the internal process used to reach them.

<a name="review-evid-006"></a>

### REVIEW-EVID-006: Every invocation is a fresh audit run
- Rule: Every invocation of a code review entry-point skill is a new audit run.
- Rule: Do not reuse prior git output, linter output, file classifications, or review conclusions from earlier turns in the conversation.
- Rule: A previous review in the conversation is not evidence for the current run.
- Rule: All review findings must be based on commands and file reads executed during the current invocation.
- Rule: If the required commands for the selected review type were not rerun in the current invocation, do not emit a normal review output.

<a name="review-evid-007"></a>

### REVIEW-EVID-007: Describe only current-run facts
- Rule: Do not compare the current review invocation to earlier invocations in user-visible output.
- Rule: Do not use comparative carry-over wording such as `still`, `again`, `reloaded`, `same as before`, `remains`, or `continues` when describing current-run evidence unless directly quoting user input or tool output.
- Rule: State current-run facts directly from the evidence gathered in the current invocation.

<a name="review-evid-008"></a>

### REVIEW-EVID-008: Do not reuse prior review body text
- Rule: Do not reuse, quote, paraphrase, or summarize a prior review body as the current review output, even when the reviewed change-set and findings are unchanged.
- Rule: Reconstruct the review body from current-run evidence and the current workflow template requirements for every invocation.

<a name="review-evid-009"></a>

### REVIEW-EVID-009: Do not use helper scripts for trivial deterministic checks
- Rule: For trivial deterministic facts that can be derived directly from the diff or file content, do not run ad hoc scripts, helper commands, or terminal calculations merely to prove them.
- Rule: Examples include string length checks, substring presence, obvious regex-shape checks, simple line counts, literal value comparisons, and other facts that can be reasoned from the reviewed content without external execution.
- Rule: Use direct file evidence and reviewer reasoning for those facts unless the user explicitly asks for executable validation.
- Reviewer behavior: do not create or run focused shell snippets, PowerShell expressions, WSL commands, or one-off scripts just to verify a trivial literal property during normal review flow.

<a name="review-evid-010"></a>

### REVIEW-EVID-010: Do not invent prerequisite or validation scripts
- Rule: Do not invent, assume, or execute repo-local prerequisite scripts, validation wrappers, or helper entrypoints unless they are explicitly named by the active entry-point skill, the shared contract, current workspace guidance, or the user.
- Rule: In review flow, a nonexistent or unstated script name such as a made-up `validate-*.ps1` helper is not valid evidence gathering.
- Reviewer behavior: if a needed validation path is not explicitly provided by the entry-point skill or workspace guidance, use the approved direct evidence paths instead of creating or invoking a guessed script.

<a name="review-evid-011"></a>

### REVIEW-EVID-011: Verify required guidance before use
- Rule: Marker checks apply only to toolkit files. Follow the provider checkout's own instructions, including applicable `AGENTS.md` files, without requiring toolkit markers on them.
- Rule: Keep the minimum guidance required by [REVIEW-SCOPE-*][review-scope-rules] and select additional guides only as needed. A link alone does not require following every reference.
- Rule: Read each required toolkit contract, rule file, skill and selected companion to EOF in the current run. Verify the expected HTML comment on the last non-empty line. For rule files and non-documentation companions, uppercase the filename without `.md` and append `-EOF`. For on-demand documentation examples, use the marker convention in the shared documentation contract. A search result or marker alone does not establish a complete read.
- Rule: Stop before using incomplete guidance or claiming preflight success if any required read or marker cannot be verified. Reuse complete, verified reads within this run.

<!-- Cross-Document Section Anchors -->

[review-scope-rules]: ../../contracts/code-review.md#review-scope-rules

<!-- REVIEW-EVID-GIT-EOF -->
