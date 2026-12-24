# 8. Keep every shared check here and call the repository repo-checks

## Status

Accepted (2026-12-24)

## Context

The repository started as `hk-config`, with hk presets and Pkl helpers. It now
also holds the shared `tombi.toml` and `.ryl.toml`, scripts that check
repository conventions, and a GitHub Action that audits mise tools. The name no
longer described the contents, and nothing said where the next shared action
should go ([#392](https://github.com/risu729/hk-config/issues/392)).

A consumer pins one release for all of it. Renovate opened two update pull
requests per release in each consumer that also calls the action, one for the
presets and one for the action, even when the action had not changed.

## Decision

risu approved the name, the split from the handbook, what stays out and one
update pull request per release. The items marked _default_ fill in the rest and
can change without a new decision from risu.

- The repository holds the checks that other repositories run against their own
  files and tools, with the settings those checks need. That covers linters,
  formatters, repository conventions and the mise advisory audit.
- The rest stays with its owner: deployment in
  [wrangler-deploy-action](https://github.com/risu729/wrangler-deploy-action),
  Renovate rules in
  [renovate-config](https://github.com/risu729/renovate-config), TypeScript
  settings in [tsconfigs](https://github.com/risu729/tsconfigs), and GitHub
  repository settings in infra.
- What people and agents read belongs in the
  [handbook](https://github.com/risu729/handbook). What a repository runs
  belongs here. Checks run in every consumer's hooks and CI at a pinned release,
  while the handbook is read at its latest `main` and is edited freely.
- _Default:_ the handbook keeps
  [`scripts/actions_lock.py`](https://github.com/risu729/handbook/blob/main/scripts/actions_lock.py).
  It works around a limit of agent sessions, and no repository runs it.
- The name is `repo-checks`. It names the purpose instead of a tool, so
  replacing hk would not make it wrong.
- _Default:_ a shared action or reusable workflow that is a check lives here
  under `.github/actions/` or `.github/workflows/`. One that is not a check gets
  its own repository. Workflows that only test or release this repository are
  not for other repositories to call.
- All parts share one version. renovate-config groups them, so a release opens
  one pull request in each consumer.

## Alternatives

- `lint-config` matches the names of the other shared configurations, but leaves
  out the audit and suggests settings only.
- `checks-config` reads as the settings of checks, not the checks themselves.
- Moving the action to its own repository separates its releases, at the cost of
  another repository for one small file. Reconsider it when the action needs
  releases that the presets should not follow.
- Merging into the handbook puts a rule and its check in one pull request. It
  would hold the prose to the review and release process of code that runs in
  every repository.

## Consequences

- Downloads through the old name are expected to keep working while no
  repository takes that name. GitHub does not document this; it was observed for
  another renamed repository. Never create a new `risu729/hk-config`.
- [GitHub does not redirect action calls](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository),
  so each caller of the audit action has to change its reference.
- Older ADRs, changelogs and pull requests keep the old name.
- Before changing a published path (`presets.pkl`, `helpers.pkl`, `oxfmt.pkl`,
  `tombi.toml` or `.github/actions/`), list its users: Pkl and tombi imports,
  `uses:` references, `actions.lock` files and the managers in renovate-config.
  The handbook describes
  [how to find them](https://github.com/risu729/handbook/blob/main/development/shared-config.md).
