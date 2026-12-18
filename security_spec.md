# KnoUs Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: Email, birthdate (`dob`), blocklists, verification metadata, and billing metadata reside exclusively in `/users/{userId}` and `/users/{userId}/receipts` and are readable only by the owner (`request.auth.uid == userId`) or verified Admin (`knous074@gmail.com` / `kudleadgo@gmail.com`). `/memberProfiles/{userId}` stores zero PII.
2. **Verified Email Gate**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Self-Role Escalation Prevention**: Users cannot set `accountStatus` to anything other than `'active'` on create, cannot alter `accountStatus` on update (admin only), and cannot self-promote `isCityHost: true` without reaching 3+ verified meetups or admin designation.
4. **Master Gate Membership**: Access to `/groups/{groupId}/messages`, `/groups/{groupId}/venueProposals`, and `/groups/{groupId}/attendance` requires active membership in `/groups/{groupId}/members/{request.auth.uid}`; access to `/clubs/{clubId}/messages` requires membership in `/clubs/{clubId}/members/{request.auth.uid}`.
5. **Double-Blind Feedback Privacy**: `/groups/{groupId}/feedback/{fromUid}_{toUid}` is readable by `fromUid`, or by `toUid` ONLY when BOTH `fromUid` and `toUid` have submitted `wouldMeetAgain == 'yes'`.
6. **Immutable Billing Receipts & Attendance Marks**: `/users/{userId}/receipts/{receiptId}` and `/groups/{groupId}/attendance/{recordId}` cannot be updated or deleted by non-admin clients after creation.
7. **Admin-Only Moderation, Perks & Appeals**: Only verified admins can update `/safetyReports/{reportId}` or `/appeals/{appealId}` status, restrict/ban/restore user accounts, or create/edit/delete `/partnerVenues/{partnerId}`.
8. **Referral Anti-Self-Redemption**: Users cannot redeem their own `/referrals/{code}` pass (`existing().creatorUid != request.auth.uid`) and can only transition `'available'` -> `'redeemed'` once.
9. **Server Timestamps**: All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/users/uid1` -> `PERMISSION_DENIED`.
2. Non-owner `get` on `/users/uid2` -> `PERMISSION_DENIED`.
3. Creating `/users/uid1` with `accountStatus: 'banned'`, `isCityHost: true`, or extra ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
4. Updating `/users/uid1` `accountStatus` or forging `isCityHost: true` with `meetupsAttended < 3` as non-admin -> `PERMISSION_DENIED`.
5. Creating `/memberProfiles/uid1` with spoofed `uid: 'uid2'` -> `PERMISSION_DENIED`.
6. Reading `/groups/g1/messages/m1`, `/groups/g1/venueProposals/p1`, or `/clubs/c1/messages/m1` when user is NOT a member -> `PERMISSION_DENIED`.
7. Creating `/groups/g1/messages/m2` with `senderId: 'otherUid'` or `text` > 1000 chars -> `PERMISSION_DENIED`.
8. Reading `/groups/g1/feedback/uidA_uidB` as `uidB` when `uidA` answered `'no'` -> `PERMISSION_DENIED`.
9. Updating `/safetyReports/r1`, `/appeals/a1`, or `/partnerVenues/p1` as a regular user -> `PERMISSION_DENIED`.
10. Spoofed admin token with `email: 'knous074@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
11. Injecting an oversized 2KB document ID into `/groups/{oversizedId}` or `/clubs/{oversizedId}` -> `PERMISSION_DENIED`.
12. Deleting `/users/uid1/receipts/rcpt1` or redeeming your own `/referrals/CODE1` as a non-admin -> `PERMISSION_DENIED`.
