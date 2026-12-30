import { reader, units } from "./questions.ts";
import { resetGuide, resetPath } from "./reset.ts";
import { budget, measurement, reconcile, insight } from "./depth.ts";
import { readFileSync } from "node:fs";
import { brands, plans } from "./data.ts";
import {
  a,
  icon,
  link,
  grid,
  cards,
  section as S,
  faq,
  table,
  note,
  priceTable,
  planCode,
  priceNav,
  ticket,
  voucher,
  offers,
  feature,
  library,
  compare,
  tools,
  toolLinks,
  calc,
  register,
} from "./ui.ts";
import { bars, scatter, distribution, diagram } from "./charts.ts";
export const pages: {
  url: string;
  title: string;
  desc: string;
  html: string;
}[] = [];
const add = (path: string, title: string, desc: string, html: string) =>
  pages.push({
    url: path ? "/" + path + (path === "404.html" ? "" : "/") : "/",
    title,
    desc,
    html,
  });
const read = (file: string) =>
  readFileSync("content/" + file + ".txt", "utf8").trim();
const lines = [
  ["/dedicated/iepl/", "IEPL 专线", "以太网接口与交付", "Cable"],
  ["/dedicated/iplc/", "IPLC 专线", "国际私用租赁电路", "Network"],
  ["/dedicated/iepl-vs-iplc/", "IEPL 和 IPLC 区别", "对照交付边界", "Split"],
  ["/dedicated/bgp/", "BGP 优化", "路由选择", "Waypoints"],
  ["/dedicated/relay/", "中转线路", "理解转发路径", "Route"],
  [
    "/dedicated/dedicated-vs-relay/",
    "专线与中转的区别",
    "如何看线路描述",
    "GitCompare",
  ],
];
const clients = ["Windows", "macOS", "Android", "iOS", "Linux"];
const platforms = clients.map((t) => [
  "/clients/" + t.toLowerCase() + "/",
  t,
  "客户端与系统设置",
  "Monitor",
]);
const extras = [
  ["/ai-tools/", "AI 工具", "如何挑选模型"],
  ["/resources/", "免费资源", "核对授权"],
  ["/software/", "软件工具", "安全更新"],
  ["/ai-production/", "AI 短剧与漫剧", "镜头工作流"],
];
const quick = [
  ["/brands/", "专线品牌库", "浏览 14 家专线品牌", "Layers"],
  ["/coupons/", "优惠券中心", "查看折扣与复制优惠码", "TicketPercent"],
  ["/tools/monthly-cost/", "年付换算器", "算清每月实际成本", "Calculator"],
];
const studies = [
  ["/research/price/", "套餐与真实费用", "预算、单价和使用率", "ChartColumn"],
  ["/research/traffic/", "流量研究", "额度与价格的关系", "ChartScatter"],
  ["/research/cycle/", "付款周期研究", "月付、年付与一次性", "Calendar"],
  ["/research/coupon/", "优惠券研究", "适用范围矩阵", "Ticket"],
  ["/methodology/", "数据方法及来源", "证据与计价规则", "Notebook"],
  ["/research/price/budget/", "月付预算筛选", "额度下限与实付上限", "Coins"],
  ["/research/traffic/measurement/", "稳定性观察方法", "样本与分母", "Gauge"],
];
const knowledge = [
  [
    "traffic-reset",
    "流量多久重置？",
    "流量什么时候恢复，要看套餐按自然月、开通日还是每 30 天刷新。比如 3 月 18 日开通，下一次可能是 4 月 1 日、4 月 18 日或 4 月 17 日。先查面板的“下次重置时间”，再对照下面的日历核算。",
    "",
  ],
  [
    "traffic-multiplier",
    "流量倍率怎么计算？",
    "计费量等于各段实耗乘以对应倍率后求和。",
    "假设下载20GB走1倍、视频10GB走2倍，合计扣40GB。若另有5GB上传也计费，还需按上传路径另加。用同一时刻的面板数据核对，排除同步延迟和后台更新。",
  ],
  [
    "billing-cycle",
    "付款周期和流量周期有什么区别？",
    "付款周期决定何时扣款，流量周期决定何时重新获得额度。",
    "年付可同时存在按30天刷新的额度。检查最后不足一个周期怎样处理。一次性包要单查过期日、续购是否叠加以及与月包并存时的消耗顺序。",
  ],
  [
    "device-limits",
    "设备数和并发数一样吗？",
    "可安装、可绑定、可同时在线是三个不同限制。",
    "一台电脑加一部手机可能产生多个连接。路由器共享是否按终端计数、换机能否解绑、移动网络切换会不会短暂重复在线，都应以具体条款为准。",
  ],
  [
    "troubleshooting",
    "订阅导入失败怎么办？",
    "先判断是无法获取文件、格式不被识别，还是导入后无法连接。",
    "检查系统时间及正常网络访问，核对客户端支持的订阅格式和版本。若提示授权失效，从服务方管理页确认有效期。不要把私人订阅网址提交给在线转换站，求助时遮住令牌与二维码。",
  ],
];
const matrix =
  table(
    "品牌|客户端资料|设备数|系统兼容性与并发",
    brands.map((b) => [
      a(b.url, b.name),
      b.client,
      b.plans[0].deviceLimit || "待核实",
      "待核实",
    ]),
  ) + note;
const featurePlans = brands.flatMap((b) => b.plans.slice(0, 4));
const qs = [
  [
    "专线机场怎么选？",
    "先看过去一个完整计费周期的用量，再核对最忙月份、可用设备和首付上限。" +
      a("/guides/", "阅读完整选择指南"),
  ],
  [
    "可信云96元是月付还是年付？",
    "年付一次支付96元，每月60GB，折合每月8元。资料记载每30天刷新。",
  ],
  [
    "优惠码可以用于续费吗？",
    "需要核对具体套餐、订单类型和结算页。未注明续费规则的优惠码不计入长期预算。",
  ],
  [
    "IEPL一定比IPLC快吗？",
    "仅凭缩写无法推断速度。接入网、拥塞、跨域路径与目的服务都会影响体验。",
  ],
];
const featured = S("重点推荐", feature, link("/disclosure/", "推广顺序说明"));
add(
  "",
  "专线怎么选？先看月用量。",
  "从线路类型、每月流量到真实付款周期，帮你看懂专线机场套餐，找到适用的优惠券。",
  ticket() +
    cards(quick) +
    featured +
    S("专线品牌库", library, link("/brands/", "全部品牌"), "library") +
    S(
      "线路知识",
      diagram(["本地接入", "跨域承载", "目的网络"]) + cards(lines),
    ) +
    S(
      "套餐价格对比",
      priceNav +
        priceTable(brands.slice(0, 3).flatMap((b) => b.plans.slice(0, 4))),
      link("/pricing/", "完整价格表"),
    ) +
    S("优惠券中心", offers(3), link("/coupons/", "全部优惠券")) +
    S(
      "成本计算器",
      calc(1) + cards(toolLinks.filter((_, i) => [0, 2, 4].includes(i))),
      link("/tools/", "全部工具"),
    ) +
    S("消费研究", cards(studies)) +
    S("客户端指南", cards(platforms), link("/clients/", "查看兼容性")) +
    S("关联资源", cards(extras)) +
    S("常见问题", faq(qs)),
);
add(
  "brands",
  "专线机场品牌库",
  "按线路、周期或月流量筛选。默认按推广顺序，主动排序取各品牌匹配档位中相应的最低或最高值。",
  "<h2>按线路与付款周期筛选品牌</h2>" + library,
);
add(
  "compare",
  "多品牌套餐对比",
  "最多挑选四家品牌。表格中可独立切换每家套餐，首付与月均分开显示。",
  compare + priceNav,
);
add(
  "coupons",
  "机场优惠券中心",
  "按品牌查看折扣，一键复制优惠码。注册入口含推广链接。",
  "<h2>按品牌查找优惠码</h2>" +
    offers() +
    faq([qs[2]]) +
    cards([toolLinks[5], studies[3], quick[0]]),
);
const stories = read("brands").split("\n");
brands.forEach((b, i) => {
  const [q, r, d, e, peer] = stories[i].split("|"),
    other = brands.find((x) => x.name === peer)!,
    ps = b.plans;
  add(
    "brands/" + b.brandId,
    b.name + "机场套餐与优惠码",
    r,
    S(
      b.line + " · " + q,
      `<p>${d}</p>${register(b)}　${link("/disclosure/", "推广说明")}`,
    ) +
      S(
        "套餐明细",
        priceTable(ps.slice(0, 4), true) +
          (ps.length > 4
            ? `<details><summary>展开其余 ${ps.length - 4} 档</summary>${priceTable(ps.slice(4), true)}</details>`
            : "") +
          `<p>${e}</p>`,
      ) +
      S(b.name + "优惠码", grid(b.coupons.map(voucher))) +
      S(
        "品牌基本资料",
        table("项目|资料记载 · 未独立实测", [
          ["线路", b.line],
          ["客户端", b.client],
          ["设备 / 并发", (ps[0].deviceLimit || "待核实") + " / 待核实"],
          ["倍率", i ? "待核实" : "全节点 ×1"],
          [
            "节点与地区",
            i ? "待核实" : "60+ · 香港、台湾、日本、新加坡、美国、马来西亚等",
          ],
          ["协议、速度、原生 IP、平台可用性", "待核实"],
          ["结转及续费", "待核实"],
        ]) +
          (i === 0
            ? "<p>TRUST CLOUD 的概述与分档线路描述有差异。摘要采用 IEPL 专线，部分套餐出现 IPLC 记载，尚无法确认具体适用档位。</p>"
            : ""),
      ) +
      bars(ps, b.name + "各档首付金额", "actualPrice") +
      S(
        "与" + peer + "对照",
        priceTable([ps[0], other.plans[0]]) +
          link(
            "/compare/?ids=" + b.brandId + "," + other.brandId,
            "切换套餐对比",
          ),
      ) +
      S("常见问题", faq([[q, r]])) +
      cards([
        b.type === "IEPL" ? lines[0] : b.type === "IPLC" ? lines[1] : lines[2],
        toolLinks[1],
        studies[0],
        ["/clients/", "客户端兼容性", "查看系统资料"],
      ]),
  );
});
const monthly = plans.filter((p) => p.billingMonths === 1),
  yearly = plans.filter((p) => p.billingMonths === 12),
  once = plans.filter((p) => !p.billingMonths);
add(
  "pricing",
  "专线机场价格与套餐对比",
  "每家保留最多四个固定档位。按付款类型进入完整价格表，查看实际付款、每月流量与单位成本。",
  priceNav +
    priceTable(featurePlans) +
    cards([
      studies[0],
      toolLinks[1],
      ["/pricing/cost-per-gb/", "每100GB多少钱", "满额成本"],
    ]),
);
[monthly, yearly, once].forEach((ps, i) =>
  add(
    ["pricing/monthly", "pricing/yearly", "pricing/pay-as-you-go"][i],
    ["月付套餐价格", "年付套餐与月均成本", "一次性流量包价格"][i],
    [
      "月付先核对单月上限。约价和起价可能随版本变化。",
      "实际预付整年，月均只用于比较。月额度无法据此认定可以结转。",
      "以下按总流量计算，无月均额度。有效期逐档核对。",
    ][i],
    priceTable(ps, true) +
      (i === 1
        ? bars(ps, "年付月均成本", "monthly")
        : i === 2
          ? calc(4)
          : scatter()) +
      cards([
        studies[0],
        ["/knowledge/billing-cycle/", "付款周期说明", "重置与到期"],
        quick[1],
      ]),
  ),
);
add(
  "pricing/cost-per-gb",
  "每100GB多少钱？",
  "周期实付除以周期理论流量再乘100。一次性包只按总量计。",
  calc(1, 2) +
    [monthly, yearly, once]
      .map((ps) => bars(ps, ps[0].billingCycle + "每100GB成本", "unit"))
      .join(""),
);
add(
  "research",
  "专线消费研究",
  "从同一批套餐记录复算成本、流量与周期。推广顺序不参与计算。",
  cards(studies) + S("付款周期分布", distribution) + scatter(),
);
add(
  "research/traffic",
  "月流量和月付价格有什么关系？",
  "同为月付，价格不会随流量等比例增长。例如 U1S1 从300GB升至700GB，价格从40元增到100元，单位成本反而上升。",
  scatter() + priceTable(monthly) + calc(3),
);
add(
  "research/cycle",
  "套餐付款周期分布",
  "按套餐记录计数，同一品牌可占多行。资料档位数量不代表销量或市场份额。",
  distribution +
    S(
      "月均相同，首付能差多少？",
      "<p>96元年付折算每月8元，第一天仍需准备全年费用。若只使用三个月，按使用月分摊变为32元。一次性包需另看剩余量是否过期。</p>",
    ) +
    priceNav +
    calc(2),
);
add(
  "research/coupon",
  "优惠券适用范围矩阵",
  "“待核实”表示没有具体档位证据。即便资料列出折扣，也不能据此确认所有套餐都能用券。",
  table(
    "品牌及套餐|品牌优惠码|档位记录|品牌折扣",
    brands.flatMap((b) =>
      b.plans.map((p) => [
        a(b.url, b.name + " " + p.planName),
        planCode(p),
        p.couponEligibility,
        b.coupons.find((c) => !c.excludedPlanIds.includes(p.planId))
          ?.discountLabel || "—",
      ]),
    ),
  ) +
    note +
    calc(5, 2),
);
add(
  "tools",
  "专线实用工具",
  "云团提示：输入订单上的实际金额，特别留意年付与月付的区别。计算在本机完成。",
  cards([...toolLinks, ["/compare/", "对比专线", "至多四家", "GitCompare"]]) +
    faq([
      [
        "已经扣过倍率的账单怎么填？",
        "选择已计费，只输入面板扣量。按传输记录估算时才需要乘倍率。",
      ],
      [
        "一次性包为什么不算月均？",
        "购买时没有约定固定使用月数，用完总量后才能计算完整的使用周期。",
      ],
    ]),
);
tools.forEach(([u, t, s], i) =>
  add(
    "tools/" + u,
    t,
    s +
      "。" +
      [
        "96元年付折合每月8元。",
        "25元月付150GB，满额约16.67元每100GB。",
        "月付25元连续十二期共300元，未计续费变动。",
        "例如每天3GB，30天另加10GB，预留20%后为120GB。",
        "50元购买50GB，折算每100GB为100元。",
        "边缘节点按各自档位计算，起价仅作模拟。",
        "传输 10GB，倍率为 2，计费 20GB。",
      ][i],
    calc(i, 2) + priceNav,
  ),
);

add(
  "dedicated",
  "专线线路知识",
  "把接入、跨域传输和出口分开看，才能判断一条线路说明覆盖了哪一段。",
  diagram(["接入网", "承载网络", "出口"]) + cards(lines),
);
const lineText = [
  [
    "以太网接口",
    "IEPL 通常指国际以太网专线，在约定站点间交付以太网连接。",
    "阅读产品说明时先圈出起止站点。若服务只描述两个机房之间的连接，家庭宽带到入口仍可能走公共网络。接入端排队或出口拥塞也会影响体验。",
    "确认服务范围、带宽保障及故障切换方式。二层交付本身无法说明上层应用是否加密。",
  ],
  [
    "租用电路",
    "IPLC 通常指国际私用租赁电路，描述跨境站点之间租用的通信资源。",
    "从租用一段电路到消费者独占整个路径，中间还有容量分配和接入汇聚。看见企业级字样时，先确认合同保障对象是否包括最终用户。",
    "比较两份报价时问清交付地点、接口、容量与备份，别把专用电路直接换算成个人下载速度。",
  ],
  [
    "交付边界",
    "IEPL 强调以太网服务交付，IPLC 强调国际私用租赁电路。两种叫法的描述维度可以交叉。",
    "假设甲方案给出机房间的以太网接口，乙方案仅列国际租赁电路。甲多说明了接口，乙的接口还需追问。两者都没有给出住宅宽带到机房的路由。仅依赖名称无法排出性能高低。",
    "按接入地点、承载区段、出口位置、是否共享、服务保障五列做笔记。缺一列就保留未知。再比较同一地点同一时段的可复核样本。",
  ],
  [
    "转发点",
    "专线描述承载资源，中转描述流量经中间节点转发，两者可能同时存在。",
    "一条路径可先经公共网络到入口，再经租用链路到出口。中间有转发节点不等于跨域段没有专线；专线级出口也不能证明此前各段的承载方式。",
    "若只写优化中转，要求补充优化区段和目的地。将可证明的段落单独记录，不给整个品牌统一贴标签。",
  ],
  [
    "BGP 选路",
    "BGP 在自治系统之间交换可达性信息，运营者按策略选择路径。",
    "可用路由有多条时，策略可能优先考虑商业关系、出口成本或路径属性。协议不会自动保证物理距离最近，也不能保证应用时延最低。",
    "看到三网优化时分开记录运营商和接入城市，避免将某个出口的变化归因于全部骨干线路。",
  ],
  [
    "中转服务",
    "中转通过中间节点接收并继续转发数据，路径比直连多一个逻辑环节。",
    "若直达路径绕行，合理的转发有时能缩短实际路径；若中间节点拥塞，也可能增加排队。逻辑跳数和真实地理距离之间没有固定比例。",
    "定位问题时分别记录入口可达性与目的应用响应。一次请求失败无法区分中间节点、出口或目标服务故障。",
  ],
];
const filters = ["IEPL", "IPLC", "BGP"];
const lineUrl = (line: string) =>
  "/brands/" + (line ? "?line=" + line : "") + "#filter";
const topics = lines.map((item, i) => ({
  item,
  text: lineText[[0, 1, 2, 4, 5, 3][i]],
  filter:
    filters.find((v) => item[0] === "/dedicated/" + v.toLowerCase() + "/") ||
    "",
}));
topics.forEach(({ item: [u, t], text: [n, r, x, y], filter: current }) => {
  const related = topics.filter((l) => l.item[0] !== u).slice(0, 3);
  const previews = related
    .map(
      (
        { item: [url, title, , glyph], text: [, answer, example, tip], filter },
        idx,
      ) =>
        `<dialog class="topic-preview" id="topic-${idx}" aria-labelledby="topic-name-${idx}">
    <div class="heading"><h2 id="topic-name-${idx}">${icon(glyph, 26)} ${title}</h2>
    <button type="button" aria-label="关闭线路详情" autofocus>${icon("X")}</button></div>
    <p class="answer">${answer}</p><p>${example}</p><p>${tip}</p>
    <div class="line-actions">${link(url, "打开专题")}${a(lineUrl(filter), "查看" + (filter ? " " + filter + " " : "全部") + "品牌" + icon("ArrowRight", 17), "btn")}</div></dialog>`,
    )
    .join("");
  add(
    u.slice(1, -1),
    t,
    r,
    diagram(["本地网络", n, "远端网络"]) +
      `<details open class="line-info"><summary><h2>怎样理解${n}？<span>${icon("ChevronDown")}</span></h2></summary><p>${x}</p><p>${y}</p></details>` +
      '<div class="line-links">' +
      cards(related.map((l) => l.item)) +
      previews +
      "</div>" +
      '<div class="line-actions">' +
      a(
        lineUrl(current),
        icon("ListFilter") + "按线路查看品牌" + icon("ArrowRight", 17),
        "btn",
      ) +
      (current
        ? ""
        : filters
            .map((line) =>
              a(
                lineUrl(line),
                line + " 品牌" + icon("ArrowUpRight", 16),
                "more",
              ),
            )
            .join("")) +
      "</div>",
  );
});
const ks = knowledge.map(([u, t, r]) => [
  "/knowledge/" + u + "/",
  t,
  u === "traffic-reset"
    ? "对照自然月、开通日和固定 30 天，试算下次刷新日。"
    : r,
]);
add(
  "knowledge",
  "网络与计费知识中心",
  "从账单、流量面板和设备限制入手，理解常见的使用问题。",
  cards(ks) + cards(lines),
);
knowledge.forEach(([u, t, r, x], i) =>
  add(
    "knowledge/" + u,
    t,
    r,
    (u === "traffic-reset" ? resetGuide : S("如何核对？", "<p>" + x + "</p>")) +
      cards([
        ks[(i + 1) % ks.length],
        toolLinks[i === 1 ? 3 : 1],
        ["/clients/", "系统与客户端", "检查适配"],
      ]),
  ),
);
const apps = [
  [
    "Clash Verge Rev",
    "https://github.com/clash-verge-rev/clash-verge-rev",
    "桌面端，核对配置文件和内核版本",
  ],
  ["v2rayN", "https://github.com/2dust/v2rayN", "按发布包核对桌面系统与架构"],
  ["v2rayNG", "https://github.com/2dust/v2rayNG", "Android，注意安装包架构"],
  [
    "Shadowrocket",
    "https://apps.apple.com/us/app/shadowrocket/id932747118",
    "Apple 商店，地区与系统要求以商店为准",
  ],
];
const appLink = (i: number) => a(apps[i][1], apps[i][0]) + " · " + apps[i][2];
add(
  "clients",
  "客户端与系统兼容性",
  "软件自身支持某个系统，不代表具体服务提供了对应订阅。以下入口供自行核对版本与维护记录。",
  cards(platforms) +
    S(
      "客户端项目与商店入口",
      apps.map((_, i) => "<p>" + appLink(i) + "</p>").join(""),
    ) +
    matrix,
);
platforms.forEach(([u, t], i) =>
  add(
    u.slice(1, -1),
    t + " 客户端使用指南",
    [
      "在系统设置的“关于”中确认处理器架构，再核对安装包。",
      "先区分 Apple 芯片与 Intel 机型，选择匹配的签名应用。",
      "先确认设备架构和系统版本，避免安装来源不明的重新打包版本。",
      "从所在地区的 App Store 核对开发者、购买方式与最低系统要求。",
      "先确认发行版、CPU 架构、桌面环境和软件包格式。",
    ][i],
    S("软件入口", "<p>" + appLink([1, 0, 2, 3, 0][i]) + "</p>") +
      S(
        "首次使用与排查",
        "<p>" +
          [
            "安装前检查数字签名。导入前备份当前系统代理设置，退出后若浏览器无法联网，检查是否遗留手动代理。",
            "核对系统网络扩展请求与应用名称。遇到安全警告，回到发布页核实签名，勿关闭系统保护。",
            "使用前检查系统的 VPN 授权提示。若锁屏后中断，对比前后台表现并检查省电限制，避免盲目授予无关权限。",
            "检查设备管理配置与已有 VPN 是否冲突。受管理设备先询问管理员，切换无线与蜂窝后分别验证正常访问。",
            "比对发布说明中的组件依赖。区分桌面系统代理与终端环境变量，排查时分别记录图形应用与命令行表现。",
          ][i] +
          "</p><p>先核对服务允许的客户端与订阅格式。升级前保存可恢复配置，记录软件版本与来源。维护状态以项目发布记录为准。</p>",
      ) +
      cards([ks[4], ks[3], ["/clients/", "客户端矩阵", "返回系统列表"]]),
  ),
);
const extText = [
  [
    "先用相同的小样本检查准确性、延迟、成本和隐私条款。",
    "用一张虚构的三行账单测试提取能力，故意留空一项折扣，检查模型是否擅自补数。再打乱列顺序重试。记录输入长度和返工时间，避免只比较单次价格。",
    "https://huggingface.co/models",
    "模型卡与许可证",
  ],
  [
    "免费访问不等于允许商用、改编或再分发。",
    "以一张文章配图为例，打开原始文件页，记录创作者、许可版本、来源链接和修改内容。若要求相同方式共享，核对发布渠道是否允许。保留下载时的授权证据。",
    "https://commons.wikimedia.org/",
    "共享媒体库",
  ],
  [
    "软件更新前先确认发行渠道与回滚办法。",
    "用压缩工具做例子。先复制一份小型测试目录，包含中文文件名、空目录与多层路径。压缩后在另一目录解压，逐项核对文件数、大小和内容，再处理唯一原件。",
    "https://www.7-zip.org/",
    "7-Zip 项目",
  ],
  [
    "先用文字分镜锁定空间关系，再为短剧或漫剧生成镜头。",
    "设计一个旅客找回行李的三镜头练习。远景交代转盘方向，中景让旅客认出贴纸，特写确认物件归属。固定手持方向、贴纸位置与光源，逐帧检查连续性。漫剧还要给对白留白，短剧应预留剪辑余量。",
    "https://www.blender.org/",
    "Blender 制作工具",
  ],
];
extras.forEach(([u, t, s], i) => {
  let [r, x, l, k] = extText[i];
  add(
    u.slice(1, -1),
    t + " · " + s,
    r,
    S("实践练习", "<p>" + x + "</p>" + link(l, k)) +
      cards(extras.filter((e) => e[0] !== u)),
  );
});
const policy = [
  [
    "about",
    "关于我们",
    "穿过云层，找到适合你的专线。",
    "专线vpn（VPNMM.BLOG）以樱空航站楼 Sakura Terminal 为主题。领航员绫羽 Aya 与飞行兔云团 Momo 带你读懂账单。本站整理消费资料，不销售套餐，也不代理售后。",
  ],
  [
    "methodology",
    "资料来源与研究方法",
    "商业数据来自专线vpn V1.0 品牌清单与套餐资料，未经独立订单核验。",
    "收录同时要求专线资料、优惠码和推广链接。价格取人民币标价，年付除以12，单位成本用实付除以同周期理论额度再乘100。约价、起价保留原标识。样本仅反映收录范围。没有可比的多期记录，暂不绘制历史趋势。",
  ],
  [
    "editorial-policy",
    "编辑政策",
    "资料记载、品牌宣称、独立核实与实测分别标注。",
    "优先采用明确更正和原始套餐文件。出现冲突时保留旧字段并注明差异，未决项目标为待核实。独立测试须记录设备、网络、时间、工具版本、样本与证据。失效优惠停止领取，历史条目不作为现价。",
  ],
  [
    "disclosure",
    "利益披露",
    "本站注册入口含推广参数。通过这些链接注册或购买，本站可能获得佣金。",
    "可信云、微风网络、大佬云依次为固定推广位置。推广次序不代表性能排行。主动排序和单位成本按所列金额与流量计算。复制优惠码不会打开第三方网站。",
  ],
  [
    "privacy",
    "隐私政策",
    "搜索与试算由本地浏览器处理，未接入第三方统计。",
    "访问静态文件时托管服务器可能记录 IP、请求路径与时间。筛选和对比链接可包含流量与品牌编号。访问第三方注册、软件商店或 Telegram 后适用对方政策。请勿提交密码、订阅令牌或完整订单。",
  ],
  [
    "contact",
    "联系方式与纠错",
    "可通过 Telegram 联系站长 @yzq1529561465。",
    "纠错请提供页面网址、品牌、套餐版本、观察日期、付款周期、问题字段和脱敏凭据。不要发送登录信息。退款、扣款或账户问题请直接联系服务提供方。",
  ],
];
export const footer = policy
  .map(([u, t]) => ["/" + u + "/", t])
  .concat([
    ["/sitemap/", "站点地图"],
    ["https://t.me/yzq1529561465", "Telegram ↗"],
  ]);
policy.forEach(([u, t, r, x], i) =>
  add(
    u,
    t,
    r,
    "<p>" +
      x +
      "</p>" +
      (i === 5
        ? link(footer[7][0], "联系站长")
        : i === 1
          ? link("/pricing/", "查看原始价格表") +
            "　" +
            link("/catalog.json", "下载套餐与优惠 JSON")
          : link("/contact/", "提交纠错")),
  ),
);
for (const [file, path, t, r] of [
  [
    "guide",
    "guides",
    "专线机场怎么选？完整选择指南",
    "先确认月用量、峰值和设备要求，再筛付款周期。把无法确认的限制写成下单前的问题。",
  ],
  [
    "price",
    "research/price",
    "专线机场套餐及真实费用研究",
    "从订单实付开始，分别计算月均、满额单价和实际使用成本。文中场景均为假设，价格来自所列资料。",
  ],
]) {
  const body = read(file)
    .split("\n\n")
    .map((block, i) =>
      S(
        block.split("\n")[0],
        block
          .split("\n")
          .slice(1)
          .map((s) => "<p>" + s + "</p>")
          .join(""),
        "",
        "part" + i,
      ),
    );
  add(
    path,
    t,
    r,
    "<article>" +
      faq([
        [
          "本篇目录",
          read(file)
            .split("\n\n")
            .map((b, i) => a("#part" + i, b.split("\n")[0]))
            .join("<br>"),
        ],
      ]) +
      body.join("") +
      "</article>" +
      note +
      (file === "guide"
        ? calc(3) + cards(lines)
        : distribution + scatter() + calc(1)) +
      cards(quick),
  );
}
add(
  "research/price/budget",
  "月付预算筛选与流量门槛",
  "输入月付上限与最低额度，同时查看符合条件的套餐数和品牌数。",
  budget,
);
add(
  "research/traffic/measurement",
  "怎样记录晚高峰稳定性？",
  "在可比的网络条件下保留成功与失败记录，先报告样本范围，再解释各项指标。",
  measurement,
);
add(
  "knowledge/traffic-multiplier/reconcile",
  "流量扣量核对与分段计算",
  "把两段实际传输各自换算成计费量，再和同一时段的面板差值核对。",
  reconcile,
);
add(
  "404.html",
  "航线未找到",
  "当前地址没有对应页面。请检查拼写，或从下方入口重新出发。",
  cards(quick) + link("/", "返回首页"),
);
add(
  "sitemap",
  "站点地图",
  "按栏目浏览专线vpn 的公开内容。",
  pages
    .filter((p) => !p.url.includes("404"))
    .map((p) => a(p.url, p.title, "map"))
    .join(""),
);

for (const page of pages) {
  if (page.url === "/404.html" || page.url === resetPath) continue;
  const extra = insight(page.url);
  if (page.url === "/")
    page.html = page.html.replace(featured, extra + featured);
  else if (
    page.url === "/guides/" ||
    page.url === "/research/price/" ||
    page.url === "/research/traffic/measurement/" ||
    page.url === "/sitemap/"
  )
    page.html = extra + page.html;
  else if (
    page.html.includes('<div class="rates">') &&
    page.url.startsWith("/pricing/")
  )
    page.html = page.html.replace(
      '<div class="rates">',
      extra + '<div class="rates">',
    );
  else page.html += extra;
}
for (const [url, topic] of Object.entries(units)) {
  const page = pages.find((p) => p.url === url);
  if (!page) throw Error("问答找不到页面 " + url);
  const html = reader(topic);
  if (page.html.includes("</article>")) {
    page.html = page.html
      .replace("</article>", html + "</article>")
      .replace(
        "本篇目录</summary><p>",
        '本篇目录</summary><p><a href="#reader-questions">' +
          topic.heading +
          "</a><br>",
      );
    continue;
  }
  const pos =
    url === "/" || url.startsWith("/brands/")
      ? page.html.lastIndexOf('<section ><div class="heading"><h2>常见问题')
      : url.startsWith("/knowledge/") ||
          url.startsWith("/clients/") ||
          url.startsWith("/dedicated/")
        ? page.html.lastIndexOf('<div class="grid">')
        : -1;
  const jump = [
    "/brands/",
    "/pricing/",
    "/coupons/",
    "/pricing/monthly/",
    "/pricing/yearly/",
    "/pricing/cost-per-gb/",
  ].includes(url)
    ? '<a class="jump-answers" href="#reader-questions">' +
      topic.heading +
      " ↓</a>"
    : "";
  page.html =
    jump +
    (pos > 0
      ? page.html.slice(0, pos) + html + page.html.slice(pos)
      : page.html + html);
}
const rules = JSON.parse(
  readFileSync("content/link-rules.json", "utf8"),
) as string[][];
for (const p of pages) {
  const subject = p.url.split("/")[1];
  if (
    ![
      "clients",
      "guides",
      "knowledge",
      "research",
      "pricing",
      "tools",
      "dedicated",
      "brands",
      "compare",
      "coupons",
    ].includes(subject)
  )
    continue;
  const text =
    p.title + p.desc + p.html.match(/class="editorial"[\s\S]+?<\/p>/)?.[0];
  const matches = rules
    .filter(
      ([rx, to]) =>
        new RegExp(rx).test(text) &&
        p.url !== to &&
        pages.some((page) => page.url === to) &&
        !p.html.includes('href="' + to + '"'),
    )
    .slice(0, 2);
  if (matches.length)
    p.html +=
      '<aside class="next-steps" aria-label="关联阅读">' +
      matches.map(([, to, label]) => link(to, label)).join("") +
      "</aside>";
}
