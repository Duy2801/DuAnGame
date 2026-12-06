import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { BobberVisual } from '../art/fishingVisuals';
import { heroLook } from '../art/heroLook';
import {
  CUSTOM_BOATS,
  MYTHIC_FORGE_RECIPES,
  PET_EVO_TIER1_LV,
  PET_EVO_TIER2_LV,
  PET_MAX_LEVEL,
  type BoatCraftCost,
} from '../game/config/phase8Features';
import { COSMETIC_BY_ID, COSMETICS, RARITY_COLOR } from '../game/config/shops';
import {
  buyOrCraftBoat,
  checkCraftCost,
  countFeedableFish,
  craftMythicForgeItem,
  ensureBoatsState,
  equipBoat,
  getActivePetFishingBonuses,
  getPetLevelInfo,
  upgradePetLevel,
} from '../game/logic/phase8Features';
import { resolveProfileChibiId } from '../game/logic/player';
import type { CustomBoatId } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { getBoatPreviewUrl } from '../world/boatFxTextures';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { HeroDoll } from './HeroDoll';
import { CosmeticThumb } from './WardrobeView';

export type ForgeShipyardTab = 'shipyard' | 'forge' | 'pets';

function persistForgeSync() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

function CostChips({
  cost,
  gold,
  salvageParts,
  bossScales,
  shells,
}: {
  cost: BoatCraftCost;
  gold: number;
  salvageParts: number;
  bossScales: number;
  shells: number;
}) {
  const entries: { key: string; label: string; ok: boolean }[] = [];
  if (cost.gold) entries.push({ key: 'g', label: `🪙 ${fmt(cost.gold)}`, ok: gold >= cost.gold });
  if (cost.salvageParts) {
    entries.push({ key: 'p', label: `⚙️ ${cost.salvageParts}`, ok: salvageParts >= cost.salvageParts });
  }
  if (cost.bossScales) {
    entries.push({ key: 'b', label: `🐉 ${cost.bossScales}`, ok: bossScales >= cost.bossScales });
  }
  if (cost.shells) entries.push({ key: 's', label: `🐚 ${cost.shells}`, ok: shells >= cost.shells });
  if (entries.length === 0) {
    return <span className="f8-cost-chip is-ok">🆓 Mặc định</span>;
  }
  return (
    <div className="f8-cost-row f8-num">
      {entries.map((e) => (
        <span key={e.key} className={`f8-cost-chip ${e.ok ? 'is-ok' : 'is-lack'}`}>
          {e.label}
        </span>
      ))}
    </div>
  );
}

export function ForgeShipyardView({
  initialTab,
  onClose,
}: {
  initialTab?: ForgeShipyardTab;
  onClose?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [tab, setTab] = useState<ForgeShipyardTab>(initialTab ?? 'shipyard');
  const [forgedFlashId, setForgedFlashId] = useState<string | null>(null);
  const [evoFlash, setEvoFlash] = useState(false);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  // Lazy-init trạng thái thuyền
  useEffect(() => {
    if (!g.boats) {
      apply((st) => {
        ensureBoatsState(st);
      });
    }
  }, [g.boats, apply]);

  const boatsState = g.boats ?? { owned: ['boat_bamboo'] as CustomBoatId[], equipped: 'boat_bamboo' as CustomBoatId };
  const ownedBoats = boatsState.owned;
  const equippedBoatId = boatsState.equipped;

  // Cache 6 URL preview thuyền 2x HD từ boatFxTextures.ts
  const boatPreviews = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of CUSTOM_BOATS) {
      try {
        map[b.id] = getBoatPreviewUrl(b.id);
      } catch {
        map[b.id] = '';
      }
    }
    return map;
  }, []);

  // Danh sách thú cưng đang sở hữu
  const ownedPets = useMemo(
    () =>
      g.cosmetics.owned
        .map((id) => COSMETIC_BY_ID[id])
        .filter((c): c is NonNullable<typeof c> => Boolean(c && c.kind === 'pet')),
    [g.cosmetics.owned],
  );

  const showcasePets = useMemo(
    () => COSMETICS.filter((c) => c.kind === 'pet').slice(0, 6),
    [],
  );

  const [selectedPetId, setSelectedPetId] = useState<string | null>(
    () => g.cosmetics.pet ?? ownedPets[0]?.id ?? null,
  );

  useEffect(() => {
    if (selectedPetId && ownedPets.some((p) => p.id === selectedPetId)) return;
    setSelectedPetId(g.cosmetics.pet ?? ownedPets[0]?.id ?? null);
  }, [g.cosmetics.pet, ownedPets, selectedPetId]);

  const activePetBonuses = useMemo(() => getActivePetFishingBonuses(g), [g]);
  const selectedPetDef = selectedPetId ? COSMETIC_BY_ID[selectedPetId] ?? null : null;
  const selectedPetInfo = useMemo(
    () => (selectedPetId ? getPetLevelInfo(g, selectedPetId) : null),
    [g, selectedPetId],
  );
  const feedableFish = useMemo(() => countFeedableFish(g), [g]);

  const previewLook = useMemo(() => {
    const base = heroLook(g);
    if (!selectedPetId) return base;
    return {
      ...base,
      equippedCosmetics: {
        ...base.equippedCosmetics,
        pet: selectedPetId,
      },
    };
  }, [g, selectedPetId]);

  const readyForgeCount = useMemo(() => {
    return MYTHIC_FORGE_RECIPES.filter((r) => {
      if (r.oneTime) {
        const done =
          (g.forgedItems ?? []).includes(r.id) ||
          (r.output.cosmeticId ? g.cosmetics.owned.includes(r.output.cosmeticId) : false) ||
          (r.output.bobberId ? (g.fishingGear.bobbers ?? []).includes(r.output.bobberId) : false);
        if (done) return false;
      }
      return checkCraftCost(g, r.cost).ok;
    }).length;
  }, [g]);

  const handleBoatAction = (boatId: CustomBoatId) => {
    const isOwned = ownedBoats.includes(boatId);
    if (isOwned) {
      if (equippedBoatId === boatId) return;
      const res = apply((st) => equipBoat(st, boatId));
      if (!res) return;
      if (!res.ok) {
        toast(res.msg, 'err');
        return;
      }
      sfx.coin();
      toast(res.msg);
      persistForgeSync();
      return;
    }

    const res = apply((st) => buyOrCraftBoat(st, boatId, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    setForgedFlashId(boatId);
    window.setTimeout(() => setForgedFlashId((cur) => (cur === boatId ? null : cur)), 900);
    persistForgeSync();
  };

  const handleForgeRecipe = (recipeId: string) => {
    const res = apply((st) => craftMythicForgeItem(st, recipeId, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    setForgedFlashId(recipeId);
    window.setTimeout(() => setForgedFlashId((cur) => (cur === recipeId ? null : cur)), 950);
    persistForgeSync();
  };

  const handleEquipPet = (petId: string) => {
    if (!g.cosmetics.owned.includes(petId)) return;
    apply((st) => {
      st.cosmetics.pet = petId;
    });
    sfx.coin();
    const pDef = COSMETIC_BY_ID[petId];
    toast(`🐾 Đã cho ${pDef?.emoji ?? ''} ${pDef?.name ?? 'Thú cưng'} đi theo đồng hành!`);
    persistForgeSync();
  };

  const handleUpgradePet = (mode: 'gold' | 'shells' | 'fish') => {
    if (!selectedPetId) return;
    const res = apply((st) => upgradePetLevel(st, selectedPetId, mode, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    setEvoFlash(true);
    window.setTimeout(() => setEvoFlash(false), 900);
    persistForgeSync();
  };

  const gold = Math.floor(g.gold);
  const salvageParts = Math.floor(g.salvageParts ?? 0);
  const bossScales = Math.floor(g.bossScales ?? 0);
  const shells = Math.floor(g.shells ?? 0);

  return (
    <div className="f8-root">
      <style>{FORGE_SHIPYARD_CSS}</style>

      {/* ================================================================= */}
      {/* TOP BAR: 3 TABS + CRAFTING RESOURCES                              */}
      {/* ================================================================= */}
      <header className="f8-top-bar">
        <nav className="f8-tabs" role="tablist" aria-label="Xưởng Thuyền, Lò Rèn & Thú Cưng">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'shipyard'}
            className={`f8-tab ${tab === 'shipyard' ? 'on is-ship' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('shipyard');
            }}
          >
            <span>⛵ Xưởng Thuyền</span>
            <em className="f8-tab-cnt f8-num">{ownedBoats.length}/6</em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'forge'}
            className={`f8-tab ${tab === 'forge' ? 'on is-forge' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('forge');
            }}
          >
            <span>🔥 Lò Rèn Huyền Thoại</span>
            {readyForgeCount > 0 && <em className="f8-tab-badge f8-num">{readyForgeCount}</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pets'}
            className={`f8-tab ${tab === 'pets' ? 'on is-pets' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('pets');
            }}
          >
            <span>🐾 Tiến Hóa Thú Cưng</span>
            {activePetBonuses.petId && (
              <em className="f8-tab-cnt f8-num">Bậc {activePetBonuses.level}</em>
            )}
          </button>

          <button
            type="button"
            className="f8-tab"
            style={{
              borderColor: 'rgba(251, 191, 36, 0.5)',
              color: '#fde68a',
            }}
            onClick={() => {
              sfx.open();
              bus.emit('rodshop_tab', { tab: 'upgrade' });
            }}
            title="Mở Xưởng Cải Tiến Cần Câu, Sửa Độ Bền & Tiệm Vật Liệu / Nhiên Liệu (Z)"
          >
            <span>⚒️ Cải Tiến Cần →</span>
          </button>
        </nav>

        <div className="f8-wallet f8-num" aria-label="Nguyên liệu chế tác">
          <span className="f8-res-pill is-gold" title="Vàng">
            🪙 {fmt(gold)}
          </span>
          <span className="f8-res-pill is-part" title="Mảnh Trục Vớt Tàu Đắm">
            ⚙️ {fmt(salvageParts)}
          </span>
          <span className="f8-res-pill is-scale" title="Vảy Thủy Quái">
            🐉 {fmt(bossScales)}
          </span>
          <span className="f8-res-pill is-shell" title="Vỏ Sò Biển">
            🐚 {fmt(shells)}
          </span>
        </div>
      </header>

      {/* ================================================================= */}
      {/* TAB 1: ⛵ XƯỞNG THUYỀN — 6 CUSTOM BOATS (2x HD PREVIEW)           */}
      {/* ================================================================= */}
      {tab === 'shipyard' && (
        <div className="f8-body">
          <div className="f8-sub-strip">
            <span>⛵ Đóng thuyền cao cấp để lướt sóng nhanh hơn, tăng tỉ lệ cá hiếm &amp; cỡ cá khi câu trên thuyền và ra vùng nước cá hiếm ngoài khơi!</span>
            <span className="f8-sub-note">Ra sát thuyền bến gỗ nhấn [V] để hạ thủy</span>
          </div>

          <div className="f8-boat-grid">
            {CUSTOM_BOATS.map((boat) => {
              const isOwned = ownedBoats.includes(boat.id);
              const isEquipped = equippedBoatId === boat.id;
              const canCraft = isOwned || checkCraftCost(g, boat.cost).ok;
              const rCol = RARITY_COLOR[boat.rarity] ?? '#94a3b8';
              const isFlash = forgedFlashId === boat.id;

              return (
                <article
                  key={boat.id}
                  className={`f8-boat-card rarity-glow-${boat.rarity} ${isEquipped ? 'is-equipped' : ''} ${
                    isFlash ? 'is-flash' : ''
                  }`}
                  style={
                    {
                      ['--rc' as string]: rCol,
                      ['--wake' as string]: boat.wakeColor,
                      ['--glow' as string]: boat.glowColor,
                    } as CSSProperties
                  }
                >
                  <div className="f8-bc-head">
                    <span className="f8-rar-tag">{boat.rarity}</span>
                    <b title={boat.name}>
                      {boat.emoji} {boat.name}
                    </b>
                    {isEquipped ? (
                      <em className="f8-state-tag is-on">✓ Đang lái</em>
                    ) : isOwned ? (
                      <em className="f8-state-tag">Đã có</em>
                    ) : null}
                  </div>

                  {/* 2x HD Boat Stage */}
                  <div className="f8-boat-stage">
                    <div className="f8-water-ripple" aria-hidden="true" />
                    {boatPreviews[boat.id] ? (
                      <img
                        src={boatPreviews[boat.id]}
                        alt={boat.name}
                        className="f8-boat-img"
                        draggable={false}
                      />
                    ) : (
                      <span className="f8-boat-fallback">{boat.emoji}</span>
                    )}
                  </div>

                  <p className="f8-tagline">{boat.tagline}</p>

                  {/* 3 Stat Chips */}
                  <div className="f8-stat-chips f8-num">
                    <span className="f8-stat-chip">⚡ Tốc ×{boat.speedMult.toFixed(2)}</span>
                    <span className="f8-stat-chip">⚖️ Cỡ cá +{Math.round(boat.boatSizeBonus * 100)}%</span>
                    <span className="f8-stat-chip is-hi">
                      🐟 Cá hiếm +{Math.round(boat.deepRareBonus * 100)}%
                    </span>
                  </div>

                  {!isOwned && (
                    <CostChips
                      cost={boat.cost}
                      gold={gold}
                      salvageParts={salvageParts}
                      bossScales={bossScales}
                      shells={shells}
                    />
                  )}

                  <button
                    type="button"
                    disabled={isEquipped}
                    className={`f8-action-btn ${
                      isEquipped
                        ? 'is-done'
                        : isOwned
                          ? 'is-equip'
                          : canCraft
                            ? 'is-craft'
                            : 'is-locked'
                    }`}
                    onClick={() => handleBoatAction(boat.id)}
                  >
                    {isEquipped ? '✓ Đang Dùng' : isOwned ? '⛵ Trang Bị' : '🔨 Đóng Thuyền'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: 🔥 LÒ RÈN HUYỀN THOẠI (8 MYTHIC RECIPES)                   */}
      {/* ================================================================= */}
      {tab === 'forge' && (
        <div className="f8-body">
          <div className="f8-forge-banner">
            <div className="f8-fb-left">
              <span className="f8-fb-ico" aria-hidden="true">
                🔥
              </span>
              <div>
                <h3>Lò Rèn Huyền Thoại</h3>
                <small>Rèn Cánh Mythic, Phao Huyền Thoại, Gói Pháo Hoa/Đèn Trời &amp; Cổ Vật Vũ Trụ</small>
              </div>
            </div>
            <button
              type="button"
              className="f8-btn-ghost"
              onClick={() => {
                sfx.open();
                onClose?.();
                bus.emit('panel', 'bottles');
              }}
            >
              ⚒️ Xưởng Cần Cổ Đại →
            </button>
          </div>

          <div className="f8-forge-grid">
            {MYTHIC_FORGE_RECIPES.map((recipe) => {
              const isOneTimeDone =
                recipe.oneTime &&
                ((g.forgedItems ?? []).includes(recipe.id) ||
                  (recipe.output.cosmeticId ? g.cosmetics.owned.includes(recipe.output.cosmeticId) : false) ||
                  (recipe.output.bobberId ? (g.fishingGear.bobbers ?? []).includes(recipe.output.bobberId) : false));
              const affordable = !isOneTimeDone && checkCraftCost(g, recipe.cost).ok;
              const rCol = RARITY_COLOR[recipe.rarity] ?? '#fb923c';
              const isFlash = forgedFlashId === recipe.id;

              return (
                <article
                  key={recipe.id}
                  className={`f8-forge-card rarity-glow-${recipe.rarity} ${isOneTimeDone ? 'is-done' : ''} ${
                    isFlash ? 'is-flash' : ''
                  }`}
                  style={{ ['--rc' as string]: rCol } as CSSProperties}
                >
                  <div className="f8-fc-head">
                    <span className="f8-rar-tag">{recipe.rarity}</span>
                    <span className="f8-cat-tag">
                      {recipe.category === 'gear'
                        ? 'Tuyệt Phẩm'
                        : recipe.category === 'festival'
                          ? 'Lễ Hội Phòng'
                          : 'Vật Phẩm'}
                    </span>
                  </div>

                  <div className="f8-fc-art">
                    {recipe.output.cosmeticId && COSMETIC_BY_ID[recipe.output.cosmeticId] ? (
                      <CosmeticThumb
                        kind={COSMETIC_BY_ID[recipe.output.cosmeticId].kind}
                        id={recipe.output.cosmeticId}
                        size={48}
                      />
                    ) : recipe.output.bobberId ? (
                      <BobberVisual bobberId={recipe.output.bobberId} size={42} animated />
                    ) : (
                      <span className="f8-fc-emoji">{recipe.emoji}</span>
                    )}
                  </div>

                  <b className="f8-fc-name" title={recipe.name}>
                    {recipe.name}
                  </b>
                  <small className="f8-fc-eff">{recipe.shortEffect}</small>

                  <CostChips
                    cost={recipe.cost}
                    gold={gold}
                    salvageParts={salvageParts}
                    bossScales={bossScales}
                    shells={shells}
                  />

                  <button
                    type="button"
                    disabled={isOneTimeDone}
                    className={`f8-action-btn ${
                      isOneTimeDone ? 'is-done' : affordable ? 'is-fire' : 'is-locked'
                    }`}
                    onClick={() => handleForgeRecipe(recipe.id)}
                  >
                    {isOneTimeDone ? '✅ Đã Rèn' : '🔥 Rèn Ngay'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: 🐾 TIẾN HÓA THÚ CƯNG ĐỒNG HÀNH (Lv.1 → Lv.10)              */}
      {/* ================================================================= */}
      {tab === 'pets' && (
        <div className="f8-body">
          {ownedPets.length === 0 ? (
            <section className="f8-pet-empty">
              <div className="f8-pe-ico">🐾</div>
              <h3>Chưa có Thú Cưng Đồng Hành!</h3>
              <p>
                Sở hữu 1 thú cưng tại Tủ Đồ để cho ăn tiến hóa ★1→10, nhận kỹ năng bị động câu cá &amp; mở
                Hào Quang Tinh Tú (★5) / Huyền Thoại (★10)!
              </p>
              <div className="f8-pe-preview">
                {showcasePets.map((pet) => (
                  <div key={pet.id} className="f8-pe-chip">
                    <CosmeticThumb kind="pet" id={pet.id} size={34} />
                    <span>{pet.name}</span>
                  </div>
                ))}
              </div>
              <div
                style={{
                  padding: '8px 14px',
                  borderRadius: 12,
                  background: 'rgba(250, 204, 21, 0.14)',
                  border: '1px solid rgba(250, 204, 21, 0.38)',
                  color: '#fef08a',
                  fontSize: 12.5,
                  fontWeight: 800,
                }}
              >
                🏪 Hãy ghé Tiệm Thời Trang Cô Linh trên bản đồ để chọn &amp; sở hữu Thú Cưng!
              </div>
            </section>
          ) : (
            <div className="f8-pet-layout">
              {/* Left: Live Hero + Pet Showcase Stage & Halo Milestones */}
              <aside className={`f8-pet-stage ${evoFlash ? 'is-flash' : ''}`}>
                <div className="f8-ps-top">
                  <span className="f8-ps-lv f8-num">
                    Bậc {selectedPetInfo?.level ?? 1}/{PET_MAX_LEVEL}
                  </span>
                  <span
                    className={`f8-ps-tier tier-${selectedPetInfo?.evoTier ?? 0}`}
                  >
                    {selectedPetInfo?.evoTier === 2
                      ? '👑 Hào Quang Huyền Thoại'
                      : selectedPetInfo?.evoTier === 1
                        ? '✨ Hào Quang Tinh Tú'
                        : '🌱 Sơ Khai'}
                  </span>
                </div>

                <div className="f8-ps-pedestal">
                  <HeroDoll
                    look={previewLook}
                    chibiId={resolveProfileChibiId(g.profile)}
                    pet={selectedPetId}
                    scale={3.35}
                    rarityAura={
                      selectedPetInfo?.evoTier === 2
                        ? 'MYTHIC'
                        : selectedPetInfo?.evoTier === 1
                          ? 'SSR'
                          : selectedPetDef?.rarity ?? null
                    }
                    showControls={false}
                  />
                </div>

                <div className="f8-ps-name">
                  <b>
                    {selectedPetDef?.emoji} {selectedPetDef?.name}
                  </b>
                  {g.cosmetics.pet === selectedPetId ? (
                    <span className="f8-equipped-pill">✓ Đang đồng hành</span>
                  ) : selectedPetId ? (
                    <button
                      type="button"
                      className="f8-btn-equip-pet"
                      onClick={() => handleEquipPet(selectedPetId)}
                    >
                      🐾 Đeo thú cưng này
                    </button>
                  ) : null}
                </div>

                {/* 2 Visual Halo Milestones */}
                <div className="f8-halo-milestones">
                  <div
                    className={`f8-hm-pill ${
                      (selectedPetInfo?.level ?? 1) >= PET_EVO_TIER1_LV ? 'is-on' : ''
                    }`}
                  >
                    <span>✨ Bậc {PET_EVO_TIER1_LV}</span>
                    <b>Vòng Tinh Tú</b>
                  </div>
                  <div
                    className={`f8-hm-pill is-myth ${
                      (selectedPetInfo?.level ?? 1) >= PET_EVO_TIER2_LV ? 'is-on' : ''
                    }`}
                  >
                    <span>👑 Bậc {PET_EVO_TIER2_LV}</span>
                    <b>Hào Quang Huyền Thoại</b>
                  </div>
                </div>
              </aside>

              {/* Right: Pet Selector + 4 Passive Bars + 3 Feed Buttons */}
              <section className="f8-pet-controls">
                {/* Owned Pet Strip */}
                <div className="f8-card">
                  <div className="f8-card-head">
                    <h4>🐾 Thú Cưng Của Bạn ({ownedPets.length})</h4>
                    <span>Chọn thú cưng để huấn luyện</span>
                  </div>
                  <div className="f8-pet-strip">
                    {ownedPets.map((pet) => {
                      const lvInfo = getPetLevelInfo(g, pet.id);
                      const isSel = selectedPetId === pet.id;
                      const isWear = g.cosmetics.pet === pet.id;
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          className={`f8-pet-pill ${isSel ? 'on' : ''}`}
                          onClick={() => {
                            sfx.click();
                            setSelectedPetId(pet.id);
                          }}
                        >
                          <CosmeticThumb kind="pet" id={pet.id} size={32} />
                          <div className="f8-pp-meta">
                            <b>{pet.name}</b>
                            <small className="f8-num">
                              ★{lvInfo.level} {isWear ? '· Đang đeo' : ''}
                            </small>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4 Passive Fishing Bonuses */}
                {selectedPetInfo && (
                  <div className="f8-card">
                    <div className="f8-card-head">
                      <h4>⚡ Kỹ Năng Bị Động Câu Cá</h4>
                      <span>Tự kích hoạt khi đeo thú cưng</span>
                    </div>

                    <div className="f8-passive-grid f8-num">
                      <div className="f8-pass-stat">
                        <div className="f8-ps-row">
                          <span>✨ May Mắn &amp; Đột Biến</span>
                          <b>+{Math.round(selectedPetInfo.rareBonus * 100)}%</b>
                        </div>
                        <div className="f8-bar">
                          <div
                            className="f8-bar-fill is-sky"
                            style={{ width: `${Math.min(100, Math.round((selectedPetInfo.rareBonus / 0.31) * 100))}%` }}
                          />
                        </div>
                      </div>

                      <div className="f8-pass-stat">
                        <div className="f8-ps-row">
                          <span>🪙 Vàng Bán Cá</span>
                          <b>+{Math.round(selectedPetInfo.sellBonus * 100)}%</b>
                        </div>
                        <div className="f8-bar">
                          <div
                            className="f8-bar-fill is-gold"
                            style={{ width: `${Math.min(100, Math.round((selectedPetInfo.sellBonus / 0.31) * 100))}%` }}
                          />
                        </div>
                      </div>

                      <div className="f8-pass-stat">
                        <div className="f8-ps-row">
                          <span>🐉 Sát Thương Thủy Quái</span>
                          <b>+{Math.round(selectedPetInfo.bossDmgBonus * 100)}%</b>
                        </div>
                        <div className="f8-bar">
                          <div
                            className="f8-bar-fill is-fire"
                            style={{ width: `${Math.min(100, Math.round((selectedPetInfo.bossDmgBonus / 0.56) * 100))}%` }}
                          />
                        </div>
                      </div>

                      <div className="f8-pass-stat">
                        <div className="f8-ps-row">
                          <span>🧰 Rơi Rương &amp; Cổ Vật</span>
                          <b>+{Math.round(selectedPetInfo.chestBonus * 100)}%</b>
                        </div>
                        <div className="f8-bar">
                          <div
                            className="f8-bar-fill is-em"
                            style={{ width: `${Math.min(100, Math.round((selectedPetInfo.chestBonus / 0.25) * 100))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3 One-Click Feed / Upgrade Buttons */}
                {selectedPetInfo && (
                  <div className="f8-card">
                    <div className="f8-card-head">
                      <h4>🍖 Cho Ăn &amp; Tiến Hóa (+1 Bậc)</h4>
                      <span className="f8-num">
                        {selectedPetInfo.isMax
                          ? '👑 Đã đạt đỉnh tiến hóa!'
                          : `Cá cho ăn được trong túi: ${feedableFish} con`}
                      </span>
                    </div>

                    {selectedPetInfo.isMax ? (
                      <div className="f8-max-banner">
                        👑 {selectedPetDef?.name} đã đạt bậc tối đa ★{PET_MAX_LEVEL} — Hào Quang Huyền Thoại rực sáng!
                      </div>
                    ) : (
                      <div className="f8-feed-grid f8-num">
                        <button
                          type="button"
                          className={`f8-feed-btn is-fish ${
                            feedableFish >= selectedPetInfo.nextCostFish ? 'can' : ''
                          }`}
                          onClick={() => handleUpgradePet('fish')}
                        >
                          <span className="f8-fb-e">🐟</span>
                          <b>Cho Ăn Cá</b>
                          <small>
                            {selectedPetInfo.nextCostFish} cá thường ({feedableFish})
                          </small>
                        </button>

                        <button
                          type="button"
                          className={`f8-feed-btn is-gold ${
                            gold >= selectedPetInfo.nextCostGold ? 'can' : ''
                          }`}
                          onClick={() => handleUpgradePet('gold')}
                        >
                          <span className="f8-fb-e">🪙</span>
                          <b>Dùng Vàng</b>
                          <small>{fmt(selectedPetInfo.nextCostGold)}🪙</small>
                        </button>

                        <button
                          type="button"
                          className={`f8-feed-btn is-shell ${
                            shells >= selectedPetInfo.nextCostShells ? 'can' : ''
                          }`}
                          onClick={() => handleUpgradePet('shells')}
                        >
                          <span className="f8-fb-e">🐚</span>
                          <b>Dùng Vỏ Sò</b>
                          <small>{selectedPetInfo.nextCostShells}🐚</small>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SCOPED CSS — ALL SELECTORS STRICTLY UNDER .f8-root
// ============================================================================

const FORGE_SHIPYARD_CSS = `
.f8-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #f1f5f9;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  min-width: 0;
  max-width: 100%;
  overflow-x: hidden;
  padding-bottom: 6px;
}
.f8-root *,
.f8-root *::before,
.f8-root *::after {
  box-sizing: border-box;
}
.f8-root .f8-num {
  font-variant-numeric: tabular-nums;
}

/* Top Bar */
.f8-root .f8-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(15, 29, 58, 0.94), rgba(8, 17, 36, 0.96));
  border: 1px solid rgba(250, 204, 21, 0.24);
  box-shadow: 0 8px 24px rgba(2, 6, 23, 0.38);
}

.f8-root .f8-tabs {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  padding: 3px;
  border-radius: 12px;
  background: rgba(3, 8, 22, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.f8-root .f8-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}
.f8-root .f8-tab:hover {
  color: #ffffff;
  background: rgba(148, 163, 184, 0.12);
}
.f8-root .f8-tab.on.is-ship {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
  border-color: rgba(186, 230, 253, 0.55);
  box-shadow: 0 3px 12px rgba(14, 165, 233, 0.38);
}
.f8-root .f8-tab.on.is-forge {
  background: linear-gradient(135deg, #fb923c, #dc2626);
  color: #ffffff;
  border-color: rgba(254, 215, 170, 0.58);
  box-shadow: 0 3px 12px rgba(234, 88, 12, 0.42);
}
.f8-root .f8-tab.on.is-pets {
  background: linear-gradient(135deg, #34d399, #059669);
  color: #052e16;
  border-color: rgba(167, 243, 208, 0.65);
  box-shadow: 0 3px 12px rgba(16, 185, 129, 0.36);
}

.f8-root .f8-tab-cnt,
.f8-root .f8-tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
}
.f8-root .f8-tab-cnt {
  background: rgba(15, 23, 42, 0.45);
  color: #e2e8f0;
}
.f8-root .f8-tab.on .f8-tab-cnt {
  background: rgba(2, 6, 23, 0.32);
  color: inherit;
}
.f8-root .f8-tab-badge {
  background: #fde047;
  color: #0f172a;
}

.f8-root .f8-wallet {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.f8-root .f8-res-pill {
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.22);
  white-space: nowrap;
}
.f8-root .f8-res-pill.is-gold { color: #fde68a; border-color: rgba(250, 204, 21, 0.36); }
.f8-root .f8-res-pill.is-part { color: #cbd5e1; border-color: rgba(148, 163, 184, 0.36); }
.f8-root .f8-res-pill.is-scale { color: #e9d5ff; border-color: rgba(192, 132, 252, 0.42); }
.f8-root .f8-res-pill.is-shell { color: #a7f3d0; border-color: rgba(52, 211, 153, 0.38); }

.f8-root .f8-body {
  display: flex;
  flex-direction: column;
  gap: 11px;
  min-width: 0;
  animation: ph7FadeSlide 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.f8-root .f8-sub-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(14, 165, 233, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.26);
  font-size: 12px;
  font-weight: 700;
  color: #e0f2fe;
}
.f8-root .f8-sub-note {
  font-size: 11px;
  color: #fde68a;
  font-weight: 800;
}

/* ---------- TAB 1: SHIPYARD ---------- */
.f8-root .f8-boat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
}

.f8-root .f8-boat-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(15, 28, 54, 0.92), rgba(8, 15, 32, 0.96));
  border: 1.5px solid color-mix(in srgb, var(--rc, #94a3b8) 44%, transparent);
  min-width: 0;
  transition: transform 0.16s ease, border-color 0.16s ease;
}
.f8-root .f8-boat-card:hover {
  transform: translateY(-2px);
  border-color: var(--rc);
}
.f8-root .f8-boat-card.is-equipped {
  box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.6), 0 10px 24px rgba(16, 185, 129, 0.2);
}

.f8-root .f8-bc-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.f8-root .f8-bc-head b {
  font-size: 13px;
  font-weight: 900;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.f8-root .f8-rar-tag {
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 9.5px;
  font-weight: 900;
  color: var(--rc);
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid color-mix(in srgb, var(--rc) 50%, transparent);
  flex-shrink: 0;
}

.f8-root .f8-state-tag {
  padding: 2px 7px;
  border-radius: 999px;
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  background: rgba(148, 163, 184, 0.2);
  color: #cbd5e1;
  flex-shrink: 0;
}
.f8-root .f8-state-tag.is-on {
  background: rgba(16, 185, 129, 0.24);
  color: #6ee7b7;
  border: 1px solid rgba(52, 211, 153, 0.45);
}

.f8-root .f8-boat-stage {
  position: relative;
  height: 108px;
  border-radius: 13px;
  background:
    radial-gradient(ellipse 75% 60% at 50% 62%, color-mix(in srgb, var(--glow, #38bdf8) 28%, transparent), transparent 72%),
    linear-gradient(180deg, rgba(7, 20, 44, 0.92) 0%, rgba(10, 36, 68, 0.96) 100%);
  border: 1px solid rgba(125, 211, 252, 0.2);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.f8-root .f8-water-ripple {
  position: absolute;
  bottom: 14px;
  width: 72%;
  height: 16px;
  border-radius: 50%;
  background: radial-gradient(ellipse, color-mix(in srgb, var(--wake, #7dd3fc) 45%, transparent), transparent 72%);
  filter: blur(3px);
}

.f8-root .f8-boat-img {
  position: relative;
  z-index: 2;
  max-width: 92%;
  max-height: 94px;
  object-fit: contain;
  filter: drop-shadow(0 6px 12px rgba(2, 6, 23, 0.58));
  animation: f8BoatBob 3s ease-in-out infinite;
}
.f8-root .f8-boat-fallback { font-size: 40px; }

@keyframes f8BoatBob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}

.f8-root .f8-tagline {
  margin: 0;
  font-size: 11px;
  color: #94a3b8;
  font-weight: 600;
  text-align: center;
}

.f8-root .f8-stat-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
}
.f8-root .f8-stat-chip {
  padding: 2.5px 7px;
  border-radius: 7px;
  font-size: 10.5px;
  font-weight: 800;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.18);
  color: #e2e8f0;
  white-space: nowrap;
}
.f8-root .f8-stat-chip.is-hi {
  color: #fde68a;
  border-color: rgba(250, 204, 21, 0.32);
}

.f8-root .f8-cost-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
}
.f8-root .f8-cost-chip {
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
}
.f8-root .f8-cost-chip.is-ok {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.36);
  color: #a7f3d0;
}
.f8-root .f8-cost-chip.is-lack {
  background: rgba(244, 63, 94, 0.14);
  border: 1px solid rgba(251, 113, 133, 0.34);
  color: #fda4af;
}

/* ---------- TAB 2: MYTHIC FORGE ---------- */
.f8-root .f8-forge-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 14px;
  border-radius: 15px;
  background: linear-gradient(90deg, rgba(234, 88, 12, 0.24), rgba(127, 29, 29, 0.22), rgba(9, 18, 36, 0.92));
  border: 1px solid rgba(251, 146, 60, 0.44);
}
.f8-root .f8-fb-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.f8-root .f8-fb-ico { font-size: 26px; }
.f8-root .f8-fb-left h3 { margin: 0; font-size: 15px; color: #ffedd5; font-weight: 900; }
.f8-root .f8-fb-left small { font-size: 11.5px; color: #fed7aa; font-weight: 600; }

.f8-root .f8-forge-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.f8-root .f8-forge-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 11px 10px;
  border-radius: 15px;
  background: linear-gradient(180deg, rgba(26, 20, 42, 0.9), rgba(9, 15, 32, 0.96));
  border: 1px solid color-mix(in srgb, var(--rc, #fb923c) 46%, transparent);
  text-align: center;
  min-width: 0;
  transition: transform 0.15s ease;
}
.f8-root .f8-forge-card:hover { transform: translateY(-2px); }
.f8-root .f8-forge-card.is-done { opacity: 0.72; }

.f8-root .f8-fc-head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.f8-root .f8-cat-tag {
  font-size: 10px;
  font-weight: 800;
  color: #94a3b8;
}
.f8-root .f8-fc-art {
  height: 52px;
  display: grid;
  place-items: center;
}
.f8-root .f8-fc-emoji { font-size: 34px; line-height: 1; }
.f8-root .f8-fc-name {
  font-size: 12.5px;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.25;
}
.f8-root .f8-fc-eff {
  font-size: 10.5px;
  color: #cbd5e1;
  line-height: 1.3;
}

/* ---------- TAB 3: PET EVOLUTION ---------- */
.f8-root .f8-pet-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 28px 18px;
  border-radius: 18px;
  background: rgba(9, 18, 36, 0.88);
  border: 1px solid rgba(52, 211, 153, 0.28);
  text-align: center;
}
.f8-root .f8-pe-ico { font-size: 38px; }
.f8-root .f8-pet-empty h3 { margin: 0; font-size: 17px; color: #ffffff; }
.f8-root .f8-pet-empty p { margin: 0; max-width: 480px; font-size: 12.5px; color: #cbd5e1; }
.f8-root .f8-pe-preview {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: 4px 0;
}
.f8-root .f8-pe-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.2);
  font-size: 11.5px;
  font-weight: 700;
}

.f8-root .f8-pet-layout {
  display: grid;
  grid-template-columns: 290px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.f8-root .f8-pet-stage {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px;
  border-radius: 17px;
  background: linear-gradient(180deg, rgba(16, 30, 58, 0.94), rgba(8, 15, 32, 0.98));
  border: 1px solid rgba(52, 211, 153, 0.34);
}
.f8-root .f8-ps-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.f8-root .f8-ps-lv {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 900;
  background: rgba(250, 204, 21, 0.2);
  color: #fde68a;
  border: 1px solid rgba(250, 204, 21, 0.42);
}
.f8-root .f8-ps-tier {
  font-size: 11px;
  font-weight: 800;
  color: #94a3b8;
}
.f8-root .f8-ps-tier.tier-1 { color: #7dd3fc; }
.f8-root .f8-ps-tier.tier-2 { color: #fde047; }

.f8-root .f8-ps-pedestal {
  min-height: 204px;
  border-radius: 14px;
  background: radial-gradient(ellipse 75% 65% at 50% 62%, rgba(52, 211, 153, 0.22), rgba(4, 10, 24, 0.92));
  border: 1px solid rgba(52, 211, 153, 0.24);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 10px;
  overflow: hidden;
}

.f8-root .f8-ps-name {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}
.f8-root .f8-ps-name b { font-size: 14.5px; color: #ffffff; }
.f8-root .f8-equipped-pill {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(16, 185, 129, 0.22);
  color: #6ee7b7;
  border: 1px solid rgba(52, 211, 153, 0.45);
}
.f8-root .f8-btn-equip-pet {
  padding: 5px 12px;
  border-radius: 9px;
  border: 1px solid rgba(56, 189, 248, 0.5);
  background: rgba(14, 165, 233, 0.22);
  color: #e0f2fe;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
}

.f8-root .f8-halo-milestones {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.f8-root .f8-hm-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 6px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.2);
  opacity: 0.58;
  font-size: 10.5px;
}
.f8-root .f8-hm-pill.is-on {
  opacity: 1;
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.18);
  color: #e0f2fe;
}
.f8-root .f8-hm-pill.is-myth.is-on {
  border-color: #fde047;
  background: rgba(250, 204, 21, 0.2);
  color: #fef08a;
}

.f8-root .f8-pet-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.f8-root .f8-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 13px;
  border-radius: 15px;
  background: rgba(9, 18, 36, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.f8-root .f8-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.f8-root .f8-card-head h4 { margin: 0; font-size: 13px; font-weight: 900; color: #ffffff; }
.f8-root .f8-card-head span { font-size: 11px; color: #94a3b8; font-weight: 700; }

.f8-root .f8-pet-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.f8-root .f8-pet-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px 5px 6px;
  border-radius: 11px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.78);
  color: #e2e8f0;
  cursor: pointer;
  text-align: left;
}
.f8-root .f8-pet-pill.on {
  border-color: #34d399;
  background: rgba(16, 185, 129, 0.2);
}
.f8-root .f8-pp-meta b { display: block; font-size: 11.5px; color: #ffffff; }
.f8-root .f8-pp-meta small { font-size: 10px; color: #a7f3d0; }

.f8-root .f8-passive-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}
.f8-root .f8-pass-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.f8-root .f8-ps-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 700;
  color: #cbd5e1;
}
.f8-root .f8-ps-row b { color: #fef08a; font-weight: 900; }
.f8-root .f8-bar {
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  overflow: hidden;
}
.f8-root .f8-bar-fill { height: 100%; border-radius: inherit; transition: width 0.28s ease; }
.f8-root .f8-bar-fill.is-sky { background: linear-gradient(90deg, #0ea5e9, #38bdf8); }
.f8-root .f8-bar-fill.is-gold { background: linear-gradient(90deg, #f59e0b, #fde047); }
.f8-root .f8-bar-fill.is-fire { background: linear-gradient(90deg, #ea580c, #fb7185); }
.f8-root .f8-bar-fill.is-em { background: linear-gradient(90deg, #10b981, #34d399); }

.f8-root .f8-feed-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.f8-root .f8-feed-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 10px 8px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.74);
  color: #cbd5e1;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.f8-root .f8-feed-btn:hover { transform: translateY(-2px); }
.f8-root .f8-feed-btn.is-fish.can {
  border-color: rgba(56, 189, 248, 0.56);
  background: rgba(14, 165, 233, 0.18);
  color: #e0f2fe;
}
.f8-root .f8-feed-btn.is-gold.can {
  border-color: rgba(250, 204, 21, 0.56);
  background: rgba(245, 158, 11, 0.2);
  color: #fef08a;
}
.f8-root .f8-feed-btn.is-shell.can {
  border-color: rgba(52, 211, 153, 0.56);
  background: rgba(16, 185, 129, 0.2);
  color: #a7f3d0;
}
.f8-root .f8-fb-e { font-size: 20px; line-height: 1; }
.f8-root .f8-feed-btn b { font-size: 12px; color: #ffffff; }
.f8-root .f8-feed-btn small { font-size: 10.5px; font-weight: 800; }

.f8-root .f8-max-banner {
  padding: 10px 12px;
  border-radius: 11px;
  background: linear-gradient(90deg, rgba(250, 204, 21, 0.2), rgba(52, 211, 153, 0.18));
  border: 1px solid rgba(250, 204, 21, 0.5);
  color: #fef08a;
  font-size: 12px;
  font-weight: 800;
  text-align: center;
}

/* Shared Action Buttons & Craft Flash */
.f8-root .f8-action-btn {
  width: 100%;
  margin-top: auto;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.f8-root .f8-action-btn.is-craft {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
}
.f8-root .f8-action-btn.is-fire {
  background: linear-gradient(135deg, #fb923c, #ef4444);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(239, 68, 68, 0.34);
}
.f8-root .f8-action-btn.is-equip {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
}
.f8-root .f8-action-btn.is-done {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.36);
  color: #6ee7b7;
  cursor: default;
}
.f8-root .f8-action-btn.is-locked {
  background: rgba(15, 23, 42, 0.72);
  border-color: rgba(148, 163, 184, 0.22);
  color: #94a3b8;
}
.f8-root .f8-action-btn:not(:disabled):hover {
  filter: brightness(1.07);
  transform: translateY(-1px);
}

.f8-root .f8-btn-ghost {
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid rgba(254, 215, 170, 0.38);
  background: rgba(15, 23, 42, 0.72);
  color: #ffedd5;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.f8-root .is-flash {
  animation: f8ForgeFlash 0.85s ease;
}
@keyframes f8ForgeFlash {
  0% { box-shadow: 0 0 0 0 rgba(254, 240, 138, 0.9); filter: brightness(1.3); }
  50% { box-shadow: 0 0 28px 6px rgba(251, 146, 60, 0.75); filter: brightness(1.12); }
  100% { box-shadow: 0 0 0 0 transparent; filter: brightness(1); }
}

@media (max-width: 980px) {
  .f8-root .f8-boat-grid,
  .f8-root .f8-forge-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .f8-root .f8-pet-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .f8-root .f8-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .f8-root .f8-tabs::-webkit-scrollbar { display: none; }
  .f8-root .f8-tabs > * { flex: 0 0 auto; white-space: nowrap; min-height: 38px; }
  .f8-root .f8-ps-top { flex-wrap: wrap; gap: 6px; }
  .f8-root .f8-action-btn,
  .f8-root .f8-btn-ghost {
    white-space: normal;
    min-height: 38px;
  }
  .f8-root .f8-boat-grid,
  .f8-root .f8-forge-grid,
  .f8-root .f8-passive-grid,
  .f8-root .f8-feed-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 440px) {
  .f8-root .f8-halo-milestones {
    grid-template-columns: 1fr;
  }
  .f8-root .f8-ps-pedestal {
    min-height: 176px;
  }
}
@media (max-height: 500px) and (min-width: 600px) {
  .f8-root .f8-pet-layout {
    grid-template-columns: 230px minmax(0, 1fr);
    gap: 10px;
  }
  .f8-root .f8-ps-pedestal {
    min-height: 164px;
  }
}
`;
