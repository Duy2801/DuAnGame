import Phaser from 'phaser';
import { useEffect, useRef } from 'react';
import { WorldScene } from './WorldScene';

export function PhaserGame() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = ref.current!;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      pixelArt: false,
      antialias: true,
      roundPixels: false,
      backgroundColor: '#256c85',
      banner: false,
      render: {
        antialias: true,
        antialiasGL: true,
        pixelArt: false,
        roundPixels: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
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

    if (game.canvas) {
      game.canvas.style.imageRendering = 'auto';
      game.canvas.style.width = '100%';
      game.canvas.style.height = '100%';
      game.canvas.style.display = 'block';
    }

    const syncViewport = () => {
      if (!parent || !game.scale) return;
      const vv = window.visualViewport;
      const w = Math.max(1, Math.floor(parent.clientWidth || vv?.width || window.innerWidth));
      const h = Math.max(1, Math.floor(parent.clientHeight || vv?.height || window.innerHeight));
      if (w !== game.scale.width || h !== game.scale.height) {
        game.scale.resize(w, h);
      }
    };
    const onOrientation = () => window.setTimeout(syncViewport, 120);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncViewport) : null;
    ro?.observe(parent);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', syncViewport);

    return () => {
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
    />
  );
}
