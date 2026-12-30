import { plans, type Plan } from "./data.ts";
import { amountLabel, table, owner, note, a, section } from "./ui.ts";
export function bars(
  ps: Plan[],
  title: string,
  field: "actualPrice" | "monthly" | "unit",
) {
  const max = Math.max(...ps.map((p) => p[field] || 0));
  return section(
    title,
    table(
      "品牌 · 套餐|" +
        {
          actualPrice: "实际支付（元）",
          monthly: "折合元 / 月",
          unit: "折合元 / 100GB",
        }[field] +
        "|比例（从零起）",
      ps.map((p) => [
        a(owner(p).url, owner(p).name + " · " + p.planName),
        p[field] === null ? "不折月" : amountLabel(p, p[field]),
        `<div class="track"><div style="width:${(100 * (p[field] || 0)) / max}%"></div></div>`,
      ]),
    ) + note,
  );
}
export function scatter() {
  let ps = plans.filter((p) => p.billingMonths === 1);
  return section(
    "月付流量与价格散点图",
    `<svg viewBox="0 0 660 260" role="img" aria-label="横轴每月GB，纵轴月付人民币"><path stroke="#94647a" fill="none" d="M45 10V220H645"/>${[0, 50, 100, 150, 200].map((x) => `<text x="5" y="${224 - x}">${x}</text><text x="${42 + x * 3}" y="244">${x * 6}</text>`).join("")}${ps.map((p) => `<circle cx="${45 + p.gb / 2}" cy="${220 - p.actualPrice}" r="5" fill="#c8317299"><title>${owner(p).name} ${p.planName} ${p.display}</title></circle>`).join("")}</svg><p>横轴每月 GB，纵轴元/月。相同坐标会重叠，详见${a("/pricing/monthly/", "月付明细表")}。</p>` +
      note,
  );
}
export const distribution =
  table(
    "周期|套餐数|占样本比例",
    ["月付", "年付", "一次性"].map((c) => {
      let n = plans.filter((p) => p.billingCycle === c).length;
      return [c, String(n), ((100 * n) / plans.length).toFixed(1) + "%"];
    }),
  ) + note;
export function diagram(names: string[]) {
  return `<figure><svg viewBox="0 0 600 94" role="img" aria-label="${names.join("至")}"><path d="M95 45H505" stroke="#c83172" stroke-dasharray="6 4"/>${names.map((t, i) => `<rect x="${i * 205 + 4}" y="16" width="182" height="58" rx="18" fill="${i === 1 ? "#f9cce1" : "#ede5fc"}"/><text x="${95 + 205 * i}" y="51" text-anchor="middle" font-size="19">${t}</text>`).join("")}</svg><figcaption>线路概念示意 · 专线vpn 编辑绘制，非品牌实测拓扑，无比例尺。</figcaption></figure>`;
}
