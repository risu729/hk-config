# 4. Lint GitHub Actions with arbitre only, pedantic, online in CI

## Status

Accepted (2026-12-18), amended 2026-12-19 (online checks in CI only)
and 2026-12-24 (hk builtin)

## Context

The `github-actions` group ran jactionlint, pinact, ghalint (workflows and
actions) and zizmor. jactionlint 3.0.0 was renamed to
[arbitre](https://github.com/jdx/arbitre) and can no longer be installed as
`jactionlint`: mise's registry entry for that name accepts only releases signed
by the old repository's tag workflow. arbitre is a mise registry tool from mise
2026.12.11.

arbitre has a rule for every zizmor audit
([zizmor-parity.md](https://github.com/jdx/arbitre/blob/v3.0.0/docs/zizmor-parity.md)),
and its pedantic profile covers most ghalint policies, in workflows and in
`action.yml` files: excessive permissions, `secrets: inherit`, pinned actions
and images, GitHub App tokens, `shell`, `timeout-minutes` and
`persist-credentials`. It does not cover three:

- ghalint requires `permissions` on every job of a workflow with several jobs;
  `missing-permissions` accepts workflow-level permissions.
- ghalint rejects a secret in a job's `env` when the job has several steps;
  arbitre reports it only with `workflow-secret-scope: {job-level: true}` in
  `.github/arbitre.yaml`.
- ghalint counts `${{ github.token }}` in the workflow-level `env` as a secret;
  arbitre does not.

## Decision

- The `github-actions` group is `arbitre` + `gh-actions-lock`. `zizmor`,
  `ghalint` and `ghalint-action` are removed;
  [ADR 0005](0005-lock-github-actions-with-the-workflow-lockfile.md) replaces
  `pinact` with `gh-actions-lock`.
- The `arbitre` step runs `--profile pedantic --strict-exit`. The online
  checks (`--online`) ask GitHub about the actions used (impostor commits,
  advisories, version comments); a lookup that GitHub does not answer only
  warns. A new advisory or a moved tag can fail CI with no file changed, as
  zizmor's online audits already could.
- The online checks run only in CI (risu, 2026-12-19; on 2026-12-18 they ran on
  every path). The `arbitre-online` step sets `ARBITRE_ONLINE=1` under the hk
  profile `ci`, and `arbitre` is skipped there; CI passes `--profile ci` to
  the hk command and `GITHUB_TOKEN` to the step. The flag, not `HK_PROFILE`
  in the step env, keeps the profile to that one hk run: a step env also
  reached a test that plans hk in a consumer's CI step (risu, 2026-12-19 15:37
  UTC). In pre-commit hooks they cost about 4 s per run even
  when every lookup fails, as in a cloud agent session whose proxy refuses the
  GitHub API (3.9 s against 0.1 s offline), and a lookup that times out waits 20
  s. arbitre's hook guide also keeps them out of pre-commit unless a token is
  always set. risu chose an hk profile so that one switch covers every check
  that calls the GitHub API; hk cannot change a step's command or env by
  profile, so the profile selects one of two steps.
- The three ghalint policies above are given up.
- The step checks every `**/action.y*ml`, as `ghalint-action` did, so a
  published root `action.yml` is linted too.
- arbitre 3.0.0 did not see the values of `case()` in a concurrency group
  ([jdx/arbitre#445](https://github.com/jdx/arbitre/issues/445)). Repositories
  ignored the findings it caused with `# arbitre ignore=` and a link to the
  issue. arbitre 3.1.0 fixes it, and the ignores were removed with the bump to
  3.1.0.

## Consequences

- A major release. The pick key `jactionlint` becomes `arbitre`. Consumers
  install `arbitre` instead of `jactionlint`, drop the `zizmor` and `ghalint`
  pins, and need mise 2026.12.11 or later (`min_version`, CI). Every
  `action.yml`, including a published root action, is now checked with the
  pedantic profile.
- The step amends hk's `arbitre` builtin
  ([jdx/hk#2095](https://github.com/jdx/hk/pull/2095), hk 2.18.0). It overrides
  the glob, the commands (pedantic, `--strict-exit`), `SHELLCHECK_OPTS` and the
  tests, which expect the `default` profile. It keeps gcc diagnostics instead of
  the builtin's SARIF: without its progress display (`--no-progress` or no
  terminal), hk prints the raw SARIF log of a failing run.
