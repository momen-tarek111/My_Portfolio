/** Reduces a referrer URL to a domain and a coarse source. Paths and query strings are never kept. */
export type Source =
  | "Direct"
  | "Google"
  | "LinkedIn"
  | "GitHub"
  | "Twitter / X"
  | "Facebook"
  | "Other search"
  | "Other";

const RULES: [RegExp, Source][] = [
  [/(^|\.)google\.(com?\.[a-z]{2}|[a-z]{2,3})$/, "Google"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
  [/(^|\.)github\.(com|io)$/, "GitHub"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "Twitter / X"],
  [/(^|\.)(facebook\.com|fb\.com|l\.facebook\.com)$/, "Facebook"],
  [
    /(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|yandex\.[a-z]+|baidu\.com|brave\.com|startpage\.com)$/,
    "Other search",
  ],
];

export type ReferrerInfo = { host: string | null; source: Source };

export function classifyReferrer(
  referrer: unknown,
  siteHost: string | null,
): ReferrerInfo {
  if (typeof referrer !== "string" || referrer === "" || referrer.length > 2000)
    return { host: null, source: "Direct" };
  let host: string;
  try {
    const u = new URL(referrer);
    if (u.protocol !== "https:" && u.protocol !== "http:")
      return { host: null, source: "Direct" };
    host = u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return { host: null, source: "Direct" };
  }
  if (!host || host.length > 100 || !/^[a-z0-9.-]+$/.test(host))
    return { host: null, source: "Direct" };
  if (
    siteHost &&
    host ===
      siteHost
        .toLowerCase()
        .replace(/:\d+$/, "")
        .replace(/^www\./, "")
  )
    return { host: null, source: "Direct" }; // internal navigation
  return { host, source: RULES.find(([re]) => re.test(host))?.[1] ?? "Other" };
}
