# 1. Lint and format YAML with ryl, as strictly as it allows

- Status: accepted
- Date: 2026-12-09
- Deciders: risu729

## Context

The `yaml` group ran yamllint (Python, installed through pipx and uv) and yamlfmt (Go). Every
consumer copied the same `.yamllint.yaml`: the `default` preset with `document-start`
forbidden, one space before inline comments, `line-length` off and `truthy` keys unchecked.
yamllint and yamlfmt disagreed on some layout and were configured separately.

[ryl](https://github.com/owenlamont/ryl) reimplements yamllint in Rust, adds rules yamllint
lacks, and ships a formatter (`ryl format`) that reads the same config as the linter and warns
when a lint option rejects its output. hk has `ryl` and `ryl_format` builtins.

## Decision

- The `yaml` group is `ryl` + `ryl-format`. `yamllint` and `yamlfmt` are removed.
- The rules are as strict as ryl allows: every rule (`ALL = "enable"`) and every opt-in option is
  on, and warnings fail (`[lint] strict = true`, and `--strict` in the step). The canonical
  config is [`.ryl.toml`](../../.ryl.toml); consumers copy it unchanged, because ryl's TOML
  config has no `extends`.
- Exceptions, each for a reason that cannot be fixed in the YAML:
  - `key-ordering` is off: alphabetical keys fight the semantic order of workflows, actions and
    compose files.
  - `indentation.check-multi-line-strings` stays off: it requires every line of a block scalar
    at one indent, so shell in `run: |` could not indent `if` bodies or continuation lines.
  - `line-length` is 100, not 80: an action pin (`uses: owner/repo@<40-char SHA> # vX.Y.Z`)
    cannot be wrapped and reaches 94 characters.
- Choices that follow from strictness: a workflow's `on` key is quoted (`"on":`) so `truthy`
  checks keys; empty event triggers are `{}`; block scalars carry an explicit chomping
  indicator; flow collections are block; strings are quoted only when needed, with double
  quotes.
- The `ryl` step drops the builtin's `check_diff` and `check_list_files`. `ryl check --diff`
  ignores strict and exits 0 when it changes nothing, and hk skips `fix` and `check` in fix mode
  when the probe exits 0, so a file whose only findings are unfixable (an over-long line) passed
  pre-commit. `ryl check --list-files` lists every linted file and exits 0. Without both probes,
  `ryl check --strict --fix` runs and fails on what it leaves.
- `yamlLockExcludes` matches lockfiles at any depth (`**/pnpm-lock.yaml`,
  `**/aube-lock.yaml`), since hk matches globs against the whole path.

## Consequences

- Consumers drop yamllint, yamlfmt, and uv or Python when only yamllint needed them, and pin
  `aqua:owenlamont/ryl` (the mise registry has no short name).
- Upgrading ryl can add rules that `ALL` turns on; Renovate updates surface them as failing
  checks.
- A `.yamllint.yaml` left without a `.ryl.toml` makes ryl exit 2 (it cannot parse GitHub's
  `Icon[\r]` `.gitignore` pattern), so the config swap and the hk-config bump land together.
