import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { load } from "cheerio";
import { isPublicBuild } from "../src/indexing.ts";

const target = process.argv[2];
assert(["preview", "production"].includes(target));
const production = target === "production";
const main = { CF_PAGES: "1", CF_PAGES_BRANCH: "main" };
assert.equal(isPublicBuild(main), true);
for (const env of [
  {},
  { CF_PAGES: "1" },
  { ...main, CF_PAGES_BRANCH: "feature" },
  { ...main, VPNMM_INDEX_MODE: "preview" },
]) {
  assert.equal(isPublicBuild(env), false);
}
const read = (name) => readFileSync("dist/" + name, "utf8");
const site = "https://vpnmm.blog/";
assert.equal(
  read("robots.txt"),
  production
    ? "User-agent: *\nAllow: /\n\nSitemap: https://vpnmm.blog/sitemap-all.xml\n"
    : "User-agent: *\nDisallow: /\n",
);
const headers = read("_headers");
assert.match(headers, /\/robots\.txt\n  Cache-Control: no-store,/);
assert(!headers.includes("https://vpnmm.blog/"));
assert.deepEqual(
  headers.split("\n").filter((line) => line.startsWith("https://")),
  [
    "https://vpnmm-blog.pages.dev/*",
    "https://:deployment.vpnmm-blog.pages.dev/*",
  ],
);
const maps = (file, root) => {
  const $ = load(read(file), { xml: true });
  assert.equal(
    $(root).attr("xmlns"),
    "http://www.sitemaps.org/schemas/sitemap/0.9",
  );
  return $("loc")
    .toArray()
    .map((el) => {
      const url = $(el).text();
      assert(url.startsWith(site) && !/[?#]/.test(url), url);
      return url.slice(site.length);
    });
};
const parts = maps("sitemap.xml", "sitemapindex");
const urls = parts.flatMap((f) => maps(f, "urlset"));
const direct = maps("sitemap-all.xml", "urlset");
assert.deepEqual(direct, urls);
const flat = load(read("sitemap-all.xml"), { xml: true });
assert.equal(flat("urlset > url").length, urls.length);
const revisions = JSON.parse(readFileSync("content/revisions.json", "utf8"));
flat("urlset > url").each((i, node) => {
  const entry = flat(node);
  assert.equal(entry.children("loc").text(), site + urls[i]);
  assert.equal(entry.children("lastmod").text(), revisions["/" + urls[i]].date);
});
assert.equal(new Set(parts).size, parts.length);
assert.equal(new Set(urls).size, urls.length);
assert(!urls.includes("404.html"));
const html = readdirSync("dist", { recursive: true }).filter((p) =>
  p.endsWith(".html"),
);
assert.deepEqual(
  html.sort(),
  [...urls.map((u) => u + "index.html"), "404.html"].sort(),
);
for (const file of html) {
  const $ = load(read(file));
  const target = file.replace(/index\.html$/, "");
  assert.equal($("link[rel=canonical]").attr("href"), site + target, file);
  assert.equal(
    $("meta[name=robots]").attr("content"),
    production && file !== "404.html" ? "index,follow" : "noindex,nofollow",
    file,
  );
  assert.equal($("meta[name=googlebot]").length, 0);
}
console.log(
  "PASS",
  target,
  "single sitemap matches",
  parts.length,
  "child maps",
  urls.length,
  "canonical pages, 404 excluded",
);
