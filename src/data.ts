import { readFileSync } from "node:fs";
const confirmed = JSON.parse(
  readFileSync("content/confirmed-links.json", "utf8"),
) as string[][];
export const source = "专线vpn 品牌与套餐资料 V1.0",
  date = "2026-12-30";
const raw = `trust-cloud 可信云 IEPL专线 work.kosingaff.com rjPHiANt kexin888 80 轻量不限时包不参与 25/150,50/300,96/60y,50/50o,100/600,200/1500
breeze-network 微风网络 IEPL专线 edp01.breezenetaff.com bjcyp1nF weifengse 90 专属客户端使用范围及用券档位待核实 27/200,57/500,127/1200,137/100y,200/270o,370/570o
dalaoyun 大佬云 IEPL专线直连 a01vipaff.dalaoyunaff.com idILmFfa dly88 80 档位价格为约数，适用范围待核实 19.99/150
firefly Firefly IPLC专线 vip02.fireflyaff.com C0n61tH0 firefly 80 年付版不适用 25/150,45/300,85/600,96/60y
flash-leap 闪跃 纯IPLC专线 vip02.flashleapaff.com W6Um323D shanyue 80 仅部分套餐，年付版不适用 24/150,44/300,84/600,96/60y
kuajie-cloud 跨界云 专线网络（类型待核实） vip02.kuajieaff.com 2o1dZMVg kuajie 80 适用套餐待核实 20/120,40/330,90/830,96/60y
weitu-cloud 唯兔云 IPLC专线 fast.v2yunvipaff.com WK64VcLQ rabbit 90 年付加强专线及年付限量款不适用，具体对应待核实 19.90/150,29.90/200,120/15y,79.90/45y
u1s1 U1S1 IPLC专线 pkdj7.vipaff.cc CdGJZMU4 U1S1 80 特定年付包不适用，具体对应待核实 20/120,40/300,100/700,96/60y
sogo-cloud Sogo云 IEPL专线，三网BGP优化 wzjc.sogoyunaff.cc Je7ERkqH sogo10000 90 适用套餐待核实 25/150,45/350,80/550,98/60y
xingdaomeng 星岛梦 IEPL专线 kfccbb.xingdaomeng.com u9hlehtH nmw88s 90 年付小包不适用 25/150,50/300,70/500,96/60y
yifanyun 一翻云 IEPL物理专线 wzjc.1flyunaff.cc 5MAi5dms 1FLYYUN 90 适用套餐待核实 20/150,35/350,55/600,98/60y
invisible 隐形人 企业级IPLC专线 varnexa.invisibleaff.com FB8Iexpc moonse 80 适用套餐待核实 24/144,48/360,105/750,109/80y
yunjiexian 云界线 BGP及IEPL专线 a01vipaff.yunjiexianaff.com VhWwFlMr yjx888 80 首单优惠价格需要核实 19.88/100,24.88/150,68.88/520,96/60y
edge-node 边缘节点 IPLC国际专线 erfdd.lonka.click KdpRYr5Q by668 78 仅极界标准套餐 15/50,23.50/120,35/200,50/250,100/499,200/1000,89/45y`;
export const brands = raw.split("\n").map((row, index) => {
  const [brandId, name, line, host, key, code, rate, notes, list] =
      row.split(" "),
    registrationUrl = "https://" + host + "/#/?code=" + key,
    edge = index === 13;
  const plans = list.split(",").map((item, i) => {
    const [price, g] = item.split("/"),
      billingMonths = g.endsWith("y") ? 12 : g.endsWith("o") ? 0 : 1,
      billingCycle = ["一次性", "月付"][billingMonths] || "年付",
      gb = parseInt(g),
      actualPrice = Number(price),
      traffic = gb === 1500 ? "1.5TB" : gb + "GB";
    const planName =
      (index === 0
        ? "基础版 Basic|标准版 Standard|年费小礼包|轻量不限时包|专业版 Pro|旗舰版 Ultimate"
        : edge
          ? "体验月付小包|极界标准套餐|极界专享套餐|极界进阶套餐|极界高级套餐|极界极限套餐|限时年付小包"
          : ""
      ).split("|")[i] || traffic + billingCycle;
    const couponEligibility = edge
      ? i === 0
        ? "暂无优惠"
        : i === 1
          ? code
          : "xk808"
      : (!index && !billingMonths) ||
          ([3, 4, 9].includes(index) && billingMonths === 12)
        ? "不适用"
        : "待核实";
    return {
      brandId,
      planId: brandId + "-" + (i + 1),
      planName,
      currency: "CNY",
      actualPrice,
      billingCycle,
      billingMonths,
      gb,
      traffic,
      trafficValue: gb === 1500 ? 1.5 : gb,
      trafficUnit: gb === 1500 ? "TB" : "GB",
      trafficType: billingMonths ? "每月" : "总量",
      resetRule:
        !index && i === 2 ? "每30天刷新" : billingMonths ? "待核实" : "无周期",
      expiration: !index && i === 3 ? "资料称永久有效" : null,
      deviceLimit: !index ? "资料称不限设备" : null,
      concurrentLimit: null,
      trafficMultiplier: !index ? 1 : null,
      renewalRule: null,
      couponEligibility,
      availability: edge && i === 6 ? "限时，待核实" : "待核实",
      source,
      verifiedAt: null,
      display:
        (index === 2 ? "约" : "") +
        "¥" +
        price +
        (edge && i > 0 && i < 6 ? "起" : ""),
      monthly: billingMonths ? actualPrice / billingMonths : null,
      unit: (actualPrice * 100) / gb / (billingMonths || 1),
    };
  });
  const coupons = (edge ? [code, "xk808"] : [code]).map((c, i) => ({
    couponId: brandId + "-c" + i,
    brandId,
    code: c,
    discountType: rate === "?" ? null : "应付百分比",
    discountValue: i ? 80 : Number(rate) || null,
    discountLabel: rate === "?" ? "" : (i ? 8 : Number(rate) / 10) + "折",
    eligiblePlanIds: plans
      .filter((p) => p.couponEligibility === c)
      .map((p) => p.planId),
    excludedPlanIds: plans
      .filter((p) =>
        edge ? p.couponEligibility !== c : p.couponEligibility === "不适用",
      )
      .map((p) => p.planId),
    firstOrderOnly: null,
    startDate: null,
    endDate: null,
    status: "资料记载",
    source: index === 0 ? source + " · 站长更新折扣" : source,
    verifiedAt: null,
    registrationUrl,
    notes: i ? "极界专享、进阶、高级、极限套餐及限时年付小包适用" : notes,
  }));
  return {
    brandId,
    name,
    line,
    registrationUrl,
    linkApproved:
      process.env.NO_PROMOTION !== "1" &&
      confirmed.some(
        ([id, n, u]) => brandId === id && name === n && registrationUrl === u,
      ),
    index,
    plans,
    coupons,
    client: ["自研客户端", "专属客户端"][index] || "待核实",
    url: "/brands/" + brandId + "/",
    type: line.match(/I[EP][PL][LC]/)?.[0] || "待核实",
    source,
    verifiedAt: null,
  };
});
export const plans = brands.flatMap((b) => b.plans),
  coupons = brands.flatMap((b) => b.coupons);
export type Brand = (typeof brands)[number];
export type Plan = (typeof plans)[number];
