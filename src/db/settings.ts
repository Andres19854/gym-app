import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  unit: 'kg',
  defaultRestSec: 90,
  defaultIncrementKg: 2.5,
  barKg: 20,
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  vibration: true,
};

// Copia nueva con los valores por defecto para lo que falte en lo guardado (nunca se reparte DEFAULT_SETTINGS).
function withDefaults(stored?: Partial<Settings>): Settings {
  return { ...DEFAULT_SETTINGS, availablePlatesKg: [...DEFAULT_SETTINGS.availablePlatesKg], ...stored };
}

export async function getSettings(): Promise<Settings> {
  return withDefaults(await db.settings.get('settings'));
}

/**
 * Cambia solo los campos de `patch`, sin leer-modificar-escribir: dos cambios seguidos (la unidad y la bienvenida vista,
 * por ejemplo) nunca se pisan. Si el registro aún no existe, lo crea con los valores por defecto.
 */
export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    if ((await db.settings.update('settings', patch)) === 0) await db.settings.put({ ...withDefaults(), ...patch, id: 'settings' });
  });
}

const INITIAL_SETTINGS = withDefaults();

export function useSettings(): Settings {
  return useLiveQuery(() => getSettings(), [], INITIAL_SETTINGS);
}
