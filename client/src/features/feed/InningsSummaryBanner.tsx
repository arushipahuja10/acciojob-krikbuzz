import type { InningsSummary } from '@krikbuzz/shared';
import { Card } from '../../components/ui/Card';

interface InningsSummaryBannerProps {
  summaries: InningsSummary[];
}

export function InningsSummaryBanner({ summaries }: InningsSummaryBannerProps) {
  if (summaries.length === 0) return null;

  return (
    <div className="space-y-3">
      {summaries.map((summary) => (
        <Card key={summary.innings} className="overflow-hidden">
          <div className="bg-moss text-white px-4 py-2 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Innings {summary.innings} Highlights
            </h3>
          </div>
          <ul className="p-4 space-y-1.5">
            {summary.highlights.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-ink-primary leading-relaxed">
                <span className="font-mono font-bold text-shamrock">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
