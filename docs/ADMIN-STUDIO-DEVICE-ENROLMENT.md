# Besuden V1 – Einladung und eigene Geräte-PIN
Canonical site https://eckhard-besuden.vercel.app/. Ben opens /zugang/ on this same host with the existing owner login. Create a person with a four-digit invitation PIN, copy the generated private V1 link, and send the PIN separately. No long code needs to be typed. The high-entropy key is embedded in the link fragment; the link opens the enrolment dialog directly on the V1 gallery. After the invitation PIN is accepted, a ten-minute HttpOnly enrollment challenge permits setting and confirming a new four-digit PIN for the current browser. Successful registration issues a persistent device credential and normal session; the Studio control becomes visible on the original V1 pill. The authenticated editing screen remains /atelier/ on the same host, not a separate website. Registered but expired sessions can unlock via the local browser credential and personal PIN. Both old and new owner sessions are preserved. No global PIN-only login. Five failed invitation/device PIN attempts lock that credential until owner reset; additional network throttling. Disabling an invitation stops enrolment but not existing devices. Revoking a device revokes its sessions and prevents unlock. Cookies are Secure, HttpOnly, host-only. Only hashes stored, secret links displayed once; never commit them to public GitHub. Standalone studio remains a development preview; invitations created there still point at V1. Exhibition backend unchanged; works remain local/test and Instagram simulated. Browser acceptance and retention/cleanup still required.
## Invite lifecycle update — single-use and bounded expiry

- Owner-created invitation links use the owner-selected 1-, 3- or 7-day validity (7 days by default); reissue starts a fresh window using the newly selected validity.
- The first successful device enrolment atomically consumes the invitation. A second browser/device cannot reuse the same link.
- An existing active device for the invitation blocks another enrolment even if a duplicate or older challenge exists.
- Reissuing a link is rejected while an active device remains. Revoke the old device first; then issue a fresh link. Revocation also invalidates its sessions.
- Device sessions cannot outlive their device expiry. Expired and consumed invitation states are shown separately in the owner access overview.
- This is a source/schema change only until the migration and server release have been applied and tested. No production database mutation is implied by this commit.


## Gallery assignment and explicit artist rank
- New invitations are assigned to the current canonical gallery `eckhard-besuden` and must carry rank 5 (Künstler-Admin) or rank 6 (Künstler). The owner form defaults to the least-privileged rank 6; rank is retained when reissuing a link.
- The invite, gallery membership, connected device and issued session persist the same gallery ID and rank. The authenticated session response exposes rank and gallery ID; the owner overview labels each person with their assigned rank/gallery.
- Existing owner sessions are assigned platform rank 1 and remain outside gallery membership. Existing artist sessions without a device binding remain explicitly unscoped legacy sessions; they are not silently upgraded.
- Rank 5 does **not** yet grant delegated administration. The current owner-only server checks remain in place until each artist operation has a server-side gallery-membership and capability check. Rank 6 must remain limited to own-work capabilities when those routes are implemented.
- The schema migration and new invite flow are candidate source only. Do not treat the gallery schema as deployed until the additive SQL migration has been applied and verified in the authorized database.


## Independently selectable expiry windows
- The owner chooses an invitation-link lifetime of 1, 3 or 7 days and a separate device lifetime of 30, 90, 180 or 365 days. Defaults are 7 and 90 days.
- Both selections are validated server-side against fixed allowlists and persisted on the invitation. Reissue can set a new pair only after the previous active device is revoked.
- A successful enrolment calculates the device expiry from the stored device lifetime. The browser device cookie and issued session are capped at that device expiry; unlocking the device does not extend the grant.
- The one-time receipt shows the invitation's absolute expiry and the device grant duration. The owner overview shows both configured durations.

## API-only public image delivery
- Public artwork images and approved derivative variants are indexed by deterministic opaque asset IDs. The browser sends only `/api/image?id=<opaque-id>`; raw file paths are not accepted by the HTTP route.
- The API index is built from the trusted artwork catalogue and reviewed derivative manifest. Three explicitly excluded placeholders remain unavailable. The profile portrait is a separate fixed key, `profile.eckhard.portrait`, not a synthetic artwork record.
- The static gallery build does not copy artwork originals or derivatives into `dist`; they are bundled for the image function. Fonts remain in the static output.
- The handler validates opaque IDs, resolves paths only from the trusted index, checks the real filesystem path and approved derivative hashes, enforces a 4 MiB per-image limit, and returns ETag/cache headers.
- Public images are intentionally unauthenticated because the current catalogue is the public portfolio. Private drafts/uploads must not be added to this public index; they require session/device, gallery and capability checks before publication.

These changes are candidate source only. The deployment build, Vercel bundle-size acceptance, image requests, selected expiry flows, SQL migration and browser tests remain to be executed before release.
