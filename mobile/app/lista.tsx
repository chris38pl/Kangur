import { Stack, useLocalSearchParams } from "expo-router";

import { ListLinkScreen } from "@/features/shopping-list/list-link-screen";

/** kangur://lista#l=… ("Otwórz w Kangurze" on getkangur.com), via +native-intent.tsx. */
export default function ListLinkRoute() {
  const params = useLocalSearchParams<{ d?: string | string[] }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ListLinkScreen payload={params.d} />
    </>
  );
}
