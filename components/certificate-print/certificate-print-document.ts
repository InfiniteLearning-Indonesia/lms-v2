/** Print view data only. Map the confirmed BE contract to this shape; do not cast raw JSON to it. */
export interface CertificatePrintImage {
  /** Approved, trusted image URL. The print host is responsible for loading it before printing. */
  readonly src: string;
  readonly alt: string;
}

export interface CertificatePrintSignatory {
  readonly name: string;
  readonly role: string;
  readonly signature?: CertificatePrintImage;
}

export interface CertificatePrintSkillRow {
  readonly id: string;
  readonly skill: string;
  /** Final Assessment (Massive) score as approved display text, not a total or a derived grade. */
  readonly score: string;
  readonly description: string;
}

export type CertificatePrintPresentation =
  | { readonly kind: "preview" }
  | { readonly kind: "approved"; readonly issuerLogo: CertificatePrintImage };

interface CertificatePrintMetadata {
  readonly officialNumber: string;
  readonly recipient: {
    readonly name: string;
    readonly nim: string;
    readonly institution: string;
    readonly studyProgram: string;
  };
  readonly program: {
    readonly name: string;
    readonly batchLabel: string;
    readonly periodLabel: string;
  };
  readonly issuerName: string;
  readonly issuance: { readonly place: string; readonly dateLabel: string };
  readonly coverSignatories: readonly CertificatePrintSignatory[];
}

export type CertificatePrintDocument = CertificatePrintMetadata & (
  | { readonly kind: "magang" }
  | {
      readonly kind: "kelulusan";
      /** Already grouped and ordered by the final assessment source. */
      readonly hardSkills: readonly CertificatePrintSkillRow[];
      readonly softSkills: readonly CertificatePrintSkillRow[];
      readonly gradingScale?: readonly { readonly scoreBand: string; readonly grade: string }[];
      readonly transcriptSignatory?: CertificatePrintSignatory;
    }
);

const present = (value: string | null | undefined) => typeof value === "string" && value.trim().length > 0;
const completeImage = (image?: CertificatePrintImage) => present(image?.src) && present(image?.alt);

/** Completeness check for mapped view data, not release authorization or HTTP schema validation. */
export function canRenderCertificatePrint(
  doc: CertificatePrintDocument,
  presentation: CertificatePrintPresentation,
): boolean {
  if (![doc.officialNumber, doc.recipient.name, doc.recipient.nim, doc.recipient.institution,
    doc.recipient.studyProgram, doc.program.name, doc.program.batchLabel, doc.program.periodLabel,
    doc.issuerName, doc.issuance.place, doc.issuance.dateLabel].every(present)) return false;

  const approved = presentation.kind === "approved";
  if (approved && (!completeImage(presentation.issuerLogo) || !doc.coverSignatories.length)) return false;
  const completeSignatory = (signatory: CertificatePrintSignatory) =>
    present(signatory.name) && present(signatory.role) &&
    (!(approved || signatory.signature) || completeImage(signatory.signature));
  if (!doc.coverSignatories.every(completeSignatory)) return false;

  if (doc.kind === "magang") return true;
  if (doc.kind !== "kelulusan") return false;
  const completeRows = (rows: readonly CertificatePrintSkillRow[]) => rows.length > 0 &&
    rows.every((row) => [row.id, row.skill, row.score, row.description].every(present));
  return completeRows(doc.hardSkills) && completeRows(doc.softSkills) &&
    (!doc.gradingScale || doc.gradingScale.every((band) => present(band.scoreBand) && present(band.grade))) &&
    (!doc.transcriptSignatory || completeSignatory(doc.transcriptSignatory));
}
