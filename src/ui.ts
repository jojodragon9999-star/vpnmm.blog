import {
  brands,
  plans,
  coupons,
  source,
  date,
  type Brand,
  type Plan,
} from "./data.ts";
import { icons } from "lucide";
export const icon = (name: string, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[
    name as keyof typeof icons
  ]
    .map(
      ([tag, a]) =>
        `<${tag} ${Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ")}/>`,
    )
    .join("")}</svg>`;
export const a = (url: string, t: string, c = "") =>
  `<a href="${url}" class="${c}">${t}</a>`;
export const link = (u: string, t: string) =>
  a(u, t + icon("ArrowUpRight", 17), "more");
export const register = (b: Brand) =>
  !b.linkApproved
    ? '<button type="button" disabled>前往注册 · 已停用</button>'
    : `<span class="signup"><a class="btn" referrerpolicy="no-referrer" rel="nofollow sponsored noopener" target="_blank" aria-label="前往注册 · ${b.name}（新窗口）" href="${b.registrationUrl}">前往注册 ${icon("ArrowUpRight")}</a><small>推广链接 · 可能获佣金</small></span>`;
export const copy = (code: string) =>
  `<div class="code"><button type="button" data-copy="${code}"><code>${code}</code><span>${icon("Copy", 17)} 复制优惠码</span></button></div>`;
export const grid = (items: string[]) =>
  '<div class="grid">' + items.join("") + "</div>";
export const cards = (items: string[][]) =>
  grid(
    items.map(([u, t, s, i], j) =>
      a(
        u,
        `<i class="tone${j % 3}">${icon(i || "BookOpen", 28)}</i><span>${t}<small>${s || "阅读专题"}</small></span>${icon("ChevronRight")}`,
        "card",
      ),
    ),
  );
export const section = (title: string, body: string, extra = "", id = "") =>
  `<section ${id ? 'id="' + id + '"' : ""}><div class="heading"><h2>${title}</h2>${extra}</div>${body}</section>`;
export const faq = (items: string[][]) =>
  items
    .map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`)
    .join("");
export const table = (h: string, rows: string[][]) =>
  `<div class="scroll" tabindex="0"><table><thead><tr>${h
    .split("|")
    .map((x) => "<th>" + x + "</th>")
    .join(
      "",
    )}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((x) => "<td>" + x + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
export const owner = (p: Plan) => brands.find((b) => b.brandId === p.brandId)!;
export const note = `<small>${source} · 整理于 ${date}。均为资料记载，未核验在售情况或独立测速。约价与起价按所列数值计算，1TB 按 1000GB。${a("/methodology/", "计算方法")} · ${a("/disclosure/", "推广利益披露")}</small>`;
export const amountLabel = (p: Plan, value: number, currency = "") =>
  (p.display.startsWith("约") ? "约" : "") +
  currency +
  value.toFixed(2) +
  (p.display.endsWith("起") ? "起" : "");
export const cost = (p: Plan) =>
  p.monthly ? amountLabel(p, p.monthly, "¥") : "不折月";
type Coupon = Brand["coupons"][number];
export const matchesPlan = (c: Coupon, p: Plan) =>
  c.brandId === p.brandId &&
  !["不适用", "暂无优惠"].includes(p.couponEligibility) &&
  !c.excludedPlanIds.includes(p.planId) &&
  (c.eligiblePlanIds.length
    ? c.eligiblePlanIds.includes(p.planId)
    : p.couponEligibility === "待核实");
const active = (c: Coupon) =>
  !["已过期", "不适用"].includes(c.status) &&
  (!c.startDate || String(c.startDate) <= date) &&
  (!c.endDate || String(c.endDate) >= date);
export const planCode = (p: Plan) => {
  const c = owner(p).coupons.find((c) => matchesPlan(c, p));
  if (!c || !active(c)) return c ? "已停用" : p.couponEligibility;
  return `<button type="button" class="tap-code" data-copy="${c.code}" aria-label="复制优惠码 ${c.code}"><code>${c.code}</code>${icon("Copy", 15)}</button> <span class="rate">${c.discountLabel}</span>`;
};
export const priceTable = (ps: Plan[], full = false) =>
  '<div class="rates"><small>点优惠码可复制。品牌码未必适用每个档位，折扣以结算页为准。</small>' +
  table(
    "品牌及套餐|实际支付|额度|月均折算|元 / 100GB|优惠码 · 点击复制|注册入口" +
      (full ? "|重置与有效期" : ""),
    ps.map((p) => [
      a(owner(p).url, owner(p).name + " · " + p.planName),
      p.display + " " + p.billingCycle,
      p.trafficType + p.traffic,
      cost(p),
      amountLabel(p, p.unit),
      planCode(p),
      register(owner(p)),
      ...(full ? [p.resetRule + " · " + (p.expiration || p.availability)] : []),
    ]),
  ) +
  note +
  "</div>";
export const priceNav = cards([
  ["/pricing/monthly/", "月付套餐", "按月支付", "Calendar"],
  ["/pricing/yearly/", "年付套餐", "查看全年首付", "CalendarDays"],
  ["/pricing/pay-as-you-go/", "一次性流量", "按总量计价", "Database"],
]);
export function ticket() {
  const b = brands[0],
    p = b.plans[2];
  return `<div class="pass"><div class="identity"><i>${icon("Cloud", 42)}</i><div><strong>${a(b.url, b.name)}</strong> <em>${icon("Crown", 14)} 首推</em><small>${b.line} · TRUST CLOUD</small></div></div><div class="fare"><div><b>${p.display}</b> / 年<small>折合 ¥${p.monthly} / 月</small></div><span>${icon("Plane", 23)}</span><div>每月 <strong>${p.traffic}</strong><small>每 30 天刷新</small></div></div><div class="redeem"><div>${copy(b.coupons[0].code)}<small><b>${b.coupons[0].discountLabel}</b> 优惠码</small></div>${register(b)}</div><div class="barcode"></div></div>`;
}
export function voucher(c: (typeof coupons)[number]) {
  const b = brands.find((x) => x.brandId === c.brandId)!;
  const expired =
    ["已过期", "不适用"].includes(c.status) ||
    Boolean(c.endDate && String(c.endDate) < date);
  if (expired)
    return (
      '<div class="box voucher" id="' +
      (c === b.coupons[0] ? b.brandId : c.couponId) +
      '">' +
      b.name +
      " · " +
      c.code +
      " · 历史记录，已过期或不适用。" +
      link(b.url, "查看套餐") +
      "</div>"
    );
  return `<div class="box voucher" id="${c === b.coupons[0] ? b.brandId : c.couponId}"><h3>${a(b.url, b.name)} <em>${c.discountLabel}</em></h3>${copy(c.code)}<div class="heading">${link(b.url, "查看套餐")}${register(b)}</div></div>`;
}
export const offers = (n = 15) => grid(coupons.slice(0, n).map(voucher)) + note;
export const feature = grid(
  brands
    .slice(0, 3)
    .map(
      (b, i) =>
        `<div class="box feature f${i}"><small>0${i + 1}　/　${b.line}</small><h3>${b.name} ${icon(["Cloud", "Wind", "Orbit"][i], 32)}</h3><p>${b.plans[0].display} / 月　每月 ${b.plans[0].traffic}</p>${link(b.url, "查看套餐")}</div>`,
    ),
);
export const select = (id: string, label: string, opts: string[]) =>
  `<label>${label}<select id="${id}">${opts.map((o) => "<option>" + o + "</option>").join("")}</select></label>`;
// Serialize the same plan membership for static cards and interactive filters.
function shortcuts(b: Brand) {
  return b.coupons
    .map((c, i) => {
      if (!active(c)) return "";
      const ids = b.plans.filter((p) => matchesPlan(c, p)).map((p) => p.planId);
      const visible = b.plans.slice(0, 4).some((p) => ids.includes(p.planId));
      const link = a(
        "/coupons/#" + (i ? c.couponId : b.brandId),
        icon("TicketPercent", 16) + c.code,
        "coupon-shortcut",
      );
      return `<div data-plans="${ids.join(" ")}" data-discount="${c.discountLabel}" data-code="${c.code}"${visible ? "" : " hidden"}>${link}${c.eligiblePlanIds.length ? "" : "<small>品牌码 · 档位待核实</small>"}</div>`;
    })
    .join("");
}
export const library = `<form id="filter"><label>关键词<input id="word" placeholder="品牌、线路或优惠码"></label>${select("line", "线路", ["全部线路", "IEPL", "IPLC", "BGP", "待核实"])}${select("cycle", "付款周期", ["全部周期", "月付", "年付", "一次性"])}${select("amount", "每月流量", ["不限", "50GB", "60GB", "120GB", "150GB", "300GB", "超过300GB"])}${select("discount", "资料优惠", ["全部优惠", ...new Set(coupons.map((c) => c.discountLabel).filter(Boolean))])}${select("sort", "排序", ["推广顺序", "支付金额升序", "支付金额降序", "流量升序", "流量降序"])}<button type="reset">清空筛选</button></form><div class="heading"><small id="count" aria-live="polite">14 家 · 按推广顺序</small><button class="btn" id="compare">对比专线 (0/4)</button></div><div class="grid" id="results">${brands
  .map(
    (b) =>
      `<div class="box" data-id="${b.brandId}"><div class="heading"><h3>${a(b.url, b.name)}</h3><label><input type="checkbox" value="${b.brandId}"> 对比</label></div><small>${b.line}</small><div class="rows">${b.plans
        .slice(0, 4)
        .map(
          (p) =>
            `<p>${p.trafficType}${p.traffic}<b>${p.display} ${p.billingCycle}</b></p>`,
        )
        .join("")}</div><div class="brand-actions">
      ${link(b.url, "查看套餐")}
      <div class="brand-codes">${shortcuts(b)}</div>
      ${register(b)}
      </div></div>`,
  )
  .join(
    "",
  )}</div><div id="empty" hidden><img src="/momo.svg" width="80" height="70" alt="云团">没有匹配的套餐，请调整筛选。</div>${note}`;
export const compare = `<form id="choices">${brands.map((b) => `<label><input type="checkbox" value="${b.brandId}"> ${b.name}</label>`).join("")}<button type="reset">清空对比</button></form><div id="compareTable"></div><noscript><a class="more" href="/pricing/">查看完整静态套餐表和注册入口</a></noscript><small>点击优惠码复制，具体抵扣以结算页为准。注册入口含推广链接，本站可能获得佣金。</small>${note}`;
export const tools = [
  ["monthly-cost", "年付换算器", "年付金额 ÷ 12", "Calculator"],
  ["traffic-cost", "每100GB成本", "周期金额 ÷ 周期总额度 × 100", "ChartColumn"],
  ["annual-cost", "全年支出计算器", "每期支付 × 全年期数", "CalendarDays"],
  [
    "traffic-estimator",
    "月流量估算器",
    "（日用量 × 天数 + 其他流量）×（1 + 预留比例）",
    "Gauge",
  ],
  ["one-time", "一次性流量成本", "实付 ÷ 总流量 × 100", "Database"],
  ["coupon", "优惠券试算器", "仅模拟已明确绑定的档位", "TicketPercent"],
  [
    "multiplier",
    "流量倍率计算器",
    "计费量 = 实际传输量 × 倍率。已计费数据直接采用原数",
    "Gauge",
  ],
];
export const toolLinks = tools.map(([u, ...x]) => ["/tools/" + u + "/", ...x]);
export function calc(i: number, level: 2 | 3 = 3) {
  const input = (label: string, value: number) =>
    `<label>${label}<input type="number" inputmode="decimal" min="0" max="100000000" step="any" required value="${value}"></label>`;
  return `<div class="box calc"><h${level}>${tools[i][1]}</h${level}><p>${tools[i][2]}</p><form data-calc="${i}" novalidate>${
    i === 6
      ? select("mode", "记录来源", ["实际传输", "已计费"]) +
        input("流量（GB）", 10) +
        input("倍率", 2)
      : i === 5
        ? select(
            "deal",
            "选择套餐",
            plans.map(
              (p) => owner(p).name + " · " + p.planName + " " + p.display,
            ),
          )
        : i === 3
          ? input("每日 GB", 3) +
            input("使用天数", 30) +
            input("其他 GB", 10) +
            input("预留 %", 20)
          : ([1, 2].includes(i)
              ? select(
                  "period",
                  "周期",
                  i === 1 ? ["月付", "年付", "一次性"] : ["月付", "年付"],
                )
              : "") +
            input(
              i ? "实付金额（元）" : "年付金额（元）",
              [96, 25, 25, 0, 50][i],
            ) +
            ([1, 4].includes(i)
              ? input(
                  i === 4 ? "总量" : "月额度 / 一次性总量",
                  i === 4 ? 50 : 150,
                ) + select("unit", "单位", ["GB", "TB", "MB"])
              : "")
  }<button class="btn">计算</button><button type="reset">重置</button></form><output aria-live="polite"></output><small>${i === 6 ? "仅适用于同一倍率的流量。不同节点分段换算后相加，倍率未知时请保留空白。" : "周期按理论满额计算。未用完的额度、流量重置和倍率都可能提高实际成本。1TB = 1000GB，1GB = 1000MB。"}</small></div>`;
}
