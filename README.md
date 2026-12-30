# 专线vpn · 樱空航站楼

VPNMM.BLOG 的 Astro 静态网站源码，版本 V3.2。包含中文品牌库、套餐对比、优惠券、流量工具、线路知识与消费研究。

## 本地运行

使用 Node.js 24、npm、Chromium 和支持简体中文的字体，例如 Noto Sans CJK SC。默认浏览器路径为 `/usr/bin/chromium`，可用环境变量 `CHROME` 指定其他 Chromium 路径。

```sh
npm ci
npm run check
npm run build
npm run preview
```

构建结果位于 `dist/`，包含目录式页面、站内检索数据、站点地图、资源和 Apache 的 `.htaccess`。当前保留预览用的 noindex 与禁止抓取设置。请在本地预览，访问控制由托管环境负责。

## 维护

- 在 `src/data.ts` 维护套餐与优惠，在 `content/` 维护指南、问答和品牌资料。推广地址由 `content/confirmed-links.json` 和 `tests/approved.json` 交叉校验。注册入口包含佣金披露，资料价和折扣以实际结算为准。
- 页面与组件位于 `src/`。浏览器交互和响应式样式位于 `public/`。构建时由 `art.mjs` 生成分享图与专题插图，图标许可见 LICENSE-LUCIDE。
- 需要 Python 3 的完整预览检查可用 `npm run build:preview`，会在项目的上一级目录写入 VPNMM-preview.html。测试与分析结果仅保存到本地 reports 目录。历史对照仅保留复算需要的价格、页面计数及正文摘要指纹。
- 运行 `npm run test:e2e` 前，须将当前 dist 同时提供在本机 3000 端口的静态服务和 4190 端口的 Apache 2.4 服务。Apache 需要允许 .htaccess，启用 dir、rewrite、mime、expires、filter 和 deflate 模块。所有测试均应使用本地环境。
- 项目不包含自动部署、开放索引或搜索引擎提交任务。请勿提交私有资料、访问令牌、账户配置、原始度量记录和本地报告。
