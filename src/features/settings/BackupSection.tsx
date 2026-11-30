import { useRef, useState } from 'react';
import { BackupError } from '../../domain/backup';
import { deliverFile, exportBackup, importBackup, readBackup, type BackupPreview } from '../../data/backup';
import { countGarments } from '../../data/repositories/garments';
import { useLiveQuery } from '../../data/useLiveQuery';

type Status = { kind: 'ok' | 'error'; text: string } | null;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Exportar e importar el armario como .zip (datos + fotos). */
export function BackupSection() {
  const garments = useLiveQuery(countGarments, []);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState<BackupPreview | null>(null);

  const doExport = async () => {
    setBusy('export');
    setStatus(null);
    try {
      const file = await exportBackup();
      const how = await deliverFile(file);
      if (how !== 'cancelled') {
        setStatus({ kind: 'ok', text: `Respaldo listo: ${file.name} (${(file.size / 1_048_576).toFixed(1)} MB).` });
      }
    } catch (e) {
      console.error(e);
      setStatus({ kind: 'error', text: 'No se pudo crear el respaldo. Inténtalo de nuevo.' });
    } finally {
      setBusy(null);
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setStatus(null);
    try {
      setPending(await readBackup(file));
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof BackupError ? e.message : 'No se pudo leer el archivo.' });
    } finally {
      if (input.current) input.current.value = '';
    }
  };

  const confirmImport = async () => {
    if (!pending) return;
    setBusy('import');
    try {
      const r = await importBackup(pending);
      setPending(null);
      setStatus({
        kind: 'ok',
        text: `Respaldo restaurado: ${plural(r.garments, 'prenda', 'prendas')} y ${plural(r.outfits, 'outfit', 'outfits')}.`,
      });
    } catch (e) {
      console.error(e);
      setStatus({ kind: 'error', text: 'No se pudo restaurar el respaldo. Tu armario no cambió.' });
    } finally {
      setBusy(null);
    }
  };

  const m = pending?.manifest;

  return (
    <section className="section">
      <h2 className="section__title">Respaldo</h2>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 14 }}>
          Guarda tu armario (prendas, fotos, outfits, historial y plan) en un archivo .zip, por si cambias o pierdes el teléfono.
        </span>
        <div className="account-actions">
          <button type="button" className="btn btn--primary" onClick={doExport} disabled={busy !== null || !garments}>
            {busy === 'export' ? 'Preparando…' : 'Exportar respaldo'}
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => input.current?.click()} disabled={busy !== null}>
            Importar respaldo
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".zip,application/zip"
          className="visually-hidden"
          aria-label="Archivo de respaldo"
          tabIndex={-1}
          onChange={(e) => void pick(e.target.files?.[0])}
        />

        {m && (
          <div className="notice notice--error" role="alertdialog" aria-label="Confirmar importación" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>
              Este respaldo{m.userName ? ` de ${m.userName}` : ''} tiene {plural(m.garments.length, 'prenda', 'prendas')} y{' '}
              {plural(m.outfits.length, 'outfit', 'outfits')}. <strong>Reemplazará tu armario actual</strong>
              {garments ? ` (${plural(garments, 'prenda', 'prendas')})` : ''}. No se puede deshacer.
            </span>
            <div className="account-actions">
              <button type="button" className="btn btn--secondary" onClick={() => setPending(null)} disabled={busy !== null}>
                Cancelar
              </button>
              <button type="button" className="btn btn--primary" onClick={confirmImport} disabled={busy !== null}>
                {busy === 'import' ? 'Restaurando…' : 'Reemplazar'}
              </button>
            </div>
          </div>
        )}

        {status && (
          <p className={`notice${status.kind === 'error' ? ' notice--error' : ''}`} role="status" style={{ margin: 0 }}>
            {status.text}
          </p>
        )}
      </div>
    </section>
  );
}
