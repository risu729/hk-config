import { lstatSync, readFileSync, readdirSync } from "node:fs";

const names = new Set(readdirSync("."));
function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

switch (process.argv.at(-1)) {
  case "required-files":
    for (const file of ["README.md", "AGENTS.md", ".gitignore", ".gitattributes"]) {
      if (!names.has(file) || !lstatSync(file).isFile()) {
        fail(`${file}: add a regular file at the repository root`);
      }
    }
    break;
  case "forbidden-files":
    for (const file of ["CLAUDE.md", ".editorconfig"]) {
      if (names.has(file)) fail(`${file}: remove this root entry`);
    }
    break;
  case "git-attributes": {
    const file = ".gitattributes";
    if (!names.has(file) || !lstatSync(file).isFile()) {
      fail(`${file}: missing root attributes file`);
    } else if (readFileSync(file, "utf8").split(/\r?\n/, 1)[0] !== "* text=auto eol=lf") {
      fail(`${file}: start line 1 with exactly '* text=auto eol=lf' and keep exceptions below`);
    }
    break;
  }
  default:
    throw new Error("Unknown repository check");
}
