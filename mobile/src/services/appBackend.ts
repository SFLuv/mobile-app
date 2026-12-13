import { Buffer } from "buffer";
import { ethers } from "ethers";
import { mobileConfig } from "../config";
import { clientMetadataHeaders, getClientMetadata } from "./clientMetadata";
import {
  REQUEST_ID_HEADER,
  newRequestId,
  recordRequest,
  reportRequestFailure,
  routeTemplate,
  type RequestRecord,
} from "./observability";
import {
  AppAccountDeletionPreview,
  AppAccountDeletionStatusResponse,
  AppBetaAccess,
  AppClientConfig,
  AppClientVersionPolicy,
  AppContact,
  AppCredentialRequest,
  AppGlobalCredentialType,
  AppImprover,
  AppImproverAbsencePeriod,
  AppImproverAbsencePeriodCreateResult,
  AppImproverAbsencePeriodDeleteResult,
  AppImproverNotification,
  AppNotificationAction,
  AppImproverNotificationFeed,
  AppImproverWorkflowFeed,
  AppImproverWorkflowListItem,
  AppImproverWorkflowSeriesUnclaimResult,
  AppLocation,
  AppLocationDayHours,
  AppMerchantModeLocation,
  AppW9Status,
  AppW9Tier,
  RedeemOutcome,
  EmailVerificationOutcome,
  OrganizationJoinOutcome,
  AppMerchantModeStatus,
  AppOwnedLocation,
  AppTransaction,
  AppUser,
  AppUserPolicyStatus,
  AppVolunteerCoverPhoto,
  AppVolunteerEvent,
  AppVolunteerEventPage,
  AppVolunteerEventQuery,
  AppVolunteerLocation,
  AppVolunteerOrganizer,
  AppVolunteerOrganizerFacet,
  AppVolunteerRecurrence,
  AppVolunteerRecurrenceFrequency,
  AppVolunteerReminderPreferences,
  AppVolunteerSignupInfo,
  AppVolunteerSignupInput,
  AppVolunteerSignupResult,
  AppEventWaiver,
  AppEventSurvey,
  AppEventSurveyAnswer,
  AppEventSurveyQuestion,
  AppEventSurveyResult,
  AppEventWaiverSignature,
  AppVolunteerViewerState,
  AppWallet,
  AppWalletOwnerLookup,
  AppWorkflow,
  AppWorkflowPhotoUpload,
  AppWorkflowStepCompletionInput,
  MerchantApplicationDraft,
  PonderSubscription,
  VerifiedEmail,
  MerchantToday,
} from "../types/app";
import {
  BulletinCategory,
  BulletinFeedPage,
  BulletinPhoto,
  BulletinPost,
  BulletinPostInput,
  BulletinPostPatch,
  BulletinRequestError,
  ChatMessage,
  MessageMention,
  AttachmentKind,
  Conversation,
  ConversationFile,
  ConversationRole,
  MessageReaction,
  PublicUser,
  MessagesPage,
  ReportReason,
  UnreadItem,
  UserProfile,
  UserSearchResult,
} from "../types/bulletin";
import {
  AppAlertAction,
  AppAlertActionResult,
  AppInternalNotification,
  AppNotificationFeed,
  AppNotificationField,
  AppNotificationItem,
} from "../types/notifications";

export class AppBackendAuthError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AppBackendAuthError";
    this.status = status;
  }
}

export class AppBackendRequestError extends Error {
  readonly status?: number;
  /**
   * The raw response body. `message` wraps it with a fallback and status code,
   * which is right for logs but noisy in UI — prefer this when showing a
   * server-authored rejection to a user.
   */
  readonly detail?: string;

  constructor(message: string, status?: number, detail?: string) {
    super(message);
    this.name = "AppBackendRequestError";
    this.status = status;
    this.detail = detail;
  }
}

export class AppBackendPolicyRequiredError extends AppBackendAuthError {
  readonly policyStatus?: AppUserPolicyStatus;

  constructor(message: string, status?: number, policyStatus?: AppUserPolicyStatus) {
    super(message, status);
    this.name = "AppBackendPolicyRequiredError";
    this.policyStatus = policyStatus;
  }
}

type GetUserResponse = {
  user: {
    id: string;
    is_admin: boolean;
    is_merchant: boolean;
    is_organizer: boolean;
    is_improver: boolean;
    is_proposer: boolean;
    is_voter: boolean;
    is_issuer: boolean;
    is_supervisor: boolean;
    is_affiliate: boolean;
    contact_email?: string;
    contact_phone?: string;
    contact_name?: string;
    primary_wallet_address?: string;
    paypal_eth: string;
    last_redemption: number;
    accepted_privacy_policy: boolean;
    accepted_privacy_policy_at?: string | null;
    privacy_policy_version: string;
    mailing_list_opt_in: boolean;
    mailing_list_opt_in_at?: string | null;
    mailing_list_policy_version: string;
    volunteer_list_opt_in?: boolean;
    account_type?: string;
  };
  wallets: Array<{
    id?: number;
    owner: string;
    name: string;
    is_eoa: boolean;
    is_hidden: boolean;
    is_redeemer: boolean;
    is_minter: boolean;
    eoa_address: string;
    smart_address?: string | null;
    smart_index?: number | null;
  }>;
  contacts: Array<{
    id: number;
    owner: string;
    name: string;
    address: string;
    is_favorite: boolean;
    notes?: string;
    user_id?: string | null;
    has_avatar?: boolean;
  }>;
  locations: Array<Record<string, unknown>>;
  improver?: ImproverResponse | null;
};

type ImproverResponse = {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  primary_rewards_account: string;
  active_credentials: string[];
  status: "pending" | "approved" | "rejected";
  created_at: string;
  updated_at: string;
};

type PublicLocationsResponse = {
  locations: Array<Record<string, unknown>>;
};

type TransactionsResponse = {
  transactions: Array<{
    id: string;
    chain_id?: number;
    hash: string;
    amount: string;
    timestamp: number;
    from: string;
    to: string;
    memo?: string;
    type?: string;
  }>;
  total: number;
};

type ClientConfigAddressRef = {
  address: string;
  chain_id: number;
};

type ClientConfigToken = {
  standard?: string;
  name?: string;
  address: string;
  symbol?: string;
  decimals?: number;
  chain_id: number;
};

type ClientConfigAccount = {
  chain_id: number;
  entrypoint_address: string;
  paymaster_address: string;
  account_factory_address: string;
  paymaster_type?: string;
};

type ClientConfigResponse = {
  community: {
    name?: string;
    alias: string;
    primary_token: ClientConfigAddressRef;
    primary_account_factory: ClientConfigAddressRef;
  };
  tokens: Record<string, ClientConfigToken>;
  accounts: Record<string, ClientConfigAccount>;
  chains: Record<string, {
    id: number;
    node: {
      url: string;
      ws_url?: string;
    };
  }>;
  plugins?: Array<{
    url?: string;
  }>;
  scan?: {
    url?: string;
    name?: string;
  };
  extras?: {
    honey_token_address?: unknown;
    honeyTokenAddress?: unknown;
    honey_address?: unknown;
    honeyAddress?: unknown;
    honey_decimals?: unknown;
    honeyDecimals?: unknown;
    byusd_token_address?: unknown;
    byusdTokenAddress?: unknown;
    byusd_address?: unknown;
    byusdAddress?: unknown;
    byusd_decimals?: unknown;
    byusdDecimals?: unknown;
    zapper_address?: unknown;
    zapperAddress?: unknown;
    zapper_contract_address?: unknown;
    zapperContractAddress?: unknown;
    faucet_address?: unknown;
    faucetAddress?: unknown;
    backing_assets?: unknown;
    backingAssets?: unknown;
  };
  version?: number | string;
  features?: {
    migration_banner?: boolean;
    sends_enabled?: boolean;
    redemptions_enabled?: boolean;
    workflow_payouts_enabled?: boolean;
    merchant_payments_enabled?: boolean;
    volunteer_events_enabled?: boolean;
  };
  migration?: {
    state?: string;
    message?: string;
    cutover_started_at?: string | null;
  };
};

type ClientVersionResponse = {
  schema_version: number;
  server_time: string;
  config_version: string;
  platform: string;
  status: AppClientVersionPolicy["status"];
  minimum?: { version?: string; build?: number };
  recommended?: { version?: string; build?: number };
  current?: { version?: string; build?: number };
  force_update?: boolean;
  maintenance?: boolean;
  update_url?: string;
  message?: string;
  features?: {
    dynamic_config_required?: boolean;
    celo_required?: boolean;
  };
};

type VerifiedEmailResponse = Array<{
  id: string;
  user_id: string;
  email: string;
  status: "verified" | "pending" | "expired";
  verified_at?: string | null;
  verification_sent_at?: string | null;
  verification_token_expires_at?: string | null;
  created_at: string;
  updated_at: string;
}>;

type GlobalCredentialTypeResponse = Array<{
  value: string;
  label: string;
  visibility?: "public" | "private" | "unlisted" | null;
  badge_content_type?: string | null;
  badge_data_base64?: string | null;
  created_at: string;
  updated_at?: string | null;
}>;

type CredentialRequestResponse = Array<{
  id: string;
  user_id: string;
  credential_type: string;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
  resolved_at?: string | null;
  resolved_by?: string | null;
  created_at: string;
  updated_at: string;
  requester_name: string;
  requester_first_name: string;
  requester_last_name: string;
  requester_email: string;
}>;

type WorkflowResponse = {
  id: string;
  series_id: string;
  workflow_state_id?: string | null;
  proposer_id: string;
  title: string;
  description: string;
  recurrence: "one_time" | "daily" | "weekly" | "monthly";
  recurrence_end_at?: number | null;
  start_at: number;
  status:
    | "pending"
    | "approved"
    | "rejected"
    | "in_progress"
    | "completed"
    | "paid_out"
    | "blocked"
    | "expired"
    | "failed"
    | "skipped"
    | "deleted";
  is_start_blocked: boolean;
  blocked_by_workflow_id?: string | null;
  total_bounty: number;
  weekly_bounty_requirement: number;
  budget_weekly_deducted: number;
  budget_one_time_deducted: number;
  vote_quorum_reached_at?: number | null;
  vote_finalize_at?: number | null;
  vote_finalized_at?: number | null;
  vote_finalized_by_user_id?: string | null;
  vote_decision?: "approve" | "deny" | "admin_approve" | null;
  supervisor_required: boolean;
  supervisor_user_id?: string | null;
  supervisor_bounty: number;
  supervisor_data_fields?: Array<{ key: string; value: string }> | null;
  supervisor_paid_out_at?: number | null;
  supervisor_payout_error?: string | null;
  supervisor_payout_last_try_at?: number | null;
  supervisor_retry_requested_at?: number | null;
  supervisor_retry_requested_by?: string | null;
  supervisor_title?: string | null;
  supervisor_organization?: string | null;
  created_at: number;
  updated_at: number;
  roles: Array<{
    id: string;
    workflow_id: string;
    title: string;
    required_credentials: string[];
  }>;
  steps: Array<{
    id: string;
    workflow_id: string;
    step_order: number;
    title: string;
    description: string;
    bounty: number;
    allow_step_not_possible: boolean;
    role_id?: string | null;
    assigned_improver_id?: string | null;
    assigned_improver_name?: string | null;
    status: "locked" | "available" | "in_progress" | "completed" | "paid_out";
    started_at?: number | null;
    completed_at?: number | null;
    payout_error?: string | null;
    payout_last_try_at?: number | null;
    retry_requested_at?: number | null;
    retry_requested_by?: string | null;
    submission?: {
      id: string;
      workflow_id: string;
      step_id: string;
      improver_id: string;
      step_not_possible: boolean;
      step_not_possible_details?: string | null;
      item_responses: Array<{
        item_id: string;
        photo_urls?: string[];
        photo_ids?: string[];
        photos?: Array<{
          id: string;
          workflow_id: string;
          step_id: string;
          item_id: string;
          submission_id: string;
          file_name: string;
          content_type: string;
          size_bytes: number;
          created_at: number;
        }>;
        written_response?: string | null;
        dropdown_value?: string | null;
      }>;
      submitted_at: number;
      updated_at: number;
    } | null;
    work_items: Array<{
      id: string;
      step_id: string;
      item_order: number;
      title: string;
      description: string;
      optional: boolean;
      requires_photo: boolean;
      camera_capture_only: boolean;
      photo_required_count: number;
      photo_allow_any_count: boolean;
      photo_aspect_ratio: "vertical" | "square" | "horizontal";
      requires_written_response: boolean;
      requires_dropdown: boolean;
      dropdown_options: Array<{
        value: string;
        label: string;
        requires_written_response: boolean;
        requires_photo_attachment?: boolean;
        camera_capture_only?: boolean;
        photo_instructions?: string;
        notify_email_count?: number;
        send_pictures_with_email?: boolean;
      }>;
      dropdown_requires_written_response?: Record<string, boolean>;
    }>;
  }>;
  votes: {
    approve: number;
    deny: number;
    votes_cast: number;
    total_voters: number;
    quorum_reached: boolean;
    quorum_threshold: number;
    quorum_reached_at?: number | null;
    finalize_at?: number | null;
    finalized_at?: number | null;
    decision?: "approve" | "deny" | "admin_approve" | null;
    my_decision?: "approve" | "deny" | null;
  };
};

type ImproverWorkflowStepSummaryResponse = {
  id: string;
  step_order: number;
  title: string;
  status: WorkflowResponse["steps"][number]["status"];
};

type ImproverWorkflowListItemResponse = {
  id: string;
  series_id: string;
  workflow_state_id?: string | null;
  proposer_id: string;
  title: string;
  description: string;
  recurrence: WorkflowResponse["recurrence"];
  recurrence_end_at?: number | null;
  start_at: number;
  status: WorkflowResponse["status"];
  is_start_blocked: boolean;
  blocked_by_workflow_id?: string | null;
  total_bounty: number;
  weekly_bounty_requirement: number;
  created_at: number;
  updated_at: number;
  vote_decision?: WorkflowResponse["vote_decision"];
  approved_at?: number | null;
  is_manager: boolean;
  is_manager_eligible: boolean;
  has_claimed_step: boolean;
  has_active_claimed_step: boolean;
  assigned_steps?: ImproverWorkflowStepSummaryResponse[] | null;
  claimable_step?: ImproverWorkflowStepSummaryResponse | null;
};

type ImproverWorkflowFeedResponse = {
  active_credentials: string[];
  workflows: ImproverWorkflowListItemResponse[];
  total?: number;
  page?: number;
  count?: number;
};

type ImproverAbsencePeriodResponse = Array<{
  id: string;
  improver_id: string;
  series_id: string;
  step_order: number;
  absent_from: number;
  absent_until: number;
  created_at: number;
  updated_at: number;
}>;

type ImproverAbsencePeriodCreateResponse = {
  absence: {
    id: string;
    improver_id: string;
    series_id: string;
    step_order: number;
    absent_from: number;
    absent_until: number;
    created_at: number;
    updated_at: number;
  };
  released_count: number;
  skipped_count: number;
};

type ImproverAbsencePeriodDeleteResponse = {
  id: string;
};

type ImproverWorkflowSeriesUnclaimResponse = {
  series_id: string;
  step_order: number;
  released_count: number;
  skipped_count: number;
};

type PonderEntryResponse = {
  id: number;
  address: string;
  type?: string;
  data?: string;
  token?: string;
  active?: boolean;
  preference_enabled?: boolean;
  device_registered?: boolean;
};

type PonderResponse = PonderEntryResponse[] | null;

type PushNotificationSyncOptions = {
  installationID?: string;
  preferenceEnabled?: boolean;
  deviceRegistered?: boolean;
};

type MerchantModeStatusResponse = {
  user_id: string;
  is_merchant: boolean;
  passcode_set: boolean;
  forced_exit_reason?: string;
  device?: {
    id: string;
    user_id: string;
    location_id: number;
    location_name: string;
    wallet_address: string;
    location_active?: boolean;
    location_approved?: boolean;
    display_name: string;
    platform: string;
    app_version: string;
    merchant_mode_enabled: boolean;
    enabled_at?: string | null;
    disabled_at?: string | null;
    last_seen_at: string;
    created_at: string;
    updated_at: string;
  } | null;
};

type WalletsResponse = Array<{
  id?: number;
  owner: string;
  name: string;
  is_eoa: boolean;
  is_hidden: boolean;
  is_redeemer: boolean;
  is_minter: boolean;
  eoa_address: string;
  smart_address?: string | null;
  smart_index?: number | null;
}>;

type WalletLookupResponse = {
  found?: boolean;
  user_id?: string;
  is_merchant?: boolean;
  merchant_name?: string;
  wallet_name?: string;
  address?: string;
  matched_primary_wallet?: boolean;
  matched_payment_wallet?: boolean;
  pay_to_address?: string;
  tip_to_address?: string;
};

type AccountDeletionPreviewResponse = {
  user_id: string;
  status: "active" | "scheduled_for_deletion" | "ready_for_manual_purge";
  delete_date?: string | null;
  requested_at?: string | null;
  can_cancel: boolean;
  primary_wallet_address: string;
  wallet_addresses: string[];
  counts: {
    wallets: number;
    contacts: number;
    locations: number;
    location_hours: number;
    location_wallets: number;
    ponder_subscriptions: number;
    verified_emails: number;
    memos: number;
  };
  purge_enabled: boolean;
};

type AccountDeletionStatusResponse = {
  user_id: string;
  status: "active" | "scheduled_for_deletion" | "ready_for_manual_purge";
  delete_date?: string | null;
  requested_at?: string | null;
  canceled_at?: string | null;
  completed_at?: string | null;
  can_cancel: boolean;
  purge_enabled: boolean;
  purge_enabled_by?: string;
};

type UserPolicyStatusResponse = {
  user_id: string;
  active: boolean;
  accepted_privacy_policy: boolean;
  accepted_privacy_policy_at?: string | null;
  privacy_policy_version: string;
  mailing_list_opt_in: boolean;
  mailing_list_opt_in_at?: string | null;
  mailing_list_policy_version: string;
};

export const VOLUNTEER_EVENT_PAGE_SIZE = 20;

/**
 * Public volunteer reads deliberately sit outside the `/events*` tree, which is
 * admin-guarded as a whole. Keeping them on their own prefix means a future
 * router refactor cannot silently flip this boundary in either direction.
 */
const VOLUNTEER_EVENTS_PATH = "/volunteer-events";

/** Signup rejection the UI can act on, rather than a generic request failure. */
export class AppVolunteerSignupError extends Error {
  constructor(
    message: string,
    readonly reason?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AppVolunteerSignupError";
  }
}

/**
 * What to tell someone whose sign-up was refused. A reason this app doesn't
 * know falls back to the server's own message, so a backend that is newer than
 * the bundle still explains itself instead of "please try again" (Dec 6: an old
 * bundle hid "sign the waiver" this way, and people retried 13 times).
 */
function volunteerSignupMessage(reason?: string, serverMessage?: string): string {
  switch (reason) {
    case "full":
      return "This event just filled up. Check back in case a spot opens.";
    case "already_signed_up":
      return "You are already signed up for this event.";
    case "closed":
      return "Sign ups for this event are closed.";
    case "not_internal":
      return "This event is managed outside the SFLuv app. Use its sign up link.";
    case "not_found":
      return "This event is no longer available.";
    case "rate_limited":
      return "Too many sign up attempts. Please wait a moment and try again.";
    case "validation_error":
      return "Some of your account details are missing. Add your name and email in Settings, then try again.";
    case "waivers_required":
      return "Please sign this event's waiver before signing up.";
    case "waiver_updated":
      return "A waiver for this event was just updated. Please review it and sign again.";
    default:
      return serverMessage?.trim() || "Unable to sign you up right now. Please try again.";
  }
}

const POLICY_REQUIRED_HEADER = "X-SFLUV-Auth-Reason";
const POLICY_REQUIRED_REASON = "privacy-policy-required";
const APP_BACKEND_REQUEST_TIMEOUT_MS = 25_000;

/**
 * How long a redemption is waited for.
 *
 * Longer than any other request on purpose. The backend answers a redemption
 * only once its payout has gone out or been given up on, and payouts wait their
 * turn in the faucet's queue: about three minutes in the worst case, more when
 * a rescan is first checked against the chain. The old 25-second cap gave up
 * long before that, so a perk that was on its way was reported as failed while
 * its code was already spent.
 */
const REDEEM_REQUEST_TIMEOUT_MS = 300_000;

/** What to say when the outcome of a redemption is not known. */
const REDEEM_OUTCOME_UNKNOWN_MESSAGE =
  "This is taking longer than usual, and your perk may still be on its way. Check your wallet in a few minutes. If it hasn't arrived, scan this code again: a code is never paid twice, and one whose perk never went out opens back up.";

/**
 * The ceiling for a multipart attachment upload.
 *
 * Ten files of 25 MB over a phone uplink is minutes of work, so this is sized
 * for the worst allowed case rather than the common one. It is still a ceiling:
 * a stalled connection fails here rather than hanging forever.
 */
const ATTACHMENT_UPLOAD_TIMEOUT_MS = 240_000;

/**
 * A request init that may override the shared timeout.
 *
 * Kept as our own type rather than widening RequestInit, so the override is
 * visible at the call sites that use it and absent everywhere else.
 */
type AppRequestInit = RequestInit & { timeoutMs?: number };

/**
 * An unrecognised tier is treated as no tier rather than rendered blindly: a
 * backend that grows a fifth rung must not make an older app draw a modal it
 * has no copy for.
 */
function normalizeW9Tier(tier: string): AppW9Tier | null {
  switch (tier) {
    case "notice_400":
    case "warning_500":
    case "escrow_600":
    case "blocked":
      return tier;
    default:
      return null;
  }
}

function endpoint(path: string): string {
  return `${mobileConfig.appBackendURL.replace(/\/+$/, "")}${path}`;
}

/**
 * What was sent for each response, so throwRequestError can report a failure
 * with its route and request id without every call site passing them along.
 */
const requestRecords = new WeakMap<Response, RequestRecord>();

/**
 * Every request to the app backend goes through here. Each one carries a fresh
 * X-Request-Id, which the backend prints in its logs, and leaves a step in the
 * Sentry trail; see services/observability.ts.
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutID = setTimeout(() => controller.abort(), timeoutMs);
  const requestId = newRequestId();
  const method = (options.method ?? "GET").toUpperCase();
  const target = routeTemplate(url);
  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      ...options,
      headers: { ...(options.headers as Record<string, string> | undefined), [REQUEST_ID_HEADER]: requestId },
      signal: options.signal ?? controller.signal,
    });
    const record: RequestRecord = {
      kind: "backend",
      method,
      target,
      status: response.status,
      durationMs: Date.now() - startedAt,
      requestId,
    };
    requestRecords.set(response, record);
    recordRequest(record);
    return response;
  } catch (error) {
    recordRequest({
      kind: "backend",
      method,
      target,
      durationMs: Date.now() - startedAt,
      requestId,
      failure: (error as Error)?.name === "AbortError" ? "timed out" : "no response",
    });
    throw error;
  } finally {
    clearTimeout(timeoutID);
  }
}

async function readResponseDetail(response: Response): Promise<string> {
  try {
    const body = await response.text();
    return body.trim();
  } catch {
    return "";
  }
}

async function throwRequestError(response: Response, fallbackMessage: string): Promise<never> {
  const detail = await readResponseDetail(response);
  // Reaching here means the caller treats this answer as a failure, which is
  // exactly the set worth reporting: deliberate 404s are handled before this.
  const record = requestRecords.get(response);
  if (record) {
    reportRequestFailure({ ...record, detail });
  }
  const message = detail ? `${fallbackMessage} (${response.status}): ${detail}` : `${fallbackMessage} (${response.status}).`;
  throw new AppBackendRequestError(message, response.status, detail || undefined);
}

/**
 * Reports a response the caller treats as a failure, for a caller that answers
 * with an outcome rather than throwing. Same report as throwRequestError.
 */
async function reportFailedResponse(response: Response): Promise<void> {
  const detail = await readResponseDetail(response);
  const record = requestRecords.get(response);
  if (record) {
    reportRequestFailure({ ...record, detail });
  }
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function mapPonderSubscription(
  entry: PonderEntryResponse,
  fallbackType: "merchant" | "push",
  id: number,
): PonderSubscription {
  const type = asString(entry.type, fallbackType);
  const data = asString(entry.data);
  const token = asString(entry.token);
  return {
    id,
    address: entry.address,
    type,
    email: type === "merchant" && data ? data : undefined,
    token: type === "push" && token ? token : undefined,
    active: typeof entry.active === "boolean" ? entry.active : undefined,
    preferenceEnabled:
      typeof entry.preference_enabled === "boolean" ? entry.preference_enabled : undefined,
    deviceRegistered:
      typeof entry.device_registered === "boolean" ? entry.device_registered : undefined,
  };
}

function mapUser(input: GetUserResponse["user"]): AppUser {
  const rawPrimaryWalletAddress = asString(input.primary_wallet_address).trim();
  return {
    id: input.id,
    name: input.contact_name || "SFLUV User",
    primaryWalletAddress: ethers.utils.isAddress(rawPrimaryWalletAddress)
      ? ethers.utils.getAddress(rawPrimaryWalletAddress)
      : undefined,
    contactEmail: input.contact_email,
    contactPhone: input.contact_phone,
    isAdmin: input.is_admin,
    isMerchant: input.is_merchant,
    isOrganizer: input.is_organizer,
    isImprover: input.is_improver,
    isProposer: input.is_proposer,
    isVoter: input.is_voter,
    isIssuer: input.is_issuer,
    isSupervisor: input.is_supervisor,
    isAffiliate: input.is_affiliate,
    paypalEthAddress: input.paypal_eth,
    lastRedemption: input.last_redemption,
    acceptedPrivacyPolicy: input.accepted_privacy_policy === true,
    acceptedPrivacyPolicyAt:
      typeof input.accepted_privacy_policy_at === "string"
        ? input.accepted_privacy_policy_at
        : undefined,
    privacyPolicyVersion: asString(input.privacy_policy_version),
    mailingListOptIn: input.mailing_list_opt_in === true,
    mailingListOptInAt:
      typeof input.mailing_list_opt_in_at === "string"
        ? input.mailing_list_opt_in_at
        : undefined,
    mailingListPolicyVersion: asString(input.mailing_list_policy_version),
    // Only the two values the backend writes are honoured. Anything else —
    // including the empty string an older backend sends — is left undefined
    // rather than guessed at, because the merchant path is the locked-down one.
    accountType:
      input.account_type === "merchant" || input.account_type === "regular" ? input.account_type : undefined,
    // Separate from the account-level mailing list. Undefined means the backend
    // has not told us yet, which is not the same as "opted out".
    volunteerListOptIn:
      typeof input.volunteer_list_opt_in === "boolean" ? input.volunteer_list_opt_in : undefined,
  };
}

function mapUserPolicyStatus(input: UserPolicyStatusResponse): AppUserPolicyStatus {
  return {
    userId: input.user_id,
    active: input.active === true,
    acceptedPrivacyPolicy: input.accepted_privacy_policy === true,
    acceptedPrivacyPolicyAt:
      typeof input.accepted_privacy_policy_at === "string"
        ? input.accepted_privacy_policy_at
        : undefined,
    privacyPolicyVersion: asString(input.privacy_policy_version),
    mailingListOptIn: input.mailing_list_opt_in === true,
    mailingListOptInAt:
      typeof input.mailing_list_opt_in_at === "string"
        ? input.mailing_list_opt_in_at
        : undefined,
    mailingListPolicyVersion: asString(input.mailing_list_policy_version),
  };
}

function configKey(ref: ClientConfigAddressRef): string {
  return `${ref.chain_id}:${ref.address.trim().toLowerCase()}`;
}

function sameAddress(left?: string, right?: string): boolean {
  if (!left || !right) {
    return false;
  }
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function findConfigToken(input: ClientConfigResponse, ref: ClientConfigAddressRef): ClientConfigToken {
  const exact = input.tokens?.[configKey(ref)];
  if (exact) {
    return exact;
  }
  const token = Object.values(input.tokens ?? {}).find(
    (candidate) => candidate.chain_id === ref.chain_id && sameAddress(candidate.address, ref.address),
  );
  if (!token) {
    throw new AppBackendRequestError(`App configuration is missing token ${configKey(ref)}.`);
  }
  return token;
}

function findConfigTokenBySymbol(input: ClientConfigResponse, symbol: string): ClientConfigToken | undefined {
  const normalizedSymbol = symbol.trim().toLowerCase();
  return Object.values(input.tokens ?? {}).find(
    (candidate) => candidate.symbol?.trim().toLowerCase() === normalizedSymbol,
  );
}

function findConfigAccount(input: ClientConfigResponse, ref: ClientConfigAddressRef): ClientConfigAccount {
  const exact = input.accounts?.[configKey(ref)];
  if (exact) {
    return exact;
  }
  const account = Object.values(input.accounts ?? {}).find(
    (candidate) => candidate.chain_id === ref.chain_id && sameAddress(candidate.account_factory_address, ref.address),
  );
  if (!account) {
    throw new AppBackendRequestError(`App configuration is missing account factory ${configKey(ref)}.`);
  }
  return account;
}

function firstPluginURL(input: ClientConfigResponse): string {
  const plugin = input.plugins?.find((entry) => typeof entry?.url === "string" && entry.url.startsWith("http"));
  return plugin?.url || mobileConfig.appOrigin;
}

function readConfigAddress(value: unknown, label: string): string | undefined {
  let raw = "";
  if (typeof value === "string") {
    raw = value.trim();
  } else if (value && typeof value === "object") {
    const address = (value as { address?: unknown }).address;
    raw = typeof address === "string" ? address.trim() : "";
  }
  if (!raw) {
    return undefined;
  }
  if (!ethers.utils.isAddress(raw)) {
    throw new AppBackendRequestError(`Invalid ${label} address in app configuration.`);
  }
  return ethers.utils.getAddress(raw);
}

function findExtraAddress(input: ClientConfigResponse, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const address = readConfigAddress(input.extras?.[key as keyof NonNullable<ClientConfigResponse["extras"]>], `extras.${key}`);
    if (address) {
      return address;
    }
  }
  return undefined;
}

function findExtraString(input: ClientConfigResponse, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = input.extras?.[key as keyof NonNullable<ClientConfigResponse["extras"]>];
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }
  return undefined;
}

function findExtraNumber(input: ClientConfigResponse, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = input.extras?.[key as keyof NonNullable<ClientConfigResponse["extras"]>];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return undefined;
}

function findExtraAddressList(input: ClientConfigResponse, ...keys: string[]): string[] {
  for (const key of keys) {
    const value = input.extras?.[key as keyof NonNullable<ClientConfigResponse["extras"]>];
    if (Array.isArray(value)) {
      return value
        .map((entry) => readConfigAddress(entry, `extras.${key}`))
        .filter((entry): entry is string => Boolean(entry));
    }
    if (typeof value === "string" && value.trim()) {
      return value
        .split(/[,\s;]+/)
        .map((entry) => readConfigAddress(entry, `extras.${key}`))
        .filter((entry): entry is string => Boolean(entry));
    }
  }
  return [];
}

function normalizePaymasterType(value?: string): "cw-safe" {
  const normalized = value?.trim().toLowerCase();
  if (!normalized || normalized === "cw-safe" || normalized === "cwsafe") {
    return "cw-safe";
  }
  throw new AppBackendRequestError(`Unsupported paymaster type "${value}" in app configuration.`);
}

function mapClientConfig(input: ClientConfigResponse): AppClientConfig {
  const primaryToken = input.community?.primary_token;
  const primaryFactory = input.community?.primary_account_factory;
  if (!primaryToken?.address || !primaryToken.chain_id) {
    throw new AppBackendRequestError("App configuration is missing community.primary_token.");
  }
  if (!primaryFactory?.address || !primaryFactory.chain_id) {
    throw new AppBackendRequestError("App configuration is missing community.primary_account_factory.");
  }

  const token = findConfigToken(input, primaryToken);
  const account = findConfigAccount(input, primaryFactory);
  const chain = input.chains?.[String(primaryToken.chain_id)];
  const nodeURL = chain?.node?.url?.trim();
  if (!nodeURL) {
    throw new AppBackendRequestError(`App configuration is missing chains.${primaryToken.chain_id}.node.url.`);
  }
  const engineURL = nodeURL.replace(/\/+$/, "");
  // The CW engine client appends `/v1/rpc/${paymaster}` for sponsorship + sending.
  const bundlerURL = `${engineURL}/v1/rpc/${account.paymaster_address}`;
  // Reads (eth_getCode/eth_getBalance/...) must use a full node RPC: the engine
  // 404s those methods. Prefer the backend-provided rpc_url (RPC_URL env),
  // falling back to the engine only if none is configured.
  const rpcURL = findExtraString(input, "rpc_url", "rpcUrl") || bundlerURL;
  if (typeof token.decimals !== "number" || !Number.isFinite(token.decimals)) {
    throw new AppBackendRequestError(`App configuration is missing decimals for token ${configKey(primaryToken)}.`);
  }
  const byusd = findConfigTokenBySymbol(input, "BYUSD");
  const honey = findConfigTokenBySymbol(input, "HONEY");
  const byusdTokenAddress = byusd ? ethers.utils.getAddress(byusd.address) :
    findExtraAddress(input, "byusd_token_address", "byusdTokenAddress", "byusd_address", "byusdAddress");
  const honeyTokenAddress = honey ? ethers.utils.getAddress(honey.address) :
    findExtraAddress(input, "honey_token_address", "honeyTokenAddress", "honey_address", "honeyAddress");

  return {
    schemaVersion: 1,
    configVersion: input.version === undefined ? "unknown" : String(input.version),
    environment: asString(input.community?.alias, "citizenwallet"),
    activeChainId: primaryToken.chain_id,
    chainName: asString(input.community?.name, `Chain ${primaryToken.chain_id}`),
    rpcURL,
    tokenAddress: ethers.utils.getAddress(token.address),
    tokenDecimals: token.decimals,
    tokenSymbol: asString(token.symbol, asString(token.name, "Token")),
    explorerURL: typeof input.scan?.url === "string" && input.scan.url.trim() ? input.scan.url.trim() : undefined,
    appOrigin: firstPluginURL(input),
    alias: asString(input.community?.alias),
    byusdTokenAddress,
    byusdDecimals: byusd?.decimals ?? findExtraNumber(input, "byusd_decimals", "byusdDecimals"),
    honeyTokenAddress,
    honeyDecimals: honey?.decimals ?? findExtraNumber(input, "honey_decimals", "honeyDecimals"),
    zapperAddress: findExtraAddress(input, "zapper_address", "zapperAddress", "zapper_contract_address", "zapperContractAddress"),
    faucetAddress: findExtraAddress(input, "faucet_address", "faucetAddress"),
    backingAssets: findExtraAddressList(input, "backing_assets", "backingAssets"),
    maxSmartAccountScan: mobileConfig.maxSmartAccountScan,
    wallet: {
      entryPoint: ethers.utils.getAddress(account.entrypoint_address),
      accountFactory: ethers.utils.getAddress(account.account_factory_address),
      paymasterAddress: ethers.utils.getAddress(account.paymaster_address),
      paymasterType: normalizePaymasterType(account.paymaster_type),
      backendURL: engineURL,
      backendKind: "cw-engine",
    },
    features: {
      migrationBanner: input.features?.migration_banner === true,
      sendsEnabled: input.features?.sends_enabled !== false,
      redemptionsEnabled: input.features?.redemptions_enabled !== false,
      workflowPayoutsEnabled: input.features?.workflow_payouts_enabled !== false,
      merchantPaymentsEnabled: input.features?.merchant_payments_enabled !== false,
      // Opt-in rather than opt-out: the volunteer tab changes the bottom nav for
      // every user, so an older backend that has never heard of it must not
      // surface a tab pointing at endpoints it cannot serve.
      volunteerEventsEnabled: input.features?.volunteer_events_enabled === true,
    },
    migration: {
      state: asString(input.migration?.state, "pre_cutover"),
      message: asString(input.migration?.message),
      cutoverStartedAt:
        typeof input.migration?.cutover_started_at === "string" ? input.migration.cutover_started_at : null,
    },
  };
}

function mapClientVersion(input: ClientVersionResponse): AppClientVersionPolicy {
  return {
    schemaVersion: input.schema_version,
    serverTime: asString(input.server_time),
    configVersion: asString(input.config_version),
    platform: asString(input.platform),
    status: input.status || "ok",
    minimum: {
      version: asString(input.minimum?.version),
      build: asNumber(input.minimum?.build),
    },
    recommended: {
      version: asString(input.recommended?.version),
      build: asNumber(input.recommended?.build),
    },
    current: {
      version: asString(input.current?.version),
      build: asNumber(input.current?.build),
    },
    forceUpdate: input.force_update === true,
    maintenance: input.maintenance === true,
    updateUrl: asString(input.update_url),
    message: asString(input.message),
    features: {
      dynamicConfigRequired: input.features?.dynamic_config_required === true,
      celoRequired: input.features?.celo_required === true,
    },
  };
}

function mapImprover(input: ImproverResponse): AppImprover {
  return {
    userId: input.user_id,
    firstName: input.first_name,
    lastName: input.last_name,
    email: input.email,
    primaryRewardsAccount: input.primary_rewards_account,
    activeCredentials: Array.isArray(input.active_credentials) ? input.active_credentials : [],
    status: input.status,
    createdAt: input.created_at,
    updatedAt: input.updated_at,
  };
}

function normalizeCredentialVisibility(
  value: unknown,
): AppGlobalCredentialType["visibility"] {
  return value === "private" || value === "unlisted" ? value : "public";
}

function mapGlobalCredentialType(
  input: GlobalCredentialTypeResponse[number],
): AppGlobalCredentialType {
  return {
    value: input.value,
    label: input.label,
    visibility: normalizeCredentialVisibility(input.visibility),
    badgeContentType:
      typeof input.badge_content_type === "string" ? input.badge_content_type : undefined,
    badgeDataBase64:
      typeof input.badge_data_base64 === "string" ? input.badge_data_base64 : undefined,
    createdAt: input.created_at,
    updatedAt: typeof input.updated_at === "string" ? input.updated_at : undefined,
  };
}

function mapCredentialRequest(
  input: CredentialRequestResponse[number],
): AppCredentialRequest {
  return {
    id: input.id,
    userId: input.user_id,
    credentialType: input.credential_type,
    status: input.status,
    requestedAt: input.requested_at,
    resolvedAt: typeof input.resolved_at === "string" ? input.resolved_at : undefined,
    resolvedBy: typeof input.resolved_by === "string" ? input.resolved_by : undefined,
    createdAt: input.created_at,
    updatedAt: input.updated_at,
    requesterName: input.requester_name,
    requesterFirstName: input.requester_first_name,
    requesterLastName: input.requester_last_name,
    requesterEmail: input.requester_email,
  };
}

function mapWorkflowSubmissionPhoto(
  input: NonNullable<
    NonNullable<
      NonNullable<WorkflowResponse["steps"][number]["submission"]>["item_responses"][number]["photos"]
    >[number]
  >,
) {
  return {
    id: input.id,
    workflowId: input.workflow_id,
    stepId: input.step_id,
    itemId: input.item_id,
    submissionId: input.submission_id,
    fileName: input.file_name,
    contentType: input.content_type,
    sizeBytes: input.size_bytes,
    createdAt: input.created_at,
  };
}

function mapWorkflowStepItemResponse(
  input: NonNullable<
    NonNullable<WorkflowResponse["steps"][number]["submission"]>["item_responses"]
  >[number],
) {
  return {
    itemId: input.item_id,
    photoUrls: Array.isArray(input.photo_urls) ? input.photo_urls : undefined,
    photoIds: Array.isArray(input.photo_ids) ? input.photo_ids : undefined,
    photos: Array.isArray(input.photos)
      ? input.photos.map(mapWorkflowSubmissionPhoto)
      : undefined,
    writtenResponse:
      typeof input.written_response === "string" ? input.written_response : undefined,
    dropdownValue:
      typeof input.dropdown_value === "string" ? input.dropdown_value : undefined,
  };
}

function mapWorkflowStepSubmission(
  input: NonNullable<WorkflowResponse["steps"][number]["submission"]>,
) {
  return {
    id: input.id,
    workflowId: input.workflow_id,
    stepId: input.step_id,
    improverId: input.improver_id,
    stepNotPossible: input.step_not_possible === true,
    stepNotPossibleDetails:
      typeof input.step_not_possible_details === "string"
        ? input.step_not_possible_details
        : undefined,
    itemResponses: Array.isArray(input.item_responses)
      ? input.item_responses.map(mapWorkflowStepItemResponse)
      : [],
    submittedAt: input.submitted_at,
    updatedAt: input.updated_at,
  };
}

function mapWorkflowDropdownOption(
  input: WorkflowResponse["steps"][number]["work_items"][number]["dropdown_options"][number],
) {
  return {
    value: input.value,
    label: input.label,
    requiresWrittenResponse: input.requires_written_response === true,
    requiresPhotoAttachment: input.requires_photo_attachment === true,
    cameraCaptureOnly: input.camera_capture_only === true,
    photoInstructions:
      typeof input.photo_instructions === "string" ? input.photo_instructions : undefined,
    notifyEmailCount:
      typeof input.notify_email_count === "number" ? input.notify_email_count : undefined,
    sendPicturesWithEmail: input.send_pictures_with_email === true,
  };
}

function normalizePhotoAspectRatio(
  value: unknown,
): "vertical" | "square" | "horizontal" {
  return value === "vertical" || value === "horizontal" ? value : "square";
}

function mapWorkflowWorkItem(
  input: WorkflowResponse["steps"][number]["work_items"][number],
) {
  return {
    id: input.id,
    stepId: input.step_id,
    itemOrder: input.item_order,
    title: input.title,
    description: input.description,
    optional: input.optional === true,
    requiresPhoto: input.requires_photo === true,
    cameraCaptureOnly: input.camera_capture_only === true,
    photoRequiredCount: input.photo_required_count,
    photoAllowAnyCount: input.photo_allow_any_count === true,
    photoAspectRatio: normalizePhotoAspectRatio(input.photo_aspect_ratio),
    requiresWrittenResponse: input.requires_written_response === true,
    requiresDropdown: input.requires_dropdown === true,
    dropdownOptions: Array.isArray(input.dropdown_options)
      ? input.dropdown_options.map(mapWorkflowDropdownOption)
      : [],
    dropdownRequiresWrittenResponse:
      input.dropdown_requires_written_response &&
      typeof input.dropdown_requires_written_response === "object"
        ? input.dropdown_requires_written_response
        : {},
  };
}

function mapWorkflowStep(input: WorkflowResponse["steps"][number]) {
  return {
    id: input.id,
    workflowId: input.workflow_id,
    stepOrder: input.step_order,
    title: input.title,
    description: input.description,
    bounty: input.bounty,
    allowStepNotPossible: input.allow_step_not_possible === true,
    roleId: typeof input.role_id === "string" ? input.role_id : undefined,
    assignedImproverId:
      typeof input.assigned_improver_id === "string" ? input.assigned_improver_id : undefined,
    assignedImproverName:
      typeof input.assigned_improver_name === "string"
        ? input.assigned_improver_name
        : undefined,
    status: input.status,
    startedAt: typeof input.started_at === "number" ? input.started_at : undefined,
    completedAt:
      typeof input.completed_at === "number" ? input.completed_at : undefined,
    payoutError:
      typeof input.payout_error === "string" ? input.payout_error : undefined,
    payoutLastTryAt:
      typeof input.payout_last_try_at === "number" ? input.payout_last_try_at : undefined,
    retryRequestedAt:
      typeof input.retry_requested_at === "number"
        ? input.retry_requested_at
        : undefined,
    retryRequestedBy:
      typeof input.retry_requested_by === "string" ? input.retry_requested_by : undefined,
    submission: input.submission ? mapWorkflowStepSubmission(input.submission) : undefined,
    workItems: Array.isArray(input.work_items)
      ? input.work_items.map(mapWorkflowWorkItem)
      : [],
  };
}

function mapWorkflowVotes(input: WorkflowResponse["votes"]) {
  return {
    approve: input.approve,
    deny: input.deny,
    votesCast: input.votes_cast,
    totalVoters: input.total_voters,
    quorumReached: input.quorum_reached === true,
    quorumThreshold: input.quorum_threshold,
    quorumReachedAt:
      typeof input.quorum_reached_at === "number" ? input.quorum_reached_at : undefined,
    finalizeAt:
      typeof input.finalize_at === "number" ? input.finalize_at : undefined,
    finalizedAt:
      typeof input.finalized_at === "number" ? input.finalized_at : undefined,
    decision: input.decision,
    myDecision: input.my_decision,
  };
}

function mapWorkflow(input: WorkflowResponse): AppWorkflow {
  return {
    id: input.id,
    seriesId: input.series_id,
    workflowStateId:
      typeof input.workflow_state_id === "string" ? input.workflow_state_id : undefined,
    proposerId: input.proposer_id,
    title: input.title,
    description: input.description,
    recurrence: input.recurrence,
    recurrenceEndAt:
      typeof input.recurrence_end_at === "number" ? input.recurrence_end_at : undefined,
    startAt: input.start_at,
    status: input.status,
    isStartBlocked: input.is_start_blocked === true,
    blockedByWorkflowId:
      typeof input.blocked_by_workflow_id === "string"
        ? input.blocked_by_workflow_id
        : undefined,
    totalBounty: input.total_bounty,
    weeklyBountyRequirement: input.weekly_bounty_requirement,
    budgetWeeklyDeducted: input.budget_weekly_deducted,
    budgetOneTimeDeducted: input.budget_one_time_deducted,
    voteQuorumReachedAt:
      typeof input.vote_quorum_reached_at === "number"
        ? input.vote_quorum_reached_at
        : undefined,
    voteFinalizeAt:
      typeof input.vote_finalize_at === "number" ? input.vote_finalize_at : undefined,
    voteFinalizedAt:
      typeof input.vote_finalized_at === "number" ? input.vote_finalized_at : undefined,
    voteFinalizedByUserId:
      typeof input.vote_finalized_by_user_id === "string"
        ? input.vote_finalized_by_user_id
        : undefined,
    voteDecision: input.vote_decision,
    supervisorRequired: input.supervisor_required === true,
    supervisorUserId:
      typeof input.supervisor_user_id === "string" ? input.supervisor_user_id : undefined,
    supervisorBounty: input.supervisor_bounty,
    supervisorDataFields: Array.isArray(input.supervisor_data_fields)
      ? input.supervisor_data_fields.map((field) => ({
          key: field.key,
          value: field.value,
        }))
      : [],
    supervisorPaidOutAt:
      typeof input.supervisor_paid_out_at === "number"
        ? input.supervisor_paid_out_at
        : undefined,
    supervisorPayoutError:
      typeof input.supervisor_payout_error === "string"
        ? input.supervisor_payout_error
        : undefined,
    supervisorPayoutLastTryAt:
      typeof input.supervisor_payout_last_try_at === "number"
        ? input.supervisor_payout_last_try_at
        : undefined,
    supervisorRetryRequestedAt:
      typeof input.supervisor_retry_requested_at === "number"
        ? input.supervisor_retry_requested_at
        : undefined,
    supervisorRetryRequestedBy:
      typeof input.supervisor_retry_requested_by === "string"
        ? input.supervisor_retry_requested_by
        : undefined,
    supervisorTitle:
      typeof input.supervisor_title === "string" ? input.supervisor_title : undefined,
    supervisorOrganization:
      typeof input.supervisor_organization === "string"
        ? input.supervisor_organization
        : undefined,
    createdAt: input.created_at,
    updatedAt: input.updated_at,
    roles: Array.isArray(input.roles)
      ? input.roles.map((role) => ({
          id: role.id,
          workflowId: role.workflow_id,
          title: role.title,
          requiredCredentials: Array.isArray(role.required_credentials)
            ? role.required_credentials
            : [],
        }))
      : [],
    steps: Array.isArray(input.steps) ? input.steps.map(mapWorkflowStep) : [],
    votes: mapWorkflowVotes(input.votes),
  };
}

function mapImproverWorkflowStepSummary(
  input: ImproverWorkflowStepSummaryResponse,
): AppImproverWorkflowListItem["assignedSteps"][number] {
  return {
    id: input.id,
    stepOrder: input.step_order,
    title: input.title,
    status: input.status,
  };
}

function mapImproverWorkflowListItem(
  input: ImproverWorkflowListItemResponse,
): AppImproverWorkflowListItem {
  return {
    id: input.id,
    seriesId: input.series_id,
    workflowStateId:
      typeof input.workflow_state_id === "string" ? input.workflow_state_id : undefined,
    proposerId: input.proposer_id,
    title: input.title,
    description: input.description,
    recurrence: input.recurrence,
    recurrenceEndAt:
      typeof input.recurrence_end_at === "number" ? input.recurrence_end_at : undefined,
    startAt: input.start_at,
    status: input.status,
    isStartBlocked: input.is_start_blocked === true,
    blockedByWorkflowId:
      typeof input.blocked_by_workflow_id === "string"
        ? input.blocked_by_workflow_id
        : undefined,
    totalBounty: input.total_bounty,
    weeklyBountyRequirement: input.weekly_bounty_requirement,
    createdAt: input.created_at,
    updatedAt: input.updated_at,
    voteDecision: input.vote_decision,
    approvedAt: typeof input.approved_at === "number" ? input.approved_at : undefined,
    isManager: input.is_manager === true,
    isManagerEligible: input.is_manager_eligible === true,
    hasClaimedStep: input.has_claimed_step === true,
    hasActiveClaimedStep: input.has_active_claimed_step === true,
    assignedSteps: Array.isArray(input.assigned_steps)
      ? input.assigned_steps.map(mapImproverWorkflowStepSummary)
      : [],
    claimableStep: input.claimable_step
      ? mapImproverWorkflowStepSummary(input.claimable_step)
      : null,
  };
}

function mapImproverAbsencePeriod(
  input: ImproverAbsencePeriodResponse[number],
): AppImproverAbsencePeriod {
  return {
    id: input.id,
    improverId: input.improver_id,
    seriesId: input.series_id,
    stepOrder: input.step_order,
    absentFrom: input.absent_from,
    absentUntil: input.absent_until,
    createdAt: input.created_at,
    updatedAt: input.updated_at,
  };
}

/**
 * Volunteer event mapping.
 *
 * These read defensively on purpose: the volunteer contract is shared with the
 * web client and is still being ratified by the app backend, so a partial
 * payload should degrade to a less detailed card rather than crash the tab.
 */
function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function readOptionalNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

/**
 * Photo and logo URLs come back root-relative when the backend's
 * PUBLIC_BACKEND_URL is unset (local dev, mostly). React Native's <Image> cannot
 * resolve those — there is no document base — so anchor them to the API host.
 */
function absoluteBackendURL(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  if (!value.startsWith("/")) {
    return value;
  }
  return `${mobileConfig.appBackendURL.replace(/\/+$/, "")}${value}`;
}

function mapVolunteerOrganizer(input: unknown): AppVolunteerOrganizer {
  const record = readRecord(input);
  const type = record.type === "affiliate" ? "affiliate" : "sfluv";
  return {
    type,
    organizationId: readOptionalNumber(record.organization_id) ?? null,
    name: asString(record.name, type === "affiliate" ? "Affiliate organization" : "SFLuv"),
    logoUrl: absoluteBackendURL(readOptionalString(record.logo_url)) ?? null,
  };
}

function mapVolunteerCoverPhotos(input: unknown): AppVolunteerCoverPhoto[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .map((entry): AppVolunteerCoverPhoto | null => {
      if (typeof entry === "string") {
        const direct = absoluteBackendURL(entry.trim());
        return direct ? { url: direct } : null;
      }
      const record = readRecord(entry);
      const url = absoluteBackendURL(readOptionalString(record.url));
      if (!url) {
        return null;
      }
      return {
        url,
        width: readOptionalNumber(record.width) ?? null,
        height: readOptionalNumber(record.height) ?? null,
      };
    })
    .filter((photo): photo is AppVolunteerCoverPhoto => Boolean(photo));
}

function mapVolunteerRecurrence(input: unknown): AppVolunteerRecurrence | null {
  const record = readRecord(input);
  const frequency = record.frequency;
  if (frequency !== "daily" && frequency !== "weekly" && frequency !== "monthly") {
    return null;
  }
  const monthlyMode =
    record.monthly_mode === "day_of_month" || record.monthly_mode === "day_of_week"
      ? record.monthly_mode
      : null;
  const interval = readOptionalNumber(record.interval) ?? 1;
  const weekdays = Array.isArray(record.weekdays)
    ? record.weekdays.filter((value): value is string => typeof value === "string")
    : undefined;

  return {
    frequency,
    interval: interval > 0 ? interval : 1,
    weekdays,
    monthlyMode,
    dayOfMonth: readOptionalNumber(record.day_of_month) ?? null,
    weekOfMonth: readOptionalNumber(record.week_of_month) ?? null,
    weekday: readOptionalString(record.weekday) ?? null,
    summary: asString(record.summary, describeVolunteerRecurrence(frequency, interval)),
  };
}

/**
 * Fallback only. The backend is asked to send `recurrence.summary` so the three
 * clients cannot disagree about how a repeat rule reads.
 */
function describeVolunteerRecurrence(
  frequency: AppVolunteerRecurrenceFrequency,
  interval: number,
): string {
  const unit = frequency === "daily" ? "day" : frequency === "weekly" ? "week" : "month";
  return interval > 1 ? `Every ${interval} ${unit}s` : `Every ${unit}`;
}

function mapVolunteerSignup(input: unknown): AppVolunteerSignupInfo {
  const record = readRecord(input);
  const mode =
    record.mode === "internal" || record.mode === "external" || record.mode === "none"
      ? record.mode
      : "none";
  const closedReason = record.closed_reason;
  return {
    mode,
    url: readOptionalString(record.url) ?? null,
    open: typeof record.open === "boolean" ? record.open : mode !== "none",
    closedReason:
      closedReason === "full" ||
      closedReason === "ended" ||
      closedReason === "cancelled" ||
      closedReason === "not_open_yet"
        ? closedReason
        : null,
  };
}

function mapVolunteerViewer(input: unknown): AppVolunteerViewerState | null {
  if (!input || typeof input !== "object") {
    return null;
  }
  const record = readRecord(input);
  return {
    signedUp: record.signed_up === true,
    signupId: readOptionalString(record.signup_id) ?? null,
    redeemed: record.redeemed === true,
    waiversOutstanding: Array.isArray(record.waivers_outstanding)
      ? record.waivers_outstanding.filter((id): id is string => typeof id === "string")
      : [],
  };
}

function mapVolunteerEventWaiverRefs(input: unknown) {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .map((entry) => {
      const record = readRecord(entry);
      return {
        formId: asString(record.form_id),
        slug: asString(record.slug),
        title: asString(record.title),
      };
    })
    .filter((waiver) => waiver.formId !== "" && waiver.title !== "");
}

function toWireWaiverSignatures(signatures: AppEventWaiverSignature[]) {
  return signatures.map((signature) => ({
    form_id: signature.formId,
    version: signature.version,
    signer_name: signature.signerName,
    choice: signature.choice,
    is_minor: signature.isMinor,
    guardian_name: signature.guardianName,
    guardian_relationship: signature.guardianRelationship,
    signature_png: signature.signaturePng,
    guardian_signature_png: signature.guardianSignaturePng,
    esign_consent: signature.esignConsent,
  }));
}

function mapEventWaiver(input: unknown): AppEventWaiver | null {
  const record = readRecord(input);
  const formId = readOptionalString(record.form_id);
  if (!formId) {
    return null;
  }
  const config = readRecord(record.config);
  return {
    formId,
    slug: asString(record.slug),
    title: asString(record.title, "Waiver"),
    summary: asString(record.summary),
    version: readOptionalNumber(record.version) ?? 0,
    body: asString(record.body),
    choicesPrompt: asString(config.choices_prompt),
    choices: Array.isArray(config.choices)
      ? config.choices.map((choice) => {
          const c = readRecord(choice);
          return { id: asString(c.id), label: asString(c.label), description: asString(c.description) };
        })
      : [],
    guardianSection: config.guardian_section === true,
    alreadySigned: record.already_signed === true,
  };
}

function mapVolunteerLocation(input: unknown): AppVolunteerLocation | null {
  if (!input || typeof input !== "object") {
    return null;
  }
  const record = readRecord(input);
  const location: AppVolunteerLocation = {
    id: readOptionalNumber(record.id) ?? null,
    name: readOptionalString(record.name) ?? null,
    // `address` is the pre-Q1 flat form; treat it as the street line if a
    // backend still sends it, so an older payload degrades instead of blanking.
    street: readOptionalString(record.street) ?? readOptionalString(record.address) ?? null,
    city: readOptionalString(record.city) ?? null,
    state: readOptionalString(record.state) ?? null,
    zip: readOptionalString(record.zip) ?? null,
    lat: readOptionalNumber(record.lat) ?? null,
    lng: readOptionalNumber(record.lng) ?? null,
  };

  const hasAnything =
    location.name || location.street || location.city || location.state || location.zip ||
    location.lat !== null || location.lng !== null;
  return hasAnything ? location : null;
}

function mapVolunteerEvent(input: unknown): AppVolunteerEvent | null {
  const record = readRecord(input);
  const id = readOptionalString(record.id);
  if (!id) {
    return null;
  }

  const status = record.status;
  const startAt = asString(record.start_at);
  const endAt = asString(record.end_at, startAt);

  return {
    id,
    seriesId: readOptionalString(record.series_id) ?? null,
    slug: readOptionalString(record.slug) ?? null,
    title: asString(record.title, "Volunteer event"),
    description: asString(record.description),
    coverPhotos: mapVolunteerCoverPhotos(record.cover_photos),
    organizer: mapVolunteerOrganizer(record.organizer),
    startAt,
    endAt,
    timezone: readOptionalString(record.timezone) ?? null,
    recurrence: mapVolunteerRecurrence(record.recurrence),
    maxParticipants: readOptionalNumber(record.max_participants) ?? null,
    signupCount: readOptionalNumber(record.signup_count) ?? null,
    spotsRemaining: readOptionalNumber(record.spots_remaining) ?? null,
    rewardAmountSfluv: readOptionalNumber(record.reward_amount_sfluv) ?? 0,
    signup: mapVolunteerSignup(record.signup),
    qr: {
      live: readRecord(record.qr).live === true,
      liveAt: readOptionalString(readRecord(record.qr).live_at) ?? null,
    },
    status:
      status === "scheduled" || status === "live" || status === "ended" || status === "cancelled"
        ? status
        : "scheduled",
    location: mapVolunteerLocation(record.location),
    viewer: mapVolunteerViewer(record.viewer),
    waivers: mapVolunteerEventWaiverRefs(record.waivers),
  };
}

export const VOLUNTEER_REMINDER_HOUR_OPTIONS = [1, 2, 6, 12, 24, 48];
export const DEFAULT_VOLUNTEER_REMINDER_HOURS = 24;
const MIN_VOLUNTEER_REMINDER_HOURS = 1;
const MAX_VOLUNTEER_REMINDER_HOURS = 168;

function clampVolunteerReminderHours(hours: number): number {
  if (!Number.isFinite(hours)) {
    return DEFAULT_VOLUNTEER_REMINDER_HOURS;
  }
  return Math.min(MAX_VOLUNTEER_REMINDER_HOURS, Math.max(MIN_VOLUNTEER_REMINDER_HOURS, Math.round(hours)));
}

function mapVolunteerReminderPreferences(input: unknown): AppVolunteerReminderPreferences {
  const record = readRecord(input);
  return {
    // Reminders are opt-out, so an unstated value means on.
    enabled: record.enabled !== false,
    hoursBefore: clampVolunteerReminderHours(
      readOptionalNumber(record.hours_before) ?? DEFAULT_VOLUNTEER_REMINDER_HOURS,
    ),
  };
}

function mapVolunteerOrganizerFacets(input: unknown): AppVolunteerOrganizerFacet[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input.map((entry) => ({
    ...mapVolunteerOrganizer(entry),
    eventCount: readOptionalNumber(readRecord(entry).event_count) ?? null,
  }));
}

function mapVolunteerEventPage(input: unknown, fallbackPage: number, fallbackCount: number): AppVolunteerEventPage {
  const record = readRecord(input);
  const rawEvents = Array.isArray(record.events)
    ? record.events
    : Array.isArray(input)
      ? (input as unknown[])
      : [];
  const events = rawEvents
    .map((entry) => mapVolunteerEvent(entry))
    .filter((event): event is AppVolunteerEvent => Boolean(event));
  const count = readOptionalNumber(record.count) ?? fallbackCount;

  return {
    events,
    page: readOptionalNumber(record.page) ?? fallbackPage,
    count,
    hasMore: typeof record.has_more === "boolean" ? record.has_more : events.length >= count,
    total: readOptionalNumber(record.total) ?? null,
    organizers: mapVolunteerOrganizerFacets(record.organizers),
  };
}

function mapImproverNotification(input: unknown): AppImproverNotification | null {
  const record = readRecord(input);
  const key = readOptionalString(record.key);
  if (!key) {
    return null;
  }
  return {
    key,
    type: asString(record.type, "unknown"),
    title: asString(record.title, "Notification"),
    body: asString(record.body),
    createdAt: readOptionalNumber(record.created_at) ?? 0,
    seen: record.seen === true,
    seenAt: readOptionalNumber(record.seen_at) ?? null,
    workflowId: readOptionalString(record.workflow_id) ?? null,
    workflowTitle: readOptionalString(record.workflow_title) ?? null,
    stepId: readOptionalString(record.step_id) ?? null,
    stepTitle: readOptionalString(record.step_title) ?? null,
    isManager: record.is_manager === true,
    amountSfluv: readOptionalNumber(record.amount_sfluv) ?? null,
    payoutError: readOptionalString(record.payout_error) ?? null,
    action: mapNotificationAction(record.action),
  };
}

/**
 * An unrecognised kind returns null rather than a guess, which renders the
 * notification as plain text. That is the correct degradation: sending a user
 * to the wrong screen is worse than sending them nowhere.
 */
function mapNotificationAction(input: unknown): AppNotificationAction | null {
  if (!input) {
    return null;
  }
  const record = readRecord(input);
  const kind = readOptionalString(record.kind);
  switch (kind) {
    case "tax":
    case "improver":
    case "volunteer":
      return { kind };
    case "volunteer-event": {
      const eventId = readOptionalString(record.event_id);
      return eventId ? { kind, eventId } : null;
    }
    case "url": {
      const url = readOptionalString(record.url);
      return url ? { kind, url } : null;
    }
    default:
      return null;
  }
}

function mapImproverNotificationFeed(input: unknown): AppImproverNotificationFeed {
  const record = readRecord(input);
  const notifications = (Array.isArray(record.notifications) ? record.notifications : [])
    .map((entry) => mapImproverNotification(entry))
    .filter((entry): entry is AppImproverNotification => Boolean(entry));
  // unseen_count and has_unseen are authoritative: they are computed over the
  // whole feed, so they stay correct even if the list is ever paginated.
  const unseenCount = readOptionalNumber(record.unseen_count) ?? notifications.filter((entry) => !entry.seen).length;
  return {
    notifications,
    unseenCount,
    hasUnseen: typeof record.has_unseen === "boolean" ? record.has_unseen : unseenCount > 0,
    total: readOptionalNumber(record.total) ?? notifications.length,
  };
}

/**
 * Notification mappers.
 *
 * Deliberately permissive about what the server sends. The alert kinds and
 * their buttons are declared server-side precisely so new ones can ship
 * without an app release, which only works if a build that has never heard of
 * a kind still renders its title, body and detail rows rather than dropping
 * it. An unrecognised action style falls back to a plain button for the same
 * reason — invisible is worse than undecorated.
 */
function mapNotificationFields(input: unknown): AppNotificationField[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .map((entry) => {
      const record = readRecord(entry);
      return { label: asString(record.label), value: asString(record.value) };
    })
    .filter((field) => field.label.length > 0 || field.value.length > 0);
}

function mapNotificationActions(input: unknown): AppAlertAction[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const out: AppAlertAction[] = [];
  for (const entry of Array.isArray(input) ? input : []) {
    const record = readRecord(entry);
    const id = asString(record.id);
    const label = asString(record.label);
    // A button with no id cannot be pressed and one with no label cannot be
    // read, so neither is worth rendering.
    if (!id || !label) {
      continue;
    }
    const style = asString(record.style);
    out.push({
      id,
      label,
      style: style === "primary" || style === "danger" ? style : "default",
      url: asString(record.url) || undefined,
      confirm: asString(record.confirm) || undefined,
    });
  }
  return out;
}

/** Timestamps arrive as RFC3339; NaN would poison every comparison downstream. */
function mapNotificationTime(value: unknown): number {
  const parsed = Date.parse(asString(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

function mapInternalNotification(input: unknown): AppInternalNotification | null {
  if (!input) {
    return null;
  }
  const record = readRecord(input);
  const id = readOptionalNumber(record.id);
  if (!id) {
    return null;
  }
  const resolvedAt = record.resolved_at ? mapNotificationTime(record.resolved_at) : null;
  return {
    id,
    set: asString(record.set),
    setLabel: asString(record.set_label),
    topic: asString(record.topic),
    topicLabel: asString(record.topic_label),
    subtitle: asString(record.subtitle),
    alertKey: asString(record.alert_key),
    fields: mapNotificationFields(record.fields),
    urgent: record.urgent === true,
    actions: mapNotificationActions(record.actions),
    resolved: record.resolved === true,
    resolvedAt: resolvedAt && resolvedAt > 0 ? resolvedAt : null,
    outcome: asString(record.outcome),
  };
}

function mapNotificationData(input: unknown): Record<string, string> {
  const record = readRecord(input);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

function mapNotificationItem(input: unknown): AppNotificationItem | null {
  const record = readRecord(input);
  const id = readOptionalNumber(record.id);
  if (!id) {
    return null;
  }
  return {
    id,
    kind: asString(record.kind),
    title: asString(record.title) || "SFLuv",
    body: asString(record.body),
    createdAt: mapNotificationTime(record.created_at),
    data: mapNotificationData(record.data),
    seen: record.seen === true,
    internal: mapInternalNotification(record.internal),
  };
}

function mapNotificationList(input: unknown): AppNotificationItem[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .map((entry) => mapNotificationItem(entry))
    .filter((entry): entry is AppNotificationItem => entry !== null);
}

function mapNotificationFeed(input: unknown): AppNotificationFeed {
  const record = readRecord(input);
  const active = mapNotificationList(record.active);
  return {
    active,
    history: mapNotificationList(record.history),
    nextCursor: asString(record.next_cursor) || null,
    // The server counts over the whole feed rather than the page, so it stays
    // right when the active list is capped.
    unseenCount: readOptionalNumber(record.unseen_count) ?? active.length,
    sets: Array.isArray(record.sets) ? record.sets.map((entry) => asString(entry)).filter(Boolean) : [],
    teams: Array.isArray(record.teams) ? record.teams.map((entry) => asString(entry)).filter(Boolean) : [],
  };
}

function mapWallet(input: WalletsResponse[number]): AppWallet {
  return {
    id: typeof input.id === "number" ? input.id : undefined,
    owner: input.owner,
    name: input.name,
    isEoa: input.is_eoa,
    isHidden: input.is_hidden,
    isRedeemer: input.is_redeemer,
    isMinter: input.is_minter,
    eoaAddress: ethers.utils.getAddress(input.eoa_address),
    smartAddress: input.smart_address ? ethers.utils.getAddress(input.smart_address) : undefined,
    smartIndex: typeof input.smart_index === "number" ? input.smart_index : undefined,
  };
}

function mapContact(input: GetUserResponse["contacts"][number]): AppContact {
  return {
    id: input.id,
    owner: input.owner,
    name: input.name,
    address: ethers.utils.getAddress(input.address),
    isFavorite: input.is_favorite,
    notes: typeof input.notes === "string" ? input.notes : "",
    // Present only when this address belongs to an SFLuv account. Never shown
    // as a fact about the contact — see the note on AppContact.userId.
    userId: typeof input.user_id === "string" && input.user_id.trim() ? input.user_id : undefined,
    hasAvatar: input.has_avatar === true,
  };
}

function mapLocation(input: Record<string, unknown>): AppLocation {
  const rawPayToAddress = asString(input.pay_to_address).trim();
  const rawTipToAddress = asString(input.tip_to_address).trim();
  return {
    id: asNumber(input.id),
    googleId: asString(input.google_id),
    name: asString(input.name),
    payToAddress: ethers.utils.isAddress(rawPayToAddress) ? ethers.utils.getAddress(rawPayToAddress) : undefined,
    tipToAddress: ethers.utils.isAddress(rawTipToAddress) ? ethers.utils.getAddress(rawTipToAddress) : undefined,
    description: asString(input.description),
    type: asString(input.type),
    street: asString(input.street),
    city: asString(input.city),
    state: asString(input.state),
    zip: asString(input.zip),
    lat: asNumber(input.lat),
    lng: asNumber(input.lng),
    phone: asString(input.phone),
    email: asString(input.email),
    website: asString(input.website),
    imageUrl: asString(input.image_url),
    iconUrl: asString(input.icon_url),
    rating: asNumber(input.rating),
    mapsPage: asString(input.maps_page),
    openingHours: Array.isArray(input.opening_hours) ? input.opening_hours.map((value) => asString(value)) : [],
    hours: mapLocationHours(input.hours),
    inSetup: input.in_setup === true,
  };
}

/**
 * Structured opening hours.
 *
 * Days without usable times are kept rather than dropped: "shut on Sunday" and
 * "we never learned Sunday" are different answers, and the open/closed
 * indicator has to tell them apart.
 */
function mapLocationHours(value: unknown): AppLocationDayHours[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
    .map((entry) => ({
      weekday: asNumber(entry.weekday, -1),
      isClosed: entry.is_closed === true,
      intervals: Array.isArray(entry.intervals)
        ? entry.intervals
            .filter(
              (interval): interval is Record<string, unknown> => typeof interval === "object" && interval !== null,
            )
            .map((interval) => ({
              openMinute: asNumber(interval.open_minute, -1),
              closeMinute: asNumber(interval.close_minute, -1),
            }))
            .filter((interval) => interval.openMinute >= 0 && interval.closeMinute >= 0)
        : [],
    }))
    .filter((day) => day.weekday >= 0 && day.weekday <= 6);
}

function mapOwnedLocation(input: Record<string, unknown>): AppOwnedLocation {
  return {
    ...mapLocation(input),
    ownerId: asString(input.owner_id),
    approval: typeof input.approval === "boolean" ? input.approval : null,
    adminPhone: asString(input.admin_phone),
    adminEmail: asString(input.admin_email),
    contactName: asString(input.contact_name),
    referralSource: asString(input.referral_source),
    // Left as null when the column is null — every listing that predates the
    // Location Approval Form has no answer, and reading that as a no would say
    // a shop takes no tips when nobody ever asked it.
    acceptsTips: typeof input.accepts_tips === "boolean" ? input.accepts_tips : null,
    hasStaffTablet: typeof input.has_staff_tablet === "boolean" ? input.has_staff_tablet : null,
    contactFirstname: asString(input.contact_firstname),
    contactLastname: asString(input.contact_lastname),
    contactPhone: asString(input.contact_phone),
    posSystem: asString(input.pos_system),
    soleProprietorship: asString(input.sole_proprietorship),
    tippingPolicy: asString(input.tipping_policy),
    tippingDivision: asString(input.tipping_division),
    tableCoverage: asString(input.table_coverage),
    serviceStations: asNumber(input.service_stations),
    tabletModel: asString(input.tablet_model),
    messagingService: asString(input.messaging_service),
    reference: asString(input.reference),
  };
}

function mapWalletOwnerLookup(input: WalletLookupResponse, fallbackAddress: string): AppWalletOwnerLookup | null {
  if (!input.found) {
    return null;
  }

  const normalizedMatchedAddress = asString(input.address).trim();
  const rawPayToAddress = asString(input.pay_to_address).trim();
  const rawTipToAddress = asString(input.tip_to_address).trim();

  return {
    found: true,
    userId: asString(input.user_id) || undefined,
    isMerchant: Boolean(input.is_merchant),
    merchantName: asString(input.merchant_name) || undefined,
    walletName: asString(input.wallet_name) || undefined,
    address: ethers.utils.isAddress(normalizedMatchedAddress)
      ? ethers.utils.getAddress(normalizedMatchedAddress)
      : fallbackAddress,
    matchedPrimaryWallet: input.matched_primary_wallet === true,
    matchedPaymentWallet: input.matched_payment_wallet === true,
    payToAddress: ethers.utils.isAddress(rawPayToAddress) ? ethers.utils.getAddress(rawPayToAddress) : undefined,
    tipToAddress: ethers.utils.isAddress(rawTipToAddress) ? ethers.utils.getAddress(rawTipToAddress) : undefined,
  };
}

function mapAccountDeletionPreview(input: AccountDeletionPreviewResponse): AppAccountDeletionPreview {
  return {
    userId: input.user_id,
    status: input.status,
    deleteDate: input.delete_date || undefined,
    requestedAt: input.requested_at || undefined,
    canCancel: input.can_cancel,
    primaryWalletAddress: input.primary_wallet_address,
    walletAddresses: Array.isArray(input.wallet_addresses) ? input.wallet_addresses : [],
    counts: {
      wallets: asNumber(input.counts?.wallets),
      contacts: asNumber(input.counts?.contacts),
      locations: asNumber(input.counts?.locations),
      locationHours: asNumber(input.counts?.location_hours),
      locationWallets: asNumber(input.counts?.location_wallets),
      ponderSubscriptions: asNumber(input.counts?.ponder_subscriptions),
      verifiedEmails: asNumber(input.counts?.verified_emails),
      memos: asNumber(input.counts?.memos),
    },
    purgeEnabled: input.purge_enabled === true,
  };
}

function mapAccountDeletionStatus(input: AccountDeletionStatusResponse): AppAccountDeletionStatusResponse {
  return {
    userId: input.user_id,
    status: input.status,
    deleteDate: input.delete_date || undefined,
    requestedAt: input.requested_at || undefined,
    canceledAt: input.canceled_at || undefined,
    completedAt: input.completed_at || undefined,
    canCancel: input.can_cancel,
    purgeEnabled: input.purge_enabled === true,
    purgeEnabledBy: typeof input.purge_enabled_by === "string" ? input.purge_enabled_by : undefined,
  };
}

function mapMerchantModeStatus(input: MerchantModeStatusResponse): AppMerchantModeStatus {
  const rawWalletAddress = asString(input.device?.wallet_address).trim();
  return {
    userId: asString(input.user_id),
    isMerchant: input.is_merchant === true,
    passcodeSet: input.passcode_set === true,
    forcedExitReason: asString(input.forced_exit_reason) || undefined,
    device: input.device
      ? {
          id: asString(input.device.id),
          userId: asString(input.device.user_id),
          locationId: asNumber(input.device.location_id),
          locationName: asString(input.device.location_name),
          walletAddress: ethers.utils.isAddress(rawWalletAddress)
            ? ethers.utils.getAddress(rawWalletAddress)
            : rawWalletAddress,
          // Absent on an older backend. Treated as healthy so a version skew
          // does not throw every till out of merchant mode.
          locationActive: input.device.location_active !== false,
          locationApproved: input.device.location_approved !== false,
          displayName: asString(input.device.display_name),
          platform: asString(input.device.platform),
          appVersion: asString(input.device.app_version),
          merchantModeEnabled: input.device.merchant_mode_enabled === true,
          enabledAt: input.device.enabled_at,
          disabledAt: input.device.disabled_at,
          lastSeenAt: asString(input.device.last_seen_at),
          createdAt: asString(input.device.created_at),
          updatedAt: asString(input.device.updated_at),
        }
      : null,
  };
}

function formatTokenAmount(raw: string, tokenDecimals: number): string {
  try {
    const formatted = ethers.utils.formatUnits(raw, tokenDecimals);
    const [whole, fraction = ""] = formatted.split(".");
    const trimmed = fraction.replace(/0+$/, "");
    if (!trimmed) {
      return whole;
    }
    return `${whole}.${trimmed.slice(0, 4)}`;
  } catch {
    return "0";
  }
}

export class AppBackendClient {
  constructor(
    private readonly getAccessToken: () => Promise<string | null>,
    private readonly clientConfig?: AppClientConfig,
  ) {}

  private async rawAuthFetch(path: string, options: AppRequestInit = {}): Promise<Response> {
    const accessToken = await this.getAccessToken();
    if (!accessToken) {
      throw new AppBackendAuthError("Privy could not provide a backend access token. Please sign out and sign in again.");
    }
    const extraHeaders = (options.headers || {}) as Record<string, string>;
    const headers: Record<string, string> = {
      ...clientMetadataHeaders(),
      ...extraHeaders,
      "Access-Token": accessToken,
    };
    const { timeoutMs, ...init } = options;
    let response: Response;
    try {
      response = await fetchWithTimeout(
        endpoint(path),
        { ...init, headers },
        timeoutMs ?? APP_BACKEND_REQUEST_TIMEOUT_MS,
      );
    } catch (error) {
      throw new AppBackendRequestError(
        `Unable to reach the shared app backend at ${mobileConfig.appBackendURL}. ${(error as Error)?.message ?? ""}`.trim(),
      );
    }

    return response;
  }

  async getClientConfig(): Promise<AppClientConfig> {
    const response = await fetchWithTimeout(
      endpoint("/config"),
      { headers: clientMetadataHeaders() },
      APP_BACKEND_REQUEST_TIMEOUT_MS,
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to load app configuration");
    }
    return mapClientConfig((await response.json()) as ClientConfigResponse);
  }

  async getClientVersion(): Promise<AppClientVersionPolicy> {
    const metadata = getClientMetadata();
    const query = new URLSearchParams({
      platform: metadata.platform,
      version: metadata.version,
      build: metadata.buildLabel,
    });
    const response = await fetchWithTimeout(
      endpoint(`/client-version?${query.toString()}`),
      { headers: clientMetadataHeaders() },
      APP_BACKEND_REQUEST_TIMEOUT_MS,
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to check app compatibility");
    }
    return mapClientVersion((await response.json()) as ClientVersionResponse);
  }

  /** A 401 or 403 read as the session being refused, or the privacy policy gate. */
  private async throwSessionRejection(response: Response): Promise<never> {
    if (
      response.status === 403 &&
      response.headers.get(POLICY_REQUIRED_HEADER) === POLICY_REQUIRED_REASON
    ) {
      let policyStatus: AppUserPolicyStatus | undefined;
      try {
        policyStatus = (await this.getUserPolicyStatus()) ?? undefined;
      } catch {
        policyStatus = undefined;
      }
      const detail = await readResponseDetail(response);
      const message = detail
        ? `Shared app backend requires privacy policy acceptance (${response.status}): ${detail}`
        : "Shared app backend requires privacy policy acceptance before this request can continue.";
      throw new AppBackendPolicyRequiredError(message, response.status, policyStatus);
    }

    const detail = await readResponseDetail(response);
    const message = detail
      ? `Shared app backend rejected this Privy session (${response.status}): ${detail}`
      : "Shared app backend rejected this Privy session. Please sign out and sign in again.";
    throw new AppBackendAuthError(message, response.status);
  }

  private async authFetch(path: string, options: AppRequestInit = {}): Promise<Response> {
    const response = await this.rawAuthFetch(path, options);
    if (response.status === 401 || response.status === 403) {
      await this.throwSessionRejection(response);
    }

    return response;
  }

  /**
   * Latest account-deletion status observed by ensureUser's combined bootstrap
   * fetch, so callers that need it right after ensureUser can skip a round
   * trip. `undefined` means no combined fetch has run yet.
   */
  lastBootstrapDeleteStatus: AppAccountDeletionStatusResponse | null | undefined = undefined;

  private mapProfileResponse(body: GetUserResponse): {
    user: AppUser;
    wallets: AppWallet[];
    contacts: AppContact[];
    locations: AppOwnedLocation[];
    improver: AppImprover | null;
  } {
    return {
      user: mapUser(body.user),
      wallets: Array.isArray(body.wallets) ? body.wallets.map(mapWallet) : [],
      contacts: Array.isArray(body.contacts) ? body.contacts.map(mapContact) : [],
      locations: Array.isArray(body.locations) ? body.locations.map(mapOwnedLocation) : [],
      improver: body.improver ? mapImprover(body.improver) : null,
    };
  }

  /**
   * One-round-trip startup fetch (GET /users/bootstrap): policy status,
   * delete-account status, and — when the policy is accepted — the full
   * profile. Returns null when the backend does not support it yet, so callers
   * fall back to the sequential legacy path.
   */
  private async fetchBootstrap(): Promise<{
    policyStatusCode: number;
    policyStatus: AppUserPolicyStatus | null;
    deleteStatus: AppAccountDeletionStatusResponse | null;
    profile: GetUserResponse | null;
  } | null> {
    const response = await this.rawAuthFetch("/users/bootstrap");
    if (response.status === 404 || response.status === 405) {
      return null; // older backend without the combined endpoint
    }
    if (!response.ok) {
      await throwRequestError(response, "Unable to load your profile from the shared app backend");
    }
    const body = (await response.json()) as {
      policy_status_code: number;
      policy_status?: UserPolicyStatusResponse;
      delete_status_code: number;
      delete_status?: AccountDeletionStatusResponse;
      profile_status_code?: number;
      profile?: GetUserResponse;
    };
    return {
      policyStatusCode: body.policy_status_code,
      policyStatus: body.policy_status ? mapUserPolicyStatus(body.policy_status) : null,
      deleteStatus: body.delete_status ? mapAccountDeletionStatus(body.delete_status) : null,
      profile: body.profile_status_code === 200 && body.profile ? body.profile : null,
    };
  }

  async ensureUser(): Promise<{
    user: AppUser;
    wallets: AppWallet[];
    contacts: AppContact[];
    locations: AppOwnedLocation[];
    improver: AppImprover | null;
  }> {
    // Fast path: one combined request (retried once after first-time user
    // creation). Falls through to the legacy sequential path when the backend
    // predates /users/bootstrap or returns an unexpected shape, preserving the
    // exact existing behavior and error reporting.
    let bootstrap = await this.fetchBootstrap();
    if (bootstrap && bootstrap.policyStatusCode === 404) {
      const created = await this.rawAuthFetch("/users", { method: "POST" });
      if (!created.ok) {
        await throwRequestError(created, "Unable to create user profile in the shared app backend");
      }
      bootstrap = await this.fetchBootstrap();
    }
    if (bootstrap) {
      this.lastBootstrapDeleteStatus = bootstrap.deleteStatus;
      if (bootstrap.policyStatus && !bootstrap.policyStatus.acceptedPrivacyPolicy) {
        throw new AppBackendPolicyRequiredError(
          "You need to accept the privacy policy before using the shared app features.",
          403,
          bootstrap.policyStatus,
        );
      }
      if (bootstrap.profile) {
        return this.mapProfileResponse(bootstrap.profile);
      }
    }

    let policyStatus = await this.getUserPolicyStatus();
    if (policyStatus === null) {
      const created = await this.rawAuthFetch("/users", { method: "POST" });
      if (!created.ok) {
        await throwRequestError(created, "Unable to create user profile in the shared app backend");
      }
      policyStatus = await this.getUserPolicyStatus();
    }
    if (policyStatus && !policyStatus.acceptedPrivacyPolicy) {
      throw new AppBackendPolicyRequiredError(
        "You need to accept the privacy policy before using the shared app features.",
        403,
        policyStatus,
      );
    }

    const response = await this.authFetch("/users");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load user profile from the shared app backend");
    }

    const body = (await response.json()) as GetUserResponse;
    return this.mapProfileResponse(body);
  }

  async getUserPolicyStatus(): Promise<AppUserPolicyStatus | null> {
    const response = await this.rawAuthFetch("/users/policy-status");
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      await throwRequestError(response, "Unable to load the shared app privacy-policy status");
    }
    const body = (await response.json()) as UserPolicyStatusResponse;
    return mapUserPolicyStatus(body);
  }

  async acceptUserPolicies(mailingListOptIn: boolean): Promise<AppUserPolicyStatus> {
    const response = await this.rawAuthFetch("/users/policies/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accepted_privacy_policy: true,
        mailing_list_opt_in: mailingListOptIn,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to save the shared app privacy-policy preferences");
    }
    const body = (await response.json()) as UserPolicyStatusResponse;
    return mapUserPolicyStatus(body);
  }

  async getDeleteAccountStatus(): Promise<AppAccountDeletionStatusResponse | null> {
    const response = await this.rawAuthFetch("/users/delete-account/status");
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      await throwRequestError(response, "Unable to load account deletion status from the shared app backend");
    }
    const body = (await response.json()) as AccountDeletionStatusResponse;
    return mapAccountDeletionStatus(body);
  }

  async getDeleteAccountPreview(): Promise<AppAccountDeletionPreview> {
    const response = await this.authFetch("/users/delete-account/preview");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load account deletion preview from the shared app backend");
    }
    const body = (await response.json()) as AccountDeletionPreviewResponse;
    return mapAccountDeletionPreview(body);
  }

  async deleteAccount(): Promise<AppAccountDeletionStatusResponse> {
    const response = await this.authFetch("/users/delete-account", {
      method: "POST",
    });
    if (response.status !== 202) {
      await throwRequestError(response, "Unable to schedule account deletion in the shared app backend");
    }
    const body = (await response.json()) as AccountDeletionStatusResponse;
    return mapAccountDeletionStatus(body);
  }

  async cancelDeleteAccount(): Promise<AppAccountDeletionStatusResponse> {
    const response = await this.rawAuthFetch("/users/delete-account/cancel", {
      method: "POST",
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to reactivate this account in the shared app backend");
    }
    const body = (await response.json()) as AccountDeletionStatusResponse;
    return mapAccountDeletionStatus(body);
  }

  async getMerchantModeStatus(installationID?: string): Promise<AppMerchantModeStatus> {
    const query = installationID ? `?installation_id=${encodeURIComponent(installationID)}` : "";
    const response = await this.authFetch(`/merchant-mode/status${query}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load merchant mode status");
    }
    const body = (await response.json()) as MerchantModeStatusResponse;
    return mapMerchantModeStatus(body);
  }

  async getMerchantToday(installationID?: string): Promise<MerchantToday> {
    const query = installationID ? `?installation_id=${encodeURIComponent(installationID)}` : "";
    const response = await this.authFetch(`/merchant-mode/today${query}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load today's takings");
    }
    const body = (await response.json()) as {
      business_date?: string;
      timezone?: string;
      payments_base?: string;
      tips_base?: string;
      token_decimals?: number;
      tips_wallet_configured?: boolean;
      transactions?: Array<{
        at?: number;
        payment_base?: string;
        tip_base?: string;
        from?: string;
        payment_hash?: string;
        tip_hash?: string;
        refund?: boolean;
      }>;
    };

    return {
      businessDate: body.business_date ?? "",
      timeZone: body.timezone ?? "",
      paymentsBase: body.payments_base ?? "0",
      tipsBase: body.tips_base ?? "0",
      tokenDecimals: typeof body.token_decimals === "number" ? body.token_decimals : 6,
      tipsWalletConfigured: body.tips_wallet_configured === true,
      transactions: (body.transactions ?? []).map((row) => ({
        at: row.at ?? 0,
        paymentBase: row.payment_base ?? "0",
        tipBase: row.tip_base ?? "0",
        from: row.from ?? "",
        paymentHash: row.payment_hash,
        tipHash: row.tip_hash,
        refund: row.refund === true,
      })),
    };
  }

  /**
   * Asks SFLuv to reset a forgotten Merchant PIN. The backend puts it in the
   * notification hub for whichever team takes PIN help; the route existed
   * before this, but nothing in the app called it.
   */
  async requestMerchantModePinHelp(contactEmail?: string): Promise<void> {
    const response = await this.authFetch("/merchant-mode/pin/help", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contact_email: contactEmail || "" }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to ask for PIN help");
    }
  }

  async setMerchantModePin(pin: string, currentPin?: string): Promise<AppMerchantModeStatus> {
    const response = await this.authFetch("/merchant-mode/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, current_pin: currentPin || "" }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to set merchant mode PIN");
    }
    const body = (await response.json()) as MerchantModeStatusResponse;
    return mapMerchantModeStatus(body);
  }

  /**
   * Checks a PIN without ending the shift.
   *
   * There is no verify endpoint. The only other server-side check lives on
   * /merchant-mode/disable, which drops the device out of merchant mode as the
   * price of asking, and this app has to keep working against the backend that
   * is already deployed to the tills in the field. Re-setting the PIN to itself
   * runs the same bcrypt comparison, counts the same failed attempts and honours
   * the same lockout; rotating the stored hash to an identical PIN is the entire
   * side effect. If a /merchant-mode/pin/verify ever lands, this is the one line
   * that changes.
   *
   * The caller must already know a PIN exists: with none set the server treats
   * this as a first PIN and stores whatever was typed.
   */
  async confirmMerchantModePin(pin: string): Promise<void> {
    await this.setMerchantModePin(pin, pin);
  }

  /**
   * Shops this device can be put to work at. Only trading, approved locations
   * with a payment wallet come back, so anything in this list is safe to pick.
   */
  async listMerchantModeLocations(): Promise<AppMerchantModeLocation[]> {
    const response = await this.authFetch("/merchant-mode/locations");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load your locations");
    }
    const body = (await response.json()) as {
      locations?: Array<{
        id: number;
        name: string;
        street: string;
        city: string;
        wallet_address: string;
        tipping_wallet_address: string;
      }>;
    };
    return (body.locations || []).map((location) => ({
      id: asNumber(location.id),
      name: asString(location.name),
      street: asString(location.street),
      city: asString(location.city),
      walletAddress: asString(location.wallet_address),
      tippingWalletAddress: asString(location.tipping_wallet_address),
    }));
  }

  async enableMerchantMode(input: {
    installationID: string;
    locationID: number;
    displayName?: string;
    platform?: string;
    appVersion?: string;
  }): Promise<AppMerchantModeStatus> {
    // No wallet is sent. The till is paid into whatever wallet the shop is
    // configured with, resolved fresh on every poll, so that a later swap
    // reaches this device without anyone re-enrolling it.
    const response = await this.authFetch("/merchant-mode/enable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        installation_id: input.installationID,
        location_id: input.locationID,
        display_name: input.displayName || "",
        platform: input.platform || "",
        app_version: input.appVersion || "",
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to enable merchant mode");
    }
    const body = (await response.json()) as MerchantModeStatusResponse;
    return mapMerchantModeStatus(body);
  }

  async disableMerchantMode(input: { installationID: string; pin: string }): Promise<AppMerchantModeStatus> {
    const response = await this.authFetch("/merchant-mode/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        installation_id: input.installationID,
        pin: input.pin,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to exit merchant mode");
    }
    const body = (await response.json()) as MerchantModeStatusResponse;
    return mapMerchantModeStatus(body);
  }

  async storeAppleOAuthCredential(input: {
    accessToken: string;
    refreshToken?: string;
    accessTokenExpiresInSeconds?: number;
    refreshTokenExpiresInSeconds?: number;
    scopes?: string[];
    providerSubject?: string;
    providerEmail?: string;
    isPrivateRelay?: boolean;
  }): Promise<void> {
    const response = await this.authFetch("/users/oauth/apple", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: input.accessToken,
        refresh_token: input.refreshToken ?? "",
        access_token_expires_in_seconds: input.accessTokenExpiresInSeconds ?? 0,
        refresh_token_expires_in_seconds: input.refreshTokenExpiresInSeconds ?? 0,
        scopes: Array.isArray(input.scopes) ? input.scopes : [],
        provider_subject: input.providerSubject ?? "",
        provider_email: input.providerEmail ?? "",
        is_private_relay: input.isPrivateRelay === true,
      }),
    });

    if (!response.ok) {
      await throwRequestError(response, "Unable to store Apple OAuth credentials in the shared app backend");
    }
  }

  async updateUserInfo(input: {
    name?: string;
    email?: string;
    phone?: string;
  }): Promise<void> {
    const response = await this.authFetch("/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contact_name: input.name?.trim() || undefined,
        contact_email: input.email?.trim() || undefined,
        contact_phone: input.phone?.trim() || undefined,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update your user profile");
    }
  }

  async requestImproverStatus(input: {
    firstName: string;
    lastName: string;
    email: string;
  }): Promise<AppImprover> {
    const response = await this.authFetch("/improvers/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        first_name: input.firstName.trim(),
        last_name: input.lastName.trim(),
        email: input.email.trim(),
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to submit improver request");
    }
    const body = (await response.json()) as ImproverResponse;
    return mapImprover(body);
  }

  async getCredentialTypes(): Promise<AppGlobalCredentialType[]> {
    const response = await this.authFetch("/credentials/types");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load credential types");
    }
    const body = (await response.json()) as GlobalCredentialTypeResponse;
    return Array.isArray(body) ? body.map(mapGlobalCredentialType) : [];
  }

  async getImproverWorkflows(
    scope?: "assigned" | "claimed" | "mine" | "board" | "claimable",
  ): Promise<AppImproverWorkflowFeed> {
    const query = scope ? `?scope=${encodeURIComponent(scope)}` : "";
    const response = await this.authFetch(`/improvers/workflows${query}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load improver workflows");
    }
    const body = (await response.json()) as ImproverWorkflowFeedResponse;
    return {
      activeCredentials: Array.isArray(body.active_credentials)
        ? body.active_credentials
        : [],
      workflows: Array.isArray(body.workflows) ? body.workflows.map(mapImproverWorkflowListItem) : [],
      total:
        typeof body.total === "number"
          ? body.total
          : Array.isArray(body.workflows)
            ? body.workflows.length
            : 0,
      page: typeof body.page === "number" ? body.page : 0,
      count:
        typeof body.count === "number"
          ? body.count
          : Array.isArray(body.workflows)
            ? body.workflows.length
            : 0,
    };
  }

  async getImproverUnpaidWorkflows(): Promise<AppWorkflow[]> {
    const response = await this.authFetch("/improvers/unpaid-workflows");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load unpaid workflows");
    }
    const body = (await response.json()) as WorkflowResponse[];
    return Array.isArray(body) ? body.map(mapWorkflow) : [];
  }

  async updateImproverPrimaryRewardsAccount(
    primaryRewardsAccount: string,
  ): Promise<AppImprover> {
    const response = await this.authFetch("/improvers/primary-rewards-account", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        primary_rewards_account: primaryRewardsAccount.trim(),
      }),
    });
    if (!response.ok) {
      await throwRequestError(
        response,
        "Unable to update your improver rewards wallet",
      );
    }
    const body = (await response.json()) as ImproverResponse;
    return mapImprover(body);
  }

  async getImproverCredentialRequests(): Promise<AppCredentialRequest[]> {
    const response = await this.authFetch("/improvers/credential-requests");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load credential requests");
    }
    const body = (await response.json()) as CredentialRequestResponse;
    return Array.isArray(body) ? body.map(mapCredentialRequest) : [];
  }

  async createImproverCredentialRequest(
    credentialType: string,
    allowUnlisted = false,
  ): Promise<AppCredentialRequest> {
    const response = await this.authFetch("/improvers/credential-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        credential_type: credentialType.trim(),
        allow_unlisted: allowUnlisted,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to submit credential request");
    }
    const body = (await response.json()) as CredentialRequestResponse[number];
    return mapCredentialRequest(body);
  }

  async getImproverNotifications(): Promise<AppImproverNotificationFeed> {
    const response = await this.authFetch("/improvers/notifications");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load notifications");
    }
    return mapImproverNotificationFeed(await response.json());
  }

  /**
   * Marks everything currently visible seen, or specific keys. Returns the
   * updated feed, so callers never need a follow-up read. Idempotent server-side.
   */
  async markImproverNotificationsSeen(input?: { keys?: string[] }): Promise<AppImproverNotificationFeed> {
    const body = input?.keys?.length ? { keys: input.keys } : { all: true };
    const response = await this.authFetch("/improvers/notifications/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update notifications");
    }
    return mapImproverNotificationFeed(await response.json());
  }

  // ── Notifications ──────────────────────────────────────────────────────────

  /**
   * The notification screen.
   *
   * One call returns both halves: everything still outstanding, and the first
   * page of what is already dealt with. Pass a cursor for later pages — the
   * active list comes back each time, which costs a few rows and keeps the two
   * halves from disagreeing while somebody scrolls.
   */
  async getNotifications(input?: { cursor?: string | null; limit?: number }): Promise<AppNotificationFeed> {
    const query = new URLSearchParams();
    if (input?.cursor) {
      query.set("cursor", input.cursor);
    }
    if (input?.limit) {
      query.set("limit", String(input.limit));
    }
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const response = await this.authFetch(`/notifications${suffix}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load notifications");
    }
    return mapNotificationFeed(await response.json());
  }

  /**
   * Marks ordinary notifications seen, which is what opening the screen does.
   *
   * It cannot retire an internal alert — the server refuses to, in SQL — so
   * viewing the screen never clears something that still needs doing.
   */
  async markNotificationsSeen(input?: { ids?: number[] }): Promise<AppNotificationFeed> {
    const body = input?.ids?.length ? { ids: input.ids } : { all: true };
    const response = await this.authFetch("/notifications/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update notifications");
    }
    return mapNotificationFeed(await response.json());
  }

  /**
   * Presses one of an alert's buttons.
   *
   * A refusal comes back as a 200 with refused: true, because the refusals here
   * are ordinary — somebody else got there first, the outage is still going —
   * and deserve their own sentence rather than a generic failure.
   */
  async pressNotificationAction(
    notificationId: number,
    action: string,
  ): Promise<AppAlertActionResult> {
    const response = await this.authFetch(`/notifications/${notificationId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to run that");
    }
    const body = (await response.json()) as Record<string, unknown>;
    return {
      ok: Boolean(body.ok),
      refused: Boolean(body.refused),
      message: typeof body.message === "string" ? body.message : "",
      feed: body.feed ? mapNotificationFeed(body.feed) : null,
    };
  }

  async getImproverAbsencePeriods(): Promise<AppImproverAbsencePeriod[]> {
    const response = await this.authFetch("/improvers/workflows/absence-periods");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load improver absence coverage");
    }
    const body = (await response.json()) as ImproverAbsencePeriodResponse;
    return Array.isArray(body) ? body.map(mapImproverAbsencePeriod) : [];
  }

  async createImproverAbsencePeriod(input: {
    seriesId: string;
    stepOrder: number;
    absentFrom: string;
    absentUntil: string;
  }): Promise<AppImproverAbsencePeriodCreateResult> {
    const response = await this.authFetch("/improvers/workflows/absence-periods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        series_id: input.seriesId,
        step_order: input.stepOrder,
        absent_from: input.absentFrom,
        absent_until: input.absentUntil,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to create improver absence period");
    }
    const body = (await response.json()) as ImproverAbsencePeriodCreateResponse;
    return {
      absence: mapImproverAbsencePeriod(body.absence),
      releasedCount: body.released_count,
      skippedCount: body.skipped_count,
    };
  }

  async updateImproverAbsencePeriod(
    absenceId: string,
    input: { absentFrom: string; absentUntil: string },
  ): Promise<AppImproverAbsencePeriodCreateResult> {
    const response = await this.authFetch(
      `/improvers/workflows/absence-periods/${encodeURIComponent(absenceId)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          absent_from: input.absentFrom,
          absent_until: input.absentUntil,
        }),
      },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to update improver absence period");
    }
    const body = (await response.json()) as ImproverAbsencePeriodCreateResponse;
    return {
      absence: mapImproverAbsencePeriod(body.absence),
      releasedCount: body.released_count,
      skippedCount: body.skipped_count,
    };
  }

  async deleteImproverAbsencePeriod(
    absenceId: string,
  ): Promise<AppImproverAbsencePeriodDeleteResult> {
    const response = await this.authFetch(
      `/improvers/workflows/absence-periods/${encodeURIComponent(absenceId)}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to delete improver absence period");
    }
    const body = (await response.json()) as ImproverAbsencePeriodDeleteResponse;
    return { id: body.id };
  }

  async unclaimImproverWorkflowSeries(
    seriesId: string,
    stepOrder: number,
  ): Promise<AppImproverWorkflowSeriesUnclaimResult> {
    const response = await this.authFetch("/improvers/workflow-series/unclaim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        series_id: seriesId,
        step_order: stepOrder,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to unclaim this workflow series");
    }
    const body = (await response.json()) as ImproverWorkflowSeriesUnclaimResponse;
    return {
      seriesId: body.series_id,
      stepOrder: body.step_order,
      releasedCount: body.released_count,
      skippedCount: body.skipped_count,
    };
  }

  async claimWorkflowStep(workflowId: string, stepId: string): Promise<AppWorkflow> {
    const response = await this.authFetch(
      `/improvers/workflows/${encodeURIComponent(workflowId)}/steps/${encodeURIComponent(stepId)}/claim`,
      { method: "POST" },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to claim this workflow step");
    }
    const body = (await response.json()) as WorkflowResponse;
    return mapWorkflow(body);
  }

  async startWorkflowStep(workflowId: string, stepId: string): Promise<AppWorkflow> {
    const response = await this.authFetch(
      `/improvers/workflows/${encodeURIComponent(workflowId)}/steps/${encodeURIComponent(stepId)}/start`,
      { method: "POST" },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to start this workflow step");
    }
    const body = (await response.json()) as WorkflowResponse;
    return mapWorkflow(body);
  }

  async completeWorkflowStep(
    workflowId: string,
    stepId: string,
    input: AppWorkflowStepCompletionInput,
  ): Promise<AppWorkflow> {
    const normalizedItems = Array.isArray(input.items)
      ? input.items.map((item) => ({
          item_id: item.itemId,
          photo_ids: Array.isArray(item.photoIds) ? item.photoIds : undefined,
          photo_uploads: Array.isArray(item.photoUploads)
            ? item.photoUploads.map((upload: AppWorkflowPhotoUpload) => ({
                file_name: upload.fileName,
                content_type: upload.contentType,
                data_base64: upload.dataBase64,
              }))
            : undefined,
          written_response: item.writtenResponse?.trim() || undefined,
          dropdown_value: item.dropdownValue?.trim() || undefined,
        }))
      : [];

    const response = await this.authFetch(
      `/improvers/workflows/${encodeURIComponent(workflowId)}/steps/${encodeURIComponent(stepId)}/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step_not_possible: input.stepNotPossible === true,
          step_not_possible_details: input.stepNotPossibleDetails?.trim() || undefined,
          items: normalizedItems,
        }),
      },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to complete this workflow step");
    }
    const body = (await response.json()) as WorkflowResponse;
    return mapWorkflow(body);
  }

  async requestWorkflowStepPayoutRetry(
    workflowId: string,
    stepId: string,
  ): Promise<AppWorkflow> {
    const response = await this.authFetch(
      `/improvers/workflows/${encodeURIComponent(workflowId)}/steps/${encodeURIComponent(stepId)}/payout-request`,
      { method: "POST" },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to request payout retry");
    }
    const body = (await response.json()) as WorkflowResponse;
    return mapWorkflow(body);
  }

  async getWorkflow(workflowId: string): Promise<AppWorkflow> {
    const response = await this.authFetch(`/workflows/${encodeURIComponent(workflowId)}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load workflow details");
    }
    const body = (await response.json()) as WorkflowResponse;
    return mapWorkflow(body);
  }

  async getWorkflowPhotoDataUri(photoId: string): Promise<string | null> {
    const response = await this.authFetch(`/workflow-photos/${encodeURIComponent(photoId)}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load workflow photo");
    }
    const contentType = response.headers.get("content-type")?.trim() || "";
    if (!contentType.startsWith("image/")) {
      return null;
    }
    const payload = await response.arrayBuffer();
    const base64 = Buffer.from(payload).toString("base64");
    return `data:${contentType};base64,${base64}`;
  }

  private buildVolunteerEventQuery(query: AppVolunteerEventQuery = {}): string {
    const params = new URLSearchParams();
    params.set("page", String(query.page ?? 0));
    params.set("count", String(query.count ?? VOLUNTEER_EVENT_PAGE_SIZE));
    if (query.search?.trim()) {
      params.set("search", query.search.trim());
    }
    if (query.organizer) {
      params.set("organizer", query.organizer);
    }
    if (query.when) {
      params.set("when", query.when);
    }
    if (query.openSignups) {
      params.set("open_signups", "true");
    }
    return params.toString();
  }

  async getVolunteerEvents(query: AppVolunteerEventQuery = {}): Promise<AppVolunteerEventPage> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}?${this.buildVolunteerEventQuery(query)}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load volunteer events");
    }
    return mapVolunteerEventPage(
      await response.json(),
      query.page ?? 0,
      query.count ?? VOLUNTEER_EVENT_PAGE_SIZE,
    );
  }

  async getMyVolunteerEvents(query: AppVolunteerEventQuery = {}): Promise<AppVolunteerEventPage> {
    const response = await this.authFetch(
      `${VOLUNTEER_EVENTS_PATH}/mine?${this.buildVolunteerEventQuery(query)}`,
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to load your volunteer events");
    }
    return mapVolunteerEventPage(
      await response.json(),
      query.page ?? 0,
      query.count ?? VOLUNTEER_EVENT_PAGE_SIZE,
    );
  }

  /**
   * Organizer facets live on their own route rather than inline on every list
   * page, so the list query does not pay for a full-corpus aggregate.
   */
  async getVolunteerEventOrganizers(): Promise<AppVolunteerOrganizerFacet[]> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/organizers`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load event organizers");
    }
    const body = await response.json();
    return mapVolunteerOrganizerFacets(Array.isArray(body) ? body : readRecord(body).organizers);
  }

  async getVolunteerEvent(eventId: string): Promise<AppVolunteerEvent> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/${encodeURIComponent(eventId)}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load this volunteer event");
    }
    const event = mapVolunteerEvent(await response.json());
    if (!event) {
      throw new AppBackendRequestError("This volunteer event could not be read.");
    }
    return event;
  }

  /**
   * Signs waivers an event asks for after this account already signed up (an
   * admin added one, or a waiver changed). The signup itself is untouched.
   */
  async signVolunteerEventWaivers(eventId: string, signatures: AppEventWaiverSignature[]): Promise<number> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/${encodeURIComponent(eventId)}/waivers/sign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ waiver_signatures: toWireWaiverSignatures(signatures) }),
    });
    if (!response.ok) {
      const detail = await readResponseDetail(response);
      let reason: string | undefined;
      let message: string | undefined;
      try {
        const parsed = JSON.parse(detail) as { reason?: string; message?: string };
        reason = parsed.reason;
        message = parsed.message;
      } catch {
        reason = undefined;
      }
      const text = reason === "waiver_invalid" && message ? message : volunteerSignupMessage(reason, message);
      throw new AppVolunteerSignupError(text, reason, response.status);
    }
    return readOptionalNumber(readRecord(await response.json()).signed) ?? 0;
  }

  /** The exact current text of the waivers an event requires, and which this account already signed. */
  async getVolunteerEventWaivers(eventId: string): Promise<AppEventWaiver[]> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/${encodeURIComponent(eventId)}/waivers`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load this event's waiver");
    }
    const record = readRecord(await response.json());
    return (Array.isArray(record.waivers) ? record.waivers : [])
      .map((entry) => mapEventWaiver(entry))
      .filter((waiver): waiver is AppEventWaiver => waiver !== null);
  }

  async signUpForVolunteerEvent(
    eventId: string,
    input: AppVolunteerSignupInput = {},
  ): Promise<AppVolunteerSignupResult> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/${encodeURIComponent(eventId)}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        volunteer_list_opt_in: input.volunteerListOptIn === true,
        // Sent whenever the caller collected some; an empty list still says
        // "this app knows about waivers", so the server's message fits.
        ...(input.waiverSignatures ? { waiver_signatures: toWireWaiverSignatures(input.waiverSignatures) } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await readResponseDetail(response);
      let reason: string | undefined;
      let message: string | undefined;
      try {
        const parsed = JSON.parse(detail) as { reason?: string; message?: string };
        reason = parsed.reason;
        message = parsed.message;
      } catch {
        reason = undefined;
      }
      // The server names exactly what was wrong with a signature.
      const text = reason === "waiver_invalid" && message ? message : volunteerSignupMessage(reason, message);
      throw new AppVolunteerSignupError(text, reason, response.status);
    }

    const record = readRecord(await response.json());
    return {
      signupId: asString(record.signup_id),
      status: asString(record.status, "confirmed"),
      spotsRemaining: readOptionalNumber(record.spots_remaining) ?? null,
      volunteerListOptIn:
        typeof record.volunteer_list_opt_in === "boolean" ? record.volunteer_list_opt_in : undefined,
      volunteerList:
        record.volunteer_list === "active" ||
        record.volunteer_list === "pending_confirmation" ||
        record.volunteer_list === "none"
          ? record.volunteer_list
          : undefined,
    };
  }

  async getVolunteerReminderPreferences(): Promise<AppVolunteerReminderPreferences> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/reminder-preferences`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load volunteer reminder settings");
    }
    return mapVolunteerReminderPreferences(await response.json());
  }

  async updateVolunteerReminderPreferences(
    input: AppVolunteerReminderPreferences,
  ): Promise<AppVolunteerReminderPreferences> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/reminder-preferences`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: input.enabled,
        hours_before: clampVolunteerReminderHours(input.hoursBefore),
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to save volunteer reminder settings");
    }
    return mapVolunteerReminderPreferences(await response.json());
  }

  async cancelVolunteerEventSignup(eventId: string): Promise<void> {
    const response = await this.authFetch(`${VOLUNTEER_EVENTS_PATH}/${encodeURIComponent(eventId)}/signup`, {
      method: "DELETE",
    });
    if (!response.ok && response.status !== 404) {
      await throwRequestError(response, "Unable to cancel your spot");
    }
  }

  async getWallets(): Promise<AppWallet[]> {
    const response = await this.authFetch("/wallets");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load wallets from the shared app backend");
    }
    const body = (await response.json()) as WalletsResponse;
    return Array.isArray(body) ? body.map(mapWallet) : [];
  }

  async addWallet(wallet: AppWallet): Promise<void> {
    const response = await this.authFetch("/wallets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: wallet.id ?? 0,
        owner: wallet.owner,
        name: wallet.name,
        is_eoa: wallet.isEoa,
        is_hidden: wallet.isHidden,
        is_redeemer: wallet.isRedeemer,
        is_minter: wallet.isMinter,
        eoa_address: wallet.eoaAddress,
        smart_address: wallet.smartAddress ?? null,
        smart_index: typeof wallet.smartIndex === "number" ? wallet.smartIndex : null,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to add wallet to the shared app backend");
    }
  }

  async updateWallet(wallet: AppWallet): Promise<void> {
    if (typeof wallet.id !== "number") {
      throw new Error("Wallet ID is required to update wallet settings.");
    }

    const response = await this.authFetch("/wallets", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: wallet.id,
        owner: wallet.owner,
        name: wallet.name,
        is_hidden: wallet.isHidden,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update wallet settings in the shared app backend");
    }
  }

  async ensureLegacyWallets(ownerAddress: string, candidates: Array<{ smartIndex: number; accountAddress: string }>): Promise<void> {
    const normalizedOwner = ethers.utils.getAddress(ownerAddress);
    const existing = await this.getWallets();
    const existingKeys = new Set(
      existing
        .filter((wallet) => !wallet.isEoa && wallet.smartAddress && typeof wallet.smartIndex === "number")
        .map((wallet) => `${wallet.smartIndex}:${wallet.smartAddress?.toLowerCase()}`),
    );

    for (const candidate of candidates) {
      const normalizedSmart = ethers.utils.getAddress(candidate.accountAddress);
      const key = `${candidate.smartIndex}:${normalizedSmart.toLowerCase()}`;
      if (existingKeys.has(key)) {
        continue;
      }

      await this.addWallet({
        id: 0,
        owner: "",
        name: `Wallet ${candidate.smartIndex + 1}`,
        isEoa: false,
        isHidden: false,
        isRedeemer: false,
        isMinter: false,
        eoaAddress: normalizedOwner,
        smartAddress: normalizedSmart,
        smartIndex: candidate.smartIndex,
      });
      existingKeys.add(key);
    }
  }

  async updatePrimaryWallet(address: string): Promise<string> {
    const normalizedAddress = ethers.utils.getAddress(address);
    const response = await this.authFetch("/users/primary-wallet", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        primary_wallet_address: normalizedAddress,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update primary wallet in the shared app backend");
    }
    const body = (await response.json()) as GetUserResponse["user"];
    const rawPrimaryWalletAddress = asString(body.primary_wallet_address).trim();
    if (!ethers.utils.isAddress(rawPrimaryWalletAddress)) {
      throw new Error("Shared app backend returned an invalid primary wallet.");
    }
    return ethers.utils.getAddress(rawPrimaryWalletAddress);
  }

  async getContacts(): Promise<AppContact[]> {
    const response = await this.authFetch("/contacts");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load contacts from the shared app backend");
    }
    const body = (await response.json()) as GetUserResponse["contacts"];
    return Array.isArray(body) ? body.map(mapContact) : [];
  }

  async addContact(name: string, address: string): Promise<AppContact> {
    const response = await this.authFetch("/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        owner: "",
        name,
        address,
        is_favorite: false,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to add contact in the shared app backend");
    }
    const body = (await response.json()) as GetUserResponse["contacts"][number];
    return mapContact(body);
  }

  async toggleFavorite(contact: AppContact): Promise<void> {
    const response = await this.authFetch("/contacts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: contact.id,
        owner: contact.owner,
        name: contact.name,
        address: contact.address,
        is_favorite: !contact.isFavorite,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update contact in the shared app backend");
    }
  }

  async updateContact(contact: AppContact): Promise<void> {
    const response = await this.authFetch("/contacts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: contact.id,
        owner: contact.owner,
        name: contact.name,
        address: contact.address,
        is_favorite: contact.isFavorite,
      }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to update contact in the shared app backend");
    }
  }

  async deleteContact(contactID: number): Promise<void> {
    const response = await this.authFetch(`/contacts?id=${contactID}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to delete contact from the shared app backend");
    }
  }

  /**
   * Tells the server nobody is signed in on this device, so no account keeps
   * sending it notifications. Unauthenticated, because a signed-out app has no
   * session; the server requires this device's token AND installation id, and
   * can only switch notifications off. Best effort: it fails silently, and the
   * next launch signed out tries again.
   */
  async reportPushSignedOut(token: string, installationID: string): Promise<void> {
    await fetchWithTimeout(
      endpoint("/push/signed-out"),
      {
        method: "POST",
        headers: { ...clientMetadataHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ token, installation_id: installationID }),
      },
      APP_BACKEND_REQUEST_TIMEOUT_MS,
    ).catch(() => undefined);
  }

  /**
   * Every listed merchant, plus those still in setup, flagged `inSetup`. The
   * server leaves setup merchants out unless asked, so builds older than this
   * never see them; this one filters them back out of everything but the
   * payment screen.
   */
  async getPublicLocations(): Promise<AppLocation[]> {
    const response = await fetchWithTimeout(
      endpoint("/locations?include_setup=true"),
      { headers: clientMetadataHeaders() },
      APP_BACKEND_REQUEST_TIMEOUT_MS,
    );
    if (!response.ok) {
      throw new Error("Unable to load merchant map.");
    }
    const body = (await response.json()) as PublicLocationsResponse;
    return Array.isArray(body.locations) ? body.locations.map(mapLocation) : [];
  }

  async lookupWalletOwner(address: string): Promise<AppWalletOwnerLookup | null> {
    const normalizedAddress = ethers.utils.getAddress(address);
    const response = await this.authFetch(`/wallets/lookup/${encodeURIComponent(normalizedAddress)}`);
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as WalletLookupResponse;
    return mapWalletOwnerLookup(body, normalizedAddress);
  }

  /**
   * The event survey a signed-in person can take (or has taken) for this QR
   * code's event: the "third scan". Null when there is none for them.
   */
  async getEventSurveyByCode(code: string): Promise<AppEventSurvey | null> {
    const response = await this.authFetch(`/event-surveys/by-code/${encodeURIComponent(code)}`);
    if (!response.ok) {
      return null;
    }
    return mapEventSurvey(await response.json());
  }

  async getEventSurvey(eventId: string): Promise<AppEventSurvey | null> {
    const response = await this.authFetch(`/event-surveys/${encodeURIComponent(eventId)}`);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error("Unable to load the survey.");
    }
    return mapEventSurvey(await response.json());
  }

  /**
   * Sends survey answers and pays the bonus. Sending again after answering
   * only retries a bonus that was refused or failed; the answers stay.
   */
  async submitEventSurvey(eventId: string, answers: AppEventSurveyAnswer[]): Promise<AppEventSurveyResult> {
    const response = await this.authFetch(`/event-surveys/${encodeURIComponent(eventId)}/responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: answers.map((a) => ({
          question_id: a.questionId,
          rating: a.rating,
          choice: a.choice,
          choices: a.choices,
          text: a.text,
        })),
      }),
    });
    if (!response.ok) {
      const text = (await response.text()).trim();
      throw new Error(text ? text.charAt(0).toUpperCase() + text.slice(1) + (text.endsWith(".") ? "" : ".") : "Unable to send your answers.");
    }
    const body = (await response.json()) as { payout_state?: string; bonus_sfluv?: number; message?: string };
    return {
      payoutState: (asString(body.payout_state) || "none") as AppEventSurveyResult["payoutState"],
      bonusSfluv: asNumber(body.bonus_sfluv) ?? 0,
      message: asString(body.message),
    };
  }

  /**
   * Redeems a reward QR.
   *
   * A reward can now come back held rather than sent: past the annual reporting
   * threshold the code is still consumed and the money is still the volunteer's,
   * but it waits on a W-9. That is a 202, not an error — the old code threw here
   * and told people to rescan a QR they had already used.
   */
  async redeemCode(code: string, address: string): Promise<RedeemOutcome> {
    let response: Response;
    try {
      response = await fetchWithTimeout(endpoint("/redeem"), {
        method: "POST",
        headers: { ...clientMetadataHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          address,
        }),
      }, REDEEM_REQUEST_TIMEOUT_MS);
    } catch {
      // Timed out or lost the connection. The request may well have reached
      // the backend and spent the code, so this is never reported as a failure
      // that invites a rescan as if nothing had happened.
      return { status: "pending", message: REDEEM_OUTCOME_UNKNOWN_MESSAGE };
    }

    if (response.status === 202) {
      const held = (await response.json()) as {
        amount_sfluv?: string;
        tax_year?: number;
        message?: string;
      };
      return {
        status: "escrowed",
        amountSfluv: asString(held.amount_sfluv),
        taxYear: asNumber(held.tax_year),
        message: asString(held.message) || "Reward saved. Complete your W-9 to receive it.",
      };
    }

    if (response.status === 409) {
      // Refused for want of a tax form. The backend has already handed the code
      // back, so the only thing left to do is explain it — never tell them to
      // rescan a QR that is already gone, because this one is not.
      const refused = (await response.json().catch(() => ({}))) as {
        status?: string;
        reason?: string;
        amount_sfluv?: string;
        tax_year?: number;
        message?: string;
      };
      if (refused.status === "blocked" || refused.reason === "w9_required") {
        return {
          status: "blocked",
          amountSfluv: asString(refused.amount_sfluv),
          taxYear: asNumber(refused.tax_year),
          message:
            asString(refused.message) ||
            "We couldn't send this reward yet. Complete your W-9, then scan this code again.",
        };
      }
      throw new Error("Unable to redeem this QR code right now.");
    }

    if (response.ok) {
      return { status: "paid" };
    }

    const rawBody = (await response.text()).trim();

    switch (rawBody) {
      case "payout pending":
        return {
          status: "pending",
          message:
            "Your perk was sent and is still confirming. Check your wallet in a few minutes. If it hasn't arrived by then, scan this code again: it is never paid twice.",
        };
      case "code pending":
        // Somebody's payout for this code is still settling. If it never goes
        // out, the backend hands the code back.
        return {
          status: "pending",
          message:
            "This code was just redeemed and its perk is still confirming. If that doesn't go through, the code opens back up, so try again in a few minutes.",
        };
      case "code not started":
        throw new Error("This perk is not active yet.");
      case "code expired":
        throw new Error("This perk has expired.");
      case "code redeemed":
        throw new AlreadyRedeemedError("This QR code has already been redeemed.");
      case "user redeemed":
        throw new AlreadyRedeemedError("You have already redeemed this perk.");
      default:
        throw new Error("Unable to redeem this QR code right now.");
    }
  }

  async getVerifiedEmails(): Promise<VerifiedEmail[]> {
    const response = await this.authFetch("/users/verified-emails");
    if (!response.ok) {
      throw new Error("Unable to load verified emails.");
    }
    const body = (await response.json()) as VerifiedEmailResponse;
    return body.map((entry) => ({
      id: entry.id,
      userId: entry.user_id,
      email: entry.email,
      status: entry.status,
      verifiedAt: entry.verified_at,
      verificationSentAt: entry.verification_sent_at,
      verificationTokenExpiresAt: entry.verification_token_expires_at,
      createdAt: entry.created_at,
      updatedAt: entry.updated_at,
    }));
  }

  /**
   * Confirms an email address from the link in its verification email, the
   * same call the web's /verify page makes. Needs no session: the token is the
   * proof, so this works for somebody who is signed out.
   */
  async verifyEmailToken(token: string): Promise<EmailVerificationOutcome> {
    let response: Response;
    try {
      response = await fetchWithTimeout(
        endpoint("/users/verified-emails/verify"),
        {
          method: "POST",
          headers: { ...clientMetadataHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ token: token.trim() }),
        },
        APP_BACKEND_REQUEST_TIMEOUT_MS,
      );
    } catch {
      return { status: "offline" };
    }

    if (response.ok) {
      const body = (await response.json().catch(() => null)) as { email?: unknown } | null;
      const email = typeof body?.email === "string" ? body.email.trim() : "";
      return { status: "verified", email: email || null };
    }
    if (response.status === 410) {
      return { status: "expired" };
    }
    if (response.status === 404 || response.status === 400) {
      const detail = (await readResponseDetail(response)).toLowerCase();
      return detail.includes("already verified") ? { status: "already_verified" } : { status: "invalid" };
    }
    await reportFailedResponse(response);
    return { status: "failed" };
  }

  /**
   * Accepts an organization invitation: the link in the invite email.
   *
   * Not authFetch, which reads every 403 as "sign in again". This route also
   * answers 403 when the invitation went to an address that is not on the
   * account, which says nothing about the session. That one carries a body;
   * the guards' own 403s are empty, and the policy gate is marked by a header,
   * so a refused session still goes the usual way.
   */
  async joinOrganization(token: string): Promise<OrganizationJoinOutcome> {
    let response: Response;
    try {
      response = await this.rawAuthFetch("/organizations/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
      });
    } catch (error) {
      if (error instanceof AppBackendAuthError) {
        throw error;
      }
      return { status: "offline" };
    }

    if (response.ok) {
      return { status: "joined", organizationName: await this.getMyOrganizationName() };
    }
    if (response.status === 400) {
      return { status: "invalid", organizationName: await this.getMyOrganizationName() };
    }
    if (response.status === 409) {
      return { status: "already_member", organizationName: await this.getMyOrganizationName() };
    }
    if (response.status === 403 && response.headers.get(POLICY_REQUIRED_HEADER) !== POLICY_REQUIRED_REASON) {
      if (await readResponseDetail(response)) {
        return { status: "wrong_email" };
      }
      throw new AppBackendAuthError(
        "Shared app backend rejected this Privy session. Please sign out and sign in again.",
        response.status,
      );
    }
    if (response.status === 401 || response.status === 403) {
      await this.throwSessionRejection(response);
    }
    await reportFailedResponse(response);
    return { status: "failed" };
  }

  /** The name of the organization this account belongs to, for copy. Null when it has none or the lookup fails. */
  private async getMyOrganizationName(): Promise<string | null> {
    try {
      const response = await this.rawAuthFetch("/organizations/mine");
      if (!response.ok) {
        return null;
      }
      const body = (await response.json()) as { organization?: { name?: unknown } };
      const name = typeof body.organization?.name === "string" ? body.organization.name.trim() : "";
      return name || null;
    } catch {
      return null;
    }
  }

  async requestVerifiedEmail(email: string): Promise<VerifiedEmail> {
    const response = await this.authFetch("/users/verified-emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to request email verification");
    }
    const body = (await response.json()) as VerifiedEmailResponse[number];
    return {
      id: body.id,
      userId: body.user_id,
      email: body.email,
      status: body.status,
      verifiedAt: body.verified_at,
      verificationSentAt: body.verification_sent_at,
      verificationTokenExpiresAt: body.verification_token_expires_at,
      createdAt: body.created_at,
      updatedAt: body.updated_at,
    };
  }

  async resendVerifiedEmail(emailId: string): Promise<VerifiedEmail> {
    const response = await this.authFetch(
      `/users/verified-emails/${encodeURIComponent(emailId)}/resend`,
      { method: "POST" },
    );
    if (!response.ok) {
      await throwRequestError(response, "Unable to resend email verification");
    }
    const body = (await response.json()) as VerifiedEmailResponse[number];
    return {
      id: body.id,
      userId: body.user_id,
      email: body.email,
      status: body.status,
      verifiedAt: body.verified_at,
      verificationSentAt: body.verification_sent_at,
      verificationTokenExpiresAt: body.verification_token_expires_at,
      createdAt: body.created_at,
      updatedAt: body.updated_at,
    };
  }

  async getNotificationSubscriptions(): Promise<PonderSubscription[]> {
    const [merchantResponse, pushResponse] = await Promise.all([
      this.authFetch("/ponder"),
      this.authFetch("/ponder/push"),
    ]);
    if (!merchantResponse.ok || !pushResponse.ok) {
      throw new Error("Unable to load wallet notifications.");
    }
    const merchantBody = (await merchantResponse.json()) as PonderResponse;
    const pushBody = (await pushResponse.json()) as PonderResponse;
    const merchantEntries = Array.isArray(merchantBody) ? merchantBody : [];
    const pushEntries = Array.isArray(pushBody) ? pushBody : [];

    const merchantSubscriptions = merchantEntries.map((entry) =>
      mapPonderSubscription(entry, "merchant", entry.id),
    );
    const pushSubscriptions = pushEntries.map((entry) =>
      mapPonderSubscription(entry, "push", -Math.abs(entry.id)),
    );

    return [...merchantSubscriptions, ...pushSubscriptions];
  }

  async getPushNotificationRegistrations(token?: string): Promise<PonderSubscription[]> {
    const query = token ? `?token=${encodeURIComponent(token)}` : "";
    const response = await this.authFetch(`/ponder/push${query}`);
    if (!response.ok) {
      await throwRequestError(response, "Unable to load push notification state");
    }
    const body = (await response.json()) as PonderResponse;
    const entries = Array.isArray(body) ? body : [];
    return entries.map((entry) => mapPonderSubscription(entry, "push", -Math.abs(entry.id)));
  }

  async enableNotification(email: string, address: string): Promise<void> {
    const response = await this.authFetch("/ponder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, address }),
    });
    if (!response.ok) {
      throw new Error("Unable to enable notifications.");
    }
  }

  async disableNotification(id: number): Promise<void> {
    const isPushSubscription = id < 0;
    const normalizedID = Math.abs(id);
    const endpoint = isPushSubscription ? "/ponder/push" : "/ponder";
    const response = await this.authFetch(`${endpoint}?id=${normalizedID}`, { method: "DELETE" });
    if (!response.ok) {
      throw new Error("Unable to disable notifications.");
    }
  }

  async syncPushNotifications(
    token: string,
    addresses: string[],
    options: PushNotificationSyncOptions = {},
  ): Promise<void> {
    const body: {
      token: string;
      addresses: string[];
      installation_id?: string;
      preference_enabled?: boolean;
      device_registered?: boolean;
    } = { token, addresses };
    if (options.installationID) {
      body.installation_id = options.installationID;
    }
    if (typeof options.preferenceEnabled === "boolean") {
      body.preference_enabled = options.preferenceEnabled;
    }
    if (typeof options.deviceRegistered === "boolean") {
      body.device_registered = options.deviceRegistered;
    }

    const response = await this.authFetch("/ponder/push", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      await throwRequestError(response, "Unable to sync push notifications");
    }
  }

  async getTransactions(address: string, page = 0, count = 30): Promise<AppTransaction[]> {
    const chainID = this.clientConfig?.activeChainId;
    const chainQuery = chainID ? `&chain_id=${chainID}` : "";
    const response = await this.authFetch(
      `/transactions?address=${encodeURIComponent(address)}&page=${page}&count=${count}&desc=true${chainQuery}`,
    );
    if (!response.ok) {
      throw new Error("Unable to load transaction history.");
    }
    const body = (await response.json()) as TransactionsResponse;
    return (body.transactions || []).map((tx) => ({
      id: tx.id,
      chainId: tx.chain_id,
      hash: tx.hash,
      amount: tx.amount,
      amountFormatted: formatTokenAmount(tx.amount, this.clientConfig?.tokenDecimals ?? 18),
      timestamp: tx.timestamp,
      from: tx.from,
      to: tx.to,
      memo: tx.memo,
      direction: tx.from.toLowerCase() === address.toLowerCase() ? "send" : "receive",
      type: tx.type,
    }));
  }

  /**
   * Which beta surfaces this account may use.
   *
   * `available` is the one to gate on: the server has already folded its own
   * master switch together with this person's grant, so there is a single
   * answer rather than two that can disagree. `features` is the raw grant list
   * and is only for saying so in words.
   *
   * A backend that predates this returns 404, and an older build that never
   * asks sees nothing new — both of which read as "no beta access", which is
   * the safe direction.
   */
  async getMyBetaAccess(): Promise<AppBetaAccess> {
    const response = await this.authFetch("/me/beta");
    if (!response.ok) {
      return { features: [], available: {} };
    }
    const body = (await response.json()) as { features?: string[]; available?: Record<string, boolean> };
    return { features: body.features ?? [], available: body.available ?? {} };
  }

  async lookupMerchantWalletLabel(address: string): Promise<string | null> {
    const normalizedAddress = ethers.utils.getAddress(address);
    const response = await this.authFetch(`/wallets/lookup/${encodeURIComponent(normalizedAddress)}`);
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as WalletLookupResponse;
    if (!body.found || !body.is_merchant) {
      return null;
    }
    const merchantName = (body.merchant_name || body.wallet_name || "").trim();
    return merchantName || null;
  }

  async saveTransactionMemo(txHash: string, memo: string): Promise<void> {
    const trimmed = memo.trim();
    if (!trimmed) {
      return;
    }
    const body: { tx_hash: string; chain_id?: number; memo: string } = { tx_hash: txHash, memo: trimmed };
    if (this.clientConfig?.activeChainId) {
      body.chain_id = this.clientConfig.activeChainId;
    }
    const response = await this.authFetch("/transactions/memo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error("Unable to save transaction memo.");
    }
  }

  /**
   * Files one location's application, in the shape the Location Approval Form
   * collects it.
   *
   * The same endpoint the web app posts to, and deliberately the same payload:
   * an application filed on a phone has to be indistinguishable from one filed
   * in a browser once it reaches the review queue.
   *
   * Returns the new location's id. Opening hours and a logo are written through
   * their own endpoints, which are addressed by that id and so can only run
   * once the listing exists.
   */
  async submitMerchantApplication(draft: MerchantApplicationDraft): Promise<number> {
    const selection = draft.selection;
    if (!selection) {
      throw new Error("Find your location first.");
    }
    if (draft.acceptsTips === null || draft.hasStaffTablet === null) {
      throw new Error("Answer every question on the Payment System step.");
    }

    // Which of the two paths this application is on. The backend re-fetches a
    // google_place submission from Google and overwrites the name, category and
    // coordinates from its own lookup; a manual one carries no place id at all,
    // and must not carry one, or it would be ambiguous which half of the record
    // Google actually vouched for.
    const placeFields =
      selection.source === "google_place"
        ? {
            listing_source: "google_place" as const,
            google_id: selection.place.googleId,
            name: selection.place.name,
            type: selection.place.type || draft.businessType.trim(),
            street: selection.place.street,
            city: selection.place.city,
            state: selection.place.state,
            zip: selection.place.zip,
            lat: selection.place.lat,
            lng: selection.place.lng,
            website: selection.place.website,
            image_url: selection.place.imageUrl,
            rating: selection.place.rating,
            maps_page: selection.place.mapsPage,
            opening_hours: selection.place.openingHours,
          }
        : {
            listing_source: "manual" as const,
            google_id: "",
            // Typed by the merchant, because Google returns the street as this
            // result's display name and inheriting it would put a shop on the
            // map called "1234 Main St".
            name: draft.locationName.trim(),
            type: draft.businessType.trim(),
            street: selection.address.street,
            city: selection.address.city,
            state: selection.address.state,
            zip: selection.address.zip,
            lat: selection.address.lat,
            lng: selection.address.lng,
            website: "",
            image_url: "",
            rating: 0,
            maps_page: "",
            opening_hours: [] as string[],
          };

    const response = await this.authFetch("/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: 0,
        owner_id: "",
        ...placeFields,

        description: draft.description.trim(),
        phone: draft.publicPhone.trim(),

        // Contact. admin_* and contact_phone are the same two answers under two
        // column names, a split the old single-sheet form left behind; the
        // backend mirrors whichever arrives, and sending both keeps the admin
        // panel and the approval email agreeing with the form.
        contact_name: draft.contactName.trim(),
        contact_phone: draft.contactPhone.trim(),
        admin_phone: draft.contactPhone.trim(),
        admin_email: draft.contactEmail.trim(),
        referral_source: draft.referralSource.trim(),

        // Payment System.
        pos_system: draft.posSystem.trim(),
        accepts_tips: draft.acceptsTips,
        has_staff_tablet: draft.hasStaffTablet,
      }),
    });

    if (!response.ok) {
      await throwRequestError(response, "Unable to submit your application");
    }

    // The id, so hours and a logo can be attached. An older backend answered
    // with the string "success", which is not an error here — it costs the
    // follow-up writes, not the application.
    try {
      const body = (await response.json()) as Record<string, unknown>;
      return asNumber(body.id);
    } catch {
      return 0;
    }
  }

  /**
   * A person's tax position. Drives the escrow card and the notification badge.
   */
  async getW9Status(): Promise<AppW9Status> {
    const response = await this.authFetch("/w9/status");
    if (!response.ok) {
      await throwRequestError(response, "Unable to load your tax status");
    }
    const body = (await response.json()) as Record<string, unknown>;
    return {
      taxYear: asNumber(body.tax_year),
      required: body.required === true,
      filingStatus: asString(body.filing_status),
      cleared: body.cleared === true,
      thresholdSfluv: asString(body.threshold_sfluv),
      earnedSfluv: asString(body.earned_sfluv),
      escrowedSfluv: asString(body.escrowed_sfluv),
      escrowedCount: asNumber(body.escrowed_count),
      escrowExpiresAt: (body.escrow_expires_at as string) || null,
      backPaySfluv: asString(body.back_pay_sfluv),
      backPayCount: asNumber(body.back_pay_count),
      formUrl: asString(body.form_url) || undefined,
      tier: normalizeW9Tier(asString(body.tier)),
      tierAcknowledged: body.tier_acknowledged === true,
      adminRequested: body.admin_requested === true,
      correctionNeeded: body.correction_needed === true,
      supportNeeded: body.support_needed === true,
      blocked: body.blocked === true,
      earnedBase: asString(body.earned_base) || "0",
      thresholdBase: asString(body.threshold_base) || "0",
      items: Array.isArray(body.items)
        ? (body.items as Array<Record<string, unknown>>).map((item) => ({
            source: asString(item.source),
            sourceLabel: asString(item.source_label),
            amountSfluv: asString(item.amount_sfluv),
            state: asString(item.state),
            escrowedAt: (item.escrowed_at as string) || null,
            expiresAt: (item.expires_at as string) || null,
          }))
        : [],
    };
  }

  /**
   * Returns a fresh link to the hosted tax form.
   *
   * Always fetched rather than cached: these links expire, and somebody tapping
   * "complete your tax form" three days later must not land on a dead page.
   */
  async startW9(): Promise<string> {
    const response = await this.authFetch("/w9/start", { method: "POST" });
    if (!response.ok) {
      await throwRequestError(response, "The tax form is unavailable right now");
    }
    const body = (await response.json()) as { form_url?: string };
    const url = asString(body.form_url);
    if (!url) {
      throw new Error("The tax form is unavailable right now. Please try again shortly.");
    }
    return url;
  }

  /**
   * Records that a tier's modal has been answered.
   *
   * Best effort by design: failing to record a dismissal shows the warning once
   * more, which is much the better of the two ways this can go wrong.
   */
  async acknowledgeW9Tier(tier: AppW9Tier): Promise<void> {
    await this.authFetch(`/w9/tier/${encodeURIComponent(tier)}/ack`, { method: "POST" });
  }

  // ── Bulletin and Messages ──────────────────────────────────────────────────

  /**
   * One request against the Bulletin API. A refusal is thrown as a
   * BulletinRequestError carrying the server's sentence and code, so screens
   * can show the sentence and branch on the code (profile_required,
   * suspended, rate_limited...).
   */
  private async bulletinRequest<T>(path: string, init: AppRequestInit = {}, fallback = "Something went wrong"): Promise<T> {
    const response = await this.authFetch(path, init);
    if (!response.ok) {
      const detail = await readResponseDetail(response);
      let message = fallback;
      let code = "error";
      try {
        const parsed = JSON.parse(detail) as { error?: string; code?: string };
        if (parsed?.error) message = parsed.error;
        if (parsed?.code) code = parsed.code;
      } catch {
        // Not JSON: keep the fallback sentence rather than showing raw text.
      }
      throw new BulletinRequestError(message, code, response.status);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private jsonInit(method: string, body?: unknown): RequestInit {
    return {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    };
  }

  getMyProfile(): Promise<UserProfile> {
    return this.bulletinRequest("/me/profile", {}, "Unable to load your profile");
  }

  saveMyProfile(input: { public_name: string; handle?: string | null; discoverable: boolean }): Promise<UserProfile> {
    return this.bulletinRequest("/me/profile", this.jsonInit("PUT", input), "Unable to save your profile");
  }

  getBulletinFeed(input: {
    lat: number;
    lng: number;
    radiusMiles?: number;
    category?: BulletinCategory | null;
    cursor?: string | null;
  }): Promise<BulletinFeedPage> {
    const params = new URLSearchParams();
    params.set("lat", String(input.lat));
    params.set("lng", String(input.lng));
    if (input.radiusMiles) params.set("radius_mi", String(input.radiusMiles));
    if (input.category) params.set("category", input.category);
    if (input.cursor) params.set("cursor", input.cursor);
    return this.bulletinRequest(`/bulletin/posts?${params.toString()}`, {}, "Unable to load the Bulletin");
  }

  getMyBulletinPosts(): Promise<BulletinPost[]> {
    return this.bulletinRequest("/bulletin/posts/mine", {}, "Unable to load your posts");
  }

  getBulletinPost(postId: number, near?: { lat: number; lng: number } | null): Promise<BulletinPost> {
    const query = near ? `?lat=${near.lat}&lng=${near.lng}` : "";
    return this.bulletinRequest(`/bulletin/posts/${postId}${query}`, {}, "Unable to load this post");
  }

  createBulletinPost(input: BulletinPostInput): Promise<BulletinPost> {
    return this.bulletinRequest("/bulletin/posts", this.jsonInit("POST", input), "Unable to post");
  }

  updateBulletinPost(postId: number, patch: BulletinPostPatch): Promise<BulletinPost> {
    return this.bulletinRequest(`/bulletin/posts/${postId}`, this.jsonInit("PATCH", patch), "Unable to update this post");
  }

  deleteBulletinPost(postId: number): Promise<void> {
    return this.bulletinRequest(`/bulletin/posts/${postId}`, { method: "DELETE" }, "Unable to delete this post");
  }

  uploadBulletinPhoto(postId: number, photo: { uri: string; mimeType?: string | null; fileName?: string | null }): Promise<BulletinPhoto> {
    const form = new FormData();
    const type = photo.mimeType && photo.mimeType.startsWith("image/") ? photo.mimeType : "image/jpeg";
    // React Native's FormData takes a file descriptor object, not a Blob.
    form.append("photo", { uri: photo.uri, name: photo.fileName || "photo.jpg", type } as unknown as Blob);
    return this.bulletinRequest(`/bulletin/posts/${postId}/photos`, { method: "POST", body: form }, "Unable to upload a photo");
  }

  async getBulletinPhotoDataUri(photoId: number): Promise<string | null> {
    const response = await this.authFetch(`/bulletin/photos/${photoId}`);
    if (!response.ok) {
      return null;
    }
    const contentType = response.headers.get("content-type")?.trim() || "";
    if (!contentType.startsWith("image/")) {
      return null;
    }
    const payload = await response.arrayBuffer();
    return `data:${contentType};base64,${Buffer.from(payload).toString("base64")}`;
  }

  leaveBulletinFeedback(postId: number, toUserId: string, positive: boolean): Promise<void> {
    return this.bulletinRequest(
      `/bulletin/posts/${postId}/feedback`,
      this.jsonInit("POST", { to_user_id: toUserId, positive }),
      "Unable to save feedback",
    );
  }

  searchSFLuvUsers(query: string): Promise<UserSearchResult> {
    return this.bulletinRequest(`/users/search?q=${encodeURIComponent(query)}`, {}, "Unable to search");
  }

  /** One person's public face: display name, username, badges, good trades. */
  getPublicUserProfile(userId: string): Promise<PublicUser> {
    return this.bulletinRequest(
      `/users/${encodeURIComponent(userId)}/public`,
      {},
      "Unable to load that profile",
    );
  }

  getConversations(): Promise<Conversation[]> {
    return this.bulletinRequest("/me/conversations", {}, "Unable to load messages");
  }

  /**
   * `unread` lists each unread conversation with its newest message, so reads
   * not yet confirmed can be taken off the count exactly (pendingReads.ts).
   * Absent from a server older than that.
   */
  getMessagingSummary(): Promise<{ unread_conversations: number; unread?: UnreadItem[] }> {
    return this.bulletinRequest("/me/messaging-summary", {}, "Unable to load messages");
  }

  startConversation(userId: string, postId?: number | null): Promise<Conversation> {
    return this.bulletinRequest(
      "/conversations",
      this.jsonInit("POST", { user_id: userId, post_id: postId ?? null }),
      "Unable to start a conversation",
    );
  }

  getConversation(conversationId: number): Promise<Conversation> {
    return this.bulletinRequest(`/conversations/${conversationId}`, {}, "Unable to load this conversation");
  }

  getConversationMessages(conversationId: number, beforeId?: number | null): Promise<MessagesPage> {
    const query = beforeId ? `?before=${beforeId}` : "";
    return this.bulletinRequest(`/conversations/${conversationId}/messages${query}`, {}, "Unable to load messages");
  }

  sendConversationMessage(
    conversationId: number,
    body: string,
    replyToId?: number | null,
    mentions?: MessageMention[],
  ): Promise<ChatMessage> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/messages`,
      this.jsonInit("POST", {
        body,
        reply_to_id: replyToId ?? null,
        // Left out when empty. A server too old to know mentions ignores them,
        // and the body still reads "@Name".
        ...(mentions && mentions.length > 0 ? { mentions } : {}),
      }),
      "Unable to send your message",
    );
  }

  /**
   * Messages in one conversation whose text contains `query`, newest first.
   * Pages with `beforeId` like the thread does. Throws a BulletinRequestError
   * with status 404 on a server that has no search yet.
   */
  searchConversationMessages(conversationId: number, query: string, beforeId?: number | null): Promise<MessagesPage> {
    const params = new URLSearchParams({ q: query });
    if (beforeId) {
      params.set("before", String(beforeId));
    }
    return this.bulletinRequest(
      `/conversations/${conversationId}/messages/search?${params.toString()}`,
      {},
      "Unable to search this conversation",
    );
  }

  /**
   * Records a transfer the wallet has already broadcast.
   *
   * `amountSfluvBase` is what the sender meant to send, shown in the bubble as
   * "(confirming)" until the indexer answers and replaces it with the real
   * figure. Passing it is what lets the Apple-Cash-style composer show an amount
   * immediately instead of a blank bubble.
   */
  attachConversationPayment(
    conversationId: number,
    txHash: string,
    options?: { amountSfluvBase?: string; note?: string },
  ): Promise<ChatMessage> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/payments`,
      this.jsonInit("POST", {
        tx_hash: txHash,
        amount_sfluv_base: options?.amountSfluvBase,
        note: options?.note,
      }),
      "Unable to add the payment to this conversation",
    );
  }

  // ── Reactions and replies ──────────────────────────────────────────────────

  /**
   * Adds or removes one emoji on one message. The response says which way it
   * went, so the client settles on the server's answer rather than its own
   * optimistic guess.
   */
  toggleMessageReaction(
    conversationId: number,
    messageId: number,
    emoji: string,
  ): Promise<{ added: boolean; reactions: MessageReaction[] }> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/messages/${messageId}/reactions`,
      this.jsonInit("POST", { emoji }),
      "Unable to react to that message",
    );
  }

  /**
   * Changes a message's text, within the five-minute window.
   *
   * The window is enforced on the server; this will be refused with
   * `edit_window_closed` once it has passed, which is what the client shows
   * rather than hiding the option based on its own clock.
   */
  editConversationMessage(
    conversationId: number,
    messageId: number,
    body: string,
    mentions: MessageMention[] = [],
  ): Promise<ChatMessage> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/messages/${messageId}`,
      // The tags go with the new text; an empty list clears the old ones.
      this.jsonInit("PATCH", { body, mentions }),
      "Unable to edit that message",
    );
  }

  /** Removes a message for everybody, leaving a tombstone in the thread. */
  deleteConversationMessage(conversationId: number, messageId: number): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/messages/${messageId}`,
      { method: "DELETE" },
      "Unable to delete that message",
    );
  }

  // ── Attachments ────────────────────────────────────────────────────────────

  /**
   * Sends photos or files as one message.
   *
   * Several at once because sending four photos is one action to the person
   * doing it, and four messages would read as four.
   */
  uploadConversationAttachments(
    conversationId: number,
    files: Array<{ uri: string; mimeType?: string | null; fileName?: string | null }>,
    options?: { body?: string; replyToId?: number | null },
  ): Promise<ChatMessage> {
    // ── Why this one request gets its own timeout ───────────────────────────
    //
    // Everything else here is a small JSON round trip and the shared 25-second
    // timeout is generous for it. This sends up to ten files of up to 25 MB.
    // On a phone's uplink that is minutes, not seconds, so the shared timeout
    // aborted the upload mid-stream — and because the abort happens on the
    // client the server often had the file already: the send "failed", the
    // toast said so, and the message turned up anyway. That is the attachments
    // "not sending correctly".
    const form = new FormData();
    files.forEach((file, index) => {
      form.append("files", {
        uri: file.uri,
        name: file.fileName || `attachment-${index}`,
        type: file.mimeType || "application/octet-stream",
      } as unknown as Blob);
    });
    if (options?.body) {
      form.append("body", options.body);
    }
    if (options?.replyToId) {
      form.append("reply_to_id", String(options.replyToId));
    }
    return this.bulletinRequest(
      `/conversations/${conversationId}/attachments`,
      { method: "POST", body: form, timeoutMs: ATTACHMENT_UPLOAD_TIMEOUT_MS },
      "Unable to send that attachment",
    );
  }

  /**
   * Attaches something that already exists rather than uploading bytes: a
   * transaction, a merchant, an event, a support ticket, or a link to scrape.
   */
  attachConversationReference(
    conversationId: number,
    input: {
      kind: Exclude<AttachmentKind, "image" | "file">;
      body?: string;
      tx_hash?: string;
      location_id?: number;
      event_id?: string;
      support_request_id?: number;
      link_url?: string;
      reply_to_id?: number | null;
    },
  ): Promise<ChatMessage> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/references`,
      this.jsonInit("POST", input),
      "Unable to share that",
    );
  }

  /**
   * An authenticated source for <Image>, so the native image loader fetches the
   * bytes itself.
   *
   * ── Why this exists alongside the data-URI reader ──────────────────────────
   *
   * The data URI below pulls the bytes through fetch and base64-encodes them on
   * the JS thread. For a photo that is several megabytes of binary turned into a
   * third again as much string, synchronously, per image — which blocks the
   * thread hard enough that every other attachment in the thread sits on its
   * loading placeholder waiting for a turn, and the thread stutters while you
   * scroll. That is the "other items get stuck loading".
   *
   * React Native's Image accepts headers on its source, so the fetch, the
   * decode and the caching all happen natively and none of it touches the JS
   * thread. That is what a thumbnail should use. The data URI is still the right
   * tool when the BYTES are what is wanted — writing a file to disk to save or
   * share it — which is what cacheAttachment does with it.
   */
  async getConversationAttachmentSource(
    conversationId: number,
    attachmentId: number,
  ): Promise<{ uri: string; headers: Record<string, string> } | null> {
    const headers = await this.getImageAuthHeaders();
    if (!headers) {
      return null;
    }
    return { uri: this.conversationAttachmentURL(conversationId, attachmentId), headers };
  }

  /** Where an attachment's bytes live. Pair with getImageAuthHeaders. */
  conversationAttachmentURL(conversationId: number, attachmentId: number): string {
    return endpoint(`/conversations/${conversationId}/attachments/${attachmentId}`);
  }

  /**
   * Headers that let the native image loader fetch an authenticated image.
   *
   * Resolved once and reused across many <Image> sources, which is the point:
   * a group thread draws one avatar per sender per run and asking Privy for a
   * token per image would be dozens of calls for one answer.
   */
  async getImageAuthHeaders(): Promise<Record<string, string> | null> {
    const accessToken = await this.getAccessToken();
    if (!accessToken) {
      return null;
    }
    return { ...clientMetadataHeaders(), "Access-Token": accessToken };
  }

  /**
   * Where a person's profile picture lives.
   *
   * Pair it with getImageAuthHeaders for an <Image> source. The route answers
   * 404 for somebody who has not set one, so the caller falls back to initials
   * on the image's error rather than asking first.
   */
  userAvatarURL(userId: string): string {
    return endpoint(`/users/${encodeURIComponent(userId)}/avatar`);
  }

  /** `version` only defeats the image cache after a change; the server ignores it. */
  contactAvatarURL(contactId: number, version: number): string {
    return `${endpoint(`/contacts/${contactId}/avatar`)}?v=${version}`;
  }

  /**
   * An attachment's bytes as text, for previewing the formats that ARE text.
   *
   * A CSV or a .txt can be shown as what it is; capped because the point is a
   * preview and nobody reads a megabyte of CSV in a modal.
   */
  async getConversationAttachmentText(
    conversationId: number,
    attachmentId: number,
    maxChars = 200_000,
  ): Promise<string | null> {
    const response = await this.authFetch(`/conversations/${conversationId}/attachments/${attachmentId}`);
    if (!response.ok) {
      return null;
    }
    const text = await response.text();
    return text.length > maxChars ? `${text.slice(0, maxChars)}\n\n…truncated` : text;
  }

  /**
   * An attachment's bytes, as a data URI.
   *
   * Fetched with the session rather than used as a plain image URL, because the
   * route is authenticated — an <Image source={{uri}}> would send no token and
   * get a 404.
   */
  async getConversationAttachmentDataUri(conversationId: number, attachmentId: number): Promise<string | null> {
    const response = await this.authFetch(`/conversations/${conversationId}/attachments/${attachmentId}`);
    if (!response.ok) {
      return null;
    }
    const contentType = response.headers.get("Content-Type") || "application/octet-stream";
    const buffer = await response.arrayBuffer();
    return `data:${contentType};base64,${Buffer.from(buffer).toString("base64")}`;
  }

  /**
   * A URL's metadata, without posting anything.
   *
   * What a link card in the thread is drawn from: links are sent as plain
   * text and every client renders their cards itself, through the cache in
   * services/linkPreviews.ts. Returns empty strings rather than failing when
   * the page is unreachable, and the card then shows the bare URL.
   */
  previewLink(url: string): Promise<{
    url: string;
    title: string;
    description: string;
    image_url: string;
    site_name: string;
  }> {
    return this.bulletinRequest(
      "/link-preview",
      this.jsonInit("POST", { url }),
      "Unable to read that link",
    );
  }

  /** The photos and files shared in a thread, for the info screen. */
  searchConversationFiles(conversationId: number, query?: string): Promise<ConversationFile[]> {
    const search = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    return this.bulletinRequest(
      `/conversations/${conversationId}/files${search}`,
      {},
      "Unable to load this conversation's files",
    );
  }

  // ── Group chats ────────────────────────────────────────────────────────────

  createGroupConversation(title: string, userIds: string[]): Promise<Conversation> {
    return this.bulletinRequest(
      "/conversations/groups",
      this.jsonInit("POST", { title, user_ids: userIds }),
      "Unable to create that group",
    );
  }

  updateGroupConversation(
    conversationId: number,
    patch: { title?: string; clear_icon?: boolean },
  ): Promise<Conversation> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/group`,
      this.jsonInit("PATCH", patch),
      "Unable to update that group",
    );
  }

  uploadGroupIcon(
    conversationId: number,
    photo: { uri: string; mimeType?: string | null; fileName?: string | null },
  ): Promise<{ icon_attachment_id: number }> {
    const form = new FormData();
    form.append("photo", {
      uri: photo.uri,
      name: photo.fileName || "group-icon.jpg",
      type: photo.mimeType || "image/jpeg",
    } as unknown as Blob);
    return this.bulletinRequest(
      `/conversations/${conversationId}/group/icon`,
      { method: "POST", body: form },
      "Unable to set the group picture",
    );
  }

  addGroupMember(conversationId: number, userId: string): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/group/members`,
      this.jsonInit("POST", { user_id: userId }),
      "Unable to add them to the group",
    );
  }

  /** Removing yourself is leaving. The server treats it as the same call. */
  removeGroupMember(conversationId: number, userId: string): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/group/members/${encodeURIComponent(userId)}`,
      { method: "DELETE" },
      "Unable to remove them from the group",
    );
  }

  setGroupMemberRole(conversationId: number, userId: string, role: ConversationRole): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/group/members/${encodeURIComponent(userId)}/role`,
      this.jsonInit("PUT", { user_id: userId, role }),
      "Unable to change their role",
    );
  }

  // ── Profile pictures ───────────────────────────────────────────────────────

  uploadMyProfileAvatar(photo: {
    uri: string;
    mimeType?: string | null;
    fileName?: string | null;
  }): Promise<void> {
    const form = new FormData();
    form.append("photo", {
      uri: photo.uri,
      name: photo.fileName || "avatar.jpg",
      type: photo.mimeType || "image/jpeg",
    } as unknown as Blob);
    return this.bulletinRequest(
      "/me/profile/avatar",
      { method: "PUT", body: form },
      "Unable to save your picture",
    );
  }

  deleteMyProfileAvatar(): Promise<void> {
    return this.bulletinRequest("/me/profile/avatar", { method: "DELETE" }, "Unable to remove your picture");
  }

  async getUserAvatarDataUri(userId: string): Promise<string | null> {
    const response = await this.authFetch(`/users/${encodeURIComponent(userId)}/avatar`);
    if (!response.ok) {
      return null;
    }
    const contentType = response.headers.get("Content-Type") || "image/jpeg";
    const buffer = await response.arrayBuffer();
    return `data:${contentType};base64,${Buffer.from(buffer).toString("base64")}`;
  }

  // ── Contact cards ──────────────────────────────────────────────────────────

  async getContactDetail(contactId: number): Promise<AppContact> {
    const body = await this.bulletinRequest<GetUserResponse["contacts"][number]>(
      `/contacts/${contactId}`,
      {},
      "Unable to load that contact",
    );
    return mapContact(body);
  }

  async patchContact(
    contactId: number,
    patch: { name?: string; address?: string; is_favorite?: boolean; notes?: string },
  ): Promise<AppContact> {
    const body = await this.bulletinRequest<GetUserResponse["contacts"][number]>(
      `/contacts/${contactId}`,
      this.jsonInit("PATCH", patch),
      "Unable to save that contact",
    );
    return mapContact(body);
  }

  uploadContactAvatar(
    contactId: number,
    photo: { uri: string; mimeType?: string | null; fileName?: string | null },
  ): Promise<void> {
    const form = new FormData();
    form.append("photo", {
      uri: photo.uri,
      name: photo.fileName || "contact.jpg",
      type: photo.mimeType || "image/jpeg",
    } as unknown as Blob);
    return this.bulletinRequest(
      `/contacts/${contactId}/avatar`,
      { method: "PUT", body: form },
      "Unable to save that picture",
    );
  }

  async getContactAvatarDataUri(contactId: number): Promise<string | null> {
    const response = await this.authFetch(`/contacts/${contactId}/avatar`);
    if (!response.ok) {
      return null;
    }
    const contentType = response.headers.get("Content-Type") || "image/jpeg";
    const buffer = await response.arrayBuffer();
    return `data:${contentType};base64,${Buffer.from(buffer).toString("base64")}`;
  }

  deleteContactAvatar(contactId: number): Promise<void> {
    return this.bulletinRequest(`/contacts/${contactId}/avatar`, { method: "DELETE" }, "Unable to remove that picture");
  }

  // ── Support replies ────────────────────────────────────────────────────────

  /**
   * Opens a chat with whoever submitted a support request, posts the ticket as
   * a reference card, and returns a draft opening line for the composer.
   *
   * Admin-only on the server. Refuses a request that came from the website,
   * which has no account to message.
   */
  openSupportConversation(requestId: number): Promise<{
    conversation_id: number;
    user_id: string;
    draft: string;
    message?: ChatMessage;
  }> {
    return this.bulletinRequest(
      `/admin/support-requests/${requestId}/conversation`,
      { method: "POST" },
      "Unable to open a chat with them",
    );
  }

  /**
   * Submits a support request from inside the app.
   *
   * Goes through authFetch, which is the whole point: the signed-in caller is
   * what lets the alert offer staff a "Message" button rather than only an
   * email reply.
   */
  submitSupportRequest(input: {
    email: string;
    name: string;
    subject: string;
    subject_slug: string;
    message: string;
  }): Promise<{ reference: string }> {
    return this.bulletinRequest(
      "/support/requests",
      this.jsonInit("POST", input),
      "Unable to send your message",
    );
  }

  /**
   * Marks a thread read up to `upTo`, the newest message that was on screen —
   * not whatever has reached the server since. A server older than that marks
   * it read to its newest, as it always did.
   */
  markConversationRead(conversationId: number, upTo?: number): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/read`,
      upTo ? this.jsonInit("POST", { up_to: upTo }) : { method: "POST" },
      "Unable to update messages",
    );
  }

  /**
   * Silences a thread's pushes for a while. 0 clears the mute.
   *
   * Minutes rather than a timestamp, so the client does not have to agree with
   * the server about the current time.
   */
  muteConversation(conversationId: number, minutes: number): Promise<{ muted: boolean }> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/mute`,
      this.jsonInit("POST", { minutes }),
      "Unable to change notifications for this conversation",
    );
  }

  /**
   * Hides a thread from everybody in it.
   *
   * A soft delete on the server — the rows stay so a report against a message
   * in it can still be answered — but it is gone for every member, which is a
   * capability any one of them has over everybody else's copy.
   */
  deleteConversationForEveryone(conversationId: number): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}`,
      { method: "DELETE" },
      "Unable to delete that conversation",
    );
  }

  /** Leaves a group, optionally tombstoning everything you said in it. */
  leaveGroup(conversationId: number, deleteMyMessages = false): Promise<void> {
    return this.bulletinRequest(
      `/conversations/${conversationId}/group/leave`,
      this.jsonInit("POST", { delete_my_messages: deleteMyMessages }),
      "Unable to leave that group",
    );
  }

  archiveConversation(conversationId: number): Promise<void> {
    return this.bulletinRequest(`/conversations/${conversationId}/archive`, { method: "POST" }, "Unable to archive");
  }

  blockUser(userId: string): Promise<void> {
    return this.bulletinRequest("/blocks", this.jsonInit("POST", { user_id: userId }), "Unable to block");
  }

  unblockUser(userId: string): Promise<void> {
    return this.bulletinRequest(`/blocks/${encodeURIComponent(userId)}`, { method: "DELETE" }, "Unable to unblock");
  }

  reportContent(input: { target_type: "post" | "message" | "user"; target_id: string; reason: ReportReason; details?: string }): Promise<void> {
    return this.bulletinRequest("/reports", this.jsonInit("POST", input), "Unable to send the report");
  }
}

/**
 * The code (or this person's reward for its event) was already redeemed. The
 * caller checks whether the event has a survey for them before showing it.
 */
export class AlreadyRedeemedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AlreadyRedeemedError";
  }
}

function mapEventSurvey(raw: unknown): AppEventSurvey | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const body = raw as Record<string, unknown>;
  const questions = Array.isArray(body.questions) ? body.questions : [];
  return {
    eventId: asString(body.event_id),
    eventTitle: asString(body.event_title),
    intro: asString(body.intro),
    bonusSfluv: asNumber(body.bonus_sfluv) ?? 0,
    closesAt: asNumber(body.closes_at) ?? 0,
    status: (asString(body.status) || "open") as AppEventSurvey["status"],
    payoutState: (asString(body.payout_state) || undefined) as AppEventSurvey["payoutState"],
    questions: questions
      .filter((q): q is Record<string, unknown> => Boolean(q) && typeof q === "object")
      .map(
        (q): AppEventSurveyQuestion => ({
          id: asString(q.id),
          kind: (asString(q.kind) || "text") as AppEventSurveyQuestion["kind"],
          prompt: asString(q.prompt),
          options: Array.isArray(q.options) ? q.options.map((o) => asString(o)).filter(Boolean) : [],
          scaleMax:
            typeof q.scale_max === "number" && Number.isInteger(q.scale_max) && q.scale_max >= 2 && q.scale_max <= 10
              ? q.scale_max
              : 5,
          required: q.required === true,
        }),
      ),
  };
}

/** Whether a survey still has something for this person: answering, or claiming a refused bonus. */
export function surveyNeedsAction(survey: AppEventSurvey): boolean {
  return (
    survey.status === "open" ||
    (survey.status === "answered" && (survey.payoutState === "blocked" || survey.payoutState === "failed"))
  );
}
