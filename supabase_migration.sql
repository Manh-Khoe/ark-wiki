-- ==============================================================================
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
ALTER TABLE public.matchups ADD COLUMN IF NOT EXISTS author_id UUID;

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
CREATE INDEX IF NOT EXISTS idx_matchups_author ON public.matchups (author_id);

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
ALTER TABLE public.counters ADD COLUMN IF NOT EXISTS author_id UUID;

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
CREATE INDEX IF NOT EXISTS idx_counters_author ON public.counters(author_id);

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
INSERT INTO public.master_gears (id, name, requires, icon, local_icon, effect)
VALUES
  ('gear-critical', 'Critical', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/54/Critical.png/30px-Critical.png', '/icons/gears/critical.png', 'Crit Rate +12%.'),
  ('gear-hit', 'Hit', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/60/Hit.png/30px-Hit.png', '/icons/gears/hit.png', 'Hit Hit Rate +20%.'),
  ('gear-speed', 'Speed', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/94/Speed.png/30px-Speed.png', '/icons/gears/speed.png', 'SPD +16%.'),
  ('gear-attack', 'Attack', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/00/Attack.png/30px-Attack.png', '/icons/gears/attack.png', 'ATK +45%.'),
  ('gear-health', 'Health', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/94/Health.png/30px-Health.png', '/icons/gears/health.png', 'HP +20%.'),
  ('gear-defense', 'Defense', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/66/Defense.png/30px-Defense.png', '/icons/gears/defense.png', 'DEF +20%.'),
  ('gear-resistance', 'Resistance', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ac/Resist.png/30px-Resist.png', '/icons/gears/resistance.png', 'Effect RES +20%.'),
  ('gear-destruction', 'Destruction', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6b/Destruction.png/30px-Destruction.png', '/icons/gears/destruction.png', 'Crit DMG +50%.'),
  ('gear-lifesteal', 'Lifesteal', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/68/Lifesteal.png/30px-Lifesteal.png', '/icons/gears/lifesteal.png', 'When attacking, recover 20% of the damage dealt as HP.'),
  ('gear-counter', 'Counter', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cc/Counter.png/30px-Counter.png', '/icons/gears/counter.png', '30% to Counter when hit by an attack.'),
  ('gear-flanking', 'Flanking', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cf/Pinch.png/30px-Pinch.png', '/icons/gears/flanking.png', 'Flanking Rate +8%.'),
  ('gear-immunity', 'Immunity', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d1/Immunity.png/30px-Immunity.png', '/icons/gears/immunity.png', 'At the start of the battle, apply Immunity to self (1 Turn). Does not stack with Set Effects of the same type.'),
  ('gear-rage', 'Rage', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/27/Rage.png/30px-Rage.png', '/icons/gears/rage.png', 'When attacking a target with a debuff, increase damage dealt by 30%.'),
  ('gear-revenge', 'Revenge', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5f/Revenge.png/30px-Revenge.png', '/icons/gears/revenge.png', 'SPD +12%. Increase SPD by an additional 0.5% for every 1% of HP lost.'),
  ('gear-injury', 'Injury', 4, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4e/Injury.png/30px-Injury.png', '/icons/gears/injury.png', 'After an attack, depending on the amount of damage dealt, reduce the Max HP of the target by up to 6% (12% for a single attack). Only works against Members.'),
  ('gear-penetration', 'Penetration', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b3/Penetration.png/30px-Penetration.png', '/icons/gears/penetration.png', 'When attacking a single target, penetrate 15% of their DEF. Does not stack with Set Effects of the same type.'),
  ('gear-riptide', 'Riptide', 2, 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f6/Riptide.png/30px-Riptide.png', '/icons/gears/riptide.png', 'Reduce HP by 10%, but increase damage dealt by 10%.')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  requires = EXCLUDED.requires,
  icon = EXCLUDED.icon,
  local_icon = EXCLUDED.local_icon,
  effect = EXCLUDED.effect;

-- 2. Nap Bonds
INSERT INTO public.master_bonds (id, name, class, thumbnail_url)
VALUES
  ('bond-pleasure-of-exploration', 'Pleasure of Exploration', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a0/Icon_Head_S_A0001.png/75px-Icon_Head_S_A0001.png'),
  ('bond-blissful-moment', 'Blissful Moment', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/50/Icon_Head_S_A0002.png/75px-Icon_Head_S_A0002.png'),
  ('bond-lovers-portrait', 'Lover''s Portrait', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e1/Icon_Head_S_A0003.png/75px-Icon_Head_S_A0003.png'),
  ('bond-backward-glance', 'Backward Glance', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2c/Icon_Head_S_A0019.png/75px-Icon_Head_S_A0019.png'),
  ('bond-unmanned-storefront', 'Unmanned Storefront', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/82/Icon_Head_S_A0020.png/75px-Icon_Head_S_A0020.png'),
  ('bond-hidden-affection', 'Hidden Affection', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8f/Icon_Head_S_A0021.png/75px-Icon_Head_S_A0021.png'),
  ('bond-novel-sensation', 'Novel Sensation', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/13/Icon_Head_S_A0131.png/75px-Icon_Head_S_A0131.png'),
  ('bond-intoxicated-limbo', 'Intoxicated Limbo', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b4/Icon_Head_S_A0165.png/75px-Icon_Head_S_A0165.png'),
  ('bond-pristine-sincerity', 'Pristine Sincerity', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/93/Icon_Head_S_A0263.png/75px-Icon_Head_S_A0263.png'),
  ('bond-winter-nights-chime', 'Winter Night''s Chime', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/84/Icon_Head_S_A0341.png/75px-Icon_Head_S_A0341.png'),
  ('bond-bittersweet-past', 'Bittersweet Past', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/fa/Icon_Head_S_A0347.png/75px-Icon_Head_S_A0347.png'),
  ('bond-secret-development', 'Secret Development', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0f/Icon_Head_S_A0353.png/75px-Icon_Head_S_A0353.png'),
  ('bond-taste-of-the-afternoon', 'Taste of the Afternoon', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2f/Icon_Head_S_A0437.png/75px-Icon_Head_S_A0437.png'),
  ('bond-a0293', 'A0293', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/32/Icon_Head_S_A0293.png/75px-Icon_Head_S_A0293.png'),
  ('bond-a0323', 'A0323', 'Defender', ''),
  ('bond-the-cruel-truth', 'The Cruel Truth', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/24/Icon_Head_S_A0004.png/75px-Icon_Head_S_A0004.png'),
  ('bond-altruistic-businessman', 'Altruistic Businessman', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/84/Icon_Head_S_A0005.png/75px-Icon_Head_S_A0005.png'),
  ('bond-ferocity', 'Ferocity', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/58/Icon_Head_S_A0006.png/75px-Icon_Head_S_A0006.png'),
  ('bond-the-first-flutter', 'The First Flutter', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7b/Icon_Head_S_A0022.png/75px-Icon_Head_S_A0022.png'),
  ('bond-pleasure-of-anticipation', 'Pleasure of Anticipation', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2b/Icon_Head_S_A0023.png/75px-Icon_Head_S_A0023.png'),
  ('bond-loves-resonance', 'Love''s Resonance', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/16/Icon_Head_S_A0024.png/75px-Icon_Head_S_A0024.png'),
  ('bond-directors-mask', 'Director''s Mask', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/61/Icon_Head_S_A0153.png/75px-Icon_Head_S_A0153.png'),
  ('bond-sweet-contrast', 'Sweet Contrast', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4a/Icon_Head_S_A0168.png/75px-Icon_Head_S_A0168.png'),
  ('bond-sisterly-chemistry', 'Sisterly Chemistry', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4f/Icon_Head_S_A0171.png/75px-Icon_Head_S_A0171.png'),
  ('bond-bashful-proof', 'Bashful Proof', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f9/Icon_Head_S_A0207.png/75px-Icon_Head_S_A0207.png'),
  ('bond-backstreet-friction', 'Backstreet Friction', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f9/Icon_Head_S_A0222.png/75px-Icon_Head_S_A0222.png'),
  ('bond-cyber-clash', 'Cyber Clash', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0c/Icon_Head_S_A0237.png/75px-Icon_Head_S_A0237.png'),
  ('bond-breached-defenses', 'Breached Defenses', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7c/Icon_Head_S_A0246.png/75px-Icon_Head_S_A0246.png'),
  ('bond-an-innocent-ploy', 'An Innocent Ploy', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/15/Icon_Head_S_A0377.png/75px-Icon_Head_S_A0377.png'),
  ('bond-art-of-temptation', 'Art of Temptation', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/18/Icon_Head_S_A0389.png/75px-Icon_Head_S_A0389.png'),
  ('bond-sunlit-afternoon', 'Sunlit Afternoon', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/92/Icon_Head_S_A0392.png/75px-Icon_Head_S_A0392.png'),
  ('bond-rite-of-the-divine', 'Rite of the Divine', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cd/Icon_Head_S_A0410.png/75px-Icon_Head_S_A0410.png'),
  ('bond-coastal-murmurs', 'Coastal Murmurs', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/09/Icon_Head_S_A0434.png/75px-Icon_Head_S_A0434.png'),
  ('bond-a0308', 'A0308', 'Caster', ''),
  ('bond-a0440', 'A0440', 'Caster', ''),
  ('bond-gluttonys-price', 'Gluttony''s Price', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a5/Icon_Head_S_A0008.png/75px-Icon_Head_S_A0008.png'),
  ('bond-the-real-lead', 'The Real Lead', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/74/Icon_Head_S_A0009.png/75px-Icon_Head_S_A0009.png'),
  ('bond-rage-and-desire', 'Rage and Desire', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c5/Icon_Head_S_A0025.png/75px-Icon_Head_S_A0025.png'),
  ('bond-counterstroke', 'Counterstroke', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cd/Icon_Head_S_A0026.png/75px-Icon_Head_S_A0026.png'),
  ('bond-call-of-the-wild', 'Call of the Wild', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/13/Icon_Head_S_A0027.png/75px-Icon_Head_S_A0027.png'),
  ('bond-corner-of-the-market', 'Corner of The Market', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/15/Icon_Head_S_A0037.png/75px-Icon_Head_S_A0037.png'),
  ('bond-pursuit-of-perfection', 'Pursuit of Perfection', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/04/Icon_Head_S_A0156.png/75px-Icon_Head_S_A0156.png'),
  ('bond-delicious-braised-meat', 'Delicious Braised Meat', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b1/Icon_Head_S_A0142.png/75px-Icon_Head_S_A0142.png'),
  ('bond-the-jesters-invitation', 'The Jester''s Invitation', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/00/Icon_Head_S_A0160.png/75px-Icon_Head_S_A0160.png'),
  ('bond-therapeutic-night-raid', 'Therapeutic Night Raid', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3f/Icon_Head_S_A0174.png/75px-Icon_Head_S_A0174.png'),
  ('bond-desire-for-enhancement', 'Desire for Enhancement', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/28/Icon_Head_S_A0192.png/75px-Icon_Head_S_A0192.png'),
  ('bond-treacherous-snare', 'Treacherous Snare', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/bd/Icon_Head_S_A0231.png/75px-Icon_Head_S_A0231.png'),
  ('bond-exclusive-service', 'Exclusive Service', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3d/Icon_Head_S_A0240.png/75px-Icon_Head_S_A0240.png'),
  ('bond-lonely-salvation', 'Lonely Salvation', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2e/Icon_Head_S_A0252.png/75px-Icon_Head_S_A0252.png'),
  ('bond-poolside-secrets', 'Poolside Secrets', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6e/Icon_Head_S_A0302.png/75px-Icon_Head_S_A0302.png'),
  ('bond-hidden-passion', 'Hidden Passion', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/ea/Icon_Head_S_A0317.png/75px-Icon_Head_S_A0317.png'),
  ('bond-covert-strategy', 'Covert Strategy', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/de/Icon_Head_S_A0320.png/75px-Icon_Head_S_A0320.png'),
  ('bond-reckless-temptation', 'Reckless Temptation', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a6/Icon_Head_S_A0332.png/75px-Icon_Head_S_A0332.png'),
  ('bond-provocative-reversal', 'Provocative Reversal', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7f/Icon_Head_S_A0335.png/75px-Icon_Head_S_A0335.png'),
  ('bond-fervent-cheer', 'Fervent Cheer', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/31/Icon_Head_S_A0338.png/75px-Icon_Head_S_A0338.png'),
  ('bond-hopping-passion', 'Hopping Passion', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9f/Icon_Head_S_A0356.png/75px-Icon_Head_S_A0356.png'),
  ('bond-shameful-indulgence', 'Shameful Indulgence', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b6/Icon_Head_S_A0461.png/75px-Icon_Head_S_A0461.png'),
  ('bond-luscious-advisor', 'Luscious Advisor', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f3/Icon_Head_S_A0464.png/75px-Icon_Head_S_A0464.png'),
  ('bond-a0395', 'A0395', 'Warrior', ''),
  ('bond-bondage-and-control', 'Bondage and Control', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2e/Icon_Head_S_A0007.png/75px-Icon_Head_S_A0007.png'),
  ('bond-endless-sampling', 'Endless Sampling', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/32/Icon_Head_S_A0010.png/75px-Icon_Head_S_A0010.png'),
  ('bond-unforgettable-punishment', 'Unforgettable Punishment', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/fa/Icon_Head_S_A0011.png/75px-Icon_Head_S_A0011.png'),
  ('bond-restraint-and-indulgence', 'Restraint and Indulgence', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/71/Icon_Head_S_A0012.png/75px-Icon_Head_S_A0012.png'),
  ('bond-necessary-enhancements', 'Necessary Enhancements', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/15/Icon_Head_S_A0028.png/75px-Icon_Head_S_A0028.png'),
  ('bond-loving-caress', 'Loving Caress', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/80/Icon_Head_S_A0029.png/75px-Icon_Head_S_A0029.png'),
  ('bond-pleasure-of-restraint', 'Pleasure of Restraint', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/90/Icon_Head_S_A0030.png/75px-Icon_Head_S_A0030.png'),
  ('bond-queens-pastime', 'Queen''s Pastime', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/68/Icon_Head_S_A0177.png/75px-Icon_Head_S_A0177.png'),
  ('bond-candid-affection', 'Candid Affection', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/dc/Icon_Head_S_A0210.png/75px-Icon_Head_S_A0210.png'),
  ('bond-domination-and-submission', 'Domination and Submission', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/dd/Icon_Head_S_A0249.png/75px-Icon_Head_S_A0249.png'),
  ('bond-secret-compensation', 'Secret Compensation', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c0/Icon_Head_S_A0275.png/75px-Icon_Head_S_A0275.png'),
  ('bond-a-sweet-confection', 'A Sweet Confection', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8a/Icon_Head_S_A0344.png/75px-Icon_Head_S_A0344.png'),
  ('bond-soothing-black-silk', 'Soothing Black Silk', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0f/Icon_Head_S_A0350.png/75px-Icon_Head_S_A0350.png'),
  ('bond-morning-caress', 'Morning Caress', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/ce/Icon_Head_S_A0380.png/75px-Icon_Head_S_A0380.png'),
  ('bond-moments-possession', 'Moment''s Possession', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2e/Icon_Head_S_A0419.png/75px-Icon_Head_S_A0419.png'),
  ('bond-seductive-midnight-ride', 'Seductive Midnight Ride', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8d/Icon_Head_S_A0425.png/75px-Icon_Head_S_A0425.png'),
  ('bond-a0290', 'A0290', 'Vanguard', ''),
  ('bond-the-allure-of-the-toe-tip', 'The Allure of the Toe Tip', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/83/Icon_Head_S_A0013.png/75px-Icon_Head_S_A0013.png'),
  ('bond-the-power-of-passion', 'The Power of Passion', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b9/Icon_Head_S_A0014.png/75px-Icon_Head_S_A0014.png'),
  ('bond-the-other-side-of-calm', 'The Other Side of Calm', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1e/Icon_Head_S_A0015.png/75px-Icon_Head_S_A0015.png'),
  ('bond-a-mission-of-kindness', 'A Mission of Kindness', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f6/Icon_Head_S_A0031.png/75px-Icon_Head_S_A0031.png'),
  ('bond-more-than-a-sample', 'More Than a Sample', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/80/Icon_Head_S_A0032.png/75px-Icon_Head_S_A0032.png'),
  ('bond-alluring-kitten', 'Alluring Kitten', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/11/Icon_Head_S_A0033.png/75px-Icon_Head_S_A0033.png'),
  ('bond-succubus-incoming', 'Succubus Incoming', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f0/Icon_Head_S_A0122.png/75px-Icon_Head_S_A0122.png'),
  ('bond-christmas-gift', 'Christmas Gift', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cc/Icon_Head_S_A0125.png/75px-Icon_Head_S_A0125.png'),
  ('bond-the-commanders-trade', 'The Commander''s Trade', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c1/Icon_Head_S_A0159.png/75px-Icon_Head_S_A0159.png'),
  ('bond-desperate-desire', 'Desperate Desire', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8c/Icon_Head_S_A0204.png/75px-Icon_Head_S_A0204.png'),
  ('bond-breakthrough-attempt', 'Breakthrough Attempt', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5a/Icon_Head_S_A0219.png/75px-Icon_Head_S_A0219.png'),
  ('bond-forbidden-passion', 'Forbidden Passion', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/83/Icon_Head_S_A0260.png/75px-Icon_Head_S_A0260.png'),
  ('bond-source-of-inspiration', 'Source of Inspiration', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c6/Icon_Head_S_A0257.png/75px-Icon_Head_S_A0257.png'),
  ('bond-honesty-training', 'Honesty Training', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/99/Icon_Head_S_A0269.png/75px-Icon_Head_S_A0269.png'),
  ('bond-workplace-whispers', 'Workplace Whispers', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/93/Icon_Head_S_A0305.png/75px-Icon_Head_S_A0305.png'),
  ('bond-beating-the-heat', 'Beating the Heat', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/ea/Icon_Head_S_A0386.png/75px-Icon_Head_S_A0386.png'),
  ('bond-narrow-sanctuary', 'Narrow Sanctuary', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e3/Icon_Head_S_A0422.png/75px-Icon_Head_S_A0422.png'),
  ('bond-a0398', 'A0398', 'Sniper', ''),
  ('bond-effective-treatment', 'Effective Treatment', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5c/Icon_Head_S_A0016.png/75px-Icon_Head_S_A0016.png'),
  ('bond-idols-heart', 'Idol''s Heart', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/18/Icon_Head_S_A0017.png/75px-Icon_Head_S_A0017.png'),
  ('bond-deep-kiss-and-posterior', 'Deep Kiss and Posterior', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5a/Icon_Head_S_A0018.png/75px-Icon_Head_S_A0018.png'),
  ('bond-an-inhuman-experience', 'An Inhuman Experience', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f0/Icon_Head_S_A0034.png/75px-Icon_Head_S_A0034.png'),
  ('bond-sharp-tongued-pride', 'Sharp-Tongued Pride', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ad/Icon_Head_S_A0035.png/75px-Icon_Head_S_A0035.png'),
  ('bond-passionate-treatment', 'Passionate Treatment', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a4/Icon_Head_S_A0036.png/75px-Icon_Head_S_A0036.png'),
  ('bond-bashful-plea', 'Bashful Plea', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d3/Icon_Head_S_A0243.png/75px-Icon_Head_S_A0243.png'),
  ('bond-sensual-sands', 'Sensual Sands', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/71/Icon_Head_S_A0272.png/75px-Icon_Head_S_A0272.png'),
  ('bond-breathless-domination', 'Breathless Domination', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/67/Icon_Head_S_A0284.png/75px-Icon_Head_S_A0284.png'),
  ('bond-indulgence-in-the-wild', 'Indulgence in the Wild', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d7/Icon_Head_S_A0404.png/75px-Icon_Head_S_A0404.png'),
  ('bond-flourishing-hibiscus', 'Flourishing Hibiscus', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8e/Icon_Head_S_A0413.png/75px-Icon_Head_S_A0413.png'),
  ('bond-a0287', 'A0287', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0d/Icon_Head_S_A0287.png/75px-Icon_Head_S_A0287.png'),
  ('bond-waves-of-arousal', 'Waves of Arousal', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/af/Icon_Head_S_A0038.png/75px-Icon_Head_S_A0038.png'),
  ('bond-internet-famous', 'Internet Famous', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/53/Icon_Head_S_A0039.png/75px-Icon_Head_S_A0039.png'),
  ('bond-unexpected-shyness', 'Unexpected Shyness', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5b/Icon_Head_S_A0040.png/75px-Icon_Head_S_A0040.png'),
  ('bond-princess-desire', 'Princess'' Desire', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a6/Icon_Head_S_A0041.png/75px-Icon_Head_S_A0041.png'),
  ('bond-saintess-secret', 'Saintess'' Secret', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b8/Icon_Head_S_A0042.png/75px-Icon_Head_S_A0042.png'),
  ('bond-stress-reliever', 'Stress Reliever', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7c/Icon_Head_S_A0043.png/75px-Icon_Head_S_A0043.png'),
  ('bond-forest-clash', 'Forest Clash', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/ea/Icon_Head_S_A0044.png/75px-Icon_Head_S_A0044.png'),
  ('bond-glazed-eyes', 'Glazed Eyes', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/58/Icon_Head_S_A0045.png/75px-Icon_Head_S_A0045.png'),
  ('bond-a-little-pleasure', 'A Little Pleasure', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/88/Icon_Head_S_A0046.png/75px-Icon_Head_S_A0046.png'),
  ('bond-master-and-pet', 'Master and Pet', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3d/Icon_Head_S_A0047.png/75px-Icon_Head_S_A0047.png'),
  ('bond-malicious-symbol', 'Malicious Symbol', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/43/Icon_Head_S_A0048.png/75px-Icon_Head_S_A0048.png'),
  ('bond-in-vino', 'In Vino', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e4/Icon_Head_S_A0049.png/75px-Icon_Head_S_A0049.png'),
  ('bond-sex-tape', 'Sex Tape', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/38/Icon_Head_S_A0050.png/75px-Icon_Head_S_A0050.png'),
  ('bond-love-mark', 'Love Mark', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4b/Icon_Head_S_A0051.png/75px-Icon_Head_S_A0051.png'),
  ('bond-fallen-miracle', 'Fallen Miracle', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b1/Icon_Head_S_A0052.png/75px-Icon_Head_S_A0052.png'),
  ('bond-suggestive-tentacles', 'Suggestive Tentacles', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/dc/Icon_Head_S_A0053.png/75px-Icon_Head_S_A0053.png'),
  ('bond-frail-threat', 'Frail Threat', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b7/Icon_Head_S_A0054.png/75px-Icon_Head_S_A0054.png'),
  ('bond-divine-frenzy', 'Divine Frenzy', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a7/Icon_Head_S_A0055.png/75px-Icon_Head_S_A0055.png'),
  ('bond-sense-memory', 'Sense Memory', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/92/Icon_Head_S_A0056.png/75px-Icon_Head_S_A0056.png'),
  ('bond-secret-kink', 'Secret Kink', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e1/Icon_Head_S_A0057.png/75px-Icon_Head_S_A0057.png'),
  ('bond-just-the-two-of-us', 'Just the Two of Us', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d1/Icon_Head_S_A0058.png/75px-Icon_Head_S_A0058.png'),
  ('bond-reluctant-compromise', 'Reluctant Compromise', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/bf/Icon_Head_S_A0201.png/75px-Icon_Head_S_A0201.png'),
  ('bond-submissive-nemesis', 'Submissive Nemesis', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3b/Icon_Head_S_A0213.png/75px-Icon_Head_S_A0213.png'),
  ('bond-hello-loyal-customer', 'Hello, Loyal Customer!', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/10/Icon_Carnival006_S.png/75px-Icon_Carnival006_S.png'),
  ('bond-honey-tea-and-chocolate', 'Honey, Tea, and Chocolate', 'Any', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/76/Icon_Carnival012_S.png/75px-Icon_Carnival012_S.png')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  class = EXCLUDED.class,
  thumbnail_url = EXCLUDED.thumbnail_url;

-- 3. Nap Characters
INSERT INTO public.master_characters (id, name, element, role, avatar_url, detail_url)
VALUES
  ('char-shani', 'Shani', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/ef/Icon_Shani.png/70px-Icon_Shani.png', 'https://arkrecodewiki.miraheze.org/wiki/Shani'),
  ('char-feliz', 'Feliz', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/98/Icon_Feliz.png/70px-Icon_Feliz.png', 'https://arkrecodewiki.miraheze.org/wiki/Feliz'),
  ('char-noclyn', 'Noclyn', 'Flame', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4e/Icon_Noclyn.png/70px-Icon_Noclyn.png', 'https://arkrecodewiki.miraheze.org/wiki/Noclyn'),
  ('char-rosalie', 'Rosalie', 'Flame', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/15/Icon_Head_S_H004.png/70px-Icon_Head_S_H004.png', 'https://arkrecodewiki.miraheze.org/wiki/Rosalie'),
  ('char-naranthir', 'Naranthir', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6e/Icon_Head_S_H005.png/70px-Icon_Head_S_H005.png', 'https://arkrecodewiki.miraheze.org/wiki/Naranthir'),
  ('char-lucia', 'Lucia', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d3/Icon_Head_S_H006.png/70px-Icon_Head_S_H006.png', 'https://arkrecodewiki.miraheze.org/wiki/Lucia'),
  ('char-carolyn', 'Carolyn', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1c/Icon_Head_S_H026.png/70px-Icon_Head_S_H026.png', 'https://arkrecodewiki.miraheze.org/wiki/Carolyn'),
  ('char-opaeni', 'Opaeni', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1b/Icon_Head_S_H027.png/70px-Icon_Head_S_H027.png', 'https://arkrecodewiki.miraheze.org/wiki/Opaeni'),
  ('char-giselle', 'Giselle', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/59/Icon_Head_S_H028.png/70px-Icon_Head_S_H028.png', 'https://arkrecodewiki.miraheze.org/wiki/Giselle'),
  ('char-joyce', 'Joyce', 'Flame', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e5/Icon_Head_S_H029.png/70px-Icon_Head_S_H029.png', 'https://arkrecodewiki.miraheze.org/wiki/Joyce'),
  ('char-julia', 'Julia', 'Flame', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/eb/Icon_Head_S_H030.png/70px-Icon_Head_S_H030.png', 'https://arkrecodewiki.miraheze.org/wiki/Julia'),
  ('char-matilda', 'Matilda', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/52/Icon_Head_S_H031.png/70px-Icon_Head_S_H031.png', 'https://arkrecodewiki.miraheze.org/wiki/Matilda'),
  ('char-milian', 'Milian', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/48/Icon_Head_S_H032.png/70px-Icon_Head_S_H032.png', 'https://arkrecodewiki.miraheze.org/wiki/Milian'),
  ('char-ith', 'Ith', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/12/Icon_Head_S_H033.png/70px-Icon_Head_S_H033.png', 'https://arkrecodewiki.miraheze.org/wiki/Ith'),
  ('char-jen', 'Jen', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ab/Icon_Head_S_H073.png/70px-Icon_Head_S_H073.png', 'https://arkrecodewiki.miraheze.org/wiki/Jen'),
  ('char-scarlett', 'Scarlett', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/95/Icon_Head_S_H074.png/70px-Icon_Head_S_H074.png', 'https://arkrecodewiki.miraheze.org/wiki/Scarlett'),
  ('char-lana', 'Lana', 'Flame', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/64/Icon_Head_S_H075.png/70px-Icon_Head_S_H075.png', 'https://arkrecodewiki.miraheze.org/wiki/Lana'),
  ('char-rubi', 'Rubi', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5a/Icon_Head_S_H076.png/70px-Icon_Head_S_H076.png', 'https://arkrecodewiki.miraheze.org/wiki/Rubi'),
  ('char-grace', 'Grace', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/54/Icon_Head_S_H077.png/70px-Icon_Head_S_H077.png', 'https://arkrecodewiki.miraheze.org/wiki/Grace'),
  ('char-altemia', 'Altemia', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/fb/Icon_Head_S_H078.png/70px-Icon_Head_S_H078.png', 'https://arkrecodewiki.miraheze.org/wiki/Altemia'),
  ('char-belyn', 'Belyn', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9f/Icon_Head_S_H079.png/70px-Icon_Head_S_H079.png', 'https://arkrecodewiki.miraheze.org/wiki/Belyn'),
  ('char-ingloroe', 'Ingloroe', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/52/Icon_Head_S_H080.png/70px-Icon_Head_S_H080.png', 'https://arkrecodewiki.miraheze.org/wiki/Ingloroe'),
  ('char-blossom', 'Blossom', 'Flame', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/00/Icon_Head_S_H081.png/70px-Icon_Head_S_H081.png', 'https://arkrecodewiki.miraheze.org/wiki/Blossom'),
  ('char-senica', 'Senica', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f0/Icon_Head_S_H106.png/70px-Icon_Head_S_H106.png', 'https://arkrecodewiki.miraheze.org/wiki/Senica'),
  ('char-runiata', 'Runiata', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/df/Icon_Head_S_H107.png/70px-Icon_Head_S_H107.png', 'https://arkrecodewiki.miraheze.org/wiki/Runiata'),
  ('char-heidi', 'Heidi', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1a/Icon_Head_S_H109.png/70px-Icon_Head_S_H109.png', 'https://arkrecodewiki.miraheze.org/wiki/Heidi'),
  ('char-edalia', 'Edalia', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7a/Icon_Head_S_H117.png/70px-Icon_Head_S_H117.png', 'https://arkrecodewiki.miraheze.org/wiki/Edalia'),
  ('char-anastasia', 'Anastasia', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/01/Icon_Head_S_H118.png/70px-Icon_Head_S_H118.png', 'https://arkrecodewiki.miraheze.org/wiki/Anastasia'),
  ('char-aoi-hinamori', 'Aoi Hinamori', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f9/Icon_Head_S_H119.png/70px-Icon_Head_S_H119.png', 'https://arkrecodewiki.miraheze.org/wiki/Aoi_Hinamori'),
  ('char-akaoni', 'Akaoni', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/31/Icon_Head_S_H121.png/70px-Icon_Head_S_H121.png', 'https://arkrecodewiki.miraheze.org/wiki/Akaoni'),
  ('char-springtime-celeste', 'Springtime Celeste', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e2/Icon_Head_S_H123.png/70px-Icon_Head_S_H123.png', 'https://arkrecodewiki.miraheze.org/wiki/Springtime_Celeste'),
  ('char-heroic', 'Heroic', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/65/Icon_Head_S_H136.png/70px-Icon_Head_S_H136.png', 'https://arkrecodewiki.miraheze.org/wiki/Heroic'),
  ('char-kumome', 'Kumome', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6c/Icon_Head_S_H139.png/70px-Icon_Head_S_H139.png', 'https://arkrecodewiki.miraheze.org/wiki/Kumome'),
  ('char-akane', 'Akane', 'Flame', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5b/Icon_Head_S_H145.png/70px-Icon_Head_S_H145.png', 'https://arkrecodewiki.miraheze.org/wiki/Akane'),
  ('char-christmas-mirabelle', 'Christmas Mirabelle', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a2/Icon_Head_S_H146.png/70px-Icon_Head_S_H146.png', 'https://arkrecodewiki.miraheze.org/wiki/Christmas_Mirabelle'),
  ('char-springtime-mina', 'Springtime Mina', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/56/Icon_Head_S_H148.png/70px-Icon_Head_S_H148.png', 'https://arkrecodewiki.miraheze.org/wiki/Springtime_Mina'),
  ('char-summertime-joyce', 'Summertime Joyce', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cd/Icon_Head_S_H151.png/70px-Icon_Head_S_H151.png', 'https://arkrecodewiki.miraheze.org/wiki/Summertime_Joyce'),
  ('char-neko-matsuri', 'Neko Matsuri', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2a/Icon_Head_S_H167.png/70px-Icon_Head_S_H167.png', 'https://arkrecodewiki.miraheze.org/wiki/Neko_Matsuri'),
  ('char-pumpkin-pixie-layla', 'Pumpkin Pixie Layla', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7e/Icon_Head_S_H172.png/70px-Icon_Head_S_H172.png', 'https://arkrecodewiki.miraheze.org/wiki/Pumpkin_Pixie_Layla'),
  ('char-memoria-marsha', 'Memoria Marsha', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9e/Icon_Head_S_H177.png/70px-Icon_Head_S_H177.png', 'https://arkrecodewiki.miraheze.org/wiki/Memoria_Marsha'),
  ('char-crimson-hare-bartholo', 'Crimson Hare Bartholo', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/75/Icon_Head_S_H180.png/70px-Icon_Head_S_H180.png', 'https://arkrecodewiki.miraheze.org/wiki/Crimson_Hare_Bartholo'),
  ('char-yukie', 'Yukie', 'Flame', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/24/Icon_Head_S_H188.png/70px-Icon_Head_S_H188.png', 'https://arkrecodewiki.miraheze.org/wiki/Yukie'),
  ('char-mero', 'Mero', 'Flame', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/69/Icon_Head_S_H602.png/70px-Icon_Head_S_H602.png', 'https://arkrecodewiki.miraheze.org/wiki/Mero'),
  ('char-luna', 'Luna', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/17/Icon_Head_S_H606.png/70px-Icon_Head_S_H606.png', 'https://arkrecodewiki.miraheze.org/wiki/Luna'),
  ('char-mina', 'Mina', 'Flame', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/00/Icon_Head_S_H804.png/70px-Icon_Head_S_H804.png', 'https://arkrecodewiki.miraheze.org/wiki/Mina'),
  ('char-teddy-ith', 'Teddy Ith', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/69/Icon_Head_S_H809.png/70px-Icon_Head_S_H809.png', 'https://arkrecodewiki.miraheze.org/wiki/Teddy_Ith'),
  ('char-teddy-lucia', 'Teddy Lucia', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e6/Icon_Head_S_H811.png/70px-Icon_Head_S_H811.png', 'https://arkrecodewiki.miraheze.org/wiki/Teddy_Lucia'),
  ('char-jolanta', 'Jolanta', 'Flame', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/35/Icon_Head_S_H159.png/70px-Icon_Head_S_H159.png', 'https://arkrecodewiki.miraheze.org/wiki/Jolanta'),
  ('char-everdream-clara', 'Everdream Clara', 'Flame', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Everdream_Clara?action=edit&redlink=1'),
  ('char-wanderer-apathy', 'Wanderer Apathy', 'Flame', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1c/Icon_Head_S_H199.png/70px-Icon_Head_S_H199.png', 'https://arkrecodewiki.miraheze.org/wiki/Wanderer_Apathy'),
  ('char-yonina', 'Yonina', 'Flame', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Yonina?action=edit&redlink=1'),
  ('char-okinamaru', 'Okinamaru', 'Flame', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Okinamaru?action=edit&redlink=1'),
  ('char-rifah', 'Rifah', 'Flame', 'Sniper', '', 'https://arkrecodewiki.miraheze.org/wiki/Rifah'),
  ('char-natasha', 'Natasha', 'Flame', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Natasha?action=edit&redlink=1'),
  ('char-ariel', 'Ariel', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5f/Icon_Head_S_H007.png/70px-Icon_Head_S_H007.png', 'https://arkrecodewiki.miraheze.org/wiki/Ariel'),
  ('char-hestia', 'Hestia', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cd/Icon_Head_S_H008.png/70px-Icon_Head_S_H008.png', 'https://arkrecodewiki.miraheze.org/wiki/Hestia'),
  ('char-rafael', 'Rafael', 'Water', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3f/Icon_Head_S_H009.png/70px-Icon_Head_S_H009.png', 'https://arkrecodewiki.miraheze.org/wiki/Rafael'),
  ('char-janis', 'Janis', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b7/Icon_Head_S_H010.png/70px-Icon_Head_S_H010.png', 'https://arkrecodewiki.miraheze.org/wiki/Janis'),
  ('char-erica', 'Erica', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/41/Icon_Head_S_H011.png/70px-Icon_Head_S_H011.png', 'https://arkrecodewiki.miraheze.org/wiki/Erica'),
  ('char-theresa', 'Theresa', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7e/Icon_Head_S_H012.png/70px-Icon_Head_S_H012.png', 'https://arkrecodewiki.miraheze.org/wiki/Theresa'),
  ('char-galornia', 'Galornia', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a3/Icon_Head_S_H034.png/70px-Icon_Head_S_H034.png', 'https://arkrecodewiki.miraheze.org/wiki/Galornia'),
  ('char-dorin', 'Dorin', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ae/Icon_Head_S_H035.png/70px-Icon_Head_S_H035.png', 'https://arkrecodewiki.miraheze.org/wiki/Dorin'),
  ('char-moira', 'Moira', 'Water', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/71/Icon_Head_S_H036.png/70px-Icon_Head_S_H036.png', 'https://arkrecodewiki.miraheze.org/wiki/Moira'),
  ('char-dildri', 'Dildri', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/59/Icon_Head_S_H037.png/70px-Icon_Head_S_H037.png', 'https://arkrecodewiki.miraheze.org/wiki/Dildri'),
  ('char-kothir', 'Kothir', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/aa/Icon_Head_S_H038.png/70px-Icon_Head_S_H038.png', 'https://arkrecodewiki.miraheze.org/wiki/Kothir'),
  ('char-haluti', 'Haluti', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/02/Icon_Head_S_H039.png/70px-Icon_Head_S_H039.png', 'https://arkrecodewiki.miraheze.org/wiki/Haluti'),
  ('char-anheeun', 'Anheeun', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/55/Icon_Head_S_H040.png/70px-Icon_Head_S_H040.png', 'https://arkrecodewiki.miraheze.org/wiki/Anheeun'),
  ('char-maeve', 'Maeve', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8b/Icon_Head_S_H063.png/70px-Icon_Head_S_H063.png', 'https://arkrecodewiki.miraheze.org/wiki/Maeve'),
  ('char-silvina', 'Silvina', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7a/Icon_Head_S_H064.png/70px-Icon_Head_S_H064.png', 'https://arkrecodewiki.miraheze.org/wiki/Silvina'),
  ('char-bonnie', 'Bonnie', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d4/Icon_Head_S_H065.png/70px-Icon_Head_S_H065.png', 'https://arkrecodewiki.miraheze.org/wiki/Bonnie'),
  ('char-tracy', 'Tracy', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8a/Icon_Head_S_H066.png/70px-Icon_Head_S_H066.png', 'https://arkrecodewiki.miraheze.org/wiki/Tracy'),
  ('char-silbal', 'Silbal', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9f/Icon_Head_S_H067.png/70px-Icon_Head_S_H067.png', 'https://arkrecodewiki.miraheze.org/wiki/Silbal'),
  ('char-patea', 'Patea', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a7/Icon_Head_S_H068.png/70px-Icon_Head_S_H068.png', 'https://arkrecodewiki.miraheze.org/wiki/Patea'),
  ('char-olga', 'Olga', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d1/Icon_Head_S_H069.png/70px-Icon_Head_S_H069.png', 'https://arkrecodewiki.miraheze.org/wiki/Olga'),
  ('char-vanessa', 'Vanessa', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2a/Icon_Head_S_H070.png/70px-Icon_Head_S_H070.png', 'https://arkrecodewiki.miraheze.org/wiki/Vanessa'),
  ('char-euphemia', 'Euphemia', 'Water', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/af/Icon_Head_S_H071.png/70px-Icon_Head_S_H071.png', 'https://arkrecodewiki.miraheze.org/wiki/Euphemia'),
  ('char-mikael', 'Mikael', 'Water', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/23/Icon_Head_S_H072.png/70px-Icon_Head_S_H072.png', 'https://arkrecodewiki.miraheze.org/wiki/Mikael'),
  ('char-gerrimore', 'Gerrimore', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/80/Icon_Head_S_H110.png/70px-Icon_Head_S_H110.png', 'https://arkrecodewiki.miraheze.org/wiki/Gerrimore'),
  ('char-darlene', 'Darlene', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/53/Icon_Head_S_H112.png/70px-Icon_Head_S_H112.png', 'https://arkrecodewiki.miraheze.org/wiki/Darlene'),
  ('char-cosma', 'Cosma', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6a/Icon_Head_S_H122.png/70px-Icon_Head_S_H122.png', 'https://arkrecodewiki.miraheze.org/wiki/Cosma'),
  ('char-seaside-noclyn', 'Seaside Noclyn', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d5/Icon_Head_S_H130.png/70px-Icon_Head_S_H130.png', 'https://arkrecodewiki.miraheze.org/wiki/Seaside_Noclyn'),
  ('char-berrica', 'Berrica', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/50/Icon_Head_S_H131.png/70px-Icon_Head_S_H131.png', 'https://arkrecodewiki.miraheze.org/wiki/Berrica'),
  ('char-projekt-melody', 'Projekt Melody', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/8f/Icon_Head_S_H141.png/70px-Icon_Head_S_H141.png', 'https://arkrecodewiki.miraheze.org/wiki/Projekt_Melody'),
  ('char-saika', 'Saika', 'Water', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7c/Icon_Head_S_H143.png/70px-Icon_Head_S_H143.png', 'https://arkrecodewiki.miraheze.org/wiki/Saika'),
  ('char-radiant-vow-rubi', 'Radiant Vow Rubi', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3d/Icon_Head_S_H149.png/70px-Icon_Head_S_H149.png', 'https://arkrecodewiki.miraheze.org/wiki/Radiant_Vow_Rubi'),
  ('char-bunny-girl-erica', 'Bunny Girl Erica', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/aa/Icon_Head_S_H153.png/70px-Icon_Head_S_H153.png', 'https://arkrecodewiki.miraheze.org/wiki/Bunny_Girl_Erica'),
  ('char-urd', 'Urd', 'Water', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/47/Icon_Head_S_H156.png/70px-Icon_Head_S_H156.png', 'https://arkrecodewiki.miraheze.org/wiki/Urd'),
  ('char-swimsuit-specter-janis', 'Swimsuit Specter Janis', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f0/Icon_Head_S_H162.png/70px-Icon_Head_S_H162.png', 'https://arkrecodewiki.miraheze.org/wiki/Swimsuit_Specter_Janis'),
  ('char-redeemer-lucia', 'Redeemer Lucia', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ab/Icon_Head_S_H163.png/70px-Icon_Head_S_H163.png', 'https://arkrecodewiki.miraheze.org/wiki/Redeemer_Lucia'),
  ('char-successor-mikael', 'Successor Mikael', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/aa/Icon_Head_S_H168.png/70px-Icon_Head_S_H168.png', 'https://arkrecodewiki.miraheze.org/wiki/Successor_Mikael'),
  ('char-chrono-agent-aoi', 'Chrono Agent Aoi', 'Water', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/13/Icon_Head_S_H173.png/70px-Icon_Head_S_H173.png', 'https://arkrecodewiki.miraheze.org/wiki/Chrono_Agent_Aoi'),
  ('char-junior-innkeeper-silbal', 'Junior Innkeeper Silbal', 'Water', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9e/Icon_Head_S_H175.png/70px-Icon_Head_S_H175.png', 'https://arkrecodewiki.miraheze.org/wiki/Junior_Innkeeper_Silbal'),
  ('char-chaotic-star-heidi', 'Chaotic Star Heidi', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c8/Icon_Head_S_H178.png/70px-Icon_Head_S_H178.png', 'https://arkrecodewiki.miraheze.org/wiki/Chaotic_Star_Heidi'),
  ('char-supersonic-silvina', 'Supersonic Silvina', 'Water', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1f/Icon_Head_S_H189.png/70px-Icon_Head_S_H189.png', 'https://arkrecodewiki.miraheze.org/wiki/Supersonic_Silvina'),
  ('char-ephemeral-love-darlene', 'Ephemeral Love Darlene', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/de/Icon_Head_S_H192.png/70px-Icon_Head_S_H192.png', 'https://arkrecodewiki.miraheze.org/wiki/Ephemeral_Love_Darlene'),
  ('char-riria', 'Riria', 'Water', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/01/Icon_Head_S_H601.png/70px-Icon_Head_S_H601.png', 'https://arkrecodewiki.miraheze.org/wiki/Riria'),
  ('char-mizuki', 'Mizuki', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2b/Icon_Head_S_H604.png/70px-Icon_Head_S_H604.png', 'https://arkrecodewiki.miraheze.org/wiki/Mizuki'),
  ('char-vernal-hope-ingloroe', 'Vernal Hope Ingloroe', 'Water', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Vernal_Hope_Ingloroe?action=edit&redlink=1'),
  ('char-verdant-mantle-kalici', 'Verdant Mantle Kalici', 'Water', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Verdant_Mantle_Kalici?action=edit&redlink=1'),
  ('char-myobu', 'Myobu', 'Water', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Myobu?action=edit&redlink=1'),
  ('char-icey', 'Icey', 'Water', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0c/Icon_Head_S_H609.png/70px-Icon_Head_S_H609.png', 'https://arkrecodewiki.miraheze.org/wiki/Icey'),
  ('char-aurora', 'Aurora', 'Water', 'Unknown', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/38/Icon_Head_S_H614.png/70px-Icon_Head_S_H614.png', 'https://arkrecodewiki.miraheze.org/wiki/Aurora'),
  ('char-gaeta', 'Gaeta', 'Nature', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/40/Icon_Head_S_H013.png/70px-Icon_Head_S_H013.png', 'https://arkrecodewiki.miraheze.org/wiki/Gaeta'),
  ('char-celeste', 'Celeste', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9d/Icon_Head_S_H014.png/70px-Icon_Head_S_H014.png', 'https://arkrecodewiki.miraheze.org/wiki/Celeste'),
  ('char-dawn', 'Dawn', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a4/Icon_Head_S_H015.png/70px-Icon_Head_S_H015.png', 'https://arkrecodewiki.miraheze.org/wiki/Dawn'),
  ('char-apathy', 'Apathy', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/01/Icon_Head_S_H016.png/70px-Icon_Head_S_H016.png', 'https://arkrecodewiki.miraheze.org/wiki/Apathy'),
  ('char-preema', 'Preema', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e7/Icon_Head_S_H017.png/70px-Icon_Head_S_H017.png', 'https://arkrecodewiki.miraheze.org/wiki/Preema'),
  ('char-odea', 'Odea', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2b/Icon_Head_S_H018.png/70px-Icon_Head_S_H018.png', 'https://arkrecodewiki.miraheze.org/wiki/Odea'),
  ('char-eimi', 'Eimi', 'Nature', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d3/Icon_Head_S_H041.png/70px-Icon_Head_S_H041.png', 'https://arkrecodewiki.miraheze.org/wiki/Eimi'),
  ('char-kalici', 'Kalici', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/14/Icon_Head_S_H042.png/70px-Icon_Head_S_H042.png', 'https://arkrecodewiki.miraheze.org/wiki/Kalici'),
  ('char-bartholo', 'Bartholo', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/19/Icon_Head_S_H043.png/70px-Icon_Head_S_H043.png', 'https://arkrecodewiki.miraheze.org/wiki/Bartholo'),
  ('char-lina', 'Lina', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4e/Icon_Head_S_H044.png/70px-Icon_Head_S_H044.png', 'https://arkrecodewiki.miraheze.org/wiki/Lina'),
  ('char-lottie', 'Lottie', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e3/Icon_Head_S_H045.png/70px-Icon_Head_S_H045.png', 'https://arkrecodewiki.miraheze.org/wiki/Lottie'),
  ('char-louis', 'Louis', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/54/Icon_Head_S_H046.png/70px-Icon_Head_S_H046.png', 'https://arkrecodewiki.miraheze.org/wiki/Louis'),
  ('char-trist', 'Trist', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/1f/Icon_Head_S_H047.png/70px-Icon_Head_S_H047.png', 'https://arkrecodewiki.miraheze.org/wiki/Trist'),
  ('char-clara', 'Clara', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2c/Icon_Head_S_H048.png/70px-Icon_Head_S_H048.png', 'https://arkrecodewiki.miraheze.org/wiki/Clara'),
  ('char-tina', 'Tina', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/03/Icon_Head_S_H082.png/70px-Icon_Head_S_H082.png', 'https://arkrecodewiki.miraheze.org/wiki/Tina'),
  ('char-queenie', 'Queenie', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f2/Icon_Head_S_H083.png/70px-Icon_Head_S_H083.png', 'https://arkrecodewiki.miraheze.org/wiki/Queenie'),
  ('char-taya', 'Taya', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/af/Icon_Head_S_H084.png/70px-Icon_Head_S_H084.png', 'https://arkrecodewiki.miraheze.org/wiki/Taya'),
  ('char-zaphael', 'Zaphael', 'Nature', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/05/Icon_Head_S_H085.png/70px-Icon_Head_S_H085.png', 'https://arkrecodewiki.miraheze.org/wiki/Zaphael'),
  ('char-antiya', 'Antiya', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3a/Icon_Head_S_H086.png/70px-Icon_Head_S_H086.png', 'https://arkrecodewiki.miraheze.org/wiki/Antiya'),
  ('char-yerica', 'Yerica', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2c/Icon_Head_S_H087.png/70px-Icon_Head_S_H087.png', 'https://arkrecodewiki.miraheze.org/wiki/Yerica'),
  ('char-cindy', 'Cindy', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/66/Icon_Head_S_H088.png/70px-Icon_Head_S_H088.png', 'https://arkrecodewiki.miraheze.org/wiki/Cindy'),
  ('char-pamela', 'Pamela', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0a/Icon_Head_S_H089.png/70px-Icon_Head_S_H089.png', 'https://arkrecodewiki.miraheze.org/wiki/Pamela'),
  ('char-delina', 'Delina', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/be/Icon_Head_S_H111.png/70px-Icon_Head_S_H111.png', 'https://arkrecodewiki.miraheze.org/wiki/Delina'),
  ('char-drizella', 'Drizella', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d5/Icon_Head_S_H120.png/70px-Icon_Head_S_H120.png', 'https://arkrecodewiki.miraheze.org/wiki/Drizella'),
  ('char-abyss', 'Abyss', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/65/Icon_Head_S_H129.png/70px-Icon_Head_S_H129.png', 'https://arkrecodewiki.miraheze.org/wiki/Abyss'),
  ('char-nenookaasi', 'Nenookaasi', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7e/Icon_Head_S_H132.png/70px-Icon_Head_S_H132.png', 'https://arkrecodewiki.miraheze.org/wiki/Nenookaasi'),
  ('char-bartoz', 'Bartoz', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/21/Icon_Head_S_H135.png/70px-Icon_Head_S_H135.png', 'https://arkrecodewiki.miraheze.org/wiki/Bartoz'),
  ('char-hongkongdoll', 'HongKongDoll', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/58/Icon_Head_S_H142.png/70px-Icon_Head_S_H142.png', 'https://arkrecodewiki.miraheze.org/wiki/HongKongDoll'),
  ('char-annin-miru', 'Annin Miru', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/96/Icon_Head_S_H144.png/70px-Icon_Head_S_H144.png', 'https://arkrecodewiki.miraheze.org/wiki/Annin_Miru'),
  ('char-shinonome-ft.-fang', 'Shinonome ft. Fang', 'Nature', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a2/Icon_Head_S_H147.png/70px-Icon_Head_S_H147.png', 'https://arkrecodewiki.miraheze.org/wiki/Shinonome_ft._Fang'),
  ('char-summertime-petra', 'Summertime Petra', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6a/Icon_Head_S_H152.png/70px-Icon_Head_S_H152.png', 'https://arkrecodewiki.miraheze.org/wiki/Summertime_Petra'),
  ('char-cheerleader-berrica', 'Cheerleader Berrica', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2c/Icon_Head_S_H174.png/70px-Icon_Head_S_H174.png', 'https://arkrecodewiki.miraheze.org/wiki/Cheerleader_Berrica'),
  ('char-sweetheart-dawn', 'Sweetheart Dawn', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d4/Icon_Head_S_H176.png/70px-Icon_Head_S_H176.png', 'https://arkrecodewiki.miraheze.org/wiki/Sweetheart_Dawn'),
  ('char-combat-mechanic-trist', 'Combat Mechanic Trist', 'Nature', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/82/Icon_Head_S_H179.png/70px-Icon_Head_S_H179.png', 'https://arkrecodewiki.miraheze.org/wiki/Combat_Mechanic_Trist'),
  ('char-midsummer-blossom-carolyn', 'Midsummer Blossom Carolyn', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/44/Icon_Head_S_H187.png/70px-Icon_Head_S_H187.png', 'https://arkrecodewiki.miraheze.org/wiki/Midsummer_Blossom_Carolyn'),
  ('char-summer-breeze-giselle', 'Summer Breeze Giselle', 'Nature', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/be/Icon_Head_S_H193.png/70px-Icon_Head_S_H193.png', 'https://arkrecodewiki.miraheze.org/wiki/Summer_Breeze_Giselle'),
  ('char-kagura', 'Kagura', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a0/Icon_Head_S_H603.png/70px-Icon_Head_S_H603.png', 'https://arkrecodewiki.miraheze.org/wiki/Kagura'),
  ('char-shizuna', 'Shizuna', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e8/Icon_Head_S_H605.png/70px-Icon_Head_S_H605.png', 'https://arkrecodewiki.miraheze.org/wiki/Shizuna'),
  ('char-tiffany', 'Tiffany', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cc/Icon_Head_S_H610.png/70px-Icon_Head_S_H610.png', 'https://arkrecodewiki.miraheze.org/wiki/Tiffany'),
  ('char-sora', 'Sora', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/67/Icon_Head_S_H612.png/70px-Icon_Head_S_H612.png', 'https://arkrecodewiki.miraheze.org/wiki/Sora'),
  ('char-saku', 'Saku', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d1/Icon_Head_S_H613.png/70px-Icon_Head_S_H613.png', 'https://arkrecodewiki.miraheze.org/wiki/Saku'),
  ('char-mandragora', 'Mandragora', 'Nature', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/fb/Icon_Head_S_H157.png/70px-Icon_Head_S_H157.png', 'https://arkrecodewiki.miraheze.org/wiki/Mandragora'),
  ('char-rufina', 'Rufina', 'Nature', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/ec/Icon_Head_S_H158.png/70px-Icon_Head_S_H158.png', 'https://arkrecodewiki.miraheze.org/wiki/Rufina'),
  ('char-tashmetum', 'Tashmetum', 'Nature', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/26/Icon_Head_S_H164.png/70px-Icon_Head_S_H164.png', 'https://arkrecodewiki.miraheze.org/wiki/Tashmetum'),
  ('char-carnival-queen-ermes', 'Carnival Queen Ermes', 'Nature', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Carnival_Queen_Ermes?action=edit&redlink=1'),
  ('char-lawbringer-veritte', 'Lawbringer Veritte', 'Nature', 'Defender', '', 'https://arkrecodewiki.miraheze.org/wiki/Lawbringer_Veritte'),
  ('char-dusty', 'Dusty', 'Nature', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Dusty?action=edit&redlink=1'),
  ('char-joki', 'Joki', 'Nature', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c4/Icon_Head_S_H607.png/70px-Icon_Head_S_H607.png', 'https://arkrecodewiki.miraheze.org/wiki/Joki'),
  ('char-claire', 'Claire', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/8/85/Icon_Head_S_H019.png/70px-Icon_Head_S_H019.png', 'https://arkrecodewiki.miraheze.org/wiki/Claire'),
  ('char-bernice', 'Bernice', 'Light', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/14/Icon_Head_S_H020.png/70px-Icon_Head_S_H020.png', 'https://arkrecodewiki.miraheze.org/wiki/Bernice'),
  ('char-clone-janis', 'Clone Janis', 'Light', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/ed/Icon_Head_S_H021.png/70px-Icon_Head_S_H021.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Janis'),
  ('char-jocelyn', 'Jocelyn', 'Light', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/02/Icon_Head_S_H022.png/70px-Icon_Head_S_H022.png', 'https://arkrecodewiki.miraheze.org/wiki/Jocelyn'),
  ('char-ermes', 'Ermes', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2f/Icon_Head_S_H049.png/70px-Icon_Head_S_H049.png', 'https://arkrecodewiki.miraheze.org/wiki/Ermes'),
  ('char-clone-carolyn', 'Clone Carolyn', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d9/Icon_Head_S_H050.png/70px-Icon_Head_S_H050.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Carolyn'),
  ('char-clone-bartholo', 'Clone Bartholo', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c3/Icon_Head_S_H051.png/70px-Icon_Head_S_H051.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Bartholo'),
  ('char-clone-giselle', 'Clone Giselle', 'Light', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d4/Icon_Head_S_H052.png/70px-Icon_Head_S_H052.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Giselle'),
  ('char-clone-matilda', 'Clone Matilda', 'Light', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c0/Icon_Head_S_H053.png/70px-Icon_Head_S_H053.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Matilda'),
  ('char-clone-clara', 'Clone Clara', 'Light', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/29/Icon_Head_S_H054.png/70px-Icon_Head_S_H054.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Clara'),
  ('char-marsha', 'Marsha', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/70/Icon_Head_S_H090.png/70px-Icon_Head_S_H090.png', 'https://arkrecodewiki.miraheze.org/wiki/Marsha'),
  ('char-petit', 'Petit', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cc/Icon_Head_S_H091.png/70px-Icon_Head_S_H091.png', 'https://arkrecodewiki.miraheze.org/wiki/Petit'),
  ('char-financier', 'Financier', 'Light', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f2/Icon_Head_S_H092.png/70px-Icon_Head_S_H092.png', 'https://arkrecodewiki.miraheze.org/wiki/Financier'),
  ('char-katilda', 'Katilda', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/30/Icon_Head_S_H093.png/70px-Icon_Head_S_H093.png', 'https://arkrecodewiki.miraheze.org/wiki/Katilda'),
  ('char-pantasia', 'Pantasia', 'Light', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/66/Icon_Head_S_H094.png/70px-Icon_Head_S_H094.png', 'https://arkrecodewiki.miraheze.org/wiki/Pantasia'),
  ('char-hinorie', 'Hinorie', 'Light', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/13/Icon_Head_S_H095.png/70px-Icon_Head_S_H095.png', 'https://arkrecodewiki.miraheze.org/wiki/Hinorie'),
  ('char-petra', 'Petra', 'Light', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cb/Icon_Head_S_H096.png/70px-Icon_Head_S_H096.png', 'https://arkrecodewiki.miraheze.org/wiki/Petra'),
  ('char-janice', 'Janice', 'Light', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f4/Icon_Head_S_H097.png/70px-Icon_Head_S_H097.png', 'https://arkrecodewiki.miraheze.org/wiki/Janice'),
  ('char-laiisma', 'Laiisma', 'Light', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/04/Icon_Head_S_H108.png/70px-Icon_Head_S_H108.png', 'https://arkrecodewiki.miraheze.org/wiki/Laiisma'),
  ('char-olive', 'Olive', 'Light', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5c/Icon_Head_S_H114.png/70px-Icon_Head_S_H114.png', 'https://arkrecodewiki.miraheze.org/wiki/Olive'),
  ('char-guardian-ariel', 'Guardian Ariel', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/76/Icon_Head_S_H116.png/70px-Icon_Head_S_H116.png', 'https://arkrecodewiki.miraheze.org/wiki/Guardian_Ariel'),
  ('char-darlene-the-radiant', 'Darlene the Radiant', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/9b/Icon_Head_S_H125.png/70px-Icon_Head_S_H125.png', 'https://arkrecodewiki.miraheze.org/wiki/Darlene_the_Radiant'),
  ('char-naksha', 'Naksha', 'Light', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/18/Icon_Head_S_H127.png/70px-Icon_Head_S_H127.png', 'https://arkrecodewiki.miraheze.org/wiki/Naksha'),
  ('char-noah', 'Noah', 'Light', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/fd/Icon_Head_S_H133.png/70px-Icon_Head_S_H133.png', 'https://arkrecodewiki.miraheze.org/wiki/Noah'),
  ('char-amamiya-sakuya', 'Amamiya Sakuya', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2f/Icon_Head_S_H137.png/70px-Icon_Head_S_H137.png', 'https://arkrecodewiki.miraheze.org/wiki/Amamiya_Sakuya'),
  ('char-belle', 'Belle', 'Light', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c8/Icon_Head_S_H138.png/70px-Icon_Head_S_H138.png', 'https://arkrecodewiki.miraheze.org/wiki/Belle'),
  ('char-radiant-vow-ith', 'Radiant Vow Ith', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/69/Icon_Head_S_H150.png/70px-Icon_Head_S_H150.png', 'https://arkrecodewiki.miraheze.org/wiki/Radiant_Vow_Ith'),
  ('char-chloe', 'Chloe', 'Light', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7a/Icon_Head_S_H160.png/70px-Icon_Head_S_H160.png', 'https://arkrecodewiki.miraheze.org/wiki/Chloe'),
  ('char-sweet-dreams-anheeun', 'Sweet Dreams Anheeun', 'Light', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/63/Icon_Head_S_H170.png/70px-Icon_Head_S_H170.png', 'https://arkrecodewiki.miraheze.org/wiki/Sweet_Dreams_Anheeun'),
  ('char-resolute-lana', 'Resolute Lana', 'Light', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/66/Icon_Head_S_H181.png/70px-Icon_Head_S_H181.png', 'https://arkrecodewiki.miraheze.org/wiki/Resolute_Lana'),
  ('char-mead', 'Mead', 'Light', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/ff/Icon_Head_S_H183.png/70px-Icon_Head_S_H183.png', 'https://arkrecodewiki.miraheze.org/wiki/Mead'),
  ('char-mirach', 'Mirach', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b4/Icon_Head_S_H190.png/70px-Icon_Head_S_H190.png', 'https://arkrecodewiki.miraheze.org/wiki/Mirach'),
  ('char-radiant-vow-teddy-ith', 'Radiant Vow Teddy Ith', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5c/Icon_Head_S_H810.png/70px-Icon_Head_S_H810.png', 'https://arkrecodewiki.miraheze.org/wiki/Radiant_Vow_Teddy_Ith'),
  ('char-gabriel', 'Gabriel', 'Light', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5d/Icon_Head_S_H154.png/70px-Icon_Head_S_H154.png', 'https://arkrecodewiki.miraheze.org/wiki/Gabriel'),
  ('char-reborn-ith', 'Reborn Ith', 'Light', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6f/Icon_Head_S_H161.png/70px-Icon_Head_S_H161.png', 'https://arkrecodewiki.miraheze.org/wiki/Reborn_Ith'),
  ('char-fiery-heart-rubi', 'Fiery Heart Rubi', 'Light', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6c/Icon_Head_S_H196.png/70px-Icon_Head_S_H196.png', 'https://arkrecodewiki.miraheze.org/wiki/Fiery_Heart_Rubi'),
  ('char-hope', 'Hope', 'Light', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Hope?action=edit&redlink=1'),
  ('char-divergent-opaeni', 'Divergent Opaeni', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e2/Icon_Head_S_H023.png/70px-Icon_Head_S_H023.png', 'https://arkrecodewiki.miraheze.org/wiki/Divergent_Opaeni'),
  ('char-divergent-apathy', 'Divergent Apathy', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/57/Icon_Head_S_H024.png/70px-Icon_Head_S_H024.png', 'https://arkrecodewiki.miraheze.org/wiki/Divergent_Apathy'),
  ('char-lucima', 'Lucima', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ac/Icon_Head_S_H025.png/70px-Icon_Head_S_H025.png', 'https://arkrecodewiki.miraheze.org/wiki/Lucima'),
  ('char-divergent-apostle', 'Divergent Apostle', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/04/Icon_Head_S_H055.png/70px-Icon_Head_S_H055.png', 'https://arkrecodewiki.miraheze.org/wiki/Divergent_Apostle'),
  ('char-clone-kalici', 'Clone Kalici', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d5/Icon_Head_S_H056.png/70px-Icon_Head_S_H056.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Kalici'),
  ('char-vengeful-kothir', 'Vengeful Kothir', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4c/Icon_Head_S_H057.png/70px-Icon_Head_S_H057.png', 'https://arkrecodewiki.miraheze.org/wiki/Vengeful_Kothir'),
  ('char-vengeful-louis', 'Vengeful Louis', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/39/Icon_Head_S_H058.png/70px-Icon_Head_S_H058.png', 'https://arkrecodewiki.miraheze.org/wiki/Vengeful_Louis'),
  ('char-clone-dildri', 'Clone Dildri', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/04/Icon_Head_S_H059.png/70px-Icon_Head_S_H059.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Dildri'),
  ('char-apostle', 'Apostle', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3a/Icon_Head_S_H060.png/70px-Icon_Head_S_H060.png', 'https://arkrecodewiki.miraheze.org/wiki/Apostle'),
  ('char-berserk-galornia', 'Berserk Galornia', 'Dark', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/1/19/Icon_Head_S_H061.png/70px-Icon_Head_S_H061.png', 'https://arkrecodewiki.miraheze.org/wiki/Berserk_Galornia'),
  ('char-clone-joyce', 'Clone Joyce', 'Dark', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/2d/Icon_Head_S_H062.png/70px-Icon_Head_S_H062.png', 'https://arkrecodewiki.miraheze.org/wiki/Clone_Joyce'),
  ('char-neva', 'Neva', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/0f/Icon_Head_S_H098.png/70px-Icon_Head_S_H098.png', 'https://arkrecodewiki.miraheze.org/wiki/Neva'),
  ('char-layla', 'Layla', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/5/58/Icon_Head_S_H099.png/70px-Icon_Head_S_H099.png', 'https://arkrecodewiki.miraheze.org/wiki/Layla'),
  ('char-taryn', 'Taryn', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/0/05/Icon_Head_S_H100.png/70px-Icon_Head_S_H100.png', 'https://arkrecodewiki.miraheze.org/wiki/Taryn'),
  ('char-veritte', 'Veritte', 'Dark', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f2/Icon_Head_S_H101.png/70px-Icon_Head_S_H101.png', 'https://arkrecodewiki.miraheze.org/wiki/Veritte'),
  ('char-mulier', 'Mulier', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e2/Icon_Head_S_H102.png/70px-Icon_Head_S_H102.png', 'https://arkrecodewiki.miraheze.org/wiki/Mulier'),
  ('char-yibee', 'Yibee', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b6/Icon_Head_S_H103.png/70px-Icon_Head_S_H103.png', 'https://arkrecodewiki.miraheze.org/wiki/Yibee'),
  ('char-haleth', 'Haleth', 'Dark', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6e/Icon_Head_S_H104.png/70px-Icon_Head_S_H104.png', 'https://arkrecodewiki.miraheze.org/wiki/Haleth'),
  ('char-pennecus', 'Pennecus', 'Dark', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e4/Icon_Head_S_H105.png/70px-Icon_Head_S_H105.png', 'https://arkrecodewiki.miraheze.org/wiki/Pennecus'),
  ('char-felicia', 'Felicia', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7d/Icon_Head_S_H113.png/70px-Icon_Head_S_H113.png', 'https://arkrecodewiki.miraheze.org/wiki/Felicia'),
  ('char-shani-in-despair', 'Shani in Despair', 'Dark', 'Defender', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d9/Icon_Head_S_H115.png/70px-Icon_Head_S_H115.png', 'https://arkrecodewiki.miraheze.org/wiki/Shani_in_Despair'),
  ('char-aubrynn', 'Aubrynn', 'Dark', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e5/Icon_Head_S_H124.png/70px-Icon_Head_S_H124.png', 'https://arkrecodewiki.miraheze.org/wiki/Aubrynn'),
  ('char-gail', 'Gail', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/b/be/Icon_Head_S_H126.png/70px-Icon_Head_S_H126.png', 'https://arkrecodewiki.miraheze.org/wiki/Gail'),
  ('char-eva', 'Eva', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/4a/Icon_Head_S_H128.png/70px-Icon_Head_S_H128.png', 'https://arkrecodewiki.miraheze.org/wiki/Eva'),
  ('char-obsidian', 'Obsidian', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/af/Icon_Head_S_H134.png/70px-Icon_Head_S_H134.png', 'https://arkrecodewiki.miraheze.org/wiki/Obsidian'),
  ('char-chouko', 'Chouko', 'Dark', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/27/Icon_Head_S_H140.png/70px-Icon_Head_S_H140.png', 'https://arkrecodewiki.miraheze.org/wiki/Chouko'),
  ('char-spider-lily-julia', 'Spider Lily Julia', 'Dark', 'Vanguard', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/49/Icon_Head_S_H165.png/70px-Icon_Head_S_H165.png', 'https://arkrecodewiki.miraheze.org/wiki/Spider_Lily_Julia'),
  ('char-shien', 'Shien', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f5/Icon_Head_S_H166.png/70px-Icon_Head_S_H166.png', 'https://arkrecodewiki.miraheze.org/wiki/Shien'),
  ('char-gagarin', 'Gagarin', 'Dark', 'Warrior', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/4/41/Icon_Head_S_H171.png/70px-Icon_Head_S_H171.png', 'https://arkrecodewiki.miraheze.org/wiki/Gagarin'),
  ('char-mitsuki', 'Mitsuki', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7e/Icon_Head_S_H182.png/70px-Icon_Head_S_H182.png', 'https://arkrecodewiki.miraheze.org/wiki/Mitsuki'),
  ('char-yuri', 'Yuri', 'Dark', 'Sniper', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/2/21/Icon_Head_S_H184.png/70px-Icon_Head_S_H184.png', 'https://arkrecodewiki.miraheze.org/wiki/Yuri'),
  ('char-luciphael', 'Luciphael', 'Dark', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/9/98/Icon_Head_S_H185.png/70px-Icon_Head_S_H185.png', 'https://arkrecodewiki.miraheze.org/wiki/Luciphael'),
  ('char-little-devil-lottie', 'Little Devil Lottie', 'Dark', 'Medic', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a5/Icon_Head_S_H186.png/70px-Icon_Head_S_H186.png', 'https://arkrecodewiki.miraheze.org/wiki/Little_Devil_Lottie'),
  ('char-ramiel', 'Ramiel', 'Dark', 'Caster', 'https://static.wikitide.net/arkrecodewikiwiki/thumb/c/cd/Icon_Head_S_H155.png/70px-Icon_Head_S_H155.png', 'https://arkrecodewiki.miraheze.org/wiki/Ramiel'),
  ('char-noir', 'Noir', 'Dark', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Noir?action=edit&redlink=1'),
  ('char-guardian-angel-euphemia', 'Guardian Angel Euphemia', 'Dark', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Guardian_Angel_Euphemia?action=edit&redlink=1'),
  ('char-anesidora', 'Anesidora', 'Dark', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Anesidora?action=edit&redlink=1'),
  ('char-andromeda', 'Andromeda', 'Dark', 'Unknown', '', 'https://arkrecodewiki.miraheze.org/wiki/Andromeda?action=edit&redlink=1')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  element = EXCLUDED.element,
  role = EXCLUDED.role,
  avatar_url = EXCLUDED.avatar_url,
  detail_url = EXCLUDED.detail_url;

-- ==============================================================================
-- 11. BẢNG MASTER_TAGS (TAG CHIẾN THUẬT QUẢN TRỊ)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.master_tags (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'amber',
  sort_order INT NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.master_tags (id, label, color, sort_order, is_active)
VALUES
  ('burn', 'Thiêu Đốt', 'rose', 10, true),
  ('stun', 'Khống Chế', 'amber', 20, true),
  ('sustain', 'Hồi Phục', 'emerald', 30, true),
  ('defense-break', 'Giảm Giáp', 'purple', 40, true),
  ('speed', 'Tốc Độ', 'sky', 50, true),
  ('burst', 'Dồn Sát Thương', 'orange', 60, true)
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  color = EXCLUDED.color,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;



-- ==============================================================================
-- 12. CỘT PENALTY_POINTS TRONG BẢNG PROFILES (ĐIỂM PHẠT SPAM CỦA TÁC GIẢ)
-- ==============================================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS penalty_points INT DEFAULT 0;


-- ==============================================================================
-- 13. BỔ SUNG CỘT NAME_VI CHO MASTER_BONDS & BẢNG CHARACTER_TELEMETRY
-- ==============================================================================
ALTER TABLE public.master_bonds ADD COLUMN IF NOT EXISTS name_vi TEXT;

CREATE TABLE IF NOT EXISTS public.character_telemetry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_name TEXT NOT NULL,
  character_id TEXT,
  speed NUMERIC NOT NULL,
  bond_id TEXT,
  hp TEXT,
  has_immunity BOOLEAN DEFAULT false,
  contributor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  source TEXT DEFAULT 'gvg_calc',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.character_telemetry ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép đọc công khai character_telemetry" ON public.character_telemetry;
CREATE POLICY "Cho phép đọc công khai character_telemetry" ON public.character_telemetry FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Cho phép insert character_telemetry" ON public.character_telemetry;
CREATE POLICY "Cho phép insert character_telemetry" ON public.character_telemetry FOR INSERT TO anon, authenticated WITH CHECK (true);

-- =========================================================================
-- 14. PHASE 4.12: CUSTOM AVATAR UPLOAD & BẢNG XẾP HẠNG X10 ĐIỂM THƯỞNG
-- =========================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS custom_avatar_url TEXT;

DROP VIEW IF EXISTS public.contributor_leaderboard;

CREATE VIEW public.contributor_leaderboard AS
SELECT
  p.id,
  p.display_name,
  p.avatar_url,
  p.custom_avatar_url,
  p.player_id,
  p.ingame_name,
  p.guild_name,
  p.bio,
  p.custom_title,
  COALESCE(p.penalty_points, 0)::integer AS penalty_points,
  COUNT(c.id)::integer AS total_counters,
  COALESCE(SUM(c.votes), 0)::integer AS total_upvotes,
  GREATEST(
    0,
    (COUNT(c.id)::integer * 20)
    + (COALESCE(SUM(c.votes), 0)::integer * 100)
    - COALESCE(p.penalty_points, 0)::integer
  )::integer AS total_points
FROM public.profiles p
LEFT JOIN public.counters c ON c.author_id = p.id
GROUP BY
  p.id,
  p.display_name,
  p.avatar_url,
  p.custom_avatar_url,
  p.player_id,
  p.ingame_name,
  p.guild_name,
  p.bio,
  p.custom_title,
  p.penalty_points
ORDER BY total_points DESC, total_upvotes DESC, total_counters DESC;

GRANT SELECT ON public.contributor_leaderboard TO anon, authenticated;


-- =========================================================================
-- 15. PHASE 4.13: THƯỞNG ĐIỂM & VINH DANH MẠNH THƯỜNG QUÂN (+50Đ / 1.000Đ)
-- =========================================================================

DROP VIEW IF EXISTS public.contributor_leaderboard;

CREATE VIEW public.contributor_leaderboard AS
WITH counter_stats AS (
  SELECT
    author_id,
    COUNT(id)::integer AS total_counters,
    COALESCE(SUM(votes), 0)::integer AS total_upvotes
  FROM public.counters
  WHERE author_id IS NOT NULL
  GROUP BY author_id
),
donation_stats AS (
  SELECT
    user_id,
    COALESCE(SUM(amount), 0)::bigint AS total_donated
  FROM public.donations
  WHERE is_verified = true AND user_id IS NOT NULL
  GROUP BY user_id
)
SELECT
  p.id,
  p.display_name,
  p.avatar_url,
  p.custom_avatar_url,
  p.player_id,
  p.ingame_name,
  p.guild_name,
  p.bio,
  p.custom_title,
  COALESCE(p.penalty_points, 0)::integer AS penalty_points,
  COALESCE(ds.total_donated, 0)::bigint AS total_donated,
  COALESCE(cs.total_counters, 0)::integer AS total_counters,
  COALESCE(cs.total_upvotes, 0)::integer AS total_upvotes,
  GREATEST(
    0,
    (COALESCE(cs.total_counters, 0)::integer * 20)
    + (COALESCE(cs.total_upvotes, 0)::integer * 100)
    + (FLOOR(COALESCE(ds.total_donated, 0)::numeric / 1000)::integer * 50)
    - COALESCE(p.penalty_points, 0)::integer
  )::integer AS total_points
FROM public.profiles p
LEFT JOIN counter_stats cs ON cs.author_id = p.id
LEFT JOIN donation_stats ds ON ds.user_id = p.id
WHERE COALESCE(cs.total_counters, 0) > 0 OR COALESCE(ds.total_donated, 0) > 0
ORDER BY total_points DESC, total_upvotes DESC, total_counters DESC;

GRANT SELECT ON public.contributor_leaderboard TO anon, authenticated;

-- Chính sách cho phép Admin cập nhật user_id & is_verified trên bảng public.donations
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin cap nhat donations" ON public.donations;
CREATE POLICY "Admin cap nhat donations"
  ON public.donations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
