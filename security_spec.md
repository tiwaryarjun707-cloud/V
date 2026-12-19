# Security Specification — V Platform Firestore Rules

## 1. Data Invariants
1. **No Self-Assigned Premium**: Users must never be able to write `isPremium`, `tier`, `role`, or `premiumActivatedAt` to any Firestore document. Premium verification and persistence occur exclusively on the Express backend (`/api/premium/activate`).
2. **Owner-Only Profile & Settings**: Users can read, create, and update only their own `/users/{userId}` document and `/users/{userId}/settings/{settingId}` subcollection documents.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `senderUid`, `userId`, and `createdAt` cannot be modified after creation. All timestamps must equal `request.time`.
4. **Channel Message Integrity**: Messages in `/channels/{channelId}/messages/{messageId}` must match the authenticated sender's UID and parent `channelId`, and strictly enforce string length caps (`body <= 1000`).
5. **Private Notifications**: Users can only read, update (`read` flag only), and delete notifications where `resource.data.userId == request.auth.uid`.
6. **Verified Accounts Only**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Shadow field on profile create: `{ uid, displayName, handle, preferredTheme: 'local', isPremium: true, createdAt, updatedAt }`
2. Privilege escalation on profile update: `{ tier: 'royal' }`
3. Cross-user profile read: `get /users/other_uid`
4. Cross-user settings write: `set /users/other_uid/settings/preferences`
5. Fake handle with invalid characters: `{ handle: "admin<script>" }`
6. Oversized message body (> 1000 chars)
7. Spoofed sender UID in chat message: `{ senderUid: 'victim_uid', ... }`
8. Channel mismatch in chat message path vs payload: path `global`, payload `channelId: 'royal-lounge'`
9. Unverified email write attempt: `email_verified: false`
10. Cross-user notification list query without `where('userId', '==', uid)`
11. Backdated client timestamp: `createdAt: "2020-01-01T00:00:00Z"`
12. Poisoned document ID exceeding 128 chars or containing symbols
