# Agent Instructions

How to add or change entries in [`helpers.pkl`](helpers.pkl). For consumer
usage, see
[README.md](README.md).

The sections from Design conventions to Checklist for new steps cover
**repo-checks catalog policy**; the later sections cover development, releases
and the change workflow. For hk step fields, template variables, locking, hooks,
and builtin behavior, use the
[hk configuration docs](https://hk.jdx.dev/configuration),
[builtins reference](https://hk.jdx.dev/builtins.html), and the
[hk source](https://github.com/jdx/hk) (`pkl/builtins/`, bats tests) when you
need authoritative detail beyond what is summarized here. Read the source at the
hk version pinned in `mise.toml` (see [External Tools](#external-tools));
describe the resulting behavior as [Current hk behavior](#current-hk-behavior)
requires.

## Language

Use English for everything published to GitHub: repository files, code comments,
commit messages, branch names, and the titles, descriptions and comments of pull
requests and issues. Preserve intentional localizations, locale-specific
fixtures, quoted source text, and data whose exact wording is required for
correctness.

## Design conventions

- **Start from hk builtins, even for stricter rules.** Check the builtin in the
  pinned hk release first. When stricter rules need extra flags, follow
  [Shared linter settings](#shared-linter-settings). If flags, scope or ordering
  must change, amend only the fields that differ and explain why. Keep checks,
  fix probes and fixes consistent. Follow the test constraint below when a
  builtin carries tests. Define a new step only when reuse cannot express the
  required behavior, and reuse applicable parts of the builtin even then.

- **Share behavior, avoid aliases.** When a missing step is already available
  unchanged from hk, use `helpers.builtins()` in the consumer. Do not add a
  catalog entry just to re-export it. Keep existing pick keys compatible.
  Add reusable changes to step behavior and missing language checks here from
  the first consumer. Aim for the strictest practical settings, test them on
  real inputs and document narrow exceptions. Keep repository-specific build
  preparation and integration tests in the consumer.

- **Keep necessary README.md instructions accurate** — update existing tables,
  profiles, or consumer instructions when a catalog change makes them
  inaccurate. Do not expand [README.md](README.md) unless consumers need the
  added information; omit routine implementation details, migration notes, and
  test reports.

- **Separate lint and format** — when a tool exposes distinct check and format
  commands, use separate catalog steps so consumers can pick one without the
  other and `hk fix` only runs formatters that support write mode (e.g.
  `tombi` + `tombi-format`).

- **`types` vs `glob`** — `types` can be more precise than a broad `glob`, but
  do not replace a builtin's `glob` with `types` just for preference; keep the
  builtin scope unless `types`, `exclude`, or a narrower `glob` fixes a real
  mismatch (lockfiles, tool ignores, wrong paths).

- **Lockfile handling** — exclude generated lockfiles on the **step** that
  should not process them, not in top-level `exclude`. A global exclude removes
  the path from every hook, including steps that must run when that file changes
  (audit/deny tools). Prefer the tool's own ignore rules when it already skips
  lockfiles; use hk `exclude` only where the tool's match is broader than what
  you want checked.

- **Fix file selection, not CLI silence** — do not add flags whose only job is
  to suppress "no files matched" or similar noise from mis-scoped globs; narrow
  `glob`/`types`/`exclude` instead.

- **Explicit `Config.Step` / `Config.Hook`** — custom catalog steps and
  `standardHooks()` entries must use `new Config.Step { … }` /
  `new Config.Hook { … }`, not anonymous `{ … }` objects. Anonymous objects
  break when consumers `amends presets.pkl`. Prefer `Builtins.*` or
  `(Builtins.*) { … }` for overrides. When a builtin carries `tests` that the
  override breaks, replace or adapt them (catalog examples: `arbitre`,
  `shellcheck`).

See [Lockfiles and `types`](#lockfiles-and-types),
[Template variables](#template-variables),
[`check` / `check_diff` / `check_list_files`](#check-check_diff-check_list_files-and-fix),
[`batch`](#batch),
[`stomp` and `workspace_indicator`](#stomp-and-workspace_indicator),
[oxfmt conflicts](#oxfmt-conflicts), and [Profiles](#profiles) for more detail
and catalog examples.

## Mental model

1. hk **selects files** (`glob`, `types`, `exclude`, groups `dir`).
2. Each tool enforces quality through **CLI flags** and, when needed, a
   configuration file.
3. [`helpers.pkl`](helpers.pkl) exports a lazy **`lintSteps()`** catalog and
   **`pick()`** to opt in. Builtin references live inside `lintSteps()` so
   `pkl eval helpers.pkl` does not load every builtin at module load time.

## Adding a new catalog step

1. **Check for a builtin** in [hk builtins](https://hk.jdx.dev/builtins.html).
   Start from `Builtins.<name>` and override only what differs.

2. **Add an entry** inside `lintSteps()` in [`helpers.pkl`](helpers.pkl):

```pkl
["my-linter"] = (Builtins.some_tool) {
  // some-tool ≥ 1.2.0 — `--new-flag` added in 1.2.0
  check = "some-tool --strict {{ files }}"
}
```

3. **Pick key** = map key (kebab-case). Groups use one top-level key (e.g.
   `github-actions`).

4. **Pin the tool** in consumer `mise.toml`.

5. **Correct affected [README.md](README.md) instructions** — update existing
   groups/steps tables, tool requirements, or profiles when necessary; do not
   routinely add prose.

6. Run `mise run check`.

### Override comments

Document **intent**, not just the delta: why this preset needs a stricter or
different behavior than the hk builtin default (flags, command, file filter,
`batch`, ordering). If the builtin is sufficient, use it with no block.

### `check`, `check_diff`, `check_list_files`, and `fix`

hk step commands are not interchangeable — they control **check mode**,
**fix probing**, and **which files `fix` touches**.

| Field | Use case |
| ----- | -------- |
| `check` | Exit non-zero on failure; human-readable errors on stderr |
| `check_list_files` | Exit non-zero when fixes needed; **stdout = one file path per line** |
| `check_diff` | Exit non-zero when fixes needed; **stdout = unified diff** (hk may `git apply` it) |
| `fix` | Mutating command for `hk fix` / pre-commit |

**`hk check`** (read-only) uses the first defined command, in order: `check` →
`check_diff` → `check_list_files`. A step with both `check` and
`check_list_files` (e.g. `Builtins.oxfmt`) runs `check` in check mode — not the
list command.

**`hk fix` / pre-commit** defaults to `check_first = false` and usually runs
`fix` directly. Opt into `check_first = true` when probing a slow fixer is
worthwhile. hk still probes `check_diff` steps in fix mode, `check_diff` /
`check_list_files` steps when staging fixes, and steps whose `check` and `fix`
commands are identical.

When probing, hk uses `check_diff` → `check` → `check_list_files` under read
locks. Exit **0** skips `fix`; a diff or path list can narrow the files to fix
under write locks. Only `pre-commit` stages fixes by default. `hk fix` and
custom hooks need `--stage` or hook-level `stage = true`; step-level `stage`
patterns only filter staged paths.

| | `check_list_files` | `check_diff` |
| - | ------------------ | ------------ |
| Tool output | Paths (`oxfmt --list-different`, `prettier --list-different`) | Unified diff (`shfmt -d`, `rumdl fmt --check --diff`) |
| On probe failure | Runs `fix` on narrowed files | hk tries **`git apply` first**; `fix` only if apply fails |
| Good for | Tools with `--list-different` / `-l` | Tools with `-d` / `--diff` / patch output |

**When plain `check` is enough:** check-only steps (`tombi lint`) or steps
without `fix`. **Formatters with `fix`:** prefer builtins that already ship
`check_diff` or `check_list_files` (oxfmt, shfmt, rumdl, ryl-format) instead of
a bare `check` + `fix` pair. Override `check_diff` / `check_list_files` only
when stricter flags differ from the builtin probe.

A probe must fail on every finding the step reports. In fix mode, hk skips both
`fix` and `check` when the probe exits 0, so a `check_diff` that exits 0 while
unfixable findings remain lets them through pre-commit. Drop such a probe
(`check_diff = null`, `check_list_files = null`, `check_after_diff = false`) and
let `fix` fail on what it leaves (catalog example: `ryl`).

**Misconfiguration:** if `check_list_files` exits non-zero but prints
**no paths**, hk treats that as a tool failure, not "files need fixing".

Catalog examples: `shfmt`, `rumdl-format`, `arbitre` use `check_diff`;
`oxfmt` keeps builtin `check_list_files`.

### Current hk behavior

Describe hk behavior assuming the latest release, without hk-version-specific
comments or migration history. Keep concrete hk versions in dependency pins and
`min_hk_version`. This convention does not apply to linter or formatter version
requirements.

### Minimum tool versions

Only when **updating** a step: if the change uses
**CLI flags or behavior that require a specific tool version**, add a short
comment noting the minimum version. Do not research or annotate minimum versions
for existing config that already works.

```pkl
// pkl format requires pkl ≥ 0.30
["pkl-format"] = Builtins.pkl_format

// some-tool ≥ 1.2.0 — `--new-flag` added in 1.2.0
["my-linter"] = (Builtins.some_tool) {
  check = "some-tool --new-flag {{ files }}"
}
```

### Shared steps and hooks

Use `steps = helpers.pick(...)` in consumer configs. hk creates implicit
`check`, `fix`, and `pre-commit` hooks. `standardHooks()` builds explicit hooks
from the same picked steps; custom hooks must use `new Config.Hook`.

### Groups and partial picks

`pick()` accepts **group keys** (whole group) or **step keys** (one step from
inside a group):

```pkl
helpers.pick(new Listing { "pkl" })         // all pkl group steps
helpers.pick(new Listing { "pkl-format" })  // pkl format only
```

When adding a group, append its pick key to `catalogGroupNames` in
[`helpers.pkl`](helpers.pkl).

### `depends`

Use `depends` to enforce **step order** when one tool assumes another has
already run (e.g. workflow pinning before workflow lint). List form:
`depends = List("other-step")`. Order specific tools, not whole-repo
serialization.

### Lockfiles and `types`

hk file selection is per step. Lockfiles are often matched by `types` or broad
globs, but many formatters/linters should not rewrite or lint them; other steps
exist specifically to validate lock state when those files change.

| Principle | Why |
| --------- | --- |
| Step-level `exclude` for lockfiles | Skips noise for formatters/linters without hiding the file from audit steps |
| Avoid top-level `exclude` for lockfiles | Applies to all hooks — audit/deny steps stop triggering on lockfile edits |
| Tool-native ignore first | If the formatter already ignores a path (e.g. oxfmt on npm lockfiles), do not duplicate in hk |
| `types` + `exclude` together | When `types` matches lockfiles the tool should skip (e.g. `types = toml` + `exclude = List("Cargo.lock")`) |

Examples in this catalog:

| Step filter | Lockfile handling |
| ----------- | ----------------- |
| `tombi` / `tombi-format` | Builtin `glob = **/*.toml` — `Cargo.lock` not matched |
| `cargo-deny` glob | **Include** `Cargo.lock` as a trigger |
| `oxfmt` | Tool ignores common JS lockfiles — no hk exclude |
| `ryl` / `ryl-format` | `exclude = yamlLockExcludes` (`**/pnpm-lock.yaml`, `**/aube-lock.yaml`) |

### `batch`

`batch` is **not** "can this tool accept many files?" — it controls whether
**hk** splits matched files into **multiple parallel jobs**
([hk configuration](https://hk.jdx.dev/configuration)):

| `batch` | Behavior |
| ------- | -------- |
| `false` (default) | One invocation with **all** matching files |
| `true` | Split into chunks; run **multiple processes in parallel** |

**`batch = true`** — slow, single-threaded tools where per-chunk parallelism
helps (e.g. prettier, eslint, shfmt; many hk builtins set this).

**`batch = false`** — fast native tools that handle many files efficiently in
one call (e.g. oxfmt, biome, rustfmt). Do not override unless you have a
measured reason.

**ARG_MAX is separate** — even with `batch = false`, hk auto-splits when the
rendered command would exceed ARG_MAX
([jdx/hk#901](https://github.com/jdx/hk/pull/901)). You do not need
`batch = true` for large file lists.

**`batch = false` for other reasons** — commands with no `{{ files }}` (e.g.
`mise fmt`, `mise task validate`, `cargo clippy`). Setting `batch = true` on a
repo-wide command repeats the whole run per chunk.

Do not toggle `batch` for caching or tooling quirks; fix config or step design
instead.

**This catalog** — leave default `false` for fast native tools (`oxfmt`,
`oxlint`, `tombi`, …). Keep builtin `batch = true` where hk sets it (`shfmt`,
`shellcheck`, `arbitre`).

### Template variables

Commands use
[hk template variables](https://hk.jdx.dev/configuration#template-variables)
(Tera). This catalog mostly uses:

| Variable | Use |
| -------- | --- |
| `{{ files }}` | Default — shell-quoted paths, space-separated (`tombi lint {{ files }}`) |
| `{{ files_list }}` | Raw path list for `stdin`, Tera filters, or custom joining |

Use `{{ files }}` for normal per-file CLI args. Reach for `{{ files_list }}`
when piping into `xargs`, setting step `stdin`, or building Tera expressions —
see hk docs for `stdin` and
[file_list / files_list](https://hk.jdx.dev/configuration#stdin-string).

With `workspace_indicator`, hk also exposes `{{ workspace }}`,
`{{ workspace_indicator }}`, and `{{ workspace_files }}`. Git state
(`git.staged_files`, etc.) and other variables are documented in hk
configuration — refer there rather than duplicating the full list.

### `stomp` and `workspace_indicator`

Project-scoped steps are documented in
[hk configuration](https://hk.jdx.dev/configuration) (`.stomp`,
`.workspace_indicator`). Summary for catalog and consumer helpers:

**`workspace_indicator`** — hk walks up from each matched file until it finds
the named marker (e.g. `tsconfig.json`, `Cargo.toml`, `package.json`), then runs
**one job per workspace**. Use for monorepos where the tool ignores per-file
`{{ files }}` and runs against a manifest or project file (`tsc -p`,
`cargo clippy --manifest-path`, …). Many builtins already set it — prefer
`Builtins.tsc`, `cargo_clippy`, etc. unless a repo-specific command needs an
override.

**When not to use it:** single-package repos (a `Group { dir = "…" }` is
enough); multiple project files in one directory (separate amended steps);
ordering — use `depends`, not `workspace_indicator`.

**`stomp`** — skip hk read/write file locks for that step
([hooks / locking](https://hk.jdx.dev/hooks.html)). Pair with
**check-only, project-wide** steps so parallel formatters are not blocked. Do
not use on fix/format steps unless you accept concurrent writes.

This repo: catalog `tsc` is `Builtins.tsc`. Amend picked steps in `hk.pkl` for
`dir`, `workspace_indicator`, `depends`, `glob`, etc.

### oxfmt conflicts

Multiple formatters can target the same paths. When a consumer picks oxfmt
alongside another formatter for the same file type, **narrow oxfmt's `exclude`**
so each path has one owner — avoid two formatters rewriting the same file in one
hook.

`pick()` applies this automatically when oxfmt is co-picked with formatters:

| Co-picked formatter | Paths excluded from oxfmt |
| ------------------- | ----------------------- |
| `tombi-format` | `**/*.toml` |
| `ryl-format` | `**/*.yml`, `**/*.yaml` |
| `rumdl-format` | `**/*.md`, `**/*.markdown` |
| `mise-fmt` | files matching `Builtins.mise.glob` (root mise config files only) |

`mise-fmt` also owns those root mise config files against `tombi-format`:
`pick()` adds `Builtins.mise.glob` to the `tombi-format` exclude (the step or
the one inside the `tombi` group) when `mise` or `mise-fmt` is picked.
Keep a single formatter for mise arrays and comments. Tombi still lints them.

### Profiles

Use hk **profiles** for steps that are slow, network-dependent, or prone to
flaky failures — keep them off the default pre-commit path and opt in
explicitly (`--profile <name>` or a task flag). Do not use profiles to skip
required lint on every commit.

Checks that call the GitHub API run only under the `ci` profile, which CI
enables by passing `--profile ci` to the hk command, not `HK_PROFILE` in the
step env (risu, 2026-12-19): `arbitre-online` replaces
`arbitre` there ([ADR 0004](docs/adr/0004-lint-github-actions-with-arbitre.md)).
A check that needs a token or the GitHub API goes in that profile; keep an
offline variant on the default path when there is one. The `gh-actions-lock`
fix is the exception: it calls the API only to resolve a missing pin, which has
no offline way. `lychee` (`flaky`) was dropped
with its link checks (risu, 2026-12-18).

### Shell file matching

When both `glob` and `types` are set on a step, hk requires **both** to match
(AND), not either.

Do not add `types` on top of a builtin that already sets `glob` — use the
builtin scope, a replacement filter (`types` **or** `glob`, not both), or
consumer `glob` overrides in `hk.pkl`.

`types = shell` covers extension and shebang scripts; paths like `.bashrc`
without a shebang need **consumer-specific `glob`** in `hk.pkl`.

### `hygiene` group

Subset of [hk util builtins](https://hk.jdx.dev/builtins.html) with default
settings. When hk adds a new util builtin, include it in
[`helpers.pkl`](helpers.pkl) unless it is already listed below.

**Excluded:**

- `detect-private-key` — use catalog `betterleaks` for secrets scanning
- `check-added-large-files`
- `check-conventional-commit`
- `no-commit-to-branch`
- `python-check-ast`
- `python-debug-statements`

### Typecheck (`tsc`)

Pick `tsc` from the catalog (`Builtins.tsc`,
`workspace_indicator = "tsconfig.json"`, `tsc --noEmit`). One `tsconfig.json`
per tree is enough for most repos. Amend in consumer `hk.pkl` when you need
`dir`, a non-default `workspace_indicator`, `depends` (e.g. codegen before
typecheck), or extra `glob` entries (`checkJs`, `.astro`, …). Install
`npm:typescript` (e.g. `7.0.1-rc` for the native compiler) via mise for
`hk install --mise`.

## File selection

- For commands that consume `{{files}}`, put path selection in the hk step.
  Share exclusions in the preset when they apply to every consumer. Keep
  repository-specific exceptions on the affected step. Reserve top-level
  `exclude` for paths that every step, including secret scanning, must skip.
- Do not mirror Git ignores in hk. Normal Git selection omits ignored
  untracked files. Tracked or explicitly named paths may still be selected.
- For commands that discover inputs themselves, hk controls when they run.
  Configure the tool's project scope separately. Keep tool-side ignores when
  another supported entry point such as an editor needs them. Document the
  reason and check that a change containing only ignored paths cannot launch
  a step with no usable input.
- Test a normal file and an exception, including the exception alone. Check
  the staged hook and all-file runs with no personal Git excludes.

## Shared linter settings

If CLI flags cover all required lint or formatting rules, do not create a
configuration file. Put shared flags in the repo-checks step so consumers can
adopt the same rules and receive updates without copying files.

Use a configuration file when flags cannot express the required behavior,
such as per-rule options or path-specific exceptions. Keep the builtin
unchanged when the required file already supplies the policy. Avoid defining
the same rule in both places.

Make shared defaults overridable without copying a step. Let consumers add,
replace or drop a rule and opt into native configuration for scoped settings.
Document any discovery switch, file precedence and CLI options that still win.
Keep arbitrary settings in argv. Test both the shared default and an override
through check, fix and every probe. Keep small Python projects on the shared
strict Ruff group even if they have only one script.

Follow [Configuration Defaults](#configuration-defaults) for files and CLI
flags alike. Before adding an option, check what the pinned tool does with
that option omitted, including inherited presets. Omit redundant options even
when documenting the intended style. Keep a reset only when it changes the
effective setting and explain which earlier value it overrides.

Use each formatter's default for layout, including indentation, wrapping,
quotes and spacing. Different tools may produce different styles. When a tool
preserves mixed input, choose one consistent style for that tool. Change a
default only for a current constraint such as a parser incompatibility or an
unbreakable line. Document the reason by the setting, test it on real files
and remove it when the constraint disappears. Keep semantic checks strict.
See [ADR 0002](docs/adr/0002-no-editorconfig.md).

When changing a copied linter configuration, inspect every active consumer and
update all affected copies together. Preserve project-specific overrides. For
ryl, update the shared [YAML policy](.ryl.toml) here. Its contents travel with
the pinned step through `--config-data`. Install the actual tool by default,
with the
[Renovate exception](docs/adr/0007-check-repository-conventions.md).

## hk version bumps

[`presets.pkl`](presets.pkl) inlines `min_hk_version = "x.y.z"` and
`recheck_after_fix = true` (no hooks). Consumer `hk.pkl`
sets top-level `steps` (or uses `standardHooks()` for explicit hooks).
[Renovate](.github/renovate.json5) bumps hk `package://…` imports;
[`renovate-config`](https://github.com/risu729/renovate-config) bumps
the `repo-checks` package version in consumer `hk.pkl`.

## Checklist for new steps

1. Can the builtin run unchanged? Can shared flags cover all the rules
   without a configuration file? Explain any necessary override.
2. Custom step or hook? Use `new Config.Step` / `new Config.Hook` (not anonymous
   `{ … }`).
3. File scope — keep builtin `glob` unless `types`, `exclude`, or a narrower
   `glob` fixes a real mismatch; lockfile excludes where needed.
4. Formatters with `fix`: builtin `check_diff` or `check_list_files` when
   available; plain `check` only for non-fix linters.
5. When updating: min tool version comment if new flags require it.
6. `batch` / `depends` / `profiles` only when the tool or workflow requires it.
7. Correct necessary existing [README.md](README.md) instructions without
   routine expansion.
8. `mise run check`.

## Development

`mise install` installs the pinned tools. Outside CI, its postinstall hook also
runs `hk install --mise`, which installs the git hooks. Commit through the
pre-commit hook, which runs the hk checks on the staged files before CI does; do
not bypass it with `git commit --no-verify` or `HK=0`.

| Task | Command |
| --- | --- |
| Tests, then lint and format with fixes | `mise run check` |
| Tests, then lint without fixes | `mise run check --lint` |
| Tests only | `mise run test` |

Tasks live in [`mise.toml`](mise.toml) under `[tasks]`. Put a file task in
`mise-tasks/`, which mise loads by default, instead of adding a `tasks.toml` or
`[task_config] includes` (risu, 2026-12-18).

`mise run test` runs `hk --cd tests test` against
[`tests/hk.pkl`](tests/hk.pkl). hk's config cache does not notice edits to files
that `helpers.pkl` loads with `read()`, such as [`checks/`](checks) and
[`.ryl.toml`](.ryl.toml); set `HK_CACHE=0` after editing them. The root
[`hk.pkl`](hk.pkl) amends the in-repository `presets.pkl`, so catalog changes
are checked here before consumers pin a release.

## Releases

Every push to `main` runs semantic-release
([`.github/workflows/release.yml`](.github/workflows/release.yml)), which
creates a tag and a GitHub release. The release job does not wait for CI.
Merging a PR therefore releases whatever its commit type implies. With the
default `releaseRules` of `@semantic-release/commit-analyzer` (14.0.0-beta.5,
as resolved by `npm:semantic-release` 26.0.2; `lib/default-release-rules.js`):

- `feat` releases a minor version.
- `fix` and `perf` release a patch version. A revert releases a patch only when
  its message contains `This reverts commit <sha>`, as GitHub's Revert button
  produces (the `revertPattern` of `conventional-changelog-angular` 9.4.0,
  `src/parser.js`); a bare `revert:` header releases nothing.
- A `BREAKING CHANGE:` footer, or `!` after the type such as
  `feat!: drop the lychee step`, releases a major version, even with a type such
  as `chore!:`. [`.releaserc.json`](.releaserc.json) sets
  `breakingHeaderPattern`, and `conventional-commits-parser` 7.1.4
  (`dist/CommitParser.js`) adds a `BREAKING CHANGE` note when it matches.
- Other types, such as `chore`, `ci`, `docs`, `refactor` and `test`, release
  nothing. Renovate uses `chore(deps)` and `ci(deps)` here, so dependency
  updates alone do not release.

Put a `BREAKING CHANGE:` footer in a commit message or in the squash commit
message when merging; the PR description is not part of the squash commit. Tags
look like `v3.1.0`. Consumers receive a release only when Renovate updates their
pin (see [Related Repositories](#related-repositories)).

Renovate's updates of the hk `package://` imports and `min_hk_version` in
`presets.pkl` and `helpers.pkl` are `chore(deps)` commits and do not release.
Release with a `fix:` commit when consumers need the new hk version.

Each release carries a Pkl package, one ZIP with the modules and the files they
read ([ADR 0009](docs/adr/0009-publish-a-pkl-package.md)).
[`release/package.mjs`](release/package.mjs) builds it before the tag is pushed,
so a failed build releases nothing. When an upload fails after that, delete the
draft release and the tag and rerun the job. [`PklProject`](PklProject) lists
what stays out of the ZIP; add new files that consumers do not need to it.
`mise run test` builds the package and loads every catalog step from it, as a
consumer would.

## Change Workflow

- The optional `Audit mise tools` job runs on PRs that change mise TOML
  files, `mise.lock` or the audit workflow, on every push to `main`, daily
  and on manual dispatch. It checks supported project tools against
  OSV. Review warnings and code scanning alerts when adding or updating
  tools. Findings do not block merging. An incomplete audit fails the job.
- Keep one scope per pull request.
- Branch from the latest `main`, or from a prerequisite PR's branch when
  stacking under the global agent rules. Do not push to `main` directly.
- Write commit messages and PR titles as Conventional Commits, for example
  `refactor: remove obsolete hk validation override` or
  `chore(deps): update dependency hk to v2.12.0`.
- Pull requests are squash-merged. GitHub uses the PR title as the squash commit
  subject only for multi-commit PRs; a single-commit PR keeps its commit
  subject, and the commit body is the concatenated commit messages, not the PR
  description. When merging, set the squash commit subject to the PR title.
- Every PR not opened by Renovate, including documentation-only PRs, needs a
  review by a reviewer that did not write the change (for an agent-authored PR,
  a separate review agent) before merging. Address each finding and summarize
  the review in the PR description.
- Before merging, wait for all CI jobs. Check the required jobs on the final
  PR head and the separate CodeQL rule. Investigate unexpected skips. Never
  skip, disable or weaken a test or check to get CI green.
- When adding, removing or renaming validation jobs, update the required
  contexts in [infra](https://github.com/risu729/infra) in the same rollout.
- Do not write an ADR, code or a PR for a design still under discussion with the
  owner. Propose it to the owner first and start only after explicit approval.
- Branches of merged PRs are deleted automatically. Delete branches of closed or
  abandoned PRs and other stale branches you created; leave `renovate/*`
  branches to Renovate.
- In another repository, merge only what the handbook's
  [repository ownership][repository-ownership] page allows (risu, 2026-12-20),
  under that repository's own review, CI and release rules.
- Merging to `main` can publish a release (see [Releases](#releases)).

## Configuration Defaults

Do not set a configuration option to the value its tool already uses. Leave it
unset unless the repository needs a different value. This applies to every tool
configuration here, including the steps in `presets.pkl` and `helpers.pkl`,
`.github/renovate.json5`, `mise.toml` and `hk.pkl`. Check the default in the
tool's source at the version in use (see [External Tools](#external-tools)), not
in its documentation.

A value equal to the default is still needed when it overrides a different value
from an extended preset or an earlier rule, for example a Renovate
`packageRules` entry that restores a default changed by [the shared
preset](https://github.com/risu729/renovate-config). Keep such a value and say
in a comment what it overrides.

The default must be the same in every tool version the repository allows, such
as each mise version from `min_version`. When an older allowed version has a
different default, raise the minimum in the same change or keep the value.

## Design Decisions

Record every design decision in this repository. Nothing should live only in a
chat, an issue thread or agent memory.

- Large decisions get an ADR at `docs/adr/NNNN-kebab-case-title.md`, numbered
  from `0001`, with Status, Context, Decision and Consequences sections. The
  status of a new ADR is `Accepted (YYYY-MM-DD)`, since designs under discussion
  are not written down yet. A replaced ADR stays in place with its status set to
  `Superseded by NNNN`.
- Smaller decisions go in the `docs/` page, README section or AGENTS.md section
  that owns the behavior.
- Rules for agents live in this file only. Do not add `CLAUDE.md` or other
  agent-specific instruction files.
- Recorded decisions are the current design and stay in force until a change is
  approved. They are not proof that the design is right: when a better design
  exists, propose it with its reasoning.

## External Tools

This repository depends heavily on hk, pkl, mise, Renovate and semantic-release.
When their behavior matters and is unclear, read their source code at the
version in use (`mise.toml`, `mise.lock`, and the hk `package://` imports in
`presets.pkl` and `helpers.pkl`) instead of guessing or relying on documentation
alone. Cite the file and line you relied on, as a permalink at the tag or commit
of that version (or the npm package version when there is no tag), in the PR or
document that depends on it.

Every mise configuration here that installs a tool with the npm backend, as
`npm:<package>` or through a registry shorthand that `mise.lock` resolves to
`backend = "npm:..."` (such as `oxfmt`), also configures `node`. mise can
install these packages without node (with its embedded aube by default) and
uses node only when the configuration already has it
([`get_dependencies`][mise-npm-deps]). The installed command still runs the
package's script with the first `node` on PATH: the embedded aube writes a shim
that runs `exec node <script>` ([`generate_posix_shim`][aube-posix-shim]), and
bun links the script with its `#!/usr/bin/env node` shebang. Without node in
the configuration the tool runs on whatever node the runner or machine has,
which can be older than the package's `engines.node`.

## Related Repositories

The shared configuration repositories release independently; consumers pin a
released version, and Renovate updates the pin.

- [renovate-config](https://github.com/risu729/renovate-config) provides the
  Renovate preset. Consumers extend it in `.github/renovate.json5`, for example
  `extends: ["github>risu729/renovate-config#3.23.2"]`.
- [repo-checks](https://github.com/risu729/repo-checks) provides hk
  `presets.pkl` and `helpers.pkl`. Consumers amend and import them in `hk.pkl`
  from the package of a release, for example
  `package://github.com/risu729/repo-checks/releases/download/v12.0.0/repo-checks@12.0.0#/presets.pkl`.
- [tsconfigs](https://github.com/risu729/tsconfigs) provides the npm package
  `@risu729/tsconfigs`. Consumers pin it in `package.json`, for example
  `"@risu729/tsconfigs": "3.0.1"`, and extend it from `tsconfig.json`.
- [wrangler-deploy-action](https://github.com/risu729/wrangler-deploy-action)
  provides a GitHub Action that deploys prebuilt Cloudflare Workers with `cf`.
  Like the shared configurations, it releases independently. Callers reference
  the exact release tag, for example
  `uses: risu729/wrangler-deploy-action@v4.2.0`, their
  `.github/workflows/actions.lock` records its commit, and Renovate updates
  both.

[dotfiles](https://github.com/risu729/dotfiles),
[github-notification-cleanup](https://github.com/risu729/github-notification-cleanup)
and [fuyugomori](https://github.com/risu729/fuyugomori) consume all three shared
configurations and call wrangler-deploy-action.
[railnet](https://github.com/risu729/railnet) consumes the shared configurations
and calls wrangler-deploy-action. wrangler-deploy-action uses renovate-config
and repo-checks. The shared configuration repositories also consume each other:
renovate-config uses repo-checks and tsconfigs, tsconfigs uses renovate-config
and repo-checks, and repo-checks uses renovate-config.

The shared configuration repositories are also used by other repositories of
risu729. Before changing a shared configuration, check how the change affects
every consumer that is not archived. The handbook describes
[how to find them][shared-config].

When a change needs consumers to adapt, update them instead of adding backward
compatibility to the shared configuration. Release the shared configuration
first, then open a PR in each consumer that pins the new release, and link those
PRs from the shared configuration PR. Follow the
[repository linking policy](https://github.com/risu729/handbook/blob/main/development/links.md)
when linking private consumers. The rules for merging those PRs are in
[Change Workflow](#change-workflow).

## Renovate Pull Requests

The handbook decides [who acts on an update][repository-ownership] and describes
the [daily review][daily-review]. The Repos project maintains this repository,
so it handles every update here.

Renovate automerges what its settings allow; do not merge those PRs by hand. For
a major update, or a grouped PR containing one (risu, 2026-12-20):

- Read the release notes and changelog, and the source at the new version when
  they are unclear. Check how the update affects this repository and its
  consumers.
- When it needs a code or configuration change, or brings a feature worth
  adopting, make the change in a separate PR. Include the update itself there
  when both must land together.
- Merge it once nothing is left to change, following the merge rules in
  [Change Workflow](#change-workflow).
- An agent never merges a major update that changes what this repository
  publishes, whether in Renovate's PR or its own. Prepare what it needs, then
  report it to the owner.

Never push to a Renovate branch, or close or reopen its PR; request a rebase
from Renovate instead.

The [shared preset][preset] (consumers pin a release of it, so check the pinned
tag when it differs from `main`) waits one day after a timestamped release
(`minimumReleaseAge`), except for `risu729/**` and `@risu729/**` packages. It
automerges minor, patch, pin, digest and lock file maintenance updates, and
every update of mise itself, including majors, since mise uses CalVer. Renovate
enables GitHub auto-merge on them, so GitHub merges each one once the required
checks pass (Renovate's default `platformAutomerge: true`). A Renovate PR
that stays open usually has a failing check or is a major update.

When a Renovate PR fails, find the root cause instead of retrying. The same
update often lands in several of risu729's repositories at once, for example a
shared dev tool such as hk, oxlint or mise. Check the same update in the other
repositories, fix the cause once, and apply the same fix to every affected
repository where [repository ownership][repository-ownership] assigns the update
to Repos. When the cause is in a shared configuration repository, fix it there
with a `fix:` or `feat:` commit so that a release is published; consumers
receive it through the Renovate update of their pin.

[repository-ownership]: https://github.com/risu729/handbook/blob/main/agents/repository-ownership.md
[daily-review]: https://github.com/risu729/handbook/blob/main/agents/scheduled-tasks.md
[shared-config]: https://github.com/risu729/handbook/blob/main/development/shared-config.md
[preset]: https://github.com/risu729/renovate-config/blob/main/src/default.json5
[mise-npm-deps]: https://github.com/jdx/mise/blob/v2026.11.8/src/backend/npm.rs#L1039-L1046
[aube-posix-shim]: https://github.com/aubepkg/aube/blob/v2.10.0/crates/aube-linker/src/sys.rs#L1093-L1124
