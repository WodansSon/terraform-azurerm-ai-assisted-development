Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-003-EOF` as the final marker.

<a name="review-scope-003"></a>

### REVIEW-SCOPE-003: Installer and script changes must consider cross-platform drift
- Rule: When PowerShell, Bash, installer entrypoints, or shared installer manifests change, review for cross-platform behavior drift.
- Rule: If a user-visible behavior or message changes in one installer path, check whether the corresponding PowerShell and Bash paths remain aligned when the workspace guidance expects parity.
- Rule: Pay particular attention to bootstrap versus release-bundle messaging, shared manifest usage, and command-line help examples.

<!-- REVIEW-SCOPE-003-EOF -->
