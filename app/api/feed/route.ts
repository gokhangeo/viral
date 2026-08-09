export const runtime = "edge";

type VideoItem = {
  id: string;
  platform: "youtube";
  title: string;
  creator: string;
  creatorAvatar: string | null;
  thumbnail: string;
  originalUrl: string;
  embedUrl: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  publishedAt: string;
  category: string;
  region: "TR";
  tags: string[];
  viralScore: number | null;
  embedAllowed: true;
  source: string;
};

type NewsItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  category: string;
  importance: "ÇOK ÖNEMLİ" | "ÖNEMLİ" | "TAKİP EDİLİYOR";
};

const YOUTUBE_FEEDS = [
  { name: "NTV", url: "https://www.youtube.com/feeds/videos.xml?user=ntv", category: "Gündem" },
  { name: "TRT Haber", url: "https://www.youtube.com/feeds/videos.xml?user=trthaber", category: "Gündem" },
  { name: "CNN TÜRK", url: "https://www.youtube.com/feeds/videos.xml?user=CNNturk", category: "Gündem" },
  { name: "TRT Spor", url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCfYNqluOf8EbQkL44otydMw", category: "Spor" },
  { name: "Webtekno", url: "https://www.youtube.com/feeds/videos.xml?user=webtekno", category: "Teknoloji" },
  { name: "netd müzik", url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCR5wZcXtOUka8jTA57flzMg", category: "Müzik" },
  { name: "Çok Güzel Hareketler", url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCJhEfZoLs5P_idxX--yhWOA", category: "Mizah" },
  { name: "Kanal D", url: "https://www.youtube.com/feeds/videos.xml?user=KanalD", category: "Eğlence" },
];

const NEWS_FEEDS = [
  "https://news.google.com/rss?hl=tr&gl=TR&ceid=TR:tr",
  "https://www.trthaber.com/sondakika_articles.rss",
];
const CACHE_MS = 2 * 60 * 1000;
let memoryCache: { at: number; payload: unknown } | null = null;

function decodeXml(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .trim();
}

function textBetween(source: string, tag: string) {
  const match = source.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return decodeXml(match?.[1] ?? "");
}

function attr(source: string, tag: string, name: string) {
  const match = source.match(new RegExp(`<${tag}[^>]*\\s${name}=["']([^"']+)["'][^>]*>`, "i"));
  return decodeXml(match?.[1] ?? "");
}

function stripHtml(value: string) {
  return decodeXml(value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).slice(0, 320);
}

function categoryFor(title: string, fallback = "Gündem") {
  const t = title.toLocaleLowerCase("tr-TR");
  if (/futbol|maç|spor|transfer|galatasaray|fenerbahçe|beşiktaş/.test(t)) return "Spor";
  if (/teknoloji|yapay zek|telefon|otomobil|uzay|bilim/.test(t)) return "Teknoloji";
  if (/dolar|euro|altın|borsa|ekonomi|faiz|enflasyon/.test(t)) return "Ekonomi";
  if (/müzik|şarkı|konser|klip/.test(t)) return "Müzik";
  if (/sinema|dizi|yarışma|komedi|eğlence/.test(t)) return "Eğlence";
  if (/dünya|abd|avrupa|rusya|ukrayna|iran|israil/.test(t)) return "Dünya";
  return fallback;
}

function tagsFor(title: string) {
  return title
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 4)
    .slice(0, 5);
}

function calculateViralScore(views: number | null, publishedAt: string) {
  if (views === null) return null;
  const ageHours = Math.max(0.25, (Date.now() - new Date(publishedAt).getTime()) / 3_600_000);
  const velocity = views / ageHours;
  const viewPart = Math.min(55, Math.log10(Math.max(views, 1)) * 11);
  const velocityPart = Math.min(35, Math.log10(Math.max(velocity, 1)) * 9);
  const freshness = Math.max(0, 10 - ageHours / 3);
  return Math.max(0, Math.min(100, Math.round(viewPart + velocityPart + freshness)));
}

async function readYouTubePopular(force = false): Promise<VideoItem[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return [];
  const params = new URLSearchParams({ part: "snippet,statistics", chart: "mostPopular", regionCode: "TR", maxResults: "50", key: apiKey });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params}`, { cache: force ? "no-store" : "default" });
  if (!response.ok) throw new Error(`YouTube Data API ${response.status}`);
  const data = await response.json() as { items?: Array<{ id: string; snippet: { title: string; channelTitle: string; publishedAt: string; tags?: string[]; thumbnails?: Record<string, { url: string }> }; statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } }> };
  return (data.items ?? []).map((item) => {
    const views = item.statistics?.viewCount ? Number(item.statistics.viewCount) : null;
    const likes = item.statistics?.likeCount ? Number(item.statistics.likeCount) : null;
    const comments = item.statistics?.commentCount ? Number(item.statistics.commentCount) : null;
    return {
      id: item.id, platform: "youtube", title: item.snippet.title, creator: item.snippet.channelTitle,
      creatorAvatar: null, thumbnail: item.snippet.thumbnails?.maxres?.url || item.snippet.thumbnails?.high?.url || `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
      originalUrl: `https://www.youtube.com/watch?v=${item.id}`, embedUrl: `https://www.youtube-nocookie.com/embed/${item.id}?autoplay=1&rel=0`,
      views: Number.isFinite(views) ? views : null, likes: Number.isFinite(likes) ? likes : null, comments: Number.isFinite(comments) ? comments : null, shares: null,
      publishedAt: item.snippet.publishedAt, category: categoryFor(item.snippet.title), region: "TR", tags: item.snippet.tags?.slice(0, 8) || tagsFor(item.snippet.title),
      viralScore: calculateViralScore(Number.isFinite(views) ? views : null, item.snippet.publishedAt), embedAllowed: true, source: "YouTube Data API · Türkiye Popüler",
    };
  });
}

async function fetchText(url: string, force = false) {
  const options: RequestInit & { cf?: { cacheTtl: number; cacheEverything: boolean } } = {
    headers: { "user-agent": "ViralGundem/1.0 (+public RSS reader)" },
  };
  if (force) options.cache = "no-store";
  else options.cf = { cacheTtl: 600, cacheEverything: true };
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.text();
}

async function readYouTubeFeed(feed: (typeof YOUTUBE_FEEDS)[number], force = false) {
  const xml = await fetchText(feed.url, force);
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  return entries.map((entry): VideoItem | null => {
    const id = textBetween(entry, "yt:videoId");
    const title = textBetween(entry, "title");
    const creator = textBetween(entry, "name") || feed.name;
    const publishedAt = textBetween(entry, "published");
    const rawViews = attr(entry, "media:statistics", "views");
    const views = rawViews ? Number(rawViews) : null;
    if (!id || !title || !publishedAt) return null;
    return {
      id,
      platform: "youtube",
      title,
      creator,
      creatorAvatar: null,
      thumbnail: attr(entry, "media:thumbnail", "url") || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      originalUrl: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      views: Number.isFinite(views) ? views : null,
      likes: null,
      comments: null,
      shares: null,
      publishedAt,
      category: ["Spor", "Teknoloji", "Müzik", "Mizah", "Eğlence"].includes(feed.category) ? feed.category : categoryFor(title, feed.category),
      region: "TR",
      tags: tagsFor(title),
      viralScore: calculateViralScore(Number.isFinite(views) ? views : null, publishedAt),
      embedAllowed: true,
      source: `YouTube RSS · ${feed.name}`,
    };
  }).filter((item): item is VideoItem => item !== null);
}

async function readNews(force = false) {
  let entries: string[] = [];
  for (const url of NEWS_FEEDS) {
    try {
      const xml = await fetchText(url, force);
      entries = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/g) ?? [];
      if (entries.length) break;
    } catch { /* Bir kaynak erişilemezse izinli yedek RSS ile devam et. */ }
  }
  if (!entries.length) throw new Error("Haber RSS kaynaklarına erişilemedi");
  return entries.slice(0, 14).map((entry, index): NewsItem => {
    const fullTitle = textBetween(entry, "title");
    const parts = fullTitle.split(" - ");
    const source = textBetween(entry, "source") || parts.at(-1) || "Google Haberler";
    const title = parts.length > 1 ? parts.slice(0, -1).join(" - ") : fullTitle;
    const publishedAt = textBetween(entry, "pubDate");
    return {
      id: `news-${index}-${publishedAt}`,
      title,
      summary: stripHtml(textBetween(entry, "description")) || "Kaynak özetine ulaşmak için haberi açın.",
      url: textBetween(entry, "link"),
      source,
      publishedAt: new Date(publishedAt).toISOString(),
      category: categoryFor(title),
      importance: index < 2 ? "ÇOK ÖNEMLİ" : index < 7 ? "ÖNEMLİ" : "TAKİP EDİLİYOR",
    };
  }).filter((item) => item.title && item.url);
}

function buildTrends(videos: VideoItem[]) {
  const ignored = new Set(["haber", "sonra", "türkiye", "dakika", "büyük", "canlı", "ntv", "trt", "türk"]);
  const counts = new Map<string, number>();
  videos.flatMap((video) => video.tags).forEach((tag) => {
    const key = tag.toLocaleLowerCase("tr-TR");
    if (!ignored.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([topic, count], index) => ({ rank: index + 1, topic, count, direction: index < 4 ? "up" : "same" }));
}

export async function GET(request: Request) {
  const force = new URL(request.url).searchParams.has("refresh");
  if (!force && memoryCache && Date.now() - memoryCache.at < CACHE_MS) {
    return Response.json(memoryCache.payload, { headers: { "x-viral-cache": "HIT", "cache-control": "public, max-age=120" } });
  }

  const [popularResult, results] = await Promise.all([
    Promise.allSettled([readYouTubePopular(force)]).then((items) => items[0]),
    Promise.allSettled([...YOUTUBE_FEEDS.map((feed) => readYouTubeFeed(feed, force)), readNews(force)]),
  ]);

  const popularVideos = popularResult.status === "fulfilled" ? popularResult.value : [];
  const rssVideos = results
    .slice(0, YOUTUBE_FEEDS.length)
    .flatMap((result) => result.status === "fulfilled" ? result.value as VideoItem[] : []);
  // Resmî YouTube popüler listesi varsa yalnızca onu göster. RSS kanalları,
  // anahtar tanımlı olmadığı veya API geçici olarak yanıt vermediği zaman yedektir.
  const videos = (popularVideos.length ? popularVideos : rssVideos)
    .filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index)
    .sort((a, b) => (b.views ?? -1) - (a.views ?? -1));

  const newsResult = results.at(-1);
  const news = newsResult?.status === "fulfilled" ? newsResult.value as NewsItem[] : [];
  const statuses = popularVideos.length
    ? [{ service: "YouTube Türkiye Popüler", platform: "youtube" as const, ok: true, count: popularVideos.length }]
    : YOUTUBE_FEEDS.map((feed, index) => ({
        service: `${feed.name} · yedek`,
        platform: "youtube" as const,
        ok: results[index].status === "fulfilled",
        count: results[index].status === "fulfilled" ? (results[index] as PromiseFulfilledResult<VideoItem[]>).value.length : 0,
      }));
  statuses.push(
    { service: "X public discovery", platform: "x", ok: false, count: 0 },
    { service: "TikTok public discovery", platform: "tiktok", ok: false, count: 0 },
  );

  const payload = {
    generatedAt: new Date().toISOString(),
    videos,
    discoveryMode: popularVideos.length ? "youtube-most-popular" : "rss-fallback",
    news,
    trends: buildTrends(videos),
    statuses,
    limitations: {
      x: "X, API anahtarı olmadan güvenilir bir genel trend/video akışı sunmuyor. Orijinal bağlantılar bulunduğunda embed desteği hazırdır.",
      tiktok: "TikTok, API anahtarı olmadan güvenilir bir genel trend/video akışı sunmuyor. Resmî oEmbed bağlantıları için oynatıcı desteği hazırdır.",
    },
  };
  memoryCache = { at: Date.now(), payload };
  return Response.json(payload, { headers: { "cache-control": force ? "no-store" : "public, max-age=30, s-maxage=120, stale-while-revalidate=60", "x-viral-cache": force ? "FORCED" : "MISS" } });
}
