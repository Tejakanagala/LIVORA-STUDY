-- Livora Study: core schema (Supabase / Postgres).
-- The Next.js server connects with DATABASE_URL (Supabase → Connect → connection
-- string) and enforces school / role / grade / subject access itself.
-- RLS is enabled with NO policies, so the public Supabase API (anon or
-- authenticated keys) cannot read or write these tables directly.

create extension if not exists pgcrypto;

create table if not exists schools (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);

create table if not exists app_users (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  role text not null check (role in ('admin', 'teacher', 'student')),
  login_id text not null,                       -- student ID / staff ID, unique per school
  name text not null,
  password_hash text not null,                  -- scrypt$N$r$p$salt$hash
  active boolean not null default true,
  grade int check (grade between 1 and 12),     -- students only
  section text,                                 -- students only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, login_id),
  check (role <> 'student' or grade is not null)
);
create index if not exists app_users_school_role on app_users (school_id, role);

create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  name text not null,
  grades int[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (school_id, name)
);

-- Which grade + subject pairs a teacher may access.
create table if not exists teacher_assignments (
  teacher_id uuid not null references app_users(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  grade int not null,
  primary key (teacher_id, subject_id, grade)
);

-- Question bank: max 30 per school + subject + grade (enforced by the server).
create table if not exists bank_questions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  grade int not null,
  topic text not null,
  prompt text not null,
  options jsonb not null,                       -- [{id:'a',text:''} x4]
  correct_option_id text not null check (correct_option_id in ('a','b','c','d')),
  explanation text not null,
  tags text[] not null default '{}',
  source text not null check (source in ('ai', 'manual')),
  created_by uuid references app_users(id) on delete set null,
  used_count int not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bank_by_class on bank_questions (school_id, subject_id, grade, topic);

-- Quiz sets students take. Daily Current Affairs / Aptitude sets are shared
-- per grade (school_id null); teacher subject quizzes belong to a school.
create table if not exists quiz_sets (
  id text primary key,
  version int not null default 1,
  school_id uuid references schools(id) on delete cascade,
  grade int not null,
  date date not null,
  kind text not null check (kind in ('current-affairs', 'aptitude', 'ncert', 'subject')),
  subject_id uuid references subjects(id) on delete cascade,
  title text not null default '',
  intro jsonb,
  questions jsonb not null default '[]',        -- includes answer keys: server only
  status text not null check (status in ('generating', 'published', 'failed', 'unavailable')),
  source text not null check (source in ('ai', 'template', 'teacher', 'seed')),
  meta jsonb not null default '{}',             -- model, sources, validation notes, errors
  created_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists quiz_daily_unique on quiz_sets (grade, date, kind) where school_id is null;
create unique index if not exists quiz_subject_unique on quiz_sets (school_id, subject_id, grade, date) where kind = 'subject';
create index if not exists quiz_by_grade_date on quiz_sets (grade, date);

-- School updates managed by admins.
create table if not exists notices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  kind text not null check (kind in ('announcement', 'exam', 'result')),
  title text not null,
  body text not null,
  date date not null,
  link_href text,
  link_label text,
  grades int[],                                  -- null = whole school
  created_at timestamptz not null default now()
);
create table if not exists school_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  title text not null,
  date date not null,
  time text,
  venue text not null,
  summary text not null default '',
  details text not null default '',
  banner text,
  grades int[],
  created_at timestamptz not null default now()
);
create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  grade int not null,
  subject text not null,
  date date not null,
  time text,
  note text,
  created_at timestamptz not null default now()
);

alter table schools enable row level security;
alter table app_users enable row level security;
alter table subjects enable row level security;
alter table teacher_assignments enable row level security;
alter table bank_questions enable row level security;
alter table quiz_sets enable row level security;
alter table notices enable row level security;
alter table school_events enable row level security;
alter table exams enable row level security;
