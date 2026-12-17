import { useState } from 'react';
import { Check, Palette, User, X } from 'lucide-react';
import {
  CHARACTER_SKINS,
  PlayerLoadout,
  WEAPON_SKINS,
  WeaponSkinId,
} from '../game/skins';
import { WEAPON_CONFIGS } from '../game/weapons';

type SkinnableSlot = 1 | 2 | 3;

interface SkinsModalProps {
  open: boolean;
  loadout: PlayerLoadout;
  onChange: (next: PlayerLoadout) => void;
  onClose: () => void;
}

export function SkinsModal({ open, loadout, onChange, onClose }: SkinsModalProps) {
  const [weaponTab, setWeaponTab] = useState<SkinnableSlot>(1);

  if (!open) return null;

  const activeWeaponSkin = loadout.weaponSkins[weaponTab];

  const handleWeaponSkinSelect = (skinId: WeaponSkinId) => {
    onChange({
      ...loadout,
      weaponSkins: {
        ...loadout.weaponSkins,
        [weaponTab]: skinId,
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Скіни персонажа та зброї"
    >
      <div className="w-full max-w-3xl rounded-xl bg-stone-900 border border-stone-700/80 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 bg-stone-950 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-stone-100">
                Кастомізація скінів та профілю
              </h2>
              <p className="text-xs text-stone-400">
                Оберіть зовнішній вигляд бійця і розфарбування для 1 / 2 / 3 зброї
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити скіни"
            className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Nickname */}
          <div>
            <label htmlFor="player-nickname" className="block text-xs font-semibold text-stone-300 mb-1.5">
              Позивний (Нікнейм у матчі)
            </label>
            <div className="relative max-w-xs">
              <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="player-nickname"
                type="text"
                maxLength={18}
                value={loadout.nickname}
                onChange={(e) => onChange({ ...loadout, nickname: e.target.value })}
                placeholder="Ваш нікнейм"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-stone-950 border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Character Skins */}
          <div>
            <div className="text-xs font-semibold text-stone-300 mb-2">
              Скін персонажа (видно в командній грі)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {CHARACTER_SKINS.map((cs) => {
                const active = loadout.characterSkin === cs.id;
                return (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => onChange({ ...loadout, characterSkin: cs.id })}
                    className={`relative rounded-lg border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-stone-800 shadow-lg'
                        : 'border-stone-800 bg-stone-950/70 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="w-6 h-6 rounded-md border border-white/20 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${cs.swatchPrimary} 55%, ${cs.swatchSecondary} 100%)`,
                        }}
                      />
                      {active && <Check className="w-4 h-4 text-amber-400 ml-auto" />}
                    </div>
                    <div className="text-xs font-semibold text-stone-100 leading-tight">{cs.name}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weapon Skins */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="text-xs font-semibold text-stone-300">
                Скін зброї (застосовується миттєво у 3D)
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-stone-950 p-1 border border-stone-800">
                {([1, 2, 3] as SkinnableSlot[]).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setWeaponTab(slot)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      weaponTab === slot
                        ? 'bg-amber-500 text-stone-950 font-semibold'
                        : 'text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {slot}. {WEAPON_CONFIGS[slot].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {WEAPON_SKINS.map((ws) => {
                const active = activeWeaponSkin === ws.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => handleWeaponSkinSelect(ws.id)}
                    className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-stone-800 shadow-lg'
                        : 'border-stone-800 bg-stone-950/70 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div
                        className="h-3 flex-1 rounded-full border border-white/15"
                        style={{
                          background: `linear-gradient(90deg, ${ws.swatchPrimary} 0%, ${ws.swatchAccent} 100%)`,
                        }}
                      />
                      {active && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                    </div>
                    <div className="text-xs font-semibold text-stone-100">{ws.name}</div>
                    <div className="text-[11px] text-stone-400 mt-0.5">
                      {WEAPON_CONFIGS[weaponTab].name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between">
          <span className="text-xs text-stone-400">
            Налаштування зберігаються автоматично
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold cursor-pointer"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
