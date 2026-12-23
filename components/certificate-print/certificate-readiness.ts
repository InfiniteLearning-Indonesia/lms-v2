export interface CertificateReadiness {
  batchId: string;
  documents: Record<"kelulusan" | "magang", { ready: number; blocked: number }>;
}

/** Reject malformed/missing summaries rather than implying any downloads are ready. */
export function parseCertificateReadiness(value: unknown): CertificateReadiness[] | null {
  if (!Array.isArray(value) || !value.length) return null;
  const batches = new Set<string>();
  for (const row of value) {
    if (!row || typeof row.batchId !== "string" || !row.batchId.trim() || batches.has(row.batchId)) return null;
    batches.add(row.batchId);
    for (const kind of ["kelulusan", "magang"] as const) {
      const count = row.documents?.[kind];
      if (!count || !Number.isSafeInteger(count.ready) || count.ready < 0 ||
        !Number.isSafeInteger(count.blocked) || count.blocked < 0 || !Number.isSafeInteger(count.ready + count.blocked)) return null;
    }
    const { kelulusan, magang } = row.documents;
    if (kelulusan.ready + kelulusan.blocked !== magang.ready + magang.blocked) return null;
  }
  return value;
}

export function certificateReleaseFeedback(readiness: CertificateReadiness[] | null) {
  if (!readiness) return { complete: false, message: "Rilis aktif; ringkasan kesiapan belum tersedia dari server. Unduhan belum dapat dipastikan." };
  const counts = readiness.flatMap(row => Object.values(row.documents));
  const ready = counts.reduce((sum, count) => sum + count.ready, 0);
  const blocked = counts.reduce((sum, count) => sum + count.blocked, 0);
  return {
    complete: ready > 0 && blocked === 0,
    message: `Rilis aktif: ${ready} dokumen siap menurut server, ${blocked} tertahan. Cetak resmi tetap memerlukan aset penerbit yang disetujui.`,
  };
}
