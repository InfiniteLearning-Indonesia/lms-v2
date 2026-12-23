"use client";

import { useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import { API_BASE_URL } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Batch } from "./types";

const kinds = ["kelulusan", "magang"] as const;
type Kind = (typeof kinds)[number];
const kindLabel = { kelulusan: "Kelulusan", magang: "Magang" };
const statusLabel = { synced: "Tersinkron", blank: "Belum diisi", problem: "Bermasalah" };
const readinessLabel: Record<string, string> = {
  NUMBER_NOT_SYNCED: "Nomor belum tersinkron",
  NIM_MISSING: "NIM belum diisi",
  OFFICIAL_METADATA_UNAVAILABLE: "Data resmi belum tersedia",
  PENDING_RELEASE: "Menunggu rilis",
  NOT_PUBLISHED: "Belum diterbitkan",
  PUBLISHED: "Diterbitkan (akses mengikuti syarat mentee)",
};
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
  documents: Record<Kind, IssuanceDocument>;
};
type Roster = {
  batchId: string;
  programId: string;
  revision: string;
  releaseState: "unreleased" | "released" | "mixed";
  metadataConfigured: boolean;
  rows: Row[];
  summary: Record<Kind, Record<keyof typeof statusLabel, number>>;
  nimSummary?: { filled: number; blank: number };
  complete: boolean;
};
type Conflict = { studentId: string; kind: Kind; code: string };
type Option = { id: string; name: string };
type Edit =
  | { mode: "draft"; studentId: string; kind: Kind; number: string; version: number }
  | { mode: "nim"; studentId: string; nim: string };
type CsvPreviewRow = {
  studentId: string;
  name: string;
  nim?: string | null;
  kelulusan?: string | null;
  magang?: string | null;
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
          Kelola NIM mentee serta nomor resmi Kelulusan dan Magang (satuan atau impor CSV). Menyimpan NIM/draft atau melakukan sinkronisasi tidak merilis sertifikat dan tidak mengubah nilai.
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
  const [edit, setEdit] = useState<Edit | null>(null);
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null);
  const [search, setSearch] = useState("");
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
    if (inFlight.current || edit) return;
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

  const mutate = async (method: "PUT" | "POST", path: string, body: object, successMessage?: (data: Record<string, unknown>, updated: Roster) => string) => {
    if (inFlight.current || !roster || roster.releaseState !== "unreleased") return;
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
        setEdit(null);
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
      setEdit(null);
      setCsvPreview(null);
      if (successMessage) {
        setNotice(successMessage(data, updated));
      } else if (path === "/sync") {
        setNotice(`${data.updatedCount === 0 ? "Tidak ada nomor resmi yang berubah." : `${data.updatedCount} nomor resmi diperbarui.`} ${updated.complete ? "Semua NIM & nomor dalam cakupan tersinkron." : "NIM atau nomor belum lengkap; periksa ringkasan dan status per dokumen."}`);
      } else {
        setNotice("Draft disimpan. Nomor resmi tidak berubah.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operasi gagal.");
      if (!(err instanceof InvalidInputError)) {
        setRoster(null);
        setEdit(null);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const sync = () => {
    if (!roster || edit || inFlight.current || roster.releaseState !== "unreleased" || !roster.rows.length) return;
    const replaces = roster.rows.some(row => kinds.some(kind => {
      const { officialNumber, draftNumber } = row.documents[kind];
      return Boolean(officialNumber && draftNumber && officialNumber !== draftNumber);
    }));
    if (replaces && !window.confirm(`Ganti nomor resmi yang berbeda dengan draft di ${batch.name} — ${program.name}? Sinkronisasi mencakup seluruh roster (${roster.rows.length} mentee), untuk kedua jenis dokumen. Tindakan ini tidak merilis sertifikat.`)) return;
    void mutate("POST", "/sync", { revision: roster.revision, confirmReplacement: replaces });
  };

  const downloadCsvTemplate = () => {
    if (!roster) return;
    const csv = Papa.unparse({
      fields: ["studentId", "name", "email", "nim", "kelulusan", "magang"],
      data: roster.rows.map(row => [
        row.studentId,
        row.name,
        row.email ?? "",
        row.nim ?? "",
        row.documents.kelulusan.draftNumber ?? row.documents.kelulusan.officialNumber ?? "",
        row.documents.magang.draftNumber ?? row.documents.magang.officialNumber ?? "",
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
        const kelCol = col("kelulusan", "nomor_kelulusan", "nomor kelulusan", "certificate_number", "no_kelulusan");
        const magCol = col("magang", "nomor_magang", "nomor magang", "internship_number", "no_magang");

        if (!nimCol && !kelCol && !magCol) {
          setError("CSV harus memiliki minimal satu kolom: nim, kelulusan, atau magang.");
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
          if (nimCol) {
            const v = (raw[nimCol] ?? "").trim();
            if (v) entry.nim = v;
          }
          if (kelCol) {
            const v = (raw[kelCol] ?? "").trim();
            if (v) entry.kelulusan = v;
          }
          if (magCol) {
            const v = (raw[magCol] ?? "").trim();
            if (v) entry.magang = v;
          }
          if (entry.nim !== undefined || entry.kelulusan !== undefined || entry.magang !== undefined) {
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
        rows: csvPreview.matched.map(({ studentId, nim, kelulusan, magang }) => ({
          studentId,
          ...(nim !== undefined ? { nim } : {}),
          ...(kelulusan !== undefined ? { kelulusan } : {}),
          ...(magang !== undefined ? { magang } : {}),
        })),
      },
      (data) => `Impor CSV diterapkan: ${Number(data.updatedNimCount ?? 0)} NIM & ${Number(data.updatedDraftCount ?? 0)} draft nomor diperbarui. Klik "Sync Nomor Sertifikat" untuk menyinkronkan nomor resmi.`,
    );
  };

  const locked = roster?.releaseState !== "unreleased";
  const filteredRows = (roster?.rows ?? []).filter(row => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return row.name.toLowerCase().includes(q) || (row.email ?? "").toLowerCase().includes(q) || (row.nim ?? "").toLowerCase().includes(q);
  });
  const nimSummary = roster?.nimSummary ?? {
    filled: (roster?.rows ?? []).filter(r => Boolean(r.nim?.trim())).length,
    blank: (roster?.rows ?? []).filter(r => !r.nim?.trim()).length,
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
          <Button type="button" variant="outline" disabled={busy || locked || !!edit || !roster?.rows.length} onClick={() => fileInputRef.current?.click()}>Impor CSV (NIM &amp; Nomor)</Button>
          <Button type="button" variant="outline" disabled={busy || !!edit} onClick={refresh}>Muat ulang roster</Button>
          <Button type="button" disabled={busy || locked || !!edit || !roster?.rows.length} onClick={sync}>Sync Nomor Sertifikat</Button>
        </div>
      </div>
      {busy && <p className="text-sm" role="status">{roster ? "Memproses nomor sertifikat…" : "Memuat roster…"}</p>}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm" role="status">{notice}</p>}
      {csvPreview && (
        <div className="rounded-md border border-blue-500/40 bg-blue-500/5 p-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              Pratinjau Impor CSV: {csvPreview.matched.length} mentee cocok{csvPreview.unmatched.length ? ` · ${csvPreview.unmatched.length} baris tidak cocok` : ""}
            </p>
            <div className="flex gap-2">
              <Button size="sm" type="button" disabled={busy || locked || !csvPreview.matched.length} onClick={applyCsvPreview}>Terapkan NIM &amp; Draft</Button>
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
                <thead className="bg-muted"><tr><th className="p-2">Mentee</th><th className="p-2">NIM</th><th className="p-2">Draft Kelulusan</th><th className="p-2">Draft Magang</th></tr></thead>
                <tbody>
                  {csvPreview.matched.map(item => (
                    <tr key={item.studentId} className="border-t">
                      <td className="p-2 font-medium">{item.name}</td>
                      <td className="p-2">{item.nim ?? "—"}</td>
                      <td className="p-2">{item.kelulusan ?? "—"}</td>
                      <td className="p-2">{item.magang ?? "—"}</td>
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
        {locked && <p className="rounded-md border p-3 text-sm" role="status">
          {roster.releaseState === "mixed" ? "Sebagian kelas masih memiliki rilis aktif." : "Sertifikat dalam cakupan ini sudah dirilis."} Tarik rilis melalui Assessment → Massive sebelum mengedit NIM/nomor atau melakukan sync. Setelah koreksi, rilis ulang secara terpisah.
        </p>}
        {!roster.metadataConfigured && <p className="rounded-md border p-3 text-sm">Data resmi penerbit dan dokumen belum dikonfigurasi. Nomor tetap dapat dikelola sebelum rilis, tetapi dokumen belum siap diakses.</p>}
        <div className="grid gap-2 text-sm sm:grid-cols-3">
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
              placeholder="Cari nama, email, atau NIM…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-9 w-64 rounded-md border border-input bg-background px-3 text-sm"
            />
          )}
        </div>
        {!roster.rows.length ? <p className="text-sm">Tidak ada mentee dalam cakupan ini.</p> : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[54rem] text-left text-sm">
              <thead className="bg-muted"><tr>
                <th scope="col" className="p-3">Mentee</th>
                <th scope="col" className="p-3">NIM</th>
                {kinds.map(kind => <th key={kind} scope="col" className="p-3">{kindLabel[kind]}</th>)}
              </tr></thead>
              <tbody>
                {filteredRows.map(row => {
                  const editingNim = edit?.mode === "nim" && edit.studentId === row.studentId ? edit : null;
                  return <tr className="border-t align-top" key={row.studentId}>
                    <th scope="row" className="p-3 font-medium">
                      <div>{row.name}</div>
                      {row.email && <div className="text-xs font-normal text-muted-foreground">{row.email}</div>}
                    </th>
                    <td className="space-y-1 p-3">
                      {editingNim ? (
                        <form className="space-y-2" onSubmit={event => {
                          event.preventDefault();
                          const nim = editingNim.nim.trim();
                          if (nim.length > 64 || /\p{Cc}/u.test(editingNim.nim)) {
                            setError("NIM maksimal 64 karakter dan tidak boleh berisi karakter kontrol.");
                            return;
                          }
                          void mutate("PUT", `/students/${encodeURIComponent(row.studentId)}/nim`, { nim: nim || null }, () => "NIM berhasil disimpan.");
                        }}>
                          <label className="grid gap-1 text-xs">NIM — {row.name}
                            <input className="h-9 rounded-md border border-input bg-background px-2 text-sm" autoFocus disabled={busy || locked} maxLength={64} value={editingNim.nim} onChange={event => setEdit({ mode: "nim", studentId: row.studentId, nim: event.target.value })} />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" type="submit" disabled={busy || locked}>Simpan NIM</Button>
                            <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => setEdit(null)}>Batal</Button>
                          </div>
                        </form>
                      ) : <>
                        <p className="font-mono text-xs">{row.nim?.trim() ? row.nim : <span className="text-amber-700 dark:text-amber-400">Belum diisi</span>}</p>
                        <Button type="button" variant="outline" size="sm" aria-label={`Edit NIM — ${row.name}`} disabled={locked || busy || !!edit} onClick={() => setEdit({ mode: "nim", studentId: row.studentId, nim: row.nim ?? "" })}>Edit NIM</Button>
                      </>}
                    </td>
                    {kinds.map(kind => {
                      const doc = row.documents[kind];
                      const editing = edit?.mode === "draft" && edit.studentId === row.studentId && edit.kind === kind ? edit : null;
                      return <td key={kind} className="space-y-1 p-3">
                        <p>Status: <strong>{statusLabel[doc.status]}</strong></p>
                        <p>Kesiapan: {readinessLabel[doc.readiness] ?? "Belum diketahui"}</p>
                        {doc.issue && <p className="text-destructive">{errorLabel[doc.issue] ?? doc.issue}</p>}
                        <p className="whitespace-pre-wrap break-all">Nomor resmi: {doc.officialNumber ?? "—"}</p>
                        {editing ? (
                          <form className="space-y-2" onSubmit={event => {
                            event.preventDefault();
                            const number = editing.number.trim();
                            if (number.length > 128 || /\p{Cc}/u.test(editing.number)) {
                              setError("Nomor maksimal 128 karakter dan tidak boleh berisi karakter kontrol.");
                              return;
                            }
                            void mutate("PUT", `/students/${encodeURIComponent(row.studentId)}/draft`, { kind, number: number || null, expectedVersion: editing.version });
                          }}>
                            <label className="grid gap-1">Draft {kindLabel[kind]} — {row.name}
                              <input className="h-9 rounded-md border border-input bg-background px-2" autoFocus disabled={busy || locked} maxLength={128} value={editing.number} onChange={event => setEdit({ ...editing, number: event.target.value })} />
                            </label>
                            <p className="text-xs text-muted-foreground">Kosongkan untuk menghapus draft saja.</p>
                            <div className="flex flex-wrap gap-2">
                              <Button size="sm" type="submit" disabled={busy || locked}>Simpan draft</Button>
                              <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => setEdit(null)}>Batal</Button>
                            </div>
                          </form>
                        ) : <>
                          <p className="whitespace-pre-wrap break-all">Draft: {doc.draftNumber ?? "—"}</p>
                          <Button type="button" variant="outline" size="sm" aria-label={`Edit draft ${kindLabel[kind]} — ${row.name}`} disabled={locked || busy || !!edit} onClick={() => setEdit({ mode: "draft", studentId: row.studentId, kind, number: doc.draftNumber ?? "", version: doc.version })}>Edit draft</Button>
                        </>}
                      </td>;
                    })}
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </>}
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

class InvalidInputError extends Error {}

function requestError(status: number) {
  if (status === 400) return "Nomor atau permintaan tidak valid. Periksa kembali isian.";
  if (status === 403 || status === 401) return "Anda tidak memiliki akses ke nomor sertifikat.";
  if (status === 404) return "Batch, program, atau mentee tidak ditemukan dalam cakupan ini.";
  return "Permintaan nomor sertifikat gagal. Muat ulang roster sebelum mencoba lagi.";
}
