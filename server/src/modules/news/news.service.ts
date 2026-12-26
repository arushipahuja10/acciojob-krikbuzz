export interface CricketNewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt?: string;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
let cachedNews: { items: CricketNewsItem[]; fetchedAt: number } | null = null;

const FALLBACK_NEWS: CricketNewsItem[] = [
  {
    id: 'fb-1',
    title: 'Latest International & Domestic Cricket Scores and Fixtures',
    url: 'https://www.espncricinfo.com/live-cricket-score',
    source: 'ESPNcricinfo',
  },
  {
    id: 'fb-2',
    title: 'Indian Cricket Team Schedule, Squads & Official Updates',
    url: 'https://www.bcci.tv/international/men/fixtures',
    source: 'BCCI',
  },
  {
    id: 'fb-3',
    title: 'ICC Cricket World Rankings, News & Video Highlights',
    url: 'https://www.icc-cricket.com/news',
    source: 'ICC',
  },
  {
    id: 'fb-4',
    title: 'BBC Sport Cricket — Match Reports & Analysis',
    url: 'https://www.bbc.com/sport/cricket',
    source: 'BBC Sport',
  },
];

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(xml: string, source: string): CricketNewsItem[] {
  const items: CricketNewsItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (let i = 0; i < itemMatches.length && items.length < 12; i++) {
    const block = itemMatches[i];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const pubMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const url = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
    if (!title || !url || !url.startsWith('http')) continue;

    items.push({
      id: `${source}-${i}`,
      title,
      url,
      source,
      publishedAt: pubMatch ? pubMatch[1].trim() : undefined,
    });
  }
  return items;
}

async function fetchRssFeed(url: string, source: string): Promise<CricketNewsItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'KrikbuzzLive/1.0' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssItems(xml, source);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getCricketNews(): Promise<CricketNewsItem[]> {
  if (cachedNews && Date.now() - cachedNews.fetchedAt < CACHE_TTL_MS) {
    return cachedNews.items;
  }

  const feeds = await Promise.all([
    fetchRssFeed('https://www.espncricinfo.com/rss/content/story/feeds/0.xml', 'ESPNcricinfo'),
    fetchRssFeed('https://feeds.bbci.co.uk/sport/cricket/rss.xml', 'BBC Cricket'),
  ]);

  const combined = [...feeds[0].slice(0, 7), ...feeds[1].slice(0, 5)];
  const items = combined.length > 0 ? combined : FALLBACK_NEWS;

  cachedNews = { items, fetchedAt: Date.now() };
  return items;
}
