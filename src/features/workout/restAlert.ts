let shared: AudioContext | null = null;

function audioConstructor(): typeof AudioContext | undefined {
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

// Devuelve el contexto compartido (lo crea si falta) y lo reanuda si está suspendido.
function sharedContext(): AudioContext | null {
  if (!shared) {
    const Ctx = audioConstructor();
    if (!Ctx) return null;
    shared = new Ctx();
  }
  // iOS puede dejarlo en 'interrupted' además de 'suspended'.
  if (shared.state !== 'running') shared.resume().catch(() => {});
  return shared;
}

// Llamar desde un gesto del usuario (un toque) para que el audio no quede bloqueado.
export function unlockRestAudio(): void {
  try {
    sharedContext();
  } catch {
    // Sin audio disponible: no hacemos nada.
  }
}

export function restFinishedAlert(vibration: boolean): void {
  if (vibration && typeof navigator.vibrate === 'function') navigator.vibrate([200, 100, 200]);
  try {
    const ctx = sharedContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Sin audio disponible: basta con la vibración.
  }
}

// Solo para tests: olvida el contexto compartido entre casos.
export function __resetRestAudioForTests(): void {
  shared = null;
}
