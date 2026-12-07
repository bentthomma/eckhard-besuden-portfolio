# V1 Studio entry recovery

Base: 130b3cc7e6e2739af12336cf1e5ba65c0aee9e11. Scope: gallery-v4 menu entry, presentation state, styling and regression tests. No changes to server authentication, PIN policy, cookies, database, invitations, artwork or Living Gallery (walk-v2).

A fresh browser previously had no visible link to the owner login. Provide a native /zugang/ link before session verification and on a failed initial request. Only an authenticated owner is labelled Admin; authenticated artists see Studio. Registered artist devices retain the existing unlock modal. Session-derived text follows the gallery language switch. A remembered owner still uses the existing protected PIN flow. A four-digit PIN alone must never authenticate a new browser.

Acceptance: Vercel build and regression tests pass; manual browser checks on desktop/mobile for DE/EN, fresh browser, expired owner session, authenticated owner, registered artist and artist unlock; confirm no database mutation or protection bypass. Production promotion requires the browser acceptance gate. No claim of credentialed E2E until verified with authorized test credentials.

## Lifecycle follow-up
Concurrent focus, pageshow and hash checks share a pending session request. Post-enrollment checks revalidate the changed cookie. A superseded hash navigation must not reopen the dialog. Close restores a pristine copy of the initial enrollment shell instead of cloning the current mutated stage. Four deterministic Node regression tests passed locally. Chromium URL navigation is blocked by the available environment, including an intercepted local fixture (ERR_BLOCKED_BY_ADMINISTRATOR); real owner/artist browser acceptance remains open. No production promotion.

## UI work queue — sign-in and access management
- [x] Same-document owner sign-in sheet, with native fallback, animated entrance/exit and reduced-motion support.
- [x] QA-only development PIN 1234, isolated mock transport with sample people and devices, no personal management link required for preview. Demo asset build gate excludes production and unrelated branches; no actual server authentication changes.
- [x] Demo Studio route: local catalogue edits and calendar, no authenticated event writes, separate IndexedDB namespace, explicit development notice.
- [ ] Visual refinement: login typography, PIN slots, button rhythm, errors, recovery copy and mobile keyboard/focus.
- [ ] Access overview: clear people/device hierarchy, consistent status indicators, person details, invitations, destructive confirmation and responsive layout.
- [ ] Visual motion acceptance: open/close/reverse, no flash, maintain gallery position and focus, reduced motion, 320/390/768/1440 px.
- [ ] Real owner and artist credentialed acceptance; production release only after review.
Decision: test PIN is a design fixture, not a production credential. Example mutations are local to browser session storage; they do not change real permissions. Preview links are visibly demo links.
