"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Send, ShieldAlert, Undo2, X } from "lucide-react";
import { API_BASE_URL } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Batch } from "./types";

const kinds = ["kelulusan", "magang"] as const;
type Kind = (typeof kinds)[number];
const kindLabel = { kelulusan: "No. Sertifikat Kelulusan", magang: "No. Sertifikat Magang" };
const statusLabel = { synced: "Tersinkron", blank: "Belum diisi", problem: "Bermasalah", excluded: "Dikecualikan" };
const readinessLabel: Record<string, string> = {
  NUMBER_NOT_SYNCED: "Nomor belum tersinkron",
  NIM_MISSING: "NIM belum diisi",
  OFFICIAL_METADATA_UNAVAILABLE: "Data resmi belum tersedia",
  PENDING_RELEASE: "Menunggu rilis",
  NOT_PUBLISHED: "Belum diterbitkan",
  PUBLISHED: "Diterbitkan",
  EXCLUDED: "Dikecualikan (Non-Aktif)",
};

function isNonAktifStatus(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;
  return /^non[\s\-_]*aktif$|^inactive$|^excluded$/i.test(normalized);
}
const errorLabel: Record<string, string> = {
  STALE_REVISION: "Roster berubah sejak terakhir dimuat.",
  STALE_DRAFT: "Draft telah berubah sejak terakhir dimuat.",
  SYNC_CONFLICT: "Sinkronisasi dibatalkan karena ada konflik.",
  RELEASE_ACTIVE: "Masih ada rilis sertifikat aktif dalam cakupan ini.",
  CONCURRENT_CHANGE: "Ada perubahan lain yang sedang diproses.",
  DUPLICATE_NUMBER: "Nomor duplikat",
  ORPHAN_DRAFT: "Draft tidak lagi cocok dengan roster",
  REPLACEMENT_CONFIRMATION_REQUIRED: "Perlu konfirmasi penggantian nomor resmi",
  UNSYNCED_DRAFT: "Draft belum tersinkron",
};

type IssuanceDocument = {
  draftNumber: string | null;
  officialNumber: string | null;
  version: number;
  status: keyof typeof statusLabel;
  issue: string | null;
  readiness: string;
};
type Row = {
  studentId: string;
  name: string;
  email?: string;
  nim?: string | null;
  excluded?: boolean;
  documents: Record<Kind, IssuanceDocument>;
};
type Roster = {
  batchId: string;
  programId: string;
  revision: string;
  releaseState: "unreleased" | "released" | "mixed";
  metadataConfigured: boolean;
  excludedCount?: number;
  rows: Row[];
  summary: Record<Kind, { synced: number; blank: number; problem: number }>;
  nimSummary?: { filled: number; blank: number };
  complete: boolean;
};
type Conflict = { studentId: string; kind: Kind; code: string };
type Option = { id: string; name: string };
type SortField = "name" | "nim" | "kelulusan" | "magang";
type SortDir = "asc" | "desc";
type ModalState = {
  studentId: string;
  name: string;
  email?: string;
  nim: string;
  kelulusan: string;
  magang: string;
  excluded: boolean;
  wasExcluded: boolean;
  officialKelulusan: string | null;
  officialMagang: string | null;
};
type CsvPreviewRow = {
  studentId: string;
  name: string;
  nim?: string | null;
  kelulusan?: string | null;
  magang?: string | null;
  excluded?: boolean;
};
type CsvPreview = {
  matched: CsvPreviewRow[];
  unmatched: string[];
};

const selectClass = "h-9 rounded-md border border-input bg-background px-3 text-sm";

export function CertificateNumberPanel({ batches, programs, loading }: {
  batches: Batch[];
  programs: Option[];
  loading: boolean;
}) {
  const [batchId, setBatchId] = useState("");
  const [programId, setProgramId] = useState("");
  const batch = batches.find(item => item.id === batchId);
  const availablePrograms = new Map<string, Option>();
  if (batch) {
    const ids = new Set([...(batch.includedProgramIds ?? []), ...(batch.includedPrograms ?? []).map(p => p.id)]);
    if (batch.programId) ids.add(batch.programId);
    for (const program of programs) {
      if (ids.size === 0 || ids.has(program.id)) availablePrograms.set(program.id, program);
    }
    for (const program of batch.includedPrograms ?? []) availablePrograms.set(program.id, program);
    if (batch.programId && batch.programName && !availablePrograms.has(batch.programId)) {
      availablePrograms.set(batch.programId, { id: batch.programId, name: batch.programName });
    }
  }
  const program = availablePrograms.get(programId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nomor Sertifikat &amp; NIM</CardTitle>
        <CardDescription>
          Kelola NIM mentee serta No. Sertifikat Kelulusan dan Magang (via modal satuan atau impor CSV). Menyimpan NIM/draft atau sinkronisasi tidak merilis sertifikat dan tidak mengubah nilai.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap gap-4">
          <label className="grid gap-1 text-sm font-medium">Batch
            <select className={selectClass} value={batch?.id ?? ""} disabled={loading} onChange={event => {
              setBatchId(event.target.value);
              setProgramId("");
            }}>
              <option value="">Pilih batch</option>
              {batches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Program
            <select className={selectClass} value={program?.id ?? ""} disabled={loading || !batch} onChange={event => setProgramId(event.target.value)}>
              <option value="">Pilih program</option>
              {[...availablePrograms.values()].map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>
        {loading ? <p role="status">Memuat daftar batch dan program…</p> : batch && program ? (
          <IssuanceScope key={`${batch.id}/${program.id}`} batch={batch} program={program} />
        ) : <p className="text-sm text-muted-foreground">{!batches.length ? "Daftar batch tidak tersedia." : batch && !availablePrograms.size ? "Daftar program untuk batch ini tidak tersedia." : "Pilih batch dan program untuk memuat roster."}</p>}
      </CardContent>
    </Card>
  );
}

function IssuanceScope({ batch, program }: { batch: Option; program: Option }) {
  const endpoint = `${API_BASE_URL}/classes/batches/${encodeURIComponent(batch.id)}/programs/${encodeURIComponent(program.id)}/certificate-issuance`;
  const [roster, setRoster] = useState<Roster | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [releaseConfirm, setReleaseConfirm] = useState<"release" | "withdraw" | null>(null);
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null);
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(true);
  const inFlight = useRef(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [conflicts, setConflicts] = useState<Conflict[]>([]);

  const loadRoster = async (signal?: AbortSignal): Promise<Roster> => {
    const response = await fetch(endpoint, { credentials: "include", cache: "no-store", signal });
    if (!response.ok) throw new Error(requestError(response.status));
    return readScope(await response.json(), batch.id, program.id);
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadRoster(controller.signal).then(setRoster).catch((err: Error) => {
      if (!controller.signal.aborted) setError(err.message);
    }).finally(() => {
      if (!controller.signal.aborted) {
        inFlight.current = false;
        setBusy(false);
      }
    });
    return () => controller.abort();
    // IssuanceScope is keyed by batch and program; its endpoint is fixed for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = async () => {
    if (inFlight.current || modal) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setConflicts([]);
    setCsvPreview(null);
    setRoster(null);
    try {
      setRoster(await loadRoster());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat roster.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const mutate = async (method: "PUT" | "POST", path: string, body: object, successMessage?: (data: Record<string, unknown>, updated: Roster) => string, allowWhileReleased = false) => {
    if (inFlight.current || !roster || (!allowWhileReleased && roster.releaseState !== "unreleased")) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setConflicts([]);
    try {
      const response = await fetch(`${endpoint}${path}`, {
        method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (response.status === 409) {
        const conflict = await response.json().catch(() => ({}));
        setConflicts(Array.isArray(conflict?.conflicts) ? conflict.conflicts : []);
        setModal(null);
        setRoster(null);
        const reason = errorLabel[conflict?.code] ?? "Ada konflik pada nomor sertifikat.";
        try {
          setRoster(await loadRoster());
          setError(`${reason} Roster telah dimuat ulang. Periksa perubahan sebelum mencoba lagi.`);
        } catch {
          setError(`${reason} Gagal memuat ulang roster. Muat ulang sebelum mencoba lagi.`);
        }
        return;
      }
      if (!response.ok) {
        const bodyErr = await response.json().catch(() => null);
        throw new Error(typeof bodyErr?.message === "string" ? bodyErr.message : requestError(response.status));
      }
      const data = await response.json();
      const updated = readScope(data, batch.id, program.id);
      if (path === "/sync" && (!Number.isInteger(data.updatedCount) || data.updatedCount < 0)) {
        throw new Error("Jumlah perubahan tidak dapat diverifikasi. Muat ulang roster sebelum mencoba lagi.");
      }
      setRoster(updated);
      setModal(null);
      setCsvPreview(null);
      if (successMessage) {
        setNotice(successMessage(data, updated));
      } else if (path === "/sync") {
        setNotice(`${data.updatedCount === 0 ? "Tidak ada nomor resmi yang berubah." : `${data.updatedCount} nomor resmi diperbarui.`} ${updated.complete ? "Semua NIM & nomor dalam cakupan tersinkron." : "NIM atau nomor belum lengkap; periksa ringkasan dan status per dokumen."}`);
      } else {
        setNotice("Data tersimpan. Klik \"Sync Nomor Sertifikat\" untuk menyinkronkan nomor resmi.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operasi gagal.");
      setRoster(null);
      setModal(null);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const sync = () => {
    if (!roster || modal || inFlight.current || roster.releaseState !== "unreleased" || !roster.rows.length) return;
    const replaces = roster.rows.some(row => kinds.some(kind => {
      const { officialNumber, draftNumber } = row.documents[kind];
      return Boolean(officialNumber && draftNumber && officialNumber !== draftNumber);
    }));
    if (replaces && !window.confirm(`Ganti nomor resmi yang berbeda dengan draft di ${batch.name} — ${program.name}? Sinkronisasi mencakup seluruh roster (${roster.rows.length} mentee), untuk kedua jenis dokumen. Tindakan ini tidak merilis sertifikat.`)) return;
    void mutate("POST", "/sync", { revision: roster.revision, confirmReplacement: replaces });
  };

  const handleToggleReleaseCertificate = async () => {
    if (inFlight.current || !roster) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setConflicts([]);
    try {
      const response = await fetch(`${API_BASE_URL}/classes/programs/${encodeURIComponent(program.id)}/release-certificate`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(typeof data?.message === "string" ? data.message : requestError(response.status));
      }
      const updated = await loadRoster();
      setRoster(updated);
      setReleaseConfirm(null);
      if (data?.isCertificateReleased) {
        const summaries = Array.isArray(data.publicationSummary) ? data.publicationSummary : [];
        const target = summaries.find((s: { batchId?: string }) => s?.batchId === batch.id) ?? summaries[0];
        const summaryText = target?.documents
          ? ` Kelulusan: ${target.documents.kelulusan?.ready ?? 0} siap / ${target.documents.kelulusan?.blocked ?? 0} tertahan · Magang: ${target.documents.magang?.ready ?? 0} siap / ${target.documents.magang?.blocked ?? 0} tertahan.`
          : "";
        setNotice(`Sertifikat untuk ${program.name} berhasil dirilis.${summaryText}`);
      } else {
        setNotice(`Rilis sertifikat untuk ${program.name} berhasil ditarik. NIM dan nomor sertifikat kini dapat diedit kembali.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status rilis sertifikat.");
      setReleaseConfirm(null);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const downloadCsvTemplate = () => {
    if (!roster) return;
    const sorted = [...roster.rows].sort((a, b) =>
      a.name.localeCompare(b.name, "id", { sensitivity: "base" }),
    );
    const csv = Papa.unparse({
      fields: ["name", "email", "nim", "kelulusan", "magang", "status"],
      data: sorted.map(row => [
        row.name,
        row.email ?? "",
        row.nim ?? "",
        row.excluded ? "" : (row.documents.kelulusan.draftNumber ?? row.documents.kelulusan.officialNumber ?? ""),
        row.excluded ? "" : (row.documents.magang.draftNumber ?? row.documents.magang.officialNumber ?? ""),
        row.excluded ? "Non - Aktif" : "",
      ]),
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `template-sertifikat-${batch.name}-${program.name}.csv`.replace(/[^a-zA-Z0-9._-]+/g, "_");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !roster) return;
    setError("");
    setNotice("");
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (parsed) => {
        const byId = new Map(roster.rows.map(r => [r.studentId.toLowerCase(), r]));
        const byEmail = new Map(roster.rows.filter(r => r.email).map(r => [r.email!.trim().toLowerCase(), r]));
        const byName = new Map<string, Row | "AMBIGUOUS">();
        for (const r of roster.rows) {
          const k = r.name.trim().toLowerCase();
          byName.set(k, byName.has(k) ? "AMBIGUOUS" : r);
        }
        const fieldMap = new Map<string, string>();
        for (const field of parsed.meta.fields ?? []) {
          fieldMap.set(field.trim().toLowerCase(), field);
        }
        const col = (...aliases: string[]) => aliases.map(a => fieldMap.get(a)).find(Boolean);
        const idCol = col("studentid", "student_id", "id");
        const emailCol = col("email");
        const nameCol = col("name", "nama", "mentee");
        const nimCol = col("nim");
        const kelCol = col("kelulusan", "nomor_kelulusan", "nomor kelulusan", "no. sertifikat kelulusan", "certificate_number", "no_kelulusan");
        const magCol = col("magang", "nomor_magang", "nomor magang", "no. sertifikat magang", "internship_number", "no_magang");
        const statusCol = col("status", "status_mentee", "keaktifan");

        if (!nimCol && !kelCol && !magCol && !statusCol) {
          setError("CSV harus memiliki minimal satu kolom: nim, kelulusan, magang, atau status.");
          return;
        }
        const matchedMap = new Map<string, CsvPreviewRow>();
        const unmatched: string[] = [];
        for (let i = 0; i < parsed.data.length; i++) {
          const raw = parsed.data[i];
          const rawId = idCol ? (raw[idCol] ?? "").trim().toLowerCase() : "";
          const rawEmail = emailCol ? (raw[emailCol] ?? "").trim().toLowerCase() : "";
          const rawName = nameCol ? (raw[nameCol] ?? "").trim() : "";
          let student = (rawId && byId.get(rawId)) || (rawEmail && byEmail.get(rawEmail)) || undefined;
          if (!student && rawName) {
            const candidate = byName.get(rawName.toLowerCase());
            if (candidate && candidate !== "AMBIGUOUS") student = candidate;
          }
          if (!student) {
            unmatched.push(`Baris ${i + 2}: ${rawEmail || rawName || rawId || "(kosong)"}`);
            continue;
          }
          const entry: CsvPreviewRow = { studentId: student.studentId, name: student.name };
          const isExcluded = statusCol ? isNonAktifStatus(raw[statusCol] ?? "") : false;
          if (statusCol) {
            entry.excluded = isExcluded;
          }
          if (nimCol) {
            const v = (raw[nimCol] ?? "").trim();
            if (v) entry.nim = v;
          }
          if (!isExcluded) {
            if (kelCol) {
              const v = (raw[kelCol] ?? "").trim();
              if (v) entry.kelulusan = v;
            }
            if (magCol) {
              const v = (raw[magCol] ?? "").trim();
              if (v) entry.magang = v;
            }
          }
          if (entry.nim !== undefined || entry.kelulusan !== undefined || entry.magang !== undefined || entry.excluded !== undefined) {
            matchedMap.set(student.studentId, entry);
          }
        }
        setCsvPreview({ matched: [...matchedMap.values()], unmatched });
      },
      error: () => setError("Gagal membaca file CSV."),
    });
  };

  const applyCsvPreview = () => {
    if (!csvPreview?.matched.length) return;
    void mutate(
      "POST",
      "/import",
      {
        rows: csvPreview.matched.map(({ studentId, nim, kelulusan, magang, excluded }) => ({
          studentId,
          ...(nim !== undefined ? { nim } : {}),
          ...(kelulusan !== undefined ? { kelulusan } : {}),
          ...(magang !== undefined ? { magang } : {}),
          ...(excluded !== undefined ? { excluded } : {}),
        })),
      },
      (data) => {
        const excludedUpdated = Number(data.updatedExclusionCount ?? 0);
        return `Impor CSV diterapkan: ${Number(data.updatedNimCount ?? 0)} NIM, ${Number(data.updatedDraftCount ?? 0)} draft nomor${excludedUpdated ? `, & ${excludedUpdated} status Non-Aktif` : ""} diperbarui. Klik "Sync Nomor Sertifikat" untuk menyinkronkan nomor resmi.`;
      },
    );
  };

  const handleSaveModal = (event: React.FormEvent) => {
    event.preventDefault();
    if (!modal) return;
    if (locked) {
      if (modal.excluded === modal.wasExcluded) {
        setModal(null);
        return;
      }
      void mutate(
        "PUT",
        `/students/${encodeURIComponent(modal.studentId)}/exclusion`,
        { excluded: modal.excluded },
        () => modal.excluded
          ? `${modal.name} ditandai Non-Aktif dan langsung dikecualikan dari Transkrip & Sertifikat.`
          : `${modal.name} diaktifkan kembali.`,
        true,
      );
      return;
    }
    const nim = modal.nim.trim();
    const kelulusan = modal.excluded ? "" : modal.kelulusan.trim();
    const magang = modal.excluded ? "" : modal.magang.trim();
    if (nim.length > 64 || /\p{Cc}/u.test(modal.nim)) {
      setError("NIM maksimal 64 karakter dan tidak boleh berisi karakter kontrol.");
      return;
    }
    if (kelulusan.length > 128 || /\p{Cc}/u.test(modal.kelulusan) || magang.length > 128 || /\p{Cc}/u.test(modal.magang)) {
      setError("Nomor sertifikat maksimal 128 karakter dan tidak boleh berisi karakter kontrol.");
      return;
    }
    void mutate(
      "POST",
      "/import",
      {
        rows: [
          {
            studentId: modal.studentId,
            nim: nim || null,
            kelulusan: kelulusan || null,
            magang: magang || null,
            excluded: modal.excluded,
          },
        ],
      },
      (data) => {
        const nimChanged = Number(data.updatedNimCount ?? 0) > 0;
        const draftChanged = Number(data.updatedDraftCount ?? 0) > 0;
        const exclChanged = Number(data.updatedExclusionCount ?? 0) > 0;
        if (!nimChanged && !draftChanged && !exclChanged) return `Tidak ada perubahan untuk ${modal.name}.`;
        const parts = [
          exclChanged ? (modal.excluded ? "status Non-Aktif (dikecualikan)" : "status diaktifkan kembali") : "",
          nimChanged ? "NIM diperbarui" : "",
          draftChanged ? "draft nomor diperbarui — klik Sync Nomor Sertifikat untuk menerapkan" : "",
        ].filter(Boolean);
        return `Data ${modal.name} disimpan (${parts.join(", ")}).`;
      },
    );
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 opacity-45" />;
    return sortDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />;
  };

  const locked = roster?.releaseState !== "unreleased";
  const sortedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (roster?.rows ?? []).filter(row => {
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        (row.email ?? "").toLowerCase().includes(q) ||
        (row.nim ?? "").toLowerCase().includes(q) ||
        (row.documents.kelulusan.officialNumber ?? row.documents.kelulusan.draftNumber ?? "").toLowerCase().includes(q) ||
        (row.documents.magang.officialNumber ?? row.documents.magang.draftNumber ?? "").toLowerCase().includes(q)
      );
    });
    const val = (row: Row): string => {
      if (sortField === "name") return row.name;
      if (sortField === "nim") return row.nim?.trim() ?? "";
      const doc = row.documents[sortField];
      return (doc.officialNumber ?? doc.draftNumber ?? "").trim();
    };
    return [...list].sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      // Push blank entries to the bottom when sorting non-name columns ascending
      if (sortField !== "name") {
        if (!av && bv) return 1;
        if (av && !bv) return -1;
      }
      const cmp = av.localeCompare(bv, "id", { numeric: true, sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [roster?.rows, search, sortField, sortDir]);

  const excludedCount = roster?.excludedCount ?? (roster?.rows ?? []).filter(r => r.excluded).length;
  const eligibleCount = Math.max(0, (roster?.rows.length ?? 0) - excludedCount);
  const nimSummary = roster?.nimSummary ?? {
    filled: (roster?.rows ?? []).filter(r => !r.excluded && Boolean(r.nim?.trim())).length,
    blank: (roster?.rows ?? []).filter(r => !r.excluded && !r.nim?.trim()).length,
  };

  const renderNumberCell = (doc: IssuanceDocument, excluded?: boolean) => {
    if (excluded || doc.status === "excluded") {
      return (
        <div className="space-y-1">
          <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-medium bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30">
            Dikecualikan (Non-Aktif)
          </Badge>
        </div>
      );
    }
    const displayValue = doc.draftNumber ?? doc.officialNumber;
    const isDraftDifferent = Boolean(doc.draftNumber && doc.draftNumber !== doc.officialNumber);
    const badgeVariant =
      doc.status === "synced"
        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
        : doc.status === "problem"
          ? "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30"
          : "bg-muted text-muted-foreground border-border";
    return (
      <div className="space-y-1">
        <div className="font-mono text-xs break-all">
          {displayValue ? displayValue : <span className="font-sans text-muted-foreground">—</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className={`px-1.5 py-0 text-[10px] font-medium ${badgeVariant}`}>
            {isDraftDifferent && doc.issue === "UNSYNCED_DRAFT" ? "Draft belum sync" : statusLabel[doc.status]}
          </Badge>
          {doc.issue && doc.issue !== "UNSYNCED_DRAFT" && (
            <span className="text-[11px] text-destructive">{errorLabel[doc.issue] ?? doc.issue}</span>
          )}
          {doc.status === "synced" && doc.readiness === "NIM_MISSING" && (
            <span className="text-[11px] text-amber-700 dark:text-amber-400">{readinessLabel.NIM_MISSING}</span>
          )}
        </div>
        {isDraftDifferent && doc.officialNumber && (
          <div className="text-[11px] text-muted-foreground font-mono break-all">
            Resmi saat ini: {doc.officialNumber}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="space-y-4" aria-label="Cakupan nomor sertifikat">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">{batch.name} — {program.name}</h3>
          <p className="text-sm text-muted-foreground">Sync berlaku untuk seluruh roster{roster ? ` (${roster.rows.length} mentee)` : ""} dan kedua jenis sertifikat. Pastikan NIM dan nomor resmi terisi sebelum rilis.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
          <Button type="button" variant="outline" disabled={busy || !roster?.rows.length} onClick={downloadCsvTemplate}>Unduh Template CSV</Button>
          <Button type="button" variant="outline" disabled={busy || locked || !!modal || !roster?.rows.length} onClick={() => fileInputRef.current?.click()}>Impor CSV (NIM &amp; Nomor)</Button>
          <Button type="button" variant="outline" disabled={busy || !!modal || !!releaseConfirm} onClick={refresh}>Muat ulang roster</Button>
          <Button type="button" variant="secondary" disabled={busy || locked || !!modal || !!releaseConfirm || !roster?.rows.length} onClick={sync}>Sync Nomor Sertifikat</Button>
          {roster && (
            locked ? (
              <Button
                type="button"
                variant="destructive"
                disabled={busy || !!modal || !!releaseConfirm}
                onClick={() => { setError(""); setReleaseConfirm("withdraw"); }}
              >
                <Undo2 className="mr-1.5 h-4 w-4" />
                Tarik Rilis Sertifikat
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy || !!modal || !!releaseConfirm || !roster.rows.length}
                onClick={() => { setError(""); setReleaseConfirm("release"); }}
              >
                <Send className="mr-1.5 h-4 w-4" />
                Rilis Sertifikat
              </Button>
            )
          )}
        </div>
      </div>
      {busy && <p className="text-sm" role="status">{roster ? "Memproses nomor sertifikat…" : "Memuat roster…"}</p>}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm" role="status">{notice}</p>}
      {csvPreview && (
        <div className="rounded-md border border-blue-500/40 bg-blue-500/5 p-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              Pratinjau Impor CSV: {csvPreview.matched.length} mentee cocok
              {csvPreview.matched.some(r => r.excluded) ? ` (${csvPreview.matched.filter(r => r.excluded).length} Non-Aktif dikecualikan)` : ""}
              {csvPreview.unmatched.length ? ` · ${csvPreview.unmatched.length} baris tidak cocok` : ""}
            </p>
            <div className="flex gap-2">
              <Button size="sm" type="button" disabled={busy || locked || !csvPreview.matched.length} onClick={applyCsvPreview}>Terapkan Impor CSV</Button>
              <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => setCsvPreview(null)}>Batal</Button>
            </div>
          </div>
          {csvPreview.unmatched.length > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Tidak cocok (dilewati): {csvPreview.unmatched.slice(0, 8).join(", ")}{csvPreview.unmatched.length > 8 ? ` (+${csvPreview.unmatched.length - 8} lainnya)` : ""}
            </p>
          )}
          {csvPreview.matched.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded border bg-background">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted"><tr><th className="p-2">Mentee</th><th className="p-2">Status</th><th className="p-2">NIM</th><th className="p-2">No. Sertifikat Kelulusan</th><th className="p-2">No. Sertifikat Magang</th></tr></thead>
                <tbody>
                  {csvPreview.matched.map(item => (
                    <tr key={item.studentId} className={`border-t ${item.excluded ? "bg-muted/40 text-muted-foreground" : ""}`}>
                      <td className="p-2 font-medium">{item.name}</td>
                      <td className="p-2">
                        {item.excluded ? (
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px] bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30">Non - Aktif</Badge>
                        ) : (
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">Aktif</Badge>
                        )}
                      </td>
                      <td className="p-2 font-mono">{item.nim ?? "—"}</td>
                      <td className="p-2 font-mono">{item.excluded ? "Dikecualikan" : (item.kelulusan ?? "—")}</td>
                      <td className="p-2 font-mono">{item.excluded ? "Dikecualikan" : (item.magang ?? "—")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {!!conflicts.length && (
        <ul className="list-disc pl-5 text-sm" aria-label="Konflik sinkronisasi">
          {conflicts.map(({ studentId, kind, code }, index) => (
            <li key={`${studentId}/${kind}/${code}/${index}`}>
              {roster?.rows.find(row => row.studentId === studentId)?.name ?? studentId} — {kindLabel[kind]}: {errorLabel[code] ?? code}
            </li>
          ))}
        </ul>
      )}
      {roster && <>
        {locked && <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="status">
          {roster.releaseState === "mixed" ? "Sebagian kelas masih memiliki rilis aktif." : "Sertifikat dalam cakupan ini sudah dirilis."} Klik <strong>Tarik Rilis Sertifikat</strong> di atas jika ingin mengedit NIM/nomor atau melakukan sync ulang, lalu rilis kembali setelah selesai.
        </p>}
        {!roster.metadataConfigured && <p className="rounded-md border p-3 text-sm">Data resmi penerbit dan dokumen belum dikonfigurasi. Nomor tetap dapat dikelola sebelum rilis, tetapi dokumen belum siap diakses.</p>}
        <div className="grid gap-2 text-sm sm:grid-cols-4">
          <div className="rounded-md border p-3">
            <h4 className="font-semibold">Status Mentee</h4>
            <p>{eligibleCount} Aktif · {excludedCount} Non-Aktif</p>
          </div>
          <div className="rounded-md border p-3">
            <h4 className="font-semibold">NIM Mentee</h4>
            <p>{nimSummary.filled} Terisi · {nimSummary.blank} Belum diisi</p>
          </div>
          {kinds.map(kind => <div key={kind} className="rounded-md border p-3">
            <h4 className="font-semibold">{kindLabel[kind]}</h4>
            <p>{roster.summary[kind].synced} Tersinkron · {roster.summary[kind].blank} Belum diisi · {roster.summary[kind].problem} Bermasalah</p>
          </div>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{roster.complete ? "Semua NIM & nomor tersinkron. Siap dirilis oleh Head Program (akses tetap mengikuti syarat nilai Massive & logbook)." : "NIM atau nomor sertifikat belum lengkap."}</p>
          {roster.rows.length > 0 && (
            <input
              type="text"
              placeholder="Cari nama, email, NIM, atau nomor…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-9 w-72 rounded-md border border-input bg-background px-3 text-sm"
            />
          )}
        </div>
        {!roster.rows.length ? <p className="text-sm">Tidak ada mentee dalam cakupan ini.</p> : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[60rem] border-separate border-spacing-0 text-left text-sm">
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 min-w-[14rem] border-b border-r border-border bg-muted p-3 font-semibold shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                  >
                    <button type="button" onClick={() => toggleSort("name")} className="inline-flex items-center gap-1.5 hover:text-foreground cursor-pointer">
                      <span>Mentee</span>
                      {renderSortIcon("name")}
                    </button>
                  </th>
                  <th scope="col" className="min-w-[10rem] border-b border-border bg-muted p-3 font-semibold">
                    <button type="button" onClick={() => toggleSort("nim")} className="inline-flex items-center gap-1.5 hover:text-foreground cursor-pointer">
                      <span>NIM</span>
                      {renderSortIcon("nim")}
                    </button>
                  </th>
                  <th scope="col" className="min-w-[17rem] border-b border-border bg-muted p-3 font-semibold">
                    <button type="button" onClick={() => toggleSort("kelulusan")} className="inline-flex items-center gap-1.5 hover:text-foreground cursor-pointer">
                      <span>No. Sertifikat Kelulusan</span>
                      {renderSortIcon("kelulusan")}
                    </button>
                  </th>
                  <th scope="col" className="min-w-[17rem] border-b border-border bg-muted p-3 font-semibold">
                    <button type="button" onClick={() => toggleSort("magang")} className="inline-flex items-center gap-1.5 hover:text-foreground cursor-pointer">
                      <span>No. Sertifikat Magang</span>
                      {renderSortIcon("magang")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="sticky right-0 z-20 w-[6.5rem] border-b border-l border-border bg-muted p-3 text-center font-semibold shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-muted-foreground">
                      Tidak ada mentee yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : sortedRows.map(row => (
                  <tr className={`group hover:bg-muted/30 ${row.excluded ? "bg-muted/25 opacity-75" : ""}`} key={row.studentId}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-b border-r border-border bg-background p-3 align-middle font-medium shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)] group-hover:bg-muted/30"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`font-medium ${row.excluded ? "line-through text-muted-foreground" : "text-foreground"}`}>{row.name}</span>
                        {row.excluded && (
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-medium bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30">
                            Non - Aktif
                          </Badge>
                        )}
                      </div>
                      {row.email && <div className="text-xs font-normal text-muted-foreground">{row.email}</div>}
                    </th>
                    <td className="border-b border-border p-3 align-middle">
                      {row.nim?.trim() ? (
                        <span className="font-mono text-xs">{row.nim}</span>
                      ) : row.excluded ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <span className="text-xs text-amber-700 dark:text-amber-400">Belum diisi</span>
                      )}
                    </td>
                    <td className="border-b border-border p-3 align-middle">
                      {renderNumberCell(row.documents.kelulusan, row.excluded)}
                    </td>
                    <td className="border-b border-border p-3 align-middle">
                      {renderNumberCell(row.documents.magang, row.excluded)}
                    </td>
                    <td className="sticky right-0 z-10 border-b border-l border-border bg-background p-3 text-center align-middle shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.08)] group-hover:bg-muted/30">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Edit NIM & Nomor Sertifikat — ${row.name}`}
                        disabled={busy || (locked && Boolean(row.excluded))}
                        onClick={() => {
                          setError("");
                          setModal({
                            studentId: row.studentId,
                            name: row.name,
                            email: row.email,
                            nim: row.nim ?? "",
                            kelulusan: row.documents.kelulusan.draftNumber ?? row.documents.kelulusan.officialNumber ?? "",
                            magang: row.documents.magang.draftNumber ?? row.documents.magang.officialNumber ?? "",
                            excluded: Boolean(row.excluded),
                            wasExcluded: Boolean(row.excluded),
                            officialKelulusan: row.documents.kelulusan.officialNumber,
                            officialMagang: row.documents.magang.officialNumber,
                          });
                        }}
                      >
                        <Pencil className="mr-1.5 h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>}

      {/* Modal Konfirmasi Rilis / Tarik Rilis Sertifikat */}
      {releaseConfirm && roster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-release-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3 border-b border-border pb-3">
              <div className="rounded-lg bg-amber-500/10 p-2 text-amber-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h4 id="cert-release-modal-title" className="text-base font-semibold text-foreground">
                  {releaseConfirm === "release" ? "Rilis Sertifikat Program?" : "Tarik Rilis Sertifikat Program?"}
                </h4>
                <p className="text-xs text-muted-foreground">{batch.name} — {program.name}</p>
              </div>
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setReleaseConfirm(null)} aria-label="Tutup modal">
                <X className="h-4 w-4" />
              </Button>
            </div>
            {releaseConfirm === "release" ? (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Merilis sertifikat akan menerbitkan dokumen bagi mentee yang memenuhi syarat (<strong>NIM terisi</strong>, <strong>nomor tersinkron</strong>, <strong>logbook Bulan 1–4 Accepted</strong>, dan <strong>nilai Massive lengkap</strong> untuk Kelulusan).
                </p>
                <p className="text-xs">
                  Status mentee aktif saat ini: NIM <strong>{nimSummary.filled}/{eligibleCount}</strong> · Kelulusan <strong>{roster.summary.kelulusan.synced}/{eligibleCount}</strong> · Magang <strong>{roster.summary.magang.synced}/{eligibleCount}</strong> tersinkron{excludedCount > 0 ? ` · ${excludedCount} mentee Non-Aktif dikecualikan` : ""}.
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Selama rilis aktif, NIM dan nomor sertifikat terkunci dari perubahan. Pastikan Transkrip (Micro) program ini sudah dirilis terlebih dahulu.
                </p>
              </div>
            ) : (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Menarik rilis akan mengunci sementara akses Sertifikat Kelulusan dan Magang seluruh mentee pada <strong>{program.name}</strong> agar Admin dapat mengedit NIM/nomor dan melakukan Sync ulang.
                </p>
                <p className="text-xs">
                  Nomor resmi dan draft yang sudah tersimpan tidak akan terhapus. Setelah selesai koreksi, klik <strong>Rilis Sertifikat</strong> kembali.
                </p>
              </div>
            )}
            <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setReleaseConfirm(null)}>Batal</Button>
              <Button
                type="button"
                variant={releaseConfirm === "withdraw" ? "destructive" : "default"}
                disabled={busy}
                onClick={() => void handleToggleReleaseCertificate()}
              >
                {busy ? "Memproses…" : releaseConfirm === "release" ? "Ya, Rilis Sertifikat" : "Ya, Tarik Rilis"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Input NIM & Nomor Sertifikat */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-edit-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h4 id="cert-edit-modal-title" className="text-base font-semibold text-foreground">
                  Edit NIM &amp; Nomor Sertifikat
                </h4>
                <p className="text-xs text-muted-foreground">
                  {modal.name}{modal.email ? ` · ${modal.email}` : ""}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setModal(null)} aria-label="Tutup modal">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <label className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={modal.excluded}
                  disabled={busy || (locked && modal.wasExcluded)}
                  onChange={e => setModal({ ...modal, excluded: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-input accent-destructive"
                />
                <span className="space-y-0.5">
                  <span className="block font-medium text-foreground">Status Non - Aktif (Kecualikan dari Transkrip &amp; Sertifikat)</span>
                  <span className="block text-xs text-muted-foreground">
                    Mentee tetap dapat login ke LMS, tetapi Transkrip dan Sertifikat (Kelulusan &amp; Magang) tidak akan diterbitkan.
                  </span>
                </span>
              </label>

              <label className="grid gap-1.5 text-sm font-medium">
                <span>NIM</span>
                <input
                  type="text"
                  autoFocus
                  maxLength={64}
                  disabled={busy || locked}
                  placeholder="Contoh: 23052010030"
                  value={modal.nim}
                  onChange={e => setModal({ ...modal, nim: e.target.value })}
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-sm"
                />
              </label>

              <label className="grid gap-1.5 text-sm font-medium">
                <span>No. Sertifikat Kelulusan</span>
                <input
                  type="text"
                  maxLength={128}
                  disabled={busy || locked || modal.excluded}
                  placeholder={modal.excluded ? "Dikecualikan (Non - Aktif)" : "Contoh: 0001/IL-CODING-BOOTCAMP/MICB/X/2026"}
                  value={modal.excluded ? "" : modal.kelulusan}
                  onChange={e => setModal({ ...modal, kelulusan: e.target.value })}
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-sm disabled:opacity-60"
                />
                {!modal.excluded && modal.officialKelulusan && (
                  <span className="text-xs font-normal text-muted-foreground font-mono">
                    Nomor resmi tersinkron: {modal.officialKelulusan}
                  </span>
                )}
              </label>

              <label className="grid gap-1.5 text-sm font-medium">
                <span>No. Sertifikat Magang</span>
                <input
                  type="text"
                  maxLength={128}
                  disabled={busy || locked || modal.excluded}
                  placeholder={modal.excluded ? "Dikecualikan (Non - Aktif)" : "Contoh: 0001/IL-INTERNSHIP/MICB/X/2026"}
                  value={modal.excluded ? "" : modal.magang}
                  onChange={e => setModal({ ...modal, magang: e.target.value })}
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-sm disabled:opacity-60"
                />
                {!modal.excluded && modal.officialMagang && (
                  <span className="text-xs font-normal text-muted-foreground font-mono">
                    Nomor resmi tersinkron: {modal.officialMagang}
                  </span>
                )}
              </label>

              <p className="text-xs text-muted-foreground">
                {locked
                  ? "Rilis sertifikat sedang aktif. Anda tetap dapat menandai mentee Non - Aktif agar akses dokumennya langsung dikecualikan."
                  : "NIM tersimpan langsung; perubahan No. Sertifikat tersimpan sebagai draft dan baru menjadi nomor resmi setelah klik Sync Nomor Sertifikat."}
              </p>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" disabled={busy} onClick={() => setModal(null)}>Batal</Button>
                <Button type="submit" variant={modal.excluded && !modal.wasExcluded ? "destructive" : "default"} disabled={busy || (locked && modal.excluded === modal.wasExcluded)}>
                  {locked && modal.excluded ? "Kecualikan Sekarang" : "Simpan"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

function readScope(data: Roster | null, batchId: string, programId: string): Roster {
  if (data?.batchId !== batchId || data.programId !== programId || typeof data.revision !== "string" ||
      !Array.isArray(data.rows) || !data.summary?.kelulusan || !data.summary?.magang ||
      !["unreleased", "released", "mixed"].includes(data.releaseState)) {
    throw new Error("Respons roster tidak dapat diverifikasi. Muat ulang roster sebelum mencoba lagi.");
  }
  return data;
}

function requestError(status: number) {
  if (status === 400) return "Nomor atau permintaan tidak valid. Periksa kembali isian.";
  if (status === 403 || status === 401) return "Anda tidak memiliki akses ke nomor sertifikat.";
  if (status === 404) return "Batch, program, atau mentee tidak ditemukan dalam cakupan ini.";
  return "Permintaan nomor sertifikat gagal. Muat ulang roster sebelum mencoba lagi.";
}
