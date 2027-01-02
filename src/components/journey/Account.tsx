import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import type { Lang } from '@/i18n';
import type { PrivateConflict, PrivateLegacyArchive, PrivateStore } from '@/lib/private';
import type { Run } from './Records';

export function ExportControl({ store, run, lang }: { store: PrivateStore; run: Run; lang: Lang }) {
  const id = lang === 'id';
  async function download() {
    const data = await store.export();
    const href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.download = 'ramadan-' + data.exportedAt.slice(0, 10) + '.json';
    link.href = href;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return <>
    <p>{id ? 'Ekspor berisi data pribadi. Simpan di tempat aman.' : 'Exports contain private data. Keep them safe.'}</p>
    <Button onClick={() => run(download)}>{id ? 'Ekspor data pribadi' : 'Export private data'}</Button>
  </>;
}

export function Account({ store, conflicts, lang, run }: {
  store: PrivateStore; conflicts: PrivateConflict[]; lang: Lang; run: Run;
}) {
  const id = lang === 'id';
  const { signOut } = useAuth();
  const [legacy, setLegacy] = useState<PrivateLegacyArchive>();
  const [importCount, setImportCount] = useState<number>();
  const [declined, setDeclined] = useState(false);
  const guest = store.owner.kind === 'guest';

  return <section className="space-y-3">
    <ExportControl store={store} run={run} lang={lang} />
    {guest ? <>
      <p>{id ? 'Data tamu bisa hilang jika penyimpanan browser dihapus.' : 'Clearing browser storage can erase guest data.'}</p>
      <Link className="underline" to={'/auth?lang=' + lang}>{id ? 'Masuk dengan Google' : 'Sign in with Google'}</Link>
      <div><Button variant="outline" onClick={() => {
        if (confirm(id ? 'Hapus semua catatan tamu di perangkat ini?' : 'Delete all guest records on this device?')) {
          void run(() => store.clearLocal(true));
        }
      }}>{id ? 'Hapus data tamu' : 'Clear guest records'}</Button></div>
    </> : <>
      <p>{id ? 'Salin catatan tamu perangkat ini ke akun aktif? Salinan lokal tetap ada.' :
        'Copy this device’s guest records to this account? The guest copy stays on this device.'}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => run(async () => {
          setImportCount(await store.importGuest(true));
          setDeclined(false);
        })}>{id ? 'Impor catatan tamu' : 'Import guest records'}</Button>
        <Button variant="outline" onClick={() => run(async () => {
          await store.importGuest(false);
          setDeclined(true);
        })}>{id ? 'Jangan impor' : 'Keep separate'}</Button>
      </div>
      {declined ? <p>{id ? 'Data tetap terpisah.' : 'Data kept separate.'}</p> :
        importCount !== undefined && <p>{id ? 'Diimpor' : 'Imported'} {importCount}</p>}
      <Button variant="outline" onClick={() => run(async () => setLegacy(await store.legacy()))}>
        {id ? 'Buka arsip lama' : 'Open legacy archive'}
      </Button>
      {legacy && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(legacy, null, 2)}</pre>}
      {conflicts.map(conflict => <fieldset key={conflict.operationId} className="space-y-2">
        <legend>{id ? 'Pilih versi yang disimpan' : 'Choose which version to keep'} · {conflict.key}</legend>
        {(['local', 'remote'] as const).map(choice => <div key={choice}>
          <pre className="whitespace-pre-wrap break-words">{JSON.stringify(conflict[choice]?.value ?? null, null, 2)}</pre>
          <Button variant="outline" onClick={() => run(() => store.resolve(conflict.operationId, choice, conflict.remote))}>
            {choice === 'local' ? (id ? 'Pilih lokal' : 'Keep local') : (id ? 'Pilih server' : 'Keep server')}
          </Button>
        </div>)}
      </fieldset>)}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => run(signOut)}>{id ? 'Keluar' : 'Sign out'}</Button>
        <Button variant="outline" onClick={() => {
          if (confirm(id ? 'Hapus akun dan catatannya? Retensi cadangan belum terverifikasi.' :
            'Delete your account and records? Backup retention is unverified.')) {
            void run(() => store.deleteAccount(true));
          }
        }}>{id ? 'Hapus akun' : 'Delete account'}</Button>
      </div>
    </>}
  </section>;
}
