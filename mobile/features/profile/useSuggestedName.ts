import { useUser } from "@clerk/clerk-expo";
import { useTranslation } from "react-i18next";

import { nameSourceOf, suggestedName } from "./display-name";

/**
 * The name to fill in the field, from the account this phone signed in with, and the line
 * that says so ("Wpisane z konta Google. Możesz zmienić."). Null when the account has none.
 */
export function useSuggestedName(): { name: string | null; hint: string | null } {
  const { t } = useTranslation();
  const { user } = useUser();
  const name = suggestedName(user);
  if (!name) return { name: null, hint: null };
  const source = nameSourceOf((user?.externalAccounts ?? []).map((account) => account.provider));
  const hint =
    source === "google"
      ? t("name.fromGoogle")
      : source === "apple"
        ? t("name.fromApple")
        : t("name.fromAccount");
  return { name, hint };
}
