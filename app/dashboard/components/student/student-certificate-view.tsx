/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { API_BASE_URL } from "@/lib/config";

import { useEffect, useState, useRef } from "react";
import { Award, Download, FileText, GraduationCap, Loader2, Printer, CheckCircle2, Sparkles, Building2, User, Calendar, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import JSZip from "jszip";
import { replaceTranscriptMentor } from "./transcript-docx-mentor";
import { toast } from "sonner";

interface GradeData {
  student: {
    id: string;
    name: string;
    email: string;
    nim: string | null;
    institution: string;
    studyProgram: string;
  };
  program: {
    id: string;
    name: string;
    batchName: string;
  };
  mentor: {
    name: string;
    fullNameWithTitle: string | null;
    signatureUrl: string | null;
    email: string;
  } | null;
  microItems: Array<{
    id: string;
    name: string;
    category: string;
    phase: string;
    score: number;
  }>;
  totalMicroScore: number;
  massiveItems: Array<{
    id: string;
    name: string;
    category: string;
    phase: string;
    score: number;
  }>;
  totalMassiveScore: number;
  finalScore: number;
  predicate: string;
  locked?: boolean;
  lockReason?: string | null;
  certificateLocked?: boolean;
  certificateLockReason?: string | null;
  isCertificateReleased?: boolean;
  isTranscriptReleased?: boolean;
  logbookCompletionStatus?: {
    allAccepted: boolean;
    month1Accepted: boolean;
    totalRequired: number;
    totalAccepted: number;
    firstIncompleteMonth: number | null;
  };
}

function sanitizeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
}

function buildTranscriptFileName(name: string) {
  return `Transkrip Nilai - ${sanitizeFileName(name)}`;
}

function getStudentNim(student: GradeData["student"]) {
  return student.nim?.trim() || student.email?.match(/^(\d+)@/)?.[1] || "-";
}

function getTranscriptSkills(microItems: GradeData["microItems"]) {
  // Global and program rubrics may reference the same professional competency.
  const seen = new Set<string>();
  const items = microItems.filter((item) => {
    const name = item.name.trim().toLowerCase().replace(/^micro[\s:–-]+/, "");
    const key = name.includes("cca") || name.includes("communication")
      ? "cca"
      : name.includes("product research")
      ? "product research"
      : name.includes("career coaching")
      ? "career coaching"
      : item.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    softSkills: items.filter((item) => item.category.toLowerCase().includes("soft")),
    hardSkills: items.filter((item) => !item.category.toLowerCase().includes("soft")),
  };
}

export function StudentCertificateView({ profile }: { profile: any }) {
  const [gradesData, setGradesData] = useState<GradeData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGeneratingDocx, setIsGeneratingDocx] = useState(false);
  const [selectedProgramIndex, setSelectedProgramIndex] = useState(0);
  const [subTab, setSubTab] = useState<"transcript" | "certificate" | "internship_certificate">("transcript");

  useEffect(() => {
    fetch(`${API_BASE_URL}/classes/my-grades`, {
      credentials: "include",
    })
      .then((res) => {
        if (!res.ok) throw new Error("Gagal memuat data nilai");
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data)) {
          setGradesData(data);
        }
      })
      .catch((err) => console.error("Error fetching grades:", err))
      .finally(() => setIsLoading(false));
  }, []);

  const handlePrint = () => {
    if (subTab !== "transcript") {
      window.print();
      return;
    }

    const activeGrade = gradesData[selectedProgramIndex] || gradesData[0];
    const previousTitle = document.title;
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restoreTitle);
      window.clearTimeout(fallbackTimeout);
    };

    document.title = buildTranscriptFileName(activeGrade.student.name);
    window.addEventListener("afterprint", restoreTitle, { once: true });
    const fallbackTimeout = window.setTimeout(restoreTitle, 1500);
    try {
      window.print();
    } catch (error) {
      restoreTitle();
      throw error;
    }
  };

  const handleDownloadDocx = async (activeGrade: GradeData) => {
    if (!activeGrade) return;
    setIsGeneratingDocx(true);
    try {
      const res = await fetch("/templates/Template-Final-Assessment.docx");
      const arrayBuffer = await res.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuffer);
      let docXml = await zip.file("word/document.xml")?.async("string");
      if (!docXml) throw new Error("File template tidak valid");

      const studentNim = getStudentNim(activeGrade.student);
      const studentName = activeGrade.student.name;
      const studyProgram = activeGrade.student.studyProgram || activeGrade.student.institution || "Studi Independen Bersertifikat";
      const programName = activeGrade.program.name;
      const dateStr = new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });

      const escapeXml = (unsafe: string) => {
        return unsafe
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&apos;");
      };

      // 1. Replace NIM
      docXml = docXml.replace(/<w:t>23052010030<\/w:t>/g, `<w:t>${escapeXml(studentNim)}</w:t>`);

      // 2. Replace Name
      docXml = docXml.replace(/<w:t>Meitasari<\/w:t>/g, `<w:t>${escapeXml(studentName)}</w:t>`);

      // 3. Replace Study Program
      const studyProgPattern = /<w:t xml:space="preserve">Desain <\/w:t>[\s\S]*?<w:t xml:space="preserve"> Visual<\/w:t>/;
      if (studyProgPattern.test(docXml)) {
        docXml = docXml.replace(studyProgPattern, `<w:t>${escapeXml(studyProgram)}</w:t>`);
      } else {
        docXml = docXml.replace(/<w:t>Desain Komunikasi Visual<\/w:t>/g, `<w:t>${escapeXml(studyProgram)}</w:t>`);
      }

      // 4. Replace Program Studi Independen
      const progPattern = /<w:t>Mobile<\/w:t>[\s\S]*?<w:t xml:space="preserve"> Development &amp; UI UX Design<\/w:t>/;
      if (progPattern.test(docXml)) {
        docXml = docXml.replace(progPattern, `<w:t>${escapeXml(programName)}</w:t>`);
      } else {
        docXml = docXml.replace(/<w:t>Mobile Development &amp; UI UX Design<\/w:t>/g, `<w:t>${escapeXml(programName)}</w:t>`);
      }

      // 5. Replace Date
      docXml = docXml.replace(/<w:t>01 Juli 2026<\/w:t>/g, `<w:t>${escapeXml(dateStr)}</w:t>`);

      // 6. Build dynamic Table 2 rows
      const { softSkills: displaySoft, hardSkills: displayHard } = getTranscriptSkills(activeGrade.microItems);

      const makeRow = (idx: number, name: string, score: number) => `
        <w:tr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:trPr><w:trHeight w:val="280" w:hRule="atLeast" /></w:trPr>
          <w:tc>
            <w:tcPr><w:tcW w:w="705" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
            <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>${idx}.</w:t></w:r>
            </w:p>
          </w:tc>
          <w:tc>
            <w:tcPr><w:tcW w:w="4815" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
            <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>${escapeXml(name)}</w:t></w:r>
            </w:p>
          </w:tc>
          <w:tc>
            <w:tcPr><w:tcW w:w="930" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
            <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>${Number(score).toFixed(2)}</w:t></w:r>
            </w:p>
          </w:tc>
          <w:tc>
            <w:tcPr><w:tcW w:w="2895" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
            <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>Initial Assessment</w:t></w:r>
            </w:p>
          </w:tc>
        </w:tr>`;

      const makeSectionHeader = (title: string) => `
        <w:tr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:trPr><w:trHeight w:val="280" w:hRule="atLeast" /></w:trPr>
          <w:tc>
            <w:tcPr><w:tcW w:w="9345" w:type="dxa" /><w:gridSpan w:val="4" /><w:vAlign w:val="center" /></w:tcPr>
            <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>
              <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>${title}</w:t></w:r>
            </w:p>
          </w:tc>
        </w:tr>`;

      const table2Xml = `
        <w:tbl xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:tblPr>
            <w:tblStyle w:val="a0" />
            <w:tblW w:w="9345" w:type="dxa" />
            <w:tblInd w:w="0" w:type="dxa" />
            <w:tblBorders>
              <w:top w:val="single" w:sz="4" w:space="0" w:color="000000" />
              <w:left w:val="single" w:sz="4" w:space="0" w:color="000000" />
              <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000" />
              <w:right w:val="single" w:sz="4" w:space="0" w:color="000000" />
              <w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000" />
              <w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000" />
            </w:tblBorders>
            <w:tblLayout w:type="fixed" />
            <w:tblLook w:val="0400" />
          </w:tblPr>
          <w:tblGrid>
            <w:gridCol w:w="705" />
            <w:gridCol w:w="4815" />
            <w:gridCol w:w="930" />
            <w:gridCol w:w="2895" />
          </w:tblGrid>
          <w:tr>
            <w:trPr><w:trHeight w:val="320" w:hRule="atLeast" /></w:trPr>
            <w:tc>
              <w:tcPr><w:tcW w:w="9345" w:type="dxa" /><w:gridSpan w:val="4" /><w:vAlign w:val="center" /></w:tcPr>
              <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="22" /><w:szCs w:val="22" /></w:rPr></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="22" /><w:szCs w:val="22" /></w:rPr><w:t>DAFTAR PENILAIAN</w:t></w:r>
              </w:p>
            </w:tc>
          </w:tr>
          <w:tr>
            <w:trPr><w:trHeight w:val="300" w:hRule="atLeast" /></w:trPr>
            <w:tc>
              <w:tcPr><w:tcW w:w="705" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
              <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr><w:t>No</w:t></w:r>
              </w:p>
            </w:tc>
            <w:tc>
              <w:tcPr><w:tcW w:w="4815" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
              <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr><w:t>Unsur Penilaian</w:t></w:r>
              </w:p>
            </w:tc>
            <w:tc>
              <w:tcPr><w:tcW w:w="930" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
              <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr><w:t>Nilai</w:t></w:r>
              </w:p>
            </w:tc>
            <w:tc>
              <w:tcPr><w:tcW w:w="2895" w:type="dxa" /><w:vAlign w:val="center" /></w:tcPr>
              <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="220" w:lineRule="auto"/><w:jc w:val="center" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr></w:pPr>
                <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:sz w:val="20" /><w:szCs w:val="20" /></w:rPr><w:t>Keterangan</w:t></w:r>
              </w:p>
            </w:tc>
          </w:tr>
          ${makeSectionHeader("Soft Skill")}
          ${displaySoft.map((it, i) => makeRow(i + 1, it.name, it.score)).join("")}
          ${makeSectionHeader("Hard Skill")}
          ${displayHard.map((it, i) => makeRow(i + 1, it.name, it.score)).join("")}
        </w:tbl>`;

      // Replace Table 2 in docXml
      const tbl2Regex = /<w:tbl\b[^>]*>(?:(?!<w:tbl\b)[\s\S])*?DAFTAR PENILAIAN[\s\S]*?<\/w:tbl>/;
      if (tbl2Regex.test(docXml)) {
        docXml = docXml.replace(tbl2Regex, table2Xml);
      }

      if (subTab === "transcript") {
        docXml = await replaceTranscriptMentor(zip, docXml, activeGrade.mentor, dateStr);
      }
      zip.file("word/document.xml", docXml);
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = subTab === "transcript"
        ? `${buildTranscriptFileName(studentName)}.docx`
        : `Final-Assessment-${studentName.replace(/\s+/g, "_")}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Dokumen Word (.docx) berhasil diunduh dengan data mentee!");
    } catch (err) {
      console.error("Error generating docx:", err);
      toast.error("Gagal membuat file Word (.docx)");
    } finally {
      setIsGeneratingDocx(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-brand-purple" />
        <p className="text-sm text-muted-foreground font-medium">Memuat data nilai & sertifikat...</p>
      </div>
    );
  }

  if (gradesData.length === 0) {
    return (
      <Card className="border border-border/60 shadow-xs">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-brand-purple/10 flex items-center justify-center mb-4">
            <Award className="w-8 h-8 text-brand-purple" />
          </div>
          <h3 className="font-heading font-bold text-lg text-foreground mb-1">
            Belum Ada Transkrip & Sertifikat
          </h3>
          <p className="text-sm text-muted-foreground max-w-md">
            Anda belum terdaftar pada program aktif atau penilaian dari mentor belum selesai diinput.
          </p>
        </CardContent>
      </Card>
    );
  }

  const activeGrade = gradesData[selectedProgramIndex] || gradesData[0];

  const transcriptSkills = getTranscriptSkills(activeGrade.microItems);
  const roomyTranscript = transcriptSkills.softSkills.length + transcriptSkills.hardSkills.length <= 10;

  const isBlocked = Boolean(subTab === "transcript" ? activeGrade.locked : activeGrade.certificateLocked);
  let blockTitle = "";
  let blockMessage = "";
  let blockReason = "";

  if (isBlocked && subTab === "transcript") {
    if (activeGrade.lockReason === "LOGBOOK_MONTH1_INCOMPLETE") {
      blockTitle = "Logbook Bulan ke-1 Belum Diisi";
      blockMessage = `Transkrip Nilai sudah dirilis, namun Anda belum bisa mengaksesnya karena Logbook bulan ke-1 Anda belum diisi atau belum berstatus Accepted oleh mentor. Silakan lengkapi Logbook bulan ke-1 terlebih dahulu.`;
      blockReason = "Syarat Logbook Bulan 1 Belum Terpenuhi";
    } else {
      blockTitle = "Transkrip Nilai Belum Dirilis oleh Mentor";
      blockMessage = `Transkrip Nilai untuk program ${activeGrade?.program?.name} belum dikonfirmasi atau sedang ditarik kembali untuk proses finalisasi oleh mentor pembimbing Anda.`;
      blockReason = "Menunggu Rilis Official Mentor";
    }
  } else if (isBlocked) {
    // Certificate & Internship Certificate
    if (activeGrade.certificateLockReason === "LOGBOOK_INCOMPLETE") {
      blockTitle = "Logbook Belum Lengkap (Bulan 1 - 4)";
      blockMessage = `Sertifikat Kelulusan sudah dirilis, namun Anda belum bisa mengaksesnya karena seluruh Logbook (Bulan 1 sampai 4) belum berstatus Accepted. Silakan lengkapi logbook Anda yang masih berstatus Pending/Revision.`;
      blockReason = "Syarat Logbook 4 Bulan Belum Terpenuhi";
    } else {
      blockTitle = "Sertifikat Belum Dirilis oleh Mentor";
      blockMessage = `Sertifikat Kelulusan untuk program ${activeGrade?.program?.name} belum dikonfirmasi atau sedang ditarik kembali untuk proses finalisasi oleh mentor pembimbing Anda.`;
      blockReason = "Menunggu rilis sertifikat";
    }
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Printable CSS Rules */}
      <style jsx global>{`
        @media print {
          @page {
            size: ${subTab === "transcript" ? "A4 portrait" : "A4 landscape"};
            margin: 0;
          }
          html, body {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden;
          }
          #printable-area, #printable-area * {
            visibility: visible;
          }
          #printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: ${subTab === "transcript" ? "12mm" : "15mm 20mm"};
            background: white !important;
            color: black !important;
            box-sizing: border-box;
          }
          ${subTab === "transcript" ? `
            #printable-area > div {
              padding: 0 !important;
              border: none !important;
              box-shadow: none !important;
              border-radius: 0 !important;
              max-width: none !important;
              overflow: visible !important;
              break-inside: auto;
            }
            #printable-area, #printable-area * {
              font-family: 'Times New Roman', Times, serif !important;
            }
            /* Use more of A4 for readability while allowing longer forms to paginate. */
            #printable-area > div > .relative > * {
              margin-block: 0 !important;
            }
            #printable-area > div > .relative > * + * {
              margin-top: 6px !important;
            }
            #printable-area table {
              break-inside: auto;
            }
            #printable-area tr {
              break-inside: avoid;
            }
            #printable-area td, #printable-area th {
              padding-top: 2px !important;
              padding-bottom: 2px !important;
            }
            #printable-area > div > .relative > table:first-of-type td {
              padding-top: 4px !important;
              padding-bottom: 4px !important;
            }
            #printable-area > div > .relative > table:first-of-type img {
              height: 40px;
            }
            #printable-area > div > .relative > table:last-of-type td {
              padding-top: 6px !important;
              padding-bottom: 6px !important;
            }
            #printable-area .text-2xs {
              font-size: 10px;
              line-height: 1.15;
              break-inside: avoid;
            }
            #printable-area .text-2xs th {
              line-height: 1.15;
            }
            /* Standard forms fill one A4 page cleanly with footer anchored to bottom. */
            #printable-area[data-transcript-roomy="true"] > div > .relative {
              min-height: 268mm !important;
              display: flex !important;
              flex-direction: column !important;
            }
            #printable-area[data-transcript-roomy="true"] > div > .relative > * + * {
              margin-top: 10px !important;
            }
            #printable-area[data-transcript-roomy="true"] > div > .relative > table:first-of-type td {
              padding-top: 6px !important;
              padding-bottom: 6px !important;
            }
            #printable-area[data-transcript-roomy="true"] > div > .relative > table:first-of-type img {
              height: 46px !important;
            }
            #printable-area[data-transcript-roomy="true"] td,
            #printable-area[data-transcript-roomy="true"] th {
              font-size: 12px !important;
              line-height: 1.25 !important;
              padding-top: 4px !important;
              padding-bottom: 4px !important;
            }
            #printable-area[data-transcript-roomy="true"] > div > .relative > table:last-of-type td {
              padding-top: 8px !important;
              padding-bottom: 8px !important;
            }
            #printable-area[data-transcript-roomy="true"] > div > .relative > table:last-of-type img {
              height: 56px !important;
            }
            #printable-area[data-transcript-roomy="true"] .text-2xs {
              font-size: 10.5px !important;
              line-height: 1.2 !important;
            }
            #printable-area[data-transcript-roomy="true"] .text-2xs td,
            #printable-area[data-transcript-roomy="true"] .text-2xs th {
              font-size: 10.5px !important;
              line-height: 1.2 !important;
              padding-top: 2px !important;
              padding-bottom: 2px !important;
            }
            #printable-area > div > .relative > div:last-child {
              padding-top: 8px !important;
              break-inside: avoid;
            }
            #printable-area[data-transcript-roomy="true"] > div > .relative > div:last-child {
              margin-top: auto !important;
              padding-top: 10px !important;
            }
          ` : ""}
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Control Bar (Program Selector, Subtab Switcher, Action Buttons if Unlocked) */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-card border border-border/60 shadow-xs no-print">
        <div className="flex items-center gap-3 flex-wrap">
          {gradesData.length > 1 && (
            <select
              value={selectedProgramIndex}
              onChange={(e) => setSelectedProgramIndex(Number(e.target.value))}
              className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-semibold text-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-purple/50"
            >
              {gradesData.map((g, idx) => (
                <option key={idx} value={idx}>
                  {g.program.name} ({g.program.batchName})
                </option>
              ))}
            </select>
          )}

          <div className="flex bg-secondary/60 p-1 rounded-lg border border-border/60 flex-wrap">
            <button
              onClick={() => setSubTab("transcript")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                subTab === "transcript"
                  ? "bg-card text-brand-purple shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText className="w-4 h-4" />
              Form Initial Assessment (Transkrip)
            </button>

            <button
              onClick={() => setSubTab("certificate")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                subTab === "certificate"
                  ? "bg-card text-brand-purple shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Award className="w-4 h-4" />
              Sertifikat Studi Independen
            </button>

            <button
              onClick={() => setSubTab("internship_certificate")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                subTab === "internship_certificate"
                  ? "bg-card text-brand-purple shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Building2 className="w-4 h-4" />
              Sertifikat Magang (Internship)
            </button>
          </div>
        </div>

        {/* Action Buttons: Only show when document is unlocked */}
        {!isBlocked ? (
          <div className="flex items-center gap-2 flex-wrap">
            {subTab === "transcript" && (
              <Button
                variant="outline"
                onClick={() => handleDownloadDocx(activeGrade)}
                disabled={isGeneratingDocx}
                className="border-border bg-card text-xs font-semibold text-foreground hover:bg-secondary transition-colors shadow-2xs gap-2 cursor-pointer h-9 px-3"
              >
                {isGeneratingDocx ? (
                  <Loader2 className="w-4 h-4 animate-spin text-brand-purple" />
                ) : (
                  <Download className="w-4 h-4 text-brand-purple" />
                )}
                <span>{isGeneratingDocx ? "Menyiapkan Dokumen..." : "Unduh Format Word (.docx)"}</span>
              </Button>
            )}

            <Button
              onClick={handlePrint}
              className="bg-brand-purple hover:bg-brand-purple/90 text-white font-semibold text-xs gap-2 cursor-pointer shadow-sm h-9 px-3"
            >
              <Printer className="w-4 h-4" />
              Cetak / Unduh PDF
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs font-semibold text-amber-600 bg-amber-500/10 border-amber-500/30 gap-1.5 py-1 px-3">
              <Lock className="w-3.5 h-3.5" /> Akses Dokumen Terkunci
            </Badge>
          </div>
        )}
      </div>

      {/* Print Target Wrapper */}
      <div id="printable-area" className="space-y-6" data-transcript-roomy={subTab === "transcript" ? roomyTranscript : undefined}>
        {(() => {
          if (isBlocked) {
            return (
              <Card className="border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 p-12 text-center space-y-4 font-sans">
                <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
                  <Lock className="w-8 h-8" />
                </div>
                <h3 className="font-heading font-bold text-xl text-foreground">
                  {blockTitle}
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                  {blockMessage}
                </p>
                <div className="pt-2">
                  <Badge variant="outline" className="border-amber-500/40 text-amber-600 bg-amber-500/10 px-3 py-1 font-semibold text-xs">
                    Status: {blockReason}
                  </Badge>
                </div>
              </Card>
            );
          }

          const { softSkills: displaySoftSkills, hardSkills: displayHardSkills } = transcriptSkills;

          return subTab === "transcript" ? (
            /* ── VIEW FORM INITIAL ASSESSMENT (OFFICIAL TEMPLATE) ── */
            <div
              className="relative bg-white text-black p-6 sm:p-10 border border-border/80 shadow-lg rounded-xl max-w-4xl mx-auto overflow-hidden"
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
            >
              {/* Watermark Background */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.06] select-none">
                <img
                  src="/templates/image1.png"
                  alt="Watermark"
                  className="w-[85%] max-w-[650px] object-contain"
                />
              </div>

              <div className="relative z-10 space-y-4 text-black">
                {/* 1. Header Box Table */}
                <table className="w-full border-collapse border border-black text-center mb-4">
                  <tbody>
                    <tr>
                      <td className="w-1/3 border border-black p-3 align-middle bg-white">
                        <img
                          src="/templates/image2.png"
                          alt="Infinite Learning Logo"
                          className="h-14 w-auto mx-auto object-contain"
                        />
                      </td>
                      <td className="w-2/3 border border-black p-3 align-middle text-center font-bold leading-snug">
                        <div className="text-sm sm:text-base font-extrabold tracking-wider text-black">
                          Form Initial Assessment
                        </div>
                        <div className="text-xs sm:text-sm font-bold mt-0.5 text-black">
                          Program Mandiri
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* 2. Student Metadata Table */}
                <table className="w-full border-collapse border border-black text-xs mb-4">
                  <tbody>
                    <tr className="border-b border-black">
                      <td className="w-48 px-3 py-1.5 font-bold border-r border-black">NIM</td>
                      <td className="w-4 text-center border-r border-black font-bold">:</td>
                      <td className="px-3 py-1.5">{getStudentNim(activeGrade.student)}</td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="px-3 py-1.5 font-bold border-r border-black">Nama</td>
                      <td className="text-center border-r border-black font-bold">:</td>
                      <td className="px-3 py-1.5 font-bold uppercase">{activeGrade.student.name}</td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="px-3 py-1.5 font-bold border-r border-black">Program Studi</td>
                      <td className="text-center border-r border-black font-bold">:</td>
                      <td className="px-3 py-1.5">
                        {activeGrade.student.studyProgram || activeGrade.student.institution || "Studi Independen Bersertifikat"}
                      </td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="px-3 py-1.5 font-bold border-r border-black">Nama Perusahaan</td>
                      <td className="text-center border-r border-black font-bold">:</td>
                      <td className="px-3 py-1.5 font-medium">PT Kinema Systrans Multimedia (Infinite Learning)</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-bold border-r border-black">Program Studi Independen</td>
                      <td className="text-center border-r border-black font-bold">:</td>
                      <td className="px-3 py-1.5 font-bold">{activeGrade.program.name}</td>
                    </tr>
                  </tbody>
                </table>

                {/* 3. Daftar Penilaian Table */}
                <table className="w-full border-collapse border border-black text-xs mb-4">
                  <thead>
                    <tr className="border-b border-black bg-gray-100 font-bold text-center">
                      <th colSpan={4} className="py-1.5 text-center text-sm font-extrabold tracking-wider border-b border-black">
                        DAFTAR PENILAIAN
                      </th>
                    </tr>
                    <tr className="border-b border-black font-bold bg-gray-50 text-center">
                      <th className="w-12 py-1.5 border-r border-black">No</th>
                      <th className="py-1.5 px-3 border-r border-black text-left">Unsur Penilaian</th>
                      <th className="w-24 py-1.5 border-r border-black">Nilai</th>
                      <th className="w-40 py-1.5">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Soft Skill Group */}
                    <tr className="bg-gray-100/70 font-bold border-b border-black">
                      <td colSpan={4} className="px-3 py-1 font-bold text-left italic">
                        Soft Skill
                      </td>
                    </tr>
                    {displaySoftSkills.map((item, idx) => (
                      <tr key={`soft-${idx}`} className="border-b border-black">
                        <td className="text-center py-1 border-r border-black font-medium">{idx + 1}.</td>
                        <td className="px-3 py-1 border-r border-black">{item.name}</td>
                        <td className="text-center py-1 border-r border-black font-semibold">
                          {Number(item.score).toFixed(2)}
                        </td>
                        <td className="text-center py-1">Initial Assessment</td>
                      </tr>
                    ))}

                    {/* Hard Skill Group */}
                    <tr className="bg-gray-100/70 font-bold border-b border-black">
                      <td colSpan={4} className="px-3 py-1 font-bold text-left italic">
                        Hard Skill
                      </td>
                    </tr>
                    {displayHardSkills.map((item, idx) => (
                      <tr key={`hard-${idx}`} className="border-b border-black">
                        <td className="text-center py-1 border-r border-black font-medium">{idx + 1}.</td>
                        <td className="px-3 py-1 border-r border-black">{item.name}</td>
                        <td className="text-center py-1 border-r border-black font-semibold">
                          {Number(item.score).toFixed(2)}
                        </td>
                        <td className="text-center py-1">Initial Assessment</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* 4. Catatan & Signature Block Table */}
                <table className="w-full border-collapse border border-black text-xs mb-4">
                  <tbody>
                    <tr>
                      <td className="w-1/2 p-3 border-r border-black align-top">
                        <div className="font-bold underline mb-1">Catatan :</div>
                        <ol className="list-decimal list-inside space-y-0.5 text-[11px] leading-snug">
                          <li>Setiap lembar penilaian digunakan untuk menilai 1 orang mahasiswa</li>
                          <li>Penulisan nilai dalam bentuk angka (1-100)</li>
                        </ol>
                      </td>
                      <td className="w-1/2 p-3 text-center align-top space-y-1">
                        <div>
                          Batam,{" "}
                          {new Date().toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "long",
                            year: "numeric",
                          })}
                        </div>
                        <div className="font-bold">Personal Mentor</div>
                        <div className="h-14 flex items-center justify-center">
                          {activeGrade.mentor?.signatureUrl && (
                            // Native img keeps the mentor signature available in the printed form.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={activeGrade.mentor.signatureUrl}
                              alt={`Tanda tangan ${activeGrade.mentor.name}`}
                              className="h-14 w-auto object-contain"
                            />
                          )}
                        </div>
                        <div className="font-bold underline text-xs">
                          {activeGrade.mentor?.fullNameWithTitle || activeGrade.mentor?.name || "-"}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* 5. Index Penilaian Infinite Learning */}
                <div className="w-full max-w-xs">
                  <table className="w-full border-collapse border border-black text-2xs text-center">
                    <thead>
                      <tr className="border-b border-black bg-gray-100 font-bold">
                        <th colSpan={2} className="py-1 border-b border-black text-[11px]">
                          INDEX PENILAIAN INFINITE LEARNING
                        </th>
                      </tr>
                      <tr className="border-b border-black font-bold bg-gray-50">
                        <th className="py-1 border-r border-black w-1/2">SCORE</th>
                        <th className="py-1 w-1/2">GRADE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black">
                      <tr><td className="py-0.5 border-r border-black">85 - 100</td><td className="py-0.5 font-bold">A</td></tr>
                      <tr><td className="py-0.5 border-r border-black">80 - 84,99</td><td className="py-0.5 font-bold">A-</td></tr>
                      <tr><td className="py-0.5 border-r border-black">75 - 79,99</td><td className="py-0.5 font-bold">B+</td></tr>
                      <tr><td className="py-0.5 border-r border-black">70 - 74,99</td><td className="py-0.5 font-bold">B</td></tr>
                      <tr><td className="py-0.5 border-r border-black">65 - 69,99</td><td className="py-0.5 font-bold">B-</td></tr>
                      <tr><td className="py-0.5 border-r border-black">60 - 64,99</td><td className="py-0.5 font-bold">C+</td></tr>
                      <tr><td className="py-0.5 border-r border-black">55 - 59,99</td><td className="py-0.5 font-bold">C</td></tr>
                      <tr><td className="py-0.5 border-r border-black">45 - 54,99</td><td className="py-0.5 font-bold">D</td></tr>
                      <tr><td className="py-0.5 border-r border-black">0 - 44,99</td><td className="py-0.5 font-bold">E</td></tr>
                    </tbody>
                  </table>
                </div>

                {/* 6. Document Footer Address */}
                <div className="pt-4 border-t border-gray-400 text-center text-[10px] text-gray-700 font-sans space-y-0.5">
                  <p className="font-semibold">
                    PT Kinema Systrans Multimedia - Jalan Hang Lekiu KM.2 Nongsa – Batam, Kepulauan Riau – Indonesia
                  </p>
                  <p>
                    Telp: +62 778 7100673 &nbsp;|&nbsp; Email: info@infinitelearning.id &nbsp;|&nbsp; www.infinitelearning.id
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ── VIEW SERTIFIKAT KELULUSAN (MASSIVE PHASE) ── */
            <Card className="border-4 border-brand-purple/40 shadow-xl bg-card relative overflow-hidden p-8">
              <div className="absolute inset-0 bg-radial from-brand-purple/5 to-transparent pointer-events-none" />

              {/* Certificate Decorative Border Container */}
              <div className="border-2 border-dashed border-brand-purple/30 p-8 rounded-2xl relative space-y-8 text-center">

                {/* Header Certificate */}
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-purple/10 text-brand-purple font-bold text-xs">
                    <Sparkles className="w-4 h-4" />
                    {subTab === "internship_certificate" ? "CERTIFICATE OF INTERNSHIP COMPLETION" : "CERTIFICATE OF STUPEN COMPLETION"}
                  </div>
                  <h1 className="font-heading font-black text-3xl md:text-4xl text-foreground tracking-tight uppercase">
                    {subTab === "internship_certificate" ? "SERTIFIKAT MAGANG (INTERNSHIP)" : "SERTIFIKAT KELULUSAN STUDI INDEPENDEN"}
                  </h1>
                  <p className="text-xs text-muted-foreground tracking-widest uppercase">
                    No. Sertifikat: IL/{subTab === "internship_certificate" ? "INTERN" : "STUPEN"}/{new Date().getFullYear()}/{activeGrade.student.id.slice(0, 6).toUpperCase()}
                  </p>
                </div>

                {/* Mentee Name Section */}
                <div className="space-y-2 py-4">
                  <p className="text-xs text-muted-foreground italic">Diberikan secara resmi kepada:</p>
                  <h2 className="font-heading font-extrabold text-3xl md:text-4xl text-brand-purple underline decoration-brand-purple/30 decoration-2 underline-offset-8">
                    {activeGrade.student.name}
                  </h2>
                  <p className="text-xs font-medium text-muted-foreground pt-2">
                    {activeGrade.student.institution}
                  </p>
                </div>

                {/* Statement Section */}
                <div className="max-w-2xl mx-auto space-y-2 text-xs leading-relaxed text-foreground">
                  <p>
                    {subTab === "internship_certificate"
                      ? "Telah secara sukses menyelesaikan seluruh rangkaian Program Magang Industri (Internship) & Implementasi Proyek pada:"
                      : "Telah secara sukses menyelesaikan seluruh rangkaian Program Studi Independen (Stupen) & Proyek Akhir pada:"}
                  </p>
                  <p className="font-heading font-bold text-base text-foreground">
                    `{activeGrade.program.name}` ({activeGrade.program.batchName})
                  </p>
                  {subTab === "internship_certificate" ? (
                    <p className="text-muted-foreground">
                      dan dinyatakan telah memenuhi kualifikasi serta standar kompetensi magang industri dengan predikat:
                    </p>
                  ) : (
                    <p className="text-muted-foreground">
                      dengan akumulasi hasil penilaian Fase Massive dan akumulasi penilaian keseluruhan sebagai berikut:
                    </p>
                  )}
                </div>

                {/* Grade Badges & Predicate */}
                <div className="flex flex-wrap justify-center items-center gap-6 py-4">
                  {subTab !== "internship_certificate" && (
                    <>
                      <div className="p-4 rounded-xl bg-card border border-border shadow-xs text-center min-w-[140px]">
                        <p className="text-[10px] text-muted-foreground font-semibold uppercase">Total Massive Score</p>
                        <p className="font-heading font-black text-2xl text-brand-purple">{activeGrade.totalMassiveScore.toFixed(1)}</p>
                      </div>

                      <div className="p-4 rounded-xl bg-card border border-border shadow-xs text-center min-w-[140px]">
                        <p className="text-[10px] text-muted-foreground font-semibold uppercase">Nilai Akumulasi Akhir</p>
                        <p className="font-heading font-black text-2xl text-brand-purple">{activeGrade.finalScore.toFixed(1)}</p>
                      </div>
                    </>
                  )}

                  <div className="p-4 rounded-xl bg-brand-purple/10 border border-brand-purple/30 text-center min-w-[180px]">
                    <p className="text-[10px] text-brand-purple font-semibold uppercase">
                      {subTab === "internship_certificate" ? "Status Kelulusan Magang" : "Predikat Kelulusan"}
                    </p>
                    <p className="font-heading font-black text-lg text-brand-purple">
                      {subTab === "internship_certificate" ? "Lulus Magang (Satisfactory)" : activeGrade.predicate}
                    </p>
                  </div>
                </div>

                {/* Signatures & Seal */}
                <div className="pt-8 flex justify-between items-end max-w-3xl mx-auto text-xs">
                  <div className="text-center">
                    <p className="font-bold text-foreground">{activeGrade.mentor?.name || "Mentor Program"}</p>
                    <div className="w-32 h-0.5 bg-border mx-auto my-2" />
                    <p className="text-[10px] text-muted-foreground">Program Mentor</p>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-brand-purple/20 border-2 border-brand-purple flex items-center justify-center mb-1">
                      <Award className="w-8 h-8 text-brand-purple" />
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground">VERIFIED CERTIFICATE</span>
                  </div>

                  <div className="text-center">
                    <p className="font-bold text-foreground">Director Infinite Learning</p>
                    <div className="w-32 h-0.5 bg-border mx-auto my-2" />
                    <p className="text-[10px] text-muted-foreground">PT Infinite Learning Indonesia</p>
                  </div>
                </div>

              </div>
            </Card>
          );
        })()}
      </div>
    </div>
  );
}
