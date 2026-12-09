-- Sendelle schema (Supabase / Postgres). Money is integer minor units.
create extension if not exists pgcrypto;

create type user_role as enum ('customer','vendor','admin');
create type delivery_method as enum ('std','exp','same');
create type order_status as enum ('pending_payment','paid','processing','dispatched','delivered','cancelled','refunded');
create type supplier_order_status as enum ('queued','submitted','accepted','rejected','preparing','dispatched','delivered','failed');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null default 'customer',
  full_name text, phone text, country_code char(2),
  supplier_id uuid, created_at timestamptz not null default now()
);

-- Admin-controlled pricing. One row, edited only by admins, every edit audited.
create table pricing_settings (
  id int primary key default 1 check (id = 1),
  fx_buffer_bps int not null default 0,
  default_margin_bps int not null default 3000,
  delivery_margin_bps int not null default 1500,
  round_to_kobo int not null default 10000,
  local_fee jsonb not null default '{"pctBps":150,"flatKobo":10000,"flatWaiveBelowKobo":250000,"capKobo":200000}',
  international_fee jsonb not null default '{"pctBps":390,"flatKobo":0,"flatWaiveBelowKobo":0,"capKobo":100000000}',
  updated_by uuid, updated_at timestamptz not null default now()
);
insert into pricing_settings default values on conflict do nothing;

create table fx_rates (
  currency char(3) primary key,
  ngn_per_unit numeric(18,6) not null check (ngn_per_unit > 0),
  updated_by uuid, updated_at timestamptz not null default now()
);
insert into fx_rates values ('NGN',1,null,now()) on conflict do nothing;

create table category_margins (category text primary key, margin_bps int not null check (margin_bps >= 0));

create table pricing_audit (
  id bigserial primary key, actor uuid, table_name text, change jsonb, at timestamptz not null default now()
);

create table countries (code char(2) primary key, name text not null, active boolean not null default false);
create table cities (
  id serial primary key, country_code char(2) references countries, name text not null,
  active boolean not null default true, unique (country_code, name)
);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null, country_code char(2) references countries,
  currency char(3) not null,
  payout_method text not null check (payout_method in ('paystack_transfer','wise','bank_manual')),
  payout_details_ref text,           -- reference into a secrets store, never raw bank details here
  integration text not null default 'portal' check (integration in ('portal','api')),
  integration_config jsonb,
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null, category text not null, description text,
  perishable boolean not null default false, same_day_capable boolean not null default false,
  personalizable boolean not null default false,
  margin_bps_override int, approved boolean not null default false,
  images text[] not null default '{}', created_at timestamptz not null default now()
);

create table supplier_offers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  supplier_id uuid not null references suppliers,
  cost_minor bigint not null check (cost_minor >= 0),
  currency char(3) not null, stock int, active boolean not null default true,
  unique (product_id, supplier_id)
);
create table offer_destinations (
  offer_id uuid references supplier_offers on delete cascade,
  country_code char(2) references countries, primary key (offer_id, country_code)
);

create table delivery_rates (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references suppliers,        -- null = platform default for that city
  country_code char(2) not null, city text not null,
  method delivery_method not null,
  cost_minor bigint not null check (cost_minor >= 0), currency char(3) not null,
  min_days int not null, max_days int not null, active boolean not null default true,
  foreign key (country_code, city) references cities (country_code, name),
  unique nulls not distinct (supplier_id, country_code, city, method)
);

-- Price lock. A quote is the only thing checkout accepts.
create table quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, country_code char(2) not null, city text not null,
  method delivery_method not null, payer text not null,
  input jsonb not null, result jsonb not null, total_kobo bigint not null,
  expires_at timestamptz not null, created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  number text unique not null,
  customer_id uuid references profiles, email text not null,
  status order_status not null default 'pending_payment',
  currency char(3) not null default 'NGN' check (currency = 'NGN'),
  total_kobo bigint not null, display_currency char(3),
  quote jsonb not null,                       -- full breakdown and FX snapshot
  recipient jsonb not null,                   -- name, phone, address
  country_code char(2) not null, city text not null, method delivery_method not null,
  deliver_on date, personalization jsonb,     -- message, wrap, anonymous, surprise, reveal, repeat
  paystack_reference text unique not null,
  created_at timestamptz not null default now()
);
create index on orders (customer_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders on delete cascade, offer_id uuid references supplier_offers,
  name text not null, qty int not null, unit_sell_kobo bigint not null, unit_cost_minor bigint not null,
  cost_currency char(3) not null, options jsonb
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders, reference text unique not null,
  amount_kobo bigint not null, status text not null, channel text,
  raw jsonb, verified_at timestamptz
);
-- Idempotency for webhooks: insert before processing, ignore duplicates.
create table webhook_events (id text primary key, received_at timestamptz not null default now());

create table supplier_orders (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders, supplier_id uuid references suppliers,
  status supplier_order_status not null default 'queued',
  payable_minor bigint not null, payable_currency char(3) not null,
  external_ref text, attempts int not null default 0, last_error text,
  submitted_at timestamptz, unique (order_id, supplier_id)
);
create index on supplier_orders (status) where status in ('queued','failed');

create table order_events (
  id bigserial primary key, order_id uuid references orders,
  stage smallint not null check (stage between 0 and 6),   -- 0 placed ... 6 delivered
  note text, proof_url text, actor text, at timestamptz not null default now()
);

create table supplier_payouts (
  id uuid primary key default gen_random_uuid(),
  supplier_order_id uuid references supplier_orders, supplier_id uuid references suppliers,
  amount_minor bigint not null, currency char(3) not null, method text not null,
  status text not null default 'pending' check (status in ('pending','processing','paid','failed')),
  provider_reference text, created_at timestamptz not null default now()
);

-- Customer extras
create table saved_dates (id uuid primary key default gen_random_uuid(), user_id uuid references profiles, name text, occasion text, month_day text, country_code char(2), city text);
create table saved_recipients (id uuid primary key default gen_random_uuid(), user_id uuid references profiles, name text, phone text, address text, country_code char(2), city text);
create table wishlist (user_id uuid references profiles, product_id uuid references products, primary key (user_id, product_id));
create table support_tickets (id uuid primary key default gen_random_uuid(), user_id uuid, order_id uuid, topic text, message text, status text default 'open', created_at timestamptz default now());

-- THE deliverability rule, enforced in the database. The storefront only reads this.
-- An offer is listed only if: product approved, supplier approved, offer active and in stock,
-- the offer ships to the country, the city is active, and at least one delivery method works.
create or replace function deliverable_offers(p_country char(2), p_city text)
returns table (offer_id uuid, product_id uuid, supplier_id uuid, cost_minor bigint, currency char(3), methods delivery_method[])
language sql stable security definer set search_path = public as $$
  select o.id, o.product_id, o.supplier_id, o.cost_minor, o.currency,
         array_agg(distinct r.method) as methods
  from supplier_offers o
  join products p on p.id = o.product_id and p.approved
  join suppliers s on s.id = o.supplier_id and s.status = 'approved'
  join offer_destinations d on d.offer_id = o.id and d.country_code = p_country
  join cities c on c.country_code = p_country and c.name = p_city and c.active
  join countries k on k.code = p_country and k.active
  join delivery_rates r on r.country_code = p_country and r.city = p_city and r.active
       and (r.supplier_id is null or r.supplier_id = o.supplier_id)
       and not (r.method = 'std' and p.perishable)
       and not (r.method = 'same' and not p.same_day_capable)
  where o.active and (o.stock is null or o.stock > 0)
  group by o.id, o.product_id, o.supplier_id, o.cost_minor, o.currency
$$;

-- Atomic payment confirmation: flips the order, records the event, queues supplier orders.
create or replace function mark_order_paid(p_order uuid, p_reference text, p_amount bigint, p_channel text, p_raw jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order for update;
  if o.status <> 'pending_payment' then return false; end if;      -- already processed
  if o.total_kobo <> p_amount then raise exception 'amount mismatch'; end if;
  update orders set status = 'paid' where id = p_order;
  insert into payments (order_id, reference, amount_kobo, status, channel, raw, verified_at)
    values (p_order, p_reference, p_amount, 'success', p_channel, p_raw, now());
  insert into order_events (order_id, stage, note, actor) values (p_order, 0, 'Order placed', 'system'), (p_order, 1, 'Payment confirmed', 'paystack');
  insert into supplier_orders (order_id, supplier_id, payable_minor, payable_currency)
    select p_order, so.supplier_id,
           sum(oi.unit_cost_minor * oi.qty), min(oi.cost_currency)
    from order_items oi join supplier_offers so on so.id = oi.offer_id
    where oi.order_id = p_order group by so.supplier_id;
  return true;
end $$;

-- Row level security
alter table profiles enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_events enable row level security;
alter table supplier_orders enable row level security;
alter table saved_dates enable row level security;
alter table saved_recipients enable row level security;
alter table wishlist enable row level security;
alter table pricing_settings enable row level security;
alter table fx_rates enable row level security;

create or replace function is_admin() returns boolean language sql stable as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;
create or replace function my_supplier() returns uuid language sql stable as
$$ select supplier_id from profiles where id = auth.uid() $$;

create policy own_profile on profiles for select using (id = auth.uid() or is_admin());
create policy own_orders on orders for select using (customer_id = auth.uid() or is_admin());
create policy own_items on order_items for select using (exists (select 1 from orders o where o.id = order_id and (o.customer_id = auth.uid() or is_admin())));
create policy own_events on order_events for select using (exists (select 1 from orders o where o.id = order_id and (o.customer_id = auth.uid() or is_admin())));
create policy vendor_orders on supplier_orders for select using (supplier_id = my_supplier() or is_admin());
create policy vendor_update on supplier_orders for update using (supplier_id = my_supplier()) with check (supplier_id = my_supplier());
create policy own_dates on saved_dates for all using (user_id = auth.uid());
create policy own_recips on saved_recipients for all using (user_id = auth.uid());
create policy own_wish on wishlist for all using (user_id = auth.uid());
create policy admin_pricing on pricing_settings for all using (is_admin());
create policy admin_fx on fx_rates for all using (is_admin());
-- Orders, payments and quotes are written only by the server with the service role.
