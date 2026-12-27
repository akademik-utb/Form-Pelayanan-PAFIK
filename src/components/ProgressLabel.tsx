import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { ProgressStatus } from '../types/service';

interface ProgressLabelProps {
  status: ProgressStatus;
}

const STYLE_MAP: Record<
  ProgressStatus,
  { text: string; Icon: typeof Clock }
> = {
  Menunggu: { text: 'text-slate-700', Icon: Clock },
  Diproses: { text: 'text-amber-700', Icon: RefreshCw },
  Selesai: { text: 'text-emerald-700', Icon: CheckCircle2 },
  Dibatalkan: { text: 'text-red-700', Icon: XCircle },
};

/**
 * Clean unboxed status indicator pairing icon + explicit text label (no hue-only signaling, no pill clutter).
 */
export function ProgressLabel({ status }: ProgressLabelProps) {
  const { text, Icon } = STYLE_MAP[status] ?? STYLE_MAP.Menunggu;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}
