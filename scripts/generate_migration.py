import json

def esc(val):
    if val is None:
        return 'NULL'
    s = str(val).replace("'", "''")
    return f"'{s}'"

with open('data/characters.json', 'r', encoding='utf-8') as f:
    chars = json.load(f)

with open('data/bonds.json', 'r', encoding='utf-8') as f:
    bonds = json.load(f)

with open('data/gears.json', 'r', encoding='utf-8') as f:
    gears = json.load(f)

sql = """-- ==============================================================================
-- ARK RE:CODE WEB HUB - FULL DATABASE MIGRATION & RELATIONAL RESTRUCTURING
-- Chay toan bo file nay trong Supabase Dashboard -> SQL Editor va bam 'Run'
-- ==============================================================================

-- 1. BAT EXTENSION UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- BUOC 1: TAO BANG MASTER DATA VA THIET LAP RLS POLICIES
-- ==============================================================================

-- 1.1 Bang master_characters
CREATE TABLE IF NOT EXISTS public.master_characters (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    element TEXT,
    role TEXT,
    avatar_url TEXT,
    detail_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 1.2 Bang master_bonds
CREATE TABLE IF NOT EXISTS public.master_bonds (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    class TEXT,
    thumbnail_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 1.3 Bang master_gears
CREATE TABLE IF NOT EXISTS public.master_gears (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    requires INTEGER NOT NULL,
    icon TEXT,
    local_icon TEXT,
    effect TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Bat RLS cho cac bang master
ALTER TABLE public.master_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_bonds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_gears ENABLE ROW LEVEL SECURITY;

-- Policies cho master_characters
DROP POLICY IF EXISTS "Cho phep doc cong khai master_characters" ON public.master_characters;
CREATE POLICY "Cho phep doc cong khai master_characters" ON public.master_characters FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phep insert master_characters" ON public.master_characters;
CREATE POLICY "Cho phep insert master_characters" ON public.master_characters FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep update master_characters" ON public.master_characters;
CREATE POLICY "Cho phep update master_characters" ON public.master_characters FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- Policies cho master_bonds
DROP POLICY IF EXISTS "Cho phep doc cong khai master_bonds" ON public.master_bonds;
CREATE POLICY "Cho phep doc cong khai master_bonds" ON public.master_bonds FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phep insert master_bonds" ON public.master_bonds;
CREATE POLICY "Cho phep insert master_bonds" ON public.master_bonds FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep update master_bonds" ON public.master_bonds;
CREATE POLICY "Cho phep update master_bonds" ON public.master_bonds FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- Policies cho master_gears
DROP POLICY IF EXISTS "Cho phep doc cong khai master_gears" ON public.master_gears;
CREATE POLICY "Cho phep doc cong khai master_gears" ON public.master_gears FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phep insert master_gears" ON public.master_gears;
CREATE POLICY "Cho phep insert master_gears" ON public.master_gears FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep update master_gears" ON public.master_gears;
CREATE POLICY "Cho phep update master_gears" ON public.master_gears FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- ==============================================================================
-- BUOC 2: TAI CAU TRUC DATABASE SA BAN (RELATIONAL MIGRATION)
-- ==============================================================================

-- 2.1 Bang matchups: THEM season_id (text), XOA defense_team
CREATE TABLE IF NOT EXISTS public.matchups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matchup_hash TEXT,
    mode TEXT DEFAULT 'gvg',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.matchups ADD COLUMN IF NOT EXISTS season_id TEXT DEFAULT 'S1';
ALTER TABLE public.matchups ADD COLUMN IF NOT EXISTS matchup_hash TEXT;
ALTER TABLE public.matchups ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'gvg';

-- Cho phep defense_team nullable truoc neu co constraint NOT NULL, sau do drop column
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'matchups' AND column_name = 'defense_team'
    ) THEN
        ALTER TABLE public.matchups ALTER COLUMN defense_team DROP NOT NULL;
        ALTER TABLE public.matchups DROP COLUMN IF EXISTS defense_team CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_matchups_hash_unique ON public.matchups (matchup_hash);
CREATE INDEX IF NOT EXISTS idx_matchups_mode ON public.matchups (mode);
CREATE INDEX IF NOT EXISTS idx_matchups_season ON public.matchups (season_id);

-- 2.2 Bang counters: THEM wins, losses, XOA counter_team
CREATE TABLE IF NOT EXISTS public.counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matchup_id UUID NOT NULL REFERENCES public.matchups(id) ON DELETE CASCADE,
    note TEXT DEFAULT ''::text,
    votes INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.counters ADD COLUMN IF NOT EXISTS wins INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE public.counters ADD COLUMN IF NOT EXISTS losses INTEGER DEFAULT 0 NOT NULL;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'counters' AND column_name = 'counter_team'
    ) THEN
        ALTER TABLE public.counters ALTER COLUMN counter_team DROP NOT NULL;
        ALTER TABLE public.counters DROP COLUMN IF EXISTS counter_team CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_counters_matchup_id ON public.counters(matchup_id);
CREATE INDEX IF NOT EXISTS idx_counters_votes ON public.counters(votes DESC);

-- 2.3 Bang moi: team_members
CREATE TABLE IF NOT EXISTS public.team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id UUID NOT NULL,
    team_type TEXT NOT NULL CHECK (team_type IN ('defense', 'offense')),
    slot_index INTEGER NOT NULL CHECK (slot_index BETWEEN 1 AND 4),
    character_name TEXT NOT NULL,
    bond_id TEXT,
    gears TEXT[] DEFAULT '{}'::TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_team_members_parent ON public.team_members(parent_id);
CREATE INDEX IF NOT EXISTS idx_team_members_lookup ON public.team_members(parent_id, team_type, slot_index);
CREATE INDEX IF NOT EXISTS idx_team_members_char ON public.team_members(character_name);

-- Bat RLS va policies cho matchups, counters, team_members
ALTER TABLE public.matchups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai matchups" ON public.matchups;
CREATE POLICY "Cho phep doc cong khai matchups" ON public.matchups FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phep them matchup moi" ON public.matchups;
CREATE POLICY "Cho phep them matchup moi" ON public.matchups FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep update matchup" ON public.matchups;
CREATE POLICY "Cho phep update matchup" ON public.matchups FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phep doc cong khai counters" ON public.counters;
CREATE POLICY "Cho phep doc cong khai counters" ON public.counters FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phep them counter moi" ON public.counters;
CREATE POLICY "Cho phep them counter moi" ON public.counters FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep update vote cho counter" ON public.counters;
CREATE POLICY "Cho phep update vote cho counter" ON public.counters FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phep doc cong khai team_members" ON public.team_members;
CREATE POLICY "Cho phep doc cong khai team_members" ON public.team_members FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phep them team_members moi" ON public.team_members;
CREATE POLICY "Cho phep them team_members moi" ON public.team_members FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep update team_members" ON public.team_members;
CREATE POLICY "Cho phep update team_members" ON public.team_members FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Cho phep delete team_members" ON public.team_members;
CREATE POLICY "Cho phep delete team_members" ON public.team_members FOR DELETE TO anon, authenticated USING (true);

-- ==============================================================================
-- BUOC 1 (TIEP TUC): SEED MASTER DATA TRUC TIEP
-- ==============================================================================

-- 1. Nap Gears
"""

gear_inserts = []
for g in gears:
    gid = esc(g.get('id'))
    gname = esc(g.get('name'))
    greq = g.get('requires', 2)
    gicon = esc(g.get('icon'))
    glocal = esc(g.get('localIcon'))
    geff = esc(g.get('effect'))
    gear_inserts.append(f"({gid}, {gname}, {greq}, {gicon}, {glocal}, {geff})")

sql += 'INSERT INTO public.master_gears (id, name, requires, icon, local_icon, effect)\nVALUES\n  '
sql += ',\n  '.join(gear_inserts)
sql += '\nON CONFLICT (id) DO UPDATE SET\n  name = EXCLUDED.name,\n  requires = EXCLUDED.requires,\n  icon = EXCLUDED.icon,\n  local_icon = EXCLUDED.local_icon,\n  effect = EXCLUDED.effect;\n\n'

# 2. Nap Bonds
bond_inserts = []
for b in bonds:
    bid = esc(b.get('id'))
    bname = esc(b.get('name'))
    bclass = esc(b.get('class'))
    bthumb = esc(b.get('thumbnailUrl'))
    bond_inserts.append(f"({bid}, {bname}, {bclass}, {bthumb})")

sql += '-- 2. Nap Bonds\nINSERT INTO public.master_bonds (id, name, class, thumbnail_url)\nVALUES\n  '
sql += ',\n  '.join(bond_inserts)
sql += '\nON CONFLICT (id) DO UPDATE SET\n  name = EXCLUDED.name,\n  class = EXCLUDED.class,\n  thumbnail_url = EXCLUDED.thumbnail_url;\n\n'

# 3. Nap Characters
char_inserts = []
for idx, c in enumerate(chars):
    cname = c.get('name', '')
    clean_name = cname.lower().replace(' ', '-').replace("'", '')
    cid = esc(f"char-{clean_name}")
    cname_esc = esc(cname)
    celem = esc(c.get('element'))
    crole = esc(c.get('role'))
    cavatar = esc(c.get('avatarUrl'))
    cdetail = esc(c.get('detail_url'))
    char_inserts.append(f"({cid}, {cname_esc}, {celem}, {crole}, {cavatar}, {cdetail})")

sql += '-- 3. Nap Characters\nINSERT INTO public.master_characters (id, name, element, role, avatar_url, detail_url)\nVALUES\n  '
sql += ',\n  '.join(char_inserts)
sql += '\nON CONFLICT (id) DO UPDATE SET\n  name = EXCLUDED.name,\n  element = EXCLUDED.element,\n  role = EXCLUDED.role,\n  avatar_url = EXCLUDED.avatar_url,\n  detail_url = EXCLUDED.detail_url;\n'

with open('supabase_migration.sql', 'w', encoding='utf-8') as f:
    f.write(sql)

print('Generated supabase_migration.sql successfully! Total length:', len(sql))
