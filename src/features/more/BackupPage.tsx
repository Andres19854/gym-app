import { useState } from 'react';
import { exportBackup, importBackup, markBackupDone } from '../../db/backup';
import { useSettings } from '../../db/settings';
import { backupFileName, summarizeBackup, validateBackup, type BackupFile } from '../../domain/backup';
import { formatDate } from '../../domain/format';

export function BackupPage() {
  const settings = useSettings();
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleExport(includePhotos: boolean) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const backup = await exportBackup(includePhotos);
      const json = JSON.stringify(backup);
      const fileName = backupFileName(backup.exportedAt);
      const file = new File([json], fileName, { type: 'application/json' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        // iPhone/Android: hoja de compartir (Archivos, Drive…). Solo cuenta como copia hecha si se completa.
        try {
          await navigator.share({ files: [file], title: fileName });
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') return;
          throw e;
        }
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      await markBackupDone();
      setMessage('Copia exportada. Guárdala en un lugar seguro, por ejemplo en Google Drive.');
    } catch (e) {
      console.error(e);
      setError('No se pudo exportar la copia.');
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(file: File) {
    setError(null);
    setMessage(null);
    setPending(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setError('No se pudo leer el archivo');
      return;
    }
    const result = validateBackup(parsed);
    if (result.ok) setPending(result.backup);
    else setError(result.error);
  }

  async function confirmImport() {
    if (!pending) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await importBackup(pending);
      setPending(null);
      setMessage('Datos restaurados correctamente.');
    } catch (e) {
      console.error(e);
      setError('No se pudo importar la copia. Tus datos no se han modificado.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Copia de seguridad</h1>
      </header>
      <p className="muted">
        Tus datos solo están en este móvil. Exporta una copia de vez en cuando y guárdala fuera (Drive, correo…) para no perderlos si
        cambias de móvil o borras el navegador.
      </p>
      <p>Última copia: {settings.lastBackupAt ? formatDate(settings.lastBackupAt) : 'nunca'}</p>
      <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void handleExport(true)}>
        Exportar todo (con fotos)
      </button>
      <button className="btn btn-block" disabled={busy} onClick={() => void handleExport(false)}>
        Exportar sin fotos
      </button>

      <h2 style={{ marginTop: 24 }}>Restaurar</h2>
      <label className="btn btn-block">
        Elegir archivo…
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Archivo de copia"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
      </label>
      {pending && (
        <div className="card" style={{ marginTop: 12 }}>
          <p>
            La copia del {formatDate(pending.exportedAt)} contiene {summarizeBackup(pending)}.
          </p>
          <p className="banner banner-warning">
            Se reemplazarán los datos actuales{pending.includesPhotos ? '' : ' (tus fotos actuales se conservan)'}.
          </p>
          <button className="btn btn-danger btn-block" disabled={busy} onClick={() => void confirmImport()}>
            Reemplazar mis datos
          </button>
          <button className="btn btn-block" onClick={() => setPending(null)}>
            Cancelar
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
    </>
  );
}
