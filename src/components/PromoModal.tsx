import { useState } from 'react';
import { CheckCircle2, Feather, HeartHandshake, Ticket, X } from 'lucide-react';

interface PromoModalProps {
  open: boolean;
  flyUnlocked: boolean;
  godModeUnlocked: boolean;
  onRedeem: (code: string) => { ok: boolean; message: string };
  onClose: () => void;
}

export function PromoModal({
  open,
  flyUnlocked,
  godModeUnlocked,
  onRedeem,
  onClose,
}: PromoModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onRedeem(codeInput);
    setFeedback(res);
    if (res.ok) {
      setCodeInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Промокоди"
    >
      <div className="w-full max-w-md rounded-xl bg-stone-900 border border-stone-700/80 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 bg-stone-950 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <Ticket className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-stone-100">Промокоди</h2>
              <p className="text-xs text-stone-400">Активуйте секретні можливості гравця</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити промокоди"
            className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="promo-code-input"
                className="block text-xs font-semibold text-stone-300 mb-1.5"
              >
                Введіть промокод
              </label>
              <div className="flex gap-2">
                <input
                  id="promo-code-input"
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                  placeholder="Введіть код"
                  autoFocus
                  maxLength={24}
                  className="flex-1 px-3 py-2.5 rounded-lg bg-stone-950 border border-stone-700 text-sm font-mono tracking-wider text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Активувати
                </button>
              </div>
            </div>

            {feedback && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  feedback.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/40 bg-red-500/10 text-red-300'
                }`}
              >
                {feedback.message}
              </div>
            )}
          </form>

          {flyUnlocked && (
            <div className="rounded-lg border border-sky-500/35 bg-sky-500/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
                  <Feather className="w-4 h-4" />
                  <span>Функція Fly активна</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Розблоковано
                </span>
              </div>
              <div className="text-xs text-stone-300 space-y-1">
                <div>
                  <span className="font-mono font-bold text-amber-300">[Num / NumLock]</span> — увімкнути або вимкнути політ у бою
                </div>
                <div>
                  <span className="font-mono font-bold text-amber-300">[Space]</span> — піднятися вгору ·{' '}
                  <span className="font-mono font-bold text-amber-300">[C / Ctrl]</span> — опуститися вниз
                </div>
                <div>
                  <span className="font-mono font-bold text-amber-300">[WASD]</span> — політ ·{' '}
                  <span className="font-mono font-bold text-amber-300">[Shift]</span> — прискорення
                </div>
              </div>
            </div>
          )}

          {godModeUnlocked && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                  <HeartHandshake className="w-4 h-4" />
                  <span>Безкінечне HP активне</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Розблоковано
                </span>
              </div>
              <div className="text-xs text-stone-300 space-y-1">
                <div>
                  <span className="font-mono font-bold text-amber-300">[Enter]</span> — увімкнути або вимкнути безкінечне HP у бою
                </div>
                <div>
                  Поки режим увімкнений, постріли ботів, вибухи бочок та ворожі влучання не зменшують ваше здоров’я.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
