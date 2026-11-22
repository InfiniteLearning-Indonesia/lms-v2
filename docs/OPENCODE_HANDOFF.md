# Handoff Frontend LMS v3 untuk OpenCode

**Diperbarui:** 26 Oktober 2026
**Repository:** `lms-v2`  
**Branch:** `fe-v3`  
**HEAD frontend lokal:** `1a5e536` — `checkpoint(fe08): finalization between frontend and fixture`
**Backend HEAD lokal saat inspeksi:** `2cbbcbf` — `be-v3`; re-verify remote/current source di Hermes
**Worktree frontend saat inspeksi:** bersih; FE08 committed, release integration `6/8`

Dokumen ini adalah ringkasan operasional agar pekerjaan dapat dilanjutkan di OpenCode tanpa mengandalkan riwayat chat. Dokumen canonical tetap:

- [Frontend Implementation Plan](FRONTEND_IMPLEMENTATION_PLAN.md)
- [Implementation Status](IMPLEMENTATION_STATUS.md)
- [Next Work Plan for Hermes](NEXT_WORK_PLAN_HERMES.md)
- [Domain relationship and Assign Matrix clarification](DOMAIN_RELATIONSHIP_MENTEE_MENTOR_CLASS.md)
- [Checkpoint FE01–FE08](checkpoints/)
- [Backend status](../../api-lms-v2/docs/IMPLEMENTATION_STATUS.md)

## 1. Posisi saat ini

FE00–FE08 memiliki commit checkpoint. FE08 local release-hardening sudah committed pada `1a5e536`. Hanya FE00 yang berstatus `COMPLETED`; FE01–FE08 tetap `BLOCKED_BACKEND` karena mandatory journey HTTPS terhadap backend/identity owner/ops nyata serta final release evidence belum dapat dijalankan. Status backend yang tercatat berasal dari checkout lokal `2cbbcbf`; periksa ulang remote dan OpenAPI pada awal sesi Hermes.

| Checkpoint | Fokus | Posisi | Commit |
|---|---|---|---|
| FE00 | Foundation, design system, transport, contract tooling, test | `COMPLETED 6/6` | `786d458` |
| FE01 | Identity, session, contextual workspace | `BLOCKED_BACKEND 6/7` | `147139d` |
| FE02 | Class dan participation | `BLOCKED_BACKEND 6/7` | `dc964f5` |
| FE03 | Learning content dan private file shell | `BLOCKED_BACKEND 6/8` | `0fe7521` |
| FE04 | Submission dan gradebook | `BLOCKED_BACKEND 6/8` | `64d74c6` |
| FE05 | Completion dan credential | `BLOCKED_BACKEND 6/8` | `391eb35` |
| FE06 | Attendance, izin/SP, logbook, mentoring | `BLOCKED_BACKEND 6/8` | `f04a94d` |
| FE07 | Admin, reporting, jobs, migration/cutover | `BLOCKED_BACKEND 6/8` | `91558db` |
| FE08 | Public UI, polish, cleanup, release gate | `BLOCKED_BACKEND 6/8` | `1a5e536` |

Angka terbaru setelah FE08 adalah **148 Vitest**, **31 Playwright Chromium**, **1 Firefox**, dan **1 WebKit**. Beberapa angka historis di `IMPLEMENTATION_STATUS.md` menunjukkan jumlah test pada saat checkpoint sebelumnya dan tidak boleh dibaca sebagai regresi terkini.

## 2. Keputusan product dan kontrak yang sudah dikunci

1. LMS berpusat pada **Class** sebagai unit akses. Class/Batch dapat memuat Program track untuk alokasi Personal Mentor; Program bukan authorization.
2. User bersifat global dan dapat memiliki role kontekstual berbeda pada setiap Class.
3. Authorization UI berasal dari **contextual capability backend**, bukan string role, specialization, atau label Site Admin.
4. Class mendukung **multi-Teacher**. Kebiasaan satu Teacher per Class bukan invariant frontend/backend.
5. Enrollment bersifat **assigned-only**. Student tidak self-enroll; tidak ada katalog Class global, enroll key, atau tombol join.
6. Pencarian pada Workspace hanya memfilter Class yang sudah tersedia untuk actor dari `/me/classes`.
7. Frontend tetap provider-neutral. Google SSO dijalankan identity owner; frontend tidak memakai Google SDK/token secara langsung.
8. Tombol login tetap terlihat tetapi disabled sampai browser identity bridge dapat menyelesaikan flow nyata. UI tidak mengirim challenge palsu.
9. Browser hanya memanggil API v3 melalui same-origin `/api/v3/*` dengan cookie session. Tidak ada token di URL, local/session storage, atau Authorization header.
10. Development fixture hanya boleh aktif melalui explicit server-only preview. Production harus fail closed dan tidak boleh mengarang endpoint atau success response.
11. Final mutation tidak boleh diaktifkan sebelum OpenAPI, capability, CSRF, version/idempotency, typed error, dan durable receipt tersedia.
12. Raw HTML bebas tidak dirender. Rich content memakai struktur/allowlist; jangan menggunakan `dangerouslySetInnerHTML` sebagai shortcut.
13. Setiap logic/state baru wajib memiliki unit/component test, dan setiap FE wajib memiliki mandatory Playwright journey. Mock E2E tidak menggantikan real HTTPS integration journey.
14. Jangan mengubah repository `api-lms-v2` dari pekerjaan frontend kecuali user memberikan scope baru secara eksplisit.

15. Istilah bisnis **Mentee = Student** dan **Mentor = Teacher**; Personal Mentor bukan role baru, melainkan assignment Admin melalui **Assign Matrix**. Matrix mengacak Student per Class+Program, memberi `floor(N/M)` kepada tiap Teacher eligible, lalu seluruh remainder `N mod M` kepada Lead Program. Logbook hanya dapat direview Personal Mentor aktif untuk Student yang terhubung.

Keputusan Assign Matrix dan pair-scope Logbook diklarifikasi setelah FE02/FE06/FE07 UI-first. Fitur dan contract-nya belum tersedia. Rincian serta gap FE/backend ada di [domain relationship](DOMAIN_RELATIONSHIP_MENTEE_MENTOR_CLASS.md); jangan membaca hasil checkpoint sebelumnya sebagai acceptance fitur baru ini.

## 3. Implementasi yang sudah tersedia

### FE01 — Identity dan Workspace

- Login sementara disabled dan tidak mengirim challenge yang belum usable.
- Actor/session provider, route guard, unauthorized/forbidden/unavailable state, profile, dan session command shell.
- Class context mengikuti `classId` pada URL.
- Workspace menampilkan seluruh Class actor-scoped dan search lokal atas daftar tersebut.
- Sidebar memakai exact active route; tidak ada multi-active-tab.
- Saat berada dalam Class, selector/search Class dan menu Workspace diganti menjadi **Back to Workspace**.
- Ringkasan Class menampilkan konteks, satu entry ke Pembelajaran, Pengingat Logbook, serta Tugas Mendatang.
- Progress tidak ditampilkan sebagai menu sidebar.

### FE02 — Class dan Participation

- Site Admin preview mempunyai direktori Class, search/filter, create shell, settings metadata/version/lifecycle, serta action Edit/Lihat dan Buka.
- Participant directory, identity picker, assignable-role policy actor-scoped, lifecycle participation, history, dan bulk dependency state.
- Admin dapat memilih Teacher/Student dan Teacher hanya Student berdasarkan projection eksplisit; UI tidak menurunkannya dari `site_admin` atau contextual role label.
- Form Class dan participant memakai React Hook Form + Zod; production menyembunyikan Add Participant bila assignable-role projection belum tersedia.
- Student tidak dapat self-enroll.
- Version/conflict semantics terlihat di UI, tetapi final command masih fail closed.

### FE03 — Learning Content

- Halaman Pembelajaran memakai focused workspace tanpa sidebar.
- Teacher melihat informasi **Preview Student Mode**; Student tidak melihat label tersebut.
- Activity card memenuhi lebar container dan mempunyai CTA edit kontekstual.
- Section dapat mempunyai nama serta deskripsi opsional; empty Section menampilkan **Tidak Ada Activity**.
- Teacher UI mempunyai create/edit/delete Section shell dan **+ Tambah Activity** per Section.
- Pemilihan Materi/Tugas mengarah ke route create khusus.
- Editor create/edit Activity memakai structured rich text.
- Ordering hanya dilakukan lewat **Edit Urutan** pada header Susunan Pembelajaran; ordering tidak berada di editor Activity atau modal Section.
- Dialog edit Section dapat mengatur urutan Activity di dalam Section secara lokal.
- Semua final create/save/publish/delete/reorder/upload command masih disabled sampai M06–M07 siap.

### FE04 — Submission dan Gradebook

- Student submission workspace dengan draft lokal, deadline/cutoff presentation, attachment shell, revision timeline, dan receipt presentation.
- Teacher submission inbox, detail revision, rubric grade editor, regrade/release state.
- Import preview dan AI suggestion state tersedia.
- AI tidak authoritative; hasil hanya dapat diterapkan Teacher ke draft lokal setelah human review.
- Production tidak meminta endpoint M08/M09/M13 yang belum canonical.

### FE05 — Completion dan Credential

- Progress Student dan Teacher dengan actor-scoped projection, evidence, waiver, missing/reopened/correction explanation.
- Outcome tidak dihitung ulang dari grade atau jumlah card browser.
- Transcript snapshot immutable dan versioned.
- Certificate eligibility, pending/issued/revoked/superseded, private download state, dan public verification data-minimal.
- Progress diakses kontekstual dari Learning dan tetap bukan menu sidebar.
- Lifecycle/download/public lookup nyata menunggu M07/M09/M10.

### FE06 — Attendance dan Logbook

- Mentee hanya melihat kalender kehadiran read-only miliknya.
- Teacher mempunyai dua mode: **Input & Kalender Kehadiran** dan **Rekap Kehadiran Bulanan**.
- Klik tanggal Teacher yang memiliki meeting membuka modal roster meeting-scoped.
- Modal menampilkan nama/email Student, status saat ini, dropdown status lokal, status hari, dan aksi asynchronous.
- Modal hanya tersedia dengan `attendance.manage`; Escape/close mengembalikan fokus dan membuang draft lokal.
- Save attendance dan asynchronous-day command tetap disabled sampai M11 tersedia.
- Tanggal tanpa authoritative meeting tidak dibuat interaktif dan tidak menghasilkan attendance palsu.
- Missing attendance record tetap `UNKNOWN`, tidak otomatis menjadi `ABSENT`.
- Rekap bulanan berasal dari typed projection, bukan dihitung ulang dari UI cards.
- Review izin dan SP hanya muncul pada Teacher surface; izin pending tidak otomatis approved dan SP tetap Class-local.
- Logbook mendukung periode fleksibel, entry/revision/feedback, review inbox, serta read-only mentor/group history; production wajib membatasi review ke Personal Mentor aktif.
- Review production harus terbatas kepada Personal Mentor aktif yang ditugaskan ke Student; role Teacher Class saja tidak cukup. Fixture FE06 belum membuktikan backend enforcement ini.
- Detail keputusan ada di [FE06 checkpoint](checkpoints/FE06.md).

### FE07 — Admin, Reporting, Jobs, dan Cutover

- Admin Users, Reports/private export shell, immutable Audit, contextual durable Jobs, dan Migrations tetap production fail closed.
- Invitation shell memakai React Hook Form + Zod; identity-owner, last-admin, version, idempotency, dan receipt tetap backend authority.
- Migrations memisahkan code/data/ownership readiness, writer/fence/owner epoch, serta typed preflight, backup, mapping, reconciliation, quarantine, rehearsal, recovery, pilot, wave, dan approval evidence.
- `CLASS_MOVED`, maintenance/read-only, unknown/pending/blocked state, dan no-browser-control-plane guidance eksplisit.
- Kebutuhan baru setelah FE07: sidebar Admin **Assign Matrix**, Program roster/Lead, random quota preview/apply, dan assignment history belum dibuat serta menunggu M05 contract extension.
- Automated axe scan menjaga serious/critical WCAG findings tetap nol pada Login dan Admin dependency surface; manual screen-reader/cross-browser matrix tetap release gate FE08.

### FE08 — Public UI, Polish, Cleanup, dan Release Gate

- Landing dan Status dibuat server-rendered, responsif, terlokalisasi, serta jujur membedakan public UI yang tersedia dari identity/backend/HTTPS journey yang belum siap.
- Login tetap disabled; Landing/Status tidak memanggil challenge atau endpoint bisnis yang belum canonical.
- Root 404, skip link, metadata, theme control 44 px, light/dark, reduced motion, dan no-overflow mobile sudah diverifikasi.
- Security-header baseline membatasi frame/object/base/connect. HTTPS redirect dan HSTS tetap tanggung jawab edge deployment agar local HTTP/reverse proxy tidak rusak.
- Production route budget dijalankan dalam `npm run check`; current total 445285/786432 byte dan chunk terbesar 46682/98304 byte.
- Full Chromium regression serta Firefox/WebKit public smoke lulus; axe serious/critical nol pada Landing, Status, Login, dan Admin dependency surface.
- Dead active source dibersihkan dan theme source kembali dilint. Archive `legacy/` dipertahankan sebagai migration reference sampai ada approval final.
- D07 production integration dan D08 manual screen-reader/deployment/security/monitoring approval tetap `BLOCKED_BACKEND/EXTERNAL`.

## 4. Baseline flow aplikasi

Bagian ini adalah baseline alur yang harus dipertahankan saat UI direvisi atau backend mulai diintegrasikan. Route boleh mengalami polishing, tetapi ownership, authorization, dan urutan authority tidak boleh berubah tanpa pembaruan implementation plan.

### 4.1 Identity dan pembentukan context

Flow production target:

```text
/login
  → frontend meminta challenge melalui same-origin API
  → browser diarahkan ke identity owner yang di-allowlist
  → identity owner menjalankan Google SSO
  → callback frontend menerima opaque one-time code
  → backend menukar code dan menetapkan Secure/HttpOnly/SameSite cookie
  → CSRF bootstrap/refresh tersedia
  → /auth/me mengembalikan actor context
  → /me/classes mengembalikan Class actor-scoped + contextual capability
  → /app atau /app/classes/[classId]
```

Current state: flow berhenti pada `/login`. Tombol login disabled dan tidak meminta challenge karena identity-owner browser bridge belum tersedia. Development memakai explicit preview server-only, bukan session atau login palsu.

`classId` pada URL adalah sumber context Class. Pemilihan Class tidak boleh hanya disimpan dalam React state/local storage. Saat Class berubah, data Class sebelumnya tidak boleh bocor atau tetap dianggap current.

### 4.2 Baseline Student

```text
Login/session
  → Workspace /app
  → search hanya pada Class yang sudah diikuti
  → buka Ringkasan Class
  → lihat informasi Class, Tugas Mendatang, dan Pengingat Logbook
  → masuk Pembelajaran
  → buka Activity published/available
  → bila Activity adalah Tugas: buka Pengumpulan dan kelola draft/submit/revision
  → lihat Progress secara kontekstual dari Pembelajaran
  → lihat Transcript/Certificate pada Kredensial
  → lihat kalender pribadi pada Kehadiran
  → isi/revisi Logbook untuk periode yang aktif
```

Aturan Student:

- Tidak dapat mencari Class global, self-enroll, atau memakai enroll key.
- Tidak melihat Preview Student Mode, authoring control, Teacher roster, rekap cohort, review izin, SP management, Teacher logbook inbox, atau data Student lain.
- Activity/assignment/attendance/logbook/progress/credential hanya tampil dari actor-scoped projection.
- Route atau menu yang tidak mempunyai capability harus fail closed.

### 4.3 Baseline Teacher

```text
Login/session
  → Workspace /app
  → pilih Class yang dikelola
  → Ringkasan Class
  → Pembelajaran dalam focused workspace
      → preview Student surface
      → create/edit Section dan Activity
      → atur urutan dari Edit Urutan
      → publish/withdraw setelah backend tersedia
  → Pengumpulan
      → cari dan tinjau submission Student
  → Nilai
      → isi rubric/draft grade
      → human-review AI suggestion
      → release setelah backend tersedia
  → Kehadiran
      → pilih tanggal yang mempunyai meeting
      → modal roster meeting-scoped
      → pilih status Student
      → simpan setelah M11 tersedia
      → buka rekap bulanan
      → review izin dan SP sesuai capability
  → Logbook
      → pilih periode/entry Student
      → review hanya jika Student tersebut adalah Personal Mentee aktifnya
      → beri feedback atau minta revisi/accept setelah M05/M12 tersedia
      → baca histori mentor/group
  → Kredensial/Progress sesuai capability
```

Aturan Teacher:

- Satu Class dapat mempunyai lebih dari satu Teacher.
- Teacher tidak otomatis boleh menjalankan semua command; setiap control tetap mengikuti contextual capability.
- Teacher hanya dapat menambahkan Student bila participant-management capability tersedia. Assignment Teacher lain tetap domain Admin/policy backend.
- Preview Student adalah mode informasi/presentasi, bukan impersonation dan bukan authorization bypass.

### 4.4 Baseline Site Admin

Flow Class management yang sudah disiapkan FE02:

```text
Login/session dengan site capability
  → /app/admin/classes
  → cari/filter Class
  → buat Draft Class nama-first
  → buka Settings
  → edit metadata dengan version
  → tambah Teacher/Student melalui identity-owner-backed search
  → publish/close/reopen/archive sesuai lifecycle
  → buka People untuk participant state dan history
```

User identity bersifat global; participant adalah assignment identity ke Class, bukan pembuatan akun baru di dalam Class. Final create/edit/participant/lifecycle commands tetap menunggu read model, CSRF, capability, version, dan receipt backend.

FE07 menambahkan Users/Invitation shell, Reports/private export shell, immutable Audit, contextual Jobs, serta Migration/Cutover evidence. Seluruhnya memakai fixture server-only pada preview dan production dependency state; tidak boleh dianggap terintegrasi sebelum M04/M13–M18 dan journey ops nyata tersedia.

### 4.5 Baseline read dan mutation

```text
URL + actor session
  → backend memvalidasi actor dan ownership
  → actor-scoped typed projection
  → frontend memvalidasi schema dan ancestry Class
  → capability menentukan menu/control
  → user mengubah draft visual lokal
  → final command membawa CSRF + idempotency key + version/ETag
  → backend mengembalikan typed result/durable receipt
  → frontend refetch projection authoritative
```

Frontend tidak boleh mengubah local draft menjadi authoritative success sebelum receipt. `409` harus menjadi conflict state; retry memakai idempotency intent yang sama bila hasil commit belum diketahui. GET/render tidak boleh melakukan repair atau mutation tersembunyi.

### 4.6 Development preview versus production

| Area | Development preview | Production saat backend belum siap |
|---|---|---|
| Identity | Actor dipilih melalui server-only `LMS_DEV_PREVIEW_ACTOR` | Login disabled/dependency state |
| Class list/context | Typed fixture actor-scoped | Read/dependency state; tidak mengarang `/me/classes` |
| Domain data | Typed fixture FE01–FE07; FE08 public UI statis dan jujur | Explicit dependency/empty state |
| Local form interaction | Boleh untuk mengevaluasi UX | Boleh bila tidak mengklaim tersimpan |
| Final mutation | Disabled, tidak mengirim request | Disabled, tidak mengirim request |
| Success/receipt | Tidak dipalsukan | Hanya dari backend authoritative |

### 4.7 Baseline mandatory release journey

Urutan release yang nantinya wajib dibuktikan melalui backend nyata dan HTTPS:

1. Login → actor/session → pilih Class dengan contextual capability.
2. Admin membuat Class → assign Teacher/Student → publish.
3. Teacher membuat/publish Activity → Student membuka dan submit → Teacher grade/release.
4. Completion evidence → outcome → transcript → certificate sesuai policy.
5. Meeting → attendance → izin/review → SP/correction bila berlaku.
6. Student mengisi Logbook → Personal Mentor aktif yang ditugaskan mereview; Teacher non-pasangan ditolak.
7. Tab lama/stale saat fence atau migration menerima read-only/`CLASS_MOVED` dan safe retry, bukan silent data loss.

## 5. Backend blocker yang masih aktif

| FE | Dependency utama yang belum tersedia |
|---|---|
| FE01 | Identity-owner redirect, opaque one-time code exchange, CSRF refresh/new-tab, actor profile, `/me/classes` + capability |
| FE02 | Class listing/read model, participant reads/search/history, identity search, bulk preview, strict version conflict, browser-safe CSRF; Program/Lead roster untuk Assign Matrix perlu extension M05 |
| FE03 | M06–M07 section/activity revision, private file intent/transfer/scan/access, CSRF dan receipt |
| FE04 | M08–M09/M13 submission, deadline, rubric/grade/release, import/job semantics dan durable receipt |
| FE05 | M07/M09/M10 completion evidence/policy, transcript release, credential lifecycle/download/public lookup |
| FE06 | M05 active Personal Mentor projection + M06/M11/M12 meeting/attendance correction, private proof, permit/SP, logbook period/entry/review dengan pair-scope, mentor/group history |
| FE07 | M05 Assign Matrix Program/Lead, random quota preview/apply/history + M13–M18 admin/reporting/audit/job/migration/cutover read models dan commands |
| FE08 | Identity + selected domain HTTPS journey, edge TLS/HSTS, production observability, manual screen-reader matrix, security/deployment approval |

Sebelum integrasi, re-read status dan OpenAPI backend terbaru. Backend commit lokal yang diperiksa pada 26 Oktober adalah `2cbbcbf`, tetapi jangan menganggap remote atau deployed source masih sama tanpa verifikasi.

## 6. Preview development

Install dan jalankan dari directory `lms-v2`:

```bash
npm ci
npm run dev:preview
```

Default actor adalah Student. Actor lain:

```bash
LMS_DEV_PREVIEW_ACTOR=teacher npm run dev:preview
LMS_DEV_PREVIEW_ACTOR=siteAdmin npm run dev:preview
```

Allowed actor: `student`, `teacher`, `teacherStudent`, `facilitator`, `siteAdmin`.

Route penting:

- Student workspace: `/app`
- Student Class fixture: `/app/classes/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`
- Teacher Class fixture: `/app/classes/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`
- Teacher Learning: `/app/classes/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/learning`
- Teacher Attendance: `/app/classes/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/attendance`
- Teacher Logbook: `/app/classes/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/logbook`
- Site Admin Classes: `/app/admin/classes`
- Site Admin Users: `/app/admin/users`
- Site Admin Reports: `/app/admin/reports`
- Site Admin Audit: `/app/admin/audit`
- Site Admin Migrations: `/app/admin/migrations`

Preview tidak membuat session, tidak mengaktifkan mutation, dan tidak mengubah kontrak production.

## 7. Quality gate terakhir

Pada FE08 checkpoint `1a5e536` di atas baseline `91558db`:

```text
npm run check     PASS
- assets:check    PASS
- contract:check  PASS, checksum 00b66b2ee0ed…
- lint            PASS
- typecheck       PASS
- Vitest          148/148 PASS
- production build PASS
- route budget    PASS, 445285/786432 byte; terbesar 46682/98304 byte
- bundle scan     PASS, 11 forbidden patterns absent

npm run test:e2e  33/33 PASS
- Chromium        31/31
- Firefox         1/1 public smoke
- WebKit          1/1 public smoke
```

FE08 diperiksa visual pada Landing dan Status desktop 1440 px serta mobile 375 px, termasuk dark theme dan reduced motion, tanpa global horizontal overflow. Baseline Login desktop/mobile diperbarui setelah inspeksi karena touch target theme menjadi 44 px. Screenshot eksplorasi lain tetap sementara.

Setelah perubahan apa pun, minimum jalankan:

```bash
npm run check
npm run test:e2e
git diff --check
```

## 8. Langkah berikutnya

### Jika melanjutkan UI-first

FE08 local release-hardening committed dan selesai `6/8`; roadmap UI-first FE00–FE08 sudah tertutup. Gunakan [rencana kerja Hermes](NEXT_WORK_PLAN_HERMES.md). Langkah berikutnya:

1. Audit ulang kedua checkout, OpenAPI, generated checksum, backend evidence, dan deployment/test environment; status dokumen lama bukan bukti remote saat ini.
2. Buat integration readiness matrix FE01–FE08. Mulai dengan FE01-T13 hanya jika identity owner, CSRF refresh, actor/workspace projection, dan HTTPS journey tersedia.
3. Jangan membuka FE09 UI-first hanya untuk mengejar progress. Perubahan visual boleh masuk sebagai slice terpisah selama tetap presentation-only dan diuji.
4. Jangan mengubah FE01–FE08 menjadi `COMPLETED` sebelum real journeys dan final release gates terkait lulus.
5. Jangan mengaktifkan command, menebak endpoint/payload, atau menampilkan health/success state yang tidak authoritative.

### Jika backend sudah siap

Jangan langsung membuka semua mutation. Integrasikan satu checkpoint berdasarkan contract nyata dan jalankan mandatory journey checkpoint terkait:

- FE01-T13 untuk identity/session/workspace.
- FE02-T12 untuk create Class dan participation.
- FE03-T14 untuk content/private file.
- FE04-T14 untuk submit/grade/release.
- FE05-T14 untuk completion/transcript/certificate.
- FE06-T14 untuk attendance/permit/SP/logbook/review.
- FE07-T14 untuk identity admin, actor-scoped report/private export/job/audit, maintenance/read-only, dan `CLASS_MOVED`.

Pertahankan fixture, empty, denial, negative, accessibility, dan production fail-closed tests saat menambahkan integration tests.

## 9. Instruksi aman untuk agent berikutnya

- Baca file checkpoint yang relevan sampai selesai sebelum coding.
- Periksa `git status`; jangan menimpa perubahan user atau pekerjaan checkpoint lain.
- Gunakan `rg` untuk pencarian dan `apply_patch` untuk edit manual.
- Jangan mengaktifkan button final hanya agar demo terlihat berfungsi.
- Jangan membuat role label sebagai authorization shortcut.
- Jangan menyimpan auth/file proof/signed URL di browser storage.
- Jangan menganggap fixture sebagai bukti backend integration.
- Jangan menandai FE01–FE08 `COMPLETED` sebelum real HTTPS journey dan release gate terkait lulus.
- Jangan commit/push/deploy kecuali user meminta.

## 10. Prompt awal yang dapat dipakai di OpenCode

```text
Kerjakan dari repository lms-v2 branch fe-v3. Baca docs/OPENCODE_HANDOFF.md,
docs/FRONTEND_IMPLEMENTATION_PLAN.md, docs/IMPLEMENTATION_STATUS.md,
docs/NEXT_WORK_PLAN_HERMES.md, dan checkpoint aktif sebelum bertindak. FE08 sudah
committed pada 1a5e536 dan local gate tercatat 6/8; FE01–FE08 tetap BLOCKED_BACKEND
hingga mandatory real journey/release gate lulus. Mulai dengan audit remote/source,
OpenAPI checksum, backend evidence, serta readiness matrix; jangan menganggap status
backend atau contract lama tetap aktual.
Pertahankan capability-based authorization, assigned-only enrollment, production
fail-closed, no browser token, no invented endpoint/mutation, serta mandatory unit dan
Playwright tests. Lakukan satu checkpoint integration per vertical slice dari contract
canonical terbaru. Revisi visual presentation-only boleh dikerjakan terpisah. Jangan
menyebut release complete tanpa journey HTTPS, manual screen-reader matrix,
deployment/monitoring, dan approval evidence.
```
