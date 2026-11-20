import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { sendContactUnlockNotifications } from "../_shared/contactUnlockNotifications.ts";
import { safeEqual } from "../_shared/rubicon.ts";

/**
 * Rubicon (Pago) "Payment by link" notification.
 *
 * Rubicon calls this with PUT, the shared key in the `ApiKey` header and
 *   { "ReferenceNumber": "...", "Identifier": "<NUIS>", "Status": "paid" | "failed" }
 * ("Status" is missing on the success-only version of the webhook: that means paid).
 *
 * On "paid" the booking becomes paid and both sides get the contact details by
 * email. Each step only applies once, so a repeated notification changes nothing.
 * Gateway JWT verification is off for this function (config.toml): the ApiKey
 * header is the authentication.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const WEBHOOK_API_KEY = Deno.env.get("RUBICON_WEBHOOK_API_KEY")?.trim();
const RUBICON_NUIS = Deno.env.get("RUBICON_NUIS")?.trim();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Field names as documented (PascalCase), with a camelCase fallback. */
const pick = (body: Record<string, unknown>, name: string): string | undefined => {
  const value = body[name] ?? body[name.charAt(0).toLowerCase() + name.slice(1)];
  return typeof value === "string" ? value.trim() : undefined;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "PUT" && req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !WEBHOOK_API_KEY) {
    console.error("[rubicon-webhook] Not configured: RUBICON_WEBHOOK_API_KEY is missing");
    return json({ error: "Not configured" }, 503);
  }

  if (!safeEqual(req.headers.get("ApiKey")?.trim() ?? "", WEBHOOK_API_KEY)) {
    console.warn("[rubicon-webhook] Rejected: wrong or missing ApiKey header");
    return json({ error: "Unauthorized" }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid body" }, 400);

  const referenceNumber = pick(body, "ReferenceNumber");
  const identifier = pick(body, "Identifier");
  const rawStatus = pick(body, "Status")?.toLowerCase();
  console.log("[rubicon-webhook] Notification:", { referenceNumber, identifier, status: rawStatus });

  if (!referenceNumber) return json({ error: "ReferenceNumber is required" }, 400);
  if (RUBICON_NUIS && identifier && identifier !== RUBICON_NUIS) {
    console.warn("[rubicon-webhook] Rejected: Identifier does not match RUBICON_NUIS");
    return json({ error: "Unknown business" }, 403);
  }

  const outcome = !rawStatus || rawStatus === "paid" ? "paid" : rawStatus === "failed" ? "failed" : null;
  if (!outcome) return json({ error: `Unknown Status: ${rawStatus}` }, 400);

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: payment, error: paymentError } = await supabase
    .from("rubicon_payment")
    .select("id, booking_id, status, amount")
    .eq("reference_number", referenceNumber)
    .maybeSingle();

  if (paymentError) {
    console.error("[rubicon-webhook] Payment lookup failed:", paymentError);
    return json({ error: "Lookup failed" }, 500); // let Rubicon retry
  }
  if (!payment) {
    console.warn("[rubicon-webhook] Unknown ReferenceNumber:", referenceNumber);
    return json({ error: "Unknown ReferenceNumber" }, 404);
  }

  const now = new Date().toISOString();

  if (outcome === "failed") {
    if (payment.status === "pending") {
      await supabase
        .from("rubicon_payment")
        .update({ status: "failed", updated_at: now })
        .eq("id", payment.id)
        .eq("status", "pending");

      // Shows "payment failed, try again" to the client; a later payment still wins
      await supabase
        .from("booking")
        .update({ payment_status: "failed", updatedAt: now })
        .eq("id", payment.booking_id)
        .eq("status", "confirmed")
        .eq("payment_status", "pending");
    }
    return json({ received: true, status: "failed" });
  }

  // outcome === "paid"
  const { data: newlyPaid, error: markError } = await supabase
    .from("rubicon_payment")
    .update({ status: "paid", paid_at: now, updated_at: now })
    .eq("id", payment.id)
    .neq("status", "paid")
    .select("id");

  if (markError) {
    console.error("[rubicon-webhook] Could not mark the payment as paid:", markError);
    return json({ error: "Update failed" }, 500); // let Rubicon retry
  }
  if (!newlyPaid?.length) return json({ received: true, duplicate: true });

  const { data: updatedBookings, error: bookingError } = await supabase
    .from("booking")
    .update({
      payment_status: "paid",
      payment_intent_id: referenceNumber,
      paid_at: now,
      updatedAt: now,
    })
    .eq("id", payment.booking_id)
    .eq("status", "confirmed")
    .in("payment_status", ["pending", "failed"])
    .select("*");

  if (bookingError) {
    console.error("[rubicon-webhook] Could not update the booking:", payment.booking_id, bookingError);
    // undo so that Rubicon's retry gets another chance
    await supabase
      .from("rubicon_payment")
      .update({ status: payment.status, paid_at: null, updated_at: now })
      .eq("id", payment.id);
    return json({ error: "Update failed" }, 500);
  }

  const booking = updatedBookings?.[0];
  if (!booking) {
    // Paid, but the booking was cancelled (or already paid with another link) in the meantime
    console.error(
      "[rubicon-webhook] MANUAL CHECK: payment received for a booking that is not awaiting payment " +
        "(cancelled or paid twice?). A refund may be needed.",
      { bookingId: payment.booking_id, referenceNumber, amount: payment.amount },
    );
    return json({ received: true, bookingUpdated: false });
  }

  try {
    await sendContactUnlockNotifications(supabase, booking, {
      supabaseUrl: SUPABASE_URL,
      serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    });
  } catch (emailError) {
    console.error("[rubicon-webhook] Contact unlock emails failed:", emailError);
  }

  console.log("[rubicon-webhook] Booking paid:", { bookingId: booking.id, referenceNumber });
  return json({ received: true, status: "paid" });
});
