import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { PYTHON_SHOOTER_CODE } from '../pythonCode';

interface PythonCodeModalProps {
  open: boolean;
  onClose: () => void;
}

export function PythonCodeModal({ open, onClose }: PythonCodeModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PYTHON_SHOOTER_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([PYTHON_SHOOTER_CODE], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sandstone_fps.py';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Код 3D шутера на Python"
    >
      <div className="flex flex-col w-full max-w-4xl max-h-[88vh] rounded-xl bg-stone-900 border border-stone-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-stone-800 bg-stone-950">
          <div>
            <h2 className="font-display text-lg font-bold text-stone-100">
              Код 3D-шутера на Python (Ursina Engine)
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Карта у стилі CS2 · [1] Снайперка · [2] Пістолет · [3] Ніж · [4] Бомба C4 · [5] Гранати
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Скопійовано' : 'Копіювати'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Завантажити .py
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-stone-900 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
          <span>
            Запуск локально: <code className="font-mono text-amber-400 bg-stone-950 px-2 py-0.5 rounded">pip install ursina</code>
            {' '}та{' '}
            <code className="font-mono text-amber-400 bg-stone-950 px-2 py-0.5 rounded">python sandstone_fps.py</code>
          </span>
          <span className="text-stone-400">
            1–5 — слоти · G/Q/F — гранати · R — перезарядка · F1–F3 — карти
          </span>
        </div>

        <div className="flex-1 overflow-auto bg-stone-950 p-5">
          <pre className="font-mono text-xs leading-relaxed text-stone-200 whitespace-pre select-text">
            <code>{PYTHON_SHOOTER_CODE}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
