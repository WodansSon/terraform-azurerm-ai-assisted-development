Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-COORD-PLANNING-EOF` as the final marker.

<a name="review-coord-001"></a>

### REVIEW-COORD-001: Build a deterministic coverage matrix before findings
- Rule: After the selected review scope is resolved and changed files are classified, the workflow must build a deterministic coverage matrix before findings are drafted or frozen.
- Rule: The workflow must load `.github/instructions/review-coverage-matrix.schema.json` to EOF before building the matrix.
- Rule: The coverage matrix must enumerate the applicable implementation file families, required lifecycle/control windows, required overlap surfaces, and mandatory issue-class checks for the current run.
- Rule: The coverage matrix must have a structured internal representation that conforms to `.github/instructions/review-coverage-matrix.schema.json`; prose intent alone is insufficient.
- Rule: The coverage matrix is part of review methodology, not an optional reviewer aid.

<a name="review-coord-001a"></a>

### REVIEW-COORD-001A: Matrix build and matrix completion are separate phases
- Rule: The workflow must build the structured coverage matrix before findings are drafted, but it must not require final matrix completion before the applicable workspace standards and scoped guidance needed for standards-dependent issue-class checks have been loaded.
- Rule: Matrix construction happens before standards-dependent finding analysis; matrix completion validation happens after the relevant contributor guidance, file-scoped instructions, and contracts needed for the required issue-class checks are available.
- Rule: Findings and routed roles remain blocked until the later completion-validation phase succeeds.

<a name="review-coord-005"></a>

### REVIEW-COORD-005: Active-file bias is forbidden for initial routing
- Rule: The active editor file, search result ordering, or PR wording must not decide the initial review route for committed or local review.
- Rule: The active editor file may be used only as a convenience after the deterministic coverage matrix is built.
- Rule: If the active file belongs to a required matrix row, review it when that row's fixed order is reached rather than jumping to it early.

<!-- REVIEW-COORD-PLANNING-EOF -->
