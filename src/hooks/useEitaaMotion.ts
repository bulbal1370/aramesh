import {useEffect, useState} from 'react';
import {getEitaaWebApp} from '../lib/eitaaSdk';

/**
 * Gentle low-pass damped motion parallax powered by Eitaa DeviceOrientation / Accelerometer.
 * Automatically stops on unmount, hidden tab, or when prefers-reduced-motion is enabled.
 */
export function useEitaaMotionParallax(enabled: boolean): {x: number; y: number; active: boolean} {
  const [offset, setOffset] = useState<{x: number; y: number; active: boolean}>({
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setOffset({x: 0, y: 0, active: false});
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const wa = getEitaaWebApp();
    if (!wa) return;

    let startedOri = false;
    let startedAcc = false;
    let pollId: number | null = null;
    let curX = 0;
    let curY = 0;

    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

    const startPolling = (mode: 'ori' | 'acc') => {
      pollId = window.setInterval(() => {
        if (document.hidden) return;
        const app = getEitaaWebApp();
        if (!app) return;
        let targetX = 0;
        let targetY = 0;
        if (mode === 'ori' && app.DeviceOrientation?.isStarted) {
          targetX = clamp((Number(app.DeviceOrientation.gamma || 0) / 30) * 14, -14, 14);
          targetY = clamp(((Number(app.DeviceOrientation.beta || 0) - 40) / 30) * 10, -10, 10);
        } else if (mode === 'acc' && app.Accelerometer?.isStarted) {
          targetX = clamp(Number(app.Accelerometer.x || 0) * -2.2, -14, 14);
          targetY = clamp(Number(app.Accelerometer.y || 0) * 1.8, -10, 10);
        }
        curX += (targetX - curX) * 0.22;
        curY += (targetY - curY) * 0.22;
        setOffset({x: Number(curX.toFixed(2)), y: Number(curY.toFixed(2)), active: true});
      }, 120);
    };

    try {
      if (wa.DeviceOrientation) {
        wa.DeviceOrientation.start({refresh_rate: 120, need_absolute: false}, (ok) => {
          if (ok) {
            startedOri = true;
            startPolling('ori');
          } else if (wa.Accelerometer) {
            wa.Accelerometer.start({refresh_rate: 120}, (accOk) => {
              if (accOk) {
                startedAcc = true;
                startPolling('acc');
              }
            });
          }
        });
      } else if (wa.Accelerometer) {
        wa.Accelerometer.start({refresh_rate: 120}, (accOk) => {
          if (accOk) {
            startedAcc = true;
            startPolling('acc');
          }
        });
      }
    } catch {
      // ignore unsupported devices
    }

    return () => {
      if (pollId !== null) window.clearInterval(pollId);
      try {
        if (startedOri) wa.DeviceOrientation?.stop();
        if (startedAcc) wa.Accelerometer?.stop();
      } catch {
        // ignore
      }
      setOffset({x: 0, y: 0, active: false});
    };
  }, [enabled]);

  return offset;
}
