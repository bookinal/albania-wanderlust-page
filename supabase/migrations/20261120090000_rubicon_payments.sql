-- Online payment of the car service fee through Rubicon (Pago) "Payment by link".
--
-- One row per payment link created by the edge function `create-rubicon-payment`.
-- Rubicon's webhook (`rubicon-webhook`) only sends the referenceNumber, so this
-- table is how a notification is matched to its booking and its amount.
--
-- Only the edge functions (service role) read and write it: RLS is on with no
-- policy, and the API roles get no privileges on it.

create table if not exists public.rubicon_payment (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.booking (id) on delete cascade,
  reference_number text not null unique,
  payment_link text not null,
  amount numeric(10, 2) not null check (amount >= 2),
  currency text not null default 'EUR',
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed')),
  valid_until timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rubicon_payment_booking_id_idx
  on public.rubicon_payment (booking_id);

alter table public.rubicon_payment enable row level security;

revoke all on table public.rubicon_payment from anon, authenticated;
grant all on table public.rubicon_payment to service_role;

comment on table public.rubicon_payment is
  'Rubicon (Pago) payment links for the car service fee. Written by the create-rubicon-payment and rubicon-webhook edge functions only.';
