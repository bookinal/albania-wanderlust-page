import { apiClient } from "./apiClient";

/**
 * Online payment of the car service fee through Rubicon (Pago) "Payment by link".
 *
 * The edge function `create-rubicon-payment` checks the booking, computes the
 * amount itself (5%, at least €2) and returns Rubicon's payment page. The
 * booking becomes paid when Rubicon notifies `rubicon-webhook`, not when the
 * client comes back to the site.
 */

export interface RubiconPaymentLink {
  link: string;
  referenceNumber: string;
  amount: number;
  currency: string;
  reused?: boolean;
}

export type PaymentErrorCode =
  | "not_configured"
  | "not_confirmed"
  | "already_paid"
  | "not_payable"
  | "provider_error"
  | "storage_error"
  | "unknown";

export class PaymentError extends Error {
  constructor(
    message: string,
    readonly code: PaymentErrorCode = "unknown",
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

/** Reads { error, code } from a non-2xx edge function response. */
const readFunctionError = async (
  error: unknown,
): Promise<{ message?: string; code?: string }> => {
  const context = (error as { context?: unknown })?.context;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json();
      return { message: body?.error, code: body?.code };
    } catch {
      // not JSON
    }
  }
  return { message: (error as Error)?.message };
};

export const createRubiconPayment = async (
  bookingId: string,
): Promise<RubiconPaymentLink> => {
  const { data, error } = await apiClient.functions.invoke<RubiconPaymentLink>(
    "create-rubicon-payment",
    { body: { bookingId } },
  );

  if (error || !data?.link) {
    const { message, code } = error
      ? await readFunctionError(error)
      : { message: "No payment link returned", code: undefined };
    console.error("[Payment Service] create-rubicon-payment failed:", code, message);
    throw new PaymentError(
      message || "Could not start the payment",
      (code as PaymentErrorCode) || "unknown",
    );
  }

  return data;
};

const paymentService = { createRubiconPayment };

export default paymentService;
