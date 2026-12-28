-- Banco do sistema de cartão fidelidade.
-- Rode tudo isto uma vez no Supabase: SQL Editor > New query > cole > Run.

create extension if not exists pgcrypto;

-- Lojas (seus clientes)
create table if not exists stores (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,              -- usado no login do balcão
  name text not null,
  kind text not null default '',           -- ex.: Lava rápido
  color text not null default '#FF6A00',
  icon text not null default 'star',
  goal int not null default 10 check (goal between 3 and 15),
  reward text not null default '1 brinde',
  rules text not null default '',
  near_text text not null default 'Passa aqui? Você já tem {selos} de {meta} selos.',
  lat double precision,
  lng double precision,
  away_on boolean not null default true,
  away_days int not null default 21,
  away_msg text not null default '{nome}, faz {dias} dias que não te vemos. Volta essa semana!',
  bday_on boolean not null default true,
  bday_msg text not null default 'Parabéns, {nome}! Tem um presente esperando por você.',
  ref_on boolean not null default true,
  owner_email text unique,
  owner_pass text,                          -- hash
  staff_pin text,                           -- hash
  active boolean not null default true,
  icon_img text,                            -- ícone próprio (data URL PNG)
  bg_img text,                              -- fundo da cartela (data URL JPEG)
  logo_img text,                            -- logo largo no topo do cartão Apple (data URL PNG)
  logo_name boolean not null default false, -- mostrar o nome ao lado do logo
  bg_dim int not null default 35,           -- escurecer o fundo (0 a 80)
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Plaquinhas: código fixo no QR. Pode existir antes de ter loja.
create table if not exists plates (
  code text primary key,
  store_id uuid references stores(id) on delete set null,
  label text not null default '',
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

-- Clientes finais (quem tem o cartão na carteira)
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  phone text not null,
  birthday date,
  consent boolean not null default false,
  serial text unique not null,              -- vai no QR do cartão
  auth_token text not null,                 -- senha do cartão para a Apple
  stamps int not null default 0,
  gift int not null default 0,              -- presentes de aniversário a resgatar
  total_visits int not null default 0,
  last_visit timestamptz,
  ref_code text unique not null,
  referred_by uuid references customers(id) on delete set null,
  last_message text not null default '',
  msg_seq int not null default 0,
  away_sent_at timestamptz,
  bday_year int,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (store_id, phone)
);
create index if not exists customers_store on customers(store_id);

-- Histórico de selos e resgates
create table if not exists visits (
  id bigserial primary key,
  store_id uuid not null references stores(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  kind text not null,                       -- selo, bonus, premio, presente
  created_at timestamptz not null default now()
);
create index if not exists visits_store on visits(store_id, created_at);

-- Celulares Apple registrados para receber atualização
create table if not exists apple_regs (
  device_id text not null,
  serial text not null references customers(serial) on delete cascade,
  push_token text not null,
  created_at timestamptz not null default now(),
  primary key (device_id, serial)
);

-- Mensagens enviadas pelo lojista
create table if not exists messages (
  id bigserial primary key,
  store_id uuid not null references stores(id) on delete cascade,
  audience text not null,
  body text not null,
  sent int not null default 0,
  created_at timestamptz not null default now()
);

-- Ninguém de fora lê as tabelas direto: só o servidor (Vercel), que usa a senha do banco.
alter table stores enable row level security;
alter table plates enable row level security;
alter table customers enable row level security;
alter table visits enable row level security;
alter table apple_regs enable row level security;
alter table messages enable row level security;
