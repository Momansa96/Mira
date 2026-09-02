-- Schema initial de Mira. Voir docs/ARCHITECTURE.md §3 pour les invariants.
-- Pas de RLS : le navigateur ne parle jamais a Supabase, tout passe par les
-- routes serveur qui filtrent sur la session resolue depuis le cookie.

create table if not exists sessions (
  id               uuid primary key default gen_random_uuid(),
  cree_le          timestamptz not null default now(),
  dernier_acces_le timestamptz not null default now()
);

create table if not exists profils (
  session_id       uuid primary key references sessions(id) on delete cascade,
  styles           text[] not null default '{}',
  couleurs_aimees  text[] not null default '{}',
  couleurs_evitees text[] not null default '{}',
  niveau_elegance  text,
  jamais_porter    text[] not null default '{}',
  maj_le           timestamptz not null default now()
);

create table if not exists conversations (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  titre      text,
  cree_le    timestamptz not null default now()
);

create table if not exists messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  contenu         text not null,
  cree_le         timestamptz not null default now()
);

create table if not exists vetements (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  type       text not null,
  couleur    text,
  style      text,
  note       text,
  -- 'conversation' = deduit par le modele, donc faillible et affiche comme tel.
  -- 'saisie' = affirme par la personne. Confondre les deux, c'est presenter
  -- une deduction comme un fait.
  origine    text not null check (origine in ('conversation', 'saisie', 'photo')),
  cree_le    timestamptz not null default now()
);

create table if not exists looks (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references sessions(id) on delete cascade,
  -- set null et non cascade : un look survit a sa conversation, c'est tout
  -- l'interet de l'onglet "Mes looks".
  conversation_id uuid references conversations(id) on delete set null,
  titre           text not null,
  style           text,
  ambiance        text,
  palette         text[] not null default '{}',
  pieces          jsonb not null,
  pourquoi        text,
  cree_le         timestamptz not null default now()
);

create index if not exists messages_conversation_idx on messages (conversation_id, cree_le);
create index if not exists vetements_session_idx     on vetements (session_id, cree_le desc);
create index if not exists looks_session_idx         on looks (session_id, cree_le desc);
