import Phaser from 'phaser';
import { memo, useEffect, useRef, useState } from 'react';
import { useGame } from '../store';
import { WorldScene } from './WorldScene';

function isLowMemoryMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const dm = typeof navigator !== 'undefined' ? (navigator as any).deviceMemory : undefined;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (typeof dm === 'number' && dm <= 4) || window.innerWidth <= 820;
}

export const PhaserGame = memo(function PhaserGame() {
  const ref = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const parent = ref.current!;
    const mobile = isLowMemoryMobileDevice();
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      pixelArt: false,
      antialias: !mobile,
      roundPixels: false,
      backgroundColor: '#256c85',
      banner: false,
      render: {
        antialias: !mobile,
        antialiasGL: !mobile,
        pixelArt: false,
        roundPixels: false,
        // Tắt preserveDrawingBuffer giúp giảm phân nửa băng thông GPU & ngăn văng WebGL trên iOS/Android
        // (Chụp ảnh PhotoMode đã dùng game.renderer.snapshot trực tiếp!)
        preserveDrawingBuffer: false,
        powerPreference: mobile ? 'default' : 'high-performance',
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER,
        width: '100%',
        height: '100%',
        expandParent: true,
        autoRound: true,
      },
      physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
      input: { activePointers: 3 },
      scene: [WorldScene],
    });

    const canvas = game.canvas;
    if (canvas) {
      canvas.style.imageRendering = 'auto';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
      console.warn('[PhaserGame] WebGL context lost — tạm dừng và chờ GPU khôi phục');
      try {
        const sc = game.scene?.getScene('WorldScene');
        if (sc && sc.scene.isActive()) sc.scene.pause();
      } catch {}
    };

    const onContextRestored = () => {
      setContextLost(false);
      console.info('[PhaserGame] WebGL context restored — khởi động lại khung cảnh');
      useGame.getState().toast('✨ Đã khôi phục đồ họa thế giới!', 'ok');
      try {
        const sc = game.scene?.getScene('WorldScene');
        if (sc) sc.scene.restart();
      } catch {}
    };

    canvas?.addEventListener('webglcontextlost', onContextLost, false);
    canvas?.addEventListener('webglcontextrestored', onContextRestored, false);

    let destroyed = false;
    let orientTimer: number | undefined;
    const syncViewport = () => {
      if (destroyed || !parent || !game.scale) return;
      const vv = window.visualViewport;
      const w = Math.max(1, Math.floor(parent.clientWidth || vv?.width || window.innerWidth));
      const h = Math.max(1, Math.floor(parent.clientHeight || vv?.height || window.innerHeight));
      if (w !== game.scale.width || h !== game.scale.height) {
        game.scale.resize(w, h);
      }
    };
    const onOrientation = () => {
      if (orientTimer !== undefined) window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(syncViewport, 120);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncViewport) : null;
    ro?.observe(parent);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', syncViewport);

    return () => {
      destroyed = true;
      if (orientTimer !== undefined) window.clearTimeout(orientTimer);
      canvas?.removeEventListener('webglcontextlost', onContextLost, false);
      canvas?.removeEventListener('webglcontextrestored', onContextRestored, false);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      ro?.disconnect();
      game.destroy(true);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="game-canvas"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', overflow: 'hidden', touchAction: 'none' }}
    >
      {contextLost && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            display: 'grid',
            placeItems: 'center',
            background: 'rgba(6, 14, 28, 0.85)',
            color: '#e2e8f0',
            fontWeight: 800,
            fontSize: 14,
            textAlign: 'center',
            padding: 20,
          }}
        >
          <div>
            <div style={{ fontSize: 28, marginBottom: 8 }}>🌊</div>
            <div>Đang khôi phục đồ họa hồ câu…</div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                marginTop: 12,
                padding: '8px 16px',
                borderRadius: 10,
                border: '1px solid rgba(56, 189, 248, 0.5)',
                background: 'rgba(14, 165, 233, 0.25)',
                color: '#e0f2fe',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Tải lại ngay nếu chờ lâu
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
