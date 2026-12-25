# 10. Check cf configs with ast-grep

## Status

Accepted (2026-12-25)

## Context

infra manages the hostnames of Workers as Worker routes. A Custom Domain in an
application's `cloudflare.config.ts` would attach a hostname a second way, on
every deploy. risu asked for a shared step that fails when a config sets one,
and that also fails on deprecated settings (2026-12-25).

What cf 1.4.0 calls deprecated in a `cloudflare.config.ts`:

- The `"default"` scheduling policy of a Container, which also applies when none
  is set. `cf deploy` warns `DEPRECATED: Legacy container scheduling`, and the
  types of `@cloudflare/config` 1.3.1 say so in the comment of
  `schedulingPolicy`.
- `deliveryDelay` of a queue binding. `cf build` and `cf deploy` warn that it is
  deprecated and has no effect.
- A binding of the type `unsafe:metadata`, which `bindings.versionMetadata()`
  replaces. Both commands warn about it too.

Settings that cf has removed need no rule: its schema rejects unknown keys.

## Decision

The `cf-config` step runs [ast-grep](https://ast-grep.github.io/) with the rules
in [`checks/cf/`](../../checks/cf) on every `cloudflare.config.ts`.

- It reads the source instead of evaluating the config. Some configs set
  `domains` only from an environment variable that the release provides, so an
  evaluated config would look clean everywhere else. The step also needs no
  installed npm packages, which some lint jobs do not have.
- Any `domains` key fails, also an empty or conditional one. Keys inside `env`
  are values for the Worker and are ignored.
- _Default:_ `triggers.fetch()` fails too. It declares a route, not a Custom
  Domain, but it would also put a hostname that infra manages back into an
  application. This rule goes beyond what risu asked for and can change without
  a new decision from risu.
- A Container with an `image` must state its `schedulingPolicy` in the same
  object, because the default applies when a spread does not bring one.
- [`tests/cf-config.test.js`](../../tests/cf-config.test.js) compares the rules
  with the deprecation warnings in the cf release pinned in `mise.toml`, and
  with the comments in its config types. A cf update that adds one fails CI here
  until a rule covers it. Warnings that cf builds in a variable are not found.
- Nothing picks the step by default, so a release does not break a repository
  that still declares a hostname. Each one picks it once its configs pass.

## Alternatives

- `cf deploy --dry-run` prints the warnings itself, but it needs a full build
  and exits 0.
- Oxlint's `typescript/no-deprecated` follows the installed types, but cf 1.4.0
  has no `@deprecated` tag on any of its config types, so it would find nothing.
- A type-level or evaluated check with cf's loader needs Node.js and the
  installed packages, and misses hostnames that only a release sets.

## Consequences

- The rules see only the text of the config. A `domains` key from another file,
  a policy name in a variable and a renamed `triggers` import are not found.
- Removing the last hostname can publish a Worker on workers.dev, because
  `workersDev` defaults to `true` without `domains` and fetch triggers. The
  messages say so.
  The step does not require `workersDev: false`: some Workers use workers.dev on
  purpose.
- Legacy `wrangler.jsonc` files are not checked.
- Repositories that pick the step add `ast-grep` to `mise.toml`.
