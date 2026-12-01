import { useAuth } from "@clerk/clerk-expo";
import { unpackListLink } from "@shared/list-link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { useEffect, useRef } from "react";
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

/**
 * "Otwórz w Kangurze" on a getkangur.com tool: the list from the link becomes a new list in
 * the active space, made by the server without AI. Signed out, the link waits for sign-in.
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
  const started = useRef(false);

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

  const ready = Boolean(isSignedIn && activeWorkspace && list);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    create.mutate();
  }, [ready, create]);

  if (!isLoaded) return null;

  if (!isSignedIn) {
    if (link) rememberListLinkForSignIn(`/lista?d=${link.slice(3)}`);
    return <Redirect href={"/(auth)" as never} />;
  }

  const noWorkspace =
    workspacesQuery.isFetched && !workspacesQuery.isFetching && !activeWorkspace;
  const broken = !list;
  const failed = create.isError || noWorkspace;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.bg,
        paddingTop: insets.top + spacing[12],
        paddingBottom: insets.bottom + spacing[6],
        paddingHorizontal: spacing[6],
        alignItems: "center",
        gap: spacing[4],
      }}
    >
      {broken || failed ? null : <ActivityIndicator color={theme.primary} size="large" />}
      <Text style={{ ...typography.title, color: theme.text, textAlign: "center" }}>
        {broken ? t("listLink.brokenTitle") : failed ? t("listLink.failedTitle") : list?.title}
      </Text>
      <Text style={{ ...typography.body, color: theme.textBody, textAlign: "center" }}>
        {broken ? t("listLink.broken") : failed ? t("listLink.failed") : t("listLink.loading")}
      </Text>

      {failed && !broken ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => create.mutate()}
          style={{
            marginTop: spacing[4],
            alignSelf: "stretch",
            minHeight: 52,
            borderRadius: radius.lg,
            backgroundColor: theme.primary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ ...typography.label, color: theme.onPrimary }}>{t("listLink.retry")}</Text>
        </Pressable>
      ) : null}
      {broken || failed ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            clearPendingListLink();
            goRoot();
          }}
          style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ ...typography.label, color: theme.primaryPressed }}>
            {t("listLink.back")}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
