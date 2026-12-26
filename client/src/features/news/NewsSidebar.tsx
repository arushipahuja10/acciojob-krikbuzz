import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Newspaper, RefreshCw } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';

interface CricketNewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt?: string;
}

interface NewsSidebarProps {
  open: boolean;
  onToggle: () => void;
}

export function NewsSidebar({ open, onToggle }: NewsSidebarProps) {
  const [items, setItems] = useState<CricketNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNews = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch('/api/news');
      if (res.ok) {
        const data = (await res.json()) as { items?: CricketNewsItem[] };
        setItems(data.items ?? []);
      }
    } catch {
      // keep existing items if offline
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNews(false);
  }, [fetchNews]);

  if (!open) {
    return (
      <aside aria-label="Cricket news collapsed" className="w-full lg:w-11 shrink-0 flex">
        {/* Clicking anywhere on the collapsed bar opens the section */}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded="false"
          aria-label="Open cricket news sidebar"
          className="w-full lg:h-full bg-[#eef2f7] dark:bg-[#08222e] border border-[var(--border-hairline)] border-l-[3px] border-l-crimson rounded-lg shadow-card flex lg:flex-col items-center justify-center gap-2.5 px-4 py-2.5 lg:px-0 lg:py-4 text-ink-secondary hover:bg-[#e5ebf3] dark:hover:bg-[#0f3141] hover:text-ink-primary transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4 text-crimson dark:text-meat-brown shrink-0 hidden lg:block" aria-hidden="true" />
          <Newspaper className="h-4 w-4 text-crimson dark:text-meat-brown shrink-0" aria-hidden="true" />
          <span className="font-bold text-xs tracking-[0.22em] uppercase lg:[writing-mode:vertical-rl] lg:rotate-180">
            News
          </span>
        </button>
      </aside>
    );
  }

  return (
    <aside aria-label="Cricket news" className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col">
      <Card className="overflow-hidden flex-1 flex flex-col bg-[#f7f9fc] dark:bg-[#092430] border-t-[3px] border-t-crimson">
        <div className="px-4 py-2.5 bg-[#edf2f7] dark:bg-[#0e2e3d] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Newspaper className="h-3.5 w-3.5 text-crimson dark:text-meat-brown" aria-hidden="true" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Cricket News
            </h2>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fetchNews(true)}
              disabled={refreshing}
              aria-label="Refresh cricket news"
              title="Refresh headlines"
              className="rounded p-1 text-ink-muted hover:bg-surface-2 hover:text-ink-primary transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onToggle}
              aria-expanded="true"
              aria-label="Collapse cricket news sidebar"
              title="Collapse news"
              className="rounded p-1 text-ink-muted hover:bg-surface-2 hover:text-ink-primary transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading && items.length === 0 ? (
            <div className="p-4 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-4/5" />
            </div>
          ) : items.length === 0 ? (
            <p className="p-4 text-xs text-ink-muted text-center">
              No headlines available right now.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {items.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block px-4 py-3 hover:bg-inset transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-ink-primary group-hover:text-moss dark:group-hover:text-shamrock leading-snug">
                        {item.title}
                      </p>
                      <ExternalLink
                        className="h-3.5 w-3.5 text-ink-muted group-hover:text-shamrock shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    </div>
                    <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {item.source}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </aside>
  );
}
