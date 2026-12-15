/**
 * Product analytics event catalogue (M13.11).
 * Naming: snake_case, past tense, no mobile_/backend_ prefixes.
 * Always emit via Analytics.track — never raw PostHog SDK.
 */

export const ANALYTICS_SCHEMA_VERSION = 1 as const;

export type AiImportSource = "screenshot" | "text" | "clipboard";

export type InviteLinkChannel = "code" | "share";

/** Where the app asked for a name: the invite sheet, the join screen, the members banner, Profile. */
export type NamePromptPlace = "invite" | "join" | "members" | "profile";

/** The screens before an account: the welcome screen, sign-in, sign-up. */
export type AuthScreen = "welcome" | "sign_in" | "sign_up";

/** How someone signs up: e-mail and password, Google or Apple. */
export type AuthMethod = "email" | "google" | "apple";

/** The step of the sign-up that failed: the form, the e-mail code, Google or Apple. */
export type SignUpStep = "create" | "verify" | "oauth";

/**
 * Where a new list came from. `camera` is a photo taken now, `gallery` a picture
 * picked from the phone (mostly screenshots), `text` the "describe" field,
 * `history` the list built from earlier lists, `repeat` a repeated list from History.
 */
export type ListCreatedPath =
  | "empty"
  | "camera"
  | "gallery"
  | "clipboard"
  | "text"
  | "recipe"
  | "history"
  | "repeat"
  /** "Otwórz w Kangurze" on a getkangur.com tool, without AI (1.0.10). */
  | "link"
  /** Products that were missing ("Nie było") on a finished trip, added to a new list (1.0.11). */
  | "carry_over";

/**
 * Where the offer to add missing products ("Nie było") to a list was shown: the summary
 * after shopping (also opened by a household member), the screen of the "shopping finished"
 * notification, or the History menu.
 */
export type MissingCarryOverPlace = "summary" | "notification" | "history";

/** An AI import into a list with no products yet (`new`) or one that has some (`existing`). */
export type AiImportTarget = "new" | "existing";

/**
 * Where the system dialog for notifications was opened from: the Home card, or
 * the line in the notification panel and in Profile's notification settings.
 */
export type PushPermissionPlace = "home_card" | "settings";

/** What kind of push notification someone tapped. */
export type PushOpenedKind =
  | "shopping_started"
  | "shopping_finished"
  | "list_created"
  | "list_deleted"
  | "invitation"
  | "member_joined"
  | "other";

/** Where an invitation was opened: before sign-in (`peek`) or on the join screen (`preview`). */
export type InviteOpenedStep = "peek" | "preview";

/** How the Start guide ended: the last step reached, or "Pomiń" / "Później". */
export type OnboardingTourResult = "completed" | "skipped";
/** One-time tips on the list screen (features/onboarding). */
export type OnboardingHint = "list_first_item" | "list_start_shopping";
/** Where "Zakończ listę" (to History without shopping) was used. */
export type ListClosedPlace = "list" | "home" | "history";

type WorkspaceIdProps = { workspace_id: string };
type ListIdProps = { list_id: string };
type RequestIdProps = { request_id?: string };
type PhonePlatformProps = { platform: "ios" | "android" };
/** Which import this was: a new or a filled list, typed or dictated text. */
type AiImportContextProps = { target?: AiImportTarget; dictated?: boolean };
/** A subscription change seen by the purchase verifier or a store webhook. */
type SubscriptionChangeProps = WorkspaceIdProps & {
  provider: string;
  product_id: string;
  status: string;
};

export type EventPropsMap = {
  account_created: { auth_provider?: string };
  /**
   * The app came to the front: at start (`cold_start`) or back from the background.
   * `first_open` is the first start on this phone; `updated_from` the app version
   * of the previous start when it was another one.
   */
  app_opened: {
    cold_start: boolean;
    first_open: boolean;
    updated_from?: string;
  };
  /** A screen before the account: welcome, sign-in, sign-up. `invite`: on the way to an invitation. */
  auth_screen_viewed: { screen: AuthScreen; invite: boolean };
  /** Sign-up form sent, or Google / Apple tapped (on sign-in too: it creates new accounts). */
  sign_up_started: { method: AuthMethod; screen: AuthScreen; invite: boolean };
  /**
   * `code` is Clerk's error code, `oauth_no_session` when the Google / Apple window
   * closed without an account, or `incomplete` when Clerk wanted another step.
   */
  sign_up_failed: {
    method: AuthMethod;
    screen: AuthScreen;
    step: SignUpStep;
    code: string;
    /**
     * With `oauth_no_session` (from 1.0.11): why, as a kind (`browser_cancel`,
     * `not_ready`, `sign_up_missing_requirements`…), the iOS window's error
     * number, Clerk's first-factor status, the fields a new account lacks, and
     * the time from the tap (mobile/features/auth/oauth-outcome.ts).
     */
    reason?: string;
    browser_error?: string;
    verification?: string;
    missing?: string;
    elapsed_ms?: number;
  };
  workspace_created: { is_default_home: boolean } & WorkspaceIdProps;
  first_list_created: WorkspaceIdProps & ListIdProps;
  /** Every new list, with the way it was made. */
  list_created: WorkspaceIdProps & ListIdProps & { path: ListCreatedPath };
  /**
   * A product added by hand in the list's form. `from_catalog`: picked from the
   * suggestions. Dictation fills the AI text field, so it is `dictated` on `ai_import_*`.
   */
  item_added: WorkspaceIdProps &
    ListIdProps & { source: "manual"; from_catalog: boolean };
  first_shopping_session: WorkspaceIdProps & ListIdProps;
  first_ai_import: WorkspaceIdProps & { source: AiImportSource };
  shopping_started: WorkspaceIdProps &
    ListIdProps & { item_count: number; request_id?: string };
  /**
   * `checked_count`: products bought on this trip; `unavailable_count`: marked missing.
   * Since 1.0.11 `finish_trigger` says how the trip ended: `auto` after the countdown,
   * `manual` with everything ticked, `manual_open` with `open_count` products still open
   * (they become "Nie było").
   */
  shopping_finished: WorkspaceIdProps &
    ListIdProps & {
      item_count: number;
      checked_count: number;
      unavailable_count: number;
      duration_sec?: number;
      finish_trigger?: "manual" | "auto" | "manual_open";
      open_count?: number;
    };
  shopping_cancelled: WorkspaceIdProps & ListIdProps & { item_count: number };
  ai_import_started: WorkspaceIdProps &
    ListIdProps &
    RequestIdProps &
    AiImportContextProps & { source: AiImportSource };
  ai_import_edited: WorkspaceIdProps &
    ListIdProps &
    RequestIdProps &
    AiImportContextProps & { edited_count: number };
  ai_import_accepted: WorkspaceIdProps &
    ListIdProps &
    RequestIdProps &
    AiImportContextProps & {
      source: AiImportSource;
      proposal_item_count: number;
      credit_cost?: number;
    };
  ai_import_rejected: WorkspaceIdProps &
    ListIdProps &
    RequestIdProps &
    AiImportContextProps & { source: AiImportSource };
  ai_import_failed: WorkspaceIdProps &
    ListIdProps &
    RequestIdProps &
    AiImportContextProps & {
      source?: AiImportSource;
      code?: string;
    };
  history_merge_started: WorkspaceIdProps;
  history_merge_reviewed: WorkspaceIdProps & { run_id: string };
  history_merge_applied: WorkspaceIdProps & {
    run_id: string;
    list_id: string;
  };
  history_merge_cancelled: WorkspaceIdProps & { run_id: string };
  invitation_sent: WorkspaceIdProps;
  invitation_accepted: WorkspaceIdProps;
  /**
   * An invitation opened: before sign-in (`peek`, distinct id = workspace) or on the
   * join screen (`preview`, distinct id = the person). `had_account`: the account is
   * older than the invitation. Count people with unique `invitation_id`.
   */
  invite_link_opened: WorkspaceIdProps & {
    invitation_id: string;
    kind: "email" | "link";
    step: InviteOpenedStep;
    signed_in: boolean;
    had_account?: boolean;
    already_member?: boolean;
  };
  /** A pending invitation withdrawn by an owner or admin. */
  invitation_cancelled: WorkspaceIdProps & { kind: "email" | "link" };
  /** Someone left a shared workspace; `remaining_count` members stay. */
  workspace_left: WorkspaceIdProps & { role: string; remaining_count: number };
  /** An owner or admin removed someone; `remaining_count` members stay. */
  member_removed: WorkspaceIdProps & {
    role: string;
    by_role: string;
    remaining_count: number;
  };
  /** The owner deleted a workspace with its lists and members. */
  workspace_deleted: WorkspaceIdProps & {
    member_count: number;
    list_count: number;
    had_subscription: boolean;
  };
  /** A one-time link without an address, for a code on the screen or the share sheet. */
  invite_link_created: WorkspaceIdProps & { channel: InviteLinkChannel };
  invite_link_joined: WorkspaceIdProps;
  /** Joined with an e-mail invitation sent to another address than the account's. */
  invite_joined_other_email: WorkspaceIdProps & { relay: boolean };
  /** The name field, asked only where someone else will see the name. */
  name_prompt_shown: { place: NamePromptPlace };
  name_saved: { place: NamePromptPlace };
  name_skipped: { place: NamePromptPlace };
  /** `source` says which entry point opened the paywall (see PremiumSource). */
  paywall_viewed: WorkspaceIdProps & { surface?: string; source?: string };
  checkout_started: WorkspaceIdProps;
  /**
   * Free → Premium transition of a workspace (trial or paid), emitted once by
   * the purchase verifier with the buyer as distinct id.
   */
  subscription_activated: WorkspaceIdProps & {
    provider?: string;
    product_id?: string;
    status?: string;
  };
  /**
   * Renewal switched off (Premium lasts to the end of the period), seen once by the
   * verifier or a store webhook, with the buyer as distinct id. `in_trial`: during the trial.
   */
  subscription_cancelled: SubscriptionChangeProps & { in_trial: boolean };
  /** Premium ended. `revoked`: refunded or revoked by the store. */
  subscription_expired: SubscriptionChangeProps & {
    was_trial: boolean;
    revoked: boolean;
  };
  /** The free trial became the first paid period. */
  subscription_converted: SubscriptionChangeProps;
  /** A paid period renewed into the next one. */
  subscription_renewed: SubscriptionChangeProps;
  /** Stripe's customer portal opened (App Store and Google Play manage it in the store). */
  billing_portal_opened: WorkspaceIdProps & { provider: "stripe" };
  billing_provider_resolved: {
    provider: string;
    platform: string;
    channel: string;
    purchase_mode: string;
  } & Partial<WorkspaceIdProps>;
  billing_products_loaded: {
    provider: string;
    count: number;
    duration_ms: number;
    cache_hit: boolean;
    cache_age_ms?: number;
  } & Partial<WorkspaceIdProps>;
  billing_purchase_started: WorkspaceIdProps & {
    provider: string;
    product_id: string;
  };
  billing_purchase_cancelled: WorkspaceIdProps & {
    provider: string;
    product_id?: string;
  };
  billing_purchase_verified: WorkspaceIdProps & {
    provider: string;
    product_id: string;
  };
  billing_purchase_failed: WorkspaceIdProps & {
    provider: string;
    product_id?: string;
    code?: string;
  };
  billing_restore: WorkspaceIdProps & { provider: string };
  billing_restore_failed: WorkspaceIdProps & {
    provider: string;
    code?: string;
  };
  billing_apply_completed: WorkspaceIdProps & {
    provider: string;
    product_id: string;
    status: string;
  };
  history_opened: Record<string, never>;
  history_search: { had_query: boolean };
  history_repeat: { source_list_id: string };
  history_repeat_completed: {
    source_list_id: string;
    new_list_id: string;
  };
  history_restore: { list_id: string };
  /** The offer to add missing products to a list was on screen, with something to add (1.0.11). */
  missing_carry_over_shown: WorkspaceIdProps &
    ListIdProps & { place: MissingCarryOverPlace };
  /**
   * Missing products added to a list. `list_id` is the finished list. `target`: a new list or
   * an open one. `unselected_count`: products offered but left out. `role`: the person who
   * shopped, another household member, or not known (History does not say who shopped).
   */
  missing_carry_over_done: WorkspaceIdProps &
    ListIdProps & {
      place: MissingCarryOverPlace;
      target: "new" | "existing";
      item_count: number;
      unselected_count: number;
      role: "shopper" | "member" | "unknown";
    };
  /** Backend AI model call cost (no prompt/content). */
  ai_model_completed: WorkspaceIdProps &
    RequestIdProps & {
      provider: string;
      model: string;
      latency_ms: number;
      tokens?: number;
      estimated_cost_usd?: number;
      ok: boolean;
      used_fallback?: boolean;
      fallback_provider?: string;
      fallback_reason?: string;
      provider_attempt_order?: string[];
    };
  meal_proposal_generated: WorkspaceIdProps &
    ListIdProps & { meal_count: number };
  meal_proposal_accepted: WorkspaceIdProps &
    ListIdProps & { meal_count: number };
  meal_proposal_failed: WorkspaceIdProps &
    ListIdProps & { code: string };
  forgot_password_started: Record<string, never>;
  forgot_password_code_sent: { resend?: boolean };
  forgot_password_verified: Record<string, never>;
  forgot_password_completed: Record<string, never>;
  forgot_password_failed: {
    step: "email" | "code" | "password" | "resend" | "oauth";
    clerk_code?: string;
  };
  /** Android Play install referrer, read once per install. */
  install_attributed: {
    referrer_present: boolean;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
    $set_once?: Record<string, string>;
  };
  /** Trial offer after the first successful AI import (marketing start). */
  premium_offer_shown: WorkspaceIdProps & { trigger: string };
  premium_offer_accepted: WorkspaceIdProps & { trigger: string };
  premium_offer_dismissed: WorkspaceIdProps & { trigger: string };
  /** "Invite a household member" card after the first finished shopping. */
  invite_prompt_shown: WorkspaceIdProps;
  invite_prompt_accepted: WorkspaceIdProps;
  invite_prompt_dismissed: WorkspaceIdProps;
  /** System store review sheet requested (the OS decides whether it shows). */
  review_prompt_requested: { finished_count: number; bought_count: number };
  /** The Start guide opened: first open of 1.0.10 on this phone, or again from Help. */
  onboarding_tour_shown: { existing_account: boolean; replay: boolean; steps: number };
  /** The Start guide closed. `step` is the 1-based step on screen when it closed. */
  onboarding_tour_closed: {
    result: OnboardingTourResult;
    step: number;
    steps: number;
    existing_account: boolean;
    replay: boolean;
  };
  /** A one-time list tip appeared. */
  onboarding_hint_shown: { hint: OnboardingHint };
  /** "Zakończ listę": the list went to History without shopping, no notification. */
  list_closed: { place: ListClosedPlace };
  /** The answer to the system dialog for notifications. */
  push_permission_result: PhonePlatformProps & {
    status: "granted" | "denied" | "undetermined";
    can_ask_again: boolean;
    place: PushPermissionPlace;
  };
  /**
   * This phone's push registration, once per app run and outcome. On failure
   * `stage` and `code` (push-error.ts) say where; never the token.
   */
  push_registered: PhonePlatformProps & {
    ok: boolean;
    stage?: string;
    code?: string;
  };
  /** A push notification tapped. */
  push_opened: PhonePlatformProps & { kind: PushOpenedKind };
  /** Profil › Motyw aplikacji: the theme picked (light is the default, never sent at start). */
  app_theme_changed: { theme: "light" | "dark" | "system" };
  /**
   * Notification settings changed: the switches turned off and on (names of the
   * switches, e.g. `shopping_started`, `silent_mode`), never any notification text.
   */
  notification_preferences_changed: {
    turned_off: string[];
    turned_on: string[];
    silent_mode: boolean;
  };
  /** Feedback sent from the app: its type and whether it has a picture, never its text. */
  feedback_sent: {
    type: "bug" | "feature_request";
    has_attachment: boolean;
  } & Partial<WorkspaceIdProps>;
  /** The account deleted from the app (sent just before the data goes). */
  account_deleted: { account_age_days: number };
  // Future (M20–M22) — names reserved; do not emit until owned in matrix + UI
  recipe_discovery_opened: Record<string, never>;
  recipe_card_liked: { card_index: number };
  recipe_card_rejected: { card_index: number };
  /** @deprecated Prefer meal_proposal_accepted */
  recipe_to_list_accepted: WorkspaceIdProps & ListIdProps;
  store_recommendation_shown: WorkspaceIdProps & ListIdProps;
  store_recommendation_selected: WorkspaceIdProps &
    ListIdProps & { chain_id?: string };
};

export type EventName = keyof EventPropsMap;

export type AnalyticsBaseProps = {
  schemaVersion: typeof ANALYTICS_SCHEMA_VERSION;
};

export type TrackProps<E extends EventName> = EventPropsMap[E] &
  Partial<AnalyticsBaseProps>;
