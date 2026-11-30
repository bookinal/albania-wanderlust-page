# Online payment: Rubicon (Pago) "Payment by link"

Car bookings pay a **service fee online**: 5% of the rental (plus child seat and additional
driver), **at least €2**, in **EUR**. Apartment bookings are free (`payment_status = 'not_required'`).
Once the fee is paid, client and provider get each other's contact details by email.

PayPal and Stripe were removed on 20 Nov 2026: neither can receive payments for a business
in Albania (live PayPal captures failed with `COMPLIANCE_VIOLATION`). Rubicon sh.a. (Pago)
is an Albanian e-money institution licensed by the Bank of Albania. Its API document is
`API_Documentation_Payment_Redirect_Page.pdf` in the repo root.

## Status (paused on 20 Nov 2026)

**Paused.** Flavi has not finished signing the Rubicon documents or setting up the Pago business
account. The work resumes once the account is active and Rubicon answers the email below.

**27 Nov 2026:** the `X-API-Key`, the login, `businessCustomerId` and `pagoAccountId` have been
received. The base URL is `https://rubi.pxou.com` (`RUBICON_BASE_URL`): Apache, Let's Encrypt certificate.
A call without credentials gets a 403 from Apache, even on `/api/login`. So the login now also sends
`X-API-Key` and `X-NUIS`, as the documentation says every request must. If the 403 stays with the
key, Rubicon probably allows only known IP addresses. Supabase Edge Functions have no fixed outgoing IP,
so that would need a fixed-IP proxy or an exception from Rubicon.

**Login checked on 27 Nov 2026** from the owner's PC with the API key: HTTP 200, `access_token` received,
`isBusinessAccount: true`, role `ROLE_CUSTOMER`. So the 403 was only the missing headers, and
there's probably no IP allowlist. The username is the account's phone number **followed by `B`**
(format `+355…B`). Rubicon has **no test environment**, so the
integration is tested in production with a real payment of the €2 minimum (see "Real-money test" below).

**First real test on 27 Nov 2026 (15:26):** prod accepted the call, and Rubicon **created the link** in EUR
(`pp.pago.al/merchant-payment-form?h=…`, reference `261100059791`). But the response had
`statusCode: 200`, while the documentation shows `0` for success. Our check only accepted `0`, so the link
was refused and the client saw an error (502 `provider_error`). No money was taken and no row was saved.
**Fixed** in `_shared/rubicon.ts`: `statusCode` 0 or 2xx with `succeeded: true` now counts as success.
`create-rubicon-payment` must be redeployed (it bundles the shared file).

**Second test, 27 Nov 2026 (15:37):** after the redeploy the link was created and saved (reference
`261100059794`, €3.00 EUR) and the client paid on Pago's page. But **Rubicon never called
`rubicon-webhook`**: no request at all in the function logs, so the booking stayed `pending`. The webhook is
not yet set up on Rubicon's side. To do: give Rubicon the URL, the `PUT` method and the `ApiKey` value, and
ask for both "paid" and "failed". For this payment, once Pago shows it as received, the "paid" call can be
replayed by hand with the same body Rubicon would send (`ReferenceNumber`, `Identifier`, `Status: "paid"`).

**30 Nov 2026:** the owner confirmed the €3 left the client's card and reached the business account. The
logs still show **zero** calls from Rubicon to `rubicon-webhook` (or any other path) since 27 Nov, so the
problem is on Rubicon's side: the webhook isn't set up. Careful: `expire-bookings` cancels a confirmed booking
still `pending` payment once its start date arrives, so a paid booking must be marked paid before that.

**30 Nov 2026, 13:38 UTC: manual replay OK.** The owner sent the "paid" call for `261100059794` by hand
(same body and `ApiKey` header Rubicon would use). The webhook answered 200: the payment row and the booking
are `paid`, and both contact-unlock emails were sent. **The whole flow works on prod.** The only thing left is
on Rubicon's side: set up the webhook so this happens on its own. Until then, after every real payment, check it
in Pago, then replay "paid" for its reference with
`powershell -ExecutionPolicy Bypass -File "C:\Users\wolow\Desktop\Flavi\albania-wanderlust-page\scripts\rubicon-replay-paid.ps1"`
(or `scripts\rubicon-replay-paid.ps1` when the terminal is already in the project folder). It asks for the reference and the
`RUBICON_WEBHOOK_API_KEY` value. A 200 answer means done; 404 means an unknown reference; 401 means a wrong key.
Do it before the booking's start date, or `expire-bookings` cancels it that night.

Done:
- PayPal and Stripe code removed.
- Rubicon integration written: both edge functions, the migration, the Pay button and the return handling.
- Integration tested in Node with a fake Rubicon server and a fake database (41 checks pass).
  It has not been tested against Rubicon's real servers.
- Texts updated in the 4 languages, including the old "7%" texts, which now don't name a percentage.

Not done yet:
- [ ] Flavi: finish the Rubicon / Pago account setup (documents, signatures).
- [ ] Flavi: send the email below to sales@rbcn.al and collect the answers.
- [ ] **Decide the fee base** (see "Open decision" below).
- [ ] Dev: run the migration, deploy the two functions, set the `RUBICON_*` secrets with the test
      environment values, then test a real payment.
- [ ] Prod: same steps with the production values. Give Rubicon the webhook URL and the `ApiKey`
      value through a secure channel, never by email.
- [ ] Optional cleanup on prod: delete the old PayPal and Stripe functions
      (`npx supabase functions delete <name>`) and secrets (`npx supabase secrets unset`).
- [ ] Optional cleanup later: drop the old columns `paypal_order_id` and `stripe_payment_intent_id`
      and the `payment_transactions` table once their data is no longer needed.
- [ ] Have Flavi review the Albanian payment texts.

### Open decision: what the 5% is calculated on

Today, here and in `CarBilling.tsx` since August 2026, the fee is 5% of **rental + child seat +
additional driver**, at least €2. Insurance, delivery and the cross-border deposit are not counted.

Example: rental €30, child seat €3, extra driver €5, insurance €30, delivery €89. The fee base is €38,
so 5% is €1.90 and the €2 minimum applies. The total is €159.

Options:
1. Keep the current rule: **€2.00** in the example.
2. Everything except the fee itself: 5% of €157 = **€7.85**. This matches the website text "5% of
   the booking, minimum €2".
3. Rental + options + insurance, without delivery: 5% of €68 = **€3.40**.

Not 5% of the full total (€7.95): that would charge the fee on itself.

Whatever is chosen must change in three places:
- `CarBilling.tsx` (`feeBase`);
- `_shared/rubicon.ts` (`computeServiceFee`);
- the invoice and the fallback in `BookingsSummary.tsx`.

If option 1 stays, reword the "How it works" text (`fee.description` in the locales), which says
"5% of the booking".

### Email to Rubicon (draft for Flavi)

Fill in the name on the account and the phone number before sending.

```
To: sales@rbcn.al
Subject: Payment by link API integration – BOOKinAL (NUIS M52123021A)

Hello,

I am Flavi Mema, owner of BOOKinAL (www.bookinal.com), registered as Person Fizik, NUIS M52123021A.
BOOKinAL is a car rental and apartment booking platform in Albania. We would like to use Pago
"Payment by link" to collect the platform service fee (minimum 2 EUR per booking) from our clients
online.

We received the document "API Documentation – Generate Payment Redirect Page for Third Parties"
and our integration is ready on our side. To connect and test it, we need the following:

1. Test environment
   - The API base URL for the test environment
   - Test login credentials and test cards to simulate successful and failed payments

2. Production
   - The API base URL for production
   - Our API username and password (for /api/login)
   - Our X-API-Key
   - Our businessCustomerId and pagoAccountId
   - Confirmation that X-NUIS should be M52123021A

3. Currency and cards
   - Can we create payment links in EUR (currencyCode "EUR")?
   - Are cards issued abroad accepted (Visa and Mastercard from Italy, France, etc.)?
     Most of our clients are foreign tourists.

4. Webhook
   - Please activate the version that sends both "paid" and "failed" statuses.
   - Our webhook URL: https://yjhfnpzqhiljkgxdbmka.supabase.co/functions/v1/rubicon-webhook
   - We will share the value for the ApiKey header with you through a secure channel. Please tell us
     how you would like to receive it, or whether you generate it on your side.

5. Other questions
   - Is there an endpoint to check a payment's status by referenceNumber, as mentioned under
     "status polling" in the document?
   - How long is the access token from /api/login valid?
   - What exactly does "commissionPaidByUser" change, and what transaction fee applies to our account?
   - How are refunds handled: through the API or from the business dashboard?
   - Is there a list of the error codes (customCode) the API can return?
   - Do the return URLs (okUrlWooCommerce / failUrlWooCommerce) need to be registered with you
     in advance? Ours will be on https://www.bookinal.com.

Thank you in advance. I am available if you need any documents for the activation.

Best regards,
Flavi Mema
BOOKinAL – www.bookinal.com
[Name on the account]
[Phone number]
```

The webhook URL is the production one. It only works once the migration and the two functions are
deployed on prod.

## How it works

1. The provider confirms the car booking: `status = 'confirmed'`, `payment_status = 'pending'`.
2. In *My Bookings* the client clicks **Pay the €X service fee**.
3. The app calls the edge function **`create-rubicon-payment`** with the booking id only. The function:
   - checks that the caller made the booking, that it is a confirmed car booking, and that it is unpaid;
   - computes the amount itself (`computeServiceFee` in `_shared/rubicon.ts`), so a fee edited in the
     browser is not trusted;
   - reuses a link that is still valid for at least 5 minutes, or logs in to Rubicon and creates a
     new link, valid for 30 minutes;
   - saves the link in `public.rubicon_payment` and returns it.
4. The browser opens Rubicon's payment page, and the client pays by card or from a Pago account.
5. Rubicon calls **`rubicon-webhook`** (`PUT`, header `ApiKey`) with
   `{ ReferenceNumber, Identifier: <NUIS>, Status: "paid" | "failed" }`. On `paid`:
   - the booking becomes `payment_status = 'paid'`;
   - `payment_intent_id` is set to the reference number;
   - `sendContactUnlockNotifications` emails both sides.

   A repeated notification changes nothing.
6. Rubicon sends the client back to `/myBookings?payment=success|failed`. The page shows a message and
   refreshes the list for up to a minute until the booking shows as paid.
   - **The return URL proves nothing.** Only the webhook marks a booking as paid.

Unpaid confirmed car bookings are still cancelled at check-in by `expire-bookings`.

## Code

| Part | File |
| --- | --- |
| Rubicon client, fee rule, constant-time compare | `supabase/functions/_shared/rubicon.ts` |
| Create the payment link | `supabase/functions/create-rubicon-payment/index.ts` |
| Rubicon notification | `supabase/functions/rubicon-webhook/index.ts` |
| Table linking a reference number to its booking | `supabase/migrations/20261120090000_rubicon_payments.sql` |
| App call | `packages/api-client/src/paymentService.ts` (`createRubiconPayment`) |
| Pay button and return handling | `apps/web/src/pages/home/booking/BookingsSummary.tsx` (`PayServiceFeeButton`) |

Gateway JWT verification is off for both functions in `supabase/config.toml`:
- `create-rubicon-payment` checks the user's token itself.
- `rubicon-webhook` is called by Rubicon, which has no Supabase token: the `ApiKey` header authenticates it.

## Setup

### 1. Database
Run `supabase/migrations/20261120090000_rubicon_payments.sql` in the SQL editor of each project (dev, then prod).

### 2. Deploy
```
npx supabase functions deploy create-rubicon-payment rubicon-webhook --project-ref <ref>
```

### 3. Secrets
Until all the first seven secrets are set, the Pay button answers "online payment will be available soon".

| Secret | Value |
| --- | --- |
| `RUBICON_BASE_URL` | API host from Rubicon (test host on dev, production host on prod), without a trailing `/api` |
| `RUBICON_USERNAME` / `RUBICON_PASSWORD` | Login of the business account for `/api/login` |
| `RUBICON_API_KEY` | Pre-shared key sent as `X-API-Key` |
| `RUBICON_NUIS` | Business tax ID, sent as `X-NUIS` and checked against the webhook's `Identifier`. The QKB extract gives `M52123021A`: confirm with Rubicon |
| `RUBICON_BUSINESS_CUSTOMER_ID` | `businessCustomerId` from Rubicon |
| `RUBICON_PAGO_ACCOUNT_ID` | `pagoAccountId` of the account that receives the money |
| `RUBICON_WEBHOOK_API_KEY` | Long random value that Rubicon will send in the `ApiKey` header. Generate it yourself and give it to Rubicon |
| `RUBICON_COMMISSION_PAID_BY_USER` | Optional, `true` or `false` (default `false`): whether the client pays Rubicon's commission on top |
| `FRONTEND_URL` | Already set: where Rubicon sends the client back (`https://www.bookinal.com` on prod) |

```
npx supabase secrets set RUBICON_BASE_URL=... RUBICON_USERNAME=... RUBICON_PASSWORD=... RUBICON_API_KEY=... RUBICON_NUIS=... RUBICON_BUSINESS_CUSTOMER_ID=... RUBICON_PAGO_ACCOUNT_ID=... RUBICON_WEBHOOK_API_KEY=... --project-ref <ref>
```

### 4. Give Rubicon the webhook
- URL: `https://<project-ref>.supabase.co/functions/v1/rubicon-webhook`
- Method `PUT`, header `ApiKey: <RUBICON_WEBHOOK_API_KEY>`
- Ask for the **success and failure** version (with `Status`).

## Still to get from Rubicon

1. API base URL for a **test environment** and for production, plus test cards.
2. Confirmation that pay-by-link works in **EUR** (the document's example uses ALL).
3. Whether **foreign Visa/Mastercard cards** are accepted (most clients are tourists).
4. Our `businessCustomerId`, `pagoAccountId`, API key and login.
5. How long the login token lasts. The function logs in for every new link, so this only matters for speed.
6. The status-check endpoint mentioned as "status polling" in the document, as a safety net if a
   webhook call is lost.
7. What `commissionPaidByUser` does exactly, and the per-transaction fee (the public price list says
   "as per the agreement" for businesses, plus €50 setup and €5 per month).

## Real-money test (no test environment)

Rubicon has no test environment, so the first test is a real payment of the €2 minimum on prod.
There are no real clients yet. Rubicon calls one webhook URL, the prod one, so the test has to run on prod.

Before:
1. On prod (`yjhfnpzqhiljkgxdbmka`):
   - run the migration `20261120090000_rubicon_payments.sql`;
   - deploy `create-rubicon-payment` and `rubicon-webhook`;
   - set the `RUBICON_*` secrets (see Setup).
   - `RUBICON_USERNAME` is probably the Pago account's phone number in international format: the
     documentation's login example returns `"username": "+35567798980"`.
2. Rubicon has the webhook URL and the `ApiKey` value, and has turned on the success **and** failure version.
3. Make sure the web app on Vercel is built from a commit that has the Pay button (`fe9892d` or later).

Test:
1. Use a test client account to book a **cheap car** of a test provider account. Keep the rental +
   child seat + extra driver under €40, so that the fee is the €2 minimum.
2. Log in as the provider and confirm the booking.
3. As the client, go to *My Bookings* → **Pay the €2.00 service fee**.
   - If this fails, read the `create-rubicon-payment` logs. The full Rubicon answer is logged, with its
     `customCode` and `message`. This is where a refused `EUR` or a wrong ID would show.
4. Pay on Rubicon's page with a real card. Check that:
   - the browser comes back to `/myBookings?payment=success`;
   - within a minute the booking shows **paid** and the contact details appear;
   - both sides get the contact unlock email;
   - the `rubicon-webhook` logs show `Booking paid`;
   - `rubicon_payment` has `status = paid`.
5. Optional: open a second link and cancel it on Rubicon's page. Check that the failure webhook
   puts the booking in "payment failed" with a working "Pay" button again.
6. Check that the €2 reached the Pago business account, and what commission was taken.
7. Refund the test from the Pago business dashboard if wanted. Partial refunds may have a fee, see the price list.

If the payment works but the booking stays unpaid, the webhook never arrived or was refused:
- No `rubicon-webhook` log at all: Rubicon is calling another URL, or the webhook is not turned on.
- A 401 in the log: the `ApiKey` doesn't match `RUBICON_WEBHOOK_API_KEY`.

## Checks

- Function logs: Edge Functions → `create-rubicon-payment` / `rubicon-webhook` → Logs.
- A `MANUAL CHECK` line in the webhook logs means money arrived for a booking that was cancelled or
  already paid, so a refund may be needed.
- `select booking_id, reference_number, amount, status, valid_until, paid_at from rubicon_payment order by created_at desc limit 10;`
