import { readFileSync } from "node:fs";
import { answers } from "./depth.ts";
import { icon, link } from "./ui.ts";

export const resetPath = "/knowledge/traffic-reset/";
const answer = answers[resetPath];
const calendar = `<div class="reset-dates">
<div class="date-title">${icon("CalendarDays", 22)}试算下一次刷新日</div>
<form id="reset-calendar" hidden novalidate>
<label>本期起始日<input type="date" id="cycle-start" value="2026-03-18" min="1900-01-01" max="9998-12-31" required></label>
<button type="reset">恢复示例</button>
</form>
<noscript>以 2026 年 3 月 18 日开通为例</noscript>
<div class="dates-output" role="status" aria-live="polite" aria-atomic="true">
<div><span>自然月首日</span><strong>2026年4月1日</strong></div>
<div><span>固定 30 天</span><strong>2026年4月17日</strong></div>
<div><span>每月同日</span><strong>2026年4月18日</strong></div>
</div>
<small>按所填日期分别推算三种情况。请按套餐实际条款选读，不含时区换算和到期截断。</small></div>`;

const chapters = readFileSync("content/traffic-reset.txt", "utf8")
  .trim()
  .split(/\n\n+/)
  .map((block) => {
    const [heading, ...text] = block.split("\n");
    const [id, short, title] = heading.split("|");
    const body = text
      .map((line) => {
        if (line === "[calendar]") return calendar;
        if (line === "[answer]")
          return `<p><strong>${answer.q}</strong>${answer.answer}</p>`;
        if (line.startsWith("###")) {
          const [key, q] = line.slice(3).split("|");
          return `<h3 id="${key}">${q}</h3>`;
        }
        return `<p>${line}</p>`;
      })
      .join("");
    return { id, short, title, body };
  });
const items = chapters
  .map(
    ({ id, short }, i) =>
      `<a href="#${id}"><span>${String(i + 1).padStart(2, "0")}</span>${short}</a>`,
  )
  .join("");
export const resetGuide = `<div class="reset-reader">
<aside class="reset-index" aria-label="文章目录"><div>${icon("List", 21)} 本篇目录</div>${items}</aside>
<article>${chapters.map(({ id, title, body }) => `<section id="${id}"><h2>${title}</h2>${body}${id === "answer" ? link(answer.to, answer.label) : ""}</section>`).join("")}
<small>文中日期、余额和续费情景为计算示例。可信云档位引用本站品牌资料，尚未独立核实账户规则。实际发放以订单条款和服务方账单为准。</small>
</article></div>`;
