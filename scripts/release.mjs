import assert from "node:assert/strict";
import { read, save, dir } from "./inventory.mjs";
import { robotsText } from "../src/indexing.ts";
import "./safety.mjs";

const production = read("dist/robots.txt") === robotsText(true);
if (process.argv.includes("--production")) {
  assert(production, "预览构建不能作为正式包");
}
const gate = {
  mode: production ? "production" : "preview",
  review: "NEEDS_HUMAN_REVIEW",
  deployment: "NOT_CHECKED",
  indexing: production ? "ALLOWED_FOR_CANONICAL_PAGES" : "BLOCKED",
  submittedByScript: false,
  technical: JSON.parse(read(dir + "privacy.json")).status,
};
save(dir + "RELEASE.json", gate);
console.log(gate);
