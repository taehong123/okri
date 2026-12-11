import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import xcode from "xcode";
import { iosExportOptions } from "./ios-export-options.mjs";

const mobileRoot = fileURLToPath(new URL("../", import.meta.url));
// Validate before writing settings. The signed profile/certificate are checked in CI.
iosExportOptions(process.env.APPLE_TEAM_ID, process.env.OKRI_IOS_PROFILE_UUID);
const projectPath = path.join(mobileRoot, "ios", "OKRI.xcodeproj", "project.pbxproj");
const project = xcode.project(projectPath);
project.parseSync();
let configured = 0;
for (const configuration of Object.values(project.pbxXCBuildConfigurationSection())) {
  const settings = configuration?.buildSettings;
  if (!settings || String(settings.PRODUCT_BUNDLE_IDENTIFIER).replaceAll('"', "") !== "ai.okri.app") continue;
  settings.DEVELOPMENT_TEAM = process.env.APPLE_TEAM_ID;
  settings.CODE_SIGN_STYLE = "Manual";
  settings.CODE_SIGN_IDENTITY = '"Apple Distribution"';
  settings.PROVISIONING_PROFILE_SPECIFIER = '"' + process.env.OKRI_IOS_PROFILE_UUID + '"';
  configured++;
}
if (configured === 0) throw new Error("No OKRI application signing configurations were found");
const original = readFileSync(projectPath, "utf8");
const updated = project.writeSync();
if (updated !== original) writeFileSync(projectPath, updated, "utf8");
console.log("OKRI app signing uses the verified distribution profile; dependency targets are unchanged.");
