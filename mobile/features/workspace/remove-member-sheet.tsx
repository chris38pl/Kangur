import { useTranslation } from "react-i18next";

import { FeedbackSheet } from "@/components/feedback-sheet";
import { useBrandAssets } from "@/hooks/useBrandAssets";

type Props = {
  visible: boolean;
  name: string;
  busy?: boolean;
  /** Why the last attempt failed; replaces the question until the next try. */
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

/**
 * Confirm sheet when removing a workspace member (MVP: no role UI).
 */
export function RemoveMemberSheet({
  visible,
  name,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: Props) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();

  return (
    <FeedbackSheet
      visible={visible}
      image={brandAssets.deleteList}
      title={t("workspace.removeMemberTitle")}
      body={error ?? t("workspace.removeMemberBody", { name })}
      primaryLabel={t("workspace.removeMember")}
      onPrimary={onConfirm}
      secondaryLabel={t("workspace.cancel")}
      onSecondary={onCancel}
      primaryDestructive
      busy={busy}
      imageWidth={200}
      imageHeight={200}
    />
  );
}
