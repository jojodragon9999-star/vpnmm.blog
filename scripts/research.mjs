import { plans, brands, coupons, source, date } from "../src/data.ts";
import { sliceBudget } from "../src/depth.ts";
import { read, save, hash, dir } from "./inventory.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const prior = JSON.parse(read("baseline/catalog.json"));
const controls = JSON.parse(read("content/confirmed-links.json"));
assert.deepEqual(controls, JSON.parse(read("tests/approved.json")));
assert.deepEqual(
  controls,
  brands.map((b) => [
    b.brandId,
    b.name,
    b.registrationUrl,
    b.coupons.map((c) => c.code),
  ]),
);
const registry = [],
  entities = [],
  relations = [],
  changes = [];
const entity = (kind, key, label, fields = {}) => {
  const id = kind + ":" + key;
  entities.push({ id, kind, label, ...fields });
  return id;
};
const edge = (from, relation, to, evidenceId = null) =>
  relations.push({ from, relation, to, evidenceId });
function fact(
  id,
  field,
  raw,
  unit = null,
  type = "用户资料",
  location = "V1.0 §07",
  norm = raw,
) {
  const evidenceId = id + ":" + field;
  registry.push({
    evidenceId,
    scope: id,
    field,
    raw,
    normalized: norm,
    unit,
    type,
    source: type === "演算" ? "scripts/research.mjs" : source,
    location,
    url: null,
    observedAt: null,
    verifiedAt: null,
    version: "V3",
    status:
      raw == null
        ? "缺证"
        : type === "演算"
          ? "已复算"
          : type === "用户确认"
            ? "用户确认"
            : "资料记载",
    permission: "仅私有预览",
  });
  return evidenceId;
}
const lines = new Map();
for (const b of brands) {
  const id = entity("brand", b.brandId, b.name, {
    verifiedAt: null,
    tested: false,
  });
  const ev = fact(id, "line", b.line, null, "用户资料", "V1.0 §04 " + b.name);
  if (!lines.has(b.type)) lines.set(b.type, entity("line", b.type, b.type));
  edge(id, "资料标注", lines.get(b.type), ev);
  if (b.line.includes("BGP")) {
    if (!lines.has("BGP")) lines.set("BGP", entity("routing", "bgp", "BGP"));
    edge(id, "资料提及", lines.get("BGP"), ev);
  }
  fact(
    id,
    "registrationUrl",
    b.registrationUrl,
    null,
    "用户确认",
    "V3 本轮白名单确认及 content/confirmed-links.json",
  );
  fact(
    id,
    "client",
    b.client === "待核实" ? null : b.client,
    null,
    "用户资料",
    "V1.0 §06、§13",
  );
  for (const k of ["protocol", "ipType", "speed", "uptime", "version"])
    fact(id, k, null);
  if (!b.index) {
    fact(id, "nodes", "60+", "个", "用户资料", "V1.0 §06");
    for (const region of ["香港", "台湾", "日本", "新加坡", "美国", "马来西亚"])
      edge(id, "资料提及", entity("region", region, region), id + ":nodes");
  }
  for (const p of b.plans) {
    const pid = entity("plan", p.planId, p.planName, {
      availability: p.availability,
      tested: false,
      verifiedAt: null,
    });
    edge(id, "拥有套餐", pid, pid + ":price");
    let loc =
      "V1.0 §0" + (!b.index ? "6" : "7") + " " + b.name + " " + p.planName;
    fact(pid, "price", p.display, "CNY", "用户资料", loc, p.actualPrice);
    fact(pid, "traffic", p.traffic, "GB", "用户资料", loc, p.gb);
    fact(
      pid,
      "cycle",
      p.billingCycle,
      "月",
      "用户资料",
      loc,
      p.billingMonths || null,
    );
    for (const k of [
      "trafficType",
      "trafficMultiplier",
      "deviceLimit",
      "concurrentLimit",
      "resetRule",
      "expiration",
      "renewalRule",
      "couponEligibility",
    ])
      fact(pid, k, p[k] === "待核实" ? null : p[k], null, "用户资料", loc);
    const monthly = p.billingMonths ? p.actualPrice / p.billingMonths : null,
      unit = (p.actualPrice * 100) / (p.gb * (p.billingMonths || 1));
    assert.equal(monthly, p.monthly);
    assert(Math.abs(unit - p.unit) < 1e-7);
    fact(pid, "monthly", monthly, "元/月", "演算", "实付÷月数，单次留空");
    fact(pid, "per100", unit, "元/100GB", "演算", "实付×100÷周期总量");
  }
  for (const c of b.coupons) {
    const cid = entity("coupon", c.couponId, c.code, {
      expiresAt: c.endDate,
      verifiedAt: null,
    });
    edge(
      id,
      "记录优惠",
      cid,
      fact(cid, "code", c.code, null, "用户资料", "V1.0 §04 " + b.name),
    );
    fact(
      cid,
      "discount",
      c.discountLabel,
      "应付%",
      "用户资料",
      b.index ? "V1.0 §04" : "站长更正可信云为8折",
      c.discountValue,
    );
    for (const [k, label] of [
      ["eligiblePlanIds", "适用"],
      ["excludedPlanIds", "排除"],
    ])
      for (const plan of c[k]) edge(cid, label, "plan:" + plan, cid + ":code");
  }
}
for (const [key, items, k] of [
  ["plans", plans, "planId"],
  ["coupons", coupons, "couponId"],
  ["brands", brands, "brandId"],
]) {
  for (const item of items) {
    let old = prior[key].find((o) => o[k] === item[k]);
    for (const field of Object.keys(item).filter(
      (x) => !["linkApproved", "plans", "coupons"].includes(x),
    ))
      if (JSON.stringify(item[field]) !== JSON.stringify(old?.[field]))
        changes.push({
          key,
          id: item[k],
          field,
          previous: old?.[field] ?? null,
          now: item[field],
          observationDate: null,
        });
  }
  for (const item of prior[key])
    if (!items.some((x) => x[k] === item[k]))
      changes.push({ key, id: item[k], status: "移出，待审核" });
}
const byMonth = plans.filter((p) => p.billingMonths === 1);
function median(list) {
  const v = list.toSorted((a, b) => a - b);
  return (v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2;
}
const budgets = [
  [150, 30],
  [180, 30],
  [200, 30],
  [300, 40],
  [300, 50],
  [301, 50],
  [350, 45],
  [500, 70],
].map(([gb, max]) => {
  const sample = sliceBudget(gb, max);
  return {
    gb,
    max,
    rows: sample.length,
    uniqueBrands: new Set(sample.map((x) => x.brandId)).size,
    fixed: sliceBudget(gb, max, true).length,
    plans: sample.map((x) => x.planId),
  };
});
assert.deepEqual(
  budgets.map((x) => x.rows),
  [11, 2, 2, 3, 9, 4, 2, 4],
);
assert.equal(median(byMonth.map((p) => p.actualPrice)), 44);
const stats = {
  n: byMonth.length,
  medianPrice: median(byMonth.map((p) => p.actualPrice)),
  medianGB: median(byMonth.map((p) => p.gb)),
  medianUnit: median(byMonth.map((p) => p.unit)),
  source,
  assembled: date,
  method: "按月付资料标价，含约价与起价，不计优惠。以套餐为分母。",
  budgets,
};
const hist = "reports/history/";
fs.mkdirSync(hist, { recursive: true });
const f = hist + hash(JSON.stringify(registry)) + ".json";
if (!fs.existsSync(f))
  save(f, {
    recordedAt: new Date().toISOString(),
    observationDate: null,
    plans,
    coupons,
    registry,
    changes,
  });
save(dir + "EVIDENCE-REGISTRY.json", registry);
save(dir + "DATA-CHANGES.json", changes);
save(dir + "BASE-ENTITIES.json", { entities, relations });
save(dir + "RESEARCH-MANIFEST.json", {
  price: stats,
  limits: "样本非随机，档位与品牌不能互代",
  history: { status: "BLOCKED", reason: "缺带日期同版本凭据" },
  performance: {
    status: "NOT_RUN",
    rawSamples: 0,
    windows: [28, 90, 365],
    method: "/research/traffic/measurement/",
    script: "scripts/measure.py",
  },
  compatibility: { status: "BLOCKED", reason: "没有已核版本与设备样本" },
});
console.log(
  "复算",
  registry.length,
  "个字段，",
  changes.length,
  "项变更，月付",
  stats.n,
  "档",
);

// Guard each editorial comparison against changes to the catalog.
const sensitivity = [
  [25, 150, 9, 9],
  [25, 151, 0, 0],
  [25, 165, 0, 0],
  [30, 150, 11, 10],
  [30, 200, 2, 2],
  [30, 201, 0, 0],
  [40, 300, 3, 3],
  [40, 301, 2, 2],
  [45, 300, 6, 6],
  [50, 300, 9, 9],
].map(([cap, gb, n, b]) => {
  const sample = sliceBudget(gb, cap);
  assert.deepEqual(
    [sample.length, new Set(sample.map((p) => p.brandId)).size],
    [n, b],
    "复核预算研究正文 " + cap + " 元 " + gb + "GB",
  );
  return {
    cap,
    gb,
    planCount: n,
    brandCount: b,
    planIds: sample.map((p) => p.planId),
  };
});
save(dir + "BUDGET-RECALC.json", {
  source,
  date,
  filters: "月付标价不高于 cap 元，每月额度不低于 gb GB，含约价与起价",
  sensitivity,
});
