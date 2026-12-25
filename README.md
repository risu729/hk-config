# repo-checks

Shared checks for risu729 projects: [hk](https://github.com/jdx/hk) presets and
Pkl helpers, linter and formatter settings, repository checks and a mise audit
action. [ADR 0008](docs/adr/0008-scope-and-name.md) says what belongs here.

Design goal: **strict linters** (warnings as errors, stale suppressions
reported, pedantic modes where available) with **opt-in** step selection. hk
selects files. Tools enforce rules through CLI flags and configuration files
when needed.

See [AGENTS.md](AGENTS.md) for how to extend the catalog.

## Auditing mise tools in GitHub Actions

The [audit action](.github/actions/mise-audit/action.yml) runs separately from
hk. A local commit does not need OSV access. Follow the
[example workflow](.github/workflows/mise-audit.yml) and use
`risu729/repo-checks/.github/actions/mise-audit@<release>` in other
repositories. Pin the release with `gh actions-lock`. Pass `monorepo: 'true'`
for a mise monorepo with explicit config roots.

The caller checks out the project, installs mise without project tools and
uploads `${{ runner.temp }}/mise-audit.sarif` on success. Use a Linux runner
with Bash and jq. The caller owns the mise version and the code scanning
permission. The action warns with advisory IDs and fails on incomplete scans.
Keep the upload conditional on success so an incomplete report cannot close
alerts. See [mise audit](https://mise.jdx.dev/cli/audit.html).

## Usage

Use the latest hk. Replace `<version>` with a repo-checks release, such as
`12.0.0`. hk downloads the release's ZIP once and keeps it in
`HK_PKL_CACHE_DIR` ([ADR 0009](docs/adr/0009-publish-a-pkl-package.md)).

```pkl
amends "package://github.com/risu729/repo-checks/releases/download/v<version>/repo-checks@<version>#/presets.pkl"
import "package://github.com/risu729/repo-checks/releases/download/v<version>/repo-checks@<version>#/helpers.pkl"

steps = helpers.pick(new Listing {
  "github-actions"
  "tombi-format"
  "oxfmt"
})
```

Unknown step names fail at eval time.

Pick every catalog group and step that has files to check in the repository,
even if it is only one file: a repository with a single `README.md` picks
`rumdl`, and its `hk.pkl` alone is enough for `hk-validate` and the `pkl` group.
Steps that read any text file (`hygiene`, `betterleaks`) apply to every
repository. Pick a group by its key rather than listing all of its steps. Leave
out an applicable step only when it cannot run in the repository, and say why in
a comment in `hk.pkl` (risu, 2026-12-18).

`presets.pkl` sets `min_hk_version` and `recheck_after_fix` only. Assign
`steps = helpers.pick(...)` to use hk's implicit `check`, `fix`, and
`pre-commit` hooks. `check` checks files; `fix` fixes without staging;
`pre-commit` fixes and stages selected files while stashing unstaged changes.
Use explicit hooks to customize these defaults, or `helpers.standardHooks(...)`
to build them from picked steps.

`pick()` accepts **group keys** (whole group) or **step keys** (one step from
inside a group). When `oxfmt` is picked with formatters (`tombi`, `ryl`,
`rumdl`, or their `*-format` steps), conflicting paths are auto-excluded from
oxfmt. With `mise` or `mise-fmt`, the root mise config files that
`Builtins.mise.glob` matches are excluded too, so `mise fmt` alone formats them.
The same files are excluded from `tombi-format` (alone or in the `tombi` group),
so only one tool wraps arrays and formats comments. `mise fmt` formats
`mise.<env>.toml` only under its `MISE_ENV`.

If mise installs `aqua:oxc-project/oxc/oxfmt` instead of the npm package, wrap
your selection in `helpers.withNativeOxfmt(helpers.pick(...))`. Keep selecting
`"oxfmt"` as before. The standalone binary checks and fixes files directly; it
does not support the stdin diff probe. The same adapter is available from
`oxfmt.pkl` for consumers that pin an older preset.

### Pick a whole group

```pkl
helpers.pick(new Listing { "pkl" })  // pkl, pkl-format
```

### Pick specific steps only

```pkl
helpers.pick(new Listing {
  "pkl-format"  // not the pkl step
  "arbitre"     // with arbitre-online, not the whole github-actions group
})
```

A group with one tool is named after it
([ADR 0006](docs/adr/0006-name-groups-after-their-tool.md)), so `ryl` and `pkl`
name both a group and a step in it. `pick()` takes the group. To pick the step
alone, add it with `findCatalogStep`:

```pkl
steps = (helpers.pick(new Listing { "rumdl" })) {
  ["ryl"] = helpers.findCatalogStep("ryl", helpers.lintSteps())  // not ryl-format
}
```

### Examples

- [dotfiles/hk.pkl](https://github.com/risu729/dotfiles/blob/main/hk.pkl)
- [biwa/hk.pkl](https://github.com/risu729/biwa/blob/main/hk.pkl)

### Catalog keys

`pick()` takes these keys: a group key picks all of its steps.

#### Groups

| Key | Steps |
| --- | --- |
| `github-actions` | `arbitre`, `arbitre-online`, `gh-actions-lock` |
| `shell` | `shfmt`, `shellcheck` |
| `rust` | `clippy`, `rustfmt`, `cargo-deny` |
| `tombi` | `tombi`, `tombi-format` |
| `rumdl` | `rumdl`, `rumdl-format` |
| `ruff` | `ruff`, `ruff-format` |
| `ryl` | `ryl`, `ryl-format` |
| `mise` | `mise-fmt`, `mise-tasks`, `mise-lock`, `mise-policy` |
| `repository` | `required-files`, `forbidden-files`, `git-attributes` |
| `renovate` | `renovate-policy`, `renovate-config-validator` |
| `hygiene` | `newlines`, `trailing-whitespace`, `mixed-line-ending`, `byte-order-marker`, `fix-smart-quotes`, `check-merge-conflict`, `check-case-conflict`, `check-symlinks`, `destroyed-symlinks`, `forbid-submodules`, `check-shebang-scripts-are-executable`, `check-executables-have-shebangs` |
| `pkl` | `pkl`, `pkl-format` |

Pick `repository` and `renovate-policy` for the
[shared conventions](docs/adr/0007-check-repository-conventions.md).
For a preset or a complex local configuration, pick `renovate` in place of
`renovate-policy` and pin Node.js and `npm:renovate` in mise. The group runs
both the policy and `renovate-config-validator --strict`. Use it when several
custom managers, custom datasources or interacting rules make a mistake hard
to spot. For a preset pin and straightforward overrides, keep the lighter
policy check to avoid installing Renovate.
Only the preset repository sets `HK_CONFIG_RENOVATE_SELF=1` on the policy step.

The `pkl` step skips `hk.pkl` and `hk.local.pkl` files: `hk-validate` evaluates
them with hk's own evaluator, and Apple's `pkl eval` would download their remote
modules through a TLS stack that trusts only pkl's bundled roots and
`~/.pkl/cacerts` (risu, 2026-12-19). `pkl-format` still formats them; it needs
no network.

The `ryl` steps pass the [shared policy](.ryl.toml) to lint, diff and format
through `--config-data`. Remove identical consumer copies when updating the pin.
Use hk to apply this policy. A direct ryl invocation without flags uses its own
configuration discovery. Use
`helpers.yamlWith(helpers.yamlFlags + List("--disable", "rule-id"))` for a lint
exception that keeps the shared formatting. Pass
`List("--config-file", ".ryl.toml")` instead of the shared flags to replace the
policy. Both keep strict lint and skip YAML locks.

For Markdown, pick `rumdl` and replace that group with
`helpers.markdown(helpers.prose, List())` for reflow at the default width, or
use `helpers.strictMarkdown` for all rules and strict trailing spaces. Use
`helpers.technicalMarkdown` to also allow sentence-case headings and exclude
code blocks from MD013. MD013 already excludes tables by default. Append inline
TOML settings to the first list and put excluded paths in the second. The same
arguments reach lint, format, their probes and fixes. Leave the group unchanged
for native configuration discovery.

Pick `ruff` for strict Python checks and native formatting without a config
file. To change the default, replace the group in your picks.

```pkl
["ruff"] = helpers.ruffWith(new helpers.RuffOptions {
  target = "py310"
  lintFlags = List("--ignore", "EXE001")
})
```

Use `flags` for both commands and `lintFlags` for lint only. Replace `select` to
change the rule set. By default Ruff ignores all configuration files. Set
`discover = true` to read local settings and exclusions. CLI settings still
win, so also set `select = null` to delegate rule selection to those files.
With discovery enabled, user configuration may apply outside a project config.

Use `helpers.oxlintWith(flags)` for plugin and rule flags. Remove conflicting
CLI rules when delegating to a config file. Pick `tsc` last and
pass the picks and the mise task name to `helpers.withWorkerTypes` when
the compiler needs generated Worker types in pre-commit too.

For Bash-only repositories,
apply `helpers.bashShellcheck` to the catalog's ShellCheck step. It sets the
dialect on both the check and diff probe. Use `helpers.bashWith(step, true)`
for rc discovery. For OpenTofu, `helpers.tofuLintWith(null)` restores TFLint
discovery in each module. Pass an explicit config path to avoid personal
settings. The catalog uses `/dev/null`.

The `tombi` steps read the consumer's `tombi.toml`. Add one only for
repository-specific settings, such as `[[schemas]]`: the lint step already fails
on warnings. tombi downloads the schema catalog and the schemas and keeps them
for a day (`TOMBI_CACHE_TTL`); a lint with an empty or expired cache needs
network access.

#### Steps

All pickable step keys and the **mise tools** to install for each
(`hk install --mise`).

| Step | mise tools |
| --- | --- |
| `arbitre` | `arbitre`, `shellcheck` |
| `arbitre-online` | `arbitre`, `shellcheck` |
| `gh-actions-lock` | `gh-actions-lock` |
| `shfmt` | `shfmt` |
| `shellcheck` | `shellcheck` |
| `tofu-validate` | `opentofu` (read-only provider lock) |
| `tofu-lint` | `tflint` (OpenTofu on POSIX) |
| `golangci-lint-config` | `golangci-lint` v2 |
| `cf-config` | `ast-grep` |
| `clippy` | `cargo` |
| `rustfmt` | `cargo` |
| `cargo-deny` | `cargo-deny` |
| `mise-fmt` | `mise` |
| `mise-tasks` | `mise` |
| `mise-lock` | `mise` ≥ 2026.11.12 |
| `mise-policy` | `mise` |
| `hk-validate` | `hk` |
| `pkl` | `pkl` |
| `pkl-format` | `pkl` |
| `required-files`, `forbidden-files`, `git-attributes` | `bun` |
| `renovate-policy` | `bun` |
| `renovate-config-validator` | `npm:renovate`, `node` |
| `newlines` | `hk` |
| `trailing-whitespace` | `hk` |
| `mixed-line-ending` | `hk` |
| `byte-order-marker` | `hk` |
| `fix-smart-quotes` | `hk` |
| `check-merge-conflict` | `hk` |
| `check-case-conflict` | `hk` |
| `check-symlinks` | `hk` |
| `destroyed-symlinks` | `hk` |
| `forbid-submodules` | `hk` |
| `check-shebang-scripts-are-executable` | `hk` |
| `check-executables-have-shebangs` | `hk` |
| `oxlint` | `oxlint` |
| `oxfmt` | `oxfmt` |
| `tombi` | `tombi` |
| `tombi-format` | `tombi` |
| `rumdl` | `rumdl` |
| `rumdl-format` | `rumdl` |
| `ruff` | `ruff` |
| `ruff-format` | `ruff` |
| `ryl` | `aqua:owenlamont/ryl` |
| `ryl-format` | `aqua:owenlamont/ryl` |
| `hadolint` | `hadolint` |
| `betterleaks` | `betterleaks` ≥ 2 |
| `tsc` | `npm:typescript` |

Step options, override reasons, and CLI flags live in
[`helpers.pkl`](helpers.pkl).

`mise-lock` runs `mise lock --check`, which fails when `mise install --locked`
would reject a lockfile or dependency sidecar of the project. hk cannot require
a mise version, so set `min_version = "2026.11.12"` or later in `mise.toml`;
older mise rejects the `--check` flag.

`mise-policy` checks the mise configs against the shared policy in
[ADR 0003](docs/adr/0003-mise-policy.md): no `[task_config] includes`, and a
root `mise.toml` with `lockfile = true` and the shared `lockfile_platforms`. It
does not run on Windows. A repository with its own platform list keeps it in
`mise.toml` and skips that rule:

```pkl
steps = (helpers.pick(new Listing { "mise" })) {
  ["mise"] {
    steps {
      ["mise-policy"] { env { ["HK_CONFIG_MISE_POLICY_SKIP"] = "lockfile_platforms" } }
    }
  }
}
```

`cf-config` checks each `cloudflare.config.ts` for hostnames, set as a Custom
Domain (`domains`) or a route (`triggers.fetch()`), and for settings that `cf`
calls deprecated, such as the `"default"` scheduling policy of a Container
([ADR 0010](docs/adr/0010-check-cf-configs.md)). A repository with a Worker
picks it once its configs pass. infra moves the existing hostnames to Worker
routes that it manages, and says when a config can drop them. For an exception,
put `// ast-grep-ignore: <rule id>` and the reason above the line.

`shellcheck` runs every optional check (`--enable=all`), including SC2312, which
reports a command substitution whose failure is masked, such as `echo "$(cmd)"`.
The `arbitre` steps enable the same optional checks for `run:` scripts. Assign
command output before printing it so a failure stops the step even when the
outer command would succeed.

### GitHub Actions linting

The `arbitre` step (jactionlint before v3) runs the `pedantic` profile to check
workflows, every composite action (`**/action.y*ml`), and
Dependabot configuration: syntax, expressions, security, and policy, including
current GitHub runner labels. Every reported severity fails the check
(`--strict-exit`). arbitre also covers the audits of zizmor and most policies of
ghalint, so the group runs no separate step for them
([ADR 0004](docs/adr/0004-lint-github-actions-with-arbitre.md) lists what it
gives up).

Copy [`.github/arbitre.yaml`](.github/arbitre.yaml) into the same path in
your repository, or merge its `shellcheck.reenable` list into your existing
config. Arbitre explicitly excludes seven codes even with `--enable=all`.
The file restores checks for missing sourced files, single-iteration loops
and constant conditions. SC2153 and SC2154 stay off because ShellCheck cannot
see variables supplied by Actions. Pass expressions through `env:` to avoid
constant conditions from the placeholders Arbitre uses for expressions.

arbitre's online checks run only in CI, under the hk profile `ci`. There
`arbitre-online` replaces `arbitre` and adds `--online`, which asks GitHub
about the actions used (impostor commits, advisories, version comments). It
reads `GITHUB_TOKEN` or `GH_TOKEN`, or `gh auth token`, and only warns when a
lookup gets no answer. Pass `--profile ci` to the hk command that CI runs, not
`HK_PROFILE` in the step env, which would also reach other hk runs in that step,
such as tests that plan hk (risu, 2026-12-19). A mise task adds it next to
`--github-annotations`, and the CI step passes the token:

```toml
[tasks.check]
run = "hk check --all{% if env.GITHUB_ACTIONS is defined %} --github-annotations --profile ci{% endif %}"
```

```yaml
- run: mise run check
  env:
    GITHUB_TOKEN: ${{ github.token }}
```

Picking the `arbitre` step key also picks `arbitre-online`; picking
`arbitre-online` alone runs nothing outside CI. `hk fix` and
pre-commit apply arbitre's safe fixes and fail on the findings that remain. The
step preserves the strict shellcheck options.

The `gh-actions-lock` step keeps GitHub's workflow lockfile,
`.github/workflows/actions.lock`, in step with the workflows
([ADR 0005](docs/adr/0005-lock-github-actions-with-the-workflow-lockfile.md)).
Workflows and same-repository actions reference exact release tags, such as
`actions/checkout@v7.0.1`, never commit SHAs, and the lockfile records the
commit of each tag, including the actions that composite actions use. `check`
runs `gh-actions-lock --verify-local`, which is offline and fails when a `uses:`
has no entry in the lockfile. `hk fix` and pre-commit resolve the missing
entries through the GitHub API (with `GITHUB_TOKEN` or `GH_TOKEN`) and write the
lockfile. The step runs when a workflow, the lockfile or any `action.yml`
changes. Reference a same-repository action as `$/path`, not `./path`:
gh-actions-lock follows `$/` and records the actions it uses, but never follows
`./`. Renovate regenerates the lockfile when it updates an action, for the
workflows the lockfile already lists.

### Repo-specific overrides

Pick existing catalog steps first. Use an uncatalogued hk builtin directly when
it fits. If extra flags cover all required rules,
[share the flags in repo-checks](AGENTS.md#shared-linter-settings) instead of
creating a configuration file in each repository.
[Contribute reusable behavior](AGENTS.md#design-conventions) here even for the
first consumer. Keep repository-specific preparation and inputs local.

```pkl
amends "package://github.com/risu729/repo-checks/releases/download/v<version>/repo-checks@<version>#/presets.pkl"
import "package://github.com/risu729/repo-checks/releases/download/v<version>/repo-checks@<version>#/helpers.pkl"

steps = (helpers.pick(new Listing {
  "tombi-format"
  "oxfmt"
  "tsc"
})) {
  ["tsc-api"] = (helpers.lintSteps()["tsc"]) {
    workspace_indicator = "tsconfig.api.json"
  }
}
```

For a builtin outside the catalog, use `helpers.builtins()` rather than
importing hk's `Builtins.pkl` yourself. hk 2.15.0 and later reject a step built
from a different hk release than the preset's `Config` ("Expected value of type
`Step|Group`, but got type `Config#Step`"). `helpers.builtins()` matches it as
long as `presets.pkl` and `helpers.pkl` are imported at the same version.

For example, a Go module may need per-linter settings such as requiring an
explanation for every `nolint` directive. With Go and golangci-lint v2
installed, use the builtins for linting and formatting and the shared step to
verify the root configuration even when only that file changes:

```pkl
steps = (helpers.pick(new Listing { "golangci-lint-config" })) {
  ["golangci-lint"] = helpers.builtins().golangci_lint
  ["golangci-lint-format"] = helpers.builtins().golangci_lint_fmt
}
```

`hk-validate` runs `hk validate --deny-warnings`, so configuration warnings fail
the step. It watches `hk.pkl`, `hk.local.pkl`, `.config/hk.pkl`, and
`.config/hk.local.pkl`. Extend its `glob` for additional preset files and for
the `hk.pkl` of each `subprojects` entry: the `pkl` step skips those files.

### Hook behavior

- `hk fix` leaves changes unstaged by default. Use `--stage` or hook-level
  `stage = true` when staging is intended; a step's `stage` patterns only filter
  what gets staged.
- `check_first` defaults to `false`. Set it explicitly for a slow fixer that
  benefits from a probe. Diff probes still run in fix mode; list probes also run
  when staging fixes.
- `presets.pkl` sets `recheck_after_fix = true`: in `hk fix` and pre-commit,
  when a step's fix changes a file that a check-only step already passed, hk
  runs that check again on it after the other steps, and the hook fails if the
  file no longer passes.
- Picking `hygiene` rejects destroyed symlinks, submodules, and shebang scripts
  without executable permissions. Pick individual checks if a repo intentionally
  allows these.
- Do not write `steps = steps` in a hook body to pass in a `local steps`: the
  name refers to the hook's own property, so the hook runs nothing, and hk and
  `hk validate`
  [still exit 0](https://github.com/risu729/repo-checks/issues/124). Use a
  distinct name such as `workerSteps`, or `helpers.standardHooks(steps)`.

### Updating

Extend [`renovate-config`](https://github.com/risu729/renovate-config) in your
repo — it bumps the package version in `hk.pkl`.

## Layout

| File | Purpose |
| ------ | --------- |
| `presets.pkl` | `min_hk_version`, `recheck_after_fix` (no hooks) |
| `helpers.pkl` | `lintSteps()`, `pick()`, `standardHooks()`, `builtins()` |
| `PklProject` | The Pkl package that a release publishes |
| `release/package.mjs` | Builds the package in the release job |
| `hk.pkl` | In-repo dogfood |
| `AGENTS.md` | How to add catalog entries |

## License

MIT — see [LICENSE](LICENSE).
