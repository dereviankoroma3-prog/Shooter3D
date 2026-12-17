import { Flame, Shield, CloudFog, Sparkles, Package, X } from 'lucide-react';

export interface BuyMenuState {
  money: number;
  armor: number;
  heCount: number;
  smokeCount: number;
  flashCount: number;
}

export type BuyItemId = 'armor' | 'he' | 'smoke' | 'flash' | 'ammo';

interface BuyMenuModalProps {
  open: boolean;
  state: BuyMenuState;
  onBuy: (item: BuyItemId) => void;
  onClose: () => void;
}

const ITEMS: {
  id: BuyItemId;
  title: string;
  desc: string;
  price: number;
  hotkey: string;
  icon: typeof Shield;
}[] = [
  {
    id: 'armor',
    title: 'Бронежилет + Шолом',
    desc: 'Зменшує шкоду від куль на 50% (100 од.)',
    price: 1000,
    hotkey: '1',
    icon: Shield,
  },
  {
    id: 'he',
    title: 'Осколкова граната (HE)',
    desc: 'Вибухає по дузі · Клавіша [G]',
    price: 300,
    hotkey: '2',
    icon: Flame,
  },
  {
    id: 'smoke',
    title: 'Димова граната',
    desc: 'Створює димову завісу на 12с · Клавіша [Q]',
    price: 300,
    hotkey: '3',
    icon: CloudFog,
  },
  {
    id: 'flash',
    title: 'Світлошумова граната',
    desc: 'Засліплює ботів на 3.5с · Клавіша [F]',
    price: 200,
    hotkey: '4',
    icon: Sparkles,
  },
  {
    id: 'ammo',
    title: 'Боєкомплект (Снайперка + Пістолет)',
    desc: 'Поповнює запас набоїв до максимуму',
    price: 150,
    hotkey: '5',
    icon: Package,
  },
];

export function BuyMenuModal({ open, state, onBuy, onClose }: BuyMenuModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Меню закупівлі CS2"
    >
      <div className="w-full max-w-2xl rounded-xl bg-stone-900 border border-stone-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-stone-950 border-b border-stone-800">
          <div>
            <h2 className="font-display text-lg font-bold text-stone-100">
              Меню закупівлі спорядження
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Основна зброя (1 Снайперка · 2 Пістолет · 3 Ніж) завжди активна
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="font-display text-xl font-bold text-emerald-400 tabular-nums">
              ${state.money}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити меню закупівлі"
              className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const maxed =
              (item.id === 'armor' && state.armor >= 100) ||
              (item.id === 'he' && state.heCount >= 1) ||
              (item.id === 'smoke' && state.smokeCount >= 1) ||
              (item.id === 'flash' && state.flashCount >= 2);
            const canAfford = state.money >= item.price && !maxed;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!canAfford}
                onClick={() => onBuy(item.id)}
                className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors ${
                  canAfford
                    ? 'bg-stone-950/70 hover:bg-stone-800 border-stone-700 cursor-pointer'
                    : 'bg-stone-950/40 border-stone-800/60 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-stone-100 truncate">
                      {item.title}
                    </span>
                    <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                      {maxed ? 'МАКС' : `$${item.price}`}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
          <span>Броня: {state.armor} · HE: {state.heCount}/1 · Дим: {state.smokeCount}/1 · Флеш: {state.flashCount}/2</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold cursor-pointer"
          >
            Повернутися в бій
          </button>
        </div>
      </div>
    </div>
  );
}
