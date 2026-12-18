# @risu729/hk-config

Shared [hk](https://github.com/jdx/hk) presets and Pkl helpers for risu729 projects.

Design goal: **strict linters** (warnings as errors, stale suppressions reported, pedantic
modes where available) with **opt-in** step selection. hk selects files; each tool enforces
quality via CLI flags and its own config file.

See [AGENTS.md](AGENTS.md) for how to extend the catalog.

## Usage

Use the latest hk. Replace `<version>` with an hk-config release tag or commit.

```pkl
amends "https://raw.githubusercontent.com/risu729/hk-config/<version>/presets.pkl"
import "https://raw.githubusercontent.com/risu729/hk-config/<version>/helpers.pkl"

steps = helpers.pick(new Listing {
  "github-actions"
  "tombi-format"
  "oxfmt"
})
```

Unknown step names fail at eval time.

Pick every catalog group and step that has files to check in the repository, even if it is
only one file: a repository with a single `README.md` picks `rumdl`, and its `hk.pkl` alone
is enough for `hk`. Steps that read any text file (`typos`, `hygiene`, `betterleaks`,
`lychee`) apply to every repository. Pick a group by its key rather than listing all of its
steps. Leave out an applicable step only when it cannot run in the repository, and say why in
a comment in `hk.pkl` (risu, 2026-12-18).

`presets.pkl` sets `min_hk_version` and `recheck_after_fix` only. Assign `steps = helpers.pick(...)` to use hk's
implicit `check`, `fix`, and `pre-commit` hooks. `check` checks files; `fix` fixes without
staging; `pre-commit` fixes and stages selected files while stashing unstaged changes.
Use explicit hooks to customize these defaults, or `helpers.standardHooks(...)` to
build them from picked steps.

`pick()` accepts **group keys** (whole group) or **step keys** (one step from inside a group).
When `oxfmt` is picked with formatters (`tombi`, `yaml`, `rumdl`, or their `*-format` steps), conflicting
paths are auto-excluded from oxfmt. With `mise` or `mise-fmt`, the root mise config files that
`Builtins.mise.glob` matches are excluded too, so `mise fmt` alone formats them.
The same files are excluded from `tombi-format` (alone or in the `tombi` group), because
`mise fmt` indents with two spaces and the shared `tombi.toml` sets tabs. `mise fmt` formats
`mise.<env>.toml` only under its `MISE_ENV`.

If mise installs `aqua:oxc-project/oxc/oxfmt` instead of the npm package, wrap your selection
in `helpers.withNativeOxfmt(helpers.pick(...))`. Keep selecting `"oxfmt"` as before.
The standalone binary checks and fixes files directly; it does not support the stdin diff probe.
The same adapter is available from `oxfmt.pkl` for consumers that pin an older preset.

#### Pick a whole group

```pkl
helpers.pick(new Listing { "hk" })  // hk-validate, pkl, pkl-format
```

#### Pick specific steps only

```pkl
helpers.pick(new Listing {
  "hk-validate"   // not pkl / pkl-format
  "jactionlint"  // not the whole github-actions group
})
```

### Examples

- [dotfiles/hk.pkl](https://github.com/risu729/dotfiles/blob/main/hk.pkl)
- [biwa/hk.pkl](https://github.com/risu729/biwa/blob/main/hk.pkl)

### Catalog keys

#### Groups

| Key | Steps |
| --- | --- |
| `github-actions` | `jactionlint`, `pinact`, `ghalint`, `ghalint-action`, `zizmor` |
| `shell` | `shfmt`, `shellcheck` |
| `rust` | `clippy`, `rustfmt`, `cargo-deny` |
| `tombi` | `tombi`, `tombi-format` |
| `rumdl` | `rumdl`, `rumdl-format` |
| `ruff` | `ruff`, `ruff-format` |
| `yaml` | `ryl`, `ryl-format` |
| `mise` | `mise-fmt`, `mise-tasks`, `mise-lock`, `mise-policy` |
| `hygiene` | `newlines`, `trailing-whitespace`, `mixed-line-ending`, `byte-order-marker`, `fix-smart-quotes`, `check-merge-conflict`, `check-case-conflict`, `check-symlinks`, `destroyed-symlinks`, `forbid-submodules`, `check-shebang-scripts-are-executable`, `check-executables-have-shebangs` |
| `hk` | `hk-validate`, `pkl`, `pkl-format` |

The `yaml` steps read the consumer's `.ryl.toml`. Copy this repository's [`.ryl.toml`](.ryl.toml)
unchanged; it is strict and explains each exception.

The `tombi` steps read the consumer's `tombi.toml`. Extend this repository's
[`tombi.toml`](tombi.toml) at the same release as `presets.pkl` (tombi ≥ 1.11.0), and add only
repository-specific settings, such as `[[schemas]]`, below it:

```toml
extends = ["https://raw.githubusercontent.com/risu729/hk-config/<version>/tombi.toml"]
```

tombi downloads the extended file and keeps it in its cache for a day (`TOMBI_CACHE_TTL`); a
lint with an empty or expired cache needs network access.

#### Steps

All pickable step keys and the **mise tools** to install for each (`hk install --mise`).

| Step | mise tools |
| --- | --- |
| `jactionlint` | `jactionlint`, `shellcheck` |
| `pinact` | `pinact` |
| `ghalint` | `ghalint` |
| `ghalint-action` | `ghalint` |
| `zizmor` | `zizmor` |
| `shfmt` | `shfmt` |
| `shellcheck` | `shellcheck` |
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
| `typos` | `typos` |
| `ryl` | `aqua:owenlamont/ryl` |
| `ryl-format` | `aqua:owenlamont/ryl` |
| `hadolint` | `hadolint` |
| `lychee` | `lychee` |
| `betterleaks` | `betterleaks` ≥ 2 |
| `tsc` | `npm:typescript` |

Step options, override reasons, and CLI flags live in [`helpers.pkl`](helpers.pkl).

`mise-lock` runs `mise lock --check`, which fails when `mise install --locked` would reject a
lockfile or dependency sidecar of the project. hk cannot require a mise version, so set
`min_version = "2026.11.12"` or later in `mise.toml`; older mise rejects the `--check` flag.

`mise-policy` checks the mise configs against the shared policy in
[ADR 0003](docs/adr/0003-mise-policy.md): no `[task_config] includes`, and a root `mise.toml`
with `lockfile = true` and the shared `lockfile_platforms`. It does not run on Windows. A
repository with its own platform list keeps it in `mise.toml` and skips that rule:

```pkl
steps = (helpers.pick(new Listing { "mise" })) {
  ["mise"] {
    steps {
      ["mise-policy"] { env { ["HK_CONFIG_MISE_POLICY_SKIP"] = "lockfile_platforms" } }
    }
  }
}
```

`shellcheck` runs every optional check (`--enable=all`), including SC2312, which reports a
command substitution whose failure is masked, such as `echo "$(cmd)"`. Only the `jactionlint`
step excludes SC2312, in workflow `run:` steps: GitHub Actions runs them with `pipefail`, which
shellcheck cannot see there.

### GitHub Actions linting

The `jactionlint` step runs the `pedantic` profile to check workflows, composite actions
under `.github/actions/`, and Dependabot configuration: syntax, expressions, security, and
policy, including current GitHub runner labels. Every reported severity fails the check
(`--strict-exit`). `hk fix` and pre-commit apply jactionlint's safe fixes and fail on the
findings that remain. The step preserves the strict shellcheck options. The `github-actions`
group also runs `zizmor --pedantic` for security audits, with `pinact` before the ghalint and
zizmor steps.

### Repo-specific overrides

```pkl
amends "https://raw.githubusercontent.com/risu729/hk-config/<version>/presets.pkl"
import "https://raw.githubusercontent.com/risu729/hk-config/<version>/helpers.pkl"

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

For a builtin outside the catalog, use `helpers.builtins()` rather than importing hk's
`Builtins.pkl` yourself. hk 2.15.0 and later reject a step built from a different hk release
than the preset's `Config` ("Expected value of type `Step|Group`, but got type
`Config#Step`"). `helpers.builtins()` matches it as long as `presets.pkl` and `helpers.pkl`
are imported at the same version:

```pkl
steps = (helpers.pick(new Listing { "yaml" })) {
  ["terraform-lint"] = helpers.builtins().tf_lint
}
```

`hk-validate` runs `hk validate --deny-warnings`, so configuration warnings fail the step. It
watches `hk.pkl`, `hk.local.pkl`, `.config/hk.pkl`, and `.config/hk.local.pkl`. Extend its
`glob` for additional preset files.

### Profiles (`flaky`)

The `lychee` step sets `profiles = List("flaky")`, so it is skipped unless you pass
`--profile flaky` (or `mise run check --flaky` / `--lint --flaky`).

```toml
# mise.toml
[tasks.check]
usage = '''
flag "--lint" help="Run hk check instead of fix"
flag "--flaky" help="Also enable hk flaky profile (lychee)"
'''
run = """
hk \
  {% if usage.flaky %}--profile flaky {% endif %}\
  {% if usage.lint %}check{% else %}fix{% endif %} \
  {% if env.GITHUB_ACTIONS is defined %}--github-annotations {% endif %}\
  --all --no-progress --no-fail-fast
"""
description = "Run hk linters and formatters."
```

```yaml
# .github/workflows/ci.yml
jobs:
  lint:
    steps:
      - name: Run check
        if: github.event_name != 'schedule'
        run: mise run check --lint
        env:
          GITHUB_TOKEN: ${{ github.token }}

      - name: Run flaky check
        if: github.event_name == 'schedule'
        run: mise run check --lint --flaky
        env:
          GITHUB_TOKEN: ${{ github.token }}
```

### Hook behavior

- `hk fix` leaves changes unstaged by default. Use `--stage` or hook-level `stage = true`
  when staging is intended; a step's `stage` patterns only filter what gets staged.
- `check_first` defaults to `false`. Set it explicitly for a slow fixer that benefits
  from a probe. Diff probes still run in fix mode; list probes also run when staging fixes.
- `presets.pkl` sets `recheck_after_fix = true`: in `hk fix` and pre-commit, when a step's fix
  changes a file that a check-only step already passed, hk runs that check again on it after
  the other steps, and the hook fails if the file no longer passes.
- Picking `hygiene` rejects destroyed symlinks, submodules, and shebang scripts
  without executable permissions. Pick individual checks if a repo intentionally allows these.
- Avoid `local steps` when amending the schema; use a distinct name such as `workerSteps`
  until the [evaluator name-resolution bug](https://github.com/risu729/hk-config/issues/124) is fixed.

### Updating

Extend [`renovate-config`](https://github.com/risu729/renovate-config) in your repo — it bumps
`presets.pkl` and `helpers.pkl` URL tags in `hk.pkl`.

## Layout

| File | Purpose |
|------|---------|
| `presets.pkl` | `min_hk_version`, `recheck_after_fix` (no hooks) |
| `helpers.pkl` | `lintSteps()`, `pick()`, `standardHooks()`, `builtins()` |
| `tombi.toml` | Shared tombi configuration for consumers to `extends` |
| `hk.pkl` | In-repo dogfood |
| `AGENTS.md` | How to add catalog entries |

## License

MIT — see [LICENSE](LICENSE).
