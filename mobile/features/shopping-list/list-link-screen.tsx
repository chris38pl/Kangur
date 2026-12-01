import { useAuth } from "@clerk/clerk-expo";
import { unpackListLink } from "@shared/list-link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { colors, radius, spacing, typography } from "@/design-system/tokens";
import { createListFromLink } from "@/features/shopping-list/api";
import { useActiveWorkspace } from "@/features/workspace/useActiveWorkspace";
import { useWorkspaces } from "@/features/workspace/useWorkspaces";
import { Analytics } from "@/lib/analytics";
import { oncePerUser } from "@/lib/analytics/once";
import {
  clearPendingListLink,
  listLinkFromParam,
  rememberListLinkForSignIn,
} from "@/lib/list-link/list-link-route";
import { goRoot, replaceDetails } from "@/lib/navigation";

/** Product names shown before "Add": enough to recognise the list. */
const PREVIEW_NAMES = 5;

/**
 * "Otwórz w Kangurze" on a getkangur.com tool. Nothing is created until the person sees the
 * list (name, first products, how many) and the space it goes to, and taps "Add": any page
 * or message can carry such a link. The server makes the list without AI. Signed out, the
 * link waits for sign-in.
 */
export function ListLinkScreen({ payload }: { payload: unknown }) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const workspacesQuery = useWorkspaces(Boolean(isSignedIn));
  const { activeWorkspace } = useActiveWorkspace(workspacesQuery.data);

  const link = listLinkFromParam(payload);
  const list = link ? unpackListLink(link) : null;

  const create = useMutation({
    mutationFn: async () => {
      const token = await getToken();
      if (!token || !activeWorkspace || !link) throw new Error("Not ready");
      return createListFromLink(token, activeWorkspace.id, link);
    },
    onSuccess: (created) => {
      clearPendingListLink();
      if (activeWorkspace) {
        void oncePerUser("first_list_created", () => {
          Analytics.track("first_list_created", {
            workspace_id: activeWorkspace.id,
            list_id: created.id,
          });
        });
        Analytics.track("list_created", {
          workspace_id: activeWorkspace.id,
          list_id: created.id,
          path: "link",
        });
        void queryClient.invalidateQueries({
          queryKey: ["shopping-lists", activeWorkspace.id],
        });
      }
      replaceDetails(`/list/${created.id}` as never);
    },
  });

  const leave = () => {
    clearPendingListLink();
    goRoot();
  };

  if (!isLoaded) return null;

  if (!isSignedIn) {
    if (link) rememberListLinkForSignIn(`/lista?d=${link.slice(3)}`);
    return <Redirect href={"/(auth)" as never} />;
  }

  const noWorkspace =
    workspacesQuery.isFetched && !workspacesQuery.isFetching && !activeWorkspace;
  const waiting = !activeWorkspace && !noWorkspace;

  const screen = {
    flex: 1,
    backgroundColor: theme.bg,
    paddingTop: insets.top + spacing[12],
    paddingBottom: insets.bottom + spacing[6],
    paddingHorizontal: spacing[6],
    gap: spacing[3],
  } as const;
  const primary = {
    minHeight: 54,
    borderRadius: radius.lg,
    backgroundColor: theme.primary,
    alignItems: "center",
    justifyContent: "center",
  } as const;
  const secondary = { minHeight: 44, alignItems: "center", justifyContent: "center" } as const;

  if (!list || noWorkspace) {
    return (
      <View style={{ ...screen, alignItems: "center" }}>
        <Text style={{ ...typography.title, color: theme.text, textAlign: "center" }}>
          {list ? t("listLink.failedTitle") : t("listLink.brokenTitle")}
        </Text>
        <Text style={{ ...typography.body, color: theme.textBody, textAlign: "center" }}>
          {list ? t("listLink.failed") : t("listLink.broken")}
        </Text>
        <Pressable accessibilityRole="button" onPress={leave} style={secondary}>
          <Text style={{ ...typography.label, color: theme.primaryPressed }}>{t("listLink.back")}</Text>
        </Pressable>
      </View>
    );
  }

  if (waiting) {
    return (
      <View style={{ ...screen, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  const names = list.items.slice(0, PREVIEW_NAMES).map((item) => item.name);
  const preview = list.items.length > PREVIEW_NAMES ? `${names.join(", ")}, …` : names.join(", ");

  return (
    <View style={screen}>
      <Text style={{ ...typography.caption, color: theme.textMuted }}>{t("listLink.fromSite")}</Text>
      <Text style={{ ...typography.title, color: theme.text }}>{list.title}</Text>
      <Text style={{ ...typography.body, color: theme.textBody }}>{preview}</Text>
      <View
        style={{
          marginTop: spacing[2],
          padding: spacing[4],
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.section,
        }}
      >
        <Text style={{ ...typography.body, color: theme.text }}>
          {t("listLink.target", { name: activeWorkspace?.name ?? "" })}
        </Text>
      </View>
      {create.isError ? (
        <Text style={{ ...typography.body, color: theme.danger }}>{t("listLink.failed")}</Text>
      ) : null}

      <View style={{ flex: 1 }} />
      <Pressable
        accessibilityRole="button"
        disabled={create.isPending}
        onPress={() => create.mutate()}
        style={{ ...primary, opacity: create.isPending ? 0.7 : 1 }}
      >
        {create.isPending ? (
          <ActivityIndicator color={theme.onPrimary} />
        ) : (
          <Text style={{ ...typography.label, color: theme.onPrimary }}>
            {create.isError
              ? t("listLink.retry")
              : t("ai.suggestAddProducts", { count: list.items.length })}
          </Text>
        )}
      </Pressable>
      <Pressable accessibilityRole="button" onPress={leave} style={secondary}>
        <Text style={{ ...typography.label, color: theme.primaryPressed }}>{t("workspace.cancel")}</Text>
      </Pressable>
    </View>
  );
}
