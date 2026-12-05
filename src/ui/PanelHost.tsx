import { useEffect, useState } from 'react';
import { closeChest, useChest } from '../services/fishingApi';
import { bus, worldInfo, type FishingRequest, type PanelId } from '../world/bus';
import { sfx } from '../world/sfx';
import { AquariumView } from './AquariumView';
import { BossHuntGame } from './BossHuntGame';
import { BottlesMasteryView } from './BottlesMasteryView';
import { CharacterView } from './CharacterView';
import { ChestView } from './ChestView';
import { CrabTrapView } from './CrabTrapView';
import { DialogBox } from './DialogBox';
import { DredgeSalvageGame } from './DredgeSalvageGame';
import { EmoteWheel } from './EmoteWheel';
import { EventsHubView, type EventsHubTab } from './EventsHubView';
import { FishBagView } from './FishBagView';
import { FishingGame } from './FishingGame';
import { FishingShop } from './FishingShopView';
import { FishRankView } from './FishRankView';
import { ForgeShipyardView, type ForgeShipyardTab } from './ForgeShipyardView';
import { FriendsHubView, type FriendsHubTab } from './FriendsHubView';
import { GiftcodeView } from './GiftcodeView';
import { KalimbaOverlay } from './KalimbaOverlay';
import { KitchenOrdersView } from './KitchenOrdersView';
import { MomentsView } from './MomentsView';
import { PhotoModeOverlay } from './PhotoModeOverlay';
import { QuestsView } from './QuestsView';
import { WardrobeView, type WardrobeTab } from './WardrobeView';
import { WorldMapView } from './WorldMapView';

const makeWardrobe = (initialTab?: WardrobeTab) => () => <WardrobeView initialTab={initialTab} />;

interface PanelConfig {
  title: string;
  view: (props: { onClose?: () => void }) => JSX.Element;
  wide?: boolean;
  cinema?: boolean;
}

const PANELS: Partial<Record<PanelId, PanelConfig>> = {
  fishing: { title: '🎣 Tiệm Câu Ông Năm', view: FishingShop, wide: true, cinema: true },
  wardrobe: { title: '👗 Tủ Đồ', view: makeWardrobe(), wide: true, cinema: true },
  fashion: { title: '👗 Tủ Đồ', view: makeWardrobe('top'), wide: true, cinema: true },
  hats: { title: '👒 Mũ & Nón', view: makeWardrobe('hat'), wide: true, cinema: true },
  jewelry: { title: '💎 Trang Sức', view: makeWardrobe('jewelry'), wide: true, cinema: true },
  wings: { title: '🪽 Cánh', view: makeWardrobe('wings'), wide: true, cinema: true },
  pets: { title: '🐾 Thú Cưng', view: makeWardrobe('pet'), wide: true, cinema: true },
  inventory: { title: '👗 Tủ Đồ', view: makeWardrobe('presets'), wide: true, cinema: true },
  fishbag: { title: '🐟 Kho Cá', view: FishBagView, wide: true, cinema: true },
  album: { title: '🐟 Kho Cá', view: FishBagView, wide: true, cinema: true },
  fishrank: { title: '🏆 Xếp Hạng', view: FishRankView, wide: true, cinema: true },
  rank: { title: '🏆 Xếp Hạng', view: FishRankView, wide: true, cinema: true },
  friends: { title: '🤝 Hội Bạn Bè', view: FriendsHubView, wide: true, cinema: true },
  character: { title: '👤 Hồ Sơ', view: CharacterView, wide: true, cinema: true },
  moments: { title: '📸 Lưu Niệm', view: MomentsView, wide: true, cinema: true },
  traps: { title: '🦀 Lồng Cua', view: CrabTrapView, wide: true, cinema: true },
  aquarium: { title: '🏛️ Thủy Cung', view: AquariumView, wide: true, cinema: true },
  quests: { title: '📜 Nhiệm Vụ', view: QuestsView, wide: true, cinema: true },
  wheel: { title: '📜 Nhiệm Vụ', view: QuestsView, wide: true, cinema: true },
  events: { title: '🎉 Sự Kiện', view: EventsHubView, wide: true, cinema: true },
  giftcode: { title: '🎁 Quà & Code', view: GiftcodeView, wide: true, cinema: true },
  kitchen: { title: '🍣 Quán Sushi', view: KitchenOrdersView, wide: true, cinema: true },
  bottles: { title: '🍾 Chai Thư & Xưởng', view: BottlesMasteryView, wide: true, cinema: true },
  dredge: { title: '⚓ Trục Vớt Tàu Đắm', view: () => <DredgeSalvageGame />, wide: true, cinema: true },
  bosshunt: { title: '🐋 Săn Thủy Quái', view: BossHuntGame, wide: true, cinema: true },
  forge: { title: '⛵ Xưởng Thuyền & Lò Rèn', view: ForgeShipyardView, wide: true, cinema: true },
  shipyard: { title: '⛵ Xưởng Thuyền & Lò Rèn', view: ForgeShipyardView, wide: true, cinema: true },
};

const HOTKEY_PANELS: Record<string, PanelId> = {
  KeyC: 'wardrobe',
  KeyF: 'fishing',
  KeyB: 'fishbag',
  KeyM: 'map',
  KeyR: 'fishrank',
  KeyH: 'friends',
  KeyN: 'quests',
  KeyK: 'events',
  KeyO: 'forge',
  KeyP: 'moments',
  KeyG: 'giftcode',
  KeyJ: 'kitchen',
  KeyL: 'bottles',
};

/** Mọi cửa sổ chức năng của Thiên Đường Câu Cá — khi mở cửa sổ, thế giới tạm dừng */
export function PanelHost() {
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [shopTab, setShopTab] = useState<string | undefined>(undefined);
  const [eventsTab, setEventsTab] = useState<EventsHubTab | undefined>(undefined);
  const [forgeTab, setForgeTab] = useState<ForgeShipyardTab | undefined>(undefined);
  const [friendsNav, setFriendsNav] = useState<{ tab?: FriendsHubTab; dmUserId?: string } | undefined>(undefined);
  const [dialog, setDialog] = useState<string | null>(null);
  const [fishing, setFishing] = useState<FishingRequest | null>(null);
  const [photoMode, setPhotoMode] = useState(false);
  const chest = useChest((s) => s.open);
  const open = panel !== null || dialog !== null || fishing !== null || chest;

  useEffect(() => {
    const offs = [
      bus.on('shop_tab', (tab) => {
        setShopTab(tab);
      }),
      bus.on('events_tab', (tab) => {
        setDialog(null);
        setEventsTab(tab);
        setPanel('events');
      }),
      bus.on('forge_tab', (tab) => {
        setDialog(null);
        setForgeTab(tab);
        setPanel('forge');
      }),
      bus.on('friends_tab', (opts) => {
        setDialog(null);
        setFriendsNav(opts);
        setPanel('friends');
      }),
      bus.on('panel', (p) => {
        setDialog(null);
        if (p !== 'events') setEventsTab(undefined);
        if (p !== 'forge' && p !== 'shipyard') setForgeTab(undefined);
        if (p !== 'friends') setFriendsNav(undefined);
        setPanel(p);
      }),
      bus.on('dialog', setDialog),
      bus.on('fishing', (req) => {
        setFishing(req);
        if (req) {
          setPanel(null);
          setDialog(null);
        }
      }),
      bus.on('photomode', (ev) => {
        const active = Boolean(ev.active);
        setPhotoMode(active);
        if (active) {
          setPanel(null);
          setDialog(null);
        }
      }),
    ];
    return () => offs.forEach((o) => o());
  }, []);

  useEffect(() => {
    bus.emit('pause', open);
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape' && open && !fishing) {
        if (isInput) return;
        if (document.querySelector('.pim-backdrop')) return;
        if (useChest.getState().open) {
          closeChest();
          return;
        }
        setPanel(null);
        setDialog(null);
        return;
      }

      if (open || photoMode || isInput || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('.pim-backdrop, .soc-roster-backdrop, .soc-inspect-backdrop')) return;
      // Khi đang lái thuyền trên mặt nước, phím R dành cho Radar Sóng Âm dò Rương Chìm!
      if (e.code === 'KeyR' && worldInfo.onBoat) return;
      const targetPanel = HOTKEY_PANELS[e.code];
      if (targetPanel) {
        e.preventDefault();
        sfx.open();
        setDialog(null);
        setPanel(targetPanel);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, fishing, photoMode]);

  const renderFrameTitle = (title: string, cinema: boolean) => {
    if (!cinema) return title;
    const splitAt = title.indexOf(' ');
    if (splitAt <= 0) return <span className="cinema-title-text">{title}</span>;
    return (
      <span className="cinema-title-wrap">
        <span className="cinema-title-ico" aria-hidden="true">
          {title.slice(0, splitAt)}
        </span>
        <span className="cinema-title-text">{title.slice(splitAt + 1)}</span>
      </span>
    );
  };

  const frame = (title: string, body: JSX.Element, close: () => void, wide = false, cinema = false) => (
    <div className={`panel-backdrop ${cinema ? 'is-cinema' : ''}`.trim()} onClick={close}>
      <div
        className={`panel ${wide ? 'wide' : ''} ${cinema ? 'cinema' : ''}`.trim()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-head">
          <h3>{renderFrameTitle(title, cinema)}</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Đóng">
            ✕
          </button>
        </div>
        <div className="panel-body">{body}</div>
      </div>
    </div>
  );

  const closePanel = () => {
    setPanel(null);
    setShopTab(undefined);
    setEventsTab(undefined);
    setForgeTab(undefined);
    setFriendsNav(undefined);
  };
  let panelEl: JSX.Element | null = null;
  if (panel === 'map') {
    panelEl = frame('🗺️ Hải Đồ', <WorldMapView onClose={closePanel} />, closePanel, true, true);
  } else if (panel === 'fishing') {
    panelEl = frame('🎣 Tiệm Câu Ông Năm', <FishingShop initialTab={shopTab} onClose={closePanel} />, closePanel, true, true);
  } else if (panel === 'events') {
    panelEl = frame('🎉 Trung Tâm Sự Kiện', <EventsHubView initialTab={eventsTab} onClose={closePanel} />, closePanel, true, true);
  } else if (panel === 'friends') {
    panelEl = frame(
      '🤝 Hội Bạn Bè',
      <FriendsHubView initialTab={friendsNav?.tab} initialDmUserId={friendsNav?.dmUserId} onClose={closePanel} />,
      closePanel,
      true,
      true,
    );
  } else if (panel === 'forge' || panel === 'shipyard') {
    panelEl = frame(
      '⛵ Xưởng Thuyền & Lò Rèn',
      <ForgeShipyardView initialTab={forgeTab ?? (panel === 'shipyard' ? 'shipyard' : undefined)} onClose={closePanel} />,
      closePanel,
      true,
      true,
    );
  } else if (panel) {
    const P = PANELS[panel] ?? PANELS.fishing!;
    panelEl = frame(P.title, <P.view onClose={closePanel} />, closePanel, P.wide, P.cinema);
  }

  return (
    <>
      <style>{CINEMA_PANEL_CSS}</style>
      {panelEl}
      {chest && frame('🧰 Rương đồ', <ChestView />, closeChest, true, true)}
      {dialog && <DialogBox npcId={dialog} onClose={() => setDialog(null)} />}
      {fishing && (
        <FishingGame
          req={fishing}
          onClose={() => {
            setFishing(null);
            bus.emit('fishfx', { type: 'end' });
          }}
        />
      )}
      <EmoteWheel />
      <KalimbaOverlay />
      <PhotoModeOverlay />
    </>
  );
}

const CINEMA_PANEL_CSS = `
.panel-backdrop.is-cinema {
  background: radial-gradient(circle at 50% 24%, rgba(14, 28, 58, 0.62), rgba(2, 6, 18, 0.80));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  padding: 12px;
}

.panel.wide.cinema,
.panel.cinema {
  position: relative;
  width: min(1240px, 95vw);
  max-width: min(1240px, 95vw);
  max-height: min(840px, 92vh);
  max-height: min(840px, 92dvh);
  background: linear-gradient(180deg, rgba(10, 17, 34, 0.96), rgba(6, 11, 24, 0.98));
  border: 1px solid rgba(250, 204, 21, 0.28);
  border-radius: 22px;
  box-shadow:
    0 28px 90px rgba(0, 0, 0, 0.78),
    0 0 0 1px rgba(125, 211, 252, 0.12) inset,
    0 0 50px rgba(14, 165, 233, 0.14);
  overflow: hidden;
}

.panel.cinema::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(250, 204, 21, 0.92) 24%,
    rgba(254, 240, 138, 0.98) 46%,
    rgba(56, 189, 248, 0.88) 74%,
    transparent 100%
  );
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.42);
  pointer-events: none;
  z-index: 4;
}

.panel.cinema::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background:
    radial-gradient(ellipse 60% 24% at 50% 0%, rgba(250, 204, 21, 0.08), transparent 72%),
    radial-gradient(ellipse 46% 32% at 88% 100%, rgba(14, 165, 233, 0.08), transparent 70%);
  pointer-events: none;
  z-index: 0;
}

.panel.cinema > .panel-head,
.panel.cinema > .panel-body {
  position: relative;
  z-index: 1;
}

.panel.cinema > .panel-head {
  padding: 12px 18px;
  background: linear-gradient(
    180deg,
    rgba(250, 204, 21, 0.09) 0%,
    rgba(14, 165, 233, 0.04) 55%,
    rgba(6, 11, 24, 0.18) 100%
  );
  border-bottom: 1px solid rgba(250, 204, 21, 0.16);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.16);
  flex-shrink: 0;
}

.panel.cinema > .panel-head h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 16.5px;
  font-weight: 800;
  letter-spacing: 0.01em;
  line-height: 1.25;
  text-shadow: none;
}

.panel.cinema .cinema-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.panel.cinema .cinema-title-ico {
  font-size: 18px;
  line-height: 1;
  filter: drop-shadow(0 2px 8px rgba(250, 204, 21, 0.35));
}

.panel.cinema .cinema-title-text {
  background: linear-gradient(180deg, #ffffff 0%, #fef9c3 58%, #facc15 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 1px 10px rgba(250, 204, 21, 0.24));
}

.panel.cinema > .panel-head .icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(250, 204, 21, 0.36);
  background: radial-gradient(circle at 32% 28%, rgba(28, 42, 74, 0.94), rgba(8, 14, 28, 0.98));
  color: #fef3c7;
  font-size: 13px;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  box-shadow:
    0 4px 14px rgba(0, 0, 0, 0.48),
    inset 0 1px 0 rgba(254, 240, 138, 0.30);
  transition: transform 0.18s ease, border-color 0.16s ease, box-shadow 0.18s ease, background 0.16s ease, color 0.16s ease;
}

.panel.cinema > .panel-head .icon-btn:hover {
  background: radial-gradient(circle at 32% 28%, rgba(250, 204, 21, 0.34), rgba(15, 23, 42, 0.95));
  border-color: rgba(253, 224, 71, 0.88);
  color: #fffbeb;
  transform: scale(1.08) rotate(90deg);
  box-shadow:
    0 0 18px rgba(250, 204, 21, 0.50),
    inset 0 0 8px rgba(254, 240, 138, 0.42);
}

.panel.cinema > .panel-head .icon-btn:active {
  transform: scale(0.96) rotate(90deg);
}

.panel.cinema > .panel-body {
  flex: 1;
  min-height: 0;
  padding: 14px 18px 16px;
  color: var(--text-body);
  scrollbar-width: thin;
  scrollbar-color: rgba(250, 204, 21, 0.32) rgba(6, 11, 24, 0.45);
}

.panel.cinema > .panel-body::-webkit-scrollbar {
  width: 7px;
}

.panel.cinema > .panel-body::-webkit-scrollbar-track {
  background: rgba(6, 11, 24, 0.42);
  border-radius: 999px;
}

.panel.cinema > .panel-body::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.42), rgba(56, 189, 248, 0.34));
  border-radius: 999px;
}

.panel.cinema > .panel-body::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.68), rgba(56, 189, 248, 0.54));
}

@media (max-width: 640px) {
  .panel-backdrop.is-cinema {
    padding: calc(6px + env(safe-area-inset-top)) calc(6px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left));
  }
  .panel.wide.cinema,
  .panel.cinema {
    width: 100%;
    max-width: 100%;
    max-height: calc(100dvh - 12px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    border-radius: 16px;
  }
  .panel.cinema > .panel-head {
    padding: 9px 12px;
  }
  .panel.cinema > .panel-head h3 {
    font-size: 15px;
  }
  .panel.cinema > .panel-head .icon-btn {
    width: 36px;
    height: 36px;
    font-size: 14px;
  }
  .panel.cinema > .panel-body {
    padding: 10px 10px calc(14px + env(safe-area-inset-bottom));
    overflow-x: hidden;
  }
}
@media (max-height: 500px) {
  .panel-backdrop.is-cinema {
    padding: calc(4px + env(safe-area-inset-top)) calc(8px + env(safe-area-inset-right)) calc(4px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));
  }
  .panel.wide.cinema,
  .panel.cinema {
    width: 100%;
    max-width: min(1100px, 100%);
    max-height: calc(100dvh - 8px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    border-radius: 14px;
  }
  .panel.cinema > .panel-head {
    padding: 6px 12px;
  }
  .panel.cinema > .panel-head h3 {
    font-size: 14.5px;
  }
  .panel.cinema > .panel-body {
    padding: 8px 12px 10px;
  }
}
`;
