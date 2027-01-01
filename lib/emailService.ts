import { Alert, Linking } from "react-native";

export const ADMIN_EMAIL = process.env.EXPO_PUBLIC_ADMIN_EMAIL ?? "webdeveloper6383@gmail.com";

/**
 * Opens the native mail client addressed to the admin to request account reactivation.
 */
export async function openAdminReactivationEmail(
  userEmail: string,
  firstName?: string,
  uid?: string,
): Promise<boolean> {
  const subject = encodeURIComponent(`Account Reactivation Request - ${userEmail}`);
  const body = encodeURIComponent(
    `Hello Administrator,\n\nI am requesting to reactivate my account.\n\nUser Details:\n- Name: ${firstName || "User"
    }\n- Email: ${userEmail}\n- User ID: ${uid || "N/A"
    }\n\nMy account was previously marked as deleted/inactive. Please review and restore my account status (set isDeleted to false and isActive to true).\n\nThank you!`
  );
  const mailtoUrl = `mailto:${ADMIN_EMAIL}?subject=${subject}&body=${body}`;

  try {
    const canOpen = await Linking.canOpenURL(mailtoUrl);
    if (canOpen) {
      await Linking.openURL(mailtoUrl);
      return true;
    }
  } catch (err) {
    console.warn("Could not open mail client:", err);
  }
  return false;
}

/** Shown when someone logs in to a deactivated account. They stay logged out. */
export function showDeactivatedAccountAlert(
  account: { email: string; firstName?: string; uid?: string },
  onContact?: () => Promise<void>,
): void {
  Alert.alert(
    "Account deactivated",
    `Your account is deactivated, so you can't log in. To activate it again, contact us by email at ${ADMIN_EMAIL}.`,
    [
      { text: "Close", style: "cancel" },
      {
        text: "Email us",
        onPress: async () => {
          // First, because opening the email app pauses this one. Never holds the email up for long.
          await Promise.race([
            onContact?.(),
            new Promise<void>((resolve) => setTimeout(resolve, 10000)),
          ]);
          const opened = await openAdminReactivationEmail(
            account.email,
            account.firstName,
            account.uid,
          );
          if (!opened) {
            Alert.alert(
              "No email app found",
              `Please write to ${ADMIN_EMAIL} from the email you signed up with.`,
            );
          }
        },
      },
    ],
  );
}
