"use client";

import { useEffect, useState } from "react";
import { API_BASE_URL } from "@/lib/config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ProgramMentee = { id: string; name?: string | null };
type ProgramClass = {
  programId?: string | null;
  enrolledStudents?: ProgramMentee[];
};
type RosterState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; students: ProgramMentee[] };

// Display-only roster. Keep this data separate from gradebook/import rosters.
export function MentorProgramMentees({
  batchId,
  programId,
}: {
  batchId?: string;
  programId?: string | null;
}) {
  const [state, setState] = useState<RosterState>({ status: "loading" });

  useEffect(() => {
    if (!batchId || !programId || programId === "all") return;

    const controller = new AbortController();
    let current = true;

    async function load() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/classes/batches/${encodeURIComponent(batchId!)}/recap-classes?view=program`,
          {
            headers: { Accept: "application/json" },
            credentials: "include",
            signal: controller.signal,
          },
        );
        if (!response.ok) throw new Error("Failed to load program mentees");
        const data: ProgramClass[] = await response.json();
        if (!Array.isArray(data)) throw new Error("Invalid program roster");

        const students = new Map<string, ProgramMentee>();
        for (const cls of data) {
          if (cls?.programId !== programId) continue;
          for (const student of cls.enrolledStudents ?? []) {
            if (student?.id && !students.has(student.id)) {
              students.set(student.id, { id: student.id, name: student.name });
            }
          }
        }
        if (current) {
          setState({
            status: "ready",
            students: [...students.values()].sort((a, b) =>
              (a.name || "").localeCompare(b.name || "", "id"),
            ),
          });
        }
      } catch {
        if (current) setState({ status: "error" });
      }
    }

    void load();
    return () => {
      current = false;
      controller.abort();
    };
  }, [batchId, programId]);

  const hasContext = Boolean(batchId && programId && programId !== "all");

  return (
    <Card className="border-border bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-heading font-bold text-foreground">
          Semua Mentee Program
        </CardTitle>
      </CardHeader>
      <CardContent aria-live="polite" aria-busy={hasContext && state.status === "loading"}>
        {!hasContext ? (
          <p className="text-sm text-muted-foreground">Pilih program untuk melihat daftar mentee.</p>
        ) : state.status === "loading" ? (
          <p role="status" className="text-sm text-muted-foreground">Memuat mentee program...</p>
        ) : state.status === "error" ? (
          <p role="alert" className="text-sm text-destructive">Gagal memuat mentee program.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">{state.students.length} mentee</p>
            {state.students.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada mentee pada program ini.</p>
            ) : (
              <ul className="max-h-72 overflow-y-auto divide-y divide-border text-sm">
                {state.students.map((student) => (
                  <li key={student.id} className="py-2 break-words text-foreground">
                    {student.name?.trim() || "Nama belum tersedia"}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
