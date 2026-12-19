# 5. Lock GitHub Actions with the workflow lockfile instead of pinact

## Status

Accepted (2026-12-18)

## Context

The `github-actions` group ran pinact, which requires every `uses:` to be a full
commit SHA with the tag in a comment (`actions/checkout@<sha> # v7.0.1`), and
the shared Renovate preset pinned action digests
(`helpers:pinGitHubActionDigests` from `config:best-practices`).

GitHub's
[workflow dependency lockfiles](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles)
became
[generally available](https://github.blog/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/)
on 2026-10-28. [gh-actions-lock](https://github.com/github/gh-actions-lock)
writes `.github/workflows/actions.lock`, which records, for every workflow, the
commit that each action ref resolved to, including the actions that composite
actions use. For a workflow that the lockfile lists, GitHub Actions requires
every dependency to be in the lockfile and runs the recorded commit. hk 2.17.0
ships a `gh_actions_lock` builtin. Renovate (since 44.24.0; read at 45.40.1)
regenerates the lockfile when it updates an action, and skips digest pinning in
the workflows that the lockfile lists and in `action.yml` files. arbitre accepts
a tag in `uses:` when the lockfile pins it, and its `actions-lock` rule reports
where the lockfile and the workflows disagree.

The lockfile only follows same-repository actions referenced as `$/path`, never
`./path`, and does not lock reusable workflows of other repositories or
container images.

## Decision

- The `github-actions` group is `arbitre` + `gh-actions-lock` (risu,
  2026-12-18). `pinact` is removed from the catalog.

- `uses:` carries an exact release tag (`actions/checkout@v7.0.1`), and commit
  SHAs live only in `actions.lock`. This also applies to same-repository
  composite actions such as a `.github/actions/setup/action.yml`: the lockfile
  records their actions under every workflow that runs them.

- Same-repository actions are referenced as `$/path`, so the lockfile records
  the actions they use.

- A published action of risu's own, such as wrangler-deploy-action's
  `action.yml`, would also use tags (it has no `uses:` today): its callers are
  risu's repositories, whose lockfiles record its actions transitively.
  gh-actions-lock advises SHAs in a shared action because callers may have no
  lockfile; revisit this if such an action gets callers outside risu's locked
  repositories.

- renovate-config no longer pins action digests.

- The `gh-actions-lock` step uses hk's builtin: `check` is the offline
  `gh-actions-lock --verify-local`, and `fix` resolves missing entries through
  the GitHub API. Its glob is widened to every `**/action.y*ml`, because a `$/`
  action can live outside `.github/actions/`.

- CodeQL's `actions/unpinned-tag` query credits the lockfile only for a `uses:`
  in a workflow file that the lockfile lists
  ([Lock.qll](https://github.com/github/codeql/blob/main/actions/ql/lib/codeql/actions/Lock.qll)),
  so it reports every tag in an `action.yml`. A repository with a
  same-repository composite action excludes that query in the CodeQL workflow's
  `init` step instead of going back to SHA pins (risu, 2026-12-19):

  ```yaml
  config: |-
    query-filters:
      - exclude:
          id: actions/unpinned-tag
  ```

  arbitre's `unpinned-uses` and the `gh-actions-lock` step still check the
  pins there. CodeQL runs as a workflow (advanced setup), not as default setup,
  in every public repository (risu, 2026-12-19), so the exclusion lives in the
  repository ([CodeQL rules](../codeql.md)).

## Consequences

- A major release, together with
  [ADR 0004](0004-lint-github-actions-with-arbitre.md). Consumers install
  `gh-actions-lock` instead of `pinact`, replace SHA pins with tags, and commit
  `.github/workflows/actions.lock` in the same change, because arbitre reports a
  tag that no lockfile pins.
- A new or changed `uses:` needs `hk fix` (or `gh actions-lock`) with network
  access before commit; the check fails until the lockfile has the entry.
- The offline check does not prove provenance: it does not see a tag that moved
  upstream. The runner runs the locked commit, and arbitre's online
  `actions-lock-drift` rule (in CI) compares the pins with GitHub. A workflow
  the lockfile does not list is not held to it; GitHub's "Require lockfile"
  policy is a separate opt-in setting; without it, the `gh-actions-lock` and
  arbitre steps are what keep every workflow listed.
- The lockfile format and Renovate's support are still marked experimental
  upstream. A format change shows up as arbitre and gh-actions-lock findings,
  not as silently unpinned actions.
- Reusable workflows of other repositories would stay unlocked; none of risu's
  repositories call one.
