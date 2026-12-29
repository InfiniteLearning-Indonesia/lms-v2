import {
  canRenderCertificatePrint,
  type CertificatePrintDocument,
  type CertificatePrintImage,
  type CertificatePrintSignatory,
} from "./certificate-print-document";

export type CertificateKind = "kelulusan" | "magang";
export type CertificateDocuments = Partial<Record<CertificateKind, unknown>>;

/** Reviewed static configuration only: never populate from API payloads, query params or browser storage. */
export interface ApprovedCertificateAssets {
  issuerName: string;
  issuerLogo: CertificatePrintImage;
  signature: CertificatePrintImage;
  signatoryName: string;
  signatoryTitle: string;
  extraCoverSignatories?: readonly CertificatePrintSignatory[];
}

const BATCH_11_ID = "0f7c7b1c-5912-478c-8743-229566650de0";
const APPROVED_PROGRAM_IDS = [
  "0871a88a-ecef-4c82-be60-f5cacf2a0917", // Web Development and UI/UX Design
  "9540dd85-677f-493f-b3fc-6a8fbbbb84ec", // AI Development
  "691cf64d-d17a-43e9-98ca-178abee97082", // Game Development
] as const;

const batch11Assets: ApprovedCertificateAssets = {
  issuerName: "Infinite Learning Indonesia",
  issuerLogo: { src: "/certificates/infinite-learning-logo.png", alt: "Infinite Learning Logo" },
  signature: { src: "/certificates/ari-nugrahanto-sig.png", alt: "Tanda tangan Ari Nugrahanto, B.ED, M.Sc" },
  signatoryName: "Ari Nugrahanto, B.ED, M.Sc",
  signatoryTitle: "Program Director",
  extraCoverSignatories: [
    {
      name: "Nara Dewa",
      role: "Director",
      signature: { src: "/certificates/nara-dewa-sig.png", alt: "Tanda tangan dan stempel Nara Dewa" },
    },
  ],
};

const OFFICIAL_GRADING_SCALE = [
  { scoreBand: "100 - 85", grade: "A" },
  { scoreBand: "84,99 - 80", grade: "A-" },
  { scoreBand: "79,99 - 75", grade: "B+" },
  { scoreBand: "74,99 - 70", grade: "B" },
  { scoreBand: "69,99 - 65", grade: "B-" },
  { scoreBand: "64,99 - 60", grade: "C+" },
  { scoreBand: "59,99 - 55", grade: "C" },
  { scoreBand: "54,99 - 45", grade: "D" },
  { scoreBand: "44,99 - 0", grade: "E" },
] as const;

const approvedAssets: ReadonlyMap<string, ApprovedCertificateAssets> = new Map(
  APPROVED_PROGRAM_IDS.flatMap((programId) => [
    [`${BATCH_11_ID}:${programId}:kelulusan`, batch11Assets] as const,
    [`${BATCH_11_ID}:${programId}:magang`, batch11Assets] as const,
  ]),
);

export function getApprovedCertificateAssets(batchId: string | undefined, programId: string, kind: CertificateKind) {
  return batchId ? approvedAssets.get(`${batchId}:${programId}:${kind}`) : undefined;
}

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const filled = (value: unknown): value is string => typeof value === "string" && !!value.trim();
const validDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
};
const dateLabel = (date: string) => new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
}).format(new Date(`${date}T00:00:00Z`));
const monthYear = (date: string) => new Intl.DateTimeFormat("en-US", {
  month: "long", timeZone: "UTC",
}).format(new Date(`${date}T00:00:00Z`));

export const certificateLockMessage = (reason: string): string => ({
  STUDENT_EXCLUDED: "Akun Anda berstatus Non-Aktif pada program ini sehingga Transkrip dan Sertifikat tidak diterbitkan. Hubungi admin atau Head Program jika terdapat kekeliruan.",
  NOT_RELEASED: "Sertifikat belum dirilis atau rilis telah ditarik. Hubungi Head Program.",
  CERTIFICATE_NOT_RELEASED: "Sertifikat belum dirilis atau rilis telah ditarik. Hubungi Head Program.",
  TRANSCRIPT_NOT_RELEASED: "Transkrip Micro belum dirilis. Hubungi Head Program.",
  LOGBOOK_INCOMPLETE: "Lengkapi seluruh logbook dan tunggu status Accepted dari mentor.",
  LOGBOOK_MONTH1_INCOMPLETE: "Logbook bulan pertama harus berstatus Accepted dari mentor.",
  NUMBER_NOT_SYNCED: "Nomor resmi dokumen ini belum tersinkron. Hubungi admin.",
  NIM_MISSING: "NIM resmi mentee belum diisi oleh admin. Hubungi admin.",
  NOT_PUBLISHED: "Dokumen ini belum diterbitkan dengan data resmi lengkap (nomor sertifikat, NIM, dan nilai Massive). Hubungi admin atau Head Program.",
  INVALID_DOCUMENT: "Data resmi dokumen belum lengkap atau tidak valid. Hubungi admin.",
  ASSETS_NOT_APPROVED: "Logo penerbit dan tanda tangan resmi belum disetujui. Cetak dokumen resmi belum tersedia.",
  DOCUMENT_UNAVAILABLE: "Status dokumen ini belum tersedia dari server. Muat ulang atau hubungi admin.",
}[reason] ?? "Dokumen masih terkunci oleh server. Hubungi admin atau Head Program untuk pemeriksaan.");

type CertificateView = { locked: true; reason: string; message: string } | {
  locked: false;
  document: CertificatePrintDocument;
  presentation: { kind: "approved"; issuerLogo: CertificatePrintImage };
  totalMassiveScore?: number;
};
const lock = (reason: string): CertificateView => ({ locked: true, reason, message: certificateLockMessage(reason) });

/** Validate the selected server-authorized snapshot only; no legacy/student-profile/score fallback. */
export function mapCertificateDocument(kind: CertificateKind, input: unknown, assets?: ApprovedCertificateAssets): CertificateView {
  const raw = record(input);
  if (raw.locked === true) return lock(filled(raw.lockReason) ? raw.lockReason : "DOCUMENT_UNAVAILABLE");
  if (raw.locked !== false || raw.lockReason !== null) return lock("DOCUMENT_UNAVAILABLE");
  const recipient = record(raw.recipient), program = record(raw.program), issuance = record(raw.issuance);
  if (![raw.officialNumber, recipient.name, recipient.nim,
    program.name, program.batchName, issuance.place, issuance.signatoryName, issuance.signatoryTitle].every(filled) ||
    !validDate(program.startDate) || !validDate(program.endDate) || !validDate(issuance.issuedOn) ||
    program.endDate < program.startDate) return lock("INVALID_DOCUMENT");

  const text = (value: unknown) => value as string;
  const optText = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const endYear = text(program.endDate).slice(0, 4);
  const periodLabel = `from ${monthYear(text(program.startDate))} to ${monthYear(text(program.endDate))} ${endYear}.`;
  const primarySignatory: CertificatePrintSignatory = {
    name: text(issuance.signatoryName),
    role: text(issuance.signatoryTitle),
    signature: assets?.signature,
  };
  const base = {
    officialNumber: text(raw.officialNumber),
    recipient: { name: text(recipient.name), nim: text(recipient.nim), institution: optText(recipient.institution), studyProgram: optText(recipient.studyProgram) },
    program: { name: text(program.name), batchLabel: text(program.batchName), periodLabel },
    issuerName: assets?.issuerName ?? "",
    issuance: { place: text(issuance.place), dateLabel: dateLabel(text(issuance.issuedOn)) },
    coverSignatories: [primarySignatory, ...(assets?.extraCoverSignatories ?? [])],
  };
  let document: CertificatePrintDocument;
  let totalMassiveScore: number | undefined;
  if (kind === "kelulusan") {
    const grading = record(raw.grading);
    if (!Array.isArray(grading.items) || !grading.items.length ||
      typeof grading.totalMassiveScore !== "number" || !Number.isFinite(grading.totalMassiveScore)) return lock("INVALID_DOCUMENT");
    const ids = new Set<string>();
    const rows = [];
    for (const value of grading.items) {
      const item = record(value);
      if (![item.id, item.name, item.description].every(filled) ||
        !["Hard Skill", "Soft Skill"].includes(text(item.category)) ||
        typeof item.score !== "number" || !Number.isFinite(item.score) || ids.has(text(item.id))) return lock("INVALID_DOCUMENT");
      ids.add(text(item.id));
      rows.push({
        id: text(item.id),
        skill: text(item.name),
        description: text(item.description),
        score: Number.isInteger(item.score) ? String(item.score) : item.score.toFixed(1),
        category: item.category,
      });
    }
    const hardSkills = rows.filter(row => row.category === "Hard Skill");
    const softSkills = rows.filter(row => row.category === "Soft Skill");
    if (!hardSkills.length || !softSkills.length) return lock("INVALID_DOCUMENT");
    totalMassiveScore = grading.totalMassiveScore;
    document = {
      ...base,
      kind,
      hardSkills,
      softSkills,
      gradingScale: OFFICIAL_GRADING_SCALE,
      transcriptSignatory: primarySignatory,
    };
  } else document = { ...base, kind };

  if (!assets || assets.signatoryName !== issuance.signatoryName || assets.signatoryTitle !== issuance.signatoryTitle) return lock("ASSETS_NOT_APPROVED");
  const presentation = { kind: "approved" as const, issuerLogo: assets.issuerLogo };
  if (!canRenderCertificatePrint(document, presentation)) return lock("ASSETS_NOT_APPROVED");
  return { locked: false, document, presentation, totalMassiveScore };
}
