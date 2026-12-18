# 2. No .editorconfig: formatting comes from the tools' defaults and hk

## Status

Accepted (2026-12-09)

## Context

Seven consumer repositories (fumi, infra, nebus, pateat, railnet, suguri,
tayori) carried the same `.editorconfig` keys (in varying order); railnet added
a `[*.py]` section:

```ini
root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
indent_style = space
indent_size = 2
trim_trailing_whitespace = true

[*.py]
indent_size = 4
```

The project repositories and the other consumers have none. Of the tools these
repositories run (the catalog in
[`helpers.pkl`](https://github.com/risu729/hk-config/blob/v3.3.0/helpers.pkl) at
v3.2.2 and v3.3.0, plus their own steps), only oxfmt applies these keys, and
every value equals its default:

- oxfmt 0.75.0 takes the nearest `.editorconfig` walking up from the working
  directory and does not stop at `root = true`
  ([editorconfig.rs](https://github.com/oxc-project/oxc/blob/oxfmt_v0.75.0/apps/oxfmt/src/core/config/editorconfig.rs#L13-L16)).
  It fills `max_line_length`, `end_of_line`, `indent_style`,
  `indent_size`/`tab_width`, `insert_final_newline` and `quote_type` only where
  `.oxfmtrc` leaves them unset
  ([L89-L150](https://github.com/oxc-project/oxc/blob/oxfmt_v0.75.0/apps/oxfmt/src/core/config/editorconfig.rs#L89-L150)).
  Its defaults are `useTabs: false`, `tabWidth: 2`, `endOfLine: "lf"`
  ([oxfmtrc.rs](https://github.com/oxc-project/oxc/blob/oxfmt_v0.75.0/apps/oxfmt/src/core/oxfmtrc.rs#L81-L103);
  unset values keep the formatter's defaults,
  [to_core_options.rs](https://github.com/oxc-project/oxc/blob/oxfmt_v0.75.0/apps/oxfmt/src/core/options/to_core_options.rs#L14-L39))
  and `insertFinalNewline: true`
  ([format.rs](https://github.com/oxc-project/oxc/blob/oxfmt_v0.75.0/apps/oxfmt/src/core/format.rs#L165)).
- rumdl (0.3.4 to 0.4.0) reads it only with `[global] editorconfig = true`,
  default false
  ([types.rs](https://github.com/rvben/rumdl/blob/v0.4.0/src/config/types.rs#L915-L920)).
  No consumer sets it.
- shfmt 3.15.0 ignores it when any formatting flag is given
  ([main.go](https://github.com/mvdan/sh/blob/v3.15.0/cmd/shfmt/main.go#L208-L212)),
  and the `shfmt` step passes `--simplify`
  ([L93](https://github.com/mvdan/sh/blob/v3.15.0/cmd/shfmt/main.go#L93)).
- ShellCheck 0.12.0 reads only `shellcheck.*` keys
  ([shellcheck.1.md](https://github.com/koalaman/shellcheck/blob/v0.12.0/shellcheck.1.md#editorconfig)).
- Renovate reads it when it creates an onboarding PR
  ([config.ts](https://github.com/renovatebot/renovate/blob/4e0fccd35b1fb08422ce0742e925b8a389cf4fd2/lib/workers/repository/onboarding/branch/config.ts#L112))
  and, for `max_line_length` only, in a config migration PR of a repository with
  a Prettier config
  ([migrated-data.ts](https://github.com/renovatebot/renovate/blob/4e0fccd35b1fb08422ce0742e925b8a389cf4fd2/lib/workers/repository/config-migration/branch/migrated-data.ts#L56-L93)).
- The source of tombi 1.11.4, ryl 0.30.0, yamlfmt 0.21.0, yamllint 1.38.0, ruff
  0.17.6, pkl 0.33.1, hk 2.15.0 and 2.16.0, mise 2026.12.6, jactionlint 2.7.1,
  oxlint, typos, lychee, zizmor, hadolint, pinact, ghalint, betterleaks,
  terraform and tflint has no `.editorconfig` reader (ryl's `migrate` only warns
  that it does not import one).

The line-ending, final-newline and whitespace keys are already enforced outside
the editor: `* text=auto eol=lf` in `.gitattributes`, the `hygiene` group's
`newlines` and `trailing-whitespace` steps (run with `fix = true` in
pre-commit), and the formatters' defaults. `charset = utf-8` has no checker;
`byte-order-marker` only removes a UTF-8 BOM. ruff format indents Python with
four spaces by default.

## Decision

- Repositories that use this preset keep no `.editorconfig`. Indentation, line
  endings and final newlines are whatever each formatter's default (or its own
  config, where a repository needs a different value) produces, and hk enforces
  them. Tabs or spaces are not a goal in themselves; the tool default wins
  (owner, 2026-12-09 21:59 UTC).
- No guard against a `.editorconfig` in a parent directory is added to tool
  configs, so kogane's `useTabs: false` in `.oxfmtrc.json`, which equals the
  default, is removed too.

## Consequences

- Editors that read `.editorconfig` (VS Code with the EditorConfig extension,
  JetBrains IDEs, Neovim) fall back to their own settings. Their output is
  corrected by hk and the formatters before commit; files no formatter covers
  (such as SQL migrations) follow the editor's indentation detection.
- GitHub shows tabs at the viewer's tab size preference instead of
  `indent_size`.
- oxfmt (nearest file) and ShellCheck (up to `root = true`, then
  `~/.config/editorconfig.ini`) can pick up a `.editorconfig` from a directory
  above the checkout. CI runners and cloud sessions have none, so a local one
  changes only local results, and CI reports the difference.
