/**
 * Rubicon (Pago) "Payment by link" client, used to collect the car service fee.
 *
 * Flow (see PAYMENTS.md and API_Documentation_Payment_Redirect_Page.pdf):
 *   1. POST {base}/api/login                 -> access_token
 *   2. POST {base}/api/external/pblGenerate  -> payment link + referenceNumber
 *   3. The client pays on Rubicon's page.
 *   4. Rubicon calls our `rubicon-webhook` (PUT, header ApiKey) with the result.
 *
 * Every value comes from Supabase secrets. Until they are all set,
 * getRubiconConfig() returns null and the app says payment is "coming soon".
 */

export const SERVICE_FEE_RATE = 0.05;
export const MIN_SERVICE_FEE = 2; // EUR
export const PAYMENT_CURRENCY = "EUR";

export interface RubiconConfig {
  baseUrl: string;
  username: string;
  password: string;
  apiKey: string;
  nuis: string;
  businessCustomerId: string;
  pagoAccountId: string;
  commissionPaidByUser: boolean;
}

export const getRubiconConfig = (): RubiconConfig | null => {
  const read = (name: string) => Deno.env.get(name)?.trim() ?? "";
  const config = {
    baseUrl: read("RUBICON_BASE_URL").replace(/\/+$/, ""),
    username: read("RUBICON_USERNAME"),
    password: read("RUBICON_PASSWORD"),
    apiKey: read("RUBICON_API_KEY"),
    nuis: read("RUBICON_NUIS"),
    businessCustomerId: read("RUBICON_BUSINESS_CUSTOMER_ID"),
    pagoAccountId: read("RUBICON_PAGO_ACCOUNT_ID"),
    commissionPaidByUser: read("RUBICON_COMMISSION_PAID_BY_USER").toLowerCase() === "true",
  };
  const required = [
    config.baseUrl,
    config.username,
    config.password,
    config.apiKey,
    config.nuis,
    config.businessCustomerId,
    config.pagoAccountId,
  ];
  return required.every(Boolean) ? config : null;
};

export class RubiconError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "RubiconError";
  }
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export interface FeeBookingFields {
  totalPrice: number | string | null;
  fee?: number | string | null;
  insuranceTotal?: number | string | null;
  deliveryFee?: number | string | null;
  crossBorderDeposit?: number | string | null;
}

/**
 * Service fee to charge for a car booking: 5% of the rental (+ child seat and
 * additional driver), at least €2. Same rule as CarBilling.tsx.
 *
 * The fee saved on the booking comes from the browser, so it is checked
 * against the total the provider confirmed: totalPrice minus the fee and the
 * extras that carry no fee (insurance, delivery, cross border deposit).
 * totalPrice is rounded to whole euros at booking time, hence the small margin.
 */
export const computeServiceFee = (booking: FeeBookingFields): number => {
  const num = (value: number | string | null | undefined) => {
    const n = Number(value ?? 0);
    return Number.isFinite(n) ? n : 0;
  };
  const storedFee = num(booking.fee);
  const extrasWithoutFee =
    num(booking.insuranceTotal) + num(booking.deliveryFee) + num(booking.crossBorderDeposit);
  const feeBase = Math.max(0, num(booking.totalPrice) - storedFee - extrasWithoutFee);
  const expectedFee = Math.max(MIN_SERVICE_FEE, round2(feeBase * SERVICE_FEE_RATE));

  if (storedFee >= expectedFee - 0.05) return round2(Math.max(storedFee, MIN_SERVICE_FEE));
  return expectedFee;
};

/** ISO 8601 without milliseconds, like the documentation example (2025-07-01T23:59:59Z). */
export const toRubiconDate = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, "Z");

const readBody = async (response: Response): Promise<any> => {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
};

const login = async (config: RubiconConfig): Promise<string> => {
  // The documentation says every request carries X-API-Key and X-NUIS: the login too.
  // Without them their server answers 403 before reaching the API.
  const response = await fetch(`${config.baseUrl}/api/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": config.apiKey,
      "X-NUIS": config.nuis,
    },
    body: JSON.stringify({ username: config.username, password: config.password }),
  });
  const body = await readBody(response);
  const token = body?.access_token;
  if (!response.ok || typeof token !== "string" || !token) {
    // body may echo the account but never the password: safe to log
    throw new RubiconError("Rubicon login failed", response.status, body);
  }
  if (body?.isBusinessAccount === false) {
    console.warn("[Rubicon] The login account is not a business account: links may not be accepted");
  }
  return token;
};

export interface PaymentLinkRequest {
  amount: number;
  validUntil: Date;
  description: string;
  okUrl: string;
  failUrl: string;
  client?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
}

export interface PaymentLink {
  link: string;
  referenceNumber: string;
}

export const createPaymentLink = async (
  config: RubiconConfig,
  request: PaymentLinkRequest,
): Promise<PaymentLink> => {
  const token = await login(config);

  const response = await fetch(`${config.baseUrl}/api/external/pblGenerate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-API-Key": config.apiKey,
      "X-NUIS": config.nuis,
    },
    body: JSON.stringify({
      businessCustomerId: config.businessCustomerId,
      pagoAccountId: config.pagoAccountId,
      amount: request.amount,
      currencyCode: PAYMENT_CURRENCY,
      validDate: toRubiconDate(request.validUntil),
      description: request.description,
      okUrlWooCommerce: request.okUrl,
      failUrlWooCommerce: request.failUrl,
      commissionPaidByUser: config.commissionPaidByUser,
      ...(request.client ? { client: request.client } : {}),
    }),
  });

  const body = await readBody(response);
  const link = body?.result?.link;
  const rawReference = body?.result?.referenceNumber;
  const referenceNumber =
    typeof rawReference === "number" ? String(rawReference) : rawReference;
  // The documentation shows statusCode 0 on success, but the live API answers 200
  // (seen on 2026-11-27). Accept both; anything else is an error.
  const statusCode = body?.statusCode;
  const statusOk =
    statusCode === undefined || statusCode === 0 || (statusCode >= 200 && statusCode < 300);
  if (
    !response.ok ||
    body?.succeeded !== true ||
    !statusOk ||
    typeof link !== "string" ||
    !link ||
    typeof referenceNumber !== "string" ||
    !referenceNumber
  ) {
    throw new RubiconError("Rubicon could not create the payment link", response.status, body);
  }

  return { link, referenceNumber };
};

/** Compares two secrets without leaking where they differ through timing. */
export const safeEqual = (a: string, b: string): boolean => {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
};
