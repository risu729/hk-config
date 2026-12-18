# 3. Enforce the mise config policy with the `mise-policy` step

## Status

Accepted (2026-12-18)

## Context

The owner decided three rules for the mise configs of every repository that uses
this preset (2026-12-18):

- Tasks use mise's default locations: TOML tasks in `mise.toml` `[tasks]`, file
  tasks in `mise-tasks/`. No config sets `[task_config] includes`, which
  replaces the default task directories
  ([`default_task_includes`][mise-default-includes]).
- The root `mise.toml` sets `[settings] lockfile = true`, so mise creates a
  lockfile for a new config instead of only maintaining existing ones.
- The root `mise.toml` sets `lockfile_platforms` to `linux-arm64`,
  `linux-arm64-musl`, `linux-x64`, `linux-x64-musl` and `macos-arm64`, plus
  `windows-x64` in repositories that need Windows. Tools without a build for one
  of them are limited with `os =` in `[tools]`.

Rules that live only in documentation get missed by people and agents alike.
Every consumer already runs this preset in CI, so a check here fails a pull
request that breaks a rule.

No hk builtin and no `hk util` subcommand ([`src/cli/util/`][hk-util]) reads
TOML keys, and a consumer cannot add an `hk util` subcommand.

## Decision

The `mise` group gets a `mise-policy` step. It runs
[`checks/mise-policy.sh`](../../checks/mise-policy.sh), a POSIX sh script, on
every mise config file at any depth (`Builtins.mise.glob` with a `**/` prefix).

| Rule | Files | Fails on |
| --- | --- | --- |
| No `[task_config] includes` | every mise config | `includes = ["tasks.toml"]`, also `includes = []` |
| `lockfile = true`, a boolean | root `mise.toml` | unset, `false`, `"true"` |
| `lockfile_platforms` is one of the two shared lists, in any order | root `mise.toml` | unset, a string, any other list |
| No override of the root settings | other mise configs, such as `mise.linux.toml` or `.config/mise/conf.d/*.toml` | `lockfile = false`, any `lockfile_platforms` |

Another config may repeat `lockfile = true`, as a global config such as
dotfiles' `~/.config/mise/config.toml` does. Every repository names its root
config `mise.toml`, so the script does not look for the other root config names.

How it works:

- The script reads each config with `mise config get --file <file> <table>`.
  Every consumer has mise, so no TOML tool is added. The command parses the file
  as plain TOML ([`get.rs`][mise-config-get]): no trust prompt, no network. The
  script reads whole tables because they print as TOML: a key alone prints a
  string without quotes, so `"true"` would look like `true`. When mise loads
  settings, a value of the wrong type makes it warn `invalid type` and ignore
  the file's settings, so the check fails on it.
- `helpers.pkl` embeds the script with `read("checks/mise-policy.sh")`. A
  consumer imports `helpers.pkl` by URL, and pklr resolves the relative path
  against that URL ([`resource.rs`][pklr-read]; `https:` is allowed by
  [default][pklr-allowed]), so the script comes from the same hk-config release
  as the step.
- hk renders env values with tera ([`runner.rs`][hk-env-render]), so the script
  is wrapped in `{% raw %}` to keep `${#x}` and the like literal.
- Windows is not supported. The Windows command is empty, which skips the step
  there ([`has_command_for`][hk-has-command], [`is_empty`][hk-is-empty]).

A repository that does not follow the shared platform list keeps its own list,
with the reason, in its `mise.toml`, and turns off only that rule in `hk.pkl`.
Repeating the list in `hk.pkl` would duplicate `mise.toml`.

```pkl
steps = (helpers.pick(new Listing { "mise" })) {
  ["mise"] {
    steps {
      // lockfile_platforms is repository-specific; see mise.toml.
      ["mise-policy"] { env { ["HK_CONFIG_MISE_POLICY_SKIP"] = "lockfile_platforms" } }
    }
  }
}
```

`HK_CONFIG_MISE_POLICY_SKIP` takes space-separated rule names.
`lockfile_platforms` is the only one; the other rules apply everywhere. The
value must still be an array.

## Consequences

- Repositories that pick the `mise` group get the check when they update
  hk-config. The others pick `mise-policy` on its own.
- A change to a rule is a change to the script, this ADR and the README in one
  pull request.
- hk caches the evaluated config and tracks local imports, but not files that
  `read()` loads ([`load_config_cached_with`][hk-config-cache]). After editing
  the script locally, run hk with `HK_CACHE=0`. CI and consumers are not
  affected: CI starts without a cache, and consumers read a fixed release.

[mise-default-includes]: https://github.com/jdx/mise/blob/v2026.12.12/src/config/tasks/includes.rs#L57-L65
[mise-config-get]: https://github.com/jdx/mise/blob/v2026.12.12/src/cli/config/get.rs#L77
[hk-util]: https://github.com/jdx/hk/tree/v2.17.0/src/cli/util
[hk-env-render]: https://github.com/jdx/hk/blob/v2.17.0/src/step/runner.rs#L394
[hk-has-command]: https://github.com/jdx/hk/blob/v2.17.0/src/step/runner.rs#L947-L951
[hk-is-empty]: https://github.com/jdx/hk/blob/v2.17.0/src/step/types.rs#L505-L510
[hk-config-cache]: https://github.com/jdx/hk/blob/v2.17.0/src/config.rs#L490-L560
[pklr-read]: https://github.com/jdx/pklr/blob/v7.0.0/src/eval/resource.rs#L104-L126
[pklr-allowed]: https://github.com/jdx/pklr/blob/v7.0.0/src/eval/resource.rs#L5-L13
