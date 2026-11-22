# Relasi Mentee, Mentor, dan Class

**Diperbarui:** 26 Oktober 2026
**Cakupan:** keputusan produk yang diklarifikasi pengguna pada 26 Oktober 2026, dibandingkan dengan Implementation Plan v3, checkpoint FE01/FE02/FE06, contract frontend `cp11-cp12`, serta brief/evidence backend M04/M05 yang tersedia pada checkout lokal.
**Checkout yang dirujuk:** frontend `1a5e536`; backend lokal `be-v3` `2cbbcbf`; contract FE `00b66b2ee0ed…`.

> Dokumen ini menjelaskan model yang direncanakan dan slice yang sudah diuji lokal. Ini bukan klaim bahwa seluruh relasi sudah tersedia atau terintegrasi di production. Sebelum integrasi di Hermes, verifikasi ulang branch, source commit, OpenAPI checksum, dan status deployment kedua repository.

> **Keputusan pengguna 26 Oktober 2026 mengoreksi interpretasi sebelumnya:** Mentee = Student dan Mentor = Teacher; Personal Mentor adalah assignment Student–Teacher yang dibuat melalui Assign Matrix Admin dan dikelompokkan berdasarkan Program. Keputusan produk ini sekarang menjadi acuan UX; schema/API backend masih harus diperbarui sebelum implementasi production.

## 1. Ringkasan cepat

- **User/identity bersifat global.** Satu akun dapat mengikuti banyak Class. Memiliki akun tidak otomatis memberi akses ke semua Class.
- **Class adalah unit utama pembelajaran dan akses.** Class dapat berisi beberapa jalur Program untuk satu Batch/cohort. Program menentukan eligibility/pengelompokan Assign Matrix, tetapi tidak memberi authorization.
- **Enrollment adalah keikutsertaan user pada satu Class.** Enrollment dan assignment role disimpan sebagai konsep terpisah, meskipun UI boleh menampilkan keduanya dalam satu baris peserta.
- **Teacher dan Student adalah role yang kontekstual pada Class.** Seseorang dapat menjadi Teacher di Class A dan Student di Class B.
- **Mentee dan Student adalah orang/keanggotaan yang sama.** Implementasi tetap memakai role/schema `student`; label UI boleh memakai “Mentee”.
- **Mentor dan Teacher adalah role yang sama.** Implementasi tetap memakai role/schema `teacher`; label UI boleh memakai “Mentor”.
- **Personal Mentor bukan role baru:** ini hubungan assignment antara Student dan Teacher di jalur Program yang sama dalam Class/Batch. Satu Teacher dapat membimbing banyak Student; target distribusinya ditentukan Assign Matrix.
- **Logbook hanya berada dalam pasangan Personal Mentor–Personal Mentee yang terhubung.** Teacher lain pada Class tidak otomatis dapat melihat atau mereview logbook Student tersebut hanya karena sama-sama Teacher Class.
- **Group juga opsional dan Class-owned.** Group membagi peserta untuk kebutuhan kerja/bimbingan; keanggotaan group sendiri tidak memberi akses ke Class.
- **Capability backend menentukan akses nyata.** Label Teacher, Mentor, Facilitator, atau Site Admin di UI tidak boleh menggantikan pemeriksaan capability dan scope oleh backend.
- Enrollment v3 bersifat **assigned-only**: Admin, atau Teacher dengan capability yang sesuai, menambahkan peserta. Student tidak mencari Class global, memakai enroll key, atau mendaftar sendiri.

## 2. Diagram konsep

Diagram berikut menunjukkan relasi domain secara konseptual, bukan nama tabel atau foreign key literal.

```mermaid
erDiagram
    USER ||--o{ ENROLLMENT : participates_in
    CLASS ||--o{ ENROLLMENT : has_participants
    CLASS ||--o{ CLASS_PROGRAM : contains_tracks
    CLASS_PROGRAM ||--o{ ENROLLMENT : scopes_student_program
    CLASS_PROGRAM ||--o{ TEACHER_PROGRAM_ASSIGNMENT : scopes_teacher_eligibility
    USER ||--o{ CLASS_ROLE_ASSIGNMENT : receives_role
    CLASS ||--o{ CLASS_ROLE_ASSIGNMENT : scopes_role
    ENROLLMENT ||--o{ ENROLLMENT_EPISODE : retains_history
    CLASS ||--o{ LEARNING_GROUP : owns
    LEARNING_GROUP ||--o{ GROUP_MEMBERSHIP : contains
    ENROLLMENT ||--o{ GROUP_MEMBERSHIP : joins
    ENROLLMENT ||--o{ PERSONAL_MENTOR_ASSIGNMENT : mentee_side
    TEACHER_PROGRAM_ASSIGNMENT ||--o{ PERSONAL_MENTOR_ASSIGNMENT : mentor_side

    USER {
        string user_id
        string verified_identity
        string account_state
    }
    CLASS {
        string class_id
        string name
        string batch_or_cohort
        string lifecycle_state
        int version
    }
    CLASS_PROGRAM {
        string class_program_id
        string class_id
        string program_id
    }
    ENROLLMENT {
        string enrollment_id
        string class_id
        string user_id
        string participation_state
    }
    CLASS_ROLE_ASSIGNMENT {
        string assignment_id
        string class_id
        string user_id
        string contextual_role
    }
    TEACHER_PROGRAM_ASSIGNMENT {
        string teacher_enrollment_id
        string class_program_id
        boolean is_program_lead
    }
    ENROLLMENT_EPISODE {
        string episode_id
        string enrollment_id
        string state
        string origin_episode_id
    }
    LEARNING_GROUP {
        string group_id
        string class_id
        string name
    }
    GROUP_MEMBERSHIP {
        string membership_id
        string group_id
        string enrollment_id
        string supersedes_id
    }
    PERSONAL_MENTOR_ASSIGNMENT {
        string assignment_id
        string mentee_enrollment_id
        string teacher_program_assignment_id
        string supersedes_id
    }
```

```text
Global User
  ├── Enrollment in Class A ── contextual role: Student
  ├── Enrollment in Class B ── contextual role: Teacher
  └── Account/session state applies globally

Class A
  ├── many Teacher enrollments / role assignments
  ├── many Student enrollments / role assignments
  ├── optional Learning Groups → Group Memberships
  └── Personal Mentor assignments created by Admin through Assign Matrix
        Student enrollment ──mentored by──> Teacher enrollment
```

Diagram menambahkan `CLASS_PROGRAM` dan `TEACHER_PROGRAM_ASSIGNMENT` sebagai kebutuhan model untuk aturan Assign Matrix. Nama/struktur tersebut konseptual, belum merupakan nama schema yang dibekukan.

Enrollment dan role assignment adalah konsep domain yang berbeda. Program assignment menjadi klasifikasi/eligibility untuk pembagian Personal Mentor, bukan pengganti enrollment atau authorization. Operasi backend “Add Participant” mengoordinasikan enrollment dan role terkait secara atomik.

## 3. Arti istilah dan batas role

| Istilah | Makna pada model | Bukan berarti |
|---|---|---|
| User / identity | Orang/akun global yang sudah diidentifikasi oleh identity owner | Otomatis terdaftar pada semua Class |
| Student / Mentee | Peserta/learner pada Class tertentu; istilah produk “Mentee” dan role teknis `student` merujuk orang yang sama | Tipe akun global yang berbeda dari Student |
| Teacher / Mentor | Staff akademik pada Class/program; istilah produk “Mentor” dan role teknis `teacher` merujuk orang yang sama | Role global yang memberi akses ke semua Class |
| Personal Mentor | Teacher yang dialokasikan ke satu atau lebih Student sebagai pembimbing personal pada Program/Batch yang sama | Role enrollment baru atau pengganti role Teacher |
| Facilitator | Peran kontekstual dengan capability tertentu, yang dapat berbeda dari Teacher | Hak edit konten/nilai secara otomatis |
| Site Admin | Capability tingkat situs untuk operasi tertentu | Harus menjadi enrollment peserta di setiap Class untuk melakukan operasi Site Admin yang diizinkan |

### Teacher/Mentor versus Personal Mentor

Seorang Teacher/Mentor ditugaskan sebagai staff Class. Semua Teacher aktif yang ditugaskan dapat mempunyai hak akademik Class sesuai capability; desain mendukung **lebih dari satu Teacher**. Status Lead Program adalah penetapan pada assignment Teacher–Program untuk Assign Matrix, bukan role akun baru.

Personal Mentor menjawab pertanyaan: “Teacher mana yang ditugaskan membimbing Student tertentu?” Assignment dibuat Admin lewat Assign Matrix, dibatasi oleh Program yang sama, dan mempertahankan histori bila alokasi berubah. Hubungan ini tidak mengubah role Teacher/Student. Untuk **Logbook**, hubungan aktif inilah yang menentukan pasangan reviewer dan Student; hak akademik Teacher di area lain tetap mengikuti capability masing-masing.

Frontend saat ini memakai `teacher` dan `student` sebagai role peserta yang bisa dipilih di model FE02. UI boleh menampilkan kata Mentor/Mentee, tetapi tidak perlu membuat role teknis baru untuk sinonim tersebut. Field `mentor` pada schema contextual role lama perlu diaudit dan jangan digunakan sebagai pengganti Personal Mentor assignment.

## 4. Aturan Class dan partisipasi

### 4.1 Class dan jalur Program

- Setiap Class mempunyai ID stabil dan lifecycle sendiri: `DRAFT`, `PUBLISHED`, `CLOSED`, atau `ARCHIVED`.
- Class dapat mewakili satu batch/cohort (contoh: Program Mandiri Batch 12) dan berisi beberapa jalur Program seperti Web Development dan AI Development.
- Jalur Program harus berupa relasi/ID terstruktur untuk Assign Matrix; teks bebas atau label nama tidak boleh menjadi satu-satunya kunci pencocokan.
- Program dipakai untuk menentukan Student mana yang masuk kelompok alokasi dan Teacher mana yang eligible menjadi Personal Mentor. Program **tidak** memberi izin membaca atau mengubah resource.
- Mengubah label cohort tidak memindahkan enrollment, nilai, attendance, atau file. Perubahan Program membership harus melalui assignment/audit tersendiri.
- Satu user boleh mempunyai enrollment pada beberapa Class yang berjalan bersamaan.
- `classId` di route frontend memilih konteks yang sedang dibuka, tetapi bukan bukti authorization. Backend harus memuat Class dari resource ancestry dan memeriksa akses actor pada resource itu.

### 4.2 Enrollment dan role dipisahkan

- `User` menjawab “siapa orangnya?”.
- `Enrollment` menjawab “apakah user ikut Class ini dan apa status partisipasinya?”.
- `RoleAssignment` menjawab “peran kontekstual apa yang diberikan pada user di Class ini?”.
- Capability menentukan aksi spesifik yang diizinkan, misalnya `content.manage`, `participants.manage`, `attendance.manage`, atau `logbook.review`.

Role Student tanpa enrollment aktif tidak cukup untuk mengakses atau mengirim tugas. Demikian juga, mengetahui `user_id`, mengganti route ID, atau mempunyai enrollment di Class A tidak memberi akses ke Class B.

### 4.3 Status, episode, dan histori

- Status partisipasi pada surface FE02 adalah `ACTIVE`, `SUSPENDED`, dan `ENDED`; backend M05 juga mempunyai alur invitation yang statusnya terpisah.
- Suspend/end membatasi akses sesuai kebijakan dan tidak menghapus submission, nilai, attendance, atau histori.
- Model merencanakan satu enrollment stabil per pasangan `(class_id, user_id)` dengan histori episode. Rejoin/retake dapat membuka episode baru; episode lama tetap tersimpan.
- Retake menghasilkan episode baru dengan provenance ke episode asal dan policy eksplisit. Nilai, completion, submission, atau karya lama tidak disalin otomatis.
- `INVITED → ACCEPTED` adalah proses invitation/identity, bukan self-enrollment publik.

### 4.4 Assignment peserta dan Personal Mentor

- Site Admin dapat membuat Class dan menetapkan Teacher/Student berdasarkan policy sistem.
- Teacher dapat menambah atau mengelola Student pada Class sendiri bila capability participant management diberikan; Teacher tidak dapat mengangkat Teacher lain secara default.
- Add Participant mengoordinasikan enrollment, role, episode/status yang relevan, audit, outbox, dan idempotency dalam transaction boundary backend.
- User dipilih dari identity directory/search yang authorized; email/nama bukan identifier authorization dan frontend tidak membuat akun hanya dengan mengetik email.
- Enrollment Student/Teacher dibuat melalui assignment participant. Penetapan Program track dan Personal Mentor adalah relasi tambahan setelah/beserta enrollment, bukan enrollment baru.
- Eligibility Personal Mentor memakai Program yang sama dalam Class/Batch yang sedang dikelola; spesialisasi bebas teks atau nama orang tidak cukup sebagai policy.
- Tidak ada global Class catalog, enroll key, atau tombol self-enrollment pada produk v3 yang sekarang direncanakan.

### 4.5 Assign Matrix dan target pembagian

Assign Matrix ditempatkan di **sidebar Admin**. Admin memilih Class/Batch, lalu meninjau peserta per Program dan Teacher/Mentor eligible pada Program tersebut. Matrix membuat relasi Personal Mentor–Personal Mentee; role tetap `teacher` dan `student`.

Untuk setiap pasangan Class/Batch + Program:

```text
N = jumlah Student/Mentee pada Program tersebut
M = jumlah Teacher/Mentor eligible pada Program tersebut
q = floor(N / M)
r = N mod M

target setiap Teacher = q
target Lead Program = q + r
```

Contoh:

| Student/Mentee | Teacher/Mentor eligible | Hasil target |
|---:|---:|---|
| 100 Web Development | 4 | 25 per Teacher |
| 100 AI Development | 4 | 25 per Teacher |
| 100 Web Development | 3, salah satunya Lead | Lead 34; dua Teacher lain masing-masing 33 |

Student yang mendapat assignment dipilih secara acak di dalam kelompok Program tersebut, mengikuti target kuota. Rumus dan kuota di atas adalah keputusan yang diberikan pengguna; cara membuat random draw reproducible, urutan Teacher, seed/preview identity, dan mekanisme commit masih harus dibekukan pada API contract.

Precondition yang tersirat dan harus divalidasi backend:

- Setiap kelompok Program mempunyai sekurangnya satu Teacher eligible dan tepat satu Lead Program.
- Satu Student mempunyai satu Program aktif dalam Class/Batch untuk alokasi ini dan satu Personal Mentor aktif.
- Teacher yang eligible memang memiliki enrollment/role Teacher aktif pada Class yang sama serta assignment Program yang sesuai.
- Tanpa Teacher eligible atau Lead yang valid, matrix gagal dengan error yang dapat ditindaklanjuti; tidak boleh membuat assignment parsial diam-diam.
- Existing assignment, perubahan roster setelah alokasi, jumlah Student yang lebih kecil dari jumlah Teacher, dan aturan random draw perlu dijelaskan pada preview sebelum Admin menerapkan perubahan.

Satu Lead per Program, satu Program per Student, satu mentor aktif per Student, dan perilaku jika `N < M` adalah konsekuensi teknis yang perlu dikonfirmasi/freeze dalam contract; jangan menganggapnya sudah tercermin pada schema sekarang.

## 5. Alur relasi yang diharapkan

### Admin menyiapkan Class

1. Identity owner memiliki atau mengundang user secara global.
2. Site Admin membuat Class mandiri, umumnya mulai dari `DRAFT`.
3. Admin menetapkan satu atau lebih Teacher dan Student yang diperlukan.
4. Backend membuat/menautkan enrollment dan contextual role assignment sesuai policy, lalu menyimpan audit dan hasil command.
5. Class dipublikasikan setelah readiness policy terpenuhi; cohort/program metadata tidak otomatis mendaftarkan siapa pun.

### Teacher membimbing Mentee

1. Student telah mempunyai enrollment aktif pada Class.
2. Teacher telah mempunyai enrollment staff aktif dan role/capability yang sesuai pada Class yang sama.
3. Admin menetapkan Program track untuk Student dan Teacher sesuai Class/Batch.
4. Admin membuka Assign Matrix; eligible Teachers hanya yang memiliki Program yang sama, lalu preview menghitung kuota `q` dan remainder `r` untuk Lead.
5. Matrix mengacak Student di dalam Program dan membuat Personal Mentor assignment sesuai kuota setelah Admin menerapkan hasilnya.
6. Student dapat melihat Mentor/history yang memang diizinkan oleh projection.
7. Jika alokasi berubah, backend mempertahankan histori assignment sebelumnya. Histori belajar Student tidak dipindahkan.

### Student mengakses Class

1. User melakukan autentikasi melalui identity owner.
2. Backend membentuk actor/session context.
3. `/me/classes` atau read model setara mengembalikan Class yang memang dapat diakses actor beserta contextual role/capability.
4. Workspace frontend hanya mencari di daftar Class actor-scoped tersebut.
5. Saat membuka Class, backend kembali memvalidasi session, account state, enrollment/episode, Class lifecycle, ancestry resource, dan capability yang dibutuhkan.

## 6. Model authorization

Authorization tidak boleh disederhanakan menjadi `if role === "teacher"` atau `if site_admin === true` di komponen browser.

```text
Request + session cookie
  → resolve immutable actor identity
  → resolve resource ancestry dan Class
  → verify account/session state
  → verify enrollment/episode dan participation state (bila aksi memerlukannya)
  → resolve Class/site capability untuk aksi spesifik
  → validate version/CSRF/idempotency/policy
  → commit dan kembalikan typed result/receipt
```

- Semua Teacher pada Class dapat memperoleh hak akademik Class yang setara menurut baseline produk, tetapi aksi final tetap capability-scoped.
- Teacher participant management dibatasi ke Student pada Class sendiri. Assignment staff tetap Site Admin secara default.
- Personal Mentor assignment tidak mengganti capability Teacher, tetapi menjadi filter relasi yang wajib pada semua read/review Logbook. Student mengakses Logbook miliknya; Teacher hanya mengakses logbook Student yang menjadi Personal Mentee aktifnya, sesuai policy.
- Program membership menentukan kandidat pembagian Assign Matrix, tetapi tidak menjadi authorization dengan sendirinya.
- Facilitator bukan Teacher tersamar. Master plan memberi Facilitator seperangkat hak tertentu, terutama attendance/izin, tetapi preview frontend saat ini hanya membekali capability baca terbatas. Perbedaan ini harus diselaraskan pada canonical capability contract sebelum production integration.
- Site Admin dapat mengelola Class dengan site capability yang sesuai tanpa menjadi peserta Class; tindakan privileged harus diaudit.
- Bila satu user sekaligus Teacher dan Student dalam Class yang sama, operasi self-grade/self-approval/self-certificate tidak diperbolehkan. Policy assignment tersebut harus diputuskan eksplisit oleh backend/product.
- Client-side guard hanya menyembunyikan control dan membantu UX; backend tetap wajib menolak request unauthorized, foreign-Class, suspended, ended, atau stale capability.

## 7. Apa yang ada di implementasi sekarang

### Frontend `lms-v2`

- `ClassAccessSummary` memuat role/capability/enrollment state sebagai projection Class untuk navigasi dan guard.
- Model UI participant FE02 menampilkan `enrollmentId`, `userId`, nama, roles, state, joined date, dan history. Model itu **UI-facing fixture/read model**, bukan bukti bahwa production endpoint participant list/search/history sudah tersedia pada contract.
- Fixture menyediakan actor `teacher`, `student`, `teacherStudent`, `facilitator`, `siteAdmin`, serta Class demo yang berbeda. Fixture dipakai hanya oleh `npm run dev:preview`.
- FE02 checkpoint menyatakan snapshot `cp11-cp12` mempunyai sebagian write/lifecycle route, tetapi belum mempunyai Class listing, `/me/classes`, participant list/search/history, identity search, assignable-role projection, dan browser-safe CSRF bootstrap/refresh.
- Belum ada menu/sidebar Admin **Assign Matrix**, Program membership pada enrollment/Teacher eligibility, matrix preview/commit, maupun kuota random berdasarkan Program.
- FE06 logbook fixture/model menampilkan Teacher/reviewer dan mentor history, tetapi belum membatasi review production hanya kepada pasangan Personal Mentor–Personal Mentee aktif.
- Production harus fail closed ketika read model/capability/contract belum tersedia. Preview fixture tidak menyatakan data atau authority production.

### Backend `api-lms-v2`

- Brief M04 memisahkan identity, session, enrollment, role, dan contextual capability. M04 belum mempunyai full canonical acceptance.
- M05 menetapkan Class mandiri, multi-Teacher, enrollment dan role terpisah, optional group/personal mentor, episode/history, idempotency, dan Class-scoped policy.
- M05-CP03/CP04 mencatat slice Go/DB/Playwright pada PostgreSQL sintetis lokal, termasuk mentor assignment Student-enrollment → Teacher-enrollment di Class yang sama, reassignment history, optional group, invitation, dan retake provenance.
- Evidence tersebut berstatus `PASS_SYNTHETIC_ONLY`/lokal. M05 dokumen mencatat full canonical M05 masih `0/5`; shared/runtime/identity-owner/production gates belum lulus.
- M05 CP03 mencatat API slice `/v3/classes/{class_id}/groups`, `/groups/{group_id}/members`, dan `/mentors` pada backend lokal. Catatan itu belum menyatakan routing Program, Lead Program, kuota Assign Matrix, preview random assignment, atau pembatasan Logbook sesuai pasangan personal.
- Route backend lokal tersebut tidak otomatis menjadi frontend contract yang dapat dipakai production: verifikasi ulang OpenAPI canonical, auth/CSRF, deployment dan real browser journey.

## 8. Status contract dan hal yang belum dipastikan

Saat FE01/FE02 dibangun, frontend memakai snapshot `cp11-cp12` (`00b66b2ee0ed…`) yang dideskripsikan sebagai local synthetic contract. Backend memiliki pekerjaan lebih baru di checkout lokal, sehingga snapshot FE tersebut harus dibandingkan ulang sebelum integrasi.

Sebelum UI Mentor/Mentee/Assign Matrix dihubungkan ke backend, bekukan atau verifikasi hal berikut:

1. **Identity:** ID global stabil dan hubungan identity owner ↔ user; jangan merge berdasarkan nama/email saja.
2. **Read models:** endpoint untuk `/me/classes`, Class details, participant list/history, identity search, group/mentor assignments dan timelines; pagination/sorting bila memang diperlukan.
3. **Program model:** stable Program ID, bagaimana Program track dipasang ke Class/Batch, satu atau lebih Program per Student/Teacher, dan perubahan track saat Batch aktif.
4. **Lead model:** siapa menetapkan Lead Program, apakah tepat satu Lead per Class+Program, dan apa yang terjadi ketika Lead nonaktif/berpindah.
5. **Matrix semantics:** scope matrix, siapa boleh menjalankan, random draw reproducibility, exact quota `q/r`, preview/commit, bulk atomicity, re-run/rebalance, serta `N < M`/`N=0`.
6. **Multiplicity/history:** apakah setiap Student wajib tepat satu Personal Mentor aktif; Teacher dapat menerima banyak Student; effective dates, reassignment history, dan assignment berulang.
7. **Capability:** canonical capability untuk Admin Assign Matrix, read/manage participant/program assignment, read/manage personal assignment, dan review logbook pair. Program membership bukan authorization.
8. **Logbook privacy:** hanya Personal Mentor aktif dan Student terkait yang boleh saling melihat/review; tetapkan apakah Mentor lama boleh membaca history setelah reassign dan apakah Site Admin memiliki exception/audit view.
9. **Lifecycle:** invitation, accepted enrollment, suspended/ended, rejoin/retake, Class close/archive, drop/transfer Program, dan dampaknya pada current assignment serta histori.
10. **Concurrency:** version/ETag, `409`, idempotency, matrix snapshot/version, atomic bulk apply, transaction scope assignment/reassignment, dan durable receipt.
11. **Frontend bridge:** actor/session cookie, CSRF bootstrap/refresh, same-origin API, typed errors, request ID, serta cache invalidation saat pindah Class atau capability/assignment dicabut.

Jangan mengaktifkan tombol assignment atau memakai fixture transport untuk production sebelum butir terkait canonical dan diuji.

## 9. Test cases minimum

### Identity, Class scope, dan participant

- Satu global user menjadi Teacher di Class A dan Student di Class B; daftar Class dan capability berbeda sesuai context.
- Teacher A tidak dapat membaca/mengelola participant, submission, group, atau mentor assignment Class B dengan mengganti ID route/body.
- Student dengan enrollment `SUSPENDED` atau `ENDED` tidak dapat menjalankan write meski role assignment historis masih ada.
- Teacher aktif di Class sendiri dapat mengelola hanya aksi yang diberikan capability; label role saja tidak cukup.
- Site Admin action memakai site capability dan meninggalkan audit; Admin tidak mendapat akses learner data lintas Class tanpa policy.
- Duplicate Add Participant/retry tidak membuat enrollment aktif ganda; concurrency dan identity collision menghasilkan conflict terstruktur.

### Teacher, Personal Mentor, Group, dan histori

- Class dengan beberapa Teacher valid; revoke satu Teacher tidak otomatis menghapus Teacher lain.
- Teacher tidak dapat assign Teacher lain kecuali policy/capability secara eksplisit mengizinkan.
- Assign Matrix hanya menerima Student dan Teacher dengan Class+Program track yang sama; nama/spesialisasi bebas tidak cukup.
- Kuota `N=100, M=4` menghasilkan 25 per Teacher; `N=100, M=3` menghasilkan 34 untuk Lead dan 33 untuk tiap Teacher lain.
- Random apply tidak melewatkan atau menggandakan Student, tidak melampaui kuota, dan tidak menerapkan hasil preview terhadap roster/version yang sudah berubah.
- Matrix ditolak dengan error actionable jika tidak ada Teacher eligible atau Lead yang valid; perilaku `N < M`, rerun/rebalance, dan idempotent retry mengikuti contract eksplisit.
- Personal Mentor hanya dapat menunjuk Teacher enrollment dan Student enrollment dalam Class yang sama serta track Program yang sama.
- Foreign Class Teacher/Student/Group ditolak.
- Reassignment menutup hubungan aktif lama, mencatat hubungan baru, dan mempertahankan timeline serta feedback/history lama.
- Student hanya membaca/menulis Logbook sendiri; Personal Mentor aktif yang terhubung dapat mereview; Teacher non-pasangan ditolak walaupun berada pada Class yang sama.
- Reassignment mengubah reviewer aktif tanpa menghapus history; hak baca Mentor lama dan break-glass Admin mengikuti policy audit eksplisit.
- Group opsional; M05-CP03 local slice membatasi satu active group membership per participation; perubahan group tidak memindahkan enrollment atau learner work. Verifikasi ulang invariant ini pada canonical contract/backend saat integrasi.
- Assignment mentor tidak otomatis memberi hak grading, memodifikasi materi, atau mengesampingkan capability Teacher Class.
- Bila Teacher+Student pada Class sama diizinkan, sistem memblokir self-grade dan self-approval yang dilarang policy.

### Retake, data, dan browser

- Retake/rejoin membuat episode/provenance sesuai policy; submission, grade, completion, dan credential lama tidak disalin otomatis.
- Empty, loading, unavailable, `401`, `403`, `404`, `409`, `422`, `429`, dan `503` dibedakan; tidak ada foreign PII pada denial.
- Pergantian `classId` membatalkan/membersihkan query/cache Class sebelumnya.
- Cookie-only session; tidak ada token, assertion, CSRF secret, auth code, atau private file URL di browser storage/URL/Authorization header.
- Unit/component tests untuk semua policy/state baru, contract/API tests terhadap backend yang diuji, serta mandatory Playwright HTTPS journey per FE checkpoint.

## 10. Journey end-to-end target

```text
Identity owner membuat/memverifikasi global User
  → Site Admin membuat Class
  → Admin assign Teacher + Student
  → Backend membuat enrollment + role assignment + audit atomik
  → Admin menetapkan Program peserta dan Teacher yang eligible pada Class/Batch
  → Admin menjalankan Assign Matrix per Class+Program dan menerapkan pembagian acak sesuai kuota Lead
  → Teacher membuka Class dan membuat pembelajaran sesuai capability
  → Student mengakses Logbook sendiri; hanya Personal Mentor aktif yang ditugaskan dapat mereviewnya
  → Student membuka Class yang muncul pada /me/classes
  → backend memeriksa session + enrollment episode + Class capability pada setiap resource
  → Teacher mengajar; Personal Mentor menambah konteks bimbingan sesuai policy
  → suspend/end/reassign/retake mempertahankan histori dan provenance
```

Enrollment/Class access, Teacher Class role, Program eligibility, Personal Mentor assignment, dan Group membership adalah konsep yang berbeda. Program hanya mengelompokkan eligibility untuk Assign Matrix dan tidak memberi akses. Setiap mutation perlu policy, audit, version/idempotency, serta history sesuai contract.

## 11. Referensi

- [Product Implementation Plan](../../ImplementationPlan.MD) — keputusan Class, enrollment, role assignment, capability, multi-Teacher, dan personal mentor.
- [Frontend Implementation Plan](FRONTEND_IMPLEMENTATION_PLAN.md) — keputusan identity, Class, role, enrollment, dan capability.
- [FE01 checkpoint](checkpoints/FE01.md) — session/workspace, assigned-only, `/me/classes`, real bridge blocker.
- [FE02 checkpoint](checkpoints/FE02.md) — Class/participation UI dan contract gaps.
- [FE06 checkpoint](checkpoints/FE06.md) — Attendance, logbook, mentor/group history surface.
- [Backend M04](../../api-lms-v2/docs/modules/M04.md) — identity/session/capability.
- [Backend M05](../../api-lms-v2/docs/modules/M05.md) — Class, enrollment, grouping, Personal Mentor, episode/history.
- [M05 CP03/CP04 evidence](../../api-lms-v2/docs/checkpoints/2026-09-10-m05-cp03-cp04.md) — local synthetic slice and explicit residual gates.
- [Frontend contract snapshot](../contracts/cp11-cp12.openapi.json) — local FE snapshot; not necessarily latest backend OpenAPI.
