import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  computeServiceFee,
  createPaymentLink,
  getRubiconConfig,
  PAYMENT_CURRENCY,
  RubiconError,
} from "../_shared/rubicon.ts";

/**
 * Creates a Rubicon (Pago) payment link for the service fee of a car booking.
 *
 * The app only sends the booking id. Only the client who made the booking can
 * call it, only once the provider has confirmed it and while it is unpaid. The
 * amount is computed here from the booking (5%, at least €2), never taken from
 * the browser. A still-valid link for the same amount is reused, so clicking
 * "Pay" twice does not create two payments.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");

/** Where Rubicon sends the client back. FRONTEND_URL is a secret, not the Origin header. */
const FRONTEND_URL = (Deno.env.get("FRONTEND_URL") || "https://www.bookinal.com").replace(/\/+$/, "");

/** How long a payment link stays valid. */
const LINK_VALIDITY_MS = 30 * 60 * 1000;
/** A link this close to expiry is not reused: the client needs time to pay. */
const MIN_REMAINING_MS = 5 * 60 * 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const splitName = (fullName: string | null | undefined) => {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") || parts[0] };
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) {
    return json({ error: "Function not configured" }, 500);
  }

  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return json({ error: "Unauthorized" }, 401);

  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const {
    data: { user },
    error: authError,
  } = await supabaseUser.auth.getUser(token);
  if (authError || !user) return json({ error: "Invalid or expired token" }, 401);

  let bookingId: string | undefined;
  try {
    bookingId = (await req.json())?.bookingId;
  } catch {
    // handled below
  }
  if (!bookingId) return json({ error: "bookingId is required" }, 400);

  const { data: booking, error: bookingError } = await supabaseAdmin
    .from("booking")
    .select(
      'id, "userId", "propertyType", status, payment_status, "totalPrice", fee, "insuranceTotal", "deliveryFee", "crossBorderDeposit", "requesterName", "contactMail"',
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (bookingError) console.error("[create-rubicon-payment] Booking lookup failed:", bookingError);
  if (bookingError || !booking) return json({ error: "Booking not found" }, 404);
  if (booking.userId !== user.id) return json({ error: "Forbidden" }, 403);
  if (booking.propertyType !== "car") {
    return json({ error: "This booking has nothing to pay", code: "not_payable" }, 409);
  }
  if (booking.status !== "confirmed") {
    return json({ error: "The provider has not confirmed this booking", code: "not_confirmed" }, 409);
  }
  if (booking.payment_status === "paid") {
    return json({ error: "This booking is already paid", code: "already_paid" }, 409);
  }
  if (booking.payment_status !== "pending" && booking.payment_status !== "failed") {
    return json({ error: "This booking cannot be paid", code: "not_payable" }, 409);
  }

  const config = getRubiconConfig();
  if (!config) {
    return json({ error: "Online payment is not available yet", code: "not_configured" }, 503);
  }

  const amount = computeServiceFee(booking);
  if (Math.abs(amount - Number(booking.fee ?? 0)) > 0.01) {
    console.warn("[create-rubicon-payment] Fee differs from the saved one:", {
      bookingId,
      saved: booking.fee,
      charged: amount,
    });
  }

  // Reuse a link that is still valid for the same amount
  const { data: existing } = await supabaseAdmin
    .from("rubicon_payment")
    .select("payment_link, reference_number, amount, valid_until")
    .eq("booking_id", bookingId)
    .eq("status", "pending")
    .gt("valid_until", new Date(Date.now() + MIN_REMAINING_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing && Math.abs(Number(existing.amount) - amount) < 0.005) {
    return json({
      link: existing.payment_link,
      referenceNumber: existing.reference_number,
      amount,
      currency: PAYMENT_CURRENCY,
      reused: true,
    });
  }

  const validUntil = new Date(Date.now() + LINK_VALIDITY_MS);
  const returnUrl = (result: "success" | "failed") =>
    `${FRONTEND_URL}/myBookings?payment=${result}&booking=${encodeURIComponent(bookingId!)}`;

  let paymentLink;
  try {
    paymentLink = await createPaymentLink(config, {
      amount,
      validUntil,
      description: `BOOKinAL service fee - booking #${bookingId.slice(0, 8).toUpperCase()}`,
      okUrl: returnUrl("success"),
      failUrl: returnUrl("failed"),
      client: {
        ...splitName(booking.requesterName),
        ...(booking.contactMail ? { email: booking.contactMail } : {}),
      },
    });
  } catch (error) {
    if (error instanceof RubiconError) {
      console.error("[create-rubicon-payment] Rubicon error:", error.message, error.status, error.details);
    } else {
      console.error("[create-rubicon-payment] Rubicon request failed:", error);
    }
    return json({ error: "Could not create the payment link", code: "provider_error" }, 502);
  }

  // Without this row the webhook could not match the payment to the booking
  const { error: insertError } = await supabaseAdmin.from("rubicon_payment").insert({
    booking_id: bookingId,
    reference_number: paymentLink.referenceNumber,
    payment_link: paymentLink.link,
    amount,
    currency: PAYMENT_CURRENCY,
    valid_until: validUntil.toISOString(),
  });
  if (insertError) {
    console.error("[create-rubicon-payment] Could not save the payment link:", insertError);
    return json({ error: "Could not create the payment link", code: "storage_error" }, 500);
  }

  console.log("[create-rubicon-payment] Link created:", {
    bookingId,
    referenceNumber: paymentLink.referenceNumber,
    amount,
  });

  return json({
    link: paymentLink.link,
    referenceNumber: paymentLink.referenceNumber,
    amount,
    currency: PAYMENT_CURRENCY,
  });
});
