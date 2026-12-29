import type { ReactNode } from "react";
import {
  canRenderCertificatePrint,
  type CertificatePrintDocument,
  type CertificatePrintImage,
  type CertificatePrintPresentation,
  type CertificatePrintSignatory,
  type CertificatePrintSkillRow,
} from "./certificate-print-document";
import styles from "./certificate-print.module.css";

interface CertificatePrintProps {
  document: CertificatePrintDocument;
  presentation: CertificatePrintPresentation;
}

function Sheet({ kind, preview, children }: {
  kind: "cover" | "hard-skills" | "soft-skills";
  preview: boolean;
  children: ReactNode;
}) {
  const templateSrc = kind === "cover"
    ? "/certificates/cover-template.png"
    : "/certificates/transcript-template.png";

  return (
    <section
      className={styles.sheet}
      data-certificate-sheet={kind}
      data-preview={preview ? "true" : undefined}
    >
      {!preview && (
        // Native <img> guarantees exact background gradient, pattern, white card, and mascots
        // print identically in Chrome/Safari even when "Background graphics" is unchecked.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className={styles.templateBg}
          src={templateSrc}
          alt=""
          aria-hidden="true"
          loading="eager"
        />
      )}
      <div className={styles.panel}>
        {preview && <p className={styles.preview}>PREVIEW · BUKAN DOKUMEN RESMI</p>}
        {children}
      </div>
    </section>
  );
}

function PrintImage({ image, className }: { image: CertificatePrintImage; className: string }) {
  // Print uses the approved source directly and does not request Next image optimization.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={image.src} alt={image.alt} loading="eager" />;
}

function Signatory({ signatory, compact }: { signatory: CertificatePrintSignatory; compact?: boolean }) {
  const isOverlaySignature = Boolean(signatory.signature?.src.includes("nara-dewa-sig"));
  return (
    <div
      className={`${styles.signatory} ${compact ? styles.signatoryCompact : ""} ${isOverlaySignature ? styles.signatoryOverlay : ""}`}
    >
      <div className={styles.signatureSlot}>
        {signatory.signature && (
          <PrintImage
            image={signatory.signature}
            className={isOverlaySignature ? styles.signatureOverlay : styles.signature}
          />
        )}
      </div>
      <strong className={styles.signatoryName}>{signatory.name}</strong>
      <div className={styles.signatoryRule} />
      <p className={styles.signatoryRole}>{signatory.role}</p>
    </div>
  );
}

function meaningfulMeta(value: string | undefined): string {
  const trimmed = (value ?? "").trim();
  return trimmed && !/^[-–—]+$/.test(trimmed) ? trimmed : "";
}

function Cover({ document: doc, presentation }: CertificatePrintProps) {
  const internship = doc.kind === "magang";
  const approved = presentation.kind === "approved";
  // NIM "-" denotes a general/public participant (bukan mahasiswa/siswa): keep cover clean with no subtitle line.
  const hasStudentNim = Boolean(meaningfulMeta(doc.recipient.nim));
  const recipientMeta = hasStudentNim
    ? [doc.recipient.nim, doc.recipient.institution, doc.recipient.studyProgram]
        .map(meaningfulMeta)
        .filter(Boolean)
        .join(" - ")
    : "";
  const longName = doc.recipient.name.trim().length > 28;

  return (
    <Sheet kind="cover" preview={!approved}>
      <div className={styles.cover}>
        <header className={styles.coverHeader}>
          {approved && <PrintImage image={presentation.issuerLogo} className={styles.logo} />}
          <h1 className={styles.title} lang="en">
            {internship ? "CERTIFICATE OF INTERNSHIP" : "PROGRAM MANDIRI CERTIFICATE"}
          </h1>
          <p className={styles.number}>
            <strong>Number:</strong> {doc.officialNumber}
          </p>
        </header>

        <div className={styles.recipient}>
          <p className={styles.presentTo}>THIS CERTIFICATE PROUDLY PRESENT TO:</p>
          <h2 className={longName ? styles.recipientNameLong : styles.recipientName}>
            {doc.recipient.name}
          </h2>
          {recipientMeta && <p className={styles.recipientMeta}>{recipientMeta}</p>}
          <div className={styles.divider} />
        </div>

        <div className={styles.program}>
          <p className={styles.forCompleting}>For Completing :</p>
          <p className={styles.batchPill}>{doc.program.batchLabel.toUpperCase()}</p>
          <p className={styles.awardCopy}>
            This certificate is awarded for the successful completion of the{" "}
            <strong>
              {internship
                ? `Internship Program on ${doc.program.name}`
                : `${doc.program.batchLabel} - ${doc.program.name}`}
            </strong>{" "}
            at Infinite Learning, {doc.program.periodLabel}
          </p>
        </div>

        <footer className={styles.issuance}>
          <p className={styles.dateLine}>
            {doc.issuance.place}, {doc.issuance.dateLabel}
          </p>
          {doc.coverSignatories.length > 0 && (
            <ul className={styles.signatories}>
              {doc.coverSignatories.map((signatory, index) => (
                <li key={index} className={styles.signatoryItem}>
                  <Signatory signatory={signatory} />
                </li>
              ))}
            </ul>
          )}
        </footer>
      </div>
    </Sheet>
  );
}

function SkillsSheet({ kind, preview, rows, children }: {
  kind: "hard-skills" | "soft-skills";
  preview: boolean;
  rows: readonly CertificatePrintSkillRow[];
  children?: ReactNode;
}) {
  const label = kind === "hard-skills" ? "HARD SKILLS" : "SOFT SKILLS";
  const density = rows.length >= 7 ? "tight" : rows.length >= 5 ? "compact" : "normal";

  return (
    <Sheet kind={kind} preview={preview}>
      <div className={styles.skillsWrap} data-density={density}>
        <div className={styles.tableHeading}>
          <span className={styles.sectionPill} lang="en">{label}</span>
          <span className={styles.transcriptHeading}>TRANSCRIPTS</span>
        </div>

        <div className={styles.skillsTableFrame}>
          <table className={styles.skills}>
            <colgroup>
              <col style={{ width: "10.5%" }} />
              <col style={{ width: "26.5%" }} />
              <col style={{ width: "13%" }} />
              <col style={{ width: "50%" }} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">NO</th>
                <th scope="col">SKILLS</th>
                <th scope="col">SCORE</th>
                <th scope="col">DESCRIPTION</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id}>
                  <td className={styles.centerCell}>{index + 1}</td>
                  <th scope="row" className={styles.skillCell}>{row.skill}</th>
                  <td className={styles.centerCell}>{row.score}</td>
                  <td className={styles.descCell}>{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {children}
      </div>
    </Sheet>
  );
}

function TranscriptFooter({ doc }: { doc: Extract<CertificatePrintDocument, { kind: "kelulusan" }> }) {
  if (!doc.gradingScale?.length && !doc.transcriptSignatory) return null;
  return (
    <footer className={styles.transcriptFooter}>
      {doc.gradingScale && doc.gradingScale.length > 0 && (
        <div className={styles.scaleFrame}>
          <table className={styles.scale}>
            <tbody>
              <tr className={styles.scaleScoreRow}>
                <th scope="row" className={styles.scaleHeaderTop}>SCORE</th>
                {doc.gradingScale.map((band, index) => (
                  <td key={index} className={styles.scaleBandCell}>{band.scoreBand}</td>
                ))}
              </tr>
              <tr className={styles.scaleGradeRow}>
                <th scope="row" className={styles.scaleHeaderBottom}>GRADE</th>
                {doc.gradingScale.map((band, index) => (
                  <td key={index} className={styles.gradeCell}>{band.grade}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {doc.transcriptSignatory && (
        <div className={styles.transcriptSignatory}>
          <p className={styles.transcriptDateLine}>
            {doc.issuance.place}, {doc.issuance.dateLabel}
          </p>
          <Signatory signatory={doc.transcriptSignatory} compact />
        </div>
      )}
    </footer>
  );
}

/** Isolated certificate print renderer. Renders nothing unless required document and presentation data are complete. */
export function CertificatePrint({ document: doc, presentation }: CertificatePrintProps) {
  if (!canRenderCertificatePrint(doc, presentation)) return null;
  const preview = presentation.kind === "preview";
  return (
    <div
      className={styles.document}
      data-certificate-kind={doc.kind}
      data-certificate-presentation={presentation.kind}
    >
      <Cover document={doc} presentation={presentation} />
      {doc.kind === "kelulusan" && (
        <>
          <SkillsSheet kind="hard-skills" preview={preview} rows={doc.hardSkills} />
          <SkillsSheet kind="soft-skills" preview={preview} rows={doc.softSkills}>
            <TranscriptFooter doc={doc} />
          </SkillsSheet>
        </>
      )}
    </div>
  );
}
