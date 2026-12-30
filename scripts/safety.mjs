import fs from "node:fs";
import assert from "node:assert/strict";
import { load } from "cheerio";
import { read, save, dir } from "./inventory.mjs";
import { robotsMeta, robotsText } from "../src/indexing.ts";
import { brands } from "../src/data.ts";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((x) => fs.statSync("dist/" + x).isFile());
const allowed = JSON.parse(read("content/confirmed-links.json")).map(
  (r) => r[2],
);
const policy = read("dist/robots.txt");
const production = policy === robotsText(true);
assert.equal(policy, robotsText(production));
let registrations = 0,
  pages = 0;
for (const file of files) {
  assert(
    !/(^|\/)(reports|scripts|draft|private|baseline|tests|content)(\/|$)|\.map$|\.csv$|\.log$|\.env/.test(
      file,
    ),
    file,
  );
  if (file !== "_headers" && !/\.(html|xml|js|json|txt|css|svg)$/.test(file))
    continue;
  const body = read("dist/" + file);
  assert(
    !/-----BEGIN .*PRIVATE KEY|Bearer [\w-]{20}|\/workspace\/|\/tmp\/|search-import-template|measurements\.csv|NEEDS_HUMAN_REVIEW|API_KEY=|(?:ss|vmess|vless|trojan):\/\//i.test(
      body,
    ),
    file,
  );
  if (!file.endsWith(".html")) continue;
  const $ = load(body);
  assert.equal($("head meta[name=robots]").length, 1, file);
  assert.equal(
    $("head meta[name=robots]").attr("content"),
    robotsMeta("/" + file, production),
    file,
  );
  $('a[href*="code="]').each((_, e) => {
    const a = $(e);
    assert(allowed.includes(a.attr("href")));
    assert.equal(a.attr("rel"), "nofollow sponsored noopener");
    assert(a.siblings("small").text().includes("佣金"));
    registrations++;
  });
  assert.equal($('script[src^="http"]').length, 0);
  pages++;
}
const search = JSON.parse(read("dist/search.json"));
assert.equal(search.length, pages - 1);
assert(
  !search.some(
    ([u, t, body]) =>
      u.includes("404") ||
      u.includes("?") ||
      body.includes("推广链接 · 可能获佣金"),
  ),
);
assert(files.includes("404.html"));
assert.equal(new Set(allowed).size, 14);
assert(brands.every((b) => b.linkApproved || process.env.NO_PROMOTION));
const result = {
  mode: production ? "production" : "preview",
  files: files.length,
  pages,
  registrations,
  search: search.length,
  scope:
    "静态文件名、常见密钥与配置模式、推广链接、索引隔离和外部脚本检查，非人工隐私审核",
  status: "PASS",
};
save(dir + "privacy.json", result);
console.log(result);
