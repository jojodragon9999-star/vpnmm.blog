const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  val = (id) => $("#" + id)?.value;
const { brands } = JSON.parse($("#data").textContent),
  plans = brands.flatMap((b) => b.plans);
let timer;
function message(t) {
  $("#toast span").textContent = t;
  $("#toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 3500);
}
const topBar = $("header"),
  menu = $("#menu"),
  nav = $("nav");
function toggleMenu(open) {
  nav.classList.toggle("show", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = (event) => {
  const open = !nav.classList.contains("show");
  toggleMenu(open);
  if (open && event.detail === 0) nav.querySelector("a")?.focus();
};
document.onkeydown = (e) => {
  if (e.key === "Escape" && nav.classList.contains("show")) {
    toggleMenu(false);
    menu.focus();
  }
};
document.onpointerdown = (e) => {
  if (!topBar.contains(e.target)) toggleMenu(false);
};
topBar.onfocusout = (e) => {
  if (e.relatedTarget && !topBar.contains(e.relatedTarget)) toggleMenu(false);
};
window.onscroll = () =>
  topBar.classList.toggle("floating", window.scrollY > 32);
window.onscroll();
all(".line-links .card").forEach((card, index) => {
  const panel = $("#topic-" + index);
  if (!panel?.showModal) return;
  card.setAttribute("aria-haspopup", "dialog");
  card.setAttribute("aria-controls", panel.id);
  card.onclick = (event) => {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    panel.showModal();
    event.preventDefault();
  };
  panel.querySelector("button").onclick = () => panel.close();
  panel.onclick = (event) => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      panel.close();
  };
});
let entries;
$("#search").onclick = async () => {
  toggleMenu(false);
  $("#query").closest("dialog").showModal();
  $("#query").focus();
  try {
    entries ??= await (await fetch("/search.json")).json();
    search();
  } catch {
    message("索引加载失败，请刷新");
  }
};
function search() {
  if (!entries) return;
  const norm = (s) =>
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[？?。，、！：\s-]/gu, "");
  const query = val("query").trim();
  const q = norm(query);
  const tokens = query.toLowerCase().split(/\s+/).map(norm).filter(Boolean);
  const focus = q.replace(
    /请问|可以|多少|怎么|如何|一个月|是|的|用吗|有没有|吗|元钱|需要|到底|每个月|能不能/g,
    " ",
  );
  const pieces = focus.split(/ +/).filter((x) => x.length >= 2);
  let hits = [];
  if (q)
    for (const [url, title, body, chapters = []] of entries) {
      const full = norm(title + " " + body),
        head = norm(title);
      const direct = chapters.find(([, , , queries]) =>
        queries?.some((phrase) => norm(phrase) === q),
      );
      const ch =
        direct ||
        (head.includes(q) ||
        (url.startsWith("/brands/") &&
          /^[a-z0-9]+$/i.test(q) &&
          full.includes(q))
          ? null
          : chapters.find(([, h]) => norm(h).includes(q)) ||
            chapters.find(([, h, s]) => norm(s).includes(q)) ||
            (q.length >= 4 &&
              chapters.find(([, , , queries]) =>
                queries?.some((phrase) => norm(phrase).includes(q)),
              )) ||
            (tokens.length > 1 &&
              chapters.find(([, h, s]) =>
                tokens.every((k) => norm(h + s).includes(k)),
              )));
      const score = direct
        ? 105
        : head === q
          ? 100
          : head.includes(q)
            ? 70
            : ch
              ? 55
              : full.includes(q)
                ? 40
                : tokens.length && tokens.every((k) => full.includes(k))
                  ? 30
                  : pieces.length > 1 && pieces.every((k) => full.includes(k))
                    ? 20
                    : 0;
      if (score)
        hits.push({
          url: url + (ch ? "#" + ch[0] : ""),
          title,
          ch,
          score:
            score + (url.startsWith("/brands/") && url !== "/brands/" ? 2 : 0),
        });
    }
  hits.sort((a, b) => b.score - a.score);
  $("#hits").replaceChildren(
    ...hits.map(({ url, title, ch }) => {
      const a = document.createElement("a");
      a.href = url;
      a.textContent = title;
      if (ch) {
        const line = document.createElement("small");
        line.textContent = ch[1];
        a.append(line);
        if (
          ch[0].startsWith("qa-") ||
          url.startsWith("/knowledge/traffic-reset/")
        ) {
          const excerpt = document.createElement("span");
          excerpt.className = "answer-snippet";
          const summary = ch[2].slice(ch[1].length).trim();
          excerpt.textContent =
            summary.length > 78 ? summary.slice(0, 78) + "…" : summary;
          a.append(excerpt);
        }
      }
      a.onclick = () => $("#query").closest("dialog").close();
      return a;
    }),
  );
  $("#none").hidden = !query || !!hits.length;
}
$("#query").oninput = search;
topBar.classList.add("nav-ready");
document.onclick = async (event) => {
  const b = event.target.closest("button[data-copy]");
  if (!b) return;

  try {
    await navigator.clipboard.writeText(b.dataset.copy);
    message("已复制 " + b.dataset.copy);
  } catch {
    let r = document.createRange();
    r.selectNodeContents(b.querySelector("code"));
    let s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    message("请长按或按 Ctrl / ⌘ + C 复制选中的优惠码");
  }
};
let params = new URLSearchParams(location.search);
if ($("#filter")) {
  let f = $("#filter");
  if ([...$("#amount").options].some((o) => o.value === params.get("gb")))
    $("#amount").value = params.get("gb");
  if ([...$("#line").options].some((o) => o.value === params.get("line")))
    $("#line").value = params.get("line");
  function filter() {
    let si = $("#sort").selectedIndex,
      dir = si % 2 ? 1 : -1,
      key = si > 2 ? "gb" : "actualPrice",
      total = 0;
    let items = brands.map((b) => {
      const box = $('[data-id="' + b.brandId + '"]');
      const query = val("word").trim().toLowerCase();
      const byBrand = [b.name, b.line, b.brandId].some((v) =>
        v.toLowerCase().includes(query),
      );
      const byDiscount = $("#discount").selectedIndex !== 0;
      const codes = [...box.querySelectorAll(".brand-codes [data-plans]")];
      const matching = codes.filter(
        (el) =>
          (byBrand || el.dataset.code.toLowerCase().includes(query)) &&
          (!byDiscount || el.dataset.discount === val("discount")),
      );
      const covers = (el, p) => el.dataset.plans.split(" ").includes(p.planId);
      const lineMatches =
        !$("#line").selectedIndex ||
        val("line") === b.type ||
        (val("line") === "BGP" && b.line.includes("BGP"));
      const ps = b.plans.filter(
        (p) =>
          lineMatches &&
          (!$("#cycle").selectedIndex || p.billingCycle === val("cycle")) &&
          (!$("#amount").selectedIndex ||
            (p.billingMonths &&
              (val("amount") === "超过300GB"
                ? p.gb > 300
                : p.gb === parseInt(val("amount"))))) &&
          ((byBrand && !byDiscount) || matching.some((el) => covers(el, p))),
      );
      if (si) ps.sort((a, b) => dir * (a[key] - b[key]));
      const visible = ps.slice(0, 4);
      for (const code of codes) {
        code.hidden =
          !matching.includes(code) || !visible.some((p) => covers(code, p));
      }
      box.hidden = !visible.length;
      total += +!!visible.length;
      box.querySelector(".rows").innerHTML = visible
        .map(
          (p) =>
            `<p>${p.trafficType}${p.traffic}<b>${p.display} ${p.billingCycle}</b></p>`,
        )
        .join("");
      return { box, v: ps[0]?.[key] ?? 0 };
    });
    if (si) items.sort((a, b) => dir * (a.v - b.v));
    items.forEach((x) => $("#results").append(x.box));
    $("#count").textContent =
      total + " 家 · " + val("sort") + " · 每家最多展示四档";
    $("#empty").hidden = !!total;
  }
  f.oninput = filter;
  f.onreset = () => setTimeout(filter);
  f.onsubmit = (e) => e.preventDefault();
  filter();
  $("#compare").onclick = () =>
    (location.href = "/compare/?ids=" + selected().join(","));
}
const selected = () => all("input:checked").map((c) => c.value);
function update() {
  let ids = selected();
  if ($("#compare"))
    $("#compare").textContent = "对比专线 (" + ids.length + "/4)";
  if (!$("#choices")) return;
  const previous = new Map(
    all("[data-brand]").map((s) => [s.dataset.brand, s.selectedIndex]),
  );
  let bs = brands.filter((b) => ids.includes(b.brandId));
  $("#compareTable").innerHTML = bs.length
    ? '<div class="scroll"><table><thead><tr>' +
      bs
        .map(
          (b) =>
            `<th><a href="${b.url}">${b.name}</a><select aria-label="${b.name}套餐" data-brand="${b.brandId}">${b.plans.map((p) => "<option>" + p.planName + "</option>").join("")}</select></th>`,
        )
        .join("") +
      "</tr></thead><tbody></tbody></table></div>"
    : "请选择一至四家品牌，再切换各自的套餐。";
  function rows() {
    let cols = bs.map((b) => {
      let p = b.plans[$('[data-brand="' + b.brandId + '"]').selectedIndex];
      return [
        b.line,
        p.display,
        p.monthly ? p.monthlyDisplay : "不折月",
        p.trafficType + p.traffic,
        p.billingCycle,
        b.client,
        p.deviceLimit || "待核实",
        b.codeButtons[b.plans.indexOf(p)],
        "资料记载，待核实",
        b.action,
      ];
    });
    $("#compareTable tbody").innerHTML =
      "线路 首付 月均 流量 周期 客户端 设备 优惠 核验 注册"
        .split(" ")
        .map(
          (t, i) =>
            "<tr>" +
            cols
              .map(
                (c) =>
                  "<td>" + (t === "注册" ? "" : t + " · ") + c[i] + "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("");
  }
  if (bs.length) {
    all("[data-brand]").forEach(
      (s) => (s.selectedIndex = previous.get(s.dataset.brand) ?? 0),
    );
    rows();
    all("[data-brand]").forEach((s) => (s.onchange = rows));
  }
}
all("input[type=checkbox]").forEach((c) => {
  if ($("#choices"))
    c.checked = (params.get("ids") || "")
      .split(",")
      .slice(0, 4)
      .includes(c.value);
  c.onchange = () => {
    if (selected().length > 4) {
      c.checked = false;
      message("最多对比四家");
    }
    update();
  };
});
if ($("#choices")) $("#choices").onreset = () => setTimeout(update);
if ($("#filter"))
  $("#filter").addEventListener("reset", () => setTimeout(update));
update();
all("form[data-calc]").forEach((f) => {
  let i = +f.dataset.calc,
    out = f.nextElementSibling;
  function compute() {
    let inputs = [...f.querySelectorAll("input")],
      [x, y, z, r] = inputs.map((el) => el.valueAsNumber),
      annual = val("period") === "年付",
      m = annual ? 12 : 1,
      gb = y * ({ TB: 1000, MB: 0.001, GB: 1 }[val("unit")] || 1);
    if (i === 6) {
      const paid = val("mode") === "已计费";
      inputs[1].disabled = paid;
      out.textContent = !(inputs[0].checkValidity() && Number.isFinite(x))
        ? "请输入有效流量（0 至 1 亿 GB）"
        : paid
          ? "已计费 " + x + " GB，不再乘倍率"
          : !inputs[1].checkValidity() ||
              !Number.isFinite(y) ||
              y <= 0 ||
              y > 1000
            ? "请输入已知的正倍率（不超过 1000）"
            : "计费流量 " + Number((x * y).toFixed(8)) + " GB";
      return;
    }
    if (
      inputs.some(
        (el) => !el.checkValidity() || !Number.isFinite(el.valueAsNumber),
      ) ||
      (i === 3 && (!Number.isInteger(y) || y < 1 || y > 31 || r > 100)) ||
      ([1, 4].includes(i) && !(gb > 0 && gb >= 0.000001))
    ) {
      out.textContent =
        "请输入 0 至 1 亿的有效数值，额度须至少 0.000001GB，天数为 1–31 的整数，预留 0–100%。";
      return;
    }
    if (i === 5) {
      let p = plans[$("#deal").selectedIndex],
        c = brands
          .flatMap((b) => b.coupons)
          .find(
            (c) =>
              c.eligiblePlanIds.includes(p.planId) && c.status === "资料记载",
          );
      out.textContent = c
        ? "模拟计算 · " +
          c.code +
          " · ¥" +
          (Math.round(p.actualPrice * c.discountValue) / 100).toFixed(2) +
          (p.display.includes("起") ? " 起" : "") +
          "，以结算页为准"
        : "不适用或规则待核实，暂不试算";
      return;
    }
    out.textContent =
      i === 0
        ? `年付实付 ¥${x} · 折合 ¥${(x / 12).toFixed(2)} / 月`
        : i === 2
          ? "全年支付 ¥" + ((x * 12) / m).toFixed(2)
          : i === 3
            ? "预计每月 " + ((x * y + z) * (1 + r / 100)).toFixed(2) + " GB"
            : "¥" + ((x * 100) / gb / m).toFixed(2) + " / 100GB";
  }
  f.oninput = compute;
  f.onsubmit = (e) => {
    e.preventDefault();
    compute();
  };
  f.onreset = () => setTimeout(compute);
  compute();
});
for (const id of ["budget", "reconcile"]) {
  const form = $("#" + id);
  if (!form) continue;
  const out = form.nextElementSibling;
  const rows = all("#budget-rows tbody tr");
  const sample = plans.filter((p) => p.billingMonths === 1);
  function refresh() {
    const fields = [...form.querySelectorAll("[type=number]")];
    const [a, b, c, d, m] = fields.map((x) => x.valueAsNumber);
    if (
      fields.some(
        (x) => !x.checkValidity() || !Number.isFinite(x.valueAsNumber),
      ) ||
      (id === "reconcile" && !(b > 0 && b <= 1000 && d > 0 && d <= 1000))
    ) {
      out.textContent = "请输入 0 至 1 亿的数值，倍率须大于 0 且不超过 1000。";
      if (id === "budget") $("#budget-rows").hidden = true;
      return;
    }
    if (id === "reconcile") {
      const sum = a * b + c * d;
      out.textContent =
        "预计计费 " +
        Number(sum.toFixed(8)) +
        " GB · 面板减预计 " +
        Number((m - sum).toFixed(8)) +
        " GB";
      return;
    }
    const ids = new Set();
    let n = 0;
    rows.forEach((el, i) => {
      const p = sample[i];
      el.hidden =
        p.actualPrice > a ||
        p.gb < b ||
        ($("#exact").checked && /[约起]/.test(p.display));
      if (!el.hidden) {
        ids.add(p.brandId);
        n++;
      }
    });
    $("#budget-rows").hidden = !n;
    out.textContent = n
      ? n + " 档 · " + ids.size + " 家品牌"
      : "没有匹配的月付档，请调整预算或额度。";
  }
  form.oninput = refresh;
  form.onsubmit = (e) => {
    e.preventDefault();
    refresh();
  };
  form.onreset = () => setTimeout(refresh);
  refresh();
}

// Compare calendar dates without applying the browser's local time zone.
const calendarForm = $("#reset-calendar");
if (calendarForm) {
  const input = $("#cycle-start");
  const result = $(".dates-output");
  function refreshCalendar() {
    if (!input.value || !input.checkValidity()) {
      result.textContent = "请选择 1900 至 9998 年之间的有效日期。";
      return;
    }
    const [y, m, d] = input.value.split("-").map(Number);
    const first = new Date(Date.UTC(y, m, 1)),
      interval = new Date(Date.UTC(y, m - 1, d + 30)),
      anniversary = new Date(Date.UTC(y, m, d));
    const dateText = (date) =>
      date.getUTCFullYear() +
      "年" +
      (date.getUTCMonth() + 1) +
      "月" +
      date.getUTCDate() +
      "日";
    result.replaceChildren(
      ...[
        ["自然月首日", dateText(first)],
        ["固定 30 天", dateText(interval)],
        [
          "每月同日",
          anniversary.getUTCDate() === d
            ? dateText(anniversary)
            : "下月无对应日，请核对短月条款",
        ],
      ].map(([t, v]) => {
        const item = document.createElement("div"),
          label = document.createElement("span"),
          value = document.createElement("strong");
        label.textContent = t;
        value.textContent = v;
        item.append(label, value);
        return item;
      }),
    );
  }
  calendarForm.hidden = false;
  calendarForm.oninput = refreshCalendar;
  calendarForm.onreset = () => setTimeout(refreshCalendar);
  calendarForm.onsubmit = (e) => {
    e.preventDefault();
    refreshCalendar();
  };
  refreshCalendar();
}
