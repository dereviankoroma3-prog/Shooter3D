import { useState } from 'react';
import {
  Bomb,
  Check,
  Code2,
  Copy,
  Cpu,
  Crosshair,
  Flame,
  LogOut,
  Palette,
  Play,
  Shield,
  Swords,
  Ticket,
  Users,
} from 'lucide-react';
import { MapId, MAPS_META } from '../game/map';
import { BOT_DIFFICULTIES, BotDifficultyId } from '../game/botNeuralNet';
import { WEAPON_CONFIGS, WeaponSlot } from '../game/weapons';
import {
  getCharacterSkin,
  getWeaponSkin,
  PlayerLoadout,
} from '../game/skins';
import { GameMode, RoomSnapshot, TeamId } from '../game/multiplayerTypes';
import { ConnectionStatus } from '../game/multiplayerClient';
import heroArenaImg from '../assets/images/hero_sandstone_arena_1797535862762.jpg';
import mapSandstoneImg from '../assets/images/map_sandstone_yard_1797535863021.jpg';
import mapReactorImg from '../assets/images/map_nordic_reactor_1797535862813.jpg';
import mapBazaarImg from '../assets/images/map_crimson_bazaar_1797535863139.jpg';

const MAP_ARTWORK: Record<MapId, string> = {
  sandstone: mapSandstoneImg,
  reactor: mapReactorImg,
  bazaar: mapBazaarImg,
};

const HERO_IMAGE = heroArenaImg;

const MAP_CALLOUTS: Record<MapId, string> = {
  sandstone: 'Мід з воротами · Рампа A · Колонада B',
  reactor: 'Місток Мід · Турбінний цех A · Контейнери B',
  bazaar: 'Площа з кіоском · Тераса A · Арки B',
};

interface GameWebsiteProps {
  gameMode: GameMode;
  selectedMap: MapId;
  preferredTeam: TeamId;
  joinCodeInput: string;
  copiedCode: boolean;
  loadout: PlayerLoadout;
  flyUnlocked: boolean;
  godModeUnlocked: boolean;
  botDifficulty: BotDifficultyId;
  mpState: {
    status: ConnectionStatus;
    playerId: string | null;
    room: RoomSnapshot | null;
    error: string | null;
  };
  onSelectMode: (mode: GameMode) => void;
  onSelectMap: (mapId: MapId) => void;
  onSelectTeam: (team: TeamId) => void;
  onSelectBotDifficulty: (difficulty: BotDifficultyId) => void;
  onJoinCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onCopyRoomCode: () => void;
  onSwitchRoomTeam: (team: TeamId) => void;
  onSetRoomMap: (mapId: MapId) => void;
  onLeaveRoom: () => void;
  onPlayTraining: (mapId?: MapId) => void;
  onPlayMatch: () => void;
  onOpenSkins: () => void;
  onOpenPython: () => void;
  onOpenPromos: () => void;
}

export function GameWebsite({
  gameMode,
  selectedMap,
  preferredTeam,
  joinCodeInput,
  copiedCode,
  loadout,
  flyUnlocked,
  godModeUnlocked,
  botDifficulty,
  mpState,
  onSelectMode,
  onSelectMap,
  onSelectTeam,
  onSelectBotDifficulty,
  onJoinCodeChange,
  onCreateRoom,
  onJoinRoom,
  onCopyRoomCode,
  onSwitchRoomTeam,
  onSetRoomMap,
  onLeaveRoom,
  onPlayTraining,
  onPlayMatch,
  onOpenSkins,
  onOpenPython,
  onOpenPromos,
}: GameWebsiteProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [mapImgErrors, setMapImgErrors] = useState<Partial<Record<MapId, boolean>>>({});

  const currentMapMeta = MAPS_META.find((m) => m.id === selectedMap) ?? MAPS_META[0];
  const activeCharSkin = getCharacterSkin(loadout.characterSkin);
  const sniperSkin = getWeaponSkin(loadout.weaponSkins[1]);
  const pistolSkin = getWeaponSkin(loadout.weaponSkins[2]);
  const knifeSkin = getWeaponSkin(loadout.weaponSkins[3]);

  const roomPlayers = mpState.room?.players ?? [];
  const tPlayers = roomPlayers.filter((p) => p.team === 'T');
  const ctPlayers = roomPlayers.filter((p) => p.team === 'CT');
  const isHost = Boolean(mpState.room && mpState.playerId && mpState.room.hostId === mpState.playerId);

  const handlePrimaryPlay = () => {
    if (gameMode === 'match' && mpState.room) {
      onPlayMatch();
    } else {
      onPlayTraining(selectedMap);
    }
  };

  return (
    <div id="top" className="min-h-screen bg-stone-950 text-stone-100 select-text">
      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-stone-950/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-stone-100 whitespace-nowrap shrink-0"
          >
            Sandstone Tactical
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-400">
            <a href="#maps" className="hover:text-stone-100 transition-colors whitespace-nowrap shrink-0">
              Карти
            </a>
            <a href="#play" className="hover:text-stone-100 transition-colors whitespace-nowrap shrink-0">
              Режими та лобі
            </a>
            <a href="#arsenal" className="hover:text-stone-100 transition-colors whitespace-nowrap shrink-0">
              Арсенал
            </a>
            <a href="#skins" className="hover:text-stone-100 transition-colors whitespace-nowrap shrink-0">
              Скіни
            </a>
            <a href="#python" className="hover:text-stone-100 transition-colors whitespace-nowrap shrink-0">
              Python (.py)
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPromos}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                flyUnlocked || godModeUnlocked
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-300 hover:bg-sky-500/25'
                  : 'bg-stone-900 border-white/15 text-stone-200 hover:bg-stone-800'
              }`}
            >
              <Ticket className="w-3.5 h-3.5 text-amber-400" />
              Промокоди
            </button>
            <button
              type="button"
              onClick={handlePrimaryPlay}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Грати зараз
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs text-stone-400">
                  Браузерний 3D-шутер · Тренування та командні матчі
                </div>
                <h1
                  className="font-display font-bold text-stone-100 tracking-tight text-balance mt-3"
                  style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.4rem)', lineHeight: 1.06 }}
                >
                  Тактичний 3D-шутер прямо у браузері
                </h1>
                <p className="text-sm sm:text-base text-stone-300 leading-relaxed mt-4">
                  Обирайте одну з трьох авторських карт, тренуйтеся проти AI-ботів або створюйте
                  приватну катку по 5-значному коду. П’ять слотів спорядження включно з C4,
                  гранатами та скінами працюють без завантаження клієнта.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePrimaryPlay}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {gameMode === 'match' && mpState.room
                      ? `Увійти в матч (${mpState.room.code})`
                      : `Грати · ${currentMapMeta.name}`}
                  </button>
                  <a
                    href="#play"
                    onClick={() => onSelectMode('match')}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-lg border border-white/15 bg-stone-900 hover:bg-stone-800 text-stone-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Users className="w-4 h-4 text-emerald-400" />
                    Матч з друзями
                  </a>
                </div>
              </div>

              <div className="pt-5 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-400 tabular-nums">
                <span>WebGL 3D-рушій</span>
                <span aria-hidden="true">·</span>
                <span>3 карти з двома плентами</span>
                <span aria-hidden="true">·</span>
                <span>5 слотів зброї</span>
                <span aria-hidden="true">·</span>
                <span>Мультиплеєр по коду</span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative h-full min-h-[280px] lg:min-h-[400px] rounded-xl overflow-hidden border border-white/10 bg-stone-900">
                {!heroImgError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Арена Sandstone Yard — тактичний двір з арками та ящиками"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{ background: currentMapMeta.themeBg }}
                  >
                    <Crosshair className="w-12 h-12 text-amber-400/70" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-xs text-amber-400 font-medium">
                      Активна карта · {currentMapMeta.name}
                    </div>
                    <div className="text-sm text-stone-200 mt-0.5">
                      {MAP_CALLOUTS[selectedMap]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayTraining(selectedMap)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-stone-950/90 hover:bg-stone-900 border border-white/20 text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    Швидкий старт
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 01: Tactical Maps */}
        <section id="maps" className="max-w-6xl mx-auto px-6 py-14 border-t border-white/10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 text-balance">
                01. Авторські тактичні карти
              </h2>
              <p className="text-sm text-stone-400 mt-1.5 max-w-2xl">
                Кожна локація побудована для раундів із закладенням C4: відкритий мід, рампи на височину та дві зони A і B.
              </p>
            </div>
            <div className="text-xs text-stone-400">
              Обрана локація: <span className="text-amber-400 font-medium">{currentMapMeta.name}</span>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {MAPS_META.map((m) => {
              const isSelected = selectedMap === m.id;
              const imgFailed = Boolean(mapImgErrors[m.id]);
              return (
                <article
                  key={m.id}
                  className={`rounded-xl overflow-hidden border transition-colors bg-stone-900/60 flex flex-col ${
                    isSelected ? 'border-amber-500/80' : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="aspect-[4/3] w-full bg-stone-900 overflow-hidden relative">
                    {!imgFailed ? (
                      <img
                        src={MAP_ARTWORK[m.id]}
                        alt={`Карта ${m.name}`}
                        referrerPolicy="no-referrer"
                        onError={() => setMapImgErrors((prev) => ({ ...prev, [m.id]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ background: m.themeBg }}
                      >
                        <Crosshair className="w-8 h-8 text-stone-200/70" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-stone-100">{m.name}</h3>
                      <p className="text-xs text-stone-400 mt-1">{MAP_CALLOUTS[m.id]}</p>
                      <p className="text-xs text-stone-300 mt-2.5 leading-relaxed">{m.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => onSelectMap(m.id)}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                            : 'border-white/10 bg-stone-950/60 hover:bg-stone-800 text-stone-200'
                        }`}
                      >
                        {isSelected ? 'Обрано' : 'Обрати карту'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayTraining(m.id)}
                        className="py-2 px-4 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Грати
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 02: Modes & Room Lobby */}
        <section id="play" className="max-w-6xl mx-auto px-6 py-14 border-t border-white/10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 text-balance">
                02. Режим гри та кімната по коду
              </h2>
              <p className="text-sm text-stone-400 mt-1.5">
                Запустіть тренування проти 5 AI-ботів або створіть кімнату, щоб зіграти в одній мережевій грі з друзями.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-stone-900 border border-white/10">
              <button
                type="button"
                onClick={() => onSelectMode('training')}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  gameMode === 'training'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:text-stone-100'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Тренування (боти)
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('match')}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  gameMode === 'match'
                    ? 'bg-emerald-500 text-stone-950'
                    : 'text-stone-300 hover:text-stone-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Матч по коду
              </button>
            </div>
          </div>

          {gameMode === 'training' ? (
            <div className="mt-8 rounded-xl border border-white/10 bg-stone-900/50 p-6 space-y-5">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-medium">
                    <Cpu className="w-3.5 h-3.5" />
                    Одиночний тактичний сценарій · Нейромережеві боти
                  </div>
                  <h3 className="font-display text-xl font-bold text-stone-100">
                    Тренування на карті {currentMapMeta.name}
                  </h3>
                  <p className="text-sm text-stone-300 leading-relaxed">
                    Ви граєте за атаку (Команда T) проти 5 ботів захисту CT на базі власної
                    нейромережі (MLP 8→10→5). Боти вчаться під час матчу: ухиляються від прицілу,
                    присідають під вогнем, фланкують і адаптуються між раундами.
                  </p>
                  <div className="pt-1 text-xs text-stone-400 tabular-nums">
                    Раунд 1:45 · Стартовий баланс $1600 · Закупівля на клавішу B
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPlayTraining(selectedMap)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Запустити тренування
                </button>
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-semibold text-stone-300 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-amber-400" />
                    Складність нейромережі ботів
                  </span>
                  <span className="text-[11px] font-mono text-stone-400">
                    8 сенсорів → 10 прихованих → 5 дій
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {BOT_DIFFICULTIES.map((diff) => {
                    const active = botDifficulty === diff.id;
                    return (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => onSelectBotDifficulty(diff.id)}
                        className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? diff.borderActiveClass
                            : 'border-white/10 bg-stone-950/60 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-display text-sm font-bold ${active ? diff.accentClass : 'text-stone-100'}`}>
                            {diff.label}
                          </span>
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${diff.badgeClass}`}>
                            {diff.shortLabel}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-stone-500 mt-1">{diff.modelTag}</div>
                        <p className="text-[11px] text-stone-300 mt-1.5 leading-snug">
                          {diff.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-8 rounded-xl border border-white/10 bg-stone-900/50 p-6 space-y-5">
              {mpState.error && (
                <div className="rounded-lg bg-red-500/15 border border-red-500/40 px-4 py-2.5 text-xs text-red-300">
                  {mpState.error}
                </div>
              )}

              {!mpState.room ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="rounded-xl bg-stone-950/80 border border-white/10 p-5 space-y-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-stone-100">Створити кімнату</h3>
                      <p className="text-xs text-stone-400 mt-1">
                        Отримайте 5-значний код та передайте його друзям для підключення.
                      </p>
                    </div>

                    <div>
                      <div className="text-xs text-stone-400 mb-2">Карта матчу</div>
                      <div className="grid grid-cols-3 gap-2">
                        {MAPS_META.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onSelectMap(m.id)}
                            className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-center cursor-pointer transition-colors ${
                              selectedMap === m.id
                                ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                                : 'border-white/10 bg-stone-900 text-stone-300 hover:border-white/20'
                            }`}
                          >
                            {m.name.split(' ')[0]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-stone-400 mb-2">Стартова команда</div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectTeam('T')}
                          className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                            preferredTeam === 'T'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : 'border-white/10 bg-stone-900 text-stone-400'
                          }`}
                        >
                          Терористи (T)
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectTeam('CT')}
                          className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                            preferredTeam === 'CT'
                              ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                              : 'border-white/10 bg-stone-900 text-stone-400'
                          }`}
                        >
                          Спецназ (CT)
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onCreateRoom}
                      disabled={mpState.status === 'connecting'}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-stone-950 text-xs font-bold transition-colors cursor-pointer disabled:cursor-wait"
                    >
                      {mpState.status === 'connecting'
                        ? 'Створення кімнати...'
                        : 'Створити кімнату та згенерувати код'}
                    </button>
                  </div>

                  <div className="rounded-xl bg-stone-950/80 border border-white/10 p-5 space-y-4 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-display text-base font-bold text-stone-100">
                          Приєднатися по коду
                        </h3>
                        <p className="text-xs text-stone-400 mt-1">
                          Введіть код існуючої кімнати та оберіть сторону.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="site-room-code" className="block text-xs text-stone-400 mb-1.5">
                          Код кімнати
                        </label>
                        <input
                          id="site-room-code"
                          type="text"
                          maxLength={8}
                          value={joinCodeInput}
                          onChange={(e) => onJoinCodeChange(e.target.value.toUpperCase())}
                          placeholder="Напр.: A7K2P"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-stone-900 border border-white/15 font-mono text-sm font-bold tracking-widest text-stone-100 uppercase focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div>
                        <div className="text-xs text-stone-400 mb-2">Команда</div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectTeam('T')}
                            className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                              preferredTeam === 'T'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/10 bg-stone-900 text-stone-400'
                            }`}
                          >
                            За команду T
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectTeam('CT')}
                            className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                              preferredTeam === 'CT'
                                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                : 'border-white/10 bg-stone-900 text-stone-400'
                            }`}
                          >
                            За команду CT
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onJoinRoom}
                      disabled={!joinCodeInput.trim() || mpState.status === 'connecting'}
                      className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-stone-950 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {mpState.status === 'connecting'
                        ? 'Підключення до кімнати...'
                        : 'Увійти в команду по коду'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                    <div className="flex items-center gap-4">
                      <div>
                        <div className="text-xs text-stone-400">Код вашої кімнати</div>
                        <div className="font-mono text-2xl font-bold tracking-widest text-emerald-400 tabular-nums">
                          {mpState.room.code}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onCopyRoomCode}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium text-stone-100 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedCode ? 'Скопійовано' : 'Копіювати код'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isHost && (
                        <div className="flex items-center gap-1 bg-stone-950 rounded-lg p-1 border border-white/10">
                          {MAPS_META.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onSetRoomMap(m.id)}
                              className={`px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                                mpState.room?.mapId === m.id
                                  ? 'bg-amber-500 text-stone-950 font-semibold'
                                  : 'text-stone-400 hover:text-stone-200'
                              }`}
                            >
                              {m.name.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={onPlayMatch}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Увійти на арену
                      </button>

                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-red-500/20 hover:text-red-300 text-xs text-stone-300 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Вийти
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-stone-950/70 border border-amber-500/25 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-amber-400">Команда T ({tPlayers.length})</span>
                        <button
                          type="button"
                          onClick={() => onSwitchRoomTeam('T')}
                          className="text-xs px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 cursor-pointer"
                        >
                          Зайти за T
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {tPlayers.length === 0 ? (
                          <div className="text-xs text-stone-500">Очікування гравців...</div>
                        ) : (
                          tPlayers.map((p) => {
                            const cs = getCharacterSkin(p.characterSkin);
                            return (
                              <div key={p.id} className="flex items-center gap-2 text-xs text-stone-200">
                                <span
                                  className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                                  style={{ backgroundColor: cs.swatchPrimary }}
                                />
                                <span className="truncate font-medium">
                                  {p.nickname} {p.id === mpState.playerId ? '(Ви)' : ''}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-stone-950/70 border border-sky-500/25 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-sky-400">Команда CT ({ctPlayers.length})</span>
                        <button
                          type="button"
                          onClick={() => onSwitchRoomTeam('CT')}
                          className="text-xs px-2.5 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 cursor-pointer"
                        >
                          Зайти за CT
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {ctPlayers.length === 0 ? (
                          <div className="text-xs text-stone-500">Очікування гравців...</div>
                        ) : (
                          ctPlayers.map((p) => {
                            const cs = getCharacterSkin(p.characterSkin);
                            return (
                              <div key={p.id} className="flex items-center gap-2 text-xs text-stone-200">
                                <span
                                  className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                                  style={{ backgroundColor: cs.swatchPrimary }}
                                />
                                <span className="truncate font-medium">
                                  {p.nickname} {p.id === mpState.playerId ? '(Ви)' : ''}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Section 03: Arsenal, Skins & Python Edition */}
        <section id="arsenal" className="max-w-6xl mx-auto px-6 py-14 border-t border-white/10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 text-balance">
                03. Арсенал та п’ять слотів спорядження
              </h2>
              <p className="text-sm text-stone-400 mt-1.5">
                Швидке перемикання клавішами 1–5, реалістична віддача, перезарядка та фізика гранат.
              </p>

              <div className="mt-6 divide-y divide-white/10 border-y border-white/10">
                {([1, 2, 3, 4, 5] as WeaponSlot[]).map((slot) => {
                  const cfg = WEAPON_CONFIGS[slot];
                  const detail =
                    slot === 1
                      ? 'Оптичний приціл (ПКМ) · Затворна анімація · 5/25 набоїв'
                      : slot === 2
                        ? 'Напівавтомат · Висока точність у русі · 12/48 набоїв'
                        : slot === 3
                          ? 'Максимальна швидкість бігу · Помах ЛКМ та випад ПКМ'
                          : slot === 4
                            ? 'Закладання C4 командою T або знешкодження сапером CT'
                            : 'Осколкова [G], димова завіса [Q] та біла флешка [F]';
                  return (
                    <div key={slot} className="py-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-sm font-bold text-amber-400 w-6 tabular-nums">
                          0{slot}
                        </span>
                        <div>
                          <div className="font-display text-base font-bold text-stone-100">
                            {cfg.name}
                          </div>
                          <div className="text-xs text-stone-400 mt-0.5">{detail}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-stone-300 font-mono tabular-nums">
                        {cfg.damage > 0 && <span>Шкода: {cfg.damage}</span>}
                        <span>Швидкість: {cfg.moveSpeed}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {/* Skins Profile Card */}
              <div id="skins" className="rounded-xl border border-white/10 bg-stone-900/60 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-stone-400">Ваш оперативник</div>
                    <h3 className="font-display text-xl font-bold text-stone-100 mt-0.5">
                      {loadout.nickname}
                    </h3>
                  </div>
                  <div
                    className="w-10 h-10 rounded-lg border border-white/20 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${activeCharSkin.swatchPrimary} 55%, ${activeCharSkin.swatchSecondary} 100%)`,
                    }}
                  />
                </div>

                <div className="space-y-2 text-xs text-stone-300 pt-2 border-t border-white/10">
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-400">Форма та рукавиці</span>
                    <span className="font-medium text-stone-100">{activeCharSkin.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-400">Снайперка AW-9</span>
                    <span className="font-medium text-stone-100">{sniperSkin.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-400">Пістолет P-226</span>
                    <span className="font-medium text-stone-100">{pistolSkin.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-400">Тактичний ніж</span>
                    <span className="font-medium text-stone-100">{knifeSkin.name}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenSkins}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-xs font-semibold text-stone-100 transition-colors cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-amber-400" />
                  Налаштувати скіни та нікнейм
                </button>
              </div>

              {/* Python Desktop Export Card */}
              <div id="python" className="rounded-xl border border-white/10 bg-stone-900/60 p-6 space-y-4">
                <div>
                  <div className="text-xs text-amber-400 font-medium">Настільна версія · Ursina Engine</div>
                  <h3 className="font-display text-lg font-bold text-stone-100 mt-1">
                    Завантажити гру як Python-скрипт
                  </h3>
                  <p className="text-xs text-stone-300 leading-relaxed mt-1.5">
                    Потрібен локальний запуск на комп’ютері? Відкрийте готовий файл{' '}
                    <code className="font-mono text-amber-300">sandstone_fps.py</code> для Python 3 та Ursina з тими ж 3 картами й 5 слотами.
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs text-stone-400 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-sky-400" />
                    Офлайн без браузера
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    3 карти F1–F3
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Bomb className="w-3.5 h-3.5 text-red-400" />
                    C4 і гранати
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onOpenPython}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 transition-colors cursor-pointer"
                >
                  <Code2 className="w-4 h-4" />
                  Відкрити код та завантажити .py
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-stone-950">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-400">
          <div className="font-display font-bold text-stone-200">Sandstone Tactical</div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
            <span>WASD — рух</span>
            <span>1–5 — слоти</span>
            <span>E — C4</span>
            <span>G/Q/F — гранати</span>
            <span>B — закупівля</span>
            <span>Tab — рахунок</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onOpenPython}
              className="hover:text-stone-100 transition-colors cursor-pointer"
            >
              Python (.py)
            </button>
            <button
              type="button"
              onClick={handlePrimaryPlay}
              className="text-amber-400 hover:text-amber-300 font-semibold transition-colors cursor-pointer"
            >
              Грати зараз
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
