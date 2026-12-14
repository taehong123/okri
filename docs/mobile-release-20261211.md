# OKRI 1.2.0 store build receipts

These are observed build and internal-testing results, not public-store availability
or physical-device evidence. Dates below are 2026-12-11 in Asia/Seoul.

## iOS

- Version/build: 1.2.0 (3), bundle `ai.okri.app`.
- Source: `ce03f28f26acd5010587350bcd4010a0fae9b2d3`, committed main.
- Executable-source digest: `74782547caf1d888b9e16dd30f3aa61979dc152ed58be9277b6874ee91c90100`.
- Signed IPA SHA-256: `3f112362244e7188a1925b15b0e54aa4e572b6d21b3c5a1bfd677588e8144c1e`.
- [Signed build and upload run](https://github.com/taehong123/okri/actions/runs/48694998457)
  completed successfully. Xcode archive/export succeeded; Apple accepted the exact
  IPA at 15:09 KST. Delivery/build ID: `1dca4d6d-4db5-4684-b46d-71266005e76f`.
- App Store Connect API subsequently returned `VALID` for build 3, version 1.2.0.
- Existing `OKRI Internal` group lists build 3; `internalBuildState=IN_BETA_TESTING`
  verified at 15:18 KST. Automatic tester notifications were disabled before linking
  this build. No tester membership or external group was changed.
- App Store version draft `06967e47-5fbc-4ef4-b47b-81c12950e5bc` is version 1.2.0,
  linked to build 3, `PREPARE_FOR_SUBMISSION`, release type `MANUAL`. Korean release
  notes were saved; the previous description and listing content were retained.
- Archive inspection matched bundle ID, version/build, manifest hash, Apple sign-in
  entitlement and distribution-only signing metadata. Remote push is disabled and
  the app has no APNs entitlement; its in-app notification inbox remains available.
- Apple warning 90725 concerns the iOS 27 SDK requirement starting April 2027.
  The current upload was accepted; this warning is not reported as an upload error.

## Android

- Version/build: 1.2.0 (6), package `ai.okri.mobile`, min SDK 24, target SDK 36.
- Source commit and executable-source digest match the signed iOS build above.
- Signed AAB SHA-256: `abef2d86902d78ac91f733b242b4693f8d689ccf162e4a809691b63fa45c56f1`.
- Local Gradle release build succeeded at 15:38 KST, with all four existing ABIs:
  arm64-v8a, armeabi-v7a, x86 and x86_64. No ABI was removed to shorten the build.
  A task-local Gradle init script moved CMake's intermediate directory outside the
  generated app directory to stay within Windows path limits; app source and
  compile options were retained.
- Bundletool 1.18.3 validation passed. The packaged manifest matches the version,
  package, SDK and release flags; bundled app configuration disables remote push.
- `jarsigner -verify` returned `jar verified`; the stable upload certificate SHA-256
  is `96:9D:0C:8B:7D:05:D1:87:4D:4F:15:E1:99:97:3F:49:0B:C1:13:5A:1E:0C:BF:C9:C9:1C:82:50:62:34:6C:D7`.
  The verification reported upload-key self-signed-chain/timestamp warnings.
  Play subsequently accepted the exact AAB; no signing reset was needed.
- Play Console accepted version code 6 with no blocking errors. Its one warning
  requests an optional R8/ProGuard deobfuscation file; this build retains the existing
  unobfuscated release configuration. Native debug symbols are attached.
- At 15:42 KST, the internal track showed `Latest release: 1.2.0 (6)` and
  `내부 테스터에게 제공됨`. Release 2, track `4701545230583586399`.
  The existing selected tester list was retained. No account/list membership changed.
- Console reported zero newly unsupported devices across every listed form factor.
  Public production was not promoted.
- [Internal-test opt-in](https://play.google.com/apps/internaltest/4701545230583586399)
  is for the existing authorized testers; store propagation may take time.

## Build repairs and validation

- [Native update](https://github.com/taehong123/okri/pull/40) and
  [signing/push repair](https://github.com/taehong123/okri/pull/41) passed their CI.
  The repaired candidate passed 120 mobile contract checks, native/root type checks,
  13 native unit checks, all 10 one-worker mocked browser scenarios, both native JS
  exports and the normal server build. Earlier full-suite legacy failures remain
  recorded in `mobile/release/validation-20261211.md`.
- [Android cache repair](https://github.com/taehong123/okri/pull/42) passed CI and
  changes only the Gradle cache dependency path. The executable-source digest is
  unchanged from the signed iOS build.
- GitHub environment protection was bypassed only for the explicitly approved
  executions. Permanent reviewer, self-review and branch rules were preserved.
- Public store releases remain 1.0.0 at the time of the initial live-store check.
  No public 1.2.0 release or source-bound physical-device verification is claimed.
  Public promotion follows `docs/MOBILE_RELEASE_POLICY.md`; no device receipt was
  fabricated or substituted with a browser preview.
