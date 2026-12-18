# 6. Name single-tool groups after the tool, split the hk group, and drop typos

## Status

Accepted (2026-12-18)

## Context

Two catalog keys did not say what they run:

- `yaml` held `ryl` and `ryl-format`, so the key named a file type while every
  other group with one tool (`tombi`, `rumdl`, `ruff`) is named after the tool.
- `hk` held `hk-validate`, `pkl` and `pkl-format`. `hk-validate` needs only hk,
  which every consumer already runs; `pkl` and `pkl-format` also need Apple pkl
  in the consumer's `mise.toml`.

`typos` was picked by most consumers. Their commit histories show typo fixes
only from 2024 and January 2025
([dotfiles#458](https://github.com/risu729/dotfiles/pull/458),
[dotfiles#911](https://github.com/risu729/dotfiles/pull/911),
[renovate-config#12](https://github.com/risu729/renovate-config/pull/12)),
before agents wrote most of the code. Meanwhile 8 consumers keep a typos config
with 56 exceptions (46 words, 1 identifier, 9 ignore patterns), such as provider
spellings (`swiching` and `Infomation` in kogane) and project names, and the
step once renamed files in fix mode (#311).

## Decision

- A group with one tool is named after it: `yaml` becomes `ryl`, and the `pkl`
  group holds `pkl` and `pkl-format`.
- `hk-validate` is a top-level step.
- Nothing is picked by default: every consumer keeps listing its picks.
- The `typos` step is removed (risu, 2026-12-18).

## Consequences

- Consumers rename `"yaml"` to `"ryl"` and `"hk"` to `"hk-validate"` plus
  `"pkl"`, and drop `"typos"`, its `mise.toml` pin and its config (`.typos.toml`
  or `typos.toml`).
- `ryl` and `pkl` name both a group and a step inside it. `pick()` takes the
  group; a consumer that wants the step alone uses
  `helpers.findCatalogStep("ryl", helpers.lintSteps())`.
- Spelling mistakes are left to review.
