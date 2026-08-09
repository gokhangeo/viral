"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Platform = "youtube" | "x" | "tiktok";
type Video = {
  id: string; platform: Platform; title: string; creator: string; thumbnail: string;
  originalUrl: string; embedUrl: string | null; views: number | null; likes: number | null;
  comments: number | null; shares: number | null; publishedAt: string; category: string;
  region: string; tags: string[]; viralScore: number | null; embedAllowed: boolean; source: string;
};
type News = { id: string; title: string; summary: string; url: string; source: string; publishedAt: string; category: string; importance: string };
type Trend = { rank: number; topic: string; count: number; direction: "up" | "down" | "same" };
type Status = { service: string; platform: Platform; ok: boolean; count: number };
type Feed = { generatedAt: string; videos: Video[]; news: News[]; trends: Trend[]; statuses: Status[]; limitations: Record<string, string>; discoveryMode?: "youtube-most-popular" | "rss-fallback" };

const CATEGORIES = ["Tümü", "Spor", "Gündem", "Ekonomi", "Teknoloji", "Müzik", "Mizah", "Eğlence", "Dünya", "Türkiye", "Yerel"];
const INTERESTS = ["Fenerbahçe", "Futbol", "Mersin", "Teknoloji", "Yapay Zekâ", "Ekonomi", "Otomobil", "Siyaset", "Dünya"];
const PAGE_SIZE = 12;

function useStoredList(key: string) {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem(key) || "[]")); } catch { setItems([]); } }, [key]);
  const toggle = useCallback((id: string) => setItems((current) => {
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    localStorage.setItem(key, JSON.stringify(next)); return next;
  }), [key]);
  return [items, toggle, setItems] as const;
}

function formatNumber(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "Mevcut değil";
  return new Intl.NumberFormat("tr-TR", { notation: value > 999 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
}

function timeAgo(value: string) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `${seconds} sn önce`;
  const minutes = Math.floor(seconds / 60); if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60); if (hours < 24) return `${hours} sa önce`;
  return `${Math.floor(hours / 24)} gün önce`;
}

function viralLabel(score: number | null) {
  if (score === null) return { text: "SKOR YOK", className: "neutral" };
  if (score >= 90) return { text: "ÇOK VİRAL", className: "hot" };
  if (score >= 75) return { text: "HIZLA YÜKSELİYOR", className: "rising" };
  if (score >= 60) return { text: "TREND", className: "trend" };
  return { text: "YÜKSELİYOR", className: "up" };
}

function VideoCard({ video, rank, favorite, queued, onPlay, onFavorite, onQueue }: {
  video: Video; rank?: number; favorite: boolean; queued: boolean; onPlay: () => void; onFavorite: () => void; onQueue: () => void;
}) {
  const label = viralLabel(video.viralScore);
  return <article className={`video-card ${rank ? "ranked" : ""}`}>
    <div className="thumb-wrap">
      <img src={video.thumbnail} alt="" loading="lazy" decoding="async" />
      {rank && <span className={`rank rank-${rank}`}>{rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : ""} #{rank}</span>}
      <span className="platform youtube" aria-label="YouTube">▶</span>
      <button className="play" onClick={onPlay} aria-label={`${video.title} videosunu izle`}><span>▶</span> İzle</button>
      <span className={`viral-pill ${label.className}`}>🔥 {label.text}</span>
    </div>
    <div className="card-body">
      <div className="source-line"><span>{video.category}</span><span>•</span><span>{timeAgo(video.publishedAt)}</span></div>
      <h3>{video.title}</h3>
      <div className="creator"><span className="avatar">{video.creator.slice(0, 1)}</span><div><strong>{video.creator}</strong><small>Kaynak: {video.source}</small></div></div>
      <div className="metrics" aria-label="Video istatistikleri">
        <span title="İzlenme">◉ {formatNumber(video.views)}</span>
        <span title="Beğeni">♡ {formatNumber(video.likes)}</span>
        <span title="Viral skor" className="score">{video.viralScore === null ? "Skor yok" : `${video.viralScore}/100`}</span>
      </div>
      <div className="card-actions">
        <button className={favorite ? "active" : ""} onClick={onFavorite} aria-label="Favoriye ekle">{favorite ? "♥" : "♡"}</button>
        <button className={queued ? "active" : ""} onClick={onQueue} aria-label="Daha sonra izle">{queued ? "▣" : "▢"}</button>
        <a href={video.originalUrl} target="_blank" rel="noreferrer">Platformda Aç ↗</a>
      </div>
    </div>
  </article>;
}

function Player({ video, onClose, onPrev, onNext, favorite, onFavorite }: {
  video: Video; onClose: () => void; onPrev: () => void; onNext: () => void; favorite: boolean; onFavorite: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); if (event.key === "ArrowLeft") onPrev(); if (event.key === "ArrowRight") onNext(); };
    document.body.style.overflow = "hidden"; document.addEventListener("keydown", key);
    return () => { document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
  }, [onClose, onNext, onPrev]);
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()} role="presentation">
    <section className="player-modal" role="dialog" aria-modal="true" aria-labelledby="player-title">
      <button ref={closeRef} className="modal-close" onClick={onClose} aria-label="Oynatıcıyı kapat">×</button>
      <div className="player-frame">
        {video.embedAllowed && video.embedUrl ? <iframe key={video.id} src={video.embedUrl} title={video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : <div className="embed-fallback"><span>🎬</span><p>Bu video uygulama içerisinde oynatılamıyor.</p><a href={video.originalUrl} target="_blank" rel="noreferrer">Platformda İzle ↗</a></div>}
      </div>
      <div className="player-info">
        <div><span className="eyebrow">YOUTUBE · {video.category}</span><h2 id="player-title">{video.title}</h2><p>{video.creator} · {timeAgo(video.publishedAt)} · {formatNumber(video.views)} izlenme</p></div>
        <div className="player-buttons"><button onClick={onPrev}>← Önceki</button><button className={favorite ? "active" : ""} onClick={onFavorite}>{favorite ? "♥ Favoride" : "♡ Favori"}</button><button onClick={() => navigator.share ? navigator.share({ title: video.title, url: video.originalUrl }) : navigator.clipboard.writeText(video.originalUrl)}>Paylaş</button><a href={video.originalUrl} target="_blank" rel="noreferrer">Platformda Aç ↗</a><button onClick={onNext}>Sonraki →</button></div>
      </div>
    </section>
  </div>;
}

function Skeletons() { return <div className="video-grid">{Array.from({ length: 6 }).map((_, index) => <div className="skeleton-card" key={index}><div className="sk sk-thumb"/><div className="sk sk-line wide"/><div className="sk sk-line"/><div className="sk sk-line short"/></div>)}</div>; }

export default function Home() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [platforms, setPlatforms] = useState<Platform[]>(["youtube"]);
  const [category, setCategory] = useState("Tümü");
  const [time, setTime] = useState("Güncel Liste");
  const [sort, setSort] = useState("views");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [active, setActive] = useState<Video | null>(null);
  const [view, setView] = useState<"home" | "flow" | "favorites" | "news">("home");
  const [toast, setToast] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [interests, toggleInterest] = useStoredList("viral_interests");
  const [favorites, toggleFavorite] = useStoredList("viral_favorites");
  const [watchLater, toggleWatchLater] = useStoredList("viral_watch_later");
  const [, , setHistory] = useStoredList("viral_history");
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async (manual = false, notify = manual) => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/feed${manual ? `?refresh=${Date.now()}` : ""}`, { cache: manual ? "no-store" : "default" });
      if (!response.ok) throw new Error(`Sunucu ${response.status} yanıtı verdi`);
      const next: Feed = await response.json();
      setFeed((current) => {
        if (notify) {
          const newCount = current ? next.videos.filter((video) => !current.videos.some((old) => old.id === video.id)).length : next.videos.length;
          setToast(newCount ? `${newCount} yeni video bulundu` : `Akış güncel · ${next.videos.length} video kontrol edildi`);
        }
        return next;
      });
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Veri bağlantısı kurulamadı"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(true, false); navigator.serviceWorker?.register("/service-worker.js").catch(() => undefined); }, [load]);
  useEffect(() => {
    const saved = localStorage.getItem("viral_theme");
    const next = saved === "light" ? "light" : "dark";
    setTheme(next); document.documentElement.dataset.theme = next;
  }, []);
  useEffect(() => { const timer = window.setInterval(() => load(true), 2 * 60 * 1000); return () => clearInterval(timer); }, [load]);
  useEffect(() => { const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible((count) => count + PAGE_SIZE), { rootMargin: "400px" }); if (sentinel.current) observer.observe(sentinel.current); return () => observer.disconnect(); }, []);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 3200); return () => clearTimeout(timer); }, [toast]);

  const filtered = useMemo(() => {
    if (!feed) return [];
    const now = Date.now();
    const hours = time === "Son 1 Saat" ? 1 : time === "Son 6 Saat" ? 6 : time === "Son 24 Saat" ? 24 : time === "Bu Hafta" ? 168 : Number.POSITIVE_INFINITY;
    const needle = search.toLocaleLowerCase("tr-TR");
    let result = feed.videos.filter((video) => platforms.includes(video.platform) && (category === "Tümü" || video.category === category) && now - new Date(video.publishedAt).getTime() <= hours * 3_600_000 && (!needle || `${video.title} ${video.creator} ${video.tags.join(" ")}`.toLocaleLowerCase("tr-TR").includes(needle)));
    if (view === "favorites") result = result.filter((video) => favorites.includes(video.id));
    result = [...result].sort((a, b) => sort === "views" ? (b.views ?? -1) - (a.views ?? -1) : sort === "new" ? +new Date(b.publishedAt) - +new Date(a.publishedAt) : (b.viralScore ?? -1) - (a.viralScore ?? -1));
    return result;
  }, [category, favorites, feed, platforms, search, sort, time, view]);

  const top = useMemo(() => (feed?.videos ?? []).slice().sort((a, b) => (b.views ?? -1) - (a.views ?? -1)).slice(0, 10), [feed]);
  const play = (video: Video) => { setActive(video); setHistory((current: string[]) => { const next = [video.id, ...current.filter((id) => id !== video.id)].slice(0, 50); localStorage.setItem("viral_history", JSON.stringify(next)); return next; }); };
  const navigatePlayer = (delta: number) => { if (!active || !filtered.length) return; const index = filtered.findIndex((video) => video.id === active.id); setActive(filtered[(index + delta + filtered.length) % filtered.length]); };
  const submitSearch = (event: React.FormEvent) => { event.preventDefault(); const next = query.trim(); setSearch(next); setCategory("Tümü"); setPlatforms(["youtube"]); setTime("Güncel Liste"); setVisible(PAGE_SIZE); setView("home"); };
  const resetDiscovery = () => { setSearch(""); setQuery(""); setCategory("Tümü"); setPlatforms(["youtube"]); setTime("Güncel Liste"); setSort("views"); setVisible(PAGE_SIZE); };
  const openView = (next: typeof view) => { if (next !== "favorites") resetDiscovery(); else { setSearch(""); setQuery(""); setCategory("Tümü"); } setView(next); };
  const selectCategory = (next: string) => { setCategory(next); setSearch(""); setQuery(""); setPlatforms(["youtube"]); setTime("Güncel Liste"); setVisible(PAGE_SIZE); setView("home"); };
  const selectFlowCategory = (next: string) => { setCategory(next); setSearch(""); setQuery(""); setPlatforms(["youtube"]); setTime("Güncel Liste"); setVisible(PAGE_SIZE); };
  const platformAvailable = (platform: Platform) => platform === "youtube" || Boolean(feed?.statuses.some((status) => status.platform === platform && status.ok && status.count > 0));
  const togglePlatform = (platform: Platform) => {
    if (!platformAvailable(platform)) { setToast(`${platform === "x" ? "X" : "TikTok"} akışı resmî erişim olmadığı için şu an kısıtlı`); return; }
    setPlatforms((current) => current.includes(platform) ? current.length === 1 ? current : current.filter((item) => item !== platform) : [...current, platform]);
  };
  const categoryCount = (item: string) => feed?.videos.filter((video) => item === "Tümü" || video.category === item).length ?? 0;
  const toggleTheme = () => setTheme((current) => {
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next; localStorage.setItem("viral_theme", next); return next;
  });

  return <main>
    <header className="topbar">
      <a className="brand" href="#top" onClick={() => openView("home")}><span className="brand-mark">V</span><span><b>VİRAL</b><small>Günün Sosyal Medya Gündemi</small></span></a>
      <form className="search" onSubmit={submitSearch}><button type="submit" className="search-submit" aria-label="Aramayı çalıştır">⌕</button><input value={query} onInput={(e) => setQuery(e.currentTarget.value)} onChange={(e) => setQuery(e.target.value)} placeholder="Gündemde ne var?" aria-label="Video ve gündem ara"/><kbd>ENTER</kbd></form>
      <div className="header-actions"><span className="live"><i/> CANLI</span><span className="updated">Son güncelleme <b>{feed ? new Date(feed.generatedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "—"}</b></span><button className="theme-toggle" onClick={toggleTheme} aria-label={theme === "dark" ? "Aydınlık temaya geç" : "Karanlık temaya geç"}>{theme === "dark" ? "☀" : "☾"}<span>{theme === "dark" ? "Aydınlık" : "Karanlık"}</span></button><button className={`refresh ${loading ? "spinning" : ""}`} onClick={() => load(true)} disabled={loading}><i>↻</i> <span>{loading ? "Yenileniyor" : "Şimdi Yenile"}</span></button></div>
    </header>

    <div className="app-shell" id="top">
      <aside className="left-rail">
        <div className="rail-orbit"><span>V</span><div><b>Keşif Merkezi</b><small>CANLI VERİ AKIŞI</small></div><i/></div>
        <nav aria-label="Ana navigasyon">
          <button className={view === "home" ? "active" : ""} onClick={() => openView("home")}><span>⌂</span><b>Ana Sayfa<small>Günün en viralleri</small></b></button>
          <button className={view === "flow" ? "active" : ""} onClick={() => openView("flow")}><span>ϟ</span><b>Dikey Keşif<small>Kaydır, izle, keşfet</small></b></button>
          <button className={view === "favorites" ? "active" : ""} onClick={() => openView("favorites")}><span>☆</span><b>Favorilerim<small>Kaydettiğin videolar</small></b><em>{favorites.length}</em></button>
          <button className={view === "news" ? "active" : ""} onClick={() => openView("news")}><span>▤</span><b>Gündem<small>Son dakika gelişmeleri</small></b></button>
        </nav>
        <section className="rail-section"><h3>PLATFORMLAR <span>CANLI</span></h3>{(["youtube", "x", "tiktok"] as Platform[]).map((item) => <button key={item} className={`platform-row ${item} ${platforms.includes(item) ? "active" : ""} ${!platformAvailable(item) ? "limited" : ""}`} onClick={() => togglePlatform(item)}><i>{item === "youtube" ? "▶" : item === "x" ? "𝕏" : "♪"}</i><b>{item === "youtube" ? "YouTube" : item === "x" ? "X" : "TikTok"}<small>{platformAvailable(item) ? `${feed?.videos.filter((video) => video.platform === item).length ?? 0} içerik` : "Erişim kısıtlı"}</small></b><span>{platformAvailable(item) ? platforms.includes(item) ? "✓" : "+" : "⌁"}</span></button>)}</section>
        <section className="rail-section categories"><h3>KATEGORİLER <span>KEŞFET</span></h3>{CATEGORIES.filter((item) => item === "Tümü" || categoryCount(item) > 0).slice(0, 8).map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => selectCategory(item)}><span>{item === "Tümü" ? "🔥" : item === "Spor" ? "⚽" : item === "Teknoloji" ? "⌘" : item === "Müzik" ? "♫" : "•"}</span><b>{item}</b><em>{categoryCount(item)}</em></button>)}</section>
        <div className="country"><span>🇹🇷</span><div><small>VARSAYILAN BÖLGE</small><b>Türkiye</b></div><button aria-label="Bölgeyi değiştir">⌄</button></div>
      </aside>

      <section className="content view-enter" key={view}>
        {view === "news" ? <>
          <div className="section-heading"><div><span className="eyebrow">CANLI HABER AKIŞI</span><h1>Günün önemli gelişmeleri</h1></div><p>Kaynak özetleri · Türkiye ve dünya</p></div>
          <div className="news-list">{feed?.news.map((item) => <article className="news-wide" key={item.id}><span className={`importance ${item.importance === "ÇOK ÖNEMLİ" ? "urgent" : ""}`}>● {item.importance}</span><h2>{item.title}</h2><p>{item.summary}</p><footer><span>{item.category} · {timeAgo(item.publishedAt)}</span><a href={item.url} target="_blank" rel="noreferrer">{item.source} ↗</a></footer></article>)}</div>
        </> : view === "flow" ? <>
          <div className="section-heading flow-heading"><div><span className="eyebrow">DİKEY KEŞİF</span><h1>🔥 Akış</h1></div><p>Kaydır · Videoyu doğrudan oynat</p></div>
          <div className="flow-categories" aria-label="Akış kategorileri">{CATEGORIES.filter((item) => item === "Tümü" || categoryCount(item) > 0).map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => selectFlowCategory(item)}>{item === "Tümü" ? "Karışık" : item}</button>)}</div>
          {filtered.length ? <div className="vertical-flow">{filtered.slice(0, visible).map((video) => <article key={video.id} className="flow-item"><div className="flow-media">{video.embedAllowed && video.embedUrl ? <iframe loading="lazy" src={`${video.embedUrl}&controls=1&playsinline=1`} title={video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/> : <img src={video.thumbnail} alt=""/>}</div><div className="flow-caption"><span>{viralLabel(video.viralScore).text}</span><h2>{video.title}</h2><p>{video.creator} · {formatNumber(video.views)} izlenme</p><div><button onClick={() => toggleFavorite(video.id)}>{favorites.includes(video.id) ? "♥" : "♡"}</button><button onClick={() => navigator.share ? navigator.share({ title: video.title, url: video.originalUrl }) : navigator.clipboard.writeText(video.originalUrl)}>↗</button><a href={video.originalUrl} target="_blank" rel="noreferrer">YouTube</a></div></div></article>)}</div> : <div className="empty"><span>ϟ</span><h3>Akış hazır, içerik bekleniyor</h3><p>Filtreleri sıfırlayıp tüm videoları yeniden getir.</p><button onClick={resetDiscovery}>Akışı Yenile</button></div>}
        </> : <>
          <section className="hero-heading"><div><span className="eyebrow"><i/> TÜRKİYE · CANLI YOUTUBE</span><h1>{view === "favorites" ? "Favori videolarım" : <>Şu anda YouTube'da<br/><em>neler yükseliyor?</em></>}</h1><p>{view === "favorites" ? `${favorites.length} kayıtlı video` : "Türkiye popüler listesi izlenme sayısına göre anlık olarak sıralanır."}</p></div><div className="today-stat"><small>GÜNCEL LİSTE</small><strong>{feed?.videos.length ?? "—"}</strong><span>video tarandı</span><div><b>{feed?.discoveryMode === "youtube-most-popular" ? "API" : "YEDEK"}</b> veri modu</div></div></section>

          {view === "home" && <section className="top-ten"><div className="section-title"><div><span className="pulse-dot"/><h2>YOUTUBE TÜRKİYE · EN ÇOK İZLENENLER</h2><small>GÜNCEL</small></div><span>Yatay kaydır →</span></div><div className="top-scroll">{top.map((video, index) => <VideoCard key={video.id} video={video} rank={index + 1} favorite={favorites.includes(video.id)} queued={watchLater.includes(video.id)} onPlay={() => play(video)} onFavorite={() => toggleFavorite(video.id)} onQueue={() => toggleWatchLater(video.id)}/>)}</div></section>}

          <section className="feed-section"><div className="feed-head"><div><span className="eyebrow">KEŞFET</span><h2>{search ? <>“{search}” sonuçları <button className="clear-query" onClick={() => { setSearch(""); setQuery(""); }}>× Temizle</button></> : view === "favorites" ? "Kaydettiklerin" : "Güncel viral videolar"}</h2><p>{filtered.length} video · {feed?.discoveryMode === "youtube-most-popular" ? "YouTube Türkiye Popüler" : "yedek akış"}</p></div><div className="view-switch"><button className="active" title="Kart görünümü">▦</button><button onClick={() => openView("flow")} title="Dikey keşif">▥</button></div></div>
            <div className="filterbar"><div className="platform-pills"><button className="active" onClick={() => setPlatforms(["youtube"])}>Tümü</button><button className={platforms.includes("youtube") ? "active yt" : ""} onClick={() => togglePlatform("youtube")}>▶ YouTube</button><button className="limited" onClick={() => togglePlatform("x")} title="Resmî erişim kısıtlı">𝕏 X <small>YAKINDA</small></button><button className="limited" onClick={() => togglePlatform("tiktok")} title="Resmî erişim kısıtlı">♪ TikTok <small>YAKINDA</small></button></div><select value={time} onChange={(e) => setTime(e.target.value)} aria-label="Zaman filtresi"><option>Güncel Liste</option><option>Son 1 Saat</option><option>Son 6 Saat</option><option>Son 24 Saat</option><option>Bu Hafta</option></select><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sıralama"><option value="views">◉ En Çok İzlenen</option><option value="viral">🔥 En Viral</option><option value="new">◷ En Yeni</option></select></div>
            <div className="category-chips">{CATEGORIES.filter((item) => item === "Tümü" || categoryCount(item) > 0).map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => selectCategory(item)}>{item}<small>{categoryCount(item)}</small></button>)}</div>
            {error && <div className="error-banner"><b>Bağlantı kurulamadı.</b><span>{error}</span><button onClick={() => load(true)}>Tekrar dene</button></div>}
            {loading && !feed ? <Skeletons/> : filtered.length ? <div className="video-grid">{filtered.slice(0, visible).map((video) => <VideoCard key={video.id} video={video} favorite={favorites.includes(video.id)} queued={watchLater.includes(video.id)} onPlay={() => play(video)} onFavorite={() => toggleFavorite(video.id)} onQueue={() => toggleWatchLater(video.id)}/>)}</div> : <div className="empty"><span>⌕</span><h3>Bu filtrelerle video bulunamadı</h3><p>Aramayı ve filtreleri tek dokunuşla temizleyebilirsin.</p><button onClick={resetDiscovery}>Tüm Videoları Göster</button></div>}
            <div ref={sentinel} className="sentinel" aria-hidden="true"/>
          </section>
        </>}
      </section>

      <aside className="right-rail">
        <section className="radar"><div className="aside-head"><div><span className="radar-icon">⌁</span><h2>Gündem Radarı</h2></div><span>CANLI</span></div><p>Şu anda Türkiye ne konuşuyor?</p><div className="trend-list">{feed?.trends.map((trend) => <button className={search === trend.topic ? "active" : ""} key={trend.topic} onClick={() => { setQuery(trend.topic); setSearch(trend.topic); setCategory("Tümü"); setPlatforms(["youtube"]); setTime("Güncel Liste"); setVisible(PAGE_SIZE); setView("home"); }}><b>{trend.rank}</b><span className={trend.direction}>↑</span><strong>{trend.topic}</strong><em>{trend.count} video</em></button>) ?? Array.from({length: 6}).map((_, i) => <div className="sk sk-line" key={i}/>)}</div></section>
        <section className="daily-news"><div className="aside-head"><div><span>▤</span><h2>Önemli Gelişmeler</h2></div><button onClick={() => setView("news")}>Tümü →</button></div>{feed?.news.slice(0, 4).map((item) => <a href={item.url} target="_blank" rel="noreferrer" key={item.id}><span className={`importance ${item.importance === "ÇOK ÖNEMLİ" ? "urgent" : ""}`}>● {item.importance}</span><h3>{item.title}</h3><small>{timeAgo(item.publishedAt)} · {item.source}</small></a>)}</section>
        <section className="source-health"><div className="aside-head"><div><span>◎</span><h2>Kaynak Durumu</h2></div></div>{feed?.statuses.map((status) => <div key={status.service}><span className={status.ok ? "ok" : "warn"}>{status.ok ? "✓" : "!"}</span><strong>{status.service}</strong><em>{status.ok ? `${status.count} içerik` : "Kısıtlı"}</em></div>)}</section>
        <section className="interests"><h2>İlgi alanların</h2><p>Ana akışı kişiselleştir</p><div>{INTERESTS.map((item) => <button className={interests.includes(item) ? "active" : ""} onClick={() => toggleInterest(item)} key={item}>{interests.includes(item) ? "✓ " : "+ "}{item}</button>)}</div></section>
      </aside>
    </div>

    <nav className="mobile-nav"><button className={view === "home" ? "active" : ""} onClick={() => openView("home")}><span>⌂</span>Ana Sayfa</button><button className={view === "flow" ? "active" : ""} onClick={() => openView("flow")}><span>ϟ</span>Akış</button><button onClick={() => document.querySelector<HTMLInputElement>(".search input")?.focus()}><span>⌕</span>Ara</button><button className={view === "favorites" ? "active" : ""} onClick={() => openView("favorites")}><span>☆</span>Favoriler</button><button className={view === "news" ? "active" : ""} onClick={() => openView("news")}><span>▤</span>Gündem</button></nav>
    {toast && <div className="toast" role="status"><span>✓</span>{toast}</div>}
    {active && <Player video={active} onClose={() => setActive(null)} onPrev={() => navigatePlayer(-1)} onNext={() => navigatePlayer(1)} favorite={favorites.includes(active.id)} onFavorite={() => toggleFavorite(active.id)}/>} 
  </main>;
}
