-- =============================================================================
-- Think Of Art — foundation: extensions, enums, shared helpers
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;
create extension if not exists citext with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'staff', 'advisor');
create type public.artwork_status as enum ('draft', 'published', 'unpublished', 'archived');
create type public.edition_type as enum ('original', 'limited_edition', 'open_edition');
create type public.orientation as enum ('portrait', 'landscape', 'square', 'panoramic');
create type public.term_kind as enum ('style', 'medium', 'subject', 'color');
create type public.order_status as enum (
  'pending_payment', 'confirmed', 'processing', 'packed', 'shipped',
  'out_for_delivery', 'delivered', 'cancelled', 'returned', 'payment_failed', 'expired'
);
create type public.payment_status as enum ('unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded');
create type public.payment_method as enum ('razorpay', 'cod', 'test');
create type public.payment_record_status as enum ('created', 'authorized', 'captured', 'failed', 'refunded');
create type public.refund_status as enum ('pending', 'processed', 'failed');
create type public.shipment_status as enum (
  'pending', 'created', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'returned', 'cancelled'
);
create type public.coupon_type as enum ('percentage', 'fixed');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.content_status as enum ('draft', 'published');
create type public.advisory_status as enum ('new', 'assigned', 'in_progress', 'responded', 'closed');
create type public.ticket_status as enum ('open', 'awaiting_customer', 'resolved', 'closed');
create type public.inquiry_type as enum ('contact', 'artwork', 'advisor');
create type public.inquiry_status as enum ('new', 'in_progress', 'closed');
create type public.subscriber_status as enum ('subscribed', 'unsubscribed');
create type public.delivery_method as enum ('standard', 'express');

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- URL slug from arbitrary text: "Monsoon Over Kerala!" -> "monsoon-over-kerala"
create or replace function public.slugify(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(coalesce(value, ''))), '[^a-z0-9]+', '-', 'g'));
$$;
