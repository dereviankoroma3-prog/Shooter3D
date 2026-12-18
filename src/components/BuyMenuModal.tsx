import { Check, CloudFog, Crosshair, Flame, Package, Shield, Sparkles, X } from 'lucide-react';
import {
  PRIMARY_WEAPON_LIST,
  PrimaryWeaponId,
  PurchasableWeaponId,
  SECONDARY_WEAPON_LIST,
  SecondaryWeaponId,
  WeaponVariantSpec,
} from '../game/weaponCatalog';

export interface BuyMenuState {
  money: number;
  armor: number;
  heCount: number;
  smokeCount: number;
  flashCount: number;
  primaryWeapon: PrimaryWeaponId;
  secondaryWeapon: SecondaryWeaponId;
}

export type BuyItemId =
  | 'armor'
  | 'he'
  | 'smoke'
  | 'flash'
  | 'ammo'
  | `weapon:${PurchasableWeaponId}`;

interface BuyMenuModalProps {
  open: boolean;
  state: BuyMenuState;
  onBuy: (item: BuyItemId) => void;
  onClose: () => void;
}

const GEAR_ITEMS: {
  id: Exclude<BuyItemId, `weapon:${PurchasableWeaponId}`>;
  title: string;
  desc: string;
  price: number;
  icon: typeof Shield;
}[] = [
  {
    id: 'armor',
    title: 'Бронежилет + Шолом',
    desc: 'Зменшує шкоду від куль на 50% (100 од.)',
    price: 1000,
    icon: Shield,
  },
  {
    id: 'he',
    title: 'Осколкова граната (HE)',
    desc: 'Вибухає по дузі · Клавіша [G]',
    price: 300,
    icon: Flame,
  },
  {
    id: 'smoke',
    title: 'Димова граната',
    desc: 'Створює димову завісу на 12с · Клавіша [Q]',
    price: 300,
    icon: CloudFog,
  },
  {
    id: 'flash',
    title: 'Світлошумова граната',
    desc: 'Засліплює ботів на 3.5с · Клавіша [F]',
    price: 200,
    icon: Sparkles,
  },
  {
    id: 'ammo',
    title: 'Боєкомплект (уся зброя)',
    desc: 'Поповнює магазин і запас для слотів 1 та 2',
    price: 150,
    icon: Package,
  },
];

function WeaponBuyCard({
  spec,
  equipped,
  money,
  onBuy,
}: {
  spec: WeaponVariantSpec;
  equipped: boolean;
  money: number;
  onBuy: (id: BuyItemId) => void;
}) {
  const isFree = spec.price === 0;
  const canClick = !equipped && (isFree || money >= spec.price);
  const priceLabel = equipped ? 'АКТИВНО' : isFree ? 'БЕЗКОШТ.' : `$${spec.price}`;

  return (
    <button
      type="button"
      disabled={!canClick}
      onClick={() => onBuy(`weapon:${spec.id}`)}
      className={`flex flex-col justify-between p-3.5 rounded-lg border text-left transition-colors ${
        equipped
          ? 'bg-amber-500/12 border-amber-400/70 cursor-default'
          : canClick
            ? 'bg-stone-950/75 hover:bg-stone-800 border-stone-700 cursor-pointer'
            : 'bg-stone-950/40 border-stone-800/60 opacity-55 cursor-not-allowed'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              {spec.categoryLabel}
            </div>
            <div className="text-sm font-bold text-stone-100 mt-0.5">{spec.name}</div>
          </div>
          <span
            className={`font-mono text-[11px] font-bold shrink-0 inline-flex items-center gap-1 ${
              equipped ? 'text-amber-300' : isFree ? 'text-stone-300' : 'text-emerald-400'
            }`}
          >
            {equipped && <Check className="w-3.5 h-3.5" />}
            {priceLabel}
          </span>
        </div>
        <p className="text-[11px] text-stone-400 mt-1.5 leading-snug">{spec.desc}</p>
      </div>

      <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center gap-3 text-[10px] font-mono text-stone-300 tabular-nums">
        <span>
          Шкода: <strong className="text-amber-300">{spec.pellets > 1 ? `${spec.damage}×${spec.pellets}` : spec.damage}</strong>
        </span>
        <span>
          Маг: <strong className="text-stone-100">{spec.magSize}/{spec.reserveStart}</strong>
        </span>
        {spec.autoFire && <span className="text-sky-400">АВТО</span>}
        {spec.canScope && <span className="text-emerald-400">ПРИЦІЛ</span>}
      </div>
    </button>
  );
}

export function BuyMenuModal({ open, state, onBuy, onClose }: BuyMenuModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Меню закупівлі CS2"
    >
      <div className="w-full max-w-4xl rounded-xl bg-stone-900 border border-stone-700/80 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 bg-stone-950 border-b border-stone-800">
          <div>
            <h2 className="font-display text-lg font-bold text-stone-100">
              Меню закупівлі зброї та спорядження
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Оберіть основну зброю (слот 1), пістолет (слот 2) або гранати й броню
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

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Primary Weapons (Slot 1) */}
          <section>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-300 mb-2.5">
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              Основна зброя (Слот 1)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PRIMARY_WEAPON_LIST.map((spec) => (
                <WeaponBuyCard
                  key={spec.id}
                  spec={spec}
                  equipped={state.primaryWeapon === spec.id}
                  money={state.money}
                  onBuy={onBuy}
                />
              ))}
            </div>
          </section>

          {/* Secondary Pistols (Slot 2) */}
          <section>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-300 mb-2.5">
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              Пістолети (Слот 2)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SECONDARY_WEAPON_LIST.map((spec) => (
                <WeaponBuyCard
                  key={spec.id}
                  spec={spec}
                  equipped={state.secondaryWeapon === spec.id}
                  money={state.money}
                  onBuy={onBuy}
                />
              ))}
            </div>
          </section>

          {/* Gear & Grenades */}
          <section>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-300 mb-2.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Спорядження та гранати
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {GEAR_ITEMS.map((item) => {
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
          </section>
        </div>

        <div className="px-5 py-3 bg-stone-950 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
          <span>
            Броня: {state.armor} · HE: {state.heCount}/1 · Дим: {state.smokeCount}/1 · Флеш: {state.flashCount}/2
          </span>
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
