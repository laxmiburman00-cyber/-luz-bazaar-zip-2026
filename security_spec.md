# Security Specification

## 1. Data Invariants
1. A user profile document `/users/{userId}` can only be created and updated by the authenticated user whose `request.auth.uid == userId`.
2. A user cannot escalate their role or modify immutable fields such as `createdAt`.
3. Addresses in `/users/{userId}/addresses/{addressId}` belong strictly to the owner (`request.auth.uid == userId`).
4. Orders in `/orders/{orderId}` must have `userId == request.auth.uid`. A user can only view (`get` / `list`) their own orders.
5. Users cannot alter or delete orders once placed; order status changes are restricted to admin or terminal state protection.
6. Carts at `/users/{userId}/cart/current` can only be read and written by the authenticated user (`request.auth.uid == userId`).
7. Reviews at `/reviews/{reviewId}` must have `userId == request.auth.uid` on creation, and cannot spoof user identities.

## 2. The Dirty Dozen Payloads (Designed to break Identity, Integrity, and State)
1. **Payload 1 (Identity Spoofing - Profile):** Attacker creates `/users/victim_user` with `{ id: "victim_user", name: "Hacker" }` while authenticated as `attacker_user`.
2. **Payload 2 (Unauthenticated Write - Profile):** Unauthenticated guest tries to write to `/users/abc`.
3. **Payload 3 (Role Escalation):** Attacker attempts to update `/users/attacker` setting `role: "admin"` or `isAdmin: true`.
4. **Payload 4 (Immortal Field Tampering):** Attacker updates `/users/attacker` changing `createdAt` from original timestamp.
5. **Payload 5 (Order Identity Spoofing):** User A creates an order in `/orders/ord_123` with `userId: "user_B"`.
6. **Payload 6 (Cross-User Order Reading):** User A performs `get` on `/orders/ord_user_b`.
7. **Payload 7 (Unfiltered List Scrape):** User A queries `/orders` without filtering `userId == user_A`.
8. **Payload 8 (Address Hijacking):** User A attempts to write to `/users/user_B/addresses/addr_1`.
9. **Payload 9 (Junk / Denial of Wallet Injection):** Attacker injects a 500KB string into `name` or an invalid non-alphanumeric ID `orders/###$$$invalid!@#`.
10. **Payload 10 (Ghost Field Injection):** Attacker sends a payload with unauthorized shadow field `isVerifiedVIP: true` to `/users/uid`.
11. **Payload 11 (Review Identity Tampering):** User A writes to `/reviews/rev_1` with `userId: "user_B"` or `productId` with invalid symbols.
12. **Payload 12 (Terminal Order Tampering):** Attacker attempts to modify an order already in `delivered` or `cancelled` status.

## 3. Test Runner Design (firestore.rules.test.ts)
The test runner asserts that all 12 dirty payloads are denied with `PERMISSION_DENIED`.
