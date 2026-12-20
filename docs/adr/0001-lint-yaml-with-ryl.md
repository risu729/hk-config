# 1. Lint and format YAML with ryl, as strictly as it allows

## Status

Accepted (2026-12-09)

## Context

The `yaml` group ran yamllint (Python, installed through pipx and uv) and
yamlfmt (Go). Every consumer copied the same `.yamllint.yaml`: the `default`
preset with `document-start` forbidden, one space before inline comments,
`line-length` off and `truthy` keys unchecked. yamllint and yamlfmt were
configured separately.

[ryl](https://github.com/owenlamont/ryl) reimplements yamllint in Rust, adds
rules yamllint lacks, and ships a formatter (`ryl format`) that reads the same
config as the linter and warns when a lint option rejects its output. hk has
`ryl` and `ryl_format` builtins.

## Decision

- The `yaml` group is `ryl` + `ryl-format`. `yamllint` and `yamlfmt` are
  removed.
- The rules are as strict as ryl allows: every rule (`ALL = "enable"`) and every
  opt-in check is on, and warnings fail (`[lint] strict = true`, and `--strict`
  in the step). The canonical config is [`.ryl.toml`](../../.ryl.toml);
  hk passes it through `--config-data` from the pinned preset for every command.
  This avoids copying the file even though ryl has no TOML `extends`.
- Exceptions, each for a reason the YAML cannot fix:
  - `key-ordering` is off: alphabetical keys fight the semantic order of
    workflows, actions and compose files.
  - `indentation.check-multi-line-strings` stays off: it requires every line of
    a block scalar at one indent
    ([indentation.rs](https://github.com/owenlamont/ryl/blob/v0.30.0/src/rules/indentation.rs#L1154-L1165)),
    so shell in `run: |` could not indent `if` bodies or continuation lines.
  - `hyphens.dash-on-own-line` stays off: it chooses a layout rather than
    catching a mistake.
- Keep ryl's default line length. Use `>-` to wrap a single value at spaces
  without adding a final newline. In multi-command scripts keep `|-` and wrap
  commands using the shell's continuation syntax. Keep long identifiers intact.
- Choices that follow from strictness: a workflow's `on` key is quoted (`'on':`)
  so `truthy` checks keys; empty event triggers are `{}`; block scalars carry an
  explicit chomping indicator; flow collections are block; strings are quoted
  only when needed, using the formatter's default single quotes.
- The `ryl` step drops the builtin's `check_diff` and `check_list_files`.
  `ryl check --diff` ignores strict
  ([main.rs](https://github.com/owenlamont/ryl/blob/v0.30.0/src/main.rs#L1577-L1581))
  and exits 0 when it changes nothing
  ([main.rs](https://github.com/owenlamont/ryl/blob/v0.30.0/src/main.rs#L2081-L2085)).
  In fix mode hk skips `fix` and `check` when that probe exits 0
  ([execution.rs](https://github.com/jdx/hk/blob/v2.16.0/src/step/execution.rs#L535-L544)),
  so a file whose only findings are unfixable (an over-long line) passed
  pre-commit. `ryl check --list-files` lists every linted file and exits 0
  ([main.rs](https://github.com/owenlamont/ryl/blob/v0.30.0/src/main.rs#L1564-L1571)).
  Without both probes, `ryl check --strict --fix` runs and fails on what it
  leaves.
- `yamlLockExcludes` matches lockfiles at any depth (`**/pnpm-lock.yaml`,
  `**/aube-lock.yaml`), since hk matches globs against the whole path
  ([glob.rs](https://github.com/jdx/hk/blob/v2.16.0/src/glob.rs#L41-L57)).

## Consequences

- Consumers drop yamllint, yamlfmt, and uv or Python when only yamllint needed
  them, and pin `aqua:owenlamont/ryl` (the mise registry has no short name).
- Upgrading ryl can add rules that `ALL` turns on; Renovate updates surface them
  as failing checks.
- A `.yamllint.yaml` with `ignore-from-file: .gitignore` left without a
  `.ryl.toml` makes ryl exit 2 on GitHub's `Icon[\r]` `.gitignore` pattern, so
  remove obsolete yamllint configuration when adopting the preset.
