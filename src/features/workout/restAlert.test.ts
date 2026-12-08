import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { __resetRestAudioForTests, restFinishedAlert, unlockRestAudio } from './restAlert';

class FakeGain {
  gain = { value: 0 };
  connect = vi.fn((target: unknown) => target);
}

class FakeOscillator {
  frequency = { value: 0 };
  connect = vi.fn((target: unknown) => target);
  start = vi.fn();
  stop = vi.fn();
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: 'running' | 'suspended' | 'interrupted' = 'suspended';
  currentTime = 0;
  destination = {};
  oscillators: FakeOscillator[] = [];
  resume = vi.fn(() => Promise.resolve());
  close = vi.fn(() => Promise.resolve());

  constructor() {
    FakeAudioContext.instances.push(this);
  }
  createOscillator() {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc;
  }
  createGain() {
    return new FakeGain();
  }
}

beforeEach(() => {
  FakeAudioContext.instances = [];
  __resetRestAudioForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (navigator as Partial<Navigator>).vibrate;
  __resetRestAudioForTests();
});

test('vibra con el patrón [200, 100, 200] solo si vibration es true', () => {
  const vibrate = vi.fn();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });

  restFinishedAlert(true);
  expect(vibrate).toHaveBeenCalledTimes(1);
  expect(vibrate).toHaveBeenCalledWith([200, 100, 200]);

  restFinishedAlert(false);
  expect(vibrate).toHaveBeenCalledTimes(1);
});

test('no lanza si no existe AudioContext', () => {
  vi.stubGlobal('AudioContext', undefined);
  vi.stubGlobal('webkitAudioContext', undefined);
  expect(() => restFinishedAlert(false)).not.toThrow();
  expect(() => unlockRestAudio()).not.toThrow();
});

test('el pitido crea un oscilador, lo arranca y lo para, sin cerrar el contexto', () => {
  vi.stubGlobal('AudioContext', FakeAudioContext);
  restFinishedAlert(false);

  const [ctx] = FakeAudioContext.instances;
  expect(ctx.oscillators).toHaveLength(1);
  const [osc] = ctx.oscillators;
  expect(osc.frequency.value).toBe(880);
  expect(osc.start).toHaveBeenCalledTimes(1);
  expect(osc.stop).toHaveBeenCalledWith(0.25);
  expect(ctx.close).not.toHaveBeenCalled();
});

test('dos avisos reutilizan el mismo contexto', () => {
  vi.stubGlobal('AudioContext', FakeAudioContext);
  restFinishedAlert(false);
  restFinishedAlert(false);

  expect(FakeAudioContext.instances).toHaveLength(1);
  expect(FakeAudioContext.instances[0].oscillators).toHaveLength(2);
});

test('unlockRestAudio reanuda un contexto suspendido y reutilízalo después', () => {
  vi.stubGlobal('AudioContext', FakeAudioContext);
  unlockRestAudio();

  const [ctx] = FakeAudioContext.instances;
  expect(ctx.resume).toHaveBeenCalledTimes(1);

  restFinishedAlert(false);
  expect(FakeAudioContext.instances).toHaveLength(1);
});

test('reanuda también un contexto interrumpido (iOS) y no falla si resume() es rechazado', async () => {
  vi.stubGlobal('AudioContext', FakeAudioContext);
  unlockRestAudio();
  const [ctx] = FakeAudioContext.instances;
  ctx.state = 'interrupted';
  ctx.resume.mockImplementation(() => Promise.reject(new Error('no')));
  expect(() => unlockRestAudio()).not.toThrow();
  expect(ctx.resume).toHaveBeenCalledTimes(2);
  await Promise.resolve();
  ctx.state = 'running';
  unlockRestAudio();
  expect(ctx.resume).toHaveBeenCalledTimes(2);
});
