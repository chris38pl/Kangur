import { useState } from "react";
import { Image, PixelRatio, Text, View } from "react-native";

import { radius, typography } from "@/design-system/tokens";

import { memberPhotoUri } from "./member-photo";

const SIZE = 40;

const AVATAR_PALETTE = [
  { background: "#FDECEC", text: "#C45C5C" },
  { background: "#EAF7F2", text: "#2F8F84" },
  { background: "#EEEAF8", text: "#7B6BC9" },
  { background: "#FFF1E6", text: "#D4783A" },
  { background: "#E8F2FB", text: "#4A7FB5" },
  { background: "#FDF0F5", text: "#C46B8A" },
] as const;

function avatarColors(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash + seed.charCodeAt(i) * (i + 1)) % AVATAR_PALETTE.length;
  }
  return AVATAR_PALETTE[hash] ?? AVATAR_PALETTE[0];
}

type Props = {
  userId: string;
  name: string;
  photoUrl: string | null;
  /** When the list last came from the server. A picture that failed is tried again then. */
  refreshedAt: number;
};

/**
 * A person in a space: the profile picture, or a coloured circle with the first letter. The
 * letter stays until the picture is there, so a slow or missing network shows no empty circle.
 */
export function MemberAvatar({ userId, name, photoUrl, refreshedAt }: Props) {
  const avatar = avatarColors(userId);
  const uri = memberPhotoUri(photoUrl, SIZE, PixelRatio.get());
  const attempt = `${refreshedAt} ${uri}`;
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [failedAttempt, setFailedAttempt] = useState<string | null>(null);

  return (
    <View
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: radius.full,
        backgroundColor: avatar.background,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {uri && uri === loadedUri ? null : (
        <Text
          style={{
            ...typography.label,
            color: avatar.text,
            fontWeight: "700",
          }}
        >
          {(name.trim()[0] ?? "?").toUpperCase()}
        </Text>
      )}
      {uri && attempt !== failedAttempt ? (
        <Image
          key={uri}
          source={{ uri }}
          fadeDuration={0}
          onLoad={() => setLoadedUri(uri)}
          onError={() => setFailedAttempt(attempt)}
          style={{
            position: "absolute",
            width: SIZE,
            height: SIZE,
            borderRadius: radius.full,
          }}
        />
      ) : null}
    </View>
  );
}
