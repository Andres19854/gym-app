import { useState } from 'react';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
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
  // Copia ya preparada cuyo share caducó (iOS): se comparte con un gesto nuevo.
  const [ready, setReady] = useState<File | null>(null);

  function download(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function finishBackup() {
    await markBackupDone();
    setReady(null);
    setMessage('Copia exportada. Guárdala en un lugar seguro, por ejemplo en Google Drive.');
  }

  function handleSaveReady() {
    const file = ready;
    if (!file) return;
    setError(null);
    setBusy(true);
    // share() se llama de forma síncrona dentro del clic para tener activación de usuario fresca.
    navigator
      .share({ files: [file], title: file.name })
      .then(finishBackup, async (e: unknown) => {
        if ((e as Error)?.name === 'AbortError') return;
        console.error(e);
        download(file);
        await finishBackup();
      })
      .catch((e) => {
        console.error(e);
        setError('No se pudo exportar la copia.');
      })
      .finally(() => setBusy(false));
  }

  async function handleExport(includePhotos: boolean) {
    setBusy(true);
    setError(null);
    setMessage(null);
    setReady(null);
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
          const name = (e as Error)?.name;
          if (name === 'AbortError') return;
          if (name === 'NotAllowedError') {
            setReady(file);
            return;
          }
          throw e;
        }
      } else {
        download(file);
      }
      await finishBackup();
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
      <p className="lead">
        Tus datos solo están en este móvil. Exporta una copia de vez en cuando y guárdala fuera (Drive, correo…) para no perderlos si
        cambias de móvil o borras el navegador.
      </p>
      <div className="card backup-status">
        <span className={`tile-icon ${settings.lastBackupAt ? 'is-success' : 'is-gold'}`} aria-hidden="true">
          <Icon name={settings.lastBackupAt ? 'check' : 'alert'} size={20} />
        </span>
        <p>Última copia: {settings.lastBackupAt ? formatDate(settings.lastBackupAt) : 'nunca'}</p>
      </div>
      <h2 className="section-title">Exportar</h2>
      <button className="btn btn-primary btn-block btn-lg" disabled={busy} onClick={() => void handleExport(true)}>
        <Icon name="save" size={18} />
        Exportar todo (con fotos)
      </button>
      <button className="btn btn-block" disabled={busy} onClick={() => void handleExport(false)}>
        Exportar sin fotos
      </button>

      <h2 className="section-title" style={{ marginTop: 32 }}>Restaurar</h2>
      <p className="hint">
        <Icon name="info" size={16} />
        <span>Elige un archivo de copia (.json) exportado antes. Verás lo que contiene antes de reemplazar nada.</span>
      </p>
      <label className="btn btn-block">
        <Icon name="upload" size={18} />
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
        <div className="card mt-4">
          <p>
            La copia del {formatDate(pending.exportedAt)} contiene {summarizeBackup(pending)}.
          </p>
          <p className="banner banner-warning">
            Se reemplazarán los datos actuales{pending.includesPhotos ? '' : ' (tus fotos actuales se conservan)'}.
          </p>
          <button className="btn btn-danger btn-block" disabled={busy} onClick={() => void confirmImport()}>
            Reemplazar mis datos
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setPending(null)}>
            Cancelar
          </button>
        </div>
      )}
      {ready && (
        <div className="card mt-4">
          <p role="status">La copia está lista.</p>
          <button className="btn btn-primary btn-block" disabled={busy} onClick={handleSaveReady}>
            Guardar copia
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="notice">
          <Icon name="check" size={18} />
          {message}
        </p>
      )}
      {error && <ErrorAlert>{error}</ErrorAlert>}
    </>
  );
}
