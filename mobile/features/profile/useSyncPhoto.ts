import { useAuth } from "@clerk/clerk-expo";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { syncMePhoto } from "./api";

/**
 * Call after the picture changed or was removed at Clerk: member lists follow at once, here
 * and for the people in my spaces. Quiet when it fails: the server also looks at the picture
 * by itself when the app opens.
 */
export function useSyncPhoto() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Missing auth token");
      await syncMePhoto(token);
    },
    retry: 3,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspace-members"] }),
  });
}
