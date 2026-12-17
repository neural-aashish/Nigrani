import { useIsFetching } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function GlobalQueryLoadingBar() {
  const isFetching = useIsFetching();
  if (!isFetching) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading data"
      aria-valuetext="Fetching live records"
      className="fixed top-0 left-0 right-0 z-50 h-0.5 overflow-hidden bg-emerald-950/20 pointer-events-none"
    >
      <div className="route-rail-indicator h-full w-1/2 bg-[#10B981]" />
    </div>
  );
}

export function ScrollProgressHairline() {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
      document.documentElement.style.setProperty('--scroll-progress', '0');
      return undefined;
    }

    let rafId = null;

    const updateProgress = () => {
      rafId = null;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      document.documentElement.style.setProperty('--scroll-progress', String(progress));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.documentElement.style.setProperty('--scroll-progress', '0');
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-16 left-0 right-0 z-30 h-[2px] bg-emerald-950/10 pointer-events-none"
    >
      <div className="scroll-hairline-bar h-full w-full bg-[#059669]" />
    </div>
  );
}

export function ScrollReveal({ children, className = '' }) {
  const ref = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setRevealed(true);
      return undefined;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return undefined;
    }

    const checkPosition = () => {
      const rect = node.getBoundingClientRect();
      const inComfortZone = rect.top <= window.innerHeight * 0.78;
      const nearDocBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24;
      const fitsBottom = rect.bottom <= window.innerHeight * 0.96 && rect.top < window.innerHeight;
      if (inComfortZone || nearDocBottom || fitsBottom) {
        setRevealed(true);
        return true;
      }
      return false;
    };

    if (checkPosition()) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || checkPosition()) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '0px 0px -22% 0px', threshold: 0.01 }
    );

    observer.observe(node);

    const onScrollFallback = () => {
      if (checkPosition()) {
        observer.disconnect();
        window.removeEventListener('scroll', onScrollFallback);
      }
    };
    window.addEventListener('scroll', onScrollFallback, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScrollFallback);
    };
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      data-reveal-block="true"
      data-revealed={revealed ? 'true' : 'false'}
      className={className}
    >
      {children}
    </div>
  );
}

export function BootLoadingBanner({ ready = false }) {
  const reducedMotion = usePrefersReducedMotion();
  const [visible, setVisible] = useState(() => {
    if (reducedMotion || typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('nigrani_boot_seen') !== '1';
    } catch {
      return false;
    }
  });
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!visible) return undefined;
    const minTimer = setTimeout(() => {
      if (ready) {
        setExiting(true);
      }
    }, 520);
    return () => clearTimeout(minTimer);
  }, [visible, ready]);

  useEffect(() => {
    if (!visible || !ready) return undefined;
    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, 560);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      try {
        window.sessionStorage.setItem('nigrani_boot_seen', '1');
      } catch {
        // ignore
      }
    }, 860);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, ready]);

  if (!visible) return null;

  return (
    <div
      aria-hidden={exiting}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#044E31] via-[#065F46] to-[#0A6847] text-white transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-sm px-6 space-y-4">
        <div className="flex items-center justify-between font-mono text-xs text-emerald-100/80">
          <span>NIGRANI AI</span>
          <span>INITIALIZING VERIFICATION PORTAL</span>
        </div>
        <div className="h-1.5 w-full bg-emerald-950/60 overflow-hidden rounded-[2px]">
          <div className="boot-bar-fill h-full w-full bg-gradient-to-r from-[#34D399] to-white" />
        </div>
        <p className="font-mono text-[11px] text-emerald-100/80">
          Connecting registry, MongoDB ledger, and verification services...
        </p>
      </div>
    </div>
  );
}
