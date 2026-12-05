-- Thiên Đường Câu Cá · Hồ Thanh Bình — Hệ Thống Xếp Hạng Xã Hội, Xem Hồ Sơ, Kết Bạn & Thả Tim
-- Chạy SAU schema.sql, fishing.sql, titles.sql, characters.sql qua `npm run db:apply`.
-- Idempotent 100%, chỉ chiếu dữ liệu công khai an toàn (tuyệt đối không lộ email hay raw save).

-- ================================================================ BẢNG XÃ HỘI

create table if not exists public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status       text not null check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
alter table public.friendships add column if not exists status     text not null default 'pending';
alter table public.friendships add column if not exists created_at timestamptz not null default now();
alter table public.friendships add column if not exists updated_at timestamptz not null default now();

create unique index if not exists friendships_pair_unique
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_requester_idx on public.friendships (requester_id, status);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id, status);

create table if not exists public.angler_likes (
  liker_id   uuid not null references auth.users (id) on delete cascade,
  target_id  uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (liker_id, target_id),
  check (liker_id <> target_id)
);
create index if not exists angler_likes_target_idx on public.angler_likes (target_id);

-- ================================================================ HÀM PHỤ (không lộ qua /rpc)

create or replace function public.nt_safe_cosmetics(p_cos jsonb)
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object(
    'hat',    case when jsonb_typeof(p_cos -> 'hat')    = 'string' then to_jsonb(p_cos ->> 'hat')    else 'null'::jsonb end,
    'top',    case when jsonb_typeof(p_cos -> 'top')    = 'string' then to_jsonb(p_cos ->> 'top')    else 'null'::jsonb end,
    'bottom', case when jsonb_typeof(p_cos -> 'bottom') = 'string' then to_jsonb(p_cos ->> 'bottom') else 'null'::jsonb end,
    'shoes',  case when jsonb_typeof(p_cos -> 'shoes')  = 'string' then to_jsonb(p_cos ->> 'shoes')  else 'null'::jsonb end,
    'back',   case when jsonb_typeof(p_cos -> 'back')   = 'string' then to_jsonb(p_cos ->> 'back')   else 'null'::jsonb end,
    'face',   case when jsonb_typeof(p_cos -> 'face')   = 'string' then to_jsonb(p_cos ->> 'face')   else 'null'::jsonb end,
    'neck',   case when jsonb_typeof(p_cos -> 'neck')   = 'string' then to_jsonb(p_cos ->> 'neck')   else 'null'::jsonb end,
    'ear',    case when jsonb_typeof(p_cos -> 'ear')    = 'string' then to_jsonb(p_cos ->> 'ear')    else 'null'::jsonb end,
    'wings',  case when jsonb_typeof(p_cos -> 'wings')  = 'string' then to_jsonb(p_cos ->> 'wings')  else 'null'::jsonb end,
    'pet',    case when jsonb_typeof(p_cos -> 'pet')    = 'string' then to_jsonb(p_cos ->> 'pet')    else 'null'::jsonb end
  )
$$;

create or replace function public.nt_safe_chibi_id(p_app jsonb, p_profile jsonb, p_gender text)
returns text language sql immutable set search_path = ''
as $$
  select coalesce(
    nullif(p_app ->> 'chibiId', ''),
    nullif(p_profile ->> 'chibiId', ''),
    case when p_gender = 'f' then 'f_lotus' else 'm_angler' end
  )
$$;

create or replace function public.nt_safe_appearance(p_app jsonb, p_profile jsonb, p_gender text)
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object(
    'chibiId',   public.nt_safe_chibi_id(p_app, p_profile, p_gender),
    'hair',      coalesce(case when jsonb_typeof(p_app -> 'hair')  = 'number' then (p_app ->> 'hair')::int  end,
                          case when jsonb_typeof(p_profile -> 'hair')  = 'number' then (p_profile ->> 'hair')::int  end, 0),
    'hairStyle', coalesce(nullif(p_app ->> 'hairStyle', ''), nullif(p_profile ->> 'hairStyle', ''), 'short'),
    'skin',      coalesce(case when jsonb_typeof(p_app -> 'skin')  = 'number' then (p_app ->> 'skin')::int  end,
                          case when jsonb_typeof(p_profile -> 'skin')  = 'number' then (p_profile ->> 'skin')::int  end, 1),
    'eyes',      coalesce(case when jsonb_typeof(p_app -> 'eyes')  = 'number' then (p_app ->> 'eyes')::int  end,
                          case when jsonb_typeof(p_profile -> 'eyes')  = 'number' then (p_profile ->> 'eyes')::int  end, 0),
    'eyeStyle',  coalesce(nullif(p_app ->> 'eyeStyle', ''), nullif(p_profile ->> 'eyeStyle', ''), 'sparkle'),
    'cloth',     coalesce(case when jsonb_typeof(p_app -> 'cloth') = 'number' then (p_app ->> 'cloth')::int end,
                          case when jsonb_typeof(p_profile -> 'cloth') = 'number' then (p_profile ->> 'cloth')::int end, 0)
  )
$$;

create or replace function public.nt_friend_status(p_me uuid, p_other uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when p_me is null or p_other is null then 'none'
    when p_me = p_other then 'self'
    else coalesce((
      select case
        when f.status = 'accepted' then 'accepted'
        when f.requester_id = p_me then 'pending_sent'
        else 'pending_received'
      end
      from public.friendships f
      where least(f.requester_id, f.addressee_id) = least(p_me, p_other)
        and greatest(f.requester_id, f.addressee_id) = greatest(p_me, p_other)
      limit 1
    ), 'none')
  end
$$;

create or replace function public.nt_species_count(p_save jsonb)
returns int language sql immutable set search_path = ''
as $$
  select case
    when p_save is not null and jsonb_typeof(p_save -> 'fishing' -> 'best') = 'object'
    then public.nt_jsonb_key_count(p_save -> 'fishing' -> 'best')
    else 0
  end
$$;

create or replace function public.nt_aquarium_count(p_save jsonb)
returns int language sql immutable set search_path = ''
as $$
  select case
    when p_save is not null and jsonb_typeof(p_save -> 'aquariumMuseum' -> 'tanks') = 'object'
    then coalesce((
      select sum(case when jsonb_typeof(e.value) = 'array' then jsonb_array_length(e.value) else 0 end)::int
      from jsonb_each(p_save -> 'aquariumMuseum' -> 'tanks') e
    ), 0)
    else 0
  end
$$;

create or replace function public.nt_rare_score(p_save jsonb)
returns int language sql immutable set search_path = ''
as $$
  select case
    when p_save is null or jsonb_typeof(p_save) <> 'object' then 0
    else (
      coalesce((
        select sum(
          case when m ->> 'rarity' = 'mythic' then 600
               when m ->> 'rarity' = 'legendary' then 180
               when m ->> 'rarity' = 'epic' then 60
               else 0 end
          + case when nullif(m ->> 'mutation', '') is not null then 250 else 0 end
        )::int
        from (
          select value as m
          from jsonb_array_elements(
            case when jsonb_typeof(p_save -> 'memories') = 'array' then p_save -> 'memories' else '[]'::jsonb end
          )
          limit 60
        ) mem_sub
      ), 0)
      + coalesce((
        select sum(
          case when (c.value ->> 'king') = 'true' then 200 else 0 end
          + case when (c.value ->> 'mini') = 'true' then 80 else 0 end
        )::int
        from (
          select value
          from jsonb_each(
            case when jsonb_typeof(p_save -> 'fishCrowns') = 'object' then p_save -> 'fishCrowns' else '{}'::jsonb end
          )
          limit 200
        ) c
      ), 0)
      + coalesce((
        select sum(
          case when f ->> 'rarity' = 'mythic' then 500
               when f ->> 'rarity' = 'legendary' then 150
               when f ->> 'rarity' = 'epic' then 40
               else 0 end
          + case when nullif(f ->> 'mutation', '') is not null then 200 else 0 end
        )::int
        from (
          select value as f
          from jsonb_array_elements(
            case when jsonb_typeof(p_save -> 'fishing' -> 'fishBag') = 'array' then p_save -> 'fishing' -> 'fishBag' else '[]'::jsonb end
          )
          limit 200
        ) bag_sub
      ), 0)
    )
  end
$$;

create or replace function public.nt_safe_pinned_moments(p_save jsonb)
returns jsonb language sql immutable set search_path = ''
as $$
  select coalesce((
    select jsonb_agg(m_obj)
    from (
      select jsonb_build_object(
        'id',        coalesce(nullif(m ->> 'id', ''), 'mom'),
        'kind',      coalesce(nullif(m ->> 'kind', ''), 'record'),
        'title',     left(coalesce(m ->> 'title', ''), 80),
        'caption',   left(coalesce(m ->> 'caption', ''), 140),
        'fishId',    nullif(m ->> 'fishId', ''),
        'fishName',  nullif(m ->> 'fishName', ''),
        'fishEmoji', nullif(m ->> 'fishEmoji', ''),
        'rarity',    nullif(m ->> 'rarity', ''),
        'mutation',  nullif(m ->> 'mutation', ''),
        'cm',        case when jsonb_typeof(m -> 'cm') = 'number' then (m ->> 'cm')::numeric end,
        'kg',        case when jsonb_typeof(m -> 'kg') = 'number' then (m ->> 'kg')::numeric end,
        'zoneName',  nullif(m ->> 'zoneName', ''),
        'mapName',   nullif(m ->> 'mapName', ''),
        'createdAt', case when jsonb_typeof(m -> 'createdAt') = 'number' then (m ->> 'createdAt')::bigint else 0 end,
        'pinned',    coalesce((m ->> 'pinned')::boolean, false),
        'chibiId',   nullif(m ->> 'chibiId', '')
      ) as m_obj
      from jsonb_array_elements(
        case when p_save is not null and jsonb_typeof(p_save -> 'memories') = 'array' then p_save -> 'memories' else '[]'::jsonb end
      ) m
      where jsonb_typeof(m) = 'object'
      order by coalesce((m ->> 'pinned')::boolean, false) desc,
               case when jsonb_typeof(m -> 'createdAt') = 'number' then (m ->> 'createdAt')::bigint else 0 end desc
      limit 3
    ) sub
  ), '[]'::jsonb)
$$;

-- ================================================================ RPC XÃ HỘI (SECURITY DEFINER)

create or replace function public.get_leaderboard_rich(
  p_board text default 'points',
  p_week  text default null,
  p_limit int  default 50
)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  wk  text := coalesce(nullif(trim(p_week), ''), public.nt_week_key(now()));
  lim int  := least(100, greatest(1, coalesce(p_limit, 50)));
  brd text := case when p_board in ('points', 'biggest', 'rare', 'species', 'level') then p_board else 'points' end;
begin
  return coalesce((
    with active_chars as (
      select distinct on (c.user_id)
        c.user_id, c.name, c.gender, c.appearance, c.cosmetics,
        c.rod_id, c.reel_id, c.bobber_id, c.level, c.fish_count, c.biggest_cm, c.updated_at
      from public.characters c
      order by c.user_id, c.is_active desc, c.updated_at desc
    ),
    likes_agg as (
      select l.target_id as user_id, count(*)::int as likes_count,
             bool_or(l.liker_id = uid) as is_liked_by_me
      from public.angler_likes l
      group by l.target_id
    ),
    base as (
      select
        c.user_id,
        c.name,
        case when c.gender = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(c.appearance, s.data -> 'profile', c.gender) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(c.cosmetics, '{}'::jsonb), s.data -> 'cosmetics', '{}'::jsonb)) as cosmetics,
        coalesce(nullif(c.rod_id, ''), nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo') as rod_id,
        nullif(
          (s.data -> 'rodEnchants') ->> coalesce(nullif(c.rod_id, ''), nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo'),
          ''
        ) as rod_enchant,
        coalesce(nullif(c.reel_id, ''), nullif(s.data #>> '{fishingGear,reel}', ''), 'reel_wood') as reel_id,
        coalesce(nullif(c.bobber_id, ''), nullif(s.data #>> '{fishingGear,bobber}', ''), 'bobber_classic') as bobber_id,
        greatest(
          1,
          coalesce(c.level, 1),
          coalesce(p.level, 1),
          case when jsonb_typeof(s.data -> 'player' -> 'level') = 'number' then (s.data #>> '{player,level}')::int else 1 end
        ) as level,
        coalesce(p.active_title, nullif(s.data #>> '{titles,active}', '')) as active_title,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then (s.data #>> '{stats,fish}')::int else 0 end
        ) as fish_count,
        public.nt_species_count(s.data) as species_count,
        greatest(
          coalesce(c.biggest_cm, 0),
          case when jsonb_typeof(s.data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
               then (s.data #>> '{fishing,biggest,cm}')::numeric else 0 end,
          case when jsonb_typeof(ws.scores -> 'fish_big') = 'number'
               then (ws.scores ->> 'fish_big')::numeric else 0 end
        ) as biggest_cm,
        nullif(s.data #>> '{fishing,biggest,id}', '') as biggest_fish,
        greatest(
          case when jsonb_typeof(ws.scores -> 'fish') = 'number' then floor((ws.scores ->> 'fish')::numeric)::int else 0 end,
          case when (s.data #>> '{fishing,week,key}') = wk
                    and jsonb_typeof(s.data -> 'fishing' -> 'week' -> 'points') = 'number'
               then floor((s.data #>> '{fishing,week,points}')::numeric)::int else 0 end
        ) as week_points,
        public.nt_rare_score(s.data) as rare_score,
        coalesce(la.likes_count, 0) as likes_count,
        coalesce(la.is_liked_by_me, false) as is_liked_by_me,
        public.nt_friend_status(uid, c.user_id) as friend_status,
        greatest(c.updated_at, coalesce(s.updated_at, c.updated_at)) as updated_at
      from active_chars c
      left join public.saves s on s.user_id = c.user_id
      left join public.players p on p.user_id = c.user_id
      left join public.weekly_scores ws on ws.user_id = c.user_id and ws.week_key = wk
      left join likes_agg la on la.user_id = c.user_id
    ),
    scored as (
      select
        b.*,
        case brd
          when 'points'  then b.week_points::numeric
          when 'biggest' then b.biggest_cm::numeric
          when 'rare'    then b.rare_score::numeric
          when 'species' then b.species_count::numeric
          when 'level'   then b.level::numeric
          else b.week_points::numeric
        end as score
      from base b
    )
    select jsonb_agg(to_jsonb(r) order by r.score desc, r.week_points desc, r.biggest_cm desc, r.level desc, r.user_id)
    from (
      select * from scored
      order by score desc, week_points desc, biggest_cm desc, level desc, user_id
      limit lim
    ) r
  ), '[]'::jsonb);
end $$;

create or replace function public.get_public_angler_profile(p_target_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid        uuid := public.nt_uid();
  wk         text := public.nt_week_key(now());
  c          public.characters;
  s_data     jsonb;
  p_row      public.players;
  ws_scores  jsonb;
  v_gender   text;
  v_rod      text;
  v_big_id   text;
  v_big_name text;
  v_titles   jsonb;
  v_likes    int := 0;
  v_liked    boolean := false;
begin
  if p_target_id is null then
    return null;
  end if;

  select * into c
  from public.characters ch
  where ch.user_id = p_target_id
  order by ch.is_active desc, ch.updated_at desc
  limit 1;

  select sv.data into s_data from public.saves sv where sv.user_id = p_target_id;
  select * into p_row from public.players pl where pl.user_id = p_target_id;

  if c.id is null and s_data is null then
    return null;
  end if;

  select ws.scores into ws_scores
  from public.weekly_scores ws
  where ws.user_id = p_target_id and ws.week_key = wk;

  v_gender := case
    when coalesce(c.gender, s_data #>> '{profile,gender}', 'm') = 'f' then 'f'
    else 'm'
  end;
  v_rod := coalesce(nullif(c.rod_id, ''), nullif(s_data #>> '{fishingGear,rod}', ''), 'rod_bamboo');
  v_big_id := nullif(s_data #>> '{fishing,biggest,id}', '');
  if v_big_id is not null then
    select fs.name into v_big_name from public.fish_species fs where fs.id = v_big_id;
  end if;

  select coalesce(jsonb_agg(t_id), '[]'::jsonb) into v_titles
  from (
    select pt.title_id as t_id
    from public.player_titles pt
    left join public.title_defs td on td.id = pt.title_id
    where pt.user_id = p_target_id
    order by array_position(array['common', 'rare', 'epic', 'legend', 'mythic'], td.tier) desc nulls last,
             pt.granted_at desc
    limit 12
  ) sub;

  if jsonb_array_length(v_titles) = 0 and jsonb_typeof(s_data -> 'titles' -> 'owned') = 'array' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v_titles
    from (select jsonb_array_elements_text(s_data -> 'titles' -> 'owned') x limit 12) sub;
  end if;

  select count(*)::int, coalesce(bool_or(l.liker_id = uid), false)
  into v_likes, v_liked
  from public.angler_likes l
  where l.target_id = p_target_id;

  return jsonb_build_object(
    'user_id',           p_target_id,
    'name',              coalesce(nullif(c.name, ''), nullif(s_data #>> '{profile,name}', ''), nullif(p_row.name, ''), 'Cần Thủ'),
    'gender',            v_gender,
    'chibi_id',          public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s_data -> 'profile', '{}'::jsonb), v_gender),
    'appearance',        public.nt_safe_appearance(coalesce(c.appearance, '{}'::jsonb), coalesce(s_data -> 'profile', '{}'::jsonb), v_gender),
    'cosmetics',         public.nt_safe_cosmetics(coalesce(nullif(c.cosmetics, '{}'::jsonb), s_data -> 'cosmetics', '{}'::jsonb)),
    'rod_id',            v_rod,
    'rod_enchant',       nullif((s_data -> 'rodEnchants') ->> v_rod, ''),
    'reel_id',           coalesce(nullif(c.reel_id, ''), nullif(s_data #>> '{fishingGear,reel}', ''), 'reel_wood'),
    'bobber_id',         coalesce(nullif(c.bobber_id, ''), nullif(s_data #>> '{fishingGear,bobber}', ''), 'bobber_classic'),
    'level',             greatest(
                           1,
                           coalesce(c.level, 1),
                           coalesce(p_row.level, 1),
                           case when jsonb_typeof(s_data -> 'player' -> 'level') = 'number' then (s_data #>> '{player,level}')::int else 1 end
                         ),
    'fish_count',        greatest(
                           coalesce(c.fish_count, 0),
                           case when jsonb_typeof(s_data -> 'stats' -> 'fish') = 'number' then (s_data #>> '{stats,fish}')::int else 0 end
                         ),
    'species_count',     public.nt_species_count(s_data),
    'biggest_cm',        greatest(
                           coalesce(c.biggest_cm, 0),
                           case when jsonb_typeof(s_data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
                                then (s_data #>> '{fishing,biggest,cm}')::numeric else 0 end,
                           case when jsonb_typeof(ws_scores -> 'fish_big') = 'number'
                                then (ws_scores ->> 'fish_big')::numeric else 0 end
                         ),
    'biggest_fish_id',   v_big_id,
    'biggest_fish_name', v_big_name,
    'week_points',       greatest(
                           case when jsonb_typeof(ws_scores -> 'fish') = 'number' then floor((ws_scores ->> 'fish')::numeric)::int else 0 end,
                           case when (s_data #>> '{fishing,week,key}') = wk
                                     and jsonb_typeof(s_data -> 'fishing' -> 'week' -> 'points') = 'number'
                                then floor((s_data #>> '{fishing,week,points}')::numeric)::int else 0 end
                         ),
    'rare_score',        public.nt_rare_score(s_data),
    'active_title',      coalesce(p_row.active_title, nullif(s_data #>> '{titles,active}', '')),
    'titles_owned',      v_titles,
    'pinned_moments',    public.nt_safe_pinned_moments(s_data),
    'aquarium_count',    public.nt_aquarium_count(s_data),
    'combo_best',        case when jsonb_typeof(s_data -> 'fishingCombo' -> 'best') = 'number'
                              then greatest(0, (s_data #>> '{fishingCombo,best}')::int) else 0 end,
    'likes_count',       v_likes,
    'is_liked_by_me',    v_liked,
    'friend_status',     public.nt_friend_status(uid, p_target_id),
    'updated_at',        coalesce(c.updated_at, p_row.updated_at, now())
  );
end $$;

create or replace function public.search_anglers(
  p_query text default '',
  p_limit int  default 15
)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  q   text := left(trim(coalesce(p_query, '')), 32);
  pat text := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  lim int  := least(30, greatest(1, coalesce(p_limit, 15)));
begin
  return coalesce((
    with active_chars as (
      select distinct on (c.user_id)
        c.user_id, c.name, c.gender, c.appearance, c.cosmetics,
        c.rod_id, c.reel_id, c.bobber_id, c.level, c.fish_count, c.biggest_cm, c.updated_at
      from public.characters c
      order by c.user_id, c.is_active desc, c.updated_at desc
    ),
    likes_agg as (
      select l.target_id as user_id, count(*)::int as likes_count,
             bool_or(l.liker_id = uid) as is_liked_by_me
      from public.angler_likes l
      group by l.target_id
    )
    select jsonb_agg(to_jsonb(r))
    from (
      select
        c.user_id,
        c.name,
        case when c.gender = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(c.appearance, s.data -> 'profile', c.gender) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(c.cosmetics, '{}'::jsonb), s.data -> 'cosmetics', '{}'::jsonb)) as cosmetics,
        coalesce(nullif(c.rod_id, ''), nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo') as rod_id,
        nullif(
          (s.data -> 'rodEnchants') ->> coalesce(nullif(c.rod_id, ''), nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo'),
          ''
        ) as rod_enchant,
        coalesce(nullif(c.reel_id, ''), nullif(s.data #>> '{fishingGear,reel}', ''), 'reel_wood') as reel_id,
        coalesce(nullif(c.bobber_id, ''), nullif(s.data #>> '{fishingGear,bobber}', ''), 'bobber_classic') as bobber_id,
        greatest(1, coalesce(c.level, 1), coalesce(p.level, 1)) as level,
        coalesce(p.active_title, nullif(s.data #>> '{titles,active}', '')) as active_title,
        greatest(
          coalesce(c.biggest_cm, 0),
          case when jsonb_typeof(s.data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
               then (s.data #>> '{fishing,biggest,cm}')::numeric else 0 end
        ) as biggest_cm,
        nullif(s.data #>> '{fishing,biggest,id}', '') as biggest_fish_id,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then (s.data #>> '{stats,fish}')::int else 0 end
        ) as fish_count,
        public.nt_species_count(s.data) as species_count,
        coalesce(la.likes_count, 0) as likes_count,
        coalesce(la.is_liked_by_me, false) as is_liked_by_me,
        public.nt_friend_status(uid, c.user_id) as friend_status
      from active_chars c
      left join public.saves s on s.user_id = c.user_id
      left join public.players p on p.user_id = c.user_id
      left join likes_agg la on la.user_id = c.user_id
      where c.user_id <> uid
        and (q = '' or c.name ilike pat escape '\')
      order by
        case when q <> '' and lower(c.name) = lower(q) then 0
             when q <> '' and lower(c.name) like lower(q) || '%' then 1
             else 2 end,
        c.level desc, c.fish_count desc, c.updated_at desc
      limit lim
    ) r
  ), '[]'::jsonb);
end $$;

create or replace function public.send_friend_request(p_target_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  f   public.friendships;
  v_pending_cnt int := 0;
  v_friend_cnt  int := 0;
begin
  if p_target_id is null or p_target_id = uid then
    raise exception 'Không thể tự kết bạn với chính mình' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_target_id) then
    raise exception 'Không tìm thấy cần thủ này' using errcode = 'check_violation';
  end if;

  select * into f
  from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_target_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_target_id)
  for update;

  if found then
    if f.status = 'accepted' then
      return jsonb_build_object('ok', true, 'status', 'accepted');
    end if;
    if f.requester_id = uid then
      return jsonb_build_object('ok', true, 'status', 'pending_sent');
    end if;
    -- Đối phương đã gửi lời mời trước đó -> tự động đồng ý kết bạn!
    update public.friendships set status = 'accepted', updated_at = now() where id = f.id;
    return jsonb_build_object('ok', true, 'status', 'accepted');
  end if;

  -- Chống spam lời mời kết bạn hàng loạt
  select count(*)::int into v_pending_cnt
  from public.friendships where requester_id = uid and status = 'pending';
  if v_pending_cnt >= 50 then
    raise exception 'Bạn đang có quá nhiều lời mời kết bạn chờ duyệt (tối đa 50)' using errcode = 'P0429';
  end if;
  select count(*)::int into v_friend_cnt
  from public.friendships where (requester_id = uid or addressee_id = uid) and status = 'accepted';
  if v_friend_cnt >= 200 then
    raise exception 'Danh sách bạn bè đã đạt tối đa 200 người' using errcode = 'check_violation';
  end if;

  insert into public.friendships (requester_id, addressee_id, status)
  values (uid, p_target_id, 'pending');

  return jsonb_build_object('ok', true, 'status', 'pending_sent');
end $$;

create or replace function public.accept_friend_request(p_requester_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  f   public.friendships;
begin
  if p_requester_id is null or p_requester_id = uid then
    raise exception 'Lời mời kết bạn không hợp lệ' using errcode = 'check_violation';
  end if;

  select * into f
  from public.friendships
  where requester_id = p_requester_id and addressee_id = uid
  for update;

  if not found then
    if exists (
      select 1 from public.friendships
      where least(requester_id, addressee_id) = least(uid, p_requester_id)
        and greatest(requester_id, addressee_id) = greatest(uid, p_requester_id)
        and status = 'accepted'
    ) then
      return jsonb_build_object('ok', true, 'status', 'accepted');
    end if;
    raise exception 'Không tìm thấy lời mời kết bạn đang chờ' using errcode = 'check_violation';
  end if;

  update public.friendships set status = 'accepted', updated_at = now() where id = f.id;
  return jsonb_build_object('ok', true, 'status', 'accepted');
end $$;

create or replace function public.remove_friend(p_other_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
begin
  if p_other_id is null or p_other_id = uid then
    return jsonb_build_object('ok', true, 'status', 'none');
  end if;
  delete from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_other_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_other_id);
  return jsonb_build_object('ok', true, 'status', 'none');
end $$;

create or replace function public.list_friends()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  wk  text := public.nt_week_key(now());
begin
  return (
    with rels as (
      select
        case when f.requester_id = uid then f.addressee_id else f.requester_id end as other_id,
        case
          when f.status = 'accepted' then 'accepted'
          when f.requester_id = uid then 'pending_sent'
          else 'pending_received'
        end as friend_status,
        f.updated_at as since
      from public.friendships f
      where f.requester_id = uid or f.addressee_id = uid
    ),
    active_chars as (
      select distinct on (c.user_id)
        c.user_id, c.name, c.gender, c.appearance, c.cosmetics,
        c.rod_id, c.reel_id, c.bobber_id, c.level, c.fish_count, c.biggest_cm, c.updated_at
      from public.characters c
      where c.user_id in (select other_id from rels)
      order by c.user_id, c.is_active desc, c.updated_at desc
    ),
    likes_agg as (
      select l.target_id as user_id, count(*)::int as likes_count,
             bool_or(l.liker_id = uid) as is_liked_by_me
      from public.angler_likes l
      where l.target_id in (select other_id from rels)
      group by l.target_id
    ),
    enriched as (
      select
        r.other_id as user_id,
        coalesce(nullif(c.name, ''), nullif(s.data #>> '{profile,name}', ''), nullif(p.name, ''), 'Cần Thủ') as name,
        case when coalesce(c.gender, s.data #>> '{profile,gender}', 'm') = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s.data -> 'profile', '{}'::jsonb), coalesce(c.gender, 'm')) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(c.cosmetics, '{}'::jsonb), s.data -> 'cosmetics', '{}'::jsonb)) as cosmetics,
        coalesce(nullif(c.rod_id, ''), nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo') as rod_id,
        nullif(
          (s.data -> 'rodEnchants') ->> coalesce(nullif(c.rod_id, ''), nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo'),
          ''
        ) as rod_enchant,
        coalesce(nullif(c.reel_id, ''), nullif(s.data #>> '{fishingGear,reel}', ''), 'reel_wood') as reel_id,
        coalesce(nullif(c.bobber_id, ''), nullif(s.data #>> '{fishingGear,bobber}', ''), 'bobber_classic') as bobber_id,
        greatest(1, coalesce(c.level, 1), coalesce(p.level, 1)) as level,
        coalesce(p.active_title, nullif(s.data #>> '{titles,active}', '')) as active_title,
        greatest(
          coalesce(c.biggest_cm, 0),
          case when jsonb_typeof(s.data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
               then (s.data #>> '{fishing,biggest,cm}')::numeric else 0 end
        ) as biggest_cm,
        nullif(s.data #>> '{fishing,biggest,id}', '') as biggest_fish_id,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then (s.data #>> '{stats,fish}')::int else 0 end
        ) as fish_count,
        public.nt_species_count(s.data) as species_count,
        greatest(
          case when jsonb_typeof(ws.scores -> 'fish') = 'number' then floor((ws.scores ->> 'fish')::numeric)::int else 0 end,
          case when (s.data #>> '{fishing,week,key}') = wk
                    and jsonb_typeof(s.data -> 'fishing' -> 'week' -> 'points') = 'number'
               then floor((s.data #>> '{fishing,week,points}')::numeric)::int else 0 end
        ) as week_points,
        coalesce(la.likes_count, 0) as likes_count,
        coalesce(la.is_liked_by_me, false) as is_liked_by_me,
        r.friend_status,
        r.since
      from rels r
      left join active_chars c on c.user_id = r.other_id
      left join public.saves s on s.user_id = r.other_id
      left join public.players p on p.user_id = r.other_id
      left join public.weekly_scores ws on ws.user_id = r.other_id and ws.week_key = wk
      left join likes_agg la on la.user_id = r.other_id
    )
    select jsonb_build_object(
      'friends',  coalesce((select jsonb_agg(to_jsonb(e) order by e.week_points desc, e.level desc, e.since desc) from enriched e where e.friend_status = 'accepted'), '[]'::jsonb),
      'incoming', coalesce((select jsonb_agg(to_jsonb(e) order by e.since desc) from enriched e where e.friend_status = 'pending_received'), '[]'::jsonb),
      'outgoing', coalesce((select jsonb_agg(to_jsonb(e) order by e.since desc) from enriched e where e.friend_status = 'pending_sent'), '[]'::jsonb)
    )
  );
end $$;

create or replace function public.toggle_angler_like(p_target_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid     uuid := public.nt_uid();
  v_del   int  := 0;
  v_liked boolean;
  v_cnt   int  := 0;
begin
  if p_target_id is null or p_target_id = uid then
    raise exception 'Không thể tự thả tim cho chính mình' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_target_id) then
    raise exception 'Không tìm thấy cần thủ này' using errcode = 'check_violation';
  end if;

  delete from public.angler_likes where liker_id = uid and target_id = p_target_id;
  get diagnostics v_del = row_count;
  if v_del > 0 then
    v_liked := false;
  else
    insert into public.angler_likes (liker_id, target_id)
    values (uid, p_target_id)
    on conflict do nothing;
    v_liked := true;
  end if;

  select count(*)::int into v_cnt from public.angler_likes where target_id = p_target_id;
  return jsonb_build_object('liked', v_liked, 'likes_count', v_cnt);
end $$;

-- ================================================================ QUYỀN & RLS

alter table public.friendships  enable row level security;
alter table public.angler_likes enable row level security;

revoke all on table public.friendships, public.angler_likes from public, anon, authenticated;
grant select on table public.friendships, public.angler_likes to authenticated;

drop policy if exists "friendships: đọc của mình" on public.friendships;
create policy "friendships: đọc của mình" on public.friendships
  for select to authenticated using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "angler_likes: đọc liên quan" on public.angler_likes;
create policy "angler_likes: đọc liên quan" on public.angler_likes
  for select to authenticated using (auth.uid() = liker_id or auth.uid() = target_id);

-- Hàm phụ nt_*: tuyệt đối không lộ qua /rpc
revoke all on function public.nt_safe_cosmetics(jsonb) from public, anon, authenticated;
revoke all on function public.nt_safe_chibi_id(jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.nt_safe_appearance(jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.nt_friend_status(uuid, uuid) from public, anon, authenticated;
revoke all on function public.nt_species_count(jsonb) from public, anon, authenticated;
revoke all on function public.nt_aquarium_count(jsonb) from public, anon, authenticated;
revoke all on function public.nt_rare_score(jsonb) from public, anon, authenticated;
revoke all on function public.nt_safe_pinned_moments(jsonb) from public, anon, authenticated;

-- RPC công khai chỉ cho người chơi đã đăng nhập
revoke all on function public.get_leaderboard_rich(text, text, int) from public, anon;
revoke all on function public.get_public_angler_profile(uuid) from public, anon;
revoke all on function public.search_anglers(text, int) from public, anon;
revoke all on function public.send_friend_request(uuid) from public, anon;
revoke all on function public.accept_friend_request(uuid) from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.list_friends() from public, anon;
revoke all on function public.toggle_angler_like(uuid) from public, anon;

grant execute on function public.get_leaderboard_rich(text, text, int) to authenticated;
grant execute on function public.get_public_angler_profile(uuid) to authenticated;
grant execute on function public.search_anglers(text, int) to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.list_friends() to authenticated;
grant execute on function public.toggle_angler_like(uuid) to authenticated;
