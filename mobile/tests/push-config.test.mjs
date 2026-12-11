import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test("generated native entitlements match the binary's explicit push mode", () => {
  const cwd = fileURLToPath(new URL("../", import.meta.url));
  for (const enabled of [false, true]) {
    const config = JSON.parse(execFileSync(process.execPath, ["node_modules/expo/bin/cli", "config", "--type", "introspect", "--json"], {
      cwd, encoding: "utf8", maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, CI: "1", EXPO_OFFLINE: "1", OKRI_REMOTE_PUSH_ENABLED: String(enabled) },
    }));
    const entitlements = config._internal.modResults.ios.entitlements;
    assert.equal(config.extra.remotePushEnabled, enabled);
    assert.equal(entitlements["aps-environment"], enabled ? "production" : undefined);
    assert.deepEqual(entitlements["com.apple.developer.applesignin"], ["Default"]);
    if (!enabled) assert.equal(config.android.googleServicesFile, undefined);
  }
});
