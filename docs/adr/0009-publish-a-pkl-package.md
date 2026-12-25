# 9. Publish the presets as a Pkl package

## Status

Accepted (2026-12-25)

## Context

Consumers imported `presets.pkl` and `helpers.pkl` from
raw.githubusercontent.com at a release tag, and extended `tombi.toml` the same
way. On 2026-12-24 at least 21 CI jobs in 8 repositories failed because one of
these downloads returned 503 (19 jobs) or 429 (2 jobs). In 16 jobs hk made the
request, in 5 tombi did.

- hk 2.18.0 evaluates `hk.pkl` with pklr 7.0.1. It does not keep HTTPS modules
  on disk ([hk documentation][hk-share]), and it retries a failed one only by
  accident: a failed prefetch is requested once more, immediately.
- One CI job made 18 requests with tayori's `hk.pkl`: 9 for `hk check` and 9
  more for the `hk-validate` step.
- tombi 1.12.3 does not retry server errors. It falls back to a cached copy
  ([`cached.rs`][tombi-cached]), which a fresh runner does not have.

## Decision

risu approved both changes.

- Each release carries a [Pkl package][pkl-package], the form in which hk
  publishes its own modules. Consumers import `package://` URLs. hk downloads
  one ZIP, keeps it in `HK_PKL_CACHE_DIR`, and later hk processes in the job
  read that copy. With tayori's `hk.pkl` this is 1 request instead of 18, and
  the resolved configuration is the same.
- There is no shared `tombi.toml`. It raised three rules from their default
  `warn` to `error`, and the `tombi` step already runs with
  `--error-on-warnings`, so the step fails on the same files without it.

## Alternatives

- `hk:/git/github.com/risu729/repo-checks@<tag>/presets.pkl` makes hk fetch the
  repository with Git once and needs no package. It serves only `.pkl` files, so
  the scripts in `checks/` and `.ryl.toml` would have to be embedded in Pkl
  strings, where shellcheck and the formatters do not see them.
- Installing a release with mise adds retries and a cache in CI. `amends` takes
  a constant path, so every repository would need a symbolic link to the
  installation and a hook that creates it.
- A copy or a Git submodule in each repository needs an update in every
  repository for each release, and a clone without the submodule cannot run its
  hooks.
- A CI cache for `HK_CACHE_DIR` needs a step in every workflow, and the
  `hk-validate` step does not use the cached configuration.

## Consequences

- One failed download, followed by a second failure right after it, still fails
  a job. Nothing measured shows that GitHub Releases fails less often than
  raw.githubusercontent.com. If it is not enough, keep `HK_PKL_CACHE_DIR`
  between CI runs.
- tombi still downloads its schema catalog from schemastore.org.
- Consumers can pin only a release, not a commit.

[hk-share]:
https://github.com/jdx/hk/blob/v2.18.0/docs/configuration.md#share-configuration-across-repositories
[pkl-package]:
https://pkl-lang.org/main/current/language-reference/index.html#packages
[tombi-cached]:
https://github.com/tombi-toml/tombi/blob/v1.12.3/crates/tombi-schema-store/src/http_client/cached.rs
