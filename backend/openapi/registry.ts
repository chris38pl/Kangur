import { z } from "zod";
import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";

import { AppVersionResponseSchema } from "@/features/app/schemas";
import {
  ApiErrorSchema,
  MeResponseSchema,
  ProfilePhotoResponseSchema,
  UpdateMeBodySchema,
} from "@/features/auth/schemas";
import {
  CreateFeedbackBodySchema,
  CreateFeedbackResponseSchema,
  FeedbackDetailResponseSchema,
  FeedbackListResponseSchema,
  FeedbackStatusSchema,
  FeedbackTypeSchema,
  UpdateFeedbackBodySchema,
} from "@/features/feedback/schemas";
import {
  PlatformAiInsightsResponseSchema,
  PlatformOverviewResponseSchema,
  PlatformRealtimeResponseSchema,
  PlatformWorkspaceDetailResponseSchema,
  PlatformWorkspaceListResponseSchema,
  PlatformWorkspacePlanFilterSchema,
} from "@/features/platform/schemas";
import {
  AbandonSuggestFromHistoryBodySchema,
  AiIngestResponseSchema,
  ApplyAiProposalBodySchema,
  ApplyAiProposalResponseSchema,
  ApplySuggestFromHistoryBodySchema,
  ApplySuggestFromHistoryResponseSchema,
  SuggestFromHistoryBodySchema,
  SuggestFromHistoryResponseSchema,
} from "@/features/ai/schemas";
import {
  CarryOverBodySchema,
  CarryOverResponseSchema,
  CarryOverStateResponseSchema,
  CreateListFromLinkBodySchema,
  CreateShoppingListBodySchema,
  HistoryListResponseSchema,
  ShoppingListDTOSchema,
  ShoppingListListResponseSchema,
  UpdateShoppingListBodySchema,
} from "@/features/shopping-list/schemas";
import {
  CreateShoppingItemBodySchema,
  ShoppingEventListResponseSchema,
  ShoppingItemDTOSchema,
  ShoppingItemListResponseSchema,
  UpdateShoppingItemBodySchema,
} from "@/features/shopping-item/schemas";
import { AiCreditsBalanceSchema, BillingCheckoutResponseSchema, BillingPortalResponseSchema, BillingSyncResponseSchema, BillingWebhookAckSchema, PremiumPriceSchema } from "@/features/billing/schemas";
import {
  AcceptInvitationBodySchema,
  AcceptInvitationResponseSchema,
  CreateInvitationBodySchema,
  CreateInviteLinkBodySchema,
  CreateWorkspaceBodySchema,
  InvitationListResponseSchema,
  InvitationPeekBodySchema,
  InvitationPeekResponseSchema,
  InvitationPreviewBodySchema,
  InvitationPreviewResponseSchema,
  InviteLinkResultSchema,
  InviteMemberResultSchema,
  UpdateMemberRoleBodySchema,
  UpdateWorkspaceBodySchema,
  WorkspaceDTOSchema,
  WorkspaceListResponseSchema,
  WorkspaceMemberListResponseSchema,
} from "@/features/workspace/schemas";
import {
  FinishShoppingListBodySchema,
  FinishShoppingListResponseSchema,
  FinishShoppingSessionBodySchema,
  FinishShoppingSessionResponseSchema,
  NotifyShoppingFinishedResponseSchema,
  NotificationListResponseSchema,
  NotificationPreferencesSchema,
  RegisterPushDeviceBodySchema,
  StartShoppingSessionBodySchema,
  StartShoppingSessionResponseSchema,
  UnregisterPushDeviceBodySchema,
  UpdateNotificationPreferencesBodySchema,
} from "@/features/notifications/schemas";

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

export const HealthResponseSchema = z
  .object({
    status: z.literal("ok"),
    timestamp: z.string().datetime(),
  })
  .openapi("HealthResponse");

registry.registerPath({
  method: "get",
  path: "/api/health",
  summary: "Health check",
  tags: ["System"],
  responses: {
    200: {
      description: "Service is healthy",
      content: {
        "application/json": {
          schema: HealthResponseSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/app/version",
  summary: "Mobile app version policy",
  description:
    "Public soft-update (and future force-update) policy. No auth. Store URLs live on the client.",
  tags: ["System"],
  responses: {
    200: {
      description: "Latest and minimum supported marketing versions",
      content: {
        "application/json": {
          schema: AppVersionResponseSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/me",
  summary: "Current authenticated user",
  tags: ["Auth"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Authenticated user (upserted, idempotent except updatedAt)",
      content: {
        "application/json": {
          schema: MeResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/me",
  summary: "Update current user profile",
  description:
    "App language (locale) and the name other people see (displayName: 1 to 30 characters, not an address; null removes it). The name stays in Kangur and is never written to Clerk. 400 VALIDATION_ERROR with details.reason name_email, name_too_long or name_empty.",
  tags: ["Auth"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        "application/json": {
          schema: UpdateMeBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Updated user",
      content: {
        "application/json": {
          schema: MeResponseSchema,
        },
      },
    },
    400: {
      description: "Validation failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/me",
  summary: "Delete current user account (app data)",
  description:
    "Idempotent purge of domain data. Ownership transfer is backend-only. Returns 204 with no body. Does not call Clerk.",
  tags: ["Auth"],
  security: [{ bearerAuth: [] }],
  responses: {
    204: {
      description: "Account purged or already absent (idempotent)",
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/me/photo/sync",
  summary: "Read the profile picture from Clerk again",
  description:
    "Called right after the app sent a new picture to Clerk or removed it there, so the people in the person's spaces see it at once (photoUrl of the member list). No body: the address comes from Clerk, never from the app. Without this call the picture is read again when the app opens (GET /api/v1/me), at most every 6 hours.",
  tags: ["Auth"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "The picture the member list shows from now on",
      content: {
        "application/json": {
          schema: ProfilePhotoResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    429: {
      description: "Too many requests",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces",
  summary: "List workspaces for the current user",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Memberships with role, memberCount, plan",
      content: {
        "application/json": {
          schema: WorkspaceListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces",
  summary: "Create a workspace",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: CreateWorkspaceBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Created workspace (caller is owner)",
      content: {
        "application/json": {
          schema: WorkspaceDTOSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces/{workspaceId}",
  summary: "Get a workspace by id",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Workspace DTO for members",
      content: {
        "application/json": {
          schema: WorkspaceDTOSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/workspaces/{workspaceId}",
  summary: "Update workspace name and/or icon",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: UpdateWorkspaceBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Updated workspace",
      content: {
        "application/json": {
          schema: WorkspaceDTOSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/workspaces/{workspaceId}",
  summary: "Delete a workspace (owner only)",
  description:
    "Deletes the workspace with its lists, members, invitations and billing records. " +
    "409 WORKSPACE_HAS_ACTIVE_SUBSCRIPTION while a paid subscription will renew " +
    "(details.provider: apple | google | stripe | null, details.currentPeriodEnd, details.billingOwnerIsYou). " +
    "A subscription already cancelled but still inside its paid period does not block; that period is lost. " +
    "409 LAST_WORKSPACE when it is the caller's only workspace.",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    204: { description: "Workspace deleted" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Caller is not the owner",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    409: {
      description:
        "WORKSPACE_HAS_ACTIVE_SUBSCRIPTION or LAST_WORKSPACE",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/leave",
  summary: "Leave a workspace (non-owners)",
  description:
    "Removes the caller's membership. If it was their last workspace, a default " +
    "workspace is created in the same request. 409 OWNER_CANNOT_LEAVE for the owner. " +
    "409 WORKSPACE_HAS_ACTIVE_SUBSCRIPTION when the caller pays for a subscription " +
    "of this workspace that will renew.",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    204: { description: "Left the workspace" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    409: {
      description: "OWNER_CANNOT_LEAVE or WORKSPACE_HAS_ACTIVE_SUBSCRIPTION",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces/{workspaceId}/members",
  summary: "List members of a workspace",
  description:
    "displayName is the name, told apart for two of one name, or the fallback word (hasName false). Never an Apple relay address: email is null for such a member for apps 1.0.9+, and a reserved address for older apps, which require one and never show it.",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Workspace members",
      content: {
        "application/json": {
          schema: WorkspaceMemberListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/workspaces/{workspaceId}/members/{userId}",
  summary: "Remove a workspace member",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
      userId: z.string(),
    }),
  },
  responses: {
    204: { description: "Member removed" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "Not found",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/workspaces/{workspaceId}/members/{userId}",
  summary: "Update a workspace member role",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
      userId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: UpdateMemberRoleBodySchema,
        },
      },
    },
  },
  responses: {
    204: { description: "Role updated" },
    400: {
      description: "Validation error",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces/{workspaceId}/invitations",
  summary: "List pending workspace invitations",
  description:
    "Link invitations (kind link, email null) only for apps that send X-Kangur-App-Version 1.0.9 or newer. Without the header the list holds e-mail invitations only, as app 1.0.8 expects.",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Pending invitations",
      content: {
        "application/json": {
          schema: InvitationListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/invitations",
  summary: "Create or resend a workspace invitation",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: CreateInvitationBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Invitation created or resent",
      content: {
        "application/json": {
          schema: InviteMemberResultSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    409: {
      description: "Already a member",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/invite-links",
  summary: "Create a one-time invitation link without an address",
  description:
    "For a code on the screen or the share sheet. Works once and for 7 days, like an e-mail invitation; owners and admins only; at most 20 links per workspace in 24 hours (429 RATE_LIMITED). The token is only in the returned url, after #.",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      required: false,
      content: {
        "application/json": {
          schema: CreateInviteLinkBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Link created",
      content: {
        "application/json": {
          schema: InviteLinkResultSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    429: {
      description: "Too many links today",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/workspaces/{workspaceId}/invitations/{invitationId}",
  summary: "Revoke a pending invitation",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
      invitationId: z.string(),
    }),
  },
  responses: {
    204: { description: "Invitation revoked" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "Not found",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/invitations/accept",
  summary: "Accept a workspace invitation by token",
  description:
    "The token is a one-time key: whoever holds it and is signed in joins, whatever the account address. By invitationId (from an in-app notification) the invitation address must be one of the account addresses verified in Clerk, else 403 email_mismatch, never with an Apple relay address. 404 reasons: expired, revoked, used (someone already joined with this link).",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: AcceptInvitationBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Invitation accepted",
      content: {
        "application/json": {
          schema: AcceptInvitationResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Email mismatch",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "Expired or revoked",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    409: {
      description: "Already accepted / already member",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/invitations/preview",
  summary: "Preview a workspace invitation by token or invitationId (no accept)",
  tags: ["Workspaces"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: InvitationPreviewBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Invitation preview",
      content: {
        "application/json": {
          schema: InvitationPreviewResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    403: {
      description: "Email mismatch",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "Expired, revoked or used",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/invitations/peek",
  summary: "The address an e-mail invitation went to, before sign-in",
  description:
    "Public. Fills in the e-mail sign-in form on the invitation path. Null for a link, an invitation that no longer works, or an Apple relay address.",
  tags: ["Workspaces"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: InvitationPeekBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "The invited address, or null",
      content: {
        "application/json": {
          schema: InvitationPeekResponseSchema,
        },
      },
    },
    429: {
      description: "Too many requests",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/notifications",
  summary: "List notifications for the current user",
  description:
    "WORKSPACE_MEMBER_JOINED only for apps that send X-Kangur-App-Version 1.0.9 or newer; unreadCount counts only what the app is sent.",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Notifications",
      content: {
        "application/json": { schema: NotificationListResponseSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/notifications/{notificationId}/read",
  summary: "Mark a notification as read",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ notificationId: z.string() }),
  },
  responses: {
    204: { description: "Marked read" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/notifications/read-all",
  summary: "Mark all notifications as read",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  responses: {
    204: { description: "All marked read" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/me/notification-preferences",
  summary: "Get notification preferences",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Preferences",
      content: {
        "application/json": { schema: NotificationPreferencesSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/me/notification-preferences",
  summary: "Update notification preferences",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: UpdateNotificationPreferencesBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Updated preferences",
      content: {
        "application/json": { schema: NotificationPreferencesSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/me/push-devices",
  summary: "Register Expo push token",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": { schema: RegisterPushDeviceBodySchema },
      },
    },
  },
  responses: {
    204: { description: "Registered" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/me/push-devices",
  summary: "Unregister Expo push token",
  tags: ["Notifications"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": { schema: UnregisterPushDeviceBodySchema },
      },
    },
  },
  responses: {
    204: { description: "Unregistered" },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/sessions",
  summary: "Start a shopping session",
  tags: ["Shopping Sessions"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ listId: z.string() }),
    body: {
      content: {
        "application/json": { schema: StartShoppingSessionBodySchema },
      },
    },
  },
  responses: {
    201: {
      description: "Session started or resumed",
      content: {
        "application/json": { schema: StartShoppingSessionResponseSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/sessions/{sessionId}/notify-finished",
  summary:
    "Notify workspace that shopping finished (no archive - used on summary screen)",
  tags: ["Shopping Sessions"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ listId: z.string(), sessionId: z.string() }),
    body: {
      content: {
        "application/json": { schema: FinishShoppingSessionBodySchema },
      },
    },
  },
  responses: {
    200: {
      description: "Workspace members notified",
      content: {
        "application/json": { schema: NotifyShoppingFinishedResponseSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/sessions/{sessionId}/finish",
  summary: "Finish a shopping session and archive the list",
  tags: ["Shopping Sessions"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ listId: z.string(), sessionId: z.string() }),
    body: {
      content: {
        "application/json": { schema: FinishShoppingSessionBodySchema },
      },
    },
  },
  responses: {
    200: {
      description: "Session finished",
      content: {
        "application/json": { schema: FinishShoppingSessionResponseSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/finish",
  summary:
    "Finish shopping without a session id and archive the list into History",
  description:
    "For trips that started offline. Closes the caller's open session on the list when there is one. Never deletes the list. Repeating it on an archived list returns alreadyFinished.",
  tags: ["Shopping Sessions"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ listId: z.string() }),
    body: {
      content: {
        "application/json": { schema: FinishShoppingListBodySchema },
      },
    },
  },
  responses: {
    200: {
      description: "List finished",
      content: {
        "application/json": { schema: FinishShoppingListResponseSchema },
      },
    },
    400: {
      description: "Invalid payload",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
    404: {
      description: "List not found or deleted",
      content: {
        "application/json": { schema: ApiErrorSchema },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces/{workspaceId}/lists",
  summary: "List active shopping lists for a workspace",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Active shopping lists for the workspace",
      content: {
        "application/json": {
          schema: ShoppingListListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces/{workspaceId}/lists/history",
  summary: "List archived shopping lists (History) for a workspace",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Archived lists within Free/Premium history depth",
      content: {
        "application/json": {
          schema: HistoryListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/lists",
  summary: "Create a shopping list",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: CreateShoppingListBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Created shopping list",
      content: {
        "application/json": {
          schema: ShoppingListDTOSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/lists/from-link",
  summary: "Create a shopping list from a getkangur.com list link",
  description:
    "\"Otwórz w Kangurze\" on a site tool: the app forwards the end of kangur://lista#l=…; " +
    "the server unpacks it (shared/list-link.ts) and adds the products without AI.",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: CreateListFromLinkBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Created shopping list with the products from the link",
      content: {
        "application/json": {
          schema: ShoppingListDTOSchema,
        },
      },
    },
    400: {
      description: "Invalid or broken link",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/lists/{listId}",
  summary: "Get a shopping list by id",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Shopping list DTO",
      content: {
        "application/json": {
          schema: ShoppingListDTOSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/lists/{listId}",
  summary: "Update a shopping list",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: UpdateShoppingListBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Updated shopping list",
      content: {
        "application/json": {
          schema: ShoppingListDTOSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/lists/{listId}",
  summary: "Archive a shopping list",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    204: {
      description: "Shopping list archived",
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/restore",
  summary: "Restore an archived shopping list to active",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Restored shopping list",
      content: {
        "application/json": {
          schema: ShoppingListDTOSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "History depth limit (HISTORY_LIMIT_EXCEEDED)",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: "List is not archived",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/repeat",
  summary: "Repeat an archived list as a new active list with pending items",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    201: {
      description: "New shopping list created from history",
      content: {
        "application/json": {
          schema: ShoppingListDTOSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "History depth limit (HISTORY_LIMIT_EXCEEDED)",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: "List is not archived",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/lists/{listId}/carry-over",
  summary: "Where the missing products of a finished list went (app 1.0.11)",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Null when nobody added them to a list yet, or that list was deleted",
      content: {
        "application/json": {
          schema: CarryOverStateResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/carry-over",
  summary: "Add the missing products of a finished list to a new or open list (app 1.0.11)",
  description:
    "Once per source list. A second call, also by another member, adds nothing and returns status already with the list they went to. Names already on the target are skipped. Item ids may be server ids or clientIds; bought and removed products are ignored.",
  tags: ["Shopping Lists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: CarryOverBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Already carried over before; nothing added now",
      content: {
        "application/json": {
          schema: CarryOverResponseSchema,
        },
      },
    },
    201: {
      description: "Products added to the target list",
      content: {
        "application/json": {
          schema: CarryOverResponseSchema,
        },
      },
    },
    400: {
      description: "Invalid body, bad list name, or no picked product can be carried",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Source or target list not found, or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: "The target list is not open",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/lists/{listId}/items",
  summary: "List shopping items for a list",
  tags: ["Shopping Items"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Shopping items for the list",
      content: {
        "application/json": {
          schema: ShoppingItemListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/items",
  summary: "Create a shopping item",
  tags: ["Shopping Items"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: CreateShoppingItemBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Created shopping item",
      content: {
        "application/json": {
          schema: ShoppingItemDTOSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: "Client id conflict",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/items/{itemId}",
  summary: "Update a shopping item",
  tags: ["Shopping Items"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      itemId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: UpdateShoppingItemBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Updated shopping item",
      content: {
        "application/json": {
          schema: ShoppingItemDTOSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: "Client id conflict",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/lists/{listId}/events",
  summary: "List shopping events after a cursor",
  tags: ["Shopping Events"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
    query: z.object({
      after: z.string().optional(),
    }),
  },
  responses: {
    200: {
      description: "Shopping events page",
      content: {
        "application/json": {
          schema: ShoppingEventListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/workspaces/{workspaceId}/ai-credits",
  summary: "Get AI Credits balance for a workspace",
  tags: ["Billing"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "AI Credits balance",
      content: {
        "application/json": {
          schema: AiCreditsBalanceSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/billing/checkout",
  summary: "Create a Stripe Checkout session for Premium (30-day trial)",
  tags: ["Billing"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Checkout URL",
      content: {
        "application/json": {
          schema: BillingCheckoutResponseSchema,
        },
      },
    },
    403: {
      description: "Member cannot manage billing",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description: "Already Premium",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/billing/portal",
  summary: "Create a Stripe Customer Portal session",
  tags: ["Billing"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Portal URL",
      content: {
        "application/json": {
          schema: BillingPortalResponseSchema,
        },
      },
    },
    403: {
      description: "Member cannot manage billing",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/billing/sync",
  summary: "Sync Premium entitlement from Stripe (Checkout return / webhook fallback)",
  tags: ["Billing"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Current plan after sync",
      content: {
        "application/json": {
          schema: BillingSyncResponseSchema,
        },
      },
    },
    403: {
      description: "Member cannot manage billing",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "No Stripe customer for workspace",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/billing/webhook",
  summary: "Stripe webhook (signature verified; no Clerk auth)",
  tags: ["Billing"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.unknown(),
        },
      },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Event received",
      content: {
        "application/json": {
          schema: BillingWebhookAckSchema,
        },
      },
    },
    400: {
      description: "Invalid signature or payload",
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/billing/premium-price",
  summary: "Get Premium monthly price from Stripe (STRIPE_PRICE_PREMIUM_MONTHLY)",
  tags: ["Billing"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Premium price",
      content: {
        "application/json": {
          schema: PremiumPriceSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/ai/ingest",
  summary: "Create an AI proposal from text, clipboard, or screenshot",
  tags: ["AI"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "AI proposal created",
      content: {
        "application/json": {
          schema: AiIngestResponseSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    402: {
      description: "Insufficient AI Credits",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/lists/{listId}/ai/apply",
  summary: "Apply reviewed AI operations to a list",
  tags: ["AI"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      listId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: ApplyAiProposalBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Applied AI operations",
      content: {
        "application/json": {
          schema: ApplyAiProposalResponseSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found or not a member",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/ai/suggest-from-history",
  summary: "Build a shopping list proposal by merging recent lists (deterministic history-merge; no LLM)",
  tags: ["ShoppingLists"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      required: false,
      description:
        "Omit to create a new list. Pass listId to append onto an active list in this workspace.",
      content: {
        "application/json": {
          schema: SuggestFromHistoryBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "History-merge proposal created",
      content: {
        "application/json": {
          schema: SuggestFromHistoryResponseSchema,
        },
      },
    },
    403: {
      description: "Feature disabled or forbidden",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "No eligible source lists with products, or target list not found",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description:
        "Every suggested product is already on the target list (HISTORY_ALREADY_ON_LIST)",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/ai/suggest-from-history/apply",
  summary:
    "Create a list from accepted history items, or append them when the run targets an existing list",
  tags: ["AI"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: ApplySuggestFromHistoryBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Items applied to a new or existing list",
      content: {
        "application/json": {
          schema: ApplySuggestFromHistoryResponseSchema,
        },
      },
    },
    400: {
      description: "Validation error (empty accepted / invalid proposalRowId)",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    409: {
      description:
        "Run already applied or abandoned, or every accepted product is already on the target list",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/workspaces/{workspaceId}/ai/suggest-from-history/abandon",
  summary: "Abandon a history-suggestion proposal run",
  tags: ["AI"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      workspaceId: z.string(),
    }),
    body: {
      content: {
        "application/json": {
          schema: AbandonSuggestFromHistoryBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Run abandoned",
      content: {
        "application/json": {
          schema: z.object({ abandoned: z.literal(true) }),
        },
      },
    },
    409: {
      description: "Run already applied or abandoned",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/overview",
  summary: "Platform Console overview (PlatformAdmin only)",
  tags: ["Platform"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Read-only platform health snapshot",
      content: {
        "application/json": {
          schema: PlatformOverviewResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/realtime",
  summary: "Platform Console realtime diagnostics (PlatformAdmin only)",
  tags: ["Platform"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Read-only realtime / polling / sync diagnostics",
      content: {
        "application/json": {
          schema: PlatformRealtimeResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/ai-insights",
  summary: "Platform Console AI Insights (PlatformAdmin only)",
  tags: ["Platform"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description:
        "Read-only AI usage insights with attentionLevel for review prioritization",
      content: {
        "application/json": {
          schema: PlatformAiInsightsResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/workspaces",
  summary: "List all workspaces (PlatformAdmin only)",
  tags: ["Platform"],
  security: [{ bearerAuth: [] }],
  request: {
    query: z.object({
      q: z.string().optional(),
      plan: PlatformWorkspacePlanFilterSchema.optional(),
      cursor: z.string().optional(),
    }),
  },
  responses: {
    200: {
      description: "Paginated workspace browser list",
      content: {
        "application/json": {
          schema: PlatformWorkspaceListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/workspaces/{workspaceId}",
  summary: "Get workspace detail for admin enter (PlatformAdmin only)",
  tags: ["Platform"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ workspaceId: z.string() }),
  },
  responses: {
    200: {
      description: "Workspace DTO with synthetic owner role",
      content: {
        "application/json": {
          schema: PlatformWorkspaceDetailResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Workspace not found",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/v1/platform/workspaces/{workspaceId}",
  summary: "Hard-delete a workspace (PlatformAdmin only)",
  tags: ["Platform"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ workspaceId: z.string() }),
  },
  responses: {
    204: {
      description: "Workspace deleted",
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Workspace not found",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/feedback",
  summary: "Submit in-app feedback (bug or idea)",
  description:
    "Creates immutable feedback. Content cannot be edited after submit. Optional UploadThing attachment via attachmentKey + attachmentUrl.",
  tags: ["Feedback"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: CreateFeedbackBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Feedback created",
      content: {
        "application/json": {
          schema: CreateFeedbackResponseSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/feedback",
  summary: "List feedback (PlatformAdmin only)",
  tags: ["Platform", "Feedback"],
  security: [{ bearerAuth: [] }],
  request: {
    query: z.object({
      status: FeedbackStatusSchema.optional(),
      type: FeedbackTypeSchema.optional(),
      unresolvedOnly: z.enum(["true", "false"]).optional(),
      cursor: z.string().optional(),
    }),
  },
  responses: {
    200: {
      description: "Feedback list",
      content: {
        "application/json": {
          schema: FeedbackListResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/platform/feedback/{feedbackId}",
  summary: "Get feedback detail (PlatformAdmin only)",
  tags: ["Platform", "Feedback"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ feedbackId: z.string() }),
  },
  responses: {
    200: {
      description: "Feedback detail",
      content: {
        "application/json": {
          schema: FeedbackDetailResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/v1/platform/feedback/{feedbackId}",
  summary: "Update feedback status or admin note (PlatformAdmin only)",
  description:
    "Strict allowlist: only status and adminNote. Content fields are immutable.",
  tags: ["Platform", "Feedback"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ feedbackId: z.string() }),
    body: {
      content: {
        "application/json": {
          schema: UpdateFeedbackBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Feedback updated",
      content: {
        "application/json": {
          schema: FeedbackDetailResponseSchema,
        },
      },
    },
    400: {
      description: "Validation error",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    401: {
      description: "Authentication failed",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    403: {
      description: "Not a platform admin",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
    404: {
      description: "Not found",
      content: {
        "application/json": {
          schema: ApiErrorSchema,
        },
      },
    },
  },
});

export function generateOpenApiDocument() {
  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Kangur Platform API",
      version: "0.3.0",
      description:
        "AUTO-GENERATED from Zod via openapi:generate. Do not hand-edit.",
    },
    servers: [{ url: "/" }],
  });
}
