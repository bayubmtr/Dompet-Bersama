import { useRef, useState, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * PullToRefresh - Wrapper komponen yang menambahkan gesture pull-down untuk refresh.
 * 
 * Props:
 * - onRefresh: async () => void  — fungsi yang dipanggil saat refresh
 * - children: ReactNode
 */
export default function PullToRefresh({ onRefresh, children }) {
  const [pullY, setPullY] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startY = useRef(null);
  const containerRef = useRef(null);
  const THRESHOLD = 72; // px sebelum trigger refresh

  const handleTouchStart = useCallback((e) => {
    const el = containerRef.current;
    if (!el) return;
    // Hanya trigger jika scroll posisi di atas
    if (el.scrollTop > 0) return;
    startY.current = e.touches[0].clientY;
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (startY.current === null) return;
    const delta = e.touches[0].clientY - startY.current;
    if (delta <= 0) { setPullY(0); return; }
    // Resistance: semakin jauh semakin lambat
    const resistance = Math.min(delta * 0.45, THRESHOLD + 20);
    setPullY(resistance);
  }, []);

  const handleTouchEnd = useCallback(async () => {
    if (pullY >= THRESHOLD && !isRefreshing) {
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }
    startY.current = null;
    setPullY(0);
  }, [pullY, isRefreshing, onRefresh]);

  const progress = Math.min(pullY / THRESHOLD, 1);

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      {/* Pull indicator */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, right: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: Math.max(pullY, isRefreshing ? 52 : 0),
        overflow: 'hidden',
        transition: isRefreshing || pullY === 0 ? 'height .25s ease' : 'none',
        pointerEvents: 'none',
        zIndex: 10,
      }}>
        <div style={{
          opacity: isRefreshing ? 1 : progress,
          transform: `scale(${0.5 + progress * 0.5}) rotate(${progress * 180}deg)`,
          transition: isRefreshing ? 'none' : 'transform .1s',
          color: 'var(--accent)',
        }}>
          <RefreshCw size={22} className={isRefreshing ? 'animate-spin' : ''} />
        </div>
      </div>

      {/* Content area */}
      <div
        ref={containerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform: `translateY(${isRefreshing ? 52 : pullY}px)`,
          transition: isRefreshing || pullY === 0 ? 'transform .25s ease' : 'none',
          height: '100%',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {children}
      </div>
    </div>
  );
}
