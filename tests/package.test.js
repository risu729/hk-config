import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildPackage } from "../release/package.mjs";

// Consumers load the modules from a release ZIP, so a file that `exclude` drops by mistake breaks
// them without failing the tests that read this checkout.
test("hk loads every step from the built package with one download", async () => {
  const directory = mkdtempSync(join(tmpdir(), "repo-checks-"));
  const requests = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      requests.push(pathname);
      return new Response(Bun.file(join(directory, "dist", pathname)));
    },
  });
  try {
    buildPackage("0.0.0", join(directory, "dist"));

    const release = "github.com/risu729/repo-checks/releases/download/v0.0.0/";
    const consumer = readFileSync(join(import.meta.dir, "pick-all/hk.pkl"), "utf8").replaceAll(
      "../../",
      `package://${release}repo-checks@0.0.0#/`,
    );
    writeFileSync(join(directory, "hk.pkl"), consumer);

    const hk = Bun.spawn(["hk", "validate", "--deny-warnings"], {
      cwd: directory,
      env: {
        ...process.env,
        HK_CACHE_DIR: join(directory, "hk"),
        HK_PKL_CACHE_DIR: join(directory, "pklr"),
        HK_PKL_HTTP_REWRITE: `https://${release}=${server.url}`,
        NO_PROXY: "127.0.0.1",
        no_proxy: "127.0.0.1",
      },
      stdout: "inherit",
      stderr: "inherit",
    });
    expect(await hk.exited).toBe(0);
    expect(requests).toEqual(["/repo-checks@0.0.0.zip"]);
  } finally {
    await server.stop();
    rmSync(directory, { recursive: true });
  }
});
