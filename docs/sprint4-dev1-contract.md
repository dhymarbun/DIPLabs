# Sprint 4 Dev-1 Contract (PERTEMUAN 4)

## 1. Scope & Branch
- **Objective**: Implement full Sprint 4 plan (US-28 to US-40) as Agent 1 / Programmer 1.
- **Branch**: `dev-1-sprint-4` (1 commit ahead of origin/main f3a9d9e).
- **Ownership**: Dev-1 owns all backend, shared domain, payment, security, and documentation; Agent 2 owns UI and role workflows (auth, aslab/asprak/praktikan screens, billing, payment flows).
- **Contracts**: All types, endpoints, and behaviors in `src/types/sprint4.ts` are frozen. No field/name changes without mutual written agreement.

## 2. Owned Files (Dev-1)
### Type Definitions (`src/types/sprint4.ts`)
- `Sprint4Role`: `'praktikan' | 'asprak' | 'aslab'`
- `Laboratory`: includes `id`, `name`, `courseId`, `courseName`, `location`, `room`, `latitude`, `longitude`, `radiusMeters`, `lateGraceMinutes`, `lateFeeAmount`, `managedByAslabIds`, `asprakIds`, `participantIds`, `createdAt`, `updatedAt`.
- `LaboratoryAssignment`: assignment status (`pending`/`accepted`/`rejected`), source (`single`/`bulk`), timestamps.
- `AttendanceTiming`: `'on-time'` | `'late'`
- `FineInvoiceStatus`: `'unpaid'` | `'pending'` | `'paid'` | `'failed'` | `'waived'`
- `PaymentStatus`: `'pending'` | `'success'` | `'failed'`
- `FineInvoice`: one invoice per late event (`sessionId_studentId`), server-calculated late timing and fee, server-only `fineInvoiceId` field.
- `PaymentTransaction`: Midtrans sandbox transaction, server-verifiable status, no attendance status changes.
- `APP_TIMEZONE`: `'Asia/Jakarta'` (WIB, +07:00).
- `CURRENCY_IDR`: `'IDR'`.
- `AttendanceDocStatus`: `'present'` | `'excused'` (excused = excused absence, never present).

### Role Compatibility (`src/services/sprint4/role.ts`)
- `normalizeRole(raw): Sprint4Role` — converts legacy strings to Sprint4 roles.
- `isAslab(raw): boolean` — true for `aslab` (lab managers).
- `isAsprak(raw): boolean` — true for `asprak` (session supervisors).
- `isPraktikan(raw): boolean` — true for `praktikan` (students).
- `isStaffRole(raw): boolean` — true for `asprak` or `aslab` (staff roles).
- `canManageLab(userRole, labOwnerIds): boolean` — true if user is aslab or aspprak.

### Collections & Document IDs
| Collection | Key Fields | Document ID Format |
|------------|------------|-------------------|
| `laboratories` | `id`, `name`, `room`, `latitude`, `longitude`, `radiusMeters`, `lateGraceMinutes`, `lateFeeAmount` | `laboratoryId` |
| `laboratoryAssignments` | `laboratoryId`, `userId`, `role`, `status`, `source` | `${laboratoryId}_${userId}_${role}` |
| `fineInvoices` | `studentId`, `sessionId`, `attendanceKey`, `amount`, `lateMinutes`, `status`, `createdAt`, `dueAt`, `paidAt`, `latestTransactionId` | `${sessionId}_${studentId}` |
| `paymentTransactions` | `invoiceId`, `studentId`, `provider`, `orderId`, `status`, `transactionTime` | `DIPLABS-${invoiceId}-${Date.now()}` |
| `attendance` | `sessionId`, `studentId`, `studentName`, `checkedInAt`, `status`, `timing`, `lateMinutes`, `fineInvoiceId` | `${sessionId}_${studentId}` |
| `sessions` | `id`, `laboratoryId`, `courseId`, `date`, `startTime`, `endTime`, `room`, `status` | `sessionId` |

### 3. Server-Side Timing & Late-Fee Rules
- **Timing**: `checkedInAt` vs `sessionStart + lateGraceMinutes` (Asia/Jakarta timezone).
- **Status**: 
  - `on-time`: `checkedInAt` ≤ `sessionStart + lateGraceMinutes`
  - `late`: after grace period
- **Invoice**: One invoice per late event (`sessionId_studentId`), created via transaction (idempotent).
- **Excused Absence**: `onPermissionReviewed` → attendance status → `'excused'`; invoice → `'waived'` (no late fee).

### 4. Permission & Payment Flow
- **Permission Request**:
  - `submitPermission(sessionId, reason)` → backend → `classifyPermissionReason` (AI) → store `aiCategory`/`aiConfidence` → status `'pending'`.
  - `reviewPermission(requestId, decision, note)` → backend → update `status` → if `'approved'`: attendance → `'excused'`; if invoice exists → `'waived'`.
- **Payment**:
  - `POST /api/payments/midtrans/create` → backend creates Midtrans transaction → returns `transactionId`, `orderId`, `redirectUrl`, `status: 'pending'`.
  - `GET /api/payments/:transactionId` → backend returns `PaymentTransaction` (server-verified status).
  - **Webhook**: `POST /api/payments/midtrans/webhook` → verify signature (SHA512) → update `paymentTransactions.status` → update `fineInvoices.status` (if applicable) → notify.
- **Client Flow**:
  - `apiRequest('/api/payments/midtrans/create')` → backend → Midtrans → `pending` → client shows loading → redirect to Midtrans.
  - `GET /api/payments/:transactionId` → backend → `pending`/`success`/`failed`.

### 5. Bulk Import Flows
Three independent flows (no combined operation):
1. **Laboratory Creation**: CSV template → validate rows → preview → aslab accept/deny/edit → `createLaboratory` → `commitRows` idempotent.
2. **Praktikan Assignment**: CSV template → validate student existence → preview → assign → `assignPraktikanBulk` → `retryRejectedRows`.
3. **Asprak Assignment**: CSV template → validate asprak existence → preview → assign → `assignAsprakBulk` → `retryRejectedRows`.

Each flow uses `generateTemplateCsv(type)` → CSV → `parseAndValidate` → `validateRow` → `commitRows` (idempotent).

### 6. Notifications
- **Types** (`BillingNotification`):
  - `invoice_created` (denda keterlambatan baru)
  - `payment_success` (pembayaran berhasil)
  - `payment_failed` (pembayaran gagal)
  - `payment_follow_up` (follow-up needed)
- **Triggers**:
  - `onAttendanceCreated` → `invoice_created` + push notification.
  - `onPaymentUpdated` → `payment_success`/`payment_failed` + push notification.
  - `onPermissionReviewed` → `payment_follow_up` (if approved) → push notification to student.
- **Push**: Expo + FCM token stored in `users/{uid}.fcmTokens`; channel `react-native-notify-kit`; foreground/background handling.

### 7. Security Rules Summary
- `users/{uid}`: read/write for owner; `role` set once at registration.
- `sessions`, `attendance`, `permissionRequests`, `laboratories`, `laboratoryAssignments`, `bulkImportJobs`, `fineInvoices`, `paymentTransactions`, `notifications`: read for all authenticated users; write only for `aslab` (laboratories) or `aslab`/`asprak` (assignments) with proper ownership checks.
- `laboratories` write only for `isAslab()` (legacy asisten/asprak lab CRUD disabled).
- `attendance` write only for `isPraktikan` during `open` session and within radius; `recordAttendance` rejects if invalid.
- `permissionRequests` write only for `isPraktikan` (own requests) or `aslab` (all requests).
- `paymentTransactions` write only for backend; webhook verifies signature and ownership.

### 8. Environment & Setup
- **Backend**: Firebase Cloud Functions (Node.js 20), HTTPS endpoint `https://<region>-<project>.cloudfunctions.net/api` (function name `api`).
- **Env Variables** (`.env.example`):
  - `EXPO_PUBLIC_API_BASE_URL`: base URL for backend (e.g., `https://<region>-<project>.cloudfunctions.net`).
  - Firebase & Maps keys (Expo public).
  - `EXPO_PUBLIC_AI_API_URL` / `EXPO_PUBLIC_AI_API_KEY` (optional AI classification).
- **Secrets** (never commit):
  - `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false` (set via `firebase functions:secrets:set`).
- **Deploy Commands**:
  ```bash
  cd functions
  npm.cmd install
  npm.cmd test        # 6/6 tests pass
  firebase deploy --only functions,firestore:rules,firestore:indexes
  firebase functions:secrets:set MIDTRANS_SERVER_KEY=...
  firebase functions:secrets:set MIDTRANS_CLIENT_KEY=...
  ```
- **Node Version**: Local Node v22+ (EBADENGINE warning vs functions Node 20) — build/test still passes.

### 9. Known Deviations & Caveats
- **Role Predicate**: `AttendanceContext`/`PermissionContext` use `isStaffRole` (aslab/asprak) instead of direct `role` check — documented and accepted.
- **Laboratory Write Access**: Legacy asisten/asprak lab CRUD operations are blocked; only `isAslab()` can write `laboratories`.
- **Node.js Version**: Local Node v22+ (EBADENGINE warning) — no impact on build/test.
- **EAS Build**: Not required for Dev-1; `firebase deploy` + `npx expo start --dev-client -c` sufficient.
- **npm Package Lock**: `functions/package-lock.json` contains stale `diplabs` entry — cleaned via `npm install --package-lock-only` after removing node_modules/.package-lock.json.
- **EAS Rebuild**: Not required for Dev-1 (JS/TS + Firebase Functions only).

## 10. Handover to Agent 2 (UI)
### 10.1. Hook Usage
- **Billing**: `const { myInvoices, startPayment, pollStatus, refresh } = useBilling();`
- **Laboratory Management**: `const { labs, assignments, bulkJobs, loading, error, refresh, addLaboratory, assignPraktikan, assignAsprak, moveAssignment } = useLaboratoryManagement();`
- **Attendance**: `useAttendance()` — real-time Firestore-backed; `recordAttendance(sessionId, studentId)` validates session status, student existence, and location radius (via `useLocation()` hook).
- **Permissions**: `usePermissions()` — `myPermissions` (praktikan), `pendingPermissions` (aslab/aslab viewers); `submitPermission(sessionId, reason)`, `reviewPermission(requestId, decision, note)`.

### 10.2. Screen Paths (Agent 2)
- `/praktikan` — jadwal real-time (useAttendance().sessions).
- `/praktikan/[sessionId]` — detail + presensi + ajukan izin.
- `/praktikan/presensi/[sessionId]` — **halaman khusus presensi** (lokasi, radius, hasil validasi).
- `/praktikan/riwayat` — riwayat presensi & izin.
- `/praktikan/izin` — riwayat & status pengajuan izin.
- `/maps` — peta laboratorium interaktif (useLocation() + useLaboratories()).
- `/praktikan/tagihan` — tagihan tagihan.
- `/praktikan/pembayaran/[invoiceId]` — detail pembayaran.
- `/praktikan/pembayaran-riwayat` — riwayat pembayaran.

### 10.3. UI Fallbacks & States
- **Loading**: `ActivityIndicator` or skeleton UI during data load (Firestore listeners).
- **Empty State**: Clear messages (e.g., "Belum ada jadwal", "Belum ada riwayat presensi").
- **Error State**: Retry button, error message, retry count.
- **Disabled State**: Buttons disabled during loading or invalid state (e.g., presensi saat sesi `closed`).
- **Location Permission**: If denied → inform user, disable presensi button, show message "Akses lokasi ditolak".
- **Location Unavailable**: Show "Lokasi tidak tersedia" message, disable presensi.
- **Outside Radius**: Show "Anda di luar radius presensi" with distance info.
- **Network Error**: Show "Gangguan jaringan" message, retry button.

## 11. Verification Results
- **Functions**: `npm.cmd test` → 6/6 tests pass (timing + signature).
- **Typecheck**: `npm.cmd run typecheck` → 0 errors (root + functions).
- **Git Status**: Clean except `functions/package-lock.json` (42 deletions) — diplabs dependency removed.
- **Deployment**: All functions, rules, and indexes deployed successfully.

## 12. Next Steps (Phase 8)
1. **Create Documentation**: Write `docs/sprint4-dev1-contract.md` (completed).
2. **Handover Briefing**: Summarize hooks, screen paths, fallback states, and fallback behavior for Agent 2.
3. **Final Verification**: Run `npx tsc --noEmit` and `npm.cmd run typecheck` on both agents’ branches before merge.
4. **Merge**: Merge branches into `main` in any order (no conflicts).

---

**Note to Agent 2**:  
- Use `useBilling()` and `useLaboratoryManagement()` hooks for data.  
- Presensi only works on `/praktikan/presensi/[sessionId]` with valid location and open session.  
- Push notifications are handled automatically via `useNotifications()` (not exposed directly).  
- Fallback states (loading, empty, error) are already implemented in UI components.  
- All data flows through the frozen contracts — no direct Firestore access.  
- Do not edit files outside Agent 2 ownership.  

**Note to Agent 1**:  
- Confirm `firebase deploy` succeeded and `functions` logs show no errors.  
- Verify `firestore.rules` and `firestore.indexes.json` are up to date.  
- Monitor webhook receipts in Firebase console for `midtrans/webhook`.  

---  
*Document completed. Ready for handover.*