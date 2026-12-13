# Security Specification — Online business

## 1. Data Invariants
1. **Default Deny**: No Firestore document outside explicitly matched paths can be read or written.
2. **PII Isolation**: `/orders/{orderId}` contains customer PII (`customerName`, `location`, `phone`, `whatsapp`, `brief`). Non-owners and unauthenticated users cannot `get` or `list` any order document. Only the authenticated owner (`resource.data.ownerId == request.auth.uid`) or a verified Admin (`isAdmin()`) may read or list orders.
3. **Strict Schema & Bounds**: Every order must contain the exact 20 required fields (`hasAll` + `hasOnly`), validated string lengths, valid numeric prices (`basePrice >= 0`, `totalPrice == basePrice + speedFee`), and valid regex patterns for `orderCode`, `serviceId`, `phone`, `whatsapp`, and `ownerId`.
4. **Immutable Ownership & Timestamps**: `ownerId`, `orderCode`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Terminal State Locking**: Once an order reaches `status == 'dhammaaday'`, non-admin users cannot update it. Only Admins can transition statuses (`cusub` -> `socda` -> `dib_u_eegis` -> `dhammaaday`) or update `assignedExpert`.
6. **Admin Bootstrapping & Verified Email**: Admin privileges are restricted to verified accounts (`request.auth.token.email_verified == true`) either present in `/admins/{uid}` or matching the configured owner email (`mariaaadn688@gmail.com`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection**: `{ ..., isVerified: true }` -> Rejected by `hasOnly(...)`.
2. **Guest Reading PII**: Unauthenticated `get` or `list` on `/orders` -> Rejected by `isSignedIn()`.
3. **Cross-User PII Snooping**: User B attempting `get` or `list` on User A's order -> Rejected by `resource.data.ownerId == request.auth.uid`.
4. **Identity Spoofing on Create**: Signed-in User A creating an order with `ownerId: "user-b"` -> Rejected by `data.ownerId == request.auth.uid`.
5. **Unverified Admin Email Spoof**: Request with `email == 'mariaaadn688@gmail.com'` and `email_verified == false` -> Rejected by `request.auth.token.email_verified == true`.
6. **Status Shortcutting on Create**: Creating a new order with `status: 'dhammaaday'` -> Rejected by `data.status == 'cusub'`.
7. **Price Tampering on Create**: Submitting `totalPrice: 0` when `basePrice: 280` -> Rejected by `data.totalPrice == data.basePrice + data.speedFee`.
8. **ID Poisoning**: Creating `/orders/aaa...200chars` or `/orders/invalid$id` -> Rejected by `isValidId(orderId)`.
9. **Resource Exhaustion (1MB String)**: Submitting `brief` > 1500 chars or `customerName` > 100 chars -> Rejected by `.size()` checks.
10. **Client Timestamp Forgery**: Submitting `createdAt` in the past instead of `serverTimestamp()` -> Rejected by `data.createdAt == request.time`.
11. **Non-Admin Status Escalation**: Owner trying to update `status` to `'dhammaaday'` -> Rejected by `isAdmin()` requirement on status changes.
12. **Self-Admin Promotion**: Signed-in user attempting to write `/admins/{uid}` -> Rejected by `allow write: if false` on `/admins`.
