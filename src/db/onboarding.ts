import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { getSettings, updateSettings } from './settings';
import type { TipId } from './types';

/**
 * La bienvenida sale sola solo si la app no se ha usado nunca: sin entrenos (tampoco uno en curso), sin rutinas,
 * sin registros corporales ni fotos, sin ejercicios propios y sin haberla saltado o terminado antes.
 */
export async function shouldShowWelcome(): Promise<boolean> {
  if ((await getSettings()).onboardingDone) return false;
  const counts = await Promise.all([db.workouts.count(), db.routines.count(), db.bodyLogs.count(), db.photos.count()]);
  if (counts.some((n) => n > 0)) return false;
  return (await db.exercises.filter((e) => e.isCustom).count()) === 0;
}

export async function completeWelcome(): Promise<void> {
  await updateSettings({ onboardingDone: true });
}

export async function dismissTip(id: TipId): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const dismissed = (await getSettings()).tipsDismissed ?? [];
    if (!dismissed.includes(id)) await updateSettings({ tipsDismissed: [...dismissed, id] });
  });
}

export async function resetTips(): Promise<void> {
  await updateSettings({ tipsDismissed: [] });
}

/** `undefined` mientras carga: así nada parpadea antes de saber la respuesta. */
export function useShouldShowWelcome(): boolean | undefined {
  return useLiveQuery(() => shouldShowWelcome(), []);
}

/** `false` mientras carga, para que un consejo ya cerrado no aparezca ni un instante. */
export function useTipVisible(id: TipId): boolean {
  return useLiveQuery(async () => !((await getSettings()).tipsDismissed ?? []).includes(id), [id]) ?? false;
}
