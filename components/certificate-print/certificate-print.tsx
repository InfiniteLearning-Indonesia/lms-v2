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

function Sheet({ kind, preview, showMascots, children }: {
  kind: "cover" | "hard-skills" | "soft-skills";
  preview: boolean;
  showMascots?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={styles.sheet} data-certificate-sheet={kind}>
      <div className={styles.panel}>
        {preview && <p className={styles.preview}>PREVIEW · BUKAN DOKUMEN RESMI</p>}
        {children}
      </div>
      {showMascots && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.mascotTopRight} src="/certificates/mascot-top-right.png" alt="" aria-hidden="true" loading="eager" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.mascotBottomLeft} src="/certificates/mascot-bottom-left.png" alt="" aria-hidden="true" loading="eager" />
        </>
      )}
    </section>
  );
}

function PrintImage({ image, className }: { image: CertificatePrintImage; className: string }) {
  // Print uses the approved source directly and does not request Next image optimization.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={image.src} alt={image.alt} loading="eager" />;
}

function Signatory({ signatory }: { signatory: CertificatePrintSignatory }) {
  return (
    <div className={styles.signatory}>
      {signatory.signature && <PrintImage image={signatory.signature} className={styles.signature} />}
      <strong className={styles.signatoryName}>{signatory.name}</strong>
      <div className={styles.signatoryRule} />
      <p className={styles.signatoryRole}>{signatory.role}</p>
    </div>
  );
}

function Cover({ document: doc, presentation }: CertificatePrintProps) {
  const internship = doc.kind === "magang";
  const approved = presentation.kind === "approved";
  return (
    <Sheet kind="cover" preview={!approved} showMascots={approved}>
      <div className={styles.cover}>
        <header className={styles.coverHeader}>
          {approved && <PrintImage image={presentation.issuerLogo} className={styles.logo} />}
          <h1 className={styles.title} lang="en">{internship ? "CERTIFICATE OF INTERNSHIP" : "PROGRAM MANDIRI CERTIFICATE"}</h1>
          <p className={styles.number}><strong>Number:</strong> {doc.officialNumber}</p>
        </header>
        <div className={styles.recipient}>
          <p className={styles.presentTo}>THIS CERTIFICATE PROUDLY PRESENT TO:</p>
          <h2>{doc.recipient.name}</h2>
          <p className={styles.recipientMeta}>
            {[doc.recipient.nim, doc.recipient.institution, doc.recipient.studyProgram].filter(Boolean).join(" - ")}
          </p>
          <div className={styles.divider} />
        </div>
        <div className={styles.program}>
          <p className={styles.forCompleting}>For Completing :</p>
          <p className={styles.pill}>{doc.program.batchLabel.toUpperCase()}</p>
          <p className={styles.awardCopy}>
            This certificate is awarded for the successful completion of the{" "}
            <strong>{internship ? `Internship Program on ${doc.program.name}` : `${doc.program.batchLabel} - ${doc.program.name}`}</strong>{" "}
            at Infinite Learning, {doc.program.periodLabel}
          </p>
        </div>
        <footer className={styles.issuance}>
          <p className={styles.dateLine}>{doc.issuance.place}, {doc.issuance.dateLabel}</p>
          {doc.coverSignatories.length > 0 && (
            <ul className={styles.signatories}>
              {doc.coverSignatories.map((signatory, index) => (
                <li key={index}><Signatory signatory={signatory} /></li>
              ))}
            </ul>
          )}
        </footer>
      </div>
    </Sheet>
  );
}

function SkillsSheet({ kind, document: doc, preview, rows, children }: {
  kind: "hard-skills" | "soft-skills";
  document: CertificatePrintDocument;
  preview: boolean;
  rows: readonly CertificatePrintSkillRow[];
  children?: ReactNode;
}) {
  const label = kind === "hard-skills" ? "HARD SKILLS" : "SOFT SKILLS";
  return (
    <Sheet kind={kind} preview={preview}>
      <div className={styles.skillsWrap}>
        <div className={styles.tableHeading}>
          <span className={styles.pill} lang="en">{label}</span>
          <span className={styles.transcriptHeading}>TRANSCRIPTS</span>
        </div>
        <table className={styles.skills}>
          <colgroup><col style={{ width: "8%" }} /><col style={{ width: "26%" }} /><col style={{ width: "12%" }} /><col /></colgroup>
          <thead>
            <tr>
              <th scope="col">NO</th><th scope="col">SKILLS</th><th scope="col">SCORE</th><th scope="col">DESCRIPTION</th>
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
        <table className={styles.scale}>
          <tbody>
            <tr>
              <th scope="row" className={styles.scaleHeader}>SCORE</th>
              {doc.gradingScale.map((band, index) => (
                <td key={index}>{band.scoreBand}</td>
              ))}
            </tr>
            <tr>
              <th scope="row" className={styles.scaleHeader}>GRADE</th>
              {doc.gradingScale.map((band, index) => (
                <td key={index} className={styles.gradeCell}>{band.grade}</td>
              ))}
            </tr>
          </tbody>
        </table>
      )}
      {doc.transcriptSignatory && (
        <div className={styles.transcriptSignatory}>
          <p className={styles.dateLine}>{doc.issuance.place}, {doc.issuance.dateLabel}</p>
          <Signatory signatory={doc.transcriptSignatory} />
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
    <div className={styles.document} data-certificate-kind={doc.kind} data-certificate-presentation={presentation.kind}>
      <Cover document={doc} presentation={presentation} />
      {doc.kind === "kelulusan" && (
        <>
          <SkillsSheet kind="hard-skills" document={doc} preview={preview} rows={doc.hardSkills} />
          <SkillsSheet kind="soft-skills" document={doc} preview={preview} rows={doc.softSkills}>
            <TranscriptFooter doc={doc} />
          </SkillsSheet>
        </>
      )}
    </div>
  );
}
