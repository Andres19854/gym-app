import { useCallback, useEffect, useRef, useState } from 'react';
import { unlockRestAudio } from './restAlert';

const KEY = 'gym-rest-timer';

interface Stored {
  endAt: number;
  totalSec: number;
}

export interface RestTimerState {
  running: boolean;
  remainingSec: number;
  totalSec: number;
  start: (sec: number) => void;
  add: (sec: number) => void;
  skip: () => void;
}

function read(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    const value = raw ? (JSON.parse(raw) as Stored) : null;
    return value && value.endAt > Date.now() ? value : null;
  } catch {
    return null;
  }
}

function write(value: Stored | null): void {
  if (value) localStorage.setItem(KEY, JSON.stringify(value));
  else localStorage.removeItem(KEY);
}

export function useRestTimer(onFinish?: () => void): RestTimerState {
  const [state, setState] = useState<Stored | null>(read);
  const [now, setNow] = useState(() => Date.now());
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    if (!state) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= state.endAt) {
        write(null);
        setState(null);
        finishRef.current?.();
      }
    };
    tick();
    const handle = setInterval(tick, 250);
    return () => clearInterval(handle);
  }, [state]);

  const start = useCallback((sec: number) => {
    unlockRestAudio();
    const value = { endAt: Date.now() + sec * 1000, totalSec: sec };
    write(value);
    setNow(Date.now());
    setState(value);
  }, []);

  const add = useCallback((sec: number) => {
    setState((current) => {
      if (!current) return current;
      const value = { endAt: Math.max(Date.now(), current.endAt + sec * 1000), totalSec: Math.max(1, current.totalSec + sec) };
      write(value);
      return value;
    });
  }, []);

  const skip = useCallback(() => {
    write(null);
    setState(null);
  }, []);

  const remainingSec = state ? Math.max(0, Math.ceil((state.endAt - now) / 1000)) : 0;
  return { running: state !== null, remainingSec, totalSec: state?.totalSec ?? 0, start, add, skip };
}
