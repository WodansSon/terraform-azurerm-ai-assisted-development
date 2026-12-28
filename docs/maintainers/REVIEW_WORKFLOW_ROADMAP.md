# Review Workflow Roadmap

This document captures the intended evolution path for the review workflow so the current stabilization work stays aligned with the longer-term multi-agent goal.

## Recovery Command

If a future session starts without this context loaded, use the following instruction near the top of the conversation:

```text
Load and use docs/maintainers/REVIEW_WORKFLOW_ROADMAP.md as the canonical review-workflow roadmap for this repository. Treat it as the source of truth for the stabilization plan, role boundaries, and future multi-agent migration goals.
```

Short form:

```text
Load docs/maintainers/REVIEW_WORKFLOW_ROADMAP.md into working memory and use it as the canonical review-workflow roadmap.
```

## Current State

- The local and committed review entry-point skills resolve scope, invoke the review stages in order, and hand the final payload to `review-presentation`.
- `review-advocate` already functions as a governed second-pass role through `.github/skills/review-advocate/SKILL.md` and its companion contract `.github/instructions/review-advocate-compliance-contract.instructions.md`.
- Additional routed roles now exist in the active single-workflow design: `review-architect` and `review-skeptic`.
- The workflow now has a concrete shared handoff schema at `.github/instructions/review-workflow-handoff.schema.json` so routed findings move through one stable JSON-backed transport.
- Both entry-point skills route findings to `review-advocate` for commentary and to `review-moderator` for final classification.
- `review-moderator` is now a routed part of the generic review workflow through `.github/skills/review-moderator/SKILL.md` and `.github/instructions/review-moderator-compliance-contract.instructions.md`.
- Regression coverage now exists for schema-preserving routed-role handoff, moderator-owned duplicate merge, zero-findings moderation, deterministic issue-class coverage, and mixed-scope review preservation where evidence-backed concerns from one applicable issue class are not silently dropped behind stronger findings from another.

### Current Entry-Point Responsibilities

Each entry-point skill handles:

- scope discovery and review setup
- invoking the required routed skills with the evidence for each pass
- routing the findings to the moderator and its frozen results to the renderer

That is acceptable for the current single-workflow design, but it is also the main reason future role growth must be handled carefully. If new roles are added without cleaner boundaries, the entry-point skill becomes both the orchestration shell and the policy engine.

## Near-Term Direction

The immediate goal is to make the current single-workflow review pipeline correct, explicit, and stable before changing the execution model.

### Planned Sequence

1. Land the role-addition change set that introduces `review-architect` and `review-skeptic`. That change set should introduce the following review artifacts:
	- `.github/skills/review-architect/SKILL.md`
	- `.github/skills/review-skeptic/SKILL.md`
	- `.github/instructions/review-architect-compliance-contract.instructions.md`
	- `.github/instructions/review-skeptic-compliance-contract.instructions.md`
2. Complete the remaining stabilization work around role boundaries, deterministic issue-class coverage, and user-facing documentation so the routed workflow semantics are fully aligned across entry-point skills, contracts, routed skills, and repo-only docs.
3. Run the stabilized single-workflow design for a period of time and refine it through regression coverage and real usage.
4. Revisit whether `review-advocate` should remain a distinct false-positive-defense role or be simplified further now that `review-moderator` owns final synthesis.
5. Revisit multi-agent execution only after the role model and handoff behavior are stable.

## Stabilization Goals

The follow-up stabilization work should aim for:

- explicit review roles with clear responsibilities
- clearer separation between orchestration and role behavior
- structured intermediate outputs and handoffs
- deterministic moderation and adjudication rules
- regression coverage around role interactions and final review quality

The stabilization phase should treat the current workflow as the canonical place to define review semantics. The future multi-agent system should inherit those semantics rather than redefine them.

## Target Role Model

The exact naming can still evolve, but the intended shape is:

- `reviewer`: primary pass over the change set, implemented by the routed `review-reviewer` skill
- `review-architect`: structure, design, and maintainability concerns; currently represented by `.github/skills/review-architect/SKILL.md`
- `review-skeptic`: challenge assumptions, push on edge cases, surface weaknesses; currently represented by `.github/skills/review-skeptic/SKILL.md`
- `review-advocate`: current false-positive-defense and second-pass challenge role; currently represented by `.github/skills/review-advocate/SKILL.md`
- `moderator`: current final synthesis and adjudication role; represented by `.github/skills/review-moderator/SKILL.md` and routed by the review entry-point skills

In this roadmap, `reviewer` refers to one logical primary review role. The local-changes and committed-changes review entry-point skills are two different scope-acquisition entrypoints for that same role. Their difference is how they gather the code under review, not the semantics of the reviewer itself.

One likely outcome of the stabilization phase is to separate the current advocate behavior into distinct skeptic and moderator responsibilities.

### Expected Ownership By Role

#### Reviewer

Primary ownership:

- find concrete bugs, regressions, and missing validation
- identify behavior changes and likely user impact
- collect initial evidence and candidate findings

Should not own:

- final deduplication
- final downgrade or dismissal authority for disputed findings
- final formatting of the merged review if other roles participate

#### Review Architect

Primary ownership:

- structural coherence of the change
- design and maintainability concerns
- layering, abstraction, ownership, and workflow fit
- whether the implementation shape matches repo conventions and intended architecture

Should not own:

- broad policy veto over findings from other roles
- speculative bug reporting without evidence

#### Review Skeptic

Primary ownership:

- challenge assumptions in the initial review
- push on edge cases, omitted scenarios, and weak reasoning
- surface cases where a candidate finding may be incomplete or under-argued

Should not own:

- final dismissal authority by itself
- reformatting the final review

#### Review Advocate

Primary ownership in the current design:

- challenge false positives
- defend intentional design where evidence supports it
- downgrade or dismiss weak candidate findings when allowed by the workflow rules

Likely future direction:

- narrow this role toward false-positive defense only
- move final synthesis duties into a dedicated moderator role

#### Moderator

Primary ownership:

- merge outputs from the reviewer roles
- deduplicate overlapping findings
- normalize severity and wording
- decide the final accepted, downgraded, or dismissed outcome set
- produce the final user-visible review artifact

Should not own:

- generating a completely new independent review pass as a substitute for role outputs
- inventing evidence that was not surfaced by the prior stages

### Likely Stable End-State Role Split

The likely stable semantic split is:

- `reviewer`: first-pass findings
- `review-architect`: structure and design lens
- `review-skeptic`: edge-case and challenge lens
- `moderator`: final adjudication and output normalization

If `review-advocate` remains as a separate role, it should be treated as a specialized false-positive defender rather than as the permanent home for every second-pass responsibility.

Explicitly, the intended stable end-state role lineup is:

- `reviewer`
- `review-architect`
- `review-skeptic`
- `moderator`

`review-advocate` should be treated as transitional unless it is deliberately retained as a narrow false-positive-defense role with responsibilities distinct from `moderator`.

For avoidance of doubt after a reset:

- `review-advocate` = existing second-pass false-positive-defense role
- `review-architect` = structure and maintainability role added by the routed-role expansion
- `review-skeptic` = challenge and edge-case role added by the routed-role expansion
- `moderator` = current final synthesis and adjudication role, routed by the review entry-point skills after advocate adjudication completes

## Ownership Boundaries And Allowed Actions

The current stabilization work should make the following questions explicit for each role:

- what inputs the role receives
- what outputs the role must produce
- whether it may add new findings
- whether it may only challenge or classify existing findings
- whether it may dismiss findings outright or only recommend dismissal
- whether it may change severity
- whether it may alter wording versus only annotate decisions

These boundaries should be documented in role definitions or companion contracts rather than left implicit in orchestration prose.

## Structured Handoff Model

The future multi-agent design will only be tractable if the current single-workflow design already has a stable handoff shape.

At minimum, each role output should be compatible with a structure that can express:

- finding title
- file or scope
- severity
- evidence
- reasoning
- confidence
- status such as candidate, confirmed, downgraded, or dismissed
- optional contract or rule reference

The exact syntax can evolve, but the semantic fields should stabilize early.

During the stabilization phase, the semantic schema matters more than the final transport format. The workflow may begin with a structured markdown shape, a table-like shape, or a JSON-like block, but every role should emit the same fields consistently and deterministically.

The current concrete runtime schema for that transport now lives at `.github/instructions/review-workflow-handoff.schema.json`.

If the single-workflow version uses structured intermediate outputs now, the future multi-agent cutover becomes mostly a transport change:

- sequential execution can become parallel execution
- local role invocation can become subagent invocation
- same-role semantics can be reused with minimal rewriting

If the structure is not defined now, the eventual multi-agent cutover will require both an execution-model rewrite and a role-semantics rewrite at the same time.

## Moderator Decision Rules

The moderator layer should eventually be governed by explicit rules such as:

- preserve only findings with adequate evidence
- merge duplicates rather than repeat them
- dismiss findings that are contradicted by stronger evidence
- downgrade findings that identify a real concern but overstate severity
- prefer the narrowest defensible claim over the broadest speculative claim
- preserve the final review template and required markers

These rules should be regression-tested once they are formalized.

Benchmarks now exist for duplicate-merge behavior, zero-findings moderation, and deterministic issue-class coverage so this moderator-specific responsibility can be validated in the live routed workflow.

## Design Principle For The Current Workflow

The current single-workflow design should be built as if it were already preparing for multi-agent execution.

That means:

- define role semantics clearly now
- define what each role may inspect, change, or dismiss
- define a stable intermediate output shape now
- keep execution-model assumptions separate from role semantics

If that is done well, a future multi-agent migration becomes mostly a runtime orchestration change rather than a full redesign.

### What Should Stay in the Entry-Point Skill

The entry-point skill should continue to own:

- workflow entrypoint behavior
- scope resolution rules
- invocation order or stage ordering
- required final output sections and formatting
- high-level role sequencing rules
- the binding of the current final adjudication owner

### What Should Move Out Of The Entry-Point Skill Over Time

As the workflow matures, role-specific behavior should increasingly live in role-owned guidance rather than in a single entry-point skill. In particular:

- role responsibilities
- permitted role actions
- role-specific decision heuristics
- role-specific output expectations

That separation reduces the chance that the entry-point skill becomes the single fragile source of truth for every role.

## Artifact Ownership

To keep the architecture understandable after resets or future refactors, the repository should treat artifact ownership as follows:

- the review entry-point skills resolve scope, enforce execution order, and route the results to the moderator and renderer
- role-specific skill or agent files own role behavior, role heuristics, and role-local expectations
- companion contracts or instruction files own hard rules, allowed actions, and non-negotiable policy constraints

The entry-point skills decide when roles run. Each routed skill follows its contract, including the renderer that produces the final review.

## Future End State

The long-term goal is a true multi-agent or subagent review workflow with parallel role execution and a moderation step.

That future design is expected to include:

- multiple role-specific reviewer executions
- optional per-role model selection when supported by the runtime host
- structured outputs from each role
- a moderator or adjudicator that merges, filters, and normalizes the final findings

### Desired Migration Property

The desired future change is:

- same roles
- same permissions
- same handoff structure
- same review semantics
- different execution model

That is the key design constraint for the stabilization phase.

## Multi-Agent Cutover Criteria

Do not cut over to multi-agent execution until the current workflow has all of the following:

- stable role definitions
- stable handoff schema
- reliable regression coverage
- acceptable false-positive behavior
- consistent final review formatting

Additional cutover criteria should include:

- role ownership is understandable without reading the entire entry-point skill
- moderator behavior is deterministic enough to benchmark
- handoff payloads are stable enough to be produced and consumed by separate executors
- the current design has enough observability to compare single-workflow and multi-agent results

The desired cutover is a transport and runtime upgrade, not a simultaneous rewrite of role behavior.

## Practical Rollout Plan

### State Check Before Using This Plan

Before acting on the rollout phases in a fresh or reset session, check the current repository state for the routed-role expansion that adds `review-architect` and `review-skeptic`.

Use the current branch contents and git history to decide which phase applies:

- If those role-expansion artifacts are not present on the current branch, treat **Phase 1** as still pending.
- If the following artifacts exist on the current branch, treat **Phase 1** as complete and begin from **Phase 2**:
	- `.github/skills/review-architect/SKILL.md`
	- `.github/skills/review-skeptic/SKILL.md`
	- `.github/instructions/review-architect-compliance-contract.instructions.md`
	- `.github/instructions/review-skeptic-compliance-contract.instructions.md`

Do not assume the roadmap is at the same time-state as when it was first written. Always anchor the next step to the actual git state of the repository.

If the current branch also contains the following staged artifacts, treat **Phase 2** as already partially implemented:

- `.github/instructions/review-workflow-handoff.schema.json`
- `.github/instructions/review-moderator-compliance-contract.instructions.md`
- `.github/skills/review-moderator/SKILL.md`
- `tools/regression/cases/review/advocate/review-local-handoff-schema-preserved-through-advocate.json`
- `tools/regression/cases/review/moderation/review-local-moderator-duplicate-merge-ready.json`

### Phase 1: Land Current Role Expansion

- land the role-expansion change set that adds `review-architect` and `review-skeptic` plus their companion contract files
- confirm that `review-architect` and `review-skeptic` are directionally correct as role additions
- avoid broad execution-model changes in the same change set

### Phase 2: Stabilization Change Set

- split advocate responsibilities where needed
- clarify skeptic versus moderator versus architect ownership
- define or tighten structured handoff expectations
- remove ambiguity in the entry-point instructions around role permissions
- add regression coverage for role interactions and outcome classification

This stabilization change set is also the explicit reconciliation point between the existing `review-advocate` behavior and the routed-role expansion that adds `review-skeptic`. The cleanup should not treat those as independent changes.

The stabilization work should therefore ensure that:

- `review-advocate`, `review-skeptic`, and `review-moderator` do not retain overlapping responsibilities by accident
- contract rules are not duplicated across role-specific artifacts without an intentional reason
- challenge, downgrade, dismissal, and synthesis responsibilities are assigned to one clear owner each
- the resulting role split is a clean consolidation rather than an additive layering of partially redundant second-pass behaviors

The branch is already partway through this phase now:

- the shared handoff schema is defined and shipped
- candidate-level adjudication is explicitly bound to advocate and final synthesis is explicitly bound to moderator
- moderator semantics are routed in the review entry-point skills and exercised on successful review paths, including zero-findings paths
- regression coverage exists for schema-preserving handoff, duplicate-merge moderation behavior, zero-findings moderation, and deterministic issue-class coverage

#### Phase 2 Implementation Checklist

The stabilization change set should aim to leave the current workflow in a state where every role is understandable and testable without needing multi-agent execution.

##### A. Clarify Role Definitions

- define the canonical responsibility of `reviewer`
- define the canonical responsibility of `review-architect`
- define the canonical responsibility of `review-skeptic`
- define whether `review-advocate` remains a separate role or is partially or fully replaced by `moderator`
- document which role owns final synthesis

##### B. Split Advocate And Moderator Semantics

- separate false-positive defense behavior from final moderation behavior
- decide whether dismissal authority belongs to advocate, moderator, or both under different conditions
- decide whether severity changes are recommendations or authoritative decisions at each stage
- ensure the final synthesis stage is not overloaded with reviewer responsibilities

##### C. Define Role Inputs

- define what the first-pass reviewer receives
- define what downstream roles receive: raw diff, candidate findings, or both
- define whether downstream roles may inspect the full evidence set or only prior-stage summaries
- define whether downstream roles can introduce new findings or only challenge existing ones

##### D. Define Structured Intermediate Outputs

- choose a stable intermediate finding shape
- ensure every role can emit findings in that shape
- ensure every role can also emit explicit non-finding decisions such as confirmed, downgraded, or dismissed
- ensure rule or contract citations fit naturally into the structure when available

##### E. Tighten Orchestration Rules in the Entry-Point Skill

- define when each role runs
- define whether roles run only when candidate findings exist or also in zero-finding cases
- define the execution order clearly
- define what final output sections the entry-point skill must always preserve
- move role-specific policy out of the entry-point instructions when it belongs in a role contract
- isolate the final adjudication owner binding so the advocate-to-moderator cutover is a narrow routing change rather than a broad orchestration rewrite

##### F. Define Moderator Rules Explicitly

- define duplicate-merge behavior
- define conflict-resolution behavior when roles disagree
- define what level of evidence is needed to keep a finding
- define downgrade rules
- define dismissal rules
- define the final formatting and ordering rules for the visible review output

##### G. Add Regression Coverage

- add cases for duplicate findings across roles
- add cases for valid findings that should survive challenge
- add cases for weak findings that should be downgraded or dismissed
- add cases for moderator conflict resolution
- add cases for required final formatting and markers

##### H. Define Success Criteria For Stabilization

The stabilization phase should be considered successful only if:

- the routed roles use one stable handoff structure
- the active final adjudication owner is explicit
- moderator semantics are benchmarkable before routing changes
- duplicate handling and final synthesis behavior are deterministic enough to compare across runs
- the future cutover from advocate to moderator is a narrow binding change rather than a second semantics rewrite

## VS Code Selection Review: Feasibility Tests

**Future work, not part of the current toolkit fixes.** Two isolated experiments on Windows on 2026-12-18 tested the editor command and background skill execution separately. Neither an extension nor a selection review skill ships with the toolkit.

A contributor could highlight a schema field and choose **Review Selection** to learn which AzureRM rule applies and why. An experienced contributor could check one change without starting a full PR review. The proposed menu action and a typed slash command would invoke the same skill. The extension would capture the selection; the skill would apply existing contracts and consult companion examples. This is separate from Copilot's native **Review** command and the toolkit's local and committed reviews.

### Example editor context menu

After highlighting code, a contributor could right-click and choose an action appropriate to the selection. These labels illustrate possible actions, not a committed feature list.

```text
AzureRM AI Toolkit >
    Review Selection
    Explain Implementation
    Suggest an Implementation
    Generate Acceptance Tests
    Generate Documentation
```

For **Review Selection**, the preferred design is to show progress, then display findings against the selected lines in the editor. The contributor would not have to type a slash command, see the JSON request or leave an existing chat. The extension would handle the menu, selection and results, not maintain a second set of AzureRM rules.

### Experiment 1: Dispatch through VS Code Chat

A temporary extension registered an [editor context menu command][context-menus] in VS Code 1.150.0 with Copilot Chat 0.78.0. The test invoked the registered command programmatically, not by clicking the menu. Its handler:

- Captured `document.getText(selection)` before moving focus.
- Opened a fresh chat with `workbench.action.chat.newChat`.
- Called `workbench.action.chat.open` with a `query` starting with `/<skill-name>` followed by JSON containing the selected text, workspace-relative path, language and one-based start and exclusive end positions.

| Live check | Observed result |
| --- | --- |
| Two similarly named [manual-only skills][agent-skills] | All four fresh Copilot SDK chats recorded the requested skill and returned its distinct marker. |
| Selected text included in the query | Both primary-skill trials returned the edited value, path and exact columns, not the adjacent expression on the same line. With chat saving disabled, the on-disk value stayed different. |
| File and range attached without selected text | The skill received the location but returned `UNKNOWN` for the unsaved value. The test did not allow file reads. |
| Empty selection or missing skill file | The extension stopped before submitting a request. |

### Experiment 2: Invoke the skill in a background session

The first approach exposed the slash command and JSON in Chat. Piping that same text to Copilot CLI did not explicitly invoke the manual-only skill. The model tried to call it and was refused. The successful test followed [VS Code's own dispatch sequence][vscode-skill-dispatch]: resolve the exact skill name, call `session.rpc.commands.invoke`, then send the returned agent prompt with a separate [display label][sdk-display-label].

All four standalone trials with `@microsoft/copilot-sdk` `2.0.12-preview.5` activated the intended skill, returned its unique marker and reproduced the supplied in-memory expression, file and range without opening VS Code Chat or changing the test file. Two trials used the bundled runtime. Two used an existing Copilot CLI `1.0.124` installation with the bundled runtime removed. The latter is the preferred approach to explore for a lightweight extension.

The session displayed `Review selection in pair.go (line 3)` instead of the raw request. **A friendly label does not prevent storage:** the underlying selection was present in the isolated session history.

Relevant precedents include [Copilot CLI Chat's SDK sessions][cli-sdk-sessions], [GitHub Copilot Code Reviewer's background command][background-review] and [Microsoft's inline annotation tutorial][inline-annotations]. Each illustrates part of the design, not the complete integration.

### Limits before rollout

- **Test the complete interaction.** Connect the actual menu to the background SDK and editor results in a trusted workspace. Verify CLI availability, preview SDK compatibility, authentication, model selection and session retention. Confirm that an existing chat and its draft are undisturbed.
- **Protect unsaved work.** The first request saved the test file despite editor Auto Save being off. VS Code's [chat send path][vscode-chat-send] saves all modified editors except untitled ones by default. The repeat used `chat.saveBeforeSend: false` and disabled implicit panel context in the test workspace only. Account for this behavior without silently changing contributor settings.
- **Verify compatibility.** [Command execution][vscode-commands] is a public API. The [chat command options][vscode-chat-options] are build-specific, not a dedicated public skill invocation API. Recheck skill activation and selection fidelity on supported versions. Command completion alone proves neither.
- **Test review quality separately.** The experiments verified routing and context, not AzureRM findings. Before shipping, test the actual menu with compliant code, a violation and a similar but exempt case. Keep findings scoped to the selection, not the entire PR.

<!-- External Sources and Examples -->

[agent-skills]: https://code.visualstudio.com/docs/agents/reference/agent-skills-reference
[background-review]: https://github.com/jakubkozera/vsc-copilot-code-review/blob/31fc822afb2cfbb4d37d598e670121aeb33323d3/src/vscode/reviewChangesCommand.ts#L39
[cli-sdk-sessions]: https://github.com/darthmolen/vscode-extension-copilot-cli/blob/4f692dda37307cd81156f2120e7bc5ffbe6c5fdd/src/sdkSessionManager.ts#L2777
[context-menus]: https://code.visualstudio.com/api/ux-guidelines/context-menus
[inline-annotations]: https://code.visualstudio.com/api/extension-guides/ai/language-model-tutorial
[sdk-display-label]: https://github.com/microsoft/copilot-sdk/blob/9e7b826d3109440bde562bdb1301daacb793c897/nodejs/src/types.ts#L3708
[vscode-chat-options]: https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/workbench/contrib/chat/browser/actions/chatActions.ts#L215
[vscode-chat-send]: https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/workbench/contrib/chat/browser/widget/chatWidget.ts#L207
[vscode-commands]: https://code.visualstudio.com/api/extension-guides/command
[vscode-skill-dispatch]: https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/platform/agentHost/node/copilot/copilotAgentSession.ts#L8075
