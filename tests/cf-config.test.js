import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

const cf = realpathSync(
  join(
    execFileSync("mise", ["where", "npm:cf"], { encoding: "utf8" }).trim(),
    "node_modules/cf/dist",
  ),
);

// `cf-config` rejects the settings that the pinned cf calls deprecated. When an update of cf fails
// here, find out whether a `cloudflare.config.ts` can cause the new message. Then add a rule to
// checks/cf/ or list the message as out of reach. The search finds only messages that are written
// directly in the call that prints or collects them.
const covered = [
  "DEPRECATED: Legacy container scheduling", // cf-no-default-container-scheduling
  'The "delivery_delay" field in "…" is deprecated and has no effect.', // cf-no-queue-delivery-delay
  "The deployment object in the metadata binding is now deprecated.", // cf-no-unsafe-metadata-binding
];
// cf converts its config to the one of Wrangler and runs Wrangler's checks on the result. These
// warn about Wrangler fields that the strict schema of @cloudflare/config cannot produce.
const outOfReach = [
  "Because you've defined a [site] configuration, we're defaulting to \"workers-site\" for the deprecated `site.entry-point`field.",
  '"containers.configuration" is deprecated.',
  '"containers.instances" is deprecated.',
  '"containers.durable_objects" is deprecated.',
  '"containers.wrangler_ssh" is deprecated.',
  '"constraints.tier" has been deprecated in favor of "constraints.tiers".',
  'The "dev" instance_type has been renamed to "lite" and will be removed in a subsequent version.',
  'The "standard" instance_type has been renamed to "standard-1" and will be removed in a subsequent version.',
  'The "pipeline" field in "…" bindings is deprecated.',
  // Not about a config: an environment variable, and a library that `cf migrate` uses.
  'Using "…" environment variable.',
  "Deprecation warning: recast.print now returns an object with a .code property.",
];

test("the cf-config step knows the deprecations that cf warns about", () => {
  const messages = readdirSync(cf)
    .filter((file) => file.endsWith(".mjs"))
    .flatMap((file) => [
      ...readFileSync(join(cf, file), "utf8").matchAll(
        /\b(?:warnings\.push|warn)\(\[?(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g,
      ),
    ])
    .map(([, literal]) => literal.slice(1, -1).replaceAll("\\n", "\n").replaceAll(/\\(.)/g, "$1"))
    .filter((message) => /deprecat|renamed|will be removed/i.test(message))
    .map((message) => message.replaceAll(/\$\{\w+\}/g, "…").split(/(?<=\.)\s/)[0]);
  expect([...new Set(messages)].toSorted()).toEqual([...covered, ...outOfReach].toSorted());
});

test("the cf-config step knows the deprecations in the types of cf/config", () => {
  const types = dirname(Bun.resolveSync("@cloudflare/config/public", cf));
  const comments = readdirSync(types)
    .filter((file) => /^public.*\.d\.mts$/.test(file))
    .flatMap((file) => readFileSync(join(types, file), "utf8").match(/\/\*\*.*?\*\//gs))
    .filter((comment) => /deprecat/i.test(comment))
    .map((comment) => comment.replaceAll(/[\s*]+/g, " "));
  expect(comments).toHaveLength(1); // cf-no-default-container-scheduling
  expect(comments[0]).toContain('The `"default"` policy is deprecated. @default "default"');
});
