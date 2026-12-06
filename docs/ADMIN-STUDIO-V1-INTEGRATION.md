# V1 integration
Live V1 gallery: https://eckhard-besuden.vercel.app/
Owner sign-in: https://eckhard-besuden.vercel.app/zugang/
Artist enrolment: https://eckhard-besuden.vercel.app/einladung/
Authenticated atelier: https://eckhard-besuden.vercel.app/atelier/
Same codes/Neon session database as standalone Studio, host-only cookie per domain. Owner can sign in with previously issued management code without enabling artist invitations. The artist invitation remains disabled until owner issues/enables it. A new public exhibition is a real publication: no silent migration of old local tests. Public read-only projection via /api/studio-access?op=events, authenticated calendar via events-admin and event-write. No secrets in repository. The existing V1 static artwork catalog stays intact; artwork writes are local, with separate /preview/v1/ view. V2 untouched. Studio source synced from 885c79908829caa46270ec0e54c14b3af765f7a7. The canonical V1 and existing V1 alias use separate host-only cookies. Public listing shows current/upcoming and past/cancelled sections; the gallery partner banner derives from actual active/next/latest non-cancelled event. Browser acceptance still required.
