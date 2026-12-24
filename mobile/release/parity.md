# Native parity ledger

## 2026-12-20 · Sales pilot, product feedback and usage statistics

- Web only. The Korean /pilot demo uses fictional sales activity and local
  choices. It creates no workspace data and posts nothing to Slack. The
  /?pilot=1 link opens an application after sign-in. Submission is explicit.
- Send feedback lives in the web sidebar and the mobile web More menu. Each
  sender can check replies, resolve a request or reopen it. The operator inbox
  and usage report at /growth require OKRI operator access.
- The landing page, pilot and personal settings offer a browser-specific
  usage statistics preference. No native telemetry or feedback UI ships in
  this change. The mobile v1 contract and installed apps are unchanged.
- Slack and external MCP can explain the web flow through the manual. They
  cannot submit a pilot request, read a user's feedback or send replies.

## 2026-12-17 · Daily iterations

- Web only. Daily → Link metric previews seven days of KR or Project data or
  accepts a manual metric name with an optional value for today. Daily shows
  the latest primary metric reading in that window and the change from the
  preceding day when available. Selecting the metric name expands its timeline
  of actions, Tasks, values and notes in place.
  Manage metrics changes the board name, linked metrics and row order.
- The timeline displays dated web and Slack Daily Task completions for linked
  KRs and Projects only. It skips undated completions and avoids duplicating a
  Task manually linked on the same day. Those events leave KR values unchanged.
- Metrics are optional for Daily submission. Viewers have read-only access.
  Saving a metric leaves Tasks, KR entries and personal Daily reports unchanged
  and sends nothing to Slack.
- The native clients retain their existing Daily and metric screens. Iteration
  boards are deferred on iOS and Android. The mobile v1 contract is unchanged.

## 2026-12-14 · Store build settings

- The iOS 27 candidate uses Expo's UIKit scene delegate for window creation and
  React Native startup. Verify a cold launch and the return from sign-in on an
  iOS 27 device. Android build 7 was cut before this iOS-only change.

- Native packaging only. Android 7 enables R8 with the optimized Android rules
  and retains the release mapping. iOS 4 selects the Xcode 27 runner and checks
  the iPhoneOS SDK before loading signing material. Neither build number is a
  release receipt. Device checks must use the new signed artifacts.

## 2026-12-11 · 1.2.0 native candidate

- Native notification inbox remains available without remote push credentials.
  This candidate uses inbox-only mode: no permission request, token registration
  or inactive push controls. Remote delivery needs an explicitly enabled binary,
  reviewed Firebase/APNs credentials and server configuration. Android uses the
  existing upload identity; iOS archive/export use the approved profile after
  app/team, expiration, distribution, certificate and Apple-sign-in validation.

- Native parity: priority then due-date ordering in Today, Project, child Task,
  Routine and Gantt lists, with alternate due sorting on Projects and Gantt.
- Gantt keeps the work labels fixed while the entire dated range scrolls, including
  child deadlines; month scale covers real month boundaries. Bars remain explicitly
  today-to-due because v1 has no project start date.
- KR list trends and details read the existing shared performance service through
  the additive, read-only `/api/mobile/v1/metrics` endpoint. Existing v1 contracts,
  authorization and writes are unchanged. API support must deploy before the client.
- KR details include current/selected/lifetime values, day/week/month series,
  selected dates, available comparison chips, project breakdown, paged ledger and
  last rollup status. Project details show only their own contribution and ledger.
- Native presentation uses the same display formatter and saved per-KR preference
  as web/MCP; precise values are never rounded before aggregation.
- Deferred: native rule/API connection editors, correction/recalculation actions,
  custom comparison period editor, forecast editor and operations editor.
  These remain web/MCP workflows. No claim of complete web screen parity.
- Candidate only. Signed artifacts, physical-device evidence, internal availability
  and public store release are recorded only after their respective checks.


## 2026-11-22 · Complete workspace OKR snapshots

- Shared API correction: bootstrap and item refresh return every authorized, active
  workspace item, preserving Objective/KR/Initiative rows beyond 200 records.
- Bounded MCP/search lists retain their existing cap. Assignment lookup uses one
  JSON parameter so growing snapshots do not exceed SQL bind limits.
- Existing mobile v1 response fields, authentication, permissions and data schema
  are unchanged. Native clients receive the complete shared bootstrap snapshot.

## 2026-10-27 · Direct assigned-port conversations

- Slack/backend and local runner only: API intake assigns and transports without
  server-side AI analysis. The assigned runner owns a persistent Codex conversation
  and workspace. Only the active linked assignee may send operator comments.
- Operator comments are captured before webhook acknowledgement; running turns
  receive updates through steering, with durable turn-boundary fallback.
- No native UI, mobile v1, authentication semantics or database schema change.


## 2026-10-26 · Windows ticket snapshot Git progress

- Local runner 0.4.3 drains Git warning output and bounds local Git subprocesses
  to three minutes, preventing warning backpressure from blocking source review.
- Regression uses 1,200 files producing real line-ending warnings. No native UI,
  mobile v1 API, auth semantics or database schema changes.


## 2026-10-26 · Separate-message follow-up context

- Web/Slack backend only: ambiguous new follow-ups include up to three recent
  roots from the same requester as reference context, within one hour. New focus
  messages alone determine intake; earlier context is not imported as new work.
- Relay and internal messages do not trigger this history expansion. No extra AI
  request, native v1, database schema or native UI change.


## 2026-10-26 · Fresh per-job preflight state

- Web/Slack backend only: queuing a new ticket job clears the preceding job
  security display. Existing explicit override data stays bound to its context.
- No native v1, auth, database schema or native UI changes.


## 2026-10-26 · Source-first recommendations

- Web/Slack/local runner only: new requests prepare concrete recommendations
  from the current approved Git HEAD in read-only snapshots before development
  approval. Existing capabilities become guidance. Dirty checkouts are preserved;
  source revisions and evidence paths are audited. Existing tickets do not restart.
- No native v1 payload, schema, auth or native UI change; no native release.

## 2026-10-26 · Source-verified guidance

- Web/Slack/local runner only: new guidance assigns a read-only product port,
  verifies exact source excerpts and prepares a reply for human approval.
  A new optional web-local-agent capability header and job flag are additive;
  older runners skip these jobs. Existing tickets are not restarted.
- No native v1 payload, auth, schema or native UI changes.

## 2026-10-26 · Accurate port activity

- Web/Slack only: retain answer/review assignments, live port/list refresh and
  real job/lease/PC execution state, including tickets outside the loaded page.
  The shared progress reply follows question, stop and failure transitions.
- Additive web automation port activity only; native v1, auth, database schema
  and native UI are unchanged. No native binary or OTA release is claimed.


## 2026-10-26 · Assigned ticket ports and Slack conversation

- Web/Slack only: assigned person, PC, port and model stay visible. Approved
  isolated code work records scope and business-data advisories without another
  approval; exfiltration, credentials, execution boundaries, destructive work,
  dependency installation and concurrent-file conflicts retain their gates.
- Ticket-thread replies are durably captured before Slack acknowledgement and
  routed to the assigned port rather than the general chatbot. Question history
  follows the same port; progress updates reuse one reply.
- No native v1 payload, auth, schema, mobile screen or binary release changes.

## 2026-10-24 · Slack question card delivery

- Backend/Slack only: answer-waiting ticket cards expose one answer action so
  Slack accepts their action identifiers. Assignment, execution approval and
  customer reply approval retain their existing guards.
- No native v1 payload, auth, schema, mobile screen or binary release changes.

## 2026-10-22 · Short acknowledgement follow-ups

- Backend/Slack only: exact short acknowledgements on an already linked source
  thread append the literal reply without another AI request. Prior facts and
  the actual recommendation model are retained; no resolution or execution
  approval is inferred. Attachments, new facts and explicit reviews use AI.
- No schema, native v1 payload, auth, mobile screen or binary release changes.

## 2026-10-22 · Existing ticket status follow-ups

- Backend/Slack only: evidence-backed status clarifications update an existing
  ticket even when there is no new work. They never create duplicate tickets,
  launch development, approve scope changes or authorize completion notices.
- No schema, native v1 payload, auth, mobile screen or binary release changes.

## 2026-10-22 · Ticket analysis availability and scoped test accounts

- Web/Slack only: explicit analysis pause reasons, reset times, one daily
  operational Slack notice and bounded retry batches preserve captured messages.
- Deployment-only exact workspace/account exemptions apply to ticket analysis,
  retain metering and minute limits, and do not waive development security or
  approvals. Test usage is excluded from customer billing and daily quotas.
- No mobile v1 payload, auth, schema, native screen or binary release changes.

## 2026-10-22 · Slack approval assignment repair

- Backend/Slack only: unassigned approvals open the existing assignment modal,
  retain automatic port selection and require a fresh approval after saving.
- Validation errors show their specific safe message. No mobile v1 payload,
  schema, native screen or store release changes.

## 2026-10-22 · Problem correlation and future-only Slack intake

- Backend/Slack only: cross-thread issue links, burst batching, compact memory,
  incremental reply watches, scoped runner deltas and renewed scope approval.
- Additive local-agent report fields preserve older runner payloads; pending
  deltas prevent unverified completion. Frozen mobile v1 routes are unchanged.
- Migration 0075 adds only isolated ticket tables and indexes. No native screen,
  mobile binary, auth change, or OTA release is part of this update.

## 2026-10-22 · Slack-operated customer tickets and durable intake

- Web/Slack only: source-first, model-based recommendations classify bug fixes,
  improvements, features and guidance. Slack modals and queue controls share the
  same request revisions as OKRI. Guidance does not create a development job.
- Durable message receipts, history/reply reconciliation, retries, exclusion
  reasons and paginated request/collection views expose incomplete intake.
- New migration 0074 preserves existing request/outbox rows and foreign keys
  while allowing distinct issues per source event; historical SQL is unchanged.
- Frozen `/api/mobile/v1` payloads and semantics, native auth, native screens,
  store binaries and OTA behavior remain unchanged. No native parity claim.

## 2026-10-21 · Full-thread Slack Ticket forms and channel reads

- Ticket commands open a loading modal before paginating the complete source
  thread. One budgeted summary fills an editable title/description; repeated
  opens reuse the actor/workspace-scoped draft. Submit is still required and
  idempotent. Partial history failures cannot masquerade as complete summaries.
- Slack read methods use query arguments; mutating methods keep JSON POSTs.
  Channel membership remains required, without auto-joining unrelated channels.
- Slack-only change. Native v1 contracts, auth, database schema, native screens,
  historical migrations, store binaries and OTA behavior are unchanged.

## 2026-10-20 · Ticket ready-to-process status

- Tickets add the existing `todo` value as “처리 대기” and use it for new-item
  defaults across web, Slack forms and shared creation. Existing received/backlog,
  review, processing and closed records are preserved without a migration.
- Web list/create/detail and Slack forms use the same five Ticket state meanings.
  MCP documents the new allowed Ticket state. Other item workflows are unchanged.
- Native v1 intentionally excludes Tickets and their Tasks; its frozen enums,
  payloads and behavior are unchanged. No native screen, store binary or OTA.

## 2026-10-20 · Reliable Slack Ticket command entry

- Explicit creation commands post a durable, requester-bound form button in the
  source thread. Multiline form contents are captured at event receipt and read
  from a workspace/team/actor-scoped snapshot instead of another Slack history
  request. Legacy buttons retain their exact-source compatibility path.
- Added group-DM routing and consistent bot-mention normalization across duplicate
  message/app-mention deliveries. Creating an item still requires modal submit;
  permissions and request-id idempotency remain enforced.
- Slack-only delivery change; no native UI, mobile v1 payload, authentication,
  historical migration, store binary or OTA changes.

## 2026-10-19 · Slack thread work planning and approval continuity

- Slack AI keeps separate requested Projects/Tasks and dependencies across the
  thread, searches scoped container/OKR evidence, invalidates stale proposals
  after corrections, and continues requested child Tasks after approval.
- Saved receipts and per-request pending status survive partial failures. This
  is Slack-only orchestration; no native UI, auth, schema migration, mobile v1
  payload, store binary or OTA change is included.
- Follow-up execution requests also recover existing misplaced Tasks, search
  their actual parent/deadline, and relink the same record after parent approval
  rather than creating a duplicate. All orchestration remains inside Slack;
  installed native clients and mobile v1 are unchanged.

## 2026-10-16 · Multiline Slack creation commands

- Slack creation forms recognize multiline commands, retain pasted details from
  the exact source message, and route explicitly tagged commands to their forms.
- Slack-only correction. Native screens and `/api/mobile/v1` contracts are
  unchanged; no store binary or OTA update is required.

- 2026-10-12: Slack Daily reads the connected member's primary Google Calendar
  for the Daily date and timezone. Explicit title/time selections are stored as
  additive draft/submission snapshots and shown in Slack and the web team Daily.
  Calendar access remains account/workspace scoped; attendees and descriptions
  are not shared. Calendar picking is Slack-only in this release; native picker
  and display parity are deliberately deferred. Supported mobile v1 clients
  preserve saved snapshots when omitting the new fields. Frozen v1 payloads,
  task counts and authentication remain unchanged. No native release or OTA.

- 2026-10-08: Added a native notification inbox for new Project/Task assignments, unread state, item navigation, per-device push registration, immediate assignment alerts, and a configurable morning summary of overdue, due-today, and open assigned work. The server support is additive under `/api/mobile/v1/notifications*`; existing 1.0.0 payloads and business writes are unchanged. Android and iOS require the reviewed 1.1.0 store binary because notification permissions, FCM/APNs tokens, channels, and entitlements are native. Push delivery remains disabled until the protected Firebase/APNs and token-encryption secrets are configured; the in-app inbox remains usable independently. No OTA is used.

- 2026-09-30: Android moved from the deleted zero-install draft package
  `ai.okri.app` to `ai.okri.mobile` so the Yeniverse organization account can
  receive a new internal-test release immediately. The iOS bundle remains
  `ai.okri.app`; API, authentication, customer data and native feature behavior
  are unchanged. A new signed Android artifact and physical-device evidence are
  required before any public rollout.

- 2026-09-29: Corrected self-hosted HTTPS protocol recognition behind Traefik
  without relaxing billing or merchant-bridge origin/owner checks. Web error
  and information toasts now pair semantic foreground/background colors.
  Native v1 contracts and installed UI are unchanged; no native release.

- 2026-09-29: The user requested reuse of the existing mamuree merchant. Web
  checkout now supports a dedicated mamuree.com payment bridge with a fragment
  session token, encrypted staging, originating-owner confirmation, explicit
  immediate-charge consent and per-workspace unresolved-payment exclusion.
  Checkout can be restricted by PAYPLE_PILOT_USER_ID during live validation.
  Native v1 and the submitted iOS binary remain unchanged; no Apple IAP or
  Android Billing implementation is implied.

- 2026-09-29: Payple web checkout uses the public SDK client key, authenticated
  provider operations, quote checks and a durable payment-attempt ledger.
  This is web/server-only; native v1 and the submitted iOS binary are unchanged.
  Apple personal one-editor monthly products are draft-only, with unapproved
  prices and purchases disabled. StoreKit purchase/restore, server verification
  and entitlement enforcement are deferred to the next payment-enabled binary;
  see `docs/APPLE_SUBSCRIPTIONS.md`. No live payment or native billing is claimed.

- 2026-09-28: Default White actions now use charcoal instead of informational blue, with neutral backdrop/elevation colors. Web detail/settings drawers use the shared shadow role. Installed clients and API semantics are unchanged; future native builds inherit the shared action palette and still require their own device contrast evidence. No native release is claimed.

- 2026-09-28: Release readiness fixes nullable tester links, scheduler environment typing, self-hosted binary/metadata adapters and mismatched browser-test dependencies. TestFlight upload resolves the protected API key directory explicitly. These are shared infrastructure and release-tooling fixes; native screens and frozen v1 semantics are unchanged. Physical-device evidence and public release are still pending.

- 2026-09-28: iOS store-build tooling now installs CocoaPods dependencies after native project generation and verifies the Xcode workspace before archiving. This is build-only; native UI, API v1 and authentication semantics are unchanged. No signed build, physical-device evidence or App Store submission is claimed.

- 2026-09-28: Slack `@OKRI` creation now defaults an omitted Project DRI, Task assignee, or Routine assignee to the invoking linked workspace member while preserving an explicitly selected member. This is a web/server Slack integration behavior change; `/api/mobile/v1`, installed native UI and native assignment semantics are unchanged. No native release is claimed.

- 2026-09-28: OKRI adopts its own Notion-inspired document workspace: neutral navigation, restrained commands, compact work rows and unified reading/editing surfaces. Layout changes are web-only. The shared theme registry changes sidebar/separator/primary colors; a future native build will inherit those colors and requires its own device/contrast verification. Installed binaries, `/api/mobile/v1`, auth and saved data are unchanged; no native release is claimed.

- 2026-09-28: Product manuals and the read-only `read_manual` MCP tool are shared by Slack AI and web AI. Slack help bypasses AI, and how-to questions cannot create work or replace drafts. This is web/Slack/MCP-only; `/api/mobile/v1`, installed native UI, auth and storage semantics are unchanged. No native release is claimed.

- 2026-09-26: Removed web browser-install entry points and install manifest linking to avoid confusing the web shortcut with the native Android closed test. The Play Store tester link remains. This is web-only; `/api/mobile/v1` and native binaries are unchanged.

- 2026-09-26: Web typography now shares a 15px UI role for navigation and work titles, 14px supporting copy, and 16px document/input text. Hierarchy and item weights are consistent across working views. This is web-only; native typography requires its own reviewed binary and `/api/mobile/v1` is unchanged.

- 2026-09-26: Web Project board now uses spaced horizontal Kanban columns on desktop, a separated responsive toolbar, and vertical status sections on narrow screens. This is a web-only presentation change; `/api/mobile/v1`, native Project data, and installed-client UI are unchanged.

- 2026-09-26: Android closed-test recruitment, private tester status links, feedback collection, and the Slack morning aggregate are web/server-only. They do not change `/api/mobile/v1`, the installed client, or native release behavior.

- 2026-09-24: Web Daily work groups can now be expanded and collapsed, while Slack team summaries add a divider between completed and planned work. This is presentation-only: `/api/mobile/v1` payloads and native Daily behavior are unchanged, so no native release is required.

## 2026-09-23 — Slack 업무 양식과 매뉴얼 공유

- Web/Slack 전용: `!프로젝트`, `!루틴`, `!티켓`, `!테스크` 양식과 `@OKRI` 대화 진입을 분리하고, 워크스페이스 관리자가 최신 명령 매뉴얼을 Slack 채널에 공유할 수 있게 했다.
- Native UI 변경 없음: iOS/Android 앱의 화면과 배포 채널에는 변경이 없다.
- `/api/mobile/v1` 및 기존 모바일 소비자 fixture/semantics 변경 없음.

## 1.0.0 candidate (not publicly released)

- Shared: themes, five languages, authorized OKR/Project/Task/Routine data.
- Native: Today, Projects, hierarchy tree, detail/edit/create, personal Daily,
  read-only Gantt, workspace selection, settings, Google/Apple auth and deletion.
- Web-only for this first release: property/document editing, administration,
  integration configuration and billing. Existing web links remain available
  where appropriate; do not add payment steering without store-policy review.
- This policy change: native v1 transport, current-member mapping, release status,
  isolated preview and store-binary-only release lanes.
- Re-run physical iOS/Android validation. Previous APK predates these changes.
- Integrated web/Slack work status (916d46c): v1 preserves remote status and
  translates skip to the existing skipReason contract; selecting work can resume
  without discarding Tasks. Native office/remote controls are explicitly deferred
  to the next native UI release and are not claimed in this candidate.
- Native schema migration 0063 retains the frozen 0054 schema and runs after the
  web migrations that were already deployed before native authentication.
- Web Project images and rich work documents are additive server capabilities.
  Native v1 keeps plain descriptions and does not claim image/document editing;
  those editors require a later binary and dedicated upload/privacy validation.
- Web first-run goal coaching remains web-only. Native first sign-in creates the
  same empty personal workspace and exposes the core creation screens directly.
- Web invitation acceptance now completes first-run onboarding in the invited
  workspace instead of opening team creation. `/api/mobile/v1` and native first
  sign-in remain unchanged; this is a web-only invitation-flow correction.
- Windows local-agent setup, integration administration and PayPal/card billing
  remain web-only. Native v1 contains no purchase link, plan promotion or payment
  SDK, so store commerce declarations remain false.
- Store review readiness adds a public five-language account deletion flow,
  recent-auth deletion protection and actionable Apple/Google review alerts.
- AI Task placement policy is now enforced consistently by MCP, Slack and
  integration-token writes: select an active Project/Routine first, or use
  General only after an explicit choice or when no active candidate exists.
  Native `/api/mobile/v1` already requires an explicit Project/Routine for its
  creation flows and remains contract-compatible; no native UI change is claimed.
- Slack Daily now presents every assigned open Project, Task and Routine, keeps
  empty Projects available for inline Task creation, and accepts Project/Routine
  selections instead of silently reducing the list to Tasks. This is a Slack-only
  interaction correction with no `/api/mobile/v1` contract or native UI change.
- Self-hosted deployment support keeps the frozen `/api/mobile/v1` routes,
  native-session semantics and SQLite-compatible schema intact. This is an
  infrastructure migration only; no native UI or mobile release is claimed.
- Web adds the independent `Ticket > Task` intake structure, including search,
  recoverable trash and MCP lifecycle tools. The frozen native v1 adapter omits
  Ticket records and their child Tasks from bootstrap and Daily responses, so
  installed clients keep their Project/Routine/General model unchanged. Native
  Ticket UI is deferred to a later store release with new consumer fixtures.
- Web extends Ticket with a workspace-scoped client directory, repeatable client
  products, optional Ticket links, copy actions, MCP tools and a bearer-token
  push/upsert API. The frozen native v1 adapter still omits Ticket and client
  records entirely; native client-directory UI remains deferred with Ticket.
- Web adds the client directory's external-integration guide, purpose-scoped
  customer push keys and optional personal MCP keys. Key administration remains
  web-only; `/api/mobile/v1` exposes no token secret or integration-management
  route, so the frozen native client and its authentication semantics are unchanged.
- Slack channel-main `@OKRI` invocations retain their own message as the
  creation source even when Slack thread lookup is unavailable, while threaded
  invocations keep excluding the live command. This is a Slack-only conversation
  fix; `/api/mobile/v1` and native UI are unchanged.
- Slack MCP answers now convert escaped/CommonMark emphasis to Slack mrkdwn so
  headings render as bold text instead of literal asterisks. This is Slack-only;
  `/api/mobile/v1` and native UI are unchanged.
- Slack bot conversations invoked in a Huddle thread now include a bounded plain
  text copy of that Huddle's attached notes Canvas. Canvas reads use the encrypted,
  read-only Slack user token granted by the installing Owner/Admin because bot
  sharing alone does not guarantee Canvas body access. The token is not used for
  messages or other bot calls. This does not read audio or transcripts and does
  not change `/api/mobile/v1`, native contracts or native UI.
- Slack Huddle Canvas reads now recover from unresolved attached-file lookups by
  matching the exact Canvas in the channel list and downloading its authenticated,
  size-bounded Slack HTML export. Mentions inside a Canvas also carry the exact
  file ID and bounded Slack excerpt into the same conversation. This remains a
  Slack-only server fix; `/api/mobile/v1`, native contracts and native UI are unchanged.
- Slack Huddle Canvas recovery now uses Slack's documented `spaces` file filter,
  reports stale delegated permissions instead of a generic sharing error, and gives
  workspace administrators a read-only check against their most recent Slack request.
  This remains a Slack/web administration fix; `/api/mobile/v1`, native contracts
  and native UI are unchanged.
- The Sites fallback build now skips Node-only prerendering and lets the Cloudflare
  worker render requests with its real runtime bindings. Self-hosted and native
  builds are unchanged, and `/api/mobile/v1` keeps its frozen contract.
- Slack Daily team summaries now update their existing channel message when a
  member submits or revises after the initial summary. This is Slack-only;
  `/api/mobile/v1` and native UI are unchanged.
- New active workspace members now join the Slack team-Daily scope by default,
  including before their Slack account is linked; admins can explicitly exclude
  them while DM delivery remains limited to linked members. This is Slack/web
  administration only; `/api/mobile/v1` and native UI are unchanged.
- A new Slack member's first bot invocation now links automatically when their
  Slack email uniquely matches one active OKRI member, then continues the same
  request. Ambiguous or unavailable email falls back to a private one-time link.
  This is Slack-only; `/api/mobile/v1` and native UI are unchanged.
- The protected Sites-to-self-hosted transfer receiver and import unpacker are
  one-time infrastructure operations. They do not change `/api/mobile/v1`,
  native authentication, or any native UI.
- Web and shared authorization now normalize persisted workspace roles before
  rendering or permission checks. Unknown legacy roles fail closed as Viewer,
  while the recorded workspace owner is restored as Owner. This prevents the
  workspace switcher/settings crash without changing `/api/mobile/v1` response
  shapes or adding a native UI claim.
- Slack Daily now keeps up to 23 assigned open items on one safe modal page and
  exposes separate authoritative candidate, draft-selection and latest-shared
  counts to the Slack MCP agent. This corrects Slack visibility and diagnosis;
  `/api/mobile/v1`, native contracts and native UI are unchanged.

- Slack Daily work rows now use a single-choice select with a clear reset option.
  Individual Tasks can be archived on submit through the existing recoverable
  Trash transaction; completion-only and archive-only submissions are supported.
  This is Slack-only UI/interaction behavior. Native `/api/mobile/v1` and installed
  client contracts are unchanged; no native release is required.

- iOS release signing now uses an approved, encrypted Apple Distribution identity
  and an app-specific App Store profile in an ephemeral CI keychain. Distribution
  export is manual; the existing Developer-role upload key is not promoted to
  Admin. This is release infrastructure only, not a native feature or a claim of
  physical-device validation, TestFlight availability, or public release.

For every later product request, record web implementation and one explicit native
disposition: shared next bundle, native implemented, web-only with rationale, or
deferred with a target store release. The candidate report is input to this review,
not evidence that a web feature magically exists in React Native.

## 2026-09-29 · Slack daily radio choices and daily plan tiers

- Shared API: additive optional `mustDoWorkIds` on daily drafts/submissions; omitted legacy writes preserve classifications of remaining selections. Nullable additive columns retain historical unclassified snapshots.
- Slack-only UI: Task radio choices, Project headings/add-Task actions, must-do versus if-time personal/team summaries. Independent Routine behavior stays supported.
- Web read surface: the existing submitted summary shows the same tiers; the web editor is unchanged and filters deselected keys before saving.
- Native deliberately deferred: no new native editor or store binary. Frozen `/api/mobile/v1` shapes/semantics remain unchanged; no OTA.
- Verification: mobile compatibility suite 113/113; normal self-hosted build and TypeScript pass; daily regression 102/102; one-worker browser suite 3/3 (1440, 390, 320px; five languages, white/dark, 200% text and actual fonts). Full root suite: pretest 115/115 and main 519/528; the same nine stale Sites/worker-test failures reproduce unchanged on clean production base `f3e302a`. No production test records or integration messages.

## 2026-10-10 · Slack MCP multi-work batching

- Slack MCP conversations batch multi-Task creation and recover internally when
  a model proposes too many tool calls instead of asking the member to split or
  repeat the request.
- This is Slack agent orchestration only. `/api/mobile/v1` fixtures, semantics,
  and native screens remain unchanged; no native release is required.

## 2026-10-16 · Objective editing and Project organization

- Web: Objective editing can move any linked Project, send it with its Tasks to
  Trash, or convert it to a Routine. Tasks follow automatically; conversion keeps
  Task IDs/assignments and copies the document while retaining the original
  Project in Trash. Concurrent edits keep the draft and offer an explicit
  overwrite against the latest revision. Editor fields share aligned controls.
- Web Project/Task links from OKR open beside the retained OKR canvas on wide
  screens. Project, Task and Routine property edits use explicit Save changes;
  Routine edit/delete actions are visible on each custom Routine. Unassigned
  Projects/Tasks display their recorded creator without assigning them work.
- Shared permissions: active workspace Owners/Admins may delete any workspace
  Project/Task/Ticket; ordinary members keep creator/accountable permissions.
  Existing workspace-wide completion remains available to administrators. Viewer
  and cross-workspace boundaries, and personal Daily ownership, are unchanged.
- Shared data: the existing Project/Task/Routine relationships and frozen native
  v1 payloads remain compatible. Native reads see the resulting organization.
- Native editor parity is deferred to the next native UI release; no binary or
  OTA update is claimed by this web editor change.

## 2026-10-22 Slack ticket automation

Web-only: workspace-scoped customer intake, product specifications and multiple repositories, PC-grouped personal execution ports, priority/prerequisite coordination, isolated local development and completion-message approval. Priority is mirrored to existing Ticket/Task fields. Deployment confirmation records an operator-verified Git commit; no automatic deployment is claimed. Mobile v1 endpoints, fixtures and native business semantics are unchanged. Native UI parity is deferred; installed clients retain their existing Ticket and Task views. The additive 0073 tables remain on code rollback. No store release or physical-device validation is claimed.

## 2026-10-23 Streamlined Slack ticket actions

Web/server and Slack only: compact customer/requester/requirement/category summaries, one reviewed development-start action with atomic ticket/assignee/job creation, direct approved guidance replies without execution ports, and in-place recommendation updates. Existing v1 endpoints and native ticket/task fields retain their semantics. Native UI parity remains deferred; no native binary, OTA or device verification is claimed.

## 2026-10-23 Slack speaker and request intent

Server and Slack only: trusted active workspace/Slack member links distinguish team replies and coordination from new product requests. Per-message intent and verbatim evidence are validated and audited before recommendations; genuine staff reports, unlinked speakers and customer requests in mixed conversations remain eligible. Customer authors take requester precedence in staff-rooted threads. Existing native v1 fields and semantics are unchanged; native UI parity remains deferred, with no binary or OTA release claimed.

## 2026-10-24 Clear ticket approvals

Web/server and Slack only: direct reviewed development and caution approvals, recorded actor and exact validation scope, immediate processing feedback, current/next-step presentation and automatic web progress updates. Assignee/port changes and advanced controls remain available through disclosures. Customer replies still require exact-text approval; hard security blocks and snapshot/source/device/model boundaries remain enforced. Native v1 schemas and enum meanings are unchanged; native UI parity remains deferred, with no binary or OTA release claimed.


## 2026-10-28 Ticket port snapshot and image inputs

Server, Slack and local runner only: Windows long paths remain readable across persistent conversation turns; safe Git stage/reason diagnostics replace opaque failures. Source screenshots are verified and delivered transiently only to the leased authorized runner, with explicit omission metadata and image capability negotiation. System auto-assignment is audited separately from human action. Native v1 fields, authentication and business semantics are unchanged; native UI parity remains deferred, with no binary, OTA or device verification claimed.

- 2026-11-17: Project 완료 쌓기의 목표 설정과 온보딩 간격/단일 저장 버튼은 web-only입니다. 기존 native v1 Task 완료·취소는 변경 없이 작동하며, 웹에서 명시적으로 설정한 Project의 진행률은 서버에서 집계됩니다. 네이티브 목표 설정 UI는 후속 바이너리로 연기합니다. frozen fixtures 및 기존 enum/페이로드는 그대로 유지합니다.

- 2026-11-17 correction: Retired the mistaken Task-count tracking mode in an appended migration. Tasks never affect Project/KR contribution metrics. Project contribution settings and the actual-amount completion review are web-only. Existing native v1 Project completion and reopening retain their payload and status semantics; explicitly configured Projects use their saved default amount and reopening reverses the applied actual. A native override/review UI is deferred to a later store binary; no native UI or store release is claimed. Historical migrations and frozen fixtures are unchanged.

- 2026-11-17 KR data sources and history: KR API/Project source settings, bulk Project defaults, the main KR graph and historical reads are web-only. Native v1 payloads, authentication and Task semantics are unchanged. Existing native Project completion credits its configured default only when Project mode is active; reopening reverses the applied credit. The additive observation store records server-side API polls and contribution changes from every supported client. Native source settings, overrides and graph UI are deferred to a future store binary; no native UI or store availability is claimed. Historical migrations remain immutable.

- 2026-11-18: KR trend presentation is web-only: the existing OKR disclosure row contains a compact observed sparkline and signal, with details below the expanded KR. The standalone metric banner is removed. Native UI is deferred; no mobile v1 API, authentication, database, completion accounting or store binary changes are included.

- 2026-11-18: External MCP adds list_data_connections, upsert_data_connection and sync_data_connection for existing KR/Project API measurement. Saved connections reuse IDs and KR source changes preserve Project contributions. This uses the existing web measurement services and history; no database migration, native v1 payload/auth change, native configuration UI or store release is included. Slack AI does not expose these tools.

- 2026-11-18: Date-based Project KR contributions add explicit one-off/business-day/daily estimated savings, operating dates, pause periods and a workspace timezone/holiday calendar. Web and external MCP configure these settings. Server jobs accrue closed local days independently of Project/Task completion, with deterministic dated records and estimate labels. Existing completion-only settings remain unchanged until explicitly configured; native v1 payloads/auth and frozen fixtures are preserved. Supported native clients see shared KR progress, while schedule/calendar editors and estimate/history UI are deferred to a future store binary. No native release is claimed. Migration 0080 is additive and preserves prior accounting, source isolation and backups.

## 2026-11-18 — Daily reporting with leader approval

Web-only settings and additive external MCP tools persist scope, timing, safe conditions and prose instructions. Signed Slack DM approval publishes the immutable exact report into per-day channel threads. Personal reminders and frozen native v1 submissions remain compatible; native settings/preview UI is deferred. Structured automatic drafts use Project → Task · assignee; custom prose is read by the MCP author. No native release or live Slack QA send is claimed.

- 2026-11-18: Shared workspace invite links add external MCP read/create tools and explicit web join acceptance with editor seat enforcement. Default role is Member; read never creates, extends or emails. Existing email invitations and frozen mobile v1/auth are unchanged. Native link acceptance and management UI are deferred; no store release is claimed. Full DB backups retain link credentials while business-data restore does not resurrect them.

- 2026-11-20: Effective-dated KR rules, recurring Project performance, correction history and period charts share a web/external MCP aggregation service. Existing Project settings retain legacy behavior until a new rule applies. Migration 0084 adds storage and workspace backup support. Frozen mobile v1 keeps its existing item progress and completion behavior. Canonical period results and rule editors are deferred on native. No native release is included.

- 2026-11-23: KR rules, dated/throughput inputs, Project operations and reconciliation share the web and MCP calculation. Server rollup persists closed occurrences. Migration 0085 is additive. Existing native v1 schemas and completion behavior are preserved. New configuration, ledger, operations and reconciliation surfaces are web/MCP only. Native UI parity is deferred.

- 2026-11-24: KR display increments and MCP display strings are web/shared-server presentation features. Frozen mobile v1 payloads, raw measurements and scheduled accrual are unchanged. Native presentation parity is deferred.

- 2026-11-25: Period comparisons use shared web and MCP calculation. Mobile v1 payloads remain unchanged. Native comparison chips are deferred.

- 2026-11-27: Gantt timeline navigation and presentation are web-only. Native Gantt presentation parity is deferred. Frozen mobile v1 APIs and scheduling semantics are unchanged.

- 2026-11-30: Priority then due date is the default order for web Project and Task lists, My Work, OKR execution rows and Gantt. User-selected sort remains available. Native UI ordering is deferred; native v1 API and data remain unchanged.

- 2026-12-02: Shared web/MCP metric ledger adds source provenance, estimate/status filters, exclusion reasons, separate forecast snapshots and configured recurring forecasts. Legacy schedule MCP routes versioned KRs through the same performance service. Native v1 payloads remain unchanged; native ledger/forecast editors are deferred. No native store release is claimed.

### 2026-12-23 · Web only — free start and meeting walkthrough

Public meeting example, free sign-in wording, resumable setup shortcuts, account context in AI connections and operator activation counts are web-only. No change to Free entitlements, native navigation, mobile v1, auth or storage. Native activity is excluded from the web funnel.

### 2026-12-24 · Web only — Google Tasks, Calendar schedules and Slack mentions

Google external sync separates OKRI Tasks into Google Tasks and time-bound schedules into Google Calendar events. Slack conversations resolve explicit member mentions to linked OKRI members. Configuration, MCP and Slack confirmation stay web/integration surfaces. Frozen mobile v1 fixtures and native Task semantics are unchanged, and no native UI parity is claimed.
