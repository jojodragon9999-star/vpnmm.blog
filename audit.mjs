import { robotsMeta, robotsText } from "./src/indexing.ts";
import { units } from "./src/questions.ts";
import fs from "node:fs";
import assert from "node:assert/strict";
import { load } from "cheerio";
import { Converter } from "opencc-js";
import { brands, plans, coupons, date } from "./src/data.ts";
import { pages } from "./src/pages.ts";
const simp = Converter({ from: "tw", to: "cn" }),
  normalize = (s) =>
    simp(s.normalize("NFKC").toLowerCase()).replace(/[\s。，？?·｜]/g, "");
const read = (f) => fs.readFileSync(f, "utf8"),
  write = (f, d) =>
    fs.writeFileSync(f, typeof d === "string" ? d : JSON.stringify(d, null, 2));
fs.mkdirSync("reports/v3", { recursive: true });
const rev = JSON.parse(read("content/revisions.json"));
const approved = JSON.parse(read("tests/approved.json"));
assert.deepEqual(
  brands.map((b) => [
    b.brandId,
    b.name,
    b.registrationUrl,
    b.coupons.map((c) => c.code),
  ]),
  approved,
);
for (let [list, k] of [
  [brands, "brandId"],
  [plans, "planId"],
  [coupons, "couponId"],
])
  assert.equal(new Set(list.map((x) => x[k])).size, list.length);
assert.equal(brands.length, 14);
assert.equal(plans.length, 60);
assert.equal(coupons.length, 15);
for (let p of plans) {
  assert(p.source && p.gb > 0 && p.actualPrice > 0);
  if (p.billingMonths === 12) assert.equal(p.monthly, p.actualPrice / 12);
}
assert.deepEqual(
  brands[13].plans.map((p) => p.couponEligibility),
  ["暂无优惠", "by668", ...Array(5).fill("xk808")],
);
assert.deepEqual(
  brands[0].plans
    .slice(0, 4)
    .map((p) => [p.actualPrice, p.gb, p.billingMonths]),
  [
    [25, 150, 1],
    [50, 300, 1],
    [96, 60, 12],
    [50, 50, 0],
  ],
);
assert.equal(brands[5].type, "待核实");
if (fs.statSync("dist/404.html").isDirectory()) {
  const err = read("dist/404.html/index.html");
  fs.unlinkSync("dist/404.html/index.html");
  fs.rmdirSync("dist/404.html");
  write("dist/404.html", err);
}
if (!fs.existsSync("dist/.htaccess"))
  fs.copyFileSync("public/.htaccess", "dist/.htaccess");
assert.equal(read("dist/robots.txt"), robotsText());
const base = "https://vpnmm.blog",
  titles = new Set(),
  canon = new Set(),
  content = new Set(),
  anchors = {},
  edges = [],
  index = [],
  tasks = [],
  keywords = new Map(),
  conflicts = [],
  groups = {};
const banned =
  "无忧链接 灵猫网络 飞猫云 光速云 二猫云 暮光加速 全球云 快狸 榴莲云 闪电鼠 环球梯 神行 宇宙云 飞V 梯子云 灵动云 速界 光年梯 浪网 极连云".split(
    " ",
  );
for (let { url, title } of pages) {
  const raw = read("dist" + url + (url.endsWith("/") ? "index.html" : "")),
    $ = load(raw),
    doc = base + url,
    t = $("head > title").text();
  assert.equal($("head > title").length, 1, url);
  assert.equal($("head meta[name=robots]").length, 1, url);
  assert.equal(
    $("head meta[name=robots]").attr("content"),
    robotsMeta(url),
    url,
  );
  let level = 0;
  $("main :is(h1,h2,h3,h4,h5,h6)").each((_, el) => {
    const next = Number(el.name.slice(1));
    assert(next <= level + 1, url + " heading order: " + $(el).text());
    level = next;
  });
  assert.equal($("h1").length, 1, url);
  assert.equal($("[rel=canonical]").attr("href"), doc);
  assert(!titles.has(t) && !canon.has(doc) && t.includes("专线vpn"));
  titles.add(t);
  canon.add(doc);
  assert(
    $("[name=description]").attr("content") &&
      $('[property="og:image"]').length &&
      $('[name="twitter:card"]').length &&
      $("html").attr("lang") === "zh-CN",
  );
  assert(
    JSON.parse($('script[type="application/ld+json"]').text())["@graph"].some(
      (o) => o["@type"] === "BreadcrumbList",
    ),
  );
  assert.equal(
    $("img:not([alt]),img:not([width]),img:not([height])").length,
    0,
  );
  assert(
    !banned.some((n) => raw.includes(n)) &&
      !/localhost|96元\/月|(?<![0-9.])8元月付|AggregateRating/.test(raw),
  );
  anchors[url] = new Set(
    $("[id]")
      .map((_, x) => x.attribs.id)
      .get(),
  );
  assert.equal(anchors[url].size, $("[id]").length, url);
  $("a").each((_, e) => {
    let href = e.attribs.href;
    assert(href);
    let u = new URL(href, doc);
    if (u.pathname === "/catalog.json") return;
    if (u.origin === base)
      edges.push([url, u.pathname, decodeURIComponent(u.hash.slice(1))]);
    else if (href.includes("code=")) {
      assert(approved.some((b) => b[2] === href));
      assert.equal(e.attribs.rel, "nofollow sponsored noopener");
    }
  });
  for (let el of $("img,script[src],link[rel=stylesheet]").toArray())
    assert(
      fs.existsSync(
        "dist" + new URL(el.attribs.src || el.attribs.href, doc).pathname,
      ),
    );
  const body = $("main").text().trim();
  assert(body.length > 35 && !content.has(body), url);
  content.add(body);
  if (url === "/404.html") continue;
  const group = url.split("/")[1] || "main";
  (groups[group] ??= []).push(doc);
  const searchable = $("main").clone();
  searchable
    .find(
      "script,dialog,button,select,.tap-code,.signup,.brand-actions,.crumb,article details,aside,svg,[hidden]",
    )
    .remove();
  const aliases = brands.find((b) => b.url === url);
  const terms = aliases
    ? [
        aliases.brandId,
        aliases.brandId.replaceAll("-", " "),
        ...aliases.coupons.map((c) => c.code),
      ].join(" ")
    : "";
  const chapters = searchable
    .find("article section,article h3[id]")
    .toArray()
    .map((el) =>
      el.tagName === "h3"
        ? [el.attribs.id, $(el).text(), $(el).text() + $(el).next("p").text()]
        : [el.attribs.id, $(el).find("h2").text(), $(el).text()],
    );
  if (url === "/knowledge/traffic-reset/") {
    const phrases = JSON.parse(read("content/traffic-reset-search.json"));
    for (const [id, queries] of Object.entries(phrases)) {
      const chapter = chapters.find(([key]) => key === id);
      assert(chapter, "缺失问题对应段落 " + id);
      chapter.push(queries);
    }
  }
  for (const { id, title, aliases } of units[url]?.answers || []) {
    const node = searchable.find("#" + id);
    assert(
      node.length === 1 &&
        node.find("h3").text() === title &&
        node.find("p").text(),
      url + id,
    );
    chapters.unshift([id, title, node.text(), aliases]);
  }
  index.push([
    url,
    title,
    searchable.text().replace(/\s+/g, " ") + " " + terms,
    chapters,
  ]);
  const paragraphs = $("article section p")
    .toArray()
    .map((x) => $(x).text());
  const n =
    [...new Set(paragraphs)].join("").match(/\p{Script=Han}/gu)?.length || 0;
  if (["/guides/", "/research/price/"].includes(url)) assert(n >= 12000);
  if (["/guides/", "/research/price/"].includes(url))
    tasks.push({
      taskId: "S" + tasks.length,
      canonical: doc,
      intent: title,
      level: "S++",
      target: 12000,
      effective: n,
      original:
        url === "/guides/"
          ? "按任务拆分用量、刷新与设备风险"
          : "分组中位数、闲置率与盈亏平衡案例",
      evidence: "V1.0",
      tools: $("[data-calc]").attr("data-calc"),
      charts: $("main svg[role=img]").length,
      links: [
        ...new Set(
          $("article section a")
            .map((_, a) => a.attribs.href)
            .get(),
        ),
      ],
      status: "汉字达标，待真人审核",
    });
  let candidates = [
    title,
    ...$("main summary,article h2,main .voucher code")
      .map((_, e) => $(e).text().trim())
      .get(),
  ];
  if (url === "/clients/")
    candidates.push("v2rayN", "v2rayNG", "Clash Verge Rev", "Shadowrocket");
  if (url === "/") candidates.push("专线机场推荐", "优惠码查询", "专线机场");
  if (url === "/brands/") candidates.push("专线机场品牌库");
  for (let k of candidates) {
    if (
      !k ||
      k === "查看使用条件" ||
      k.startsWith("展开") ||
      k === "本篇目录" ||
      (!body.includes(k) && !t.includes(k))
    )
      continue;
    let key = normalize(k);
    if (keywords.has(key)) {
      if (keywords.get(key).targetUrl !== doc)
        conflicts.push([k, keywords.get(key).targetUrl, doc]);
      continue;
    }
    keywords.set(key, {
      keywordId: "KW" + (keywords.size + 1),
      keyword: k,
      normalizedKeyword: key,
      intent: /？/.test(k)
        ? "问题"
        : group === "brands"
          ? "品牌查询"
          : group === "coupons"
            ? "优惠核对"
            : group === "tools"
              ? "计算"
              : "信息查询",
      topicCluster: group,
      entity: title,
      funnelStage: ["brands", "pricing", "coupons"].includes(group)
        ? "比较"
        : "了解",
      targetUrl: doc,
      primaryKeyword: title,
      secondaryKeywords: [],
      searchDemandSource: "页面实词，无搜索量",
      priority: k === title ? 1 : 2,
      contentType: group,
      evidence: t.includes(k) ? "Title" : "静态正文",
      status: "已映射，需求待研究",
      lastReviewedAt: null,
    });
  }
}
for (let [from, to, hash] of edges)
  assert(
    anchors[to] && (!hash || anchors[to].has(hash)),
    [from, to, hash].join(" "),
  );
let reachable = new Set(["/"]);
for (let i = 0; i < pages.length; i++)
  for (let [f, t] of edges) if (reachable.has(f)) reachable.add(t);
assert.equal(reachable.size, index.length);
write("dist/search.json", JSON.stringify(index));
write("dist/catalog.json", { brands, plans, coupons, date });
const xml = (type, tag, urls) =>
  '<?xml version="1.0" encoding="UTF-8"?><' +
  type +
  ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  urls
    .map(
      (u) =>
        "<" +
        tag +
        "><loc>" +
        u +
        "</loc>" +
        (tag === "url"
          ? "<lastmod>" + rev[new URL(u).pathname].date + "</lastmod>"
          : "") +
        "</" +
        tag +
        ">",
    )
    .join("") +
  "</" +
  type +
  ">";
for (let [group, urls] of Object.entries(groups))
  write("dist/map-" + group + ".xml", xml("urlset", "url", urls));
// Provide a direct URL list alongside the existing partitioned sitemap index.
const allUrls = Object.values(groups).flat();
assert.equal(allUrls.length, index.length);
assert.equal(new Set(allUrls).size, allUrls.length);
assert(allUrls.length > 0 && allUrls.length <= 50000);
const directMap = xml("urlset", "url", allUrls);
assert(Buffer.byteLength(directMap) <= 50 * 1024 * 1024);
write("dist/sitemap-all.xml", directMap);
write(
  "dist/sitemap.xml",
  xml(
    "sitemapindex",
    "sitemap",
    Object.keys(groups).map((g) => base + "/map-" + g + ".xml"),
  ),
);
write("reports/keywords.json", [...keywords.values()]);
write("reports/overlap.json", conflicts);
write("reports/tasks.json", tasks);
let stats = {
  pages: index.length,
  errorPages: 1,
  brands: brands.length,
  plans: plans.length,
  coupons: coupons.length,
  keywords: keywords.size,
  internalLinks: edges.length,
  broken: 0,
  orphans: 0,
  flagships: tasks.map((t) => t.effective),
};
write("reports/build.json", stats);
console.log(stats);
for (const kw of keywords.values()) {
  let match = brands.find((b) => b.coupons.some((c) => c.code === kw.keyword));
  if (match) {
    kw.targetUrl = base + match.url;
    kw.intent = "优惠码";
    kw.primaryKeyword = match.name + "机场套餐与优惠码";
    kw.topicCluster = "coupons";
    kw.entity = match.name;
  }
}
write("reports/keywords.json", [...keywords.values()]);
write(
  "reports/coverage.json",
  index.map(([path, title, body]) => ({
    path,
    title,
    mapped: [...keywords.values()].filter((k) => k.targetUrl === base + path)
      .length,
    bodyLength: body.length,
    unknownFields: body.match(/待核实/g)?.length || 0,
  })),
);
write("reports/links.json", edges);
write("reports/database.json", { brands, plans, coupons });
for (let file of [
  "dist",
  ...fs.readdirSync("dist", { recursive: true }).map((f) => "dist/" + f),
]) {
  const dir = fs.statSync(file).isDirectory();
  if (!dir)
    assert(
      file === "dist/_headers" ||
        /\.(html|css|js|json|webp|svg|xml|txt|jpg|htaccess)$/.test(file),
      file,
    );
  fs.chmodSync(file, dir ? 0o755 : 0o644);
}
