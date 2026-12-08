import { createHash } from "node:crypto";

export type PushMessage = {
  tokens: string[];
  title: string;
  body: string;
  data: {
    notificationId?: string;
    /** Notification type (NotificationType). Sent since 8 XII 2026; app 1.0.11 reads it. */
    type?: string;
    payloadType: string;
    payloadSchemaVersion: number;
    payload: unknown;
  };
};

export type PushSendResult = {
  /** Expo tokens that should be soft-deactivated (DeviceNotRegistered). */
  notRegisteredTokens: string[];
};

export interface PushProvider {
  send(input: PushMessage): Promise<PushSendResult>;
}

type ExpoTicket =
  | { status: "ok"; id: string }
  | {
      status: "error";
      message?: string;
      details?: { error?: string };
    };

type ExpoPushResponse = {
  data?: ExpoTicket[];
};

type ExpoRequestError = { code?: unknown; message?: unknown };

/** Error codes like PUSH_TOO_MANY_EXPERIENCE_IDS are long but safe. */
const UPPER_SNAKE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;
const LOG_TEXT_MAX = 300;

/**
 * Removes push tokens, e-mails and long opaque ids from text that goes to the
 * logs. Expo puts the token into some messages, e.g. DeviceNotRegistered:
 * "\"ExponentPushToken[…]\" is not a registered push notification recipient".
 */
export function scrubPushLogText(text: string): string {
  const scrubbed = text
    .replace(/Expo(?:nent)?PushToken\[[^\]]*\]/g, "[push token]")
    .replace(/[^\s@"'<>()[\]]+@[^\s@"'<>()[\]]+\.[A-Za-z]{2,}/g, "[e-mail]")
    .replace(/[A-Za-z0-9_\-:]{32,}/g, (run) =>
      UPPER_SNAKE.test(run) ? run : "[id]",
    )
    .replace(/\s+/g, " ")
    .trim();
  return scrubbed.length <= LOG_TEXT_MAX
    ? scrubbed
    : `${scrubbed.slice(0, LOG_TEXT_MAX - 1)}…`;
}

/**
 * Short one-way id of a push token for the logs. Matches a PushDevice row
 * (hash its expoToken the same way) without writing the token anywhere.
 */
export function pushTokenRef(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 12);
}

export type PushTicketProblem = {
  /** Expo error code, e.g. DeviceNotRegistered, InvalidCredentials, MessageTooBig. */
  error: string;
  message: string;
  tokenRef: string | null;
};

/** Every error ticket, in the order of the tokens sent. */
export function pushTicketProblems(
  tickets: readonly (ExpoTicket | undefined)[],
  tokens: readonly string[],
): PushTicketProblem[] {
  const problems: PushTicketProblem[] = [];
  tickets.forEach((ticket, index) => {
    if (ticket?.status !== "error") return;
    const token = tokens[index];
    problems.push({
      error: ticket.details?.error ?? "Unknown",
      message: scrubPushLogText(ticket.message ?? ""),
      tokenRef: token ? pushTokenRef(token) : null,
    });
  });
  return problems;
}

/**
 * What a rejected request says, without the tokens Expo may list in
 * `details` (e.g. PUSH_TOO_MANY_EXPERIENCE_IDS).
 */
export function describeExpoRequestFailure(
  bodyText: string,
): { code: string; message: string }[] {
  try {
    const parsed = JSON.parse(bodyText) as { errors?: ExpoRequestError[] };
    if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
      return parsed.errors.map((error) => ({
        code: typeof error.code === "string" ? scrubPushLogText(error.code) : "unknown",
        message:
          typeof error.message === "string" ? scrubPushLogText(error.message) : "",
      }));
    }
  } catch {
    // Not JSON: fall through to the scrubbed text.
  }
  return [{ code: "unknown", message: scrubPushLogText(bodyText) }];
}

/** Expo Push API - swappable later. */
export class ExpoPushProvider implements PushProvider {
  async send(input: PushMessage): Promise<PushSendResult> {
    if (input.tokens.length === 0) {
      return { notRegisteredTokens: [] };
    }

    const notificationId = input.data.notificationId ?? null;
    const messages = input.tokens.map((to) => ({
      to,
      title: input.title,
      body: input.body,
      data: input.data,
      sound: "default" as const,
    }));

    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messages),
      });

      if (!res.ok) {
        console.error("[push]", "ExpoPushFailed", {
          status: res.status,
          notificationId,
          tokens: input.tokens.length,
          errors: describeExpoRequestFailure(await res.text()),
        });
        return { notRegisteredTokens: [] };
      }

      const json = (await res.json()) as ExpoPushResponse;
      const tickets = json.data ?? [];
      if (tickets.length !== input.tokens.length) {
        console.error("[push]", "ExpoTicketCountMismatch", {
          notificationId,
          sent: input.tokens.length,
          tickets: tickets.length,
        });
      }

      const notRegisteredTokens: string[] = [];
      tickets.forEach((ticket, index) => {
        const token = input.tokens[index];
        if (
          ticket?.status === "error" &&
          ticket.details?.error === "DeviceNotRegistered" &&
          token
        ) {
          notRegisteredTokens.push(token);
        }
      });

      for (const problem of pushTicketProblems(tickets, input.tokens)) {
        // DeviceNotRegistered is normal (app removed): the device is turned off.
        const log =
          problem.error === "DeviceNotRegistered" ? console.warn : console.error;
        log("[push]", "ExpoTicketError", { ...problem, notificationId });
      }

      return { notRegisteredTokens };
    } catch (error) {
      console.error("[push]", "ExpoPushError", {
        notificationId,
        message: scrubPushLogText(
          error instanceof Error ? error.message : String(error),
        ),
      });
      return { notRegisteredTokens: [] };
    }
  }
}

export const pushProvider: PushProvider = new ExpoPushProvider();
