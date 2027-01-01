/** A meal photo for the AI reader: small, in memory only, and never without the user's yes. */

import { requireOptionalNativeModule } from "expo";
import { Alert, Linking } from "react-native";

import { allowMealPhotos, getHealthProfile } from "./healthStorage";

const WIDTH = 1024; // enough to recognise food, small enough for mobile data

const ask = (title: string, body: string, yes: string) =>
  new Promise<boolean>((resolve) =>
    Alert.alert(
      title,
      body,
      [
        { text: "Not now", style: "cancel", onPress: () => resolve(false) },
        { text: yes, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );

/** Resolves with a base64 JPEG, or null when the user changed their mind. */
export async function getMealPhoto(from: "camera" | "gallery"): Promise<string | null> {
  if (!requireOptionalNativeModule("ExponentImagePicker")) {
    Alert.alert("Update the app", "Meal photos need the newest version. You can type your meal.");
    return null;
  }
  if (!(await getHealthProfile())?.aiPhotoConsentGiven) {
    const yes = await ask(
      "Read meals from photos?",
      "The photo goes to our AI service to find the food. It is not saved to your account.",
      "Allow",
    );
    if (!yes) return null;
    await allowMealPhotos();
  }

  const Picker = await import("expo-image-picker");
  if (from === "camera") {
    const { granted, canAskAgain } = await Picker.requestCameraPermissionsAsync();
    if (!granted) {
      if (!canAskAgain && (await ask("Camera is off", "Allow the camera in settings.", "Open settings"))) {
        await Linking.openSettings();
      }
      return null;
    }
  }
  const options = { mediaTypes: ["images" as const], quality: 0.8 };
  const picked =
    from === "camera"
      ? await Picker.launchCameraAsync(options)
      : await Picker.launchImageLibraryAsync(options);
  const photo = picked.canceled ? null : picked.assets[0];
  if (!photo) return null;

  const { ImageManipulator, SaveFormat } = await import("expo-image-manipulator");
  const context = ImageManipulator.manipulate(photo.uri);
  if (photo.width > WIDTH) context.resize({ width: WIDTH });
  const image = await context.renderAsync();
  const { base64 } = await image.saveAsync({ base64: true, compress: 0.6, format: SaveFormat.JPEG });
  return base64 ?? null;
}
