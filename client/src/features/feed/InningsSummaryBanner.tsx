import { Sparkles } from 'lucide-react';
import type { InningsSummary } from '@krikbuzz/shared';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';

interface InningsSummaryBannerProps {
  summaries: InningsSummary[];
}

export function InningsSummaryBanner({ summaries }: InningsSummaryBannerProps) {
  if (summaries.length === 0) return null;

  return (
    <div className="space-y-3">
      {summaries.map((summary) => (
        <Card
          key={summary.innings}
          className="p-4 border border-meat-brown/30 bg-gradient-to-br from-moss/35 to-harbor"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-meat-brown" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-ivory">
                Innings {summary.innings} AI Highlights
              </h3>
            </div>
            <Badge tone="gold">3 Key Moments</Badge>
          </div>
          <ul className="space-y-1.5">
            {summary.highlights.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs text-ivory/90 leading-relaxed"
              >
                <span className="font-mono text-meat-brown font-bold">0{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
