# Rencana Kerja Berikutnya — Integrasi Backend dan Handoff Hermes

**Diperbarui:** 26 Oktober 2026
**Frontend repository/branch:** `lms-v2` / `fe-v3`
**Frontend HEAD yang diperiksa:** `1a5e536` — FE08 finalization
**Backend repository/branch yang diperiksa:** `api-lms-v2` / `be-v3`
**Backend HEAD lokal yang diperiksa:** `2cbbcbf` — M00–M09 checkpoints
**Status:** FE08 UI-first committed; integrasi FE01–FE08 dan final release masih menunggu audit kontrak, backend, identity owner, dan deployment.

Dokumen ini menjadi titik masuk kerja lanjutan di Hermes VPS. Hash di atas adalah kondisi checkout lokal yang diperiksa pada tanggal dokumen; saat memulai di Hermes, verifikasi ulang branch, remote, commit, dirty worktree, OpenAPI checksum, dan evidence backend. Jangan menganggap remote belum berubah hanya dari catatan ini.

## Ringkasan eksekutif

- Roadmap UI-first frontend berakhir di FE08. **Belum ada FE09** pada implementation plan.
- FE08 sudah di-commit (`1a5e536`) dan gate lokal lulus. Status checkpoint tetap `BLOCKED_BACKEND 6/8`: D07 real HTTPS integration dan D08 release approval belum selesai.
- Klarifikasi bisnis 26 Oktober menambah kebutuhan Assign Matrix Admin dan Logbook pair-scope. Keduanya belum diimplementasikan/terintegrasi; cek [domain relationship](DOMAIN_RELATIONSHIP_MENTEE_MENTOR_CLASS.md) sebelum mengubah contract atau UI.
- Langkah pertama bukan membuka FE09. Audit kontrak frontend vs backend terbaru, perbarui status/handoff yang sudah stale, lalu pilih integration slice yang prasyaratnya benar-benar tersedia.
- Urutan journey integration target adalah FE01 → FE02 → FE03 → FE04 → FE05 → FE06 → FE07; FE08 D07–D08 ditutup sesudah identity dan domain journey terpilih siap. Urutan boleh bergeser hanya jika audit kontrak membuktikan slice lain siap dan tidak melompati dependency.
- Perubahan visual tetap boleh masuk kapan saja sebagai polish terpisah selama semantik kontrak, authority, capability, lifecycle, dan command tidak berubah.
- Backend status lokal yang diperiksa menampilkan banyak slice synthetic/local, tetapi total M00–M18 masih `0/97` deliverable canonical. Synthetic PASS bukan bukti integrasi staging/production. Re-audit source dan environment aktual di Hermes sebelum menetapkan blocker.

## 1. Kondisi FE08 dan bukti

FE08 mengirimkan Landing dan Status baru, root 404, metadata, skip link, theme target 44 px, header security baseline, route bundle budget, accessibility scan, Chromium regression, Firefox/WebKit smoke, cleanup source mati, dan dokumentasi release boundary.

Gate yang tercatat pada checkpoint FE08:

| Bukti lokal | Hasil |
|---|---|
| `npm run check` | PASS; assets, contract, lint, typecheck, Vitest 148/148, production build, route budget, bundle scan |
| `npm run test:e2e` | PASS 33/33; Chromium 31, Firefox 1, WebKit 1 |
| Contract snapshot pada saat FE08 | `cp11-cp12`, checksum `00b66b2ee0ed…` |
| D01–D06 | Terverifikasi lokal |
| D07 | Menunggu identity/domain journey melalui HTTPS deployment nyata |
| D08 | Menunggu manual screen reader, security/deployment review, monitoring, release approval/evidence |

FE08 tidak mengaktifkan login atau business mutation. HSTS dan HTTPS redirect perlu diverifikasi di edge/TLS deployment; tidak boleh disimpulkan dari local app test.

Referensi: [FE08](checkpoints/FE08.md), [status implementasi](IMPLEMENTATION_STATUS.md), [handoff](OPENCODE_HANDOFF.md).

## 2. Perubahan visual yang diusulkan

Visual revision dapat dilakukan tanpa menunggu backend jika tetap presentation-only. Sebelum implementasi, tandai tiap usulan sebagai salah satu dari dua kategori berikut.

### Aman sebagai revisi visual

- Typography, spacing, warna, icon, border, shadow, density, responsive layout, navigasi visual, empty/loading/error presentation.
- Copy yang memperjelas kondisi yang sudah ada tanpa mengubah status/domain semantics.
- Keyboard/focus/contrast/touch-target/accessibility improvement.
- Reorganisasi komponen selama route ownership, resource identity, data, authority, dan aksi pengguna tetap sama.
- Animasi landing dan login sudah diterapkan, termasuk saat pengguna masuk dari landing. Setelah ditinjau, mulai uji coba animasi dashboard pada panel detail Activity di Pembelajaran. [Animasi landing dan login](FRONTEND_IMPLEMENTATION_PLAN.md#44-animasi-landing-dan-login) · [Standar animasi dashboard](FRONTEND_IMPLEMENTATION_PLAN.md#45-animasi-dashboard).

### Perlu audit contract/product lebih dulu

- Field/data baru atau perubahan arti field/status yang datang dari backend.
- Role/capability, siapa dapat melihat/mengubah, scope Class/User, atau aturan enrollment.
- Lifecycle, urutan/status transisi, versi/conflict, receipt, retry/idempotency, atau hasil command.
- Route/deep link/query yang menjadi identifier atau mengubah resource ownership.
- Membuat control aktif, menambah command, membuat UI mengklaim data tersimpan/berhasil, atau memperlihatkan health/integration state baru.
- Perubahan entity/relasi, seperti siapa membuat user, siapa menugaskan Teacher/Student, atau ownership section/activity.

### Alur review revisi visual

1. User menyampaikan screenshot/tujuan/perangkat/actor yang terdampak.
2. Cocokkan perubahan dengan screen dan capability saat ini; dokumentasikan apakah presentation-only atau contract-affecting.
3. Jika presentation-only, implementasi boleh langsung, dengan unit/component test untuk logic/state yang berubah dan Playwright regression pada journey terkait.
4. Jika contract-affecting, tulis pertanyaan domain dan acceptance criteria; kontrak canonical dibekukan di backend/OpenAPI sebelum mengubah transport atau menyalakan command.
5. Periksa desktop, mobile, keyboard, dark/reduced-motion bila relevan; update screenshot baseline hanya setelah inspeksi visual.
6. Pastikan route, actor scope, capability, final request, dan dependency state tidak bergeser diam-diam.

**Default:** jangan menolak revisi hanya karena backend belum selesai. Desain/presentasi dapat diperbaiki; integrasi baru dan klaim authoritative harus menunggu contract/response yang sesuai.

## 3. Fase kerja setelah FE08

### Fase 0 — Handoff dan contract reality check

Kerjakan dahulu saat membuka pekerjaan di Hermes:

1. Periksa `git status`, branch, `HEAD`, remotes, dan hubungan frontend/backend; pertahankan semua dirty change yang ditemukan.
2. Baca `AGENTS.md`, root `ImplementationPlan.MD`, [dokumen relasi domain](DOMAIN_RELATIONSHIP_MENTEE_MENTOR_CLASS.md), frontend implementation plan, handoff ini, checkpoint FE yang dipilih, backend `IMPLEMENTATION_STATUS.md`, module brief, dan canonical OpenAPI.
3. Catat commit backend terbaru, generated contract snapshot/checksum, OpenAPI paths/schema/error/security, migration status, serta bukti environment (local/synthetic/shared/staging/production).
4. Diff backend OpenAPI terhadap snapshot frontend `00b66b2ee0ed…`; jangan menganggap nama branch atau backend module status sebagai bukti request browser siap.
5. Buat matrix `FE → API/schema/capability/CSRF/version/receipt → real journey → status` dan pisahkan gap contract dari gap implementation/deployment. Audit eksplisit Program track/Lead, Assign Matrix quota/randomization, dan logbook Personal Mentor pair-scope.
6. Perbarui tanggal, baseline commit, angka QA, dan blocker di dokumen status/handoff sebelum coding integration.

**Exit:** ada satu slice paling kecil yang punya schema/path/error/security/capability dan environment test yang jelas. Bila identity bridge atau HTTPS test environment masih tidak tersedia, lanjutkan pekerjaan backend/contract yang terotorisasi atau visual polish; jangan membuat integration pura-pura.

### Fase 1 — FE01 identity dan workspace

Target: **FE01-T13** real HTTPS journey.

Prerequisite backend/identity owner: challenge/authorization redirect yang canonical, allowlisted owner, callback opaque one-time code, expiry/replay/issuer checks, code exchange, `Secure`/`HttpOnly`/`SameSite` cookie, CSRF bootstrap/refresh lintas tab, actor profile, `/me/classes` dengan contextual capability, logout/session revocation.

Journey: login → identity owner → callback code → code exchange → actor/workspace → refresh/new tab → logout/revoke; pastikan tidak ada token di URL, browser storage, atau Authorization header. FE01 baru dapat integrated setelah journey browser HTTPS nyata lulus.

### Fase 2 — FE02 Class dan participation

Target: **FE02-T12**.

Prerequisite: actor-scoped Class list/detail, `/me/classes`, capability/assignable-role projection, identity directory/search, participant list/history, create/edit/lifecycle commands, required version + typed conflict, CSRF, idempotency dan durable receipt.

Journey: Admin membuat Class → assign Teacher/Student → tetapkan Program track bila fitur alokasi personal dipakai → Teacher membuka Class → publish/lifecycle yang diizinkan → suspend/reactivate/end → baca history. Pertahankan keputusan assigned-only; Student tidak self-enroll. Assign Matrix bukan deliverable FE02 lama dan perlu M05 contract extension. Jangan melonggarkan version fail-closed bila response canonical belum mewajibkan version.

### Fase 3 — FE03 Learning dan private files

Target: **FE03-T14**.

Prerequisite M06–M07: Section/Activity/revision read model; structured content dan sanitization; contextual capability; create/edit/reorder/publish/withdraw semantics; availability/prerequisite reason; file intent/transfer/finalize, expiry/retry/cancel, scan/quarantine, attach/detach dan private authorized download; version/conflict/receipt.

Journey: Teacher buat Section/Activity → atur urutan → publish → Student melihat revision yang tersedia → membaca/mengunduh file melalui authorization → Teacher mengubah content tanpa menimpa revision historis. Jangan menerima raw HTML bebas; ikuti schema allowlist canonical.

### Fase 4 — FE04 Submission dan gradebook

Target: **FE04-T14**.

Prerequisite M08–M09/M13: assignment revision, enrollment episode, attempt/submission revision, deadline/cutoff/server clock/timezone, draft/hand-in/resubmit/receipt, Teacher inbox, versioned rubric/grade history/release, CSRF/idempotency, serta import/AI durable job semantics bila command tersebut diaktifkan.

Journey: Teacher publish assignment → Student draft/submit/resubmit → Teacher review dan grade/regrade → release eksplisit → Student melihat hasil released. Verify exact revision, deadline boundary, concurrency/conflict, idempotent replay dan immutable receipt. Import/AI tidak masuk live flow sampai policy/job/provider contract siap.

### Fase 5 — FE05 Completion dan credential

Target: **FE05-T14**.

Prerequisite M07/M09/M10: server outcome/evidence/rule snapshot, authoritative progress, correction/override reason+version, immutable transcript snapshot/release, credential eligibility/issue/revoke/supersede, private download, public verification privacy/rate limit.

Journey: evidence dari Activity/grade → outcome → correction bila perlu → transcript release → credential issue → public verify → revoke/supersede. Browser tidak menghitung pass/eligibility dan tidak membuat credential sukses lokal.

### Fase 6 — FE06 Attendance, permits, SP, logbook, mentoring

Target: **FE06-T14**.

Prerequisite M06/M11/M12 **serta M05 Program/Personal Mentor projection**: Class meeting/calendar, attendance roster/revision/correction/asynchronous policy, permit + private proof lifecycle, disciplinary case/SP, period/deadline/timezone, logbook entry/revision/review/reassignment history, capability, CSRF/version/receipt. Backend wajib mengizinkan Logbook Student sendiri dan membatasi review ke Personal Mentor aktif yang terhubung; Teacher non-pasangan harus ditolak.

Journey terpisah: meeting → input/review attendance → correction/rekap; permit proof → review; period → Student entry/revision → current Personal Mentor review/reassign → history. Tambahkan negative journey untuk Teacher di Class yang bukan Mentor personal Student tersebut. Pertahankan `UNKNOWN` untuk record yang tidak ada; jangan otomatis menyimpulkan `ABSENT` atau mengubah permit pending menjadi approved.

### Fase 7 — FE07 Admin/reporting/jobs/migration evidence

Target: **FE07-T14**.

Prerequisite M04/M13–M18 ditambah M05 Assign Matrix extension: global identity/invitation/account state/last-admin guard, Admin Program roster + Lead eligibility, random matrix preview/apply dengan quota per Class+Program, assignment history/audit, reports dan private async export, immutable audit, durable jobs/retryability, migration/readiness/evidence, fence/owner epoch/maintenance/`CLASS_MOVED`, role/capability, expiry, receipt dan external ops approvals. Jangan mengaktifkan menu/command Assign Matrix memakai contract FE snapshot lama.

Integrasikan satu read/command family setiap kali contract serta owner policy siap. Admin migration UI adalah evidence surface; jangan menambahkan browser control plane untuk copy, restore, rehearsal, ownership switch, pilot atau rollout.

### Fase 8 — FE08 production closeout

Target: FE08-D07 dan D08 setelah selected flows di atas siap.

1. Deploy ke environment HTTPS yang disetujui dan jalankan identity + selected student/teacher/admin journeys melalui real same-origin proxy.
2. Verifikasi TLS/HSTS/security headers/CSP allowlist terhadap topologi deployment sebenarnya.
3. Jalankan manual screen-reader matrix dan keyboard/accessibility review dengan browser/assistive technology yang disepakati.
4. Ukur performance/observability/health dari authoritative source; status UI tidak menggantikan monitoring.
5. Catat deployment SHA, OpenAPI checksum, test artifacts, monitoring window, incident/rollback plan dan owner approvals.
6. Ubah status FE08 menjadi selesai hanya setelah D01–D08 memenuhi acceptance dan semua evidence terikat pada source/contract/deployment yang sama.

## 4. Prioritas dan dependency matrix

| FE | Target integration | Backend modules utama | Kunci yang belum dibuktikan |
|---|---|---|---|
| FE01 | FE01-T13 | M04 + identity owner | Browser SSO bridge, opaque-code exchange, cookie/CSRF refresh, actor + `/me/classes`, HTTPS |
| FE02 | FE02-T12 | M04–M05 | Read/search identity, Class/participant projections, assignable capability, strict version/conflict/receipt; Program/Lead roster for Matrix is a contract extension |
| FE03 | FE03-T14 | M06–M07 | Canonical content/revision, private-file lifecycle, sanitizer, authorized delivery |
| FE04 | FE04-T14 | M08–M09 + M13 | Submission/deadline/receipt, grade/release, durable job/import semantics |
| FE05 | FE05-T14 | M07/M09/M10 | Evidence/outcome, correction, transcript, credential lifecycle, public privacy/rate limit |
| FE06 | FE06-T14 | M05 + M06/M11–M12 | Meeting/attendance, private proof/permit, SP, pair-scoped Logbook review/reassignment |
| FE07 | FE07-T14 + new Assign Matrix slice | M04–M05 + M13–M18 | Identity admin, Program/Lead roster, random matrix preview/apply and history, private report/export, audit/job, migration/cutover and operational approvals |
| FE08 | D07–D08 | Cross-slice + deployment | Real HTTPS journeys, manual accessibility, monitoring, security/deployment/release approval |

Lakukan integration FE secara dependency-first. Urutan matrix khusus yang baru diperlukan adalah **M05 contract/implementation → FE07 Assign Matrix → FE06 Logbook pair-scope integration**, supaya tidak mengaktifkan review UI tanpa assignment authority. Frontend coding boleh berjalan pada adapter yang sudah didefinisikan contract; jangan membuka command production bila schema authority, CSRF, capability, concurrency/version, idempotency, atau receipt belum jelas.

## 5. Mandatory exit gate tiap slice

Sebelum menyatakan slice siap atau checkpoint selesai:

1. **Contract:** OpenAPI/schema/error/security cocok dengan source backend yang diuji; generated types/checksum reproducible.
2. **Unit/component:** semua rule/state baru memiliki test; malformed, empty, denied, conflict, retry, loading/error diuji sesuai domain.
3. **Contract/API:** typed transport diuji ke backend binary/environment terkontrol, bukan hanya MSW atau fixture.
4. **Playwright:** journey mandatory checkpoint lulus melalui HTTPS dan session/capability actor nyata.
5. **Security:** no token in URL/storage/header, CSRF, actor/Class ancestry, private file and PII handling benar; production mock mati.
6. **UX/accessibility:** keyboard/focus/labels/status announcements, responsive, dark/reduced-motion/text scaling diperiksa sesuai route.
7. **Concurrency/recovery:** version conflict, duplicate intent, retry, timeout/unknown outcome, receipt/refetch dan safe recovery terbukti.
8. **Evidence:** catat source/backend/deployment SHA, OpenAPI checksum, environment, command, pass/fail/skip, test artifact, dan blocker.

Unit test + mocked E2E tidak menggantikan mandatory real journey. Tanggal test lama di checkpoint adalah historical evidence; jalankan ulang saat source/contract/deployment berubah.

## 6. Cara kerja di Hermes VPS

1. Mulai dengan inspect-only: branch, remotes, `git status`, commit, submodule/workspace paths, Node/Go/DB/tool versions dan permission boundaries.
2. Baca root `AGENTS.md`, dokumen ini, implementation plan, checkpoint FE target, lalu backend module/ADR/OpenAPI yang berhubungan.
3. Simpan handoff run manifest: repo SHA frontend/backend, OpenAPI SHA, environment label, branch, timestamp, dan scope yang sedang dikerjakan.
4. Per satu perubahan produk, kerjakan satu vertical slice; jika contract berubah, backend schema/example/error tests dulu, lalu generate/update frontend types dan adapter.
5. Jalankan test kecil saat mengembangkan, lalu full required gate untuk checkpoint; jangan menutupi failure sebelumnya dalam evidence.
6. Gunakan environment synthetic/local lebih dulu. Staging/production data, deployment, migration, backup/restore, ownership switch, atau external notification mengikuti approval operasional yang ada; “full agentic” tidak mengubah authority data/production.
7. Tinjau diff untuk generated files, secrets, fixture leakage, route changes, copied legacy behavior, dan accidental API mutations.
8. Perbarui checkpoint/status/handoff pada perubahan blocker; commit satu logical slice setelah QA dan review diff. Push/deploy sesuai otorisasi workspace.

### Aturan scope

- Tidak ada endpoint, capability, field, business rule, status sukses, health state, atau error recovery yang ditebak frontend.
- Contract gap dicatat di plan/backend brief dan diselesaikan melalui jalur backend yang berwenang sebelum UI mengaktifkan aksi.
- Production mutation harus server-authoritative, scoped, CSRF protected, versioned/idempotent bila relevan, dan mengembalikan typed receipt.
- Actor role adalah contextual; global role label bukan jalan pintas authorization.
- Tetap assigned-only; tidak ada self-enrollment atau enroll key tanpa keputusan product/contract baru.
- Mentee/Student dan Mentor/Teacher adalah sinonim istilah produk; jangan membuat role baru. Personal Mentor adalah assignment Admin melalui Assign Matrix.
- Program track hanya menentukan eligibility pembagian Personal Mentor; bukan permission. Logbook review wajib dibatasi ke Personal Mentor aktif untuk Student tersebut.
- Provider-neutral frontend tetap memakai identity owner untuk Google SSO.
- Semua visual revision memakai presentation-only classification terlebih dahulu bila ada potensi mengubah domain behavior.

## 7. Tugas pertama yang direkomendasikan

**Buat integration readiness audit, bukan FE09.** Audit di kedua repository dan keluarkan satu tabel berisi FE01–FE08, contract path/schema, backend source/evidence, required environment, test ID, blockers, dan keputusan `READY / PARTIAL / BLOCKED`. Dari hasil itu:

- Jika M04 + identity owner + HTTPS browser bridge memenuhi FE01-T13, mulai FE01 integration.
- Jika backend hanya mempunyai synthetic/local API tanpa identity owner/deployment, tandai FE01 `BLOCKED` secara eksplisit dan kerjakan contract/backend gate yang sah; jangan klaim login operasional.
- Bila ada visual proposal independent dari contract, implementasikan sebagai visual-only slice dengan test dan review responsive/accessibility.
- Setelah readiness disepakati, buat brief integrasi untuk checkpoint pertama. Jangan memberi nomor FE09 kecuali scope baru memang membangun produk baru di luar FE00–FE08 dan implementation plan direvisi.

## 8. Referensi utama

- Frontend [implementation plan](FRONTEND_IMPLEMENTATION_PLAN.md)
- [Domain relationship and Assign Matrix clarification](DOMAIN_RELATIONSHIP_MENTEE_MENTOR_CLASS.md)
- Frontend [implementation status](IMPLEMENTATION_STATUS.md)
- Frontend [OpenCode handoff](OPENCODE_HANDOFF.md)
- Checkpoint [FE01](checkpoints/FE01.md), [FE02](checkpoints/FE02.md), [FE03](checkpoints/FE03.md), [FE04](checkpoints/FE04.md), [FE05](checkpoints/FE05.md), [FE06](checkpoints/FE06.md), [FE07](checkpoints/FE07.md), [FE08](checkpoints/FE08.md)
- Backend [implementation status](../../api-lms-v2/docs/IMPLEMENTATION_STATUS.md), backend module briefs, ADR, canonical OpenAPI, and checkpoint evidence
