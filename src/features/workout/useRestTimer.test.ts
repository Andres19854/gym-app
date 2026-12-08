import { act, renderHook } from '@testing-library/react';
import { useRestTimer } from './useRestTimer';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

test('cuenta atrás, suma tiempo y avisa una vez al terminar', () => {
  const onFinish = vi.fn();
  const { result } = renderHook(() => useRestTimer(onFinish));
  expect(result.current.running).toBe(false);
  act(() => result.current.start(90));
  expect(result.current).toMatchObject({ running: true, remainingSec: 90, totalSec: 90 });
  act(() => vi.advanceTimersByTime(30_000));
  expect(result.current.remainingSec).toBe(60);
  act(() => result.current.add(15));
  expect(result.current.remainingSec).toBe(75);
  act(() => vi.advanceTimersByTime(75_000));
  expect(result.current.running).toBe(false);
  expect(onFinish).toHaveBeenCalledTimes(1);
});

test('sobrevive a un remontaje (recarga) gracias a localStorage', () => {
  const first = renderHook(() => useRestTimer());
  act(() => first.result.current.start(60));
  act(() => vi.advanceTimersByTime(10_000));
  first.unmount();
  const second = renderHook(() => useRestTimer());
  expect(second.result.current).toMatchObject({ running: true, remainingSec: 50 });
});

test('Saltar lo detiene y limpia el almacenamiento', () => {
  const { result } = renderHook(() => useRestTimer());
  act(() => result.current.start(60));
  act(() => result.current.skip());
  expect(result.current.running).toBe(false);
  expect(localStorage.getItem('gym-rest-timer')).toBeNull();
});
