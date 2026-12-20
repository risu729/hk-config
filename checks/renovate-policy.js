import { existsSync, lstatSync, readFileSync } from "node:fs";

const extensions = ["json", "jsonc", "json5"];
const allowed = extensions.map((ext) => `.github/renovate.${ext}`);
const candidates = [
  ...allowed,
  ...extensions.flatMap((ext) => [
    `renovate.${ext}`,
    `.gitlab/renovate.${ext}`,
    `.renovaterc.${ext}`,
  ]),
  ".renovaterc",
];
const configs = candidates.filter((file) => lstatSync(file, { throwIfNoEntry: false }));
if (
  existsSync("package.json") &&
  Object.hasOwn(JSON.parse(readFileSync("package.json", "utf8")), "renovate")
) {
  configs.push("package.json");
}

const [file] = configs;
if (configs.length !== 1 || !allowed.includes(file) || !lstatSync(file).isFile()) {
  console.error("Keep exactly one Renovate config in .github/renovate.json, .jsonc or .json5");
  process.exit(1);
}

const text = readFileSync(file, "utf8");
const config = file.endsWith(".json5") ? Bun.JSON5.parse(text) : Bun.JSONC.parse(text);
const preset = "github>risu729/renovate-config";
const refs = Array.isArray(config?.extends)
  ? config.extends.filter(
      (s) => typeof s === "string" && (s === preset || s.startsWith(preset + "#")),
    )
  : [];
const self = process.env.HK_CONFIG_RENOVATE_SELF === "1";
if (
  refs.length !== 1 ||
  !(self ? refs[0] === preset : /^github>risu729\/renovate-config#\d+\.\d+\.\d+$/.test(refs[0]))
) {
  console.error(`${file}: extend ${preset}${self ? "" : "#X.Y.Z"} exactly once`);
  process.exit(1);
}
