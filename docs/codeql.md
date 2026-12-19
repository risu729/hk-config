# CodeQL in risu's repositories

These rules apply to every public repository of risu's, this one included.
Each repository runs CodeQL in its own workflow, not through hk.

- CodeQL runs as a workflow, `.github/workflows/codeql.yml` (advanced setup),
  never as default setup, in every public repository (risu, 2026-12-19).
  Private repositories on GitHub Free or Pro
  [cannot use code scanning](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/private-repository-enablement).
- The workflow's `matrix.language` lists every CodeQL language that has at
  least one file of the repository's own, test fixtures included (risu,
  2026-12-19). Files synced from an upstream repository, such as the vendored
  skills in risu729/skills, do not count. The language names are `actions`,
  `c-cpp`, `csharp`, `go`, `java-kotlin`, `javascript-typescript`, `python`,
  `ruby`, `rust` and `swift`.
- A repository with a same-repository composite action excludes
  `actions/unpinned-tag` (see
  [ADR 0005](adr/0005-lock-github-actions-with-the-workflow-lockfile.md)).
