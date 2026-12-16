import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { colors, spacing, typography } from "@/design-system/tokens";

import { MemberAvatar } from "./member-avatar";
import { NameBanner } from "./name-banner";
import { RemoveMemberSheet } from "./remove-member-sheet";
import type { WorkspaceMember } from "./schemas";
import { useRemoveMember } from "./useWorkspaceInvites";
import { saveFailureKey } from "./workspace-edit";

type Props = {
  workspaceId: string;
  members: WorkspaceMember[];
  /** When `members` last came from the server. */
  refreshedAt: number;
  currentUserId: string | null;
  actorRole: "owner" | "admin" | "member" | null;
  loading?: boolean;
};

/** MVP: no role UI - only owner/admin may remove other non-owner members. */
function canRemoveMember(
  actorRole: Props["actorRole"],
  member: WorkspaceMember,
  currentUserId: string | null,
): boolean {
  if (!actorRole || actorRole === "member") return false;
  if (member.userId === currentUserId) return false;
  if (member.role === "owner") return false;
  if (actorRole === "admin" && member.role !== "member") return false;
  return true;
}

export function WorkspaceMembersList({
  workspaceId,
  members,
  refreshedAt,
  currentUserId,
  actorRole,
  loading,
}: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const removeMutation = useRemoveMember(workspaceId);

  const [removeTarget, setRemoveTarget] = useState<WorkspaceMember | null>(
    null,
  );
  const [removeError, setRemoveError] = useState<string | null>(null);
  const openRemove = (member: WorkspaceMember) => {
    setRemoveError(null);
    setRemoveTarget(member);
  };
  const me = members.find((member) => member.userId === currentUserId);
  const askForName = members.length > 1 && me?.hasName === false;

  return (
    <View style={{ marginTop: spacing[6] }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: spacing[3],
        }}
      >
        <Text style={{ ...typography.headline, color: theme.text }}>
          {t("workspace.accessTitle")}
        </Text>
        <Text style={{ ...typography.caption, color: theme.textMuted }}>
          {t("workspace.peopleCount", { count: members.length })}
        </Text>
      </View>

      {!loading ? <NameBanner visible={askForName} /> : null}

      {loading ? (
        <ActivityIndicator
          color={theme.primary}
          style={{ marginTop: spacing[4] }}
        />
      ) : (
        <View style={{ gap: spacing[1] }}>
          {members.map((member) => {
            const isYou = member.userId === currentUserId;
            const name = isYou
              ? `${member.displayName} ${t("workspace.youSuffix")}`
              : member.displayName;
            const showRemove = canRemoveMember(
              actorRole,
              member,
              currentUserId,
            );

            return (
              <View
                key={member.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing[3],
                  paddingVertical: spacing[3],
                }}
              >
                <MemberAvatar
                  userId={member.userId}
                  name={member.displayName}
                  photoUrl={member.photoUrl}
                  refreshedAt={refreshedAt}
                />

                <Text
                  numberOfLines={1}
                  style={{
                    ...typography.label,
                    color: theme.text,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {name}
                </Text>

                {showRemove ? (
                  <Pressable
                    hitSlop={10}
                    onPress={() => openRemove(member)}
                    accessibilityRole="button"
                    accessibilityLabel={t("workspace.removeMember")}
                    style={{
                      width: 28,
                      height: 28,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 18,
                        lineHeight: 20,
                        color: theme.textMuted,
                        fontWeight: "600",
                      }}
                    >
                      ⋯
                    </Text>
                  </Pressable>
                ) : (
                  <View style={{ width: 28 }} />
                )}
              </View>
            );
          })}
        </View>
      )}

      <RemoveMemberSheet
        key={removeTarget?.id ?? "remove-member-closed"}
        visible={removeTarget != null}
        name={removeTarget?.displayName ?? ""}
        busy={removeMutation.isPending}
        error={removeError}
        onCancel={() => {
          if (removeMutation.isPending) return;
          setRemoveTarget(null);
        }}
        onConfirm={() => {
          if (!removeTarget) return;
          const userId = removeTarget.userId;
          setRemoveError(null);
          removeMutation.mutate(userId, {
            onSuccess: () => setRemoveTarget(null),
            onError: (error) =>
              setRemoveError(t(saveFailureKey(error, "removeMember"))),
          });
        }}
      />
    </View>
  );
}
