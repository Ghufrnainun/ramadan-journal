import type { Lang } from '@/i18n';

export function formatFor(lang: Lang) {
  const locale = lang === 'id' ? 'id-ID' : 'en-GB';
  const number = new Intl.NumberFormat(locale);
  const plural = new Intl.PluralRules(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
  return {
    date: (day: string) => date.format(new Date(day)),
    time: (at: Date, zone: string) => new Intl.DateTimeFormat(locale, {
      timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
    }).format(at),
    number: (amount: number) => number.format(amount),
    activities: (amount: number) => number.format(amount) + ' ' +
      (lang === 'id' ? 'kegiatan' : plural.select(amount) === 'one' ? 'activity' : 'activities'),
    error: (error: unknown) => {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
      if (error instanceof Error && error.message === 'busy') return lang === 'id' ? 'Masih menyimpan. Coba lagi.' : 'Still saving. Please retry.';
      if (code === 'deletion-blocked') return lang === 'id'
        ? 'Akun belum dihapus. Ada data lama yang perlu diperiksa. Ekspor cadangan dan hubungi dukungan.'
        : 'Account not deleted. Some older records need review. Export a backup and contact support.';
      if (code === 'logout-failed') return lang === 'id'
        ? 'Gagal keluar. Akun masih aktif. Periksa koneksi dan coba lagi.'
        : 'Sign-out failed. Your account is still active. Check the connection and retry.';
      if (code === 'session' || code === 'inactive') return lang === 'id'
        ? 'Masuk kembali ke akun yang sama.' : 'Sign back in to the same account.';
      if (code === 'stale' || (error instanceof Error && error.message === 'conflict')) return lang === 'id'
        ? 'Catatan berubah. Salin tulisanmu lalu periksa versi terbaru.' : 'Record changed. Copy your text and check the latest version.';
      if (code === 'quota' || code === 'storage') return lang === 'id'
        ? 'Penyimpanan tidak tersedia. Salin draf sebelum menutup.' : 'Storage unavailable. Copy your draft before closing.';
      if (code === 'corrupt' || code === 'invalid' || (error instanceof Error && error.message === 'invalid-record')) return lang === 'id'
        ? 'Data tidak valid. Periksa masukan atau ekspor cadangan.' : 'Invalid data. Check your input or export a backup.';
      return lang === 'id' ? 'Operasi gagal. Salin draf dan coba lagi.' : 'Operation failed. Copy your draft and retry.';
    },
  };
}
