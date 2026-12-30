import { readFileSync } from "node:fs";
import { plans } from "./data.ts";
import { link, section, table, note, priceTable } from "./ui.ts";
export const answers = Object.fromEntries(
  readFileSync("content/answers.txt", "utf8")
    .trim()
    .split("\n")
    .map((l) => {
      const [u, q, answer, to, label, keyword] = l.split("|");
      return [u, { q, answer, to, label, keyword }];
    }),
);
export function insight(u: string) {
  const entry = answers[u];
  if (!entry) throw Error("Missing intent " + u);
  const { q, answer, to, label } = entry;
  return `<section class="editorial" id="answer"><h2>${q}</h2><p>${answer}</p>${link(to, label)}</section>`;
}
export const monthlySample = plans.filter((p) => p.billingMonths === 1);
export function sliceBudget(min: number, max: number, exact = false) {
  return monthlySample.filter(
    (p) =>
      p.gb >= min &&
      p.actualPrice <= max &&
      (!exact || !/[约起]/.test(p.display)),
  );
}
const amounts = [
  [150, 25],
  [151, 25],
  [165, 25],
  [201, 30],
  [301, 40],
  [300, 45],
  [150, 30],
  [180, 30],
  [200, 30],
  [300, 40],
  [300, 50],
  [301, 50],
  [350, 45],
  [500, 70],
];
const field = (id: string, t: string, v: number) =>
  `<label>${t}<input id="${id}" type="number" required inputmode="decimal" value="${v}" min="0" max="100000000" step="any"></label>`;
export const budget =
  `<div class="box calc"><h2>按预算和每月额度筛选</h2><form id="budget" novalidate>${field("cap", "月付上限（元）", 30)}${field("floor", "最低额度（GB）", 150)}<label><input type="checkbox" id="exact"> 排除约价和起价</label><button class="btn">筛选月付</button><button type="reset">重置</button></form><output aria-live="polite">11 档 · 10 家品牌</output></div><div id="budget-rows">${priceTable(monthlySample)}</div>` +
  section(
    "相差 1GB，会少几档？",
    "<p>最低额度从300GB增至301GB，月费上限仍为50元时，有五档恰好卡在原边界。要复核差额，先看原来的九条记录，再逐条划去300GB的套餐。表中各行独立重算，修改上方筛选不会改动下表。</p>" +
      table(
        "最低额度 GB|最高月付 元|记录数|品牌数|剔除约价和起价后的档数",
        amounts.map(([min, max]) => {
          let s = sliceBudget(min, max);
          return [
            min,
            max,
            s.length,
            new Set(s.map((p) => p.brandId)).size,
            sliceBudget(min, max, true).length,
          ].map(String);
        }),
      ) +
      note,
  ) +
  section(
    "如何理解零结果？",
    "<p>样本限当前43条月付记录。金额小于等于上限、额度大于等于下限，两项都满足才保留。按品牌编号去重计算家数。空结果只代表资料中没有匹配行。报价会有版本区别，无法证明市场上不存在其他选择。</p>" +
      link("/research/price/#part23", "回到价格研究看筛选分母"),
  );
export const reconcile =
  `<div class="box calc"><h2>分段核对账单</h2><form id="reconcile" novalidate>${field("usedA", "第一段传输 GB", 9)}${field("rateA", "第一段倍率", 1)}${field("usedB", "第二段传输 GB", 1)}${field("rateB", "第二段倍率", 3)}${field("meter", "同期间面板已计费 GB", 12)}<button class="btn">核对差额</button><button type="reset">重置</button></form><output aria-live="polite"></output></div>` +
  section(
    "用一张时间表排除重复统计",
    "<p>假设上午传输了9GB，倍率为一，下午传输了1GB，倍率为三。两段分别记为9GB和3GB，预计合计12GB。面板已经采用计费口径，因此差额为面板计费量减去预计合计。不要再把面板乘三，也不要把设备和路由器记录相加。</p><p>若面板显示13GB，先把多出的1GB单独记录下来。它可能来自统计延迟、上行流量或其他设备。若面板显示11GB，也不能直接推断存在赠送。等两边数据同步后，再保留第二组读数与时间。</p>",
  ) +
  section(
    "哪些情况需要停止计算？",
    "<p>没有倍率依据、两侧时区不一致或中途发生刷新时，先补齐信息。新旧周期之间不能只减余额。若同一天存在更多分段，每段只取一次独立传输读数，汇总时不能重复减同一份账单。</p>" +
      link("/knowledge/traffic-reset/", "检查重置边界"),
  );
export const measurement =
  section(
    "先确定观察对象",
    "<p>只在自有或已明确授权的设备与目标环境内记录。把套餐版本、地区、接入运营商、网络类型、系统与客户端版本、协议、目标服务和工具版本一起固定。不同设备、目标和运营商分别成组。测试编号用于追溯，公开摘要不要附私人地址、账户和凭据。</p><p>可以先按同一时区选择白天与晚间两个窗口，连续观察四周。提前约定每次采样的间隔、失败判定、计划次数和停止条件。缺测单独记录，避免把未执行填成超时。计划到期后核对实际覆盖的日期，再决定是否延长到九十天或一年。</p>",
  ) +
  section(
    "怎样保留失败和极端值？",
    table("指标|计算口径|不能推断的内容", [
      ["成功比例", "成功次数 ÷ 实际尝试次数", "未测时段的可用性"],
      ["延迟中位数", "成功样本排序后取中间值，毫秒", "失败时的响应时间"],
      [
        "尾部延迟",
        "成功样本按升序取第 ⌈0.95 × 样本数⌉ 位",
        "所有用户的最坏情况",
      ],
      ["有效吞吐量", "成功传输字节 × 8 ÷ 总用时秒 ÷ 1000000", "承诺的物理带宽"],
    ]) +
      "<p>一次成功但缓慢的请求仍算成功，耗时保留。失败样本参与成功率分母，不能用零毫秒参与延迟统计。所有尝试都失败时，延迟与吞吐量留空。样本很少时，尾部分位数可能恰好等于最大值，应同时说明数量。</p>",
  ) +
  section(
    "何时不能比较？",
    "<p>假如白天使用有线网络，晚间更换为无线设备，就同时改变了两个因素。应先在同一接入方式下补齐成对记录。若两次观察之间恰好更新了客户端，把新旧版本拆开。这里没有完成授权采样，不能据此评价任一品牌。</p>" +
      link("/dedicated/bgp/", "理解路径变化的限制"),
  );
