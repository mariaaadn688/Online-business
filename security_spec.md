# Security Specification — Online business

## 1. Data Invariants
1. **Default Deny**: No Firestore document outside explicitly matched paths can be read or written.
2. **PII Isolation**: `/orders/{orderId}` contains customer PII (`customerName`, `location`, `phone`, `whatsapp`, `brief`). Non-owners and unauthenticated users cannot `get` or `list` any order document. Only the authenticated owner (`resource.data.ownerId == request.auth.uid`) or a verified Admin (`isAdmin()`) may read or list orders.
3. **Public Catalog Separation**: Non-PII public catalog entities (`/services/{serviceId}` and `/job_images/{imageId}`) are strictly separated from PII orders. Public visitors can read services and retrieve individual uploaded job photos by ID; only verified Admins can create, update, or delete catalog services and job photos.
4. **Strict Schema & Bounds**:
   - Every `/orders/{orderId}` document must contain the exact 20 required fields (`hasAll` + `hasOnly`), validated string lengths, valid numeric prices (`basePrice >= 0`, `totalPrice == basePrice + speedFee`), and valid regex patterns for `orderCode`, `serviceId`, `phone`, `whatsapp`, and `ownerId`.
   - Every `/services/{serviceId}` document must satisfy `isValidServiceData()` with strict key allowlists, category enums, bounded `deliverables` list (`size() <= 10`), and bounded numeric price (`1..50000`).
   - Every `/job_images/{imageId}` document must satisfy `isValidJobImageData()` matching either a metadata/inline-image document or a base64 chunk document, with bounded chunk count (`1..20`) and payload size (`<= 900000`).
5. **Immutable Ownership & Timestamps**: `ownerId`, `orderCode`, and `createdAt` on orders (and `id` on services) are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
6. **Terminal State Locking**: Once an order reaches `status == 'dhammaaday'`, non-admin users cannot update it. Only Admins can transition statuses (`cusub` -> `socda` -> `dib_u_eegis` -> `dhammaaday`) or update `assignedExpert`.
7. **Admin Bootstrapping & Verified Email**: Admin privileges are restricted to verified accounts (`request.auth.token.email_verified == true`) either present in `/admins/{uid}` or matching the configured owner email (`mariaaadn688@gmail.com`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection**: `{ ..., isVerified: true }` on `/orders`, `/services`, or `/job_images` -> Rejected by `hasOnly(...)`.
2. **Guest Reading PII**: Unauthenticated `get` or `list` on `/orders` -> Rejected by `isSignedIn()`.
3. **Cross-User PII Snooping**: User B attempting `get` or `list` on User A's order -> Rejected by `resource.data.ownerId == request.auth.uid`.
4. **Identity Spoofing on Create**: Signed-in User A creating an order with `ownerId: "user-b"` -> Rejected by `data.ownerId == request.auth.uid`.
5. **Unverified Admin Email Spoof**: Request with `email == 'mariaaadn688@gmail.com'` and `email_verified == false` -> Rejected by `request.auth.token.email_verified == true`.
6. **Status Shortcutting on Create**: Creating a new order with `status: 'dhammaaday'` -> Rejected by `data.status == 'cusub'`.
7. **Price Tampering on Create**: Submitting `totalPrice: 0` when `basePrice: 280` -> Rejected by `data.totalPrice == data.basePrice + data.speedFee`.
8. **ID Poisoning**: Creating `/orders/aaa...200chars`, `/services/bad$id`, or `/job_images/bad$id` -> Rejected by `isValidId(...)`.
9. **Resource Exhaustion (1MB+ String / Unbounded Array)**: Submitting `brief` > 1500 chars, `deliverables` > 10 items, or `job_images` `data` > 900KB -> Rejected by `.size()` checks.
10. **Client Timestamp Forgery**: Submitting `createdAt` in the past instead of server `REQUEST_TIME` -> Rejected by `data.createdAt == request.time`.
11. **Non-Admin Catalog Tampering / Privilege Escalation**: Signed-in non-admin trying to create/edit/delete `/services` or `/job_images`, or promote order status to `'dhammaaday'` -> Rejected by `isAdmin()`.
12. **Self-Admin Promotion**: Signed-in user attempting to write `/admins/{uid}` -> Rejected by `allow write: if false` on `/admins`.
