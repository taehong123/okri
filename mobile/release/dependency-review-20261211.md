# Native dependency review 2026-12-11

Compatible npm audit fixes applied without --force; Expo remains on SDK 57.
Audit result: 0 critical, 0 high, 7 moderate dependency findings.

- css-what / css-select / react-native-svg / lucide-react-native: selector parser advisories. Native screens use bundled icon components and a locally generated SVG Path. No SvgXml, SvgCss or remote SVG/CSS parsing is used by these screens. This reduces the reachable surface; it is not a claim that the dependency is patched.
- minimatch / @expo/fingerprint / expo: glob matching advisories in build fingerprinting of trusted checked-out source, not a network request parser. npm recommends an incompatible SDK 52 downgrade; do not apply --force. Track an upstream compatible fix and review again before promotion.

No blanket vulnerability-free or physical-device dependency review is asserted.

- @expo/fingerprint: moderate
- css-select: moderate
- css-what: moderate
- expo: moderate
- lucide-react-native: moderate
- minimatch: moderate
- react-native-svg: moderate
