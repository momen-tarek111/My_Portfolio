/** Minimal User-Agent classification. We keep only coarse buckets (device / browser / OS), never the raw string. */
export type Device = "desktop" | "mobile" | "tablet";
export type UaInfo = { bot: boolean; device: Device; browser: string; os: string };

const BOT =
  /bot|crawl|spider|slurp|preview|fetch|monitor|lighthouse|headless|phantom|puppeteer|playwright|selenium|curl|wget|python-requests|httpclient|axios|go-http|java\/|libwww|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|pingdom|uptime|gtmetrix|checker|scanner|validator/i;

export function parseUserAgent(
  ua: string | null | undefined,
  hints: { touch?: boolean } = {},
): UaInfo {
  const s = (ua ?? "").slice(0, 400);
  if (!s || BOT.test(s))
    return { bot: true, device: "desktop", browser: "Other", os: "Other" };

  const iPadOs13 = /Macintosh/.test(s) && hints.touch === true; // iPadOS pretends to be a Mac
  const tablet =
    /iPad|Tablet|PlayBook|Silk/i.test(s) ||
    iPadOs13 ||
    (/Android/i.test(s) && !/Mobile/i.test(s));
  const mobile = !tablet && /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(s);
  const device: Device = tablet ? "tablet" : mobile ? "mobile" : "desktop";

  const browser = /Edg(e|A|iOS)?\//.test(s)
    ? "Edge"
    : /OPR\/|Opera/.test(s)
      ? "Opera"
      : /SamsungBrowser/.test(s)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS/.test(s)
          ? "Firefox"
          : /Chrome\/|CriOS/.test(s)
            ? "Chrome"
            : /Safari\//.test(s)
              ? "Safari"
              : "Other";
  const os =
    /iPhone|iPad|iPod/.test(s) || iPadOs13
      ? "iOS"
      : /Android/.test(s)
        ? "Android"
        : /Windows/.test(s)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(s)
            ? "macOS"
            : /CrOS/.test(s)
              ? "ChromeOS"
              : /Linux/.test(s)
                ? "Linux"
                : "Other";
  return { bot: false, device, browser, os };
}
