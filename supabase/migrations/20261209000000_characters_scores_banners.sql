-- Livora Study v2.3: character choices, recorded quiz scores (for the grade
-- leaderboard) and school banners. Safe to run more than once.

-- Gender, avatar and pet live on the student so classmates can see each other's
-- avatar on the leaderboard. The first pick is free; after that each can be
-- changed once (avatar_changes / pet_changes count the changes; admins can reset).
alter table app_users add column if not exists gender text check (gender in ('male', 'female'));
alter table app_users add column if not exists avatar_id text;
alter table app_users add column if not exists pet_id text;
alter table app_users add column if not exists avatar_changes int not null default 0;
alter table app_users add column if not exists pet_changes int not null default 0;

-- One graded score per student + quiz + version (first submission wins).
create table if not exists quiz_scores (
  student_id uuid not null references app_users(id) on delete cascade,
  quiz_id text not null,
  version int not null,
  school_id uuid not null references schools(id) on delete cascade,
  grade int not null,
  kind text not null,
  quiz_date date not null,
  score int not null,
  total int not null,
  submitted_at timestamptz not null default now(),
  primary key (student_id, quiz_id, version)
);
create index if not exists quiz_scores_board on quiz_scores (school_id, grade, quiz_date);

-- Banner images shown at the top of students' Home. Stored in the database so
-- no separate file storage needs setting up; the server resizes nothing, the
-- admin page shrinks images in the browser before upload.
create table if not exists school_banners (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  title text not null,
  link_href text,
  grades int[],                                  -- null = whole school
  ends_on date,                                  -- hidden after this date
  sort int not null default 0,
  mime text not null,
  image bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists school_banners_school on school_banners (school_id, sort);

alter table quiz_scores enable row level security;
alter table school_banners enable row level security;
