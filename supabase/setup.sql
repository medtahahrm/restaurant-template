-- =====================================================================================
--  Database setup — run ONCE in a new, empty Supabase project:
--  Supabase > SQL Editor > New query > paste this whole file > Run.
--
--  Creates every table, the security rules (row-level security on everything: only the
--  website's server key can read or write), the helper functions, the starting settings
--  row and the public "gallery" storage bucket for photos.
--  Holds no data: the menu is imported from the admin (Menu > "Importer le menu de départ").
-- =====================================================================================

--
-- Structure (tables, security, functions)
--



SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: purge_old_data(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.purge_old_data() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update orders
     set customer_name = 'Anonymisé', phone = '', email = '', comment = null
   where created_at < now() - interval '12 months' and customer_name <> 'Anonymisé';

  update reservations
     set customer_name = 'Anonymisé', phone = '', email = '', comment = null
   where created_at < now() - interval '12 months' and customer_name <> 'Anonymisé';

  delete from rate_limits where reset_at < now() - interval '1 day';

  delete from activity_log where at < now() - interval '12 months';
end;
$$;


--
-- Name: rate_limit_hit(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer) RETURNS TABLE(allowed boolean, retry_after integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare r rate_limits;
begin
  delete from rate_limits where reset_at < now() - interval '1 day';

  insert into rate_limits as t (key, count, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    count = case when t.reset_at <= now() then 1 else t.count + 1 end,
    reset_at = case when t.reset_at <= now() then now() + make_interval(secs => p_window_seconds) else t.reset_at end
  returning * into r;

  return query select (r.count <= p_limit), greatest(0, ceil(extract(epoch from (r.reset_at - now())))::integer);
end;
$$;


--
-- Name: redeem_promo(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.redeem_promo(p_code text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare n integer;
begin
  update promo_codes set uses = uses + 1
   where code = upper(p_code) and active and (max_uses is null or uses < max_uses);
  get diagnostics n = row_count;
  return n > 0;
end;
$$;


--
-- Name: release_promo(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.release_promo(p_code text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update promo_codes set uses = greatest(uses - 1, 0) where code = upper(p_code);
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: activity_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_log (
    id bigint NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    actor text NOT NULL,
    kind text NOT NULL,
    summary text NOT NULL
);


--
-- Name: activity_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.activity_log ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.activity_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    allow_supplements boolean DEFAULT false NOT NULL,
    visible boolean DEFAULT true NOT NULL
);


--
-- Name: dishes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dishes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    price_cents integer NOT NULL,
    sold_out boolean DEFAULT false NOT NULL,
    visible boolean DEFAULT true NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    allergens text[] DEFAULT '{}'::text[] NOT NULL,
    image_path text,
    CONSTRAINT dishes_price_cents_check CHECK ((price_cents >= 0))
);


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    number integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    customer_name text NOT NULL,
    phone text NOT NULL,
    email text NOT NULL,
    pickup_at timestamp with time zone NOT NULL,
    payment text NOT NULL,
    comment text,
    items jsonb NOT NULL,
    vat_cents integer NOT NULL,
    total_cents integer NOT NULL,
    refuse_reason text,
    handled_at timestamp with time zone,
    handled_by text,
    public_token uuid DEFAULT gen_random_uuid() NOT NULL,
    review_ok boolean DEFAULT false NOT NULL,
    discount_cents integer DEFAULT 0 NOT NULL,
    promo_code text,
    source text DEFAULT 'web'::text NOT NULL,
    no_show boolean DEFAULT false NOT NULL,
    CONSTRAINT orders_payment_check CHECK ((payment = ANY (ARRAY['cash'::text, 'card'::text]))),
    CONSTRAINT orders_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'refused'::text, 'ready'::text, 'completed'::text, 'cancelled'::text])))
);


--
-- Name: orders_number_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_number_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_number_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_number_seq OWNED BY public.orders.number;


--
-- Name: photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.photos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    path text NOT NULL,
    width integer NOT NULL,
    height integer NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    banner_for text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT photos_banner_for_check CHECK ((banner_for = ANY (ARRAY['contact'::text, 'reserver'::text, 'commander'::text, 'galerie'::text])))
);


--
-- Name: promo_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.promo_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    kind text NOT NULL,
    value integer NOT NULL,
    min_order_cents integer DEFAULT 0 NOT NULL,
    valid_from date,
    valid_until date,
    max_uses integer,
    uses integer DEFAULT 0 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT promo_codes_code_check CHECK ((code = upper(code))),
    CONSTRAINT promo_codes_kind_check CHECK ((kind = ANY (ARRAY['percent'::text, 'amount'::text]))),
    CONSTRAINT promo_codes_max_uses_check CHECK (((max_uses IS NULL) OR (max_uses > 0))),
    CONSTRAINT promo_codes_min_order_cents_check CHECK ((min_order_cents >= 0)),
    CONSTRAINT promo_codes_value_check CHECK ((value > 0))
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    key text NOT NULL,
    count integer NOT NULL,
    reset_at timestamp with time zone NOT NULL
);


--
-- Name: reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reservations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    number integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    customer_name text NOT NULL,
    phone text NOT NULL,
    email text NOT NULL,
    reserved_at timestamp with time zone NOT NULL,
    party_size integer NOT NULL,
    comment text,
    refuse_reason text,
    handled_at timestamp with time zone,
    handled_by text,
    public_token uuid DEFAULT gen_random_uuid() NOT NULL,
    CONSTRAINT reservations_party_size_check CHECK (((party_size >= 1) AND (party_size <= 30))),
    CONSTRAINT reservations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'refused'::text, 'cancelled'::text])))
);


--
-- Name: reservations_number_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reservations_number_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reservations_number_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reservations_number_seq OWNED BY public.reservations.number;


--
-- Name: settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.settings (
    id integer DEFAULT 1 NOT NULL,
    orders_paused boolean DEFAULT false NOT NULL,
    pause_message text DEFAULT ''::text NOT NULL,
    busy_extra_minutes integer DEFAULT 0 NOT NULL,
    banner_visible boolean DEFAULT false NOT NULL,
    banner_text text DEFAULT ''::text NOT NULL,
    week_hours jsonb,
    closures jsonb DEFAULT '[]'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by text,
    sold_out_reset_on date,
    CONSTRAINT settings_busy_extra_minutes_check CHECK (((busy_extra_minutes >= 0) AND (busy_extra_minutes <= 180))),
    CONSTRAINT settings_id_check CHECK ((id = 1))
);


--
-- Name: supplements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.supplements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    price_cents integer NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    available boolean DEFAULT true NOT NULL,
    CONSTRAINT supplements_price_cents_check CHECK ((price_cents >= 0))
);


--
-- Name: orders number; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN number SET DEFAULT nextval('public.orders_number_seq'::regclass);


--
-- Name: reservations number; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations ALTER COLUMN number SET DEFAULT nextval('public.reservations_number_seq'::regclass);


--
-- Name: activity_log activity_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_pkey PRIMARY KEY (id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: dishes dishes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dishes
    ADD CONSTRAINT dishes_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: photos photos_path_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_path_key UNIQUE (path);


--
-- Name: photos photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_pkey PRIMARY KEY (id);


--
-- Name: promo_codes promo_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promo_codes
    ADD CONSTRAINT promo_codes_code_key UNIQUE (code);


--
-- Name: promo_codes promo_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promo_codes
    ADD CONSTRAINT promo_codes_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (key);


--
-- Name: reservations reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT reservations_pkey PRIMARY KEY (id);


--
-- Name: settings settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);


--
-- Name: supplements supplements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.supplements
    ADD CONSTRAINT supplements_pkey PRIMARY KEY (id);


--
-- Name: activity_log_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activity_log_at_idx ON public.activity_log USING btree (at DESC);


--
-- Name: orders_no_show_phone_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_no_show_phone_idx ON public.orders USING btree (phone) WHERE no_show;


--
-- Name: orders_public_token_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX orders_public_token_idx ON public.orders USING btree (public_token);


--
-- Name: orders_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_status_idx ON public.orders USING btree (status, created_at DESC);


--
-- Name: photos_banner_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX photos_banner_idx ON public.photos USING btree (banner_for) WHERE (banner_for IS NOT NULL);


--
-- Name: reservations_public_token_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX reservations_public_token_idx ON public.reservations USING btree (public_token);


--
-- Name: reservations_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reservations_status_idx ON public.reservations USING btree (status, reserved_at);


--
-- Name: dishes dishes_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dishes
    ADD CONSTRAINT dishes_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;


--
-- Name: activity_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: dishes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;

--
-- Name: orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

--
-- Name: photos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;

--
-- Name: promo_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: reservations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;

--
-- Name: settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

--
-- Name: supplements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.supplements ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION purge_old_data(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.purge_old_data() FROM PUBLIC;
GRANT ALL ON FUNCTION public.purge_old_data() TO service_role;


--
-- Name: FUNCTION rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer) TO service_role;


--
-- Name: FUNCTION redeem_promo(p_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.redeem_promo(p_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.redeem_promo(p_code text) TO service_role;


--
-- Name: FUNCTION release_promo(p_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.release_promo(p_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.release_promo(p_code text) TO service_role;


--
-- Name: TABLE activity_log; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.activity_log TO anon;
GRANT ALL ON TABLE public.activity_log TO authenticated;
GRANT ALL ON TABLE public.activity_log TO service_role;


--
-- Name: SEQUENCE activity_log_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.activity_log_id_seq TO anon;
GRANT ALL ON SEQUENCE public.activity_log_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.activity_log_id_seq TO service_role;


--
-- Name: TABLE categories; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.categories TO anon;
GRANT ALL ON TABLE public.categories TO authenticated;
GRANT ALL ON TABLE public.categories TO service_role;


--
-- Name: TABLE dishes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.dishes TO anon;
GRANT ALL ON TABLE public.dishes TO authenticated;
GRANT ALL ON TABLE public.dishes TO service_role;


--
-- Name: TABLE orders; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.orders TO anon;
GRANT ALL ON TABLE public.orders TO authenticated;
GRANT ALL ON TABLE public.orders TO service_role;


--
-- Name: SEQUENCE orders_number_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.orders_number_seq TO anon;
GRANT ALL ON SEQUENCE public.orders_number_seq TO authenticated;
GRANT ALL ON SEQUENCE public.orders_number_seq TO service_role;


--
-- Name: TABLE photos; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.photos TO anon;
GRANT ALL ON TABLE public.photos TO authenticated;
GRANT ALL ON TABLE public.photos TO service_role;


--
-- Name: TABLE promo_codes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.promo_codes TO anon;
GRANT ALL ON TABLE public.promo_codes TO authenticated;
GRANT ALL ON TABLE public.promo_codes TO service_role;


--
-- Name: TABLE rate_limits; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.rate_limits TO anon;
GRANT ALL ON TABLE public.rate_limits TO authenticated;
GRANT ALL ON TABLE public.rate_limits TO service_role;


--
-- Name: TABLE reservations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.reservations TO anon;
GRANT ALL ON TABLE public.reservations TO authenticated;
GRANT ALL ON TABLE public.reservations TO service_role;


--
-- Name: SEQUENCE reservations_number_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.reservations_number_seq TO anon;
GRANT ALL ON SEQUENCE public.reservations_number_seq TO authenticated;
GRANT ALL ON SEQUENCE public.reservations_number_seq TO service_role;


--
-- Name: TABLE settings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.settings TO anon;
GRANT ALL ON TABLE public.settings TO authenticated;
GRANT ALL ON TABLE public.settings TO service_role;


--
-- Name: TABLE supplements; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.supplements TO anon;
GRANT ALL ON TABLE public.supplements TO authenticated;
GRANT ALL ON TABLE public.supplements TO service_role;

SELECT pg_catalog.set_config('search_path', 'public', false);

-- =====================================================================================
-- Customer language, menu translations, online payment (Stripe)
-- =====================================================================================

--
-- 1. Remembers the language each customer used, so their emails come in that language.
-- 2. Menu translations: dishes, categories and extras get a "translations" column,
--    e.g. {"en": {"name": "...", "description": "..."}, "de": {...}}. Empty = French everywhere.
-- 3. Online card payment (Stripe): a new payment method "online", a payment status,
--    and a waiting status "awaiting_payment" for orders whose payment page is still open.

-- 1. Language of the customer ------------------------------------------------
alter table public.orders add column if not exists locale text;
alter table public.reservations add column if not exists locale text;

-- 2. Menu translations -------------------------------------------------------
alter table public.categories add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.dishes add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.supplements add column if not exists translations jsonb not null default '{}'::jsonb;

-- 3. Online payment ----------------------------------------------------------
alter table public.orders add column if not exists payment_status text;
alter table public.orders add column if not exists stripe_session_id text;
alter table public.orders add column if not exists stripe_payment_intent text;

alter table public.orders drop constraint if exists orders_payment_check;
alter table public.orders add constraint orders_payment_check
  check (payment = any (array['cash'::text, 'card'::text, 'online'::text]));

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status = any (array['awaiting_payment'::text, 'pending'::text, 'accepted'::text, 'refused'::text,
                              'ready'::text, 'completed'::text, 'cancelled'::text]));

-- pending: payment page open · authorized: card held, not charged yet · paid: charged
-- released: hold cancelled (order refused, or payment page abandoned) · refunded: money sent back
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status is null or payment_status = any (array['pending'::text, 'authorized'::text, 'paid'::text,
                                                                 'released'::text, 'refunded'::text]));

create unique index if not exists orders_stripe_session_id_key on public.orders (stripe_session_id)
  where stripe_session_id is not null;

-- Makes the new columns visible to the site right away
notify pgrst, 'reload schema';

-- =====================================================================================
-- Anonymous visitor counters (admin > Statistiques > Visites du site)
-- =====================================================================================

--
-- Visitor statistics without cookies: only anonymous daily counters are kept
-- (page, where visitors came from, language, phone/tablet/computer). No IP address,
-- no identifier, nothing that could point to a person, so no consent banner is needed for it.

create table if not exists public.page_views (
    day date not null,
    path text not null,      -- e.g. "/commander"
    source text not null,    -- "google", "facebook", "instagram", "app", "direct", "internal"…
    lang text not null,      -- site language shown
    device text not null,    -- "mobile", "tablet" or "desktop"
    views integer not null default 0,
    primary key (day, path, source, lang, device)
);

alter table public.page_views enable row level security; -- only the server (service key) can read/write

-- Adds one view to the counter of that day (the site sends the day in the restaurant's time zone)
create or replace function public.track_view(p_day date, p_path text, p_source text, p_lang text, p_device text) returns void
    language sql security definer
    set search_path to 'public'
    as $$
  insert into page_views (day, path, source, lang, device, views)
  values (p_day, left(p_path, 80), left(p_source, 40), left(p_lang, 5), left(p_device, 10), 1)
  on conflict (day, path, source, lang, device) do update set views = page_views.views + 1;
$$;

revoke all on function public.track_view(date, text, text, text, text) from public;
grant all on function public.track_view(date, text, text, text, text) to service_role;

notify pgrst, 'reload schema';

-- =====================================================================================
-- Starting data
-- =====================================================================================

-- The one settings row (opening hours, pause, banner…). Empty hours = those of src/data/site.ts
insert into public.settings (id, sold_out_reset_on) values (1, current_date) on conflict (id) do nothing;

-- Public storage for photos (gallery, page banners, dish photos)
insert into storage.buckets (id, name, public) values ('gallery', 'gallery', true) on conflict (id) do nothing;

-- =====================================================================================
-- Optional: daily privacy clean-up at 03:30 UTC (anonymises customers after 12 months,
-- deletes old anti-abuse records and history). Needs the pg_cron extension:
-- Supabase > Database > Extensions > pg_cron > Enable, then run the line below.
--
--   select cron.schedule('purge-old-data', '30 3 * * *', 'select public.purge_old_data()');
-- =====================================================================================

notify pgrst, 'reload schema';
