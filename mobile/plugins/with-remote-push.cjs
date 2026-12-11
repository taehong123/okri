const { withEntitlementsPlist } = require("expo/config-plugins");
const withNotifications = require("expo-notifications/app.plugin.js").default;

module.exports = (config, { enabled }) => {
  // Register the plugin explicitly so Expo's legacy auto-plugin cannot re-add APNs.
  // Expo executes later-registered mods first; run this final entitlement decision last.
  config = withEntitlementsPlist(config, result => {
    if (enabled) result.modResults["aps-environment"] = "production";
    else delete result.modResults["aps-environment"];
    return result;
  });
  return withNotifications(config, {
    icon: "./assets/notification-icon.png", color: "#525252", defaultChannel: "work-updates",
    mode: "production", enableBackgroundRemoteNotifications: false,
  });
};
