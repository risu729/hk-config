import { execFileSync } from "node:child_process";

/**
 * Build the Pkl package declared in PklProject.
 * @param {string} version Version without the leading "v".
 * @param {string} directory Output directory.
 */
export function buildPackage(version, directory) {
  // semantic-release never reuses a version, so skip the request that looks for a published one.
  execFileSync("pkl", ["project", "package", "--skip-publish-check", "--output-path", directory], {
    env: { ...process.env, REPO_CHECKS_VERSION: version },
    stdio: "inherit",
  });
}

/** The semantic-release step that runs before the tag is pushed. */
export function prepare(_pluginConfig, { nextRelease: { version } }) {
  buildPackage(version, "dist");
}
