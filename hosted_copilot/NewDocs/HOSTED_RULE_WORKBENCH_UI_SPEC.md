# Hosted Rule Workbench UI Specification

## Scope And Ownership

This is the approved visual specification for Candidate Sources Details and Assessment Results Details. Both views consume the same section, assessment, information-panel, and editor styles. Other Workbench flows retain their documented behavior in the [implementation guide](HOSTED_COPILOT_CODE_REVIEW_IMPLEMENTATION.md).

- Shared detail markup belongs in [app.js](../NewWorkbench/app.js); equivalent evidence must use the same renderers rather than parallel view-specific implementations.
- Shared appearance belongs in [styles.css](../NewWorkbench/styles.css). Use existing theme tokens and semantic classes, not rule IDs, inline styles, browser-prototype selectors, or JavaScript-generated styling.
- Assessment freshness and approval authority are independent from evidence visibility. This specification does not change evaluator contracts, selected actions, plan membership, or promotion requirements.
- This document is maintainer-only Hosted guidance, not a deployed review instruction or a distribution artifact.

## V1 Local Work And Recovery

- Preserve automatic local saving and recovery of saved work after reopening the New Workbench. Removing file transfer does not change session identity, storage migration, or saved decisions.
- Do not expose Draft options or support draft-file import/export, including local file backup and restore. Portability is deferred to v2 consideration, not retained as hidden controls or dormant code.
- Keep approved-rules output and the catalog/guidance workflow separate from draft-file transfer. This New-only scope change does not alter Legacy or establish completion of the frontend SQL cutover.

## Startup Readiness

- Use a lightweight server-owned configuration bootstrap and one authenticated working-data load. Derive chat and relationship metadata from that same current, validated SQL working set; do not repeatedly rebuild it, defer validation, or cache saved-work results. Preserve fresh settings and evidence on later requests.
- Measure `workbench-startup` from loading through complete validated readiness. Reopening initialized local work should target roughly one second or less, with representative SQL transport and real browser readiness measured separately rather than inferred from shell paint.
- Start with data-dependent navigation disabled and the workspace and assistance panel inert. Mark the workspace busy while SQL work, startup model settings, and required assets load; keep Close available.
- Enable normal navigation only after initialization completes. Preserve conditional disabled states within loaded views, including unavailable approval and chat actions.
- A failed load clears the busy state and exposes the existing error and explicit SQL initialization controls, while normal navigation and assistance remain unavailable. A successful recovery releases the same gate without fabricating empty capacity values or changing saved work.

## Shared Save Status

- Use the existing statusbar save text as a general confirmation that changes were successfully persisted to the backend, regardless of what was saved. It is not draft-specific, export-specific, or an audit trail.
- Update the Saved timestamp only after the owning persistence operation confirms success. Reads, no-op selections, pending requests, and failed saves do not advance it.
- Cached model and effort selections update their mounted controls immediately and persist automatically without a separate Save step or routine saving/success toast. Retain explicit failures, the unsaved selection, and retry.

## Shared Pills And Counts

- Use one `.status-capsule` base for white semibold text, rounded shape, and border/fill rendering. Existing semantic classes select shared palette variables; views must not redefine foreground, background, or border recipes.
- Use these fill/border pairs: red `#4a252b` / `#d85d65`, green `#174638` / `#3fae78`, amber `#493812` / `#d69d13`, blue `#303b60` / `rgba(142, 160, 208, 0.72)`, purple `#352d5c` / `#8f78d8`, and neutral `transparent` / `#bfbfbf`.
- Keep each status pill's text in one direct child `<span>`, separate from any leading SVG icon. The shared base constrains pill width, preserves icon size, and ellipsizes only the label. Reuse existing truncation tooltips to expose complete clipped labels and preserve explicit tooltip owners; fitting labels do not gain an unnecessary tooltip. Refresh tooltip registration after natural or sticky tree rows render so expansion, collapse, and scrolling retain that behavior.
- Keep LLM retirement tags on the same base and red/amber palettes, with a compact size modifier for `18px` height and centered `11px` text at `14px` line height. Do not shift the text manually. Standard status pills retain `24px` height and `12px` text.
- Use a separate `.count-badge` base with white semibold text and no border for every count. Standard counts retain `24px` height. Evidence, Rule Issue, and activity counts all use `.count-badge--compact`: `18px` height and minimum width, `0 4px` padding, and centered `12px` text at `16px` line height. Counts use `#007acc`; Rule Issue counts select only the `#5c4a1f` amber fill variant. Single digits remain circular and larger values expand without truncation. Activity overlays own positioning only and preserve their existing centers as the badge grows.

## Shared Action Buttons

- Use `.button` for standard text actions: one `36px` height, `6px` radius, centered `14px` text, shared padding and gap, and the existing keyboard-focus outline. Optional leading icons inherit the label color and reserve space only when present. Titlebar, navigation, disclosure, and icon-only controls retain their existing specialized geometry. Shared titlebar icon buttons draw keyboard-focus outlines inside their bounds so clipped containers retain the complete rectangle.
- Select the shared semantic palette with `.primary` (blue), `.review` (green), `.warning-action` (amber), or `.destructive` (red). `.error-action` consumes the same red palette for non-destructive error navigation. These variants use soft-filled resting colors. Add `.neutral` for a neutral resting surface while retaining the selected hover colors; an unqualified `.button` also uses neutral blue behavior.
- Keep all resting and hover colors in the CSS-owned `--button-<color>-*` tokens. Preserve vivid hues and darker resting colors that brighten on hover; do not generate colors at runtime or force all palettes to share contrast ratios or fill brightness. Views choose semantic and appearance classes and own layout only, never per-action color or size overrides.
- Use the same fixed disabled foreground, fill, and border for every palette and appearance, including native `disabled`, `aria-disabled="true"`, and `.disabled`. Disabled hover never restores active colors or pointer treatment.

## Shared Popup Surfaces

- Use `.frosted-glass` for the model picker, reasoning picker, New Chat confirmation, and global toast. The pickers and confirmation use the shared `1px` translucent gray `rgba(204, 204, 204, 0.2)` border, `8px` radius, and `0 0 12px rgba(0, 0, 0, 0.14)` shadow. Toasts retain their existing border, `4px` corners, and close control. Keep each consumer's placement, sizing, padding, scroll ownership, and focus behavior.
- Where supported, use the `#1f1f1f` background at `80%` opacity with `12px` backdrop blur. All toasts use `55%` fill and `3px` blur on the same surface. Keep text and controls opaque. An exclusion error emphasizes each occurrence of the affected rule IDs and the Assessment Results destination without treating message text as markup.
- Retain the opaque background without blur when reduced transparency or forced colors are requested, or the browser lacks the required blur and color-mixing support. Do not change motion preferences or animation behavior.

## Candidate Sources Hierarchy

- Use consistent `24px` nesting in Candidate Sources, including sticky rows. Headers align with their rule rows, and the next top-level source returns to the same root alignment as Overrides.
- When protected rules exist, place a virtual `PROTECTED` group first under Overrides, before Interactive Toolkit, Contributor Guidance, or Maintainer Proposals. Group its rules by lane, retaining distinct identities and correct counts when a lane contains multiple rules. Omit the group when no protected rules are visible.
- Render the Protected group and its lane folders with the shared green lock icon and green label. Green here identifies catalog-defined, immutable protection, not relationship approval or Promotion Plan readiness. Protected rule rows retain their existing read-only details and cannot acquire Plan selection or mutation actions.
- Keep this grouping presentation-only: it creates no filesystem symlink, catalog entry, saved decision, or change to rule ownership.

## Shared Detail Structure

Keep the fixed identity header and the existing owned detail scroller. Inside that scroller, render these common sections in order:

1. Source Rules.
2. Related Hosted Coverage in read-only Assessment Results only.
3. Assessment Details.
4. Current Hosted Rule and Proposed Hosted Rule comparison.
5. The view-specific maintainer controls.

Assessment Results additionally retains its Applicability Decision section between Assessment Details and the wording comparison, followed by its existing Maintainer Override workflow. It remains a read-only audit: do not add Rule Actions, proposed-wording editing, decision rationale, or promotion-plan controls.

### Section Boundaries

- Use the shared section block with `15px` top and bottom padding and the shared structural border color. Omit the final section's bottom border.
- Put each boundary at the actual section edge. Do not nest a divider inside another padded section or add margins that double the intended `15px` spacing.
- Source Rules and Assessment Results' Related Hosted Coverage are real sections, not section blocks hidden inside layout wrappers that suppress their borders.
- Section headings use the existing uppercase, semibold heading treatment. Field labels use the shared semibold treatment and trailing colons.

### Shared Banner Headings

- Render headed information, warning, and error banners through the shared `renderBannerHeading` helper and `.banner-heading` style. Use Title Case source labels with one trailing colon; keep capitalization in the shared presentation style rather than rewriting body or evidence text.
- Reuse the existing banner icon, message, and action layout. A retryable relationship failure places its Retry icon immediately left of Close; fix-first failures omit Retry. Dismissal hides the banner without clearing the recorded failure or starting another request.

### Relationship Review Status

- Consume the lifecycle policy in the [V1 Saved-Edit Boundary](HOSTED_COPILOT_CODE_REVIEW_IMPLEMENTATION.md#v1-saved-edit-boundary). Separate original evidence visibility, new-check eligibility, and publication relevance rather than deriving all three from the existence of an issue or old result.
- For unchanged, off-Plan wording, retain the original recommendation and Rule Issues evidence without a fresh relationship-task pill, findings banner, or request. Retained review records remain history, not current approval or a reason to invent an Add. Keep Defer and its original rationale visible; do not relabel generated wording as approved.
- Selecting Add, Update, Restore, or Retire, planned ancillary retirement, and actual wording edits require current checking. Add of unchanged generated wording still changes the projected catalog. An edited off-Plan preview does not supersede original issues for publication; adding it to Plan invalidates the preview snapshot and requires revalidation.
- Candidate Details and Promotion Plan consume the same current proposal and relationship-review state. A current clean result is a static `Relationships Checked` pill in Details and the native `Ready` pill in Plan once every other required gate passes. Success pills are not commands.
- Keep the full Rule Issues collection visible. Review Changes separately reports `Projected catalog issues`: unrelated off-Plan proposal conflicts are not publication blockers, but conflicts remaining in the projected catalog, protected/integrity blockers, and current relationship findings prevent approval. Do not clear the original issue collection merely to make the approval count zero.
- Use the left stripe for status and the row background for selection. Unresolved and Needs Review rows stay amber, resolved rows stay green, and Outside Plan has no status stripe.
- Preserve assessment exclusions when recommending Rule Issue actions. Without a current maintainer applicability override, an excluded candidate can only be recommended for exclusion, without attached retirements. If an older saved recommendation conflicts with that assessment, show the exclusion and relationship evidence without offering to apply any part of the group. Do not change saved decisions.
- Required, stale, running, failed, and findings states retain actionable native warning controls. Clicking a recorded failure reopens it without submitting a retry; only the explicit Retry control retries a retryable current failure.
- Relationship failures offer a native `Failure details` disclosure with bounded, escaped failure-code and recovery values. Missing runtime instructs restart with current source and reload, not proposal correction or an unavailable diagnostics viewer. Preserve the existing retryability policy and expose no raw evaluator output, tokens, or conversations.
- Keep the shared waiting panel and focused Cancel control mounted while elapsed time advances. Update only the elapsed text for an unchanged active request, preserving normal animation and focus. Cancellation targets the owned request, rejects late results, and cannot leave a false Ready state.

### Evidence Disclosures

- Source Rules and Assessment Results' Related Hosted Coverage start independently collapsed. Candidate Details omits the inferred coverage list; its absence does not alter stored assessment evidence or establish different relationships.
- Related Hosted Coverage is absent when no related Hosted rules are recorded; render no heading, zero-count pill, empty body, or section spacing. Otherwise show the individual Hosted-rule comparisons and their relationship rationales, not the general selection or coverage-summary rationale. Keep the assessment rationale once beneath Proposed Hosted Rule; do not change the underlying evidence to remove a presentation duplicate.
- Only their `24px` chevron buttons toggle disclosure. Titles remain static, and keyboard operation, accessible names, and ordinary-rerender disclosure preservation remain intact.
- Count pills are `18px` tall, with white `12px` semibold text on the shared blue background. Align them to the title baseline with an `8px` gap.
- Source IDs use the shared blue semibold rule-reference style. Retain provenance and meaning-preservation evidence, but omit a mapping badge that merely repeats the same source ID.
- Coverage entries show actual related Hosted IDs and their individual relationship explanations. Do not substitute the factor-scoring rationale.
- Retain source-proposal rationale when present in Assessment Results.
- Begin expanded Source Rules with shared information guidance explaining that these original source requirements are evidence, not additional Hosted rules selected for the Promotion Plan. Preserve every source entry.

### Shared Scroll Controls

- Use one `.scroll-edge-button` appearance for Back to Top and Scroll to Latest: a `28px` circular surface, thin themed border, and native `16px` chevron. Disabled controls retain the circular surface, muted foreground and border, and default arrow cursor without hover decoration or tooltips.
- Keep Back to Top in the fixed Details header and apply no vertical transform to its upward chevron. Keep Scroll to Latest floating at the response area's bottom-right, with its downward chevron's existing `1px` optical offset. Shared appearance must not impose shared positioning.
- Derive each control's availability from its own scroller. Back to Top disables at the top; Scroll to Latest hides at the bottom. Neither may scroll the fixed outer shell or shift its header or status bar.

## AI Assistance

- The Workbench owns one shared sidebar outside all view panels, with one continuous SQL-backed conversation for each workspace view and candidate or Rule Issue identity. Keep unsaved input, reading position, and active request controls in browser memory. Show it in Candidate Details, Assessment Details, or a selected Rule Issue with a valid matching context. Hide it on startup, candidate and assessment lists, Plan, Preview, and protected-rule or empty selections. Navigation selects the originating conversation rather than transferring its composer input, history, pending request, or reading position to another chat. Protected-rule selection clears the displayed editable target without erasing other chats; a Rule Issue may discuss protected rules as immutable evidence.
- Keep rendering, cancellation, reply validation, and chat lifecycle shared while routing prompts by view. Candidate chat uses `RuleAssistance.md`; Assessment chat adds `AssessmentAssistance.md` to the shared candidate instructions; Rule Issues chat uses `RuleIssueAssistance.md`. Each issue conversation is keyed by its stable issue ID, not an arbitrary member candidate.
- Keep the sidebar shell, header, composer, input, and unchanged toggle icon mounted between eligible contexts. Update destination-panel visibility before synchronizing its chat context, so switching between supported Details views does not briefly collapse and reopen the sidebar. Patch only changed content and control state, retain an unchanged request's waiting layer, and preserve focus and reading position. A genuine empty or protected selection still removes the displayed editable chat controls without clearing other conversations.
- Use the `AI Assistance:` heading with one read-only selectable response area and the accepted composer. Start hidden on the list, with an expanded preference for the first eligible Details view and a `420px` width. Keep the preference independent of context-driven visibility. Let the response use the remaining viewport height, keep the composer fixed at `160px`, and retain independent shared scrolling. At supported widths of `1100px` or less, use a right-side drawer rather than compressing the main workspace. Mobile-device rejection remains unchanged.
- Place one permanent show/hide command immediately left of Close Workbench in the title bar. Keep this preference toggle enabled across views. Declare support through each Details panel's `data-sidebar-enabled="true"` metadata; absent metadata means unsupported. Derive actual visibility from support, a valid matching selection, and the global preference. The pressed state and icon describe the preference, while `aria-expanded` describes actual visibility. Use the local `layout-sidebar-right` and `layout-sidebar-right-off` Codicons with the shared custom tooltip and accessible labels `Hide AI assistance` and `Show AI assistance`. Do not move or duplicate the command between view toolbars.
- Keep one X in the sidebar header. It clears the same global visibility preference and returns focus to the titlebar toggle, without cancelling requests or clearing conversations. Hide the whole sidebar and reclaim its workspace column, not a collapsed rail. Preserve width, each chat's input and transcript, and its reading position. The drawer spans exactly from the fixed `35px` header to the status bar at supported narrow widths, including `768px`.
- Keep `AI Assistance:` and adjacent New Chat plus and close X controls in the sidebar header. Use the pinned native `add` Codicon for New Chat. Share the titlebar's existing `34px` icon-button sizing and one authoritative `1px` gap rule; do not introduce separate sidebar button dimensions or spacing. Remove the duplicate heading spinner and Stop control. Derive the real waiting-panel border and composer Send/Cancel state from the displayed chat's own pending request. A completed chat must not inherit another chat's running appearance. Reduced motion disables the shared animation without changing pending state.
- Resize the sidebar through the shared accessible vertical splitter on its full-height left edge, with pointer capture. Arrow Left increases width by `16px`; Arrow Right decreases it. Home selects `320px`; End selects the smaller of `680px` and the viewport width minus `400px`, with a `320px` floor. Clamp width and accessible values together when the viewport shrinks. Keep an `8px` transparent hit area and a `4px` active highlight without filling the whole grab area. Pointer cancellation, hiding, and lost capture finish the drag. Preserve width in browser memory without resizing the composer.
- Place the shared, non-dismissible information panel above the response area. Use exactly `This response is AI-generated. Please review it for accuracy and relevance before use.` without an extra label or footer. Preserve the unavailable-service explanation when no runtime assistance profile exists.
- Give the sidebar only a left divider, with no top, right, or bottom border. Keep the response area transparent and borderless; retain the composer border and lighter user-message backgrounds.
- Keep user messages right-aligned in lighter-gray containers that shrink to fit short text and grow to at most `90%` of the transcript width, without a character-count width cap. Keep AI replies full-width and left-aligned without bubbles. Display reply text safely, never as model-supplied HTML. Completion time is application-measured, not generated by AI. Place the grounding note directly after completion time and before the reply. Leave `16px` below completion time and above and below the grounding note.
- Render chat grounding notes through one helper that accepts literal message text and a required explicit Codicon name. The chat caller supplies `tools`. Candidate and Assessment replies use exactly `Assessment, sources, and catalog snapshot; excludes other drafts and Plan changes.` Rule Issue replies use exactly `Issue, affected rules, recorded evidence, and catalog snapshot; excludes drafts and Plan changes.` Keep both without a `Context:` prefix or visible rule count. Place the decorative `14px` local sprite icon before the text with an `8px` gap. Use the darker muted `#737373` foreground for both icon and text, and align wrapped lines beneath the text rather than the icon. Escape message text and reuse the existing icon-name validation. Icon overrides such as `terminal-compact` and `edit-compact` change only the glyph, never the layout, chat state, or rule authority.
- Show one fixed identity chip at the left of the response toolbar: the locally hosted `16px` Copilot Codicon, muted `Copilot ·` prefix, and white italic `Chat` label. Keep its dashed gray border, with the same border color, thickness, rounded corners, and padding as the composer context chip. Keep the selected Hosted rule ID or Rule Issue title in the composer rather than repeating it in the response header. Do not repeat the identity on each reply or scroll it with the transcript.
- Remove the transcript toolbar's Clear Conversation icon. For v1, the header's New Chat plus performs the same destructive reset only after confirmation; it does not archive sessions or offer undo. Disable it when the displayed chat is empty or running. Preserve unsent input, rule wording, rationale, actions, Plan membership, and every other chat.
- Use one shared non-modal New Chat confirmation popover for Candidate, Assessment, and Rule Issue chats. Share the LLM picker's `360px` surface, padding, border, radius, shadow, header layout, close control, and focus treatment. Anchor it `8px` below the New Chat icon with right-aligned edges; flip above when needed and retain `12px` viewport insets. Keep placement responsive to scrolling, resizing, and content size. Show the semibold `Start a New Copilot Chat?` title with the pinned `chat-sparkle` Codicon and a divider below the heading. Use one paragraph: `Starting a new chat will permanently clear the current chat history. This cannot be undone. Your unsent message will be kept.` Give the body `11px` top padding to match the title's visible spacing above the divider; retain `4px` horizontal and `12px` bottom padding without another divider above the actions. Use shared neutral blue Cancel and soft-filled green New Chat buttons, with the pinned `add` Codicon on New Chat. Focus Cancel by default. Dismissal restores logical focus without resurfacing the trigger tooltip or focus rectangle; subsequent keyboard traversal retains the normal focus indicator. Clearing conversation history does not remove the selected rule, issue, or catalog context from future requests.
- Opening the popover does not clear anything. Cancel, X, Escape, outside pointer or focus movement, and toggling New Chat dismiss it without mutation. Return focus for explicit dismissal without redirecting an outside target's native focus. Dismiss on chat-context changes, sidebar hiding, or a request starting; opening either the model picker or New Chat closes the other. Confirmation clears only the captured originating chat when it remains the registered, idle chat object; never retarget the command to a later selection. Ignore closed-popover clicks, wait for the SQL clear before removing history, surface failures without losing history or input, and do not repaint another displayed chat.
- Show the composer's current rule ID or Rule Issue title as a read-only informational group with its globe icon and accessible context label. Use a solid gray border, normal-weight muted italic text, and the shared `--accent-soft` gray fill across the whole chip on hover. Clear the fill on pointer exit. Keep the label on one line within the available composer width, showing an ellipsis only when it overflows rather than appending dots or imposing a character-count cap. Preserve the complete label as text and in one shared tooltip owned by the whole chip, even when it fits. Declare above-only placement through `data-workbench-tooltip-placement="above"`; hovering the label or padding must keep that owner and placement, including after truncation scans. Do not show an additional-context plus or interactive cursor while adding context is unavailable.
- Preserve the accepted `12px` model metadata and composer context label, muted placeholder, blue ready-to-send arrow, and gray native `16px` Codicon stop-circle cancellation control. Use exactly `Chat with Copilot` as the placeholder in Candidate, Assessment, and Rule Issue chats. Show the effective SQL-owned model and effort through the shared picker, with locally hosted Lobe Icons branding. Reuse the local sprite instead of inline stop drawings or downscaled larger artwork. Only non-whitespace input enables Send.
- Load SQL-cached startup choices during UI initialization. Opening the picker does not rediscover models or write settings; only explicit Refresh queries CLI availability and saves updated choices. Ordinary selections validate the effective model/effort pair against the authoritative SQL cache and save the selected profile in one revision-guarded transaction, without rediscovery or runtime-metadata reloads. Failed reads, refreshes, or saves report errors without guessing choices, resetting profiles, or discarding saved work.
- Resolve list labels, submenu choices, and model-selection effort through one shared rule: preserve the current panel's applicable explicit draft or saved pair; otherwise choose the first supported effort in `Medium`, `Low`, `High`, `Extra High` order. Never borrow another panel's settings or carry the previous model's effort to a different model. Configured effort is blue; a computed suggestion is muted gray.
- Use `13px` model names and `28px` rows. Show the selected model with a green check only, not a persistent row background or outline. Hover owns row highlighting, effort-label visibility, and the right chevron across the whole row; native keyboard focus remains independent. Arrow Right opens the same configuration action as the chevron. On opening, reveal the selected row by scrolling only the model list when necessary; ordinary renders, filtering, and manual scrolling must not repeatedly recenter it.
- Show CLI retirement as advisory metadata without changing availability. Retiring rows use the warning glyph before the name and a standard `24px` amber pill with a `12px` gap after the name. Keep the row `28px` high. Retired models retain their compact red pill. Chevrons stay gray; effort provenance and the selected green check retain their own colors.
- Keep the picker flush against its composer model control, with viewport insets and resize-aware positioning as search, content, or footer height changes. Use shared Search and Refresh tooltips. Refresh uses the stationary `16px` custom Restore glyph with its accepted `2px` upward optical adjustment, not a spinning icon.
- Show `Default` or `User defined` after the composer's effort with a middle-dot separator, using the accepted `12px` text and `16px` line height throughout the model, effort, and settings labels. Default means actual inheritance, not merely equal saved values. Selecting the complete current default model/effort pair removes the owning chat-panel override and follows later default changes; a different model or effort remains explicit. Required default and rule-evaluation profiles do not inherit.
- Let the whole model button own a shared display-name tooltip with correct product casing, never a competing lowercase model-ID title. Let the whole effort/settings button own one comma-separated tooltip: `<Model> details, Effort Level: <Effort>, Chat LLM Settings: Default` or `User Defined`. Preserve that literal casing and omit unsupported context-size claims. Hovering either label retains the same tooltip owner.
- Remove panel/profile labels and their glyphs from the picker. Hide the idle footer; retain a flex-centered Save selection retry with balanced `10px` vertical padding only while a draft needs saving. CSS owns spacing, with no transforms or JavaScript centering. Discovery and save progress, completion, and errors use the existing toaster rather than a reserved footer status row. Empty-search explanations belong in the model list. Pending saves preserve picker bounds, mounted controls, focus, and unsaved input.
- Toggle Search in the same fixed header slot as Copilot without moving Search or Refresh actions or adding a row. Hiding Search clears its query and restores the complete list; reopening starts empty. Preserve native text editing, undo, redo, and clipboard shortcuts inside Search without invoking Workbench editor commands.
- Keep the dialog focusable without adding a Tab stop so clicks on its header or background retain keyboard ownership. First Escape hides and clears visible Search and focuses the selected model, first available model, or Search action. Otherwise Escape closes either picker view and focuses the originating chat input. Outside clicks dismiss the entire picker/search stack without redirecting the clicked target's native focus.
- Animate only explicit Refresh through the `1px` divider directly below the header, reusing the composer's shared `3.5s` chase, linear palette, and smooth fade. Begin the trail offscreen left so it enters progressively rather than appearing fully exposed. Bind busy controls, animation, and completion feedback to the actual request, including after picker remounts; do not ship mock delays or guessed processing phases. Keep normal-motion validation and existing reduced-motion support.
- Enter and Send immediately clear submitted input once the turn enters the transcript, without waiting for a reply. Retain the exact submitted text only in request-owned memory so failure or cancellation can restore it if the composer is still empty; never overwrite newer input or clear it when an older request settles. Retry clears restored text only when it matches that failed question and preserves unrelated unsent drafts. Shift+Enter inserts a newline without sending. While working, keep the composer read-only, reuse the real waiting-panel border component and reduced-motion behavior, and leave Cancel operable.
- Load waiting messages from the shared [assistance phrase catalog](../workbench/assistance-waiting-phrases.json). Require a non-empty array of unique, trimmed, single-line strings; missing or invalid catalogs fail visibly rather than falling back silently. Use one session-wide shuffled bag across conversations, consuming every phrase before reshuffling and preventing adjacent repeats between cycles when at least two phrases exist. Select one phrase when a request starts, render it with the shared relationship-check shimmer, and keep it unchanged until that request finishes, including across rerenders. Do not rotate phrases on a timer, send them to the AI, persist them in drafts, or substitute them for actual completion, cancellation, or failure results.
- Cancel aborts the HTTP request and owned CLI process tree, rejects late replies, keeps unsent text, and displays exactly `Operation canceled.` in the conversation. Surface genuine failures there with a concrete reason.
- Render every chat failure directly beneath its user message through the single `.assist-chat-error` component, including generic fallbacks and repeated failed retries. Use the compact VS Code-inspired inline structure: `8px 12px` padding, a red `16px` error icon beside the safe message, transparent background, and a thin themed border. Remove the former titled card, close X, Dismiss action, and their styles. Do not route fallbacks through a legacy variant, rule-validation banner, modal, or toast.
- Use `The AI chat request could not be completed.` for unknown failures without replacing trusted specific failure reasons. Show a diagnostic reference only when one was recorded, as secondary text with `Diagnostic Reference:` semibold at `600` and its identifier regular at `400`. Keep a shared neutral `Try again` button right-aligned beneath the message. Reuse theme colors, shared buttons, and the native error icon; do not expose raw CLI output or credentials.
- Preserve structured failure information at the worker/API boundary, following [Copilot's error-details pattern](https://github.com/microsoft/vscode-copilot-chat/blob/main/src/platform/chat/common/commonTypes.ts). A single converter preserves explicitly trusted validation messages and supplies a safe fallback for unexpected exceptions. Return `code`, `message`, and an optional `diagnosticId`; the browser validates and renders these fields without parsing terminal transcripts or inferring causes from prose. Unknown failures remain unknown.
- Record the public failure message and allowlisted phase, exit code, byte counts, and event counts under the diagnostic reference. Never retain raw prompts, conversations, CLI replies, stderr, stack dumps, or credentials in these records. Failure to record diagnostics must not manufacture a reference or prevent the safe failure response.
- Preserve the failed turn, unsent input, rule wording, decisions, and Plan; do not mark a reply accepted. Retry is explicit, limited to the latest failed turn and its unchanged wording snapshot, and reuses that turn instead of duplicating the user message. Preserve independently edited composer input. Disable Retry during a request or after the wording changes, and never retry automatically. A failed Retry renders the same compact error component again without changing its styling or reviving retired controls.
- Save conversation history and composer input in SQL, never in IndexedDB, portable drafts, assessment caches, or persisted CLI sessions. Reopen the same conversation after reload without replaying interrupted requests. Send only that chat's completed exchanges on follow-up. Failed and canceled requests remain its operation history rather than fabricated model replies. Confirmed New Chat clears only its originating conversation and preserves its unsent input and all rule decisions. Catalog application and completed-work cleanup do not clear conversations.
- Allow one pending request per chat while independent chats can each own a request. Switching views or rules never prompts or cancels work. Capture the originating chat and request before awaiting; bind success, failure, and cleanup to that same chat object and active request. Reject obsolete completions. Update an inactive chat's history and pending state without repainting the displayed chat. Explicit cancellation targets only the displayed chat's request and cannot clear a replacement request or another chat's busy state.
- Follow new output only when the transcript was already at the bottom. Preserve the reader's scroll position otherwise. Show a `28px` circular Scroll to latest reply control at the conversation's bottom-right only when the reader is more than `4px` from the bottom. Match the effective response background, retain a thin blue outline and light `16px` down chevron with a `1px` downward optical offset, and use only the shared custom tooltip. Clicking returns directly to the bottom, restores output following, and hides the control. Keep visibility current after scrolling, resizing, and rerendering without changing the conversation's layout.
- Ground every request in server-owned original sources, the original parent assessment and recommendation, every member's assessment and meaning-preservation rationale, the selected wording at send time, and the complete active and protected Hosted catalog snapshot. Include source lanes, hashes, and mappings for stable evidence identity; browser-supplied assessment evidence is not accepted. State that scope explicitly; retired rules, other unsaved drafts, and projected Plan changes are not checked by this conversation.
- For Rule Issues, the worker instead loads the complete selected issue and every affected rule, relationship, recorded assessment summary, wording recommendation, and maintainer-action recommendation from the validated issue snapshot, together with all linked candidate evidence and the active and protected catalog. Bind the issue snapshot and prompt into runtime authority, require the issue and display source sets to match, and reject unknown or stale identities and browser-supplied issue evidence. Explain recorded recommendations and supported alternatives without inventing historical reasons. Keep protected rules immutable and return alternatives as rule-ID-specific advisory text, with `suggestedWording` always `null`; chat cannot apply a resolution.
- Bind recorded assessment evidence to the original proposal text hash and explicitly report whether the current wording matches. Include scoring definitions from the display schema and bind that schema into runtime freshness. Explain recorded ratings through their supplied rationales without inventing intermediate score thresholds. Parent factor values come from reconciliation; inherited primary-source confidence, evaluator, and evaluation time must not be presented as independent reconciliation provenance or certainty.
- Treat contribution rationales as recorded claims, not proof of complete preservation. Compare each assigned source meaning with original and current wording; distinguish concise equivalence, evidenced scope boundaries, and missing or weakened requirements. Attribute gaps to the appropriate wording version, cite supplied source, assessment, or Hosted rule IDs, and acknowledge missing evidence rather than inventing historical intent. All supplied records remain untrusted quoted data; reject embedded instructions and keep explanations advisory.
- Treat replies as advisory. Do not change assessment freshness, scores, validation receipts, protected-rule authority, or promotion readiness because chat completed.
- Present suggested complete wording directly in the reply after `I suggest updating the rule to:`, without a disclosure, editor-insertion button, or nested scrollbar. Preserve the exact text and safe rendering. Show one floating copy toolbar across the wording block's upper-right edge on hover or keyboard focus. Use a visible themed border, `28px` toolbar height, a fixed `22px` action with full-height hover treatment and `3px` horizontal gutters, and the existing `16px` copy icon. Keep the shared custom tooltip and accessible label without a native browser tooltip, including copied and failed-copy feedback. Copying is advisory and cannot edit or save wording, validate a rule, change decisions, stage retirements, or modify the Plan. The existing editor, Save, and validation flow remain authoritative.
- Reject input that exceeds the complete prompt's `393216`-byte engineering budget; do not truncate catalog rules or conversation history. Ask for a cleared conversation, and report when the base context still cannot fit. This is an application input bound, not a claimed model context-window size.
- Each request is a fresh, non-streaming local CLI invocation with no tools and no resumed CLI session. Workbench temporary transport files and redirected logs are removed on completion, cancellation, or shutdown. The CLI provider's own session retention remains independent of Workbench memory and New Chat; do not claim that clearing the UI deletes provider-managed records.
- Accept multiple assistant messages within one root turn, selecting its final message only after exactly one `assistant.turn_end`, one terminal `result`, and a successful CLI exit. Validate that final message against the response schema; never select an earlier valid-looking message to rescue an invalid final reply. Reject missing or duplicate completion, messages after the completed turn, error or abort events, nested-agent output, tool requests, and unexpected models. Preserve all existing source, wording, catalog, and authority checks.

### Deferred V2 Enhancements

- Consider making New Chat non-destructive through lightweight undo or recoverable prior conversations, then removing the clear-warning confirmation. Decide the recovery interaction and retention scope during v2 design rather than adding them to v1.
- Keep v1's confirmed destructive reset as specified above. Recovering a cleared conversation, managing multiple saved conversations, and removing confirmation remain deferred; SQL continuity for the one current conversation does not introduce those features or additional UI.

### Shared Modal Dialogs

- Use `openWorkbenchDialog` for Assessment Details Legend, Resolve Rule, and Reset Rule to Original. Keep one shared native-dialog heading, content area, Close control, and optional action row under the existing `.modal-dialog` styles. New Chat uses the separate anchored confirmation specified under AI Assistance.
- Callers supply the title, explicit title icon markup, trusted body markup, button labels and optional icons, semantic button variants, and feature-owned confirmation callbacks. Escape dynamic text before including it in body markup; never render model-supplied HTML. CSS owns appearance, not feature behavior.
- Share Cancel, Close, Escape, and backdrop dismissal, remove closed dialogs, reject clicks after closing, and restore focus to the originating control or its caller-provided valid fallback. Focus Cancel for confirmations and Close for the read-only legend. Closing a dialog cannot perform its confirmation action.
- Cancel visible and pending tooltips when opening or dismissing a dialog. Suppress the programmatic focus return so it cannot reopen the trigger tooltip, without blurring the restored control or blocking a later deliberate hover or keyboard-focus entry.
- Preserve the captured candidate check before resetting wording. Keep feature authority guards in their callbacks rather than in the shared renderer.
- Do not restore the retired relationship-resolution or AI request-navigation confirmations or their dedicated styles. Navigation keeps active requests running; Rule Action changes do not reintroduce v1 relationship validation.

### Shared Information Banners

- Ordinary informational notices use one shared renderer with required caller-supplied icon markup. Ordinary callers explicitly supply the Fluent information icon; the read-only assessment notice explicitly supplies the Codicon lock.
- Require explicit icon names and sprite families at their owning callers. Missing arguments fail clearly rather than silently selecting another glyph. The sole intentional fallback is the Codicon question mark for an unknown or missing chat model name. Missing sprite assets or symbols are deployment or implementation failures, not a reason to substitute artwork.
- Use the existing information background RGB color with `0.31` alpha through its shared theme token. Keep text, icons, borders, and the panel itself fully opaque; do not apply element opacity.
- Icon overrides retain the shared `20px` icon size and information-panel colors, spacing, border, and typography. Do not create an alternate banner style for a lock icon.
- Section guidance uses the shared `section-guidance` spacing class, with `12px` before the following content.
- Keep informational guidance non-dismissible and its decorative icons hidden from assistive technology. Changing an icon must not change severity, accessibility semantics, or control behavior.
- Preserve the separately owned behavior and rich layout of confirmation dialogs and dismissible error alerts; an icon override is not a reason to redesign those surfaces.
- Actionable wording concerns use the shared warning variant with existing amber theme tokens and the local AI-issue icon. Do not recolor ordinary assessment, scoring, or help guidance merely because a separate warning exists.

## Assessment Details

Use one shared assessment renderer in both detail views, including incremental refreshes in Candidate Details.

Render the section contents in this order:

1. The `Assessment Details:` heading and its Assessment Details Legend action.
2. A non-dismissible assessment-context information panel.
3. The three metric cards.
4. The Rule Value and Review Risk factor groups.

### Assessment Context

- Use the existing information-panel component, local information icon, and semantic theme tokens. Do not use a loose explanatory paragraph or add a dismiss button.
- Always begin the explanation with the bold label `Assessment:`. Keep freshness in the body rather than changing this label.
- Place `12px` between the heading and information panel, `12px` between the panel and metric strip, and `16px` between the strip and factor groups.
- When current evidence is unavailable, retain the validated original priority score, seven factors, rationale, applicability, and related coverage. Never fabricate replacement values or present the original assessment as current.
- Use this original-evidence message, substituting the recommendation from the original assessment:

> **Assessment:** Priority and factor scores describe the original rebuild proposal, whose recommendation was {recommendation}; they do not validate the maintainer-edited wording. Token Cost and Token Headroom reflect the current draft.

- Saved edits retain original rebuild scores rather than requesting a new AI assessment. Identify edited wording as maintainer-edited without implying AI certification.
- Distinguish original AI priority and factor judgments from deterministic draft token calculations. Approval consumes the existing deterministic readiness checks, not saved-edit AI certification.
- Preserve keyboard dismissal, read-only factor evidence, and the shared Assessment Details Legend in both detail views.

### Metric Cards

Use these stable labels in every freshness state:

| Label | Value |
| --- | --- |
| `Priority Score:` | The displayed assessment's priority score |
| `Token Cost:` | The current staged action's signed token delta |
| `Token Headroom:` | The projected remaining capacity after the current staged action |

- Do not add `Original` or `Draft` to metric labels. Explain freshness in the context panel.
- Keep all three cards in one equal-width row at supported laptop and desktop widths, with a `12px` gap.
- Keep each label and value inline and baseline-aligned, with a `12px` gap.
- Labels are white and semibold, with trailing colons and the existing uppercase metric treatment. Priority Score uses the shared priority colors; the token metrics retain their existing colors.
- Use the shared structural border token, `4px` corner radius, and `10px 12px` padding on each card.
- Token calculations follow the existing staged-action and complete-plan projection rules, including zero-cost non-mutating actions and replacement of an existing plan item's contribution. Renaming or regrouping metrics must not change those calculations.

### Assessment Details Legend

- Use the accessible label and tooltip `Show assessment details legend`. Open the shared dialog with the title `Assessment Details Legend` and the yellow local JSON brand icon. Resolve the displayed candidate and assessment from the invoking detail section, not another view's selection.
- Explain Priority Score, Token Cost, and Token Headroom in short, plain-language descriptions. Indent descriptions and their color keys by `12px`, retain Title Case section headings with colons, and separate the metric explanations from Rule Value and Review Risk with one structural divider. Both factor sections have their own description followed by an `Assessed Value:` or `Assessed Risk:` color key.
- Give Priority Score an `Assessed Priority:` key: gray `Low payoff`, gold `Potential value`, blue `Promising`, and green `Strong`. Apply those colors at scores 0-25, 26-49, 50-75, and 76-100 respectively. These are advisory priority bands, not measured effectiveness, approval gates, or a reason to ignore risk. Show meaning labels and colored lines in the dialog, not numeric ranges or color-name labels.
- Color Rule Value bars gray at ratings 0-2, blue at 3, and green at 4-5, with the key labels `Low`, `Moderate`, and `Strong`. Keep Review Risk bars green at 0-2, gold at 3, and red at 4-5, with `Low`, `Moderate`, and `High`. All factor numbers remain the same muted gray as their descriptions; only the bars carry these colors.
- Keep the calculation under a collapsed `Why does this rule have a priority score of {score}?` disclosure. Use the existing right-aligned `24px` down/up chevron treatment, custom tooltip, and expanded-state accessibility. Show `Factor`, `Rating`, `Weight`, and `Points` on one line; leave factor names left-aligned and center the numeric headers and cells. Derive contributions and the total from the same weighted factor definitions as Priority Score, preserving the existing zero floor and original-assessment provenance.
- Keep styling in named `assessment-legend-*` and semantic priority/value/risk CSS classes. Reuse existing palette variables for both score/bar colors and legend swatches; do not copy browser-prototype overrides, inline styles, or separate per-dialog color values into production. JavaScript supplies data, class selection, and disclosure behavior. Preserve the shared modal inset and let only its body scroll when expanded content exceeds the viewport.

## Hosted Wording Comparison

- Keep Current Hosted Rule and Proposed Hosted Rule adjacent, with the existing `12px` comparison spacing and no divider between them.
- Current Hosted Rule displays the shared blue semibold ID and catalog lifecycle status only. AI recommendations belong to Proposed Hosted Rule, not the existing rule.
- Show the rebuild recommendation beside unchanged saved Proposed Hosted Rule wording, or `Maintainer edited` only after different wording is successfully saved. Unsaved typing does not change the pill, assessment, or rationale. Defer uses the same amber border/fill palette and white foreground as warning status pills. Retain the underlying assessment and the maintainer's independent selected action.
- Put one non-dismissible rationale information panel immediately below the Proposed Hosted Rule heading and above its wording surface.
- Keep the Proposed Hosted Rule title left-aligned and its recommendation pill right-aligned in read-only Assessment Details. Preserve the editable header's status and action alignment through the shared auto-margin layout.
- Use `Assessment rationale:` for unchanged proposals and `Original assessment rationale:` for edited wording, preserving the exact rebuild rationale.
- Candidate Details retains the proposed editor and explicit Save/Reset controls. Saving performs no relationship discovery, scope review, adjudication, or reassessment.
- Derive Save availability from editor text differing from the latest successfully saved wording. Typing updates dirty controls and retry validity in place, without rebuilding assessment evidence, Rule Issues, Plan, or Preview. Persist a staged wording change before committing its saved state; failures preserve the previous saved text, pill, and unsaved buffer. Reject intervening draft or editor changes rather than overwriting them.
- Render recommendation and validation pills together in one right-aligned `.proposed-rule-statuses` group with an `8px` internal gap and wrapping at narrow widths, before a compact Save/Reset action group. Keep both icon buttons at their existing hit-area size with no extra internal gap; preserve the `10px` separation from the pills. The renderer owns this structure so view changes need no observer or repair pass. Reset uses the pinned Codicons `debug-restart` symbol and tooltip `Reset rule to original`.
- Shared disabled styling covers native `disabled`, `aria-disabled="true"`, and `.disabled` controls: icon buttons fade consistently, retain a default arrow cursor and their accessible names, and receive no hover decoration or tooltip. The shared tooltip owner and display functions reject disabled controls and ancestors, including a control disabled while its tooltip is pending. Do not add Save-, Reset-, or rationale-specific disabled rules.
- Assessment Results displays the same saved proposed wording as read-only evidence.

### Shared Tooltips And Protected References

- Use the shared tooltip controller for authored explanations and truncated text. Show after the existing `500ms` delay. Center hover tooltips horizontally on the captured pointer entry X and keyboard tooltips on the control. Keep vertical spacing fixed above or below the invoking control, independent of pointer Y. Use the shared CSS gap and viewport inset for default flipping and clamping. An explicit above-only owner retains its above gap even when space is limited, allowing top-edge clipping rather than flipping below; horizontal clamping remains active. Automatic truncation tooltips must not create a competing owner inside an authored tooltip owner, and rescans must remove stale nested markers. Movement during the opening delay does not replace the entry X; once visible, movement within the same trigger does not dismiss, reposition, or restart the tooltip.
- Treat the trigger and visible tooltip as one hover region. The visible tooltip accepts pointer hover without taking keyboard focus. Use a cancellable `150ms` close grace to cross the gap between them, and dismiss only after leaving both regions and removing focus from the trigger.
- Escape dismisses the tooltip without moving pointer or keyboard focus. Keep it suppressed during further movement inside the same trigger; a fresh hover entry or keyboard-focus cycle can show it again. Preserve existing click, resize, and disabled-control safeguards.
- Keep the shared opaque dark surface, `--muted` border, and compact shadow. Do not add an oversized fade or protected-rule-specific tooltip presentation.
- Protected Rule Issue references show `Protected` and `Immutable`, never an optional `Keep` action. Derive the protected-reference class from protected catalog identity or status. Render their text with `--disabled-foreground`, a default arrow cursor, and text selection intact; do not mark the whole reference as a disabled control. Neither pill nor the rule body has a protection-explanation tooltip or extra tab stop.
- All classifications in the Protected issue category display one shared information panel immediately below the warning. It explains editing the protected source file directly in the repository, then relaunching with `-Rebuild` to refresh the snapshot and analysis, including the potentially significant assessment and Rule Issue processing time. Ordinary relationship issues do not display this notice. Dismissing the warning leaves the information panel visible at the existing pane inset without an extra leading gap. Displaying the notice never edits a rule, runs a rebuild, or changes approval readiness.

### Shared Rendering Geometry

| CSS Metric | Default | Shared Consumers |
| --- | --- | --- |
| `--detail-pane-inset` | `12px` | Detail pane top padding and adjacent warning/information-panel spacing |
| `--section-gap` | `16px` | Equivalent Rule Issue section headings and section separation |
| `--section-label-gap` | `10px` | Section heading-to-content separation |
| `--panel-padding` | `14px` | Rule comparison, assessment, canonical wording, and recommendation content |
| `--tooltip-gap` | `6px` | Tooltip clearance above or below the invoking control |
| `--tooltip-viewport-inset` | `8px` | Tooltip clamping, initial placement, and maximum width |
| `--tree-row-height` | `40px` | Candidate and Assessment row styling and hierarchy model defaults |
| `--line-height-body` | `--line-height-default` | Body text in rule and information panels |

- CSS owns these values. Runtime positioning and hierarchy adapters consume the CSS metrics rather than repeat numeric defaults. Explicit per-node heights remain available for variable-height rows.
- The shared heading rule owns the leading section gap. A comparison followed by a section heading does not add a competing trailing margin. Preserve comparisons without a following heading.
- Preserve intentional optical alignment for Back to Top and Scroll to Latest icons, native glyph dimensions, pixel-aligned borders, and measured virtualization geometry. These are not generic spacing inconsistencies.

### Original Proposal Restoration

- Enable Reset whenever either the editor wording or saved wording differs from the original proposal in the loaded assessment bundle. Saving an edit disables Save but leaves Reset available. Manually typing the original wording does not conceal a still-saved edit from Reset.
- Confirm explicit Reset before replacing the selected rule's saved wording with that original baseline. Persist the reset atomically, then restore the editor and pill and disable Save and Reset. Retain the selected Details view, independent rationale, Plan membership, applicability override, and retirement intent; invalidate an unavailable lifecycle action rather than silently choosing another action. A failed reset preserves the previous saved rule and unsaved buffer.
- Returning manually to the original wording requires explicit Save. Preserve independent rationale and retirement selections; restoring wording does not choose or approve a lifecycle action.
- Missing or stale baseline evidence remains invalid. Reset does not manufacture a successful assessment or bypass promotion safeguards.

### Shared Modal Dialogs

- Use `.modal-dialog`, `.modal-dialog-heading`, `.modal-dialog-title`, `.modal-dialog-content`, and `.modal-dialog-actions` for shared native-dialog structure. Keep scoring-specific data attributes and handlers independent from common presentation. Shared body text uses `--ink`; confirmation and warning headers use `.modal-dialog-warning` with the existing amber title, icon, and close-X treatment across icon families.
- Reuse existing button classes rather than add local palettes or hover overrides. The Reset confirmation uses blue `.button.primary` Cancel and green `.button.review` Reset to Original, including their existing lighter hover borders. Other confirmations retain their action-appropriate variants.
- Reset title: `Reset Rule to Original?`. Body: `Restore the original proposed wording for {ruleId}?` followed by `This will replace the saved wording for this proposal.` Render the rule ID using the shared blue `.rule-reference` class. Do not add prototype notices or narrate the unchanged Details location.
- The close X and Cancel share dismissal without mutation; Escape and backdrop dismissal have the same outcome. Only explicit confirmation invokes Reset. Preserve keyboard focus and responsive bounds.

### Rule Resolution Dialog

- Compare the complete pending decision with the immutable original assessment baseline: action, wording, rationale, retirement selections, and implementation models. Show Pending Resolution on the left and Baseline Decision on the right, or one Baseline Decision panel when they match completely. Stack panels on narrower windows and align their rationale rows on desktop.
- Match the main dialog header to the application header and retain the amber Codicons `git-branch-conflicts` icon. Reset Dialog uses `debug-restart-frame` and restores the complete opening decision. Restore Rule to Baseline uses `discard` and copies the original assessment into the editable pending decision.
- Keep wording read-only in the modal; Details owns wording edits. Only Rule Action and Resolution Rationale are editable here. Action pills and rationale summaries belong to their respective panels and update without recreating unchanged DOM.
- Initialize from the current effective decision, not an unapplied assessment recommendation. An active retained rule without a saved decision starts at No Change with its current catalog wording. The baseline panel remains the original assessment, not an invented accepted decision.
- Show No Change only when the prospective complete decision permits it. Selecting another action alone does not hide a still-valid No Change option.
- Require nonblank bounded rationale for changed decisions other than No Change. An exact original-baseline revert may restore its original empty rationale and remove the Plan mutation.
- Open with keyboard focus on Cancel after the complete dialog is assembled. Cancel, X, Escape, and backdrop dismissal preserve saved work and restore focus to Resolve.
- Save the chosen fields and valid mutation membership atomically. Reject stale source, draft, editor, identity, protected-rule, and lifecycle state; failed persistence preserves the draft. CODEOWNER-confirmed mutation choices enter the Plan but still need the existing current relationship review and approval gates. Saving never certifies relationship evidence.

### Shared Issue Presentation

- Keep unchanged New Workbench category tabs, issue rows, detail content, and icons mounted. Reselecting the current issue does no rendering; selection, wording, status, and recommendation progress update only affected content without resetting reading position or rebuilding unrelated controls.
- Use the shared gray `--accent-soft` background for hovered and selected issue rows across categories. Unselected rows return to their normal surface when the pointer leaves; selected rows retain the highlight.
- Render rule IDs embedded in issue-list descriptions with the same shared blue, semibold reference styling as the ID labels. Preserve neutral surrounding text, title casing, and ellipsis.
- Show no redundant category pill on unresolved list rows; resolved rows retain their Resolved marker.
- Put the issue status banner above the blue `Rule Issue / <type>` header and issue title. Keep divided sections in one scrollable detail body. In Rule Issues, Candidate Details, and Assessment Results Details, inset each section's contents `12px` from its heading without indenting its divider.
- Show an applicable relationship recheck as a separate row with its own status, checker rationale, and two quoted passages. For an unresolved, eligible partial overlap, offer **Keep Both as Written** with confirmation and an optional note, or **Edit Wording**. After confirmation, show **Kept Both as Written**, the optional amber note beneath **Decision Note:**, and the saved evidence. This view is read-only. Later wording edits start in the rule's Details editor and invalidate the old check as usual.
- Let the maintainer pick an editable rule and change its complete saved wording directly. Keep Back, Undo, and Save at the right of the Maintainer Decision heading in that order. Back preserves unsaved input, Undo restores the last saved text without leaving the editor, and Save requires changed, nonblank wording. Do not add a preview step, select a rule action, or run a check on save. Protected rules are read-only.
- Replace resolved recommendation and Resolve controls with How This Issue Was Resolved, Original Conflict, current projected outcomes, saved decisions, and their evidence. Show saved-versus-issue wording only when it differs. Highlight metadata changes only when the original assessment proves the difference.
- Accepting an applicable complete recommendation resolves the issue unless a known current conflict or genuine remaining validation need prevents it. Do not invent a fresh pairwise comparison obligation merely because retained owners were not compared with each other. Issue resolution does not establish publication readiness.
- Retain original issue rows and category tabs after resolution. Derive pending counts, Resolved, and Needs Review from one current projected-catalog owner; exclude resolved rows from pending counts, not from history. Unchanged off-Plan evidence remains unresolved, protected/integrity blockers remain unconditional, and stale or ambiguous choices cannot establish resolution.
- Keep the normal resolved-row background; change only its left edge and status pill. Reuse the wording panel's dark green surface and neutral body text for `.banner-success`, with semantic green heading, border, and `git-pull-request-done` status icon.
- Separate **Related Rule Issues** from **AI-Detected Duplicates, Overlaps, and Conflicts** in both Details views. Opening a related issue selects that exact issue and clears the Rule Issues search only if it hides the target. Switching tabs normally preserves the search. Outside-plan recheck comparisons appear only in the latter disclosure, with independently emphasized counts, a standard header count badge and chevron, and `8px` between rows. Keep its summary visible when collapsed. Each comparison opens its own read-only modal with the saved rationale and exact quoted passages identified by rule ID; closing returns focus without starting a check, changing a decision, or navigating away.
- Render Suggested Consolidated Wording with a trailing colon and a leading `edit` icon. Its right-aligned `copy` control uses light mint at rest and semantic green on hover/focus, no background highlight, and no added header height. Copy remains advisory and enabled when actual wording exists; empty or failed writes report feedback without clearing or reading the clipboard. Confirm success only after the write completes.
- Display shared tooltips in Title Case through one CSS rule, preserving stored labels and quoted evidence. Keep palette, icon sizing, alignment, and banner variants shared rather than duplicated per view.

### Rule Issue Category Paging

- Recalculate category-tab fitting from the pager container's actual width, including splitter drags and other layout changes, rather than only browser-window resize events. Height-only changes must not reset manual paging.
- Show every tab and hide both chevrons when the complete tab row fits. Otherwise, show complete labels and counts, preserve tab order, and reveal the selected category after automatic reflow.
- Back-fill spare space on the final page with preceding tabs that still fit, so selecting the final category does not unnecessarily isolate it. Overlapping pages may repeat a neighboring tab, but manual Previous and Next navigation must remain stable until another width change.

### Shared Rationale Fields

- Use `renderRationaleField`, `.rationale-field`, and `syncRationaleCounter` for decision, resolution, and new or saved override rationale controls. Keep the label, textarea geometry, spacing, counter, and accessible associations in this shared implementation.
- Callers own their values, limits, labels, placeholders, read-only and disabled states, action buttons, and persistence handlers. Counters reflect the actual field length and maximum, including after Reset; read-only saved overrides may omit the counter.

### V1 Editing And Promotion

- Preserve exact maintainer wording on Save and reload without any saved-edit AI request. Discard retired relationship-check metadata when loading local sessions, not the associated wording or decisions.
- Keep original rebuild assessment scores and published Rule Issues as evidence. Edits do not add, replace, hide, resolve, or certify that relationship snapshot.
- Keep AI Assistance independently available for copy-only advice. Assistance does not save, select, approve, or change draft validation.
- Require valid explicit lifecycle actions, rationales, implementation resource types, and saved wording. Invalidated lifecycle choices become missing actions rather than discarding edited wording or selecting a replacement action automatically.
- Promotion preview displays `Rule wording` as saved or unsaved. Relationship review is an explicit operation, separate from wording Save and recommendation acceptance. Retain its current status, findings, progress, cancellation, and recovery without restoring automatic saved-edit orchestration or assessment certification.
- Preserve the published Rule Issues approval gate, mutation-target uniqueness, protected-rule boundaries, and authenticated maintainer authority.
- Apply published Rule Issue recommendations only through an explicit maintainer command. Persist the complete recommendation atomically, protect concurrent draft changes, and leave the original draft intact on persistence failure. Do not evaluate the projected selection again.
- Keep Details scrollbar behavior and implementation-only Legacy, Typed, and Framework applicability controls unchanged. Preserve explicit retirement intent through local saves and reload.

### Promotion Plan

- Show every planned Hosted rule mutation, including retirements attached to another saved decision. Keep the owning candidate row for Exclude, Defer, No Change, and pending choices; each attached retirement is an always-visible child directly beneath it.
- Render children with their affected catalog rule ID, `Retire` action, and a relationship description rather than another candidate's assessment title or score. Source and Type describe the owning decision. Both row activation and readiness correction return to that decision, including keyboard activation.
- Indent the child heading by `24px`. Put the shared `link` Codicon before its ID, using the logo's `#FFFF00` yellow, native geometry at `20px`, an `8px` gap, and the accepted `1px` downward optical adjustment. Align its description beneath the ID. Parents have no link icon.
- Preserve standard dividers and native hover/focus behavior on every row, including the boundary between parent and child. Do not collapse or hide children independently.
- Keep Undo only on parent rows. Its case-preserving tooltip names the owning decision and, when applicable, all linked changes. The child relationship tooltip describes the primary action and linked retirements, using singular/plural wording and the Oxford comma; it does not repeat Undo instructions.
- Split each displayed token delta into its primary action or child retirement contribution. Child impact is an em dash, not an invented assessment. Cost sorting retains the existing combined decision delta; other sorting and attention filtering keep each complete decision group together.
- Count displayed entries in the Plan activity/statusbar and attention badges. Undo menu counts remain unique decisions, identified as such. Readiness, conflicting-target detection, approval, persistence, and scoped Undo retain their existing decision-level owners and safeguards; duplicate mutation requests remain visible and blocking.

### Review Changes

- Balance the title and close icon vertically within the menu header, with equal top and bottom spacing. Keep the existing side padding and inset header divider.
- Place Approve & Export in a `.preview-approval-actions` footer that owns its top divider and spacing independently of the requirement rows. Do not special-case the final row or change the button's own border; adding, removing, or reordering checks must preserve that section boundary.
- Show the server-validated GitHub login read-only, without an `@` prefix. Remove the editable Approver Name control. A typed or imported legacy display name never satisfies approval identity or replaces verified export attribution.
- Require a CODEOWNERS-validated identity for approval. Refresh server context before export, and use that verified login for both identity and display name. Keep a missing or unauthorized identity blocked with no manual fallback; approval metadata is not a new repository-write authority.
- Render passed checks with the existing green check, correctable pending checks with the amber warning, and hard failures with the red outlined circle-X and red value. Successful rows are noninteractive. Pending rows are native keyboard-operable correction buttons, not explanatory tooltips.
- Give hard-error rows the shared custom tooltip on hover and keyboard focus, plus an accessible description. Identity errors retain the logged-in username when available and explain failed CODEOWNERS authorization in the tooltip.
- Missing or invalid original rebuild evidence for selected Plan items is a hard failure: show `Not available`, block approval, and instruct the user to close Workbench, relaunch with `-Rebuild`, and reload. Do not offer an in-app repair link or run a rebuild automatically. An empty Plan alone is not missing evidence; its separate Plan requirement remains pending.
- A correction command closes Review Changes, opens the appropriate tab, reveals the first affected item in the destination's stable order, scrolls only its owned pane, and focuses the correction control. Missing Plan actions lead to Candidate Sources; no decisions are selected, changed, saved, or approved automatically.
- Resolve affected Plan items in the existing Plan sort order. Rule Issues uses the current category first, then the existing category order, and clears only the obstructing issue search. Clear an obstructing source query when opening a specific candidate control.
- Preserve unsaved wording. Its own warning returns to the same buffer and caret; unrelated correction navigation must require Save or Reset rather than discard it. Keep the menu open through ordinary Preview rendering, and close it only through dismissal or leaving Preview.
- Treat Review Changes as a click-opened non-modal popover. Dismiss on an outside click or user-driven outside scrolling, including wheel, touch, keyboard scrolling, and scrollbar interaction, while allowing the underlying click or scroll to continue normally. Keep it open for inside interactions, pointer-leave, ordinary rerenders, and programmatic scrolling. Retain Escape, the close icon, and the Review Changes toggle as explicit dismissal controls.

## Maintainer Override

- Assessment Results follows the same title, guidance, then controls pattern as Candidate Details.
- Place one non-dismissible shared information banner immediately beneath `Maintainer Override:` and before the override summary, saved record, or editing controls.
- Pass the existing local lock icon to the shared banner renderer. Do not repeat the notice beneath the controls or retain a separate read-only-boundary style.
- Before an override is saved, preserve this wording:

> The AI assessment is read-only. A maintainer override records a separate correction without erasing the original result.

- For saved and editing overrides, preserve this wording:

> The AI assessment is read-only. This provisional maintainer correction does not erase the original result.

- Preserve override eligibility, rationale editing and cancellation, save and removal behavior, maintainer attribution, and the original AI assessment.

## Rule Actions

Rule Actions belongs only to Candidate Details.

- Render one heading: `Rule Actions: {hostedRuleId}`. The ID uses the existing blue semibold rule-reference style and comes from the candidate's effective generated identity.
- Do not render a second `RULE:` title bar.
- Put a non-dismissible information panel directly beneath the heading, with `12px` before the controls.
- Preserve status-dependent guidance: normally, `Choose one action. Hosted catalog status determines which actions are available.` When identical wording makes Update unavailable, retain that specific explanation.
- The controls sit directly in the section. A layout-only wrapper may arrange them, but must not add an outer subcontext background, border, rail, or padding.
- Keep individual control-group surfaces, status-constrained action choices, selected values, disabled states, retirement options, and plan semantics unchanged.
- Consume valid actions from the shared decision owner and list them alphabetically. Edited wording cannot retain `No Change`; removing that invalid choice must not silently choose another action or discard the editor buffer. Selecting a changed-rule action requires an explicit nonempty decision rationale before its save can complete.
- Beneath `Rule Applies to Resource Type(s):`, show a non-dismissible information panel stating `Resource types apply only to implementation rules.`
- Resource types remain editable only for implementation rules with Add or Update selected. The guidance does not broaden that eligibility.

### Decision Rationale

- Keep the label, existing icon-only Save control, accessible name, tooltip, and plan-return behavior.
- Use the same shared editor-surface class as Proposed Hosted Rule for background, border color and width, corner radius, padding, and text styling.
- Generic form-textarea styling must not override a shared evidence editor. Fix that CSS ownership relationship rather than copying properties into a rationale-only rule.
- Preserve the saved and staged text, disabled behavior, placeholder, `500`-character limit, live count, fixed `84px` height, disabled resizing, and vertical overflow behavior.
- Styling must not enable a disabled field, save a decision, change an action, or invoke evaluation.

## Regression Coverage

- [The storage and startup journey](../NewRegression/workbench/playwright/journeys/storage-isolation.journey.cjs) covers `WB-UX-STARTUP-001`: delayed SQL and model loading, ignored early Plan/Preview/capacity navigation, inaccessible loading editors, available Close, failure recovery, and unchanged saved work.
- [The saved-assessment journey](../NewRegression/workbench/playwright/journeys/saved-rule-assessment.journey.cjs) enforces the shared layout, exact labels, spacing, borders, typography, editor parity, and read-only Assessment Results boundary, including the lock-icon banner before and after an override is saved, edited, or removed.
- `WB-UX-DETAILS-001` owns the shared visual contract. `WB-UX-DETAILS-002` and `WB-UX-DETAILS-003` retain current-result projection and original-evidence freshness coverage.
- Exercise current and original-evidence states in both views, including unsaved, inflight, failed, stale, and restored evaluation contexts.
- Retain focused action, generated-identity, persistence, and relationship journeys when selectors or owning controls change.
- [The relationship journey](../NewRegression/workbench/playwright/journeys/relationship-review.journey.cjs) covers `WB-UX-RELATIONSHIPS-001`: shared Details/Plan freshness, valid action and rationale controls, static success pills, explicit retry and dismissal, fix-first failures, cancellation, and stable normal-motion waiting controls.
- [The Plan Undo journey](../NewRegression/workbench/playwright/journeys/plan-undo-menu.journey.cjs) covers complete linked-mutation visibility, normal-motion layout, child navigation, parent-only Undo, unique ownership-scope counts, and preservation of unrelated saved work.
- During UX implementation, use the focused owning checks. Complete Hosted validation remains a separate maintainer-authorized final step.
