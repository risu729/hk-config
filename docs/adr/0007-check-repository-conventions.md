# 7. Check repository conventions in hk

## Status

Accepted (2026-12-20)

## Context

Agents need one discoverable entry point and contributors need a predictable
checkout. These requirements span repositories. Keeping a second checklist
in the handbook would give agents two places to look for the same policy.

## Decision

Keep executable policy and its rationale here. Use the handbook for guidance
that needs judgment. Leave `hygiene` for upstream utilities.

- Pick `repository` to require a root README for readers, AGENTS.md for agents,
  .gitignore for repository-specific exclusions (an empty file is fine), and
  .gitattributes. Reject a second instruction file (CLAUDE.md) and
  [.editorconfig](0002-no-editorconfig.md) at the root. Nested examples and
  vendored trees are outside this check.
- Require `* text=auto eol=lf` on line one so text checks out consistently.
  Keep exceptions for fixtures and other byte-sensitive paths below it.
- Pick `renovate-policy` to require one configuration under .github and a
  versioned reference to the shared preset. A second configuration can hide
  the intended one. The preset repository itself follows its own default
  branch to exercise changes without waiting for its next release.
- Install each tool with its checks by default. Renovate is expensive to
  install, so a preset pin with simple overrides needs only the Bun policy
  check. Pick the full `renovate` group for the preset itself and for complex
  configurations such as several custom managers or interacting rules.
  It includes the policy check and `renovate-config-validator --strict`.

## Consequences

The checks inspect the working tree even for unrelated changes. CI checks a
clean checkout, so a local untracked file cannot satisfy a requirement there.
The checks leave file contents and exceptions to maintainers. The lightweight
Renovate policy does not validate the complete schema or resolve presets.
