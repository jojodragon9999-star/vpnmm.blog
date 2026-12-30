// Cloudflare exposes the production build at several hosts. public/_headers
// protects the pages.dev aliases independently of the generated HTML.
export function isPublicBuild(env: NodeJS.ProcessEnv = process.env) {
  if (env.VPNMM_INDEX_MODE === "preview") return false;
  if (env.CF_PAGES === "1") return env.CF_PAGES_BRANCH === "main";
  return env.VPNMM_INDEX_MODE === "production";
}

export function robotsMeta(path: string, production = isPublicBuild()) {
  return production && path !== "/404.html"
    ? "index,follow"
    : "noindex,nofollow";
}

export function robotsText(production = isPublicBuild()) {
  return production
    ? "User-agent: *\nAllow: /\n\nSitemap: https://vpnmm.blog/sitemap-all.xml\n"
    : "User-agent: *\nDisallow: /\n";
}
