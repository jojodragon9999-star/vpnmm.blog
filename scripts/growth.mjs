import { robotsMeta, robotsText } from "../src/indexing.ts";
import { units } from "../src/questions.ts";
import { snapshot, base, read, save, hash, id, dir } from "./inventory.mjs";
import { Converter } from "opencc-js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { load } from "cheerio";
import { answers } from "../src/depth.ts";
import { brands, plans } from "../src/data.ts";
const production = read("dist/robots.txt") === robotsText(true);
assert.equal(read("dist/robots.txt"), robotsText(production));
const json = (f) => JSON.parse(read(f)),
  prior = json("baseline/v3/PAGE-DEPTH-MANIFEST.json"),
  fingerprintsV3 = json("baseline/v3/CONTENT-FINGERPRINTS.json"),
  before = {
    meta: prior.pages.map((r) => ({
      ...r,
      han: r.effectiveHan,
      signature: fingerprintsV3[r.url]?.digest,
      outbound: r.outgoing,
    })),
    union: prior.static,
    xml: prior.sitemap,
    links: { length: json("baseline/v3/BEFORE-AFTER.json").siteLinks },
  },
  now = snapshot(),
  imported = json(dir + "imported.json");
const graph = json(dir + "BASE-ENTITIES.json"),
  print = (name, val) => save(dir + name + ".json", val);
const uniq = (a) => [...new Set(a)],
  normalize = Converter({ from: "tw", to: "cn" });
function norm(t) {
  return normalize(t.normalize("NFKC").toLowerCase())
    .replace(/[^\p{L}\p{N}.]/gu, "")
    .replaceAll("代金券", "优惠券")
    .replaceAll("折扣码", "优惠码")
    .replaceAll("年费套餐", "年付套餐");
}
function csv(name, data, keys) {
  keys = keys || Object.keys(data[0] || {});
  const encode = (v) => {
    let s =
      v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return '"' + (/^[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  };
  save(
    dir + name + ".csv",
    "\ufeff" +
      keys.join(",") +
      "\n" +
      data.map((r) => keys.map((k) => encode(r[k])).join(",")).join("\n") +
      "\n",
  );
}
const meta = now.meta,
  byUrl = new Map(meta.map((p) => [p.url, p])),
  old = new Map(before.meta.map((p) => [p.url, p]));
const approved = meta.filter((p) => p.url != "/404.html"),
  pillars = ["/guides/", "/research/price/"],
  support = [
    "/contact/",
    "/privacy/",
    "/sitemap/",
    "/disclosure/",
    "/editorial-policy/",
    "/404.html",
    "/about/",
  ];
const intentPages = approved.filter((p) => !support.includes(p.url));
const missing = before.union.filter((u) => !now.union.includes(u));
assert.deepEqual(missing, []);
assert.equal(now.union.length, now.routes.length);
const sorted = (arr) => [...arr].sort();
assert.deepEqual(sorted(now.source), sorted(now.routes));
assert.deepEqual(sorted(now.xml), sorted(approved.map((p) => p.url)));
const coverage = new Set(["/"]);
for (let i = 0; i < now.routes.length; i++)
  for (const { from, to } of now.links)
    if (coverage.has(from)) coverage.add(to);
const attached = new Map(),
  dups = [],
  links = [],
  opportunities = [],
  pillarLinks = [];
const major = (u) =>
  pillars.includes(u)
    ? u
    : /^\/(pricing|research|compare|coupons|tools)\//.test(u)
      ? pillars[1]
      : /^\/(brands|knowledge|dedicated|clients|guides)\//.test(u) || u === "/"
        ? pillars[0]
        : null;
const parent = (u) =>
  u === "/" ? null : u.slice(0, u.lastIndexOf("/", u.length - 2) + 1) || "/";
const rules = json("content/link-rules.json");
for (const l of now.links) {
  const { from, to, zone, anchor } = l;
  const match = rules.find(([, u, t]) => to === u && anchor === t);
  const type = match
    ? "语义阅读"
    : zone === ".editorial"
      ? "答案后续"
      : ["article section", ".reader-answer"].includes(zone)
        ? "正文引用"
        : zone === "table"
          ? "数据明细"
          : zone === ".crumb"
            ? "面包屑"
            : from === to
              ? "页内定位"
              : parent(to) === from
                ? "下级内容"
                : zone === "header" || zone === "footer"
                  ? "全局导航"
                  : "专题关联";
  const ck = [from, to, l.hash, l.params, anchor, zone].join("|");
  if (attached.has(ck)) dups.push(l);
  attached.set(ck, 1);
  const valid =
    byUrl.has(to) && (!l.hash || byUrl.get(to).ids.includes(l.hash));
  links.push({
    ...l,
    sourceURL: base + from,
    targetURL: base + to + l.params + (l.hash ? "#" + l.hash : ""),
    relation: type,
    reason:
      match?.[3] || answers[from]?.label === anchor
        ? match?.[3] || answers[from].q
        : type + " · " + byUrl.get(to)?.h1,
    entity: id(to),
    pillar: major(to),
    valid,
  });
}
assert(links.every((x) => x.valid));
assert.equal(coverage.size, approved.length);
print("INTERNAL-LINK-GRAPH", links);
print("LINK-REPETITIONS", dups);
const paths = (start, end) => {
  if (!end) return null;
  let queue = [[start]],
    seen = new Set([start]);
  while (queue.length) {
    const a = queue.shift();
    if (a.at(-1) === end) return a;
    for (let x of links.filter(
      (l) =>
        l.from === a.at(-1) &&
        !["header", "footer", ".crumb"].includes(l.zone) &&
        l.to != "/sitemap/",
    ))
      if (!seen.has(x.to)) {
        queue.push([...a, x.to]);
        seen.add(x.to);
      }
  }
  return null;
};
for (const p of approved) {
  const dest = major(p.url),
    path = paths(p.url, dest);
  if (dest)
    pillarLinks.push({
      page: p.url,
      pillar: dest,
      path,
      hops: path ? path.length - 1 : null,
      state: path ? "PASS" : "缺少上下文路径",
    });
  for (const [pattern, url, text, entity] of rules)
    if (
      url !== p.url &&
      new RegExp(pattern).test(p.text) &&
      !links.some((x) => x.from === p.url && x.to === url)
    )
      opportunities.push({
        from: p.url,
        to: url,
        anchor: text,
        entity,
        reason: pattern,
        status: "候选待审核",
      });
}
csv("INTERNAL-LINK-OPPORTUNITIES", opportunities);
csv("PILLAR-LINK-REPORT", pillarLinks);
const terms = new Map(),
  conflicts = [],
  clusters = new Map();
const jobs = new Map(),
  matrices = [],
  audit = [],
  quality = [],
  contrib = [],
  fingerprints = {},
  entitiesByURL = {};
const ev = json(dir + "EVIDENCE-REGISTRY.json").filter(
  (e) => !e.evidenceId.startsWith("edit:"),
);
const grades = (p) =>
  pillars.includes(p.url)
    ? "S++"
    : /^\/(tools|pricing|research|compare|coupons|brands|sitemap|contact)\/$/.test(
          p.url,
        ) ||
        (p.forms && p.han < 1200) ||
        (p.tables && p.han < 500) ||
        p.url === "/ " ||
        p.url === "/"
      ? "T"
      : p.han >= 6000
        ? "S+"
        : p.han >= 4000
          ? "S"
          : p.han >= 2500
            ? "A"
            : p.han >= 1200
              ? "B"
              : "C";
function record(
  u,
  term,
  role,
  kind,
  job,
  locator,
  proof = [],
  sourceRow = null,
) {
  if (!term || !byUrl.has(u)) return;
  const p = byUrl.get(u),
    key = norm(term);
  if (!key) return;
  const targetUrl = base + u,
    clusterId = "cl-" + hash(id(u) + "|" + job).slice(0, 12);
  const prior = terms.get(key);
  if (prior) {
    if (prior.targetUrl !== targetUrl)
      conflicts.push({
        query: term,
        owner: prior.targetUrl,
        other: targetUrl,
        action: sourceRow ? "核对实际表现" : "已指定单一归属，保留主题关联",
      });
    if (sourceRow) prior.metrics.push(sourceRow);
    if (!prior.aliases.includes(term) && term !== prior.raw)
      prior.aliases.push(term);
    return;
  }
  const hydrated =
    p.text +
    " " +
    p.h1 +
    " " +
    p.data +
    " " +
    p.description +
    " " +
    p.title +
    " " +
    p.questions.join(" ");
  const literal = norm(hydrated).includes(key);
  const ok = proof.length && proof.every((x) => hydrated.includes(x));
  const status = literal
    ? "已覆盖"
    : ok
      ? "已覆盖"
      : kind === "真实来源"
        ? "未覆盖"
        : "部分覆盖";
  const b = brands.find((v) => v.url === u);
  const obj = {
    keywordId: "kw-" + hash(key).slice(0, 16),
    raw: term,
    normalized: key,
    role,
    kind,
    site: "VPNMM",
    section: u.split("/")[1] || "首页",
    topic: major(u),
    pageId: p.pageId,
    targetUrl,
    intent: job,
    clusterId,
    entity: b?.brandId || p.pageId,
    priority: pillars.includes(u) ? "P0" : b || p.forms ? "P1" : "P2",
    source:
      sourceRow?.source ||
      (kind === "编辑问法"
        ? units[u]?.source || "content/traffic-reset-search.json"
        : kind === "人工候选"
          ? "content/answers.txt"
          : kind === "生成候选"
            ? "src/data.ts"
            : "静态 HTML"),
    date: sourceRow?.end || p.updated,
    location: locator,
    evidence: proof,
    coverage: status,
    literal,
    gap: status === "已覆盖" ? "外部需求待核实" : "正文或数据缺口",
    aliases: [],
    metrics: sourceRow ? [sourceRow] : [],
    impressions: null,
    clicks: null,
    conversions: null,
    position: null,
    state: "候选待审核",
  };
  terms.set(key, obj);
  if (!clusters.has(clusterId))
    clusters.set(clusterId, {
      clusterId,
      targetUrl,
      job,
      entity: obj.entity,
      queries: [],
    });
  clusters.get(clusterId).queries.push(obj.keywordId);
}
for (const p of approved) {
  const u = p.url,
    a = answers[u];
  assert(a && p.text.includes(a.answer), u);
  const job = a.q;
  jobs.set(u, job);
  if (!support.includes(u)) {
    record(u, a.keyword, "核心", "人工候选", job, "h1 / #answer", [p.h1]);
    record(u, a.q, "问题", "人工候选", job, "#answer", [a.answer]);
    record(u, p.h1, "主题", "正文提取", job, "h1");
  }
}
for (const b of brands) {
  const u = b.url,
    job = b.name + "优惠与排除范围";
  record(u, b.name + "优惠码", "交易", "生成候选", job, "优惠码小节", [
    b.name,
    b.coupons[0].code,
  ]);
  for (const c of b.coupons)
    record(u, c.code, "优惠码", "正文提取", job, "优惠券", [c.code]);
  record(
    u,
    b.name + "是什么线路",
    "线路",
    "生成候选",
    b.name + "线路识别",
    "品牌基本资料",
    [b.name, b.line],
  );
  for (const p of b.plans) {
    const kw = b.name + p.traffic + p.billingCycle;
    const proof = [b.name, p.planName, p.traffic, p.display];
    const spot = "套餐明细 · " + p.planId;
    record(
      u,
      kw + "多少钱",
      "费用",
      "生成候选",
      b.name + "首付与周期",
      spot,
      proof,
    );
    record(
      u,
      b.name +
        p.display.replace("¥", "").replace("起", "") +
        (p.display.includes("起") ? "元起" : "元") +
        p.billingCycle +
        "有多少流量",
      "流量",
      "生成候选",
      b.name + "容量核对",
      spot,
      proof,
    );
    if (p.billingMonths === 12)
      record(
        u,
        b.name + p.actualPrice + "元年付平均每月多少钱",
        "换算",
        "生成候选",
        b.name + "首付与周期",
        spot,
        [...proof, p.monthly.toFixed(2)],
      );
    if (p.couponEligibility !== "待核实")
      record(
        u,
        b.name + p.planName + "能用哪个优惠码",
        "限制",
        "生成候选",
        job,
        spot,
        [...proof, p.couponEligibility],
      );
  }
}
for (const p of intentPages.toSorted(
  (a, b) =>
    Number(b.url.startsWith("/brands/")) - Number(a.url.startsWith("/brands/")),
)) {
  const u = p.url;
  p.questions
    .filter((q) => q && !/^(展开|本篇目录)/.test(q) && q !== answers[u].q)
    .forEach((q, i) => {
      const chapter = pillars.includes(u) || !!p.chapterMap?.[q];
      if (q === "优惠码可以用于续费吗？" && u !== "/coupons/") return;
      record(
        u,
        q,
        chapter ? "章节" : "问题",
        "正文提取",
        chapter ? q : jobs.get(u),
        p.chapterMap?.[q]
          ? "#" + p.chapterMap[q]
          : chapter
            ? "#part" + i
            : "summary / h2",
      );
    });
}
{
  const url = "/knowledge/traffic-reset/";
  const p = byUrl.get(url);
  const phrases = json("content/traffic-reset-search.json");
  for (const [key, queries] of Object.entries(phrases)) {
    const title = Object.keys(p.chapterMap).find(
      (q) => p.chapterMap[q] === key,
    );
    assert(title && p.ids.includes(key), key);
    for (const query of queries)
      record(url, query, "长尾问题", "编辑问法", title, "#" + key, [title]);
  }
}
for (const [url, topic] of Object.entries(units)) {
  for (const a of topic.answers) {
    assert.equal(byUrl.get(url).chapterMap[a.title], a.id, url);
    for (const q of a.aliases)
      record(url, q, "长尾问题", "编辑问法", a.title, "#" + a.id, [a.title]);
  }
}
for (const v of ["Clash Verge Rev", "Shadowrocket", "v2rayNG", "v2rayN"])
  record("/clients/", v, "软件", "正文提取", v + "官方入口", "软件入口");
for (const row of json(dir + "RESEARCH-MANIFEST.json").price.budgets) {
  record(
    "/research/price/budget/",
    `月付${row.max}元以内至少${row.gb}GB有哪些套餐`,
    "预算",
    "生成候选",
    "限定月费和最低额度",
    "预算交叉表",
    [String(row.max), String(row.gb)],
  );
}
const importsOutside = [];
for (const r of imported) {
  if (!byUrl.has(r.url) || support.includes(r.url)) {
    importsOutside.push(r);
    continue;
  }
  record(
    r.url,
    r.query,
    "真实查询",
    "真实来源",
    jobs.get(r.url),
    "待定位",
    [],
    r,
  );
}
const master = [...terms.values()];
for (const t of master)
  if (t.metrics.length) {
    t.state = "真实查询待复核";
    t.priority = "P1";
    t.gap = t.coverage === "已覆盖" ? "复核意图归属" : "补足实际问题";
    if (t.metrics.length === 1)
      for (let k of ["impressions", "clicks", "conversions", "position"])
        t[k] = t.metrics[0][k];
  }
print("UNMAPPED-IMPORTS", importsOutside);
print("TOPIC-CLUSTERS", [...clusters.values()]);
print("INTENT-CONFLICTS", conflicts);
csv("KEYWORD-MASTER", master);
csv("KEYWORD-OWNERSHIP", master, [
  "keywordId",
  "raw",
  "pageId",
  "targetUrl",
  "intent",
  "clusterId",
  "coverage",
  "location",
]);
csv(
  "KEYWORD-OPPORTUNITIES",
  master.toSorted((a, b) => a.priority.localeCompare(b.priority)),
  ["raw", "targetUrl", "priority", "kind", "coverage", "gap", "metrics"],
);
const fullURLs = new Set(),
  taskReport = [],
  gaps = [],
  keywordsByURL = new Map();
const addEntity = (id, kind, label, attrs = {}) => {
  graph.entities.push({ id, kind, label, ...attrs });
  return id;
};
const rel = (from, relation, to, evidenceId = null) =>
  graph.relations.push({ from, relation, to, evidenceId });
for (const [line, label] of [
  ["Windows", "v2rayN"],
  ["macOS", "Clash Verge Rev"],
  ["Android", "v2rayNG"],
  ["iOS", "Shadowrocket"],
  ["Linux", "Clash Verge Rev"],
]) {
  const os = addEntity("os:" + line, "os", line),
    client = "client:" + label;
  if (!graph.entities.find((x) => x.id === client))
    addEntity(client, "client", label, { version: null, verifiedAt: null });
  rel(os, "指南列出候选，版本待核", client);
  rel(id("/clients/" + line.toLowerCase() + "/"), "指引", os);
}
const sitemeta = [],
  checks = [];
for (const p of meta) {
  const u = p.url,
    pageId = p.pageId,
    doc = base + u,
    source = old.get(u),
    answer = answers[u],
    b = brands.find((b) => b.url === u);
  const cluster = master.filter((k) => k.targetUrl === doc),
    h = grades(p),
    primary = cluster.find((c) => c.role === "核心");
  const isMain = intentPages.includes(p),
    status = isMain ? "NEEDS_HUMAN_REVIEW" : "辅助页";
  const related = links.filter((l) => l.from === u);
  const proof = "edit:" + pageId;
  const evidenceIds = [proof];
  const extraAnswers = [...(units[u]?.answers || [])];
  if (u === "/knowledge/traffic-reset/") {
    const $ = load(read("dist" + u + "index.html"));
    for (const h of $("article h3[id],article section[id]>h2").toArray()) {
      const id = h.attribs.id || $(h).parent().attr("id");
      const paragraphs = $(h)
        .nextUntil("h3")
        .filter("p")
        .toArray()
        .map((n) => $(n).text());
      if (paragraphs.length)
        extraAnswers.push({ id, title: $(h).text(), paragraphs });
    }
  }
  for (const a of extraAnswers) {
    const evidenceId = proof + "#" + a.id;
    const raw = a.paragraphs.join(" ");
    evidenceIds.push(evidenceId);
    contrib.push({
      url: u,
      question: a.title,
      newMaterial: raw,
      location: "#" + a.id,
      evidence: evidenceId,
      destination: raw.match(/\]\((\/[^)]+)\)/)?.[1] || null,
    });
    ev.push({
      evidenceId,
      scope: pageId,
      field: a.title,
      raw,
      normalized: raw.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
      unit: null,
      type: "编辑分析与示例",
      location:
        (units[u]?.source || "content/traffic-reset.txt") +
        " " +
        u +
        "#" +
        a.id,
      url: doc + "#" + a.id,
      observedAt: null,
      verifiedAt: null,
      version: "V3.1",
      status: "待真人审核",
      permission: "仅私有预览",
    });
  }
  ev.push({
    evidenceId: proof,
    scope: pageId,
    field: "编辑解释",
    raw: answer?.answer || p.description,
    normalized: answer?.answer || p.description,
    unit: null,
    type: "编辑分析",
    location: answer ? "content/answers.txt " + u : "src/pages.ts",
    url: doc,
    observedAt: null,
    verifiedAt: null,
    version: "V3",
    status: "待真人审核",
    permission: "仅私有预览",
  });
  const type = pillars.includes(u)
    ? "旗舰研究"
    : b
      ? "品牌档案"
      : u === "/knowledge/traffic-reset/" ||
          (!p.forms && !p.tables && Object.keys(p.chapterMap || {}).length)
        ? "专题指南"
        : p.forms
          ? "交互工具"
          : p.tables
            ? "数据查询"
            : !isMain
              ? "站点服务"
              : "独立解答";
  addEntity(pageId, type, p.h1, { url: doc });
  const nodeIDs = [];
  for (const relItem of graph.relations)
    if (relItem.from === pageId) nodeIDs.push(relItem.to);
  for (const line of ["IEPL", "IPLC", "BGP"]) {
    if (!p.text.includes(line)) continue;
    const key = line === "BGP" ? "routing:bgp" : "line:" + line;
    nodeIDs.push(key);
    rel(pageId, "解释或引用线路", key, proof);
  }
  for (const br of brands) {
    if ((p.text + p.data).includes(br.name) || b === br) {
      const key = "brand:" + br.brandId;
      nodeIDs.push(key);
      rel(pageId, "提及", key, key + ":line");
      evidenceIds.push(key + ":line");
      for (const plan of br.plans)
        if (
          (p.data.includes(br.name + " · " + plan.planName) ||
            p.data.includes(br.name + " " + plan.planName)) &&
          (p.data.includes(plan.display) ||
            p.data.includes(plan.couponEligibility))
        ) {
          const k = "plan:" + plan.planId;
          nodeIDs.push(k);
          rel(pageId, "列示", k, k + ":price");
          evidenceIds.push(k + ":price", k + ":traffic", k + ":cycle");
        }
      for (const c of br.coupons)
        if (p.data.includes(c.code) || b === br || u === "/coupons/") {
          const k = "coupon:" + c.couponId;
          nodeIDs.push(k);
          rel(pageId, "优惠", k, k + ":code");
          evidenceIds.push(k + ":code", k + ":discount");
        }
    }
  }
  if (
    [
      "/research/price/",
      "/research/price/budget/",
      "/research/traffic/",
      "/research/cycle/",
    ].includes(u)
  )
    for (const plan of plans.filter(
      (v) =>
        (!u.endsWith("/budget/") && !u.endsWith("/traffic/")) ||
        v.billingMonths === 1,
    )) {
      const k = "plan:" + plan.planId;
      nodeIDs.push(k);
      rel(pageId, "统计样本", k, k + ":per100");
      evidenceIds.push(k + ":price", k + ":traffic");
    }
  for (const c of cluster) {
    addEntity(c.keywordId, "keyword", c.raw);
    rel(c.keywordId, "优先对应", pageId);
  }
  for (const to of uniq(
    related
      .filter((l) => !["header", "footer"].includes(l.zone) && l.to !== u)
      .map((l) => l.to),
  ))
    rel(pageId, "关联页面", id(to));
  const pagescope = uniq(
    nodeIDs.concat([
      pageId,
      ...related
        .filter(
          (l) =>
            l.zone === ".editorial" ||
            ["article section", ".reader-answer"].includes(l.zone),
        )
        .map((l) => id(l.to)),
    ]),
  );
  const metrics = imported.filter((r) => r.url === u),
    prev = source?.han ?? null,
    next = answer?.label || null;
  const gap = b
    ? "补充档位版本、优惠效期与可用性凭据"
    : u.startsWith("/clients/")
      ? "未获得客户端版本兼容样本"
      : u.endsWith("/measurement/")
        ? "缺授权网络样本"
        : u.startsWith("/research/")
          ? "历史价格与样本待补"
          : isMain
            ? "待人工复核与真实搜索反馈"
            : "按需核对";
  const target = pillars.includes(u) ? 12000 : null;
  const rec = {
    pageId,
    url: u,
    canonicalURL: p.canonicalURL,
    parentPageId: parent(u) && id(parent(u)),
    depth: p.depth,
    topicLevel: pillars.includes(u)
      ? "核心支柱"
      : u === "/"
        ? "首页"
        : !isMain
          ? "站点辅助"
          : p.depth === 3
            ? "精准任务"
            : b
              ? "品牌实体"
              : p.depth === 1
                ? "主题集合"
                : "专题任务",
    type,
    searchIntent: isMain,
    clusterId: primary?.clusterId || null,
    primaryIntent: answer?.q || p.h1,
    primaryKeyword: primary?.raw || null,
    secondaryKeywords: cluster.filter((k) => k !== primary).map((k) => k.raw),
    relatedQueries: cluster.map((k) => k.keywordId),
    questions: uniq([answer?.q, ...p.questions].filter(Boolean)),
    directAnswer: answer?.answer || p.description,
    entities: pagescope,
    pillarId: major(u) ? id(major(u)) : null,
    contentGrade: h,
    targetHan: target,
    effectiveHan: p.han,
    beforeHan: prev,
    contribution: extraAnswers.length
      ? extraAnswers.map((a) => a.title).join(" / ")
      : answer?.q || null,
    evidenceIds: uniq(evidenceIds),
    incoming: p.inbound,
    outgoing: p.outbound,
    coverage: cluster.length
      ? cluster.filter((k) => k.coverage === "已覆盖").length +
        "/" +
        cluster.length
      : "不适用",
    growth: metrics.length ? metrics : null,
    approvedForPublic: production && p.sitemap,
    indexRule: p.indexRule,
    indexed: null,
    review: status,
    updated: p.updated,
    source: p.source,
    sitemap: p.sitemap,
    upgraded: !source || source.signature !== p.signature,
    keywordGap: gap,
    followUp: next,
  };
  const $ = load(read("dist" + u + (u.endsWith("/") ? "index.html" : "")));
  assert.equal(p.canonicalURL, doc);
  assert(!fullURLs.has(doc));
  fullURLs.add(doc);
  const graphTypes = JSON.parse($('script[type="application/ld+json"]').text())[
    "@graph"
  ].map((r) => r["@type"]);
  const ruleset = [
    $("h1").length === 1,
    $('meta[property="og:url"]').attr("content") === doc,
    !!p.description,
    p.indexRule === robotsMeta(u, production),
    !$("img:not([width]),img:not([height]),img:not([alt])").length,
    !graphTypes.some((t) =>
      ["FAQPage", "Product", "Offer", "Review", "AggregateRating"].includes(t),
    ),
    !!p.h1,
    p.sitemap === (u != "/404.html"),
  ];
  assert(ruleset.every(Boolean), u);
  checks.push({
    url: u,
    canonical: p.canonicalURL,
    types: graphTypes,
    updated: p.updated,
    sitemap: p.sitemap,
    indexRule: p.indexRule,
    result: "PASS",
  });
  audit.push(rec);
  if (isMain) {
    assert(primary && rec.upgraded, u);
    assert(!target || p.han >= target);
    matrices.push(rec);
  }
  fingerprints[u] = {
    digest: p.signature,
    paragraphs: p.fingerprints,
    cleanHan: p.han,
  };
  const priority = target
    ? "P0"
    : metrics.length || b || u.startsWith("/research/")
      ? "P1"
      : "P2";
  const task = {
    taskId: "v3-" + pageId,
    canonicalURL: doc,
    priority,
    grade: h,
    targetHan: target,
    actualHan: p.han,
    task: answer?.q || p.h1,
    section: answer ? "#answer" : null,
    state: answer ? "技术已检，待真人审核" : "错误页保留",
    next: gap,
    reviewer: null,
  };
  taskReport.push(task);
  const incomplete = cluster.filter((c) => c.coverage !== "已覆盖");
  if (isMain)
    gaps.push({
      url: u,
      priority,
      uncovered: incomplete.map((k) => k.raw),
      factsNeeded: gap,
      actualSearchSignal: metrics.length || null,
      contentGrade: h,
      nextGrade: ["T", "S++"].includes(h)
        ? "按任务价值复查"
        : { C: "B", B: "A", A: "S", S: "S+", "S+": "S++" }[h],
    });
  quality.push({
    url: u,
    han: p.han,
    countChecks: target ? p.han >= target : "按任务",
    tables: p.tables,
    charts: p.charts,
    forms: p.forms,
    englishAndDigits: (p.text.match(/[A-Za-z0-9]/g) || []).length,
    answer: answer ? p.text.includes(answer.answer) : "不适用",
    linked: !!p.outbound,
    sourceReferences: rec.evidenceIds.length,
    coverage: rec.coverage,
    taskReview: status,
    accuracy: "NEEDS_HUMAN_REVIEW",
    readability: "NEEDS_HUMAN_REVIEW",
  });
  if (answer)
    contrib.push({
      url: u,
      question: answer.q,
      newMaterial: answer.answer,
      location: "#answer",
      evidence: proof,
      destination: answer.to,
    });
}
for (const f of ev)
  addEntity(f.evidenceId, "evidence", f.field, { status: f.status });
for (const f of ev) rel(f.scope, "证据字段", f.evidenceId);
const entityIds = new Set(graph.entities.map((r) => r.id));
assert.equal(entityIds.size, graph.entities.length);
for (const r of graph.relations)
  assert(
    entityIds.has(r.from) &&
      entityIds.has(r.to) &&
      (!r.evidenceId || entityIds.has(r.evidenceId)),
    JSON.stringify(r),
  );
print("EVIDENCE-REGISTRY", ev);
print("ENTITY-GRAPH", graph);
print("PAGE-DEPTH-MANIFEST", {
  source: now.source,
  static: now.routes,
  sitemap: now.xml,
  internal: uniq(links.map((l) => l.to)),
  platformRecords: uniq(imported.map((r) => r.url)),
  noIndexParameters: now.states,
  internalSearch: "dialog only",
  drafts: [],
  archives: ["baseline/", "reports/history/"],
  pages: audit,
});
csv("PAGE-AUDIT", audit);
csv("PAGE-KEYWORD-MATRIX", matrices);
csv(
  "PAGE-UPGRADE-QUEUE",
  gaps.toSorted((a, b) => a.priority.localeCompare(b.priority)),
);
csv("CONTENT-GAP-REPORT", gaps);
csv("CONTENT-PLAN", taskReport, [
  "taskId",
  "canonicalURL",
  "task",
  "priority",
  "targetHan",
  "section",
  "next",
]);
csv("CONTENT-STATUS", taskReport);
csv("CONTENT-QUALITY-REPORT", quality);
csv("ORIGINAL-CONTRIBUTIONS", contrib);
print("CONTENT-FINGERPRINTS", fingerprints);
print(
  "PILLAR-MANIFEST",
  audit
    .filter((r) => pillars.includes(r.url))
    .map((r) => ({
      ...r,
      taskId: r.url === "/guides/" ? "S0" : "S1",
      priorCommitment: 10000,
      rule: "最终 HTML article section p，排除跨页及页内重复，Unicode Script Han",
      chapters: byUrl
        .get(r.url)
        .ids.filter((v) => v.startsWith("part") || v === "reader-questions"),
      status: "NEEDS_HUMAN_REVIEW",
    })),
);
print("SEO-CHECKS", checks);
const levels = [];
for (let depth = 0; depth <= 5; depth++) {
  const pick = (p) => (depth === 5 ? p.depth >= 5 : p.depth === depth);
  const rows = audit.filter((r) => r.url !== "/404.html" && pick(r)),
    pre = before.meta.filter((r) => r.url !== "/404.html" && pick(r));
  const urls = rows.map((p) => p.canonicalURL);
  const group = master.filter((k) => urls.includes(k.targetUrl));
  const dist = (a) =>
    Object.fromEntries(
      ["S++", "S+", "S", "A", "B", "C", "T"].map((g) => [
        g,
        a.filter((r) => r.contentGrade === g).length,
      ]),
    );
  levels.push({
    depth,
    before: pre.length,
    after: rows.length,
    beforeIntent: pre.filter((r) => !support.includes(r.url)).length,
    intents: rows.filter((r) => r.searchIntent).length,
    upgraded: rows.filter((r) => r.upgraded).length,
    pending: rows.filter((r) => r.searchIntent && !r.upgraded).length,
    auxiliary: rows.filter((r) => !r.searchIntent).length,
    beforeGrades: dist(
      pre.map((r) => ({ contentGrade: r.contentGrade || grades(r) })),
    ),
    grades: dist(rows),
    beforeHan: pre.reduce((a, r) => a + r.han, 0),
    afterHan: rows.reduce((a, r) => a + r.effectiveHan, 0),
    beforeLinks: pre.reduce((a, r) => a + r.outbound, 0),
    links: rows.reduce((a, r) => a + r.outgoing, 0),
    candidates: group.length,
    real: group.filter((x) => x.metrics.length).length,
    clusters: uniq(group.map((x) => x.clusterId)).length,
    covered: group.filter((k) => k.coverage === "已覆盖").length,
    contributions: rows.filter((r) => r.upgraded).length,
    entities: uniq(rows.flatMap((r) => r.entities)).length,
    evidence: uniq(rows.flatMap((r) => r.evidenceIds)).length,
    relations: graph.relations.filter((o) =>
      rows.some((r) => o.from === r.pageId || o.to === r.pageId),
    ).length,
    conflicts: conflicts.filter((c) => urls.includes(c.owner)).length,
    broken: 0,
    orphans: 0,
    public: rows.filter((r) => r.approvedForPublic).length,
  });
}
const summary = {
  levels,
  before: before.xml.length,
  now: now.xml.length,
  retained: before.xml.filter((u) => now.xml.includes(u)).length,
  missing,
  siteLinks: links.length,
  beforeLinks: before.links.length,
  contextual: links.filter(
    (l) =>
      l.zone === ".editorial" ||
      l.zone === ".reader-answer" ||
      l.relation === "语义阅读",
  ).length,
  reachable: coverage.size,
  duplicates: dups.length,
  broken: 0,
  orphans: 0,
  matrices: matrices.length,
  terms: master.length,
  covered: master.filter((k) => k.coverage === "已覆盖").length,
  exact: master.filter((k) => k.literal).length,
  clusters: clusters.size,
  imports: imported.length,
  entities: graph.entities.length,
  relations: graph.relations.length,
  evidence: ev.length,
  conflicts: conflicts.length,
  pillarGaps: pillarLinks.filter((l) => !l.path).length,
};
print("BEFORE-AFTER", summary);
const stat = JSON.stringify(summary, null, 2);
save(
  dir + "SEARCH-GROWTH-REPORT.md",
  `# 搜索与工程增量\n\n全站 ${summary.now} 个内容页，${summary.matrices} 个独立搜索任务。候选 ${summary.terms} 条，其中 ${summary.exact} 条有原文或规范化字面命中。其余按答案字段或数据组合核对，详见 KEYWORD-MASTER.csv 的 location、evidence 和 literal。意图集群含同一篇下的子问题，未按每个价格单建页面。重复查询按主意图归属，详见 INTENT-CONFLICTS.json。\n\n外部查询行 ${imported.length}。单独保留每个日期窗口，不跨平台汇总 CTR。导入明细在 imported.json。${imported.length ? "按来源与日期核查导入数据。" : "GSC、Bing、SERP、站内日志、转化数据均未接入，无真实日期范围或表现结论。"}\n\n|URL 深度|原页|现页|独立意图|升级|候选|集群|原内链|现内链|\n|---|---|---|---|---|---|---|---|---|\n${levels.map((r) => [r.depth, r.before, r.after, r.intents, r.upgraded, r.candidates, r.clusters, r.beforeLinks, r.links].join("|")).join("\n")}\n\n为防止混淆，错误页单列。各层汉字、按本期规则回算的基线等级、证据与关系详见 BEFORE-AFTER.json。\n`,
);
save(
  dir + "SEO-AUDIT.md",
  `# 静态检查\n\n${checks.length} 个 HTML 均通过唯一规范地址、标题、H1、元数据、图像尺寸、JSON-LD 与预览隔离检查。地址与类型见 SEO-CHECKS.json。目录导航用面包屑，旗舰文章用 Article。保留可见问答，未声明 FAQ 富结果、商品、报价或评论。分区地图含 ${now.xml.length} 个候选规范地址，不代表已提交或收录。${production ? "正式站地图中的页面允许索引，错误页保留 noindex。" : "预览环境所有内容为 noindex，禁止提交。"}旧地址移除数 ${missing.length}。相关链接记录 ${summary.contextual} 条。页内重复链接 ${dups.length} 次，逐行重复品牌来源与套餐操作保留。支柱无站内正文路径 ${summary.pillarGaps} 个。\n`,
);
console.log(JSON.stringify({ ...summary, levels: undefined }));
