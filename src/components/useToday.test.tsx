import { act, renderHook } from '@testing-library/react';
import { useToday } from './useToday';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 23));
});
afterEach(() => vi.useRealTimers());

test('pasa al día siguiente al volver a la app (visibilitychange o focus)', () => {
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe('2026-12-09');

  vi.setSystemTime(at(2026, 12, 10, 7));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(result.current).toBe('2026-12-10');

  vi.setSystemTime(at(2026, 12, 11, 7));
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(result.current).toBe('2026-12-11');
});

test('deja de escuchar al desmontarse', () => {
  const remove = vi.spyOn(document, 'removeEventListener');
  const { unmount } = renderHook(() => useToday());
  unmount();
  expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
});

test('cambia de día a medianoche aunque la app siga en primer plano, y vuelve a armarse', () => {
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(at(2026, 12, 9, 23));
  const { result, unmount } = renderHook(() => useToday());
  expect(result.current).toBe('2026-12-09');
  act(() => {
    vi.advanceTimersByTime(60 * 60 * 1000 + 1000); // 00:00:01 del día 10
  });
  expect(result.current).toBe('2026-12-10');
  act(() => {
    vi.advanceTimersByTime(24 * 60 * 60 * 1000);
  });
  expect(result.current).toBe('2026-12-11');
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
