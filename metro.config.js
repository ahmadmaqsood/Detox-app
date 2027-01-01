// Learn more: https://docs.expo.dev/guides/customizing-metro
// Required for expo-sqlite on web (wa-sqlite.wasm): https://docs.expo.dev/versions/latest/sdk/sqlite/#web-setup
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

config.resolver.assetExts.push("wasm");

// Metro must watch these packages so it can SHA-1 source files resolved via "react-native" entry
// (e.g. react-native-worklets/src/...). Without this, bundling can fail with "Failed to get the SHA-1".
const extraWatchFolders = [
  "react-native-worklets",
  "react-native-reanimated",
].map((name) => path.resolve(projectRoot, "node_modules", name));
config.watchFolders = [...(config.watchFolders ?? []), ...extraWatchFolders];

// Send the app's "expo-haptics" imports through lib/haptics.ts, which applies the Vibration setting.
const hapticsWrapper = path.resolve(projectRoot, "lib/haptics.ts");
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolveRequest ?? context.resolveRequest;
  const origin = context.originModulePath;
  if (
    moduleName === "expo-haptics" &&
    origin !== hapticsWrapper &&
    !origin.includes(`${path.sep}node_modules${path.sep}`)
  ) {
    return { type: "sourceFile", filePath: hapticsWrapper };
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
