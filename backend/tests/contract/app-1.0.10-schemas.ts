/**
 * How apps 1.0.9 and 1.0.10 read the member list, copied without a change from
 * mobile/features/workspace/schemas.ts and mobile/lib/api/lenient.ts as released (the files
 * are the same in both versions, commit 8645a0a). Never edit: a change here hides what would
 * break on phones.
 */
import { z } from "zod";

function lenientArray<T extends z.ZodType>(item: T) {
  return z.array(z.unknown()).transform((rows) =>
    rows.flatMap((row) => {
      const parsed = item.safeParse(row);
      return parsed.success ? [parsed.data as z.output<T>] : [];
    }),
  );
}

const RoleSchema = z.enum(["owner", "admin", "member"]).catch("member");

export const WorkspaceMemberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  /** Null when Apple hides the address. Never shown in the app. */
  email: z.string().nullable().optional().default(null),
  /** The name from the server: "Kasia", "Kasia N." for two of one name, or "Domownik". */
  displayName: z.string(),
  /** False when displayName is the fallback word. */
  hasName: z.boolean().optional().default(true),
  role: RoleSchema,
  joinedAt: z.string(),
});

export const WorkspaceMemberListSchema = z.object({
  members: lenientArray(WorkspaceMemberSchema),
});
