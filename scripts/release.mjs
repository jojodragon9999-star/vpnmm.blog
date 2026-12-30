import { read, save, dir } from "./inventory.mjs";
const gate = {
  review: "NEEDS_HUMAN_REVIEW",
  deployment: "BLOCKED",
  indexing: "BLOCKED",
  deployed: false,
  submitted: false,
  reasons: [
    "未收到本轮正式部署或提交索引授权",
    "未完成人工审核",
    "预览产物为 noindex，禁止直接作为开放索引版本",
  ],
  technical: JSON.parse(read(dir + "privacy.json")).status,
};
save(dir + "RELEASE.json", gate);
console.log(gate);
if (process.argv.includes("--production")) process.exitCode = 2;
