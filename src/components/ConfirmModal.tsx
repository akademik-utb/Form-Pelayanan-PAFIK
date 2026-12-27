import { useState, useEffect } from 'react';
import { AlertTriangle, ArrowRight, Loader2, X } from 'lucide-react';
import { ConfirmDialogState } from '../types/service';

interface ConfirmModalProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export function ConfirmModal({ dialog, onClose }: ConfirmModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!dialog) {
      setIsSubmitting(false);
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dialog, isSubmitting, onClose]);

  if (!dialog) return null;

  const isDanger = dialog.variant === 'danger';

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await dialog.onConfirm();
      onClose();
    } catch {
      // Parent handles error toast/banner; keep modal closed or let user retry
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isDanger ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'
              }`}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="confirm-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {dialog.title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {dialog.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {(dialog.details && dialog.details.length > 0) || dialog.warningNote ? (
          <div className="space-y-4 px-6 py-4">
            {dialog.details && dialog.details.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/70">
                {dialog.details.map((item) => (
                  <div
                    key={item.label}
                    className="grid grid-cols-[130px_1fr] gap-3 px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-500">{item.label}</span>
                    <div className="min-w-0 text-slate-900">
                      {item.before !== undefined && item.before !== item.after ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-500 line-through decoration-slate-400">
                            {item.before || 'Kosong'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="font-medium text-slate-900">
                            {item.after || 'Kosong'}
                          </span>
                        </div>
                      ) : (
                        <span className="break-words">{item.after || '—'}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {dialog.warningNote && (
              <p
                className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                  isDanger
                    ? 'bg-red-50 text-red-800 border border-red-100'
                    : 'bg-amber-50 text-amber-900 border border-amber-100'
                }`}
              >
                {dialog.warningNote}
              </p>
            )}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 ${
              isDanger
                ? 'bg-red-700 hover:bg-red-800 focus-visible:outline-red-700'
                : 'bg-blue-700 hover:bg-blue-800 focus-visible:outline-blue-700'
            }`}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
