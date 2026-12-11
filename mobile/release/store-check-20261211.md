# Store check 2026-12-11

- Android: yeniverse organization, ai.okri.mobile, app 4972556892580344631.
  Play Console latest versions/bundles shows 1.0.0 (4), production fully released,
  178/178 countries, last update 2026-10-08 01:47 KST. Latest uploaded bundle is 4.
  No unpublished changes were present. Public listing metadata still reported
  September 30; Console release availability is the stronger release-status signal.
- iOS: public Apple lookup for app 6816806566 / ai.okri.app returns 1.0.0,
  currentVersionReleaseDate 2026-09-30T10:11:49Z. App Store Connect requires sign-in;
  no claim about its current TestFlight build inventory or App Review status.
- Candidate: 1.2.0, Android build 6 and iOS build 3. These are candidate numbers;
  successful upload must be verified, and build-number collisions must fail rather
  than overwrite an existing binary. CI previously uploaded iOS 1.1.0 (2).
- Public promotion requires current source-bound physical evidence. None is
  asserted by browser tests, JS exports, CI builds or this observation.
- iOS run 48688273922 failed at profile creation (Developer Portal HTTP 403) before
  compilation or upload. The approved local profile is valid until 2027-09-28,
  includes Sign in with Apple, and has no APNs entitlement. The repaired candidate
  uses manual signing and an explicit inbox-only build option. This is not an
  upload or public-release receipt. The stable Android upload identity was
  preserved when its keystore password was rotated and CI secrets were configured.

Console: https://play.google.com/console/u/0/developers/7134332095066078290/app/4972556892580344631/test-and-release
Apple lookup: https://itunes.apple.com/lookup?id=6816806566&country=kr
