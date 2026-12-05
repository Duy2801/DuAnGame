-- Thiên Đường Câu Cá · Hồ Thanh Bình — Hệ Thống Xếp Hạng Xã Hội, Xem Hồ Sơ, Kết Bạn, Quà Tặng, Độ Thân Mật & Thả Tim
-- Chạy SAU schema.sql, fishing.sql, titles.sql, characters.sql qua `npm run db:apply`.
-- Idempotent 100%, chỉ chiếu dữ liệu công khai an toàn (tuyệt đối không lộ email hay raw save).

-- ================================================================ BẢNG XÃ HỘI

create table if not exists public.friendships (
  id             uuid primary key default gen_random_uuid(),
  requester_id   uuid not null references auth.users (id) on delete cascade,
  addressee_id   uuid not null references auth.users (id) on delete cascade,
  status         text not null check (status in ('pending', 'accepted')),
  affinity_xp    int not null default 0 check (affinity_xp >= 0),
  pinned_by_req  boolean not null default false,
  pinned_by_addr boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
alter table public.friendships add column if not exists status         text not null default 'pending';
alter table public.friendships add column if not exists affinity_xp    int not null default 0;
alter table public.friendships add column if not exists pinned_by_req  boolean not null default false;
alter table public.friendships add column if not exists pinned_by_addr boolean not null default false;
alter table public.friendships add column if not exists created_at     timestamptz not null default now();
alter table public.friendships add column if not exists updated_at     timestamptz not null default now();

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

create table if not exists public.friend_gifts (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  day_key     text not null,
  gift_kind   text not null default 'bait_pack' check (gift_kind in ('bait_pack', 'lucky_gold', 'shell_pearl')),
  note        text not null default '',
  claimed     boolean not null default false,
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  check (sender_id <> receiver_id)
);
alter table public.friend_gifts add column if not exists gift_kind  text not null default 'bait_pack';
alter table public.friend_gifts add column if not exists note       text not null default '';
alter table public.friend_gifts add column if not exists claimed    boolean not null default false;
alter table public.friend_gifts add column if not exists created_at timestamptz not null default now();
alter table public.friend_gifts add column if not exists claimed_at timestamptz;

create unique index if not exists friend_gifts_daily_unique
  on public.friend_gifts (sender_id, receiver_id, day_key);
create index if not exists friend_gifts_receiver_idx
  on public.friend_gifts (receiver_id, claimed, created_at desc);
create index if not exists friend_gifts_sender_day_idx
  on public.friend_gifts (sender_id, day_key);

-- ================================================================ HÀM PHỤ (không lộ qua /rpc)

create or replace function public.nt_unaccent_lower(p_txt text)
returns text language sql immutable set search_path = ''
as $$
  select translate(
    lower(coalesce(p_txt, '')),
    'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ',
    'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
  )
$$;

create or replace function public.nt_day_key_vn(p_ts timestamptz default now())
returns text language sql stable set search_path = ''
as $$
  select to_char(coalesce(p_ts, now()) at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')
$$;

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
    'hair',      coalesce(case when jsonb_typeof(p_app -> 'hair')  = 'number' then floor((p_app ->> 'hair')::numeric)::int  end,
                          case when jsonb_typeof(p_profile -> 'hair')  = 'number' then floor((p_profile ->> 'hair')::numeric)::int  end, 0),
    'hairStyle', coalesce(nullif(p_app ->> 'hairStyle', ''), nullif(p_profile ->> 'hairStyle', ''), 'short'),
    'skin',      coalesce(case when jsonb_typeof(p_app -> 'skin')  = 'number' then floor((p_app ->> 'skin')::numeric)::int  end,
                          case when jsonb_typeof(p_profile -> 'skin')  = 'number' then floor((p_profile ->> 'skin')::numeric)::int  end, 1),
    'eyes',      coalesce(case when jsonb_typeof(p_app -> 'eyes')  = 'number' then floor((p_app ->> 'eyes')::numeric)::int  end,
                          case when jsonb_typeof(p_profile -> 'eyes')  = 'number' then floor((p_profile ->> 'eyes')::numeric)::int  end, 0),
    'eyeStyle',  coalesce(nullif(p_app ->> 'eyeStyle', ''), nullif(p_profile ->> 'eyeStyle', ''), 'sparkle'),
    'cloth',     coalesce(case when jsonb_typeof(p_app -> 'cloth') = 'number' then floor((p_app ->> 'cloth')::numeric)::int end,
                          case when jsonb_typeof(p_profile -> 'cloth') = 'number' then floor((p_profile ->> 'cloth')::numeric)::int end, 0)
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
        'createdAt', case when jsonb_typeof(m -> 'createdAt') = 'number' then floor((m ->> 'createdAt')::numeric)::bigint else 0 end,
        'pinned',    case when jsonb_typeof(m -> 'pinned') = 'boolean' then (m ->> 'pinned')::boolean else false end,
        'chibiId',   nullif(m ->> 'chibiId', '')
      ) as m_obj
      from jsonb_array_elements(
        case when p_save is not null and jsonb_typeof(p_save -> 'memories') = 'array' then p_save -> 'memories' else '[]'::jsonb end
      ) m
      where jsonb_typeof(m) = 'object'
      order by (case when jsonb_typeof(m -> 'pinned') = 'boolean' then (m ->> 'pinned')::boolean else false end) desc,
               (case when jsonb_typeof(m -> 'createdAt') = 'number' then floor((m ->> 'createdAt')::numeric)::bigint else 0 end) desc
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
        coalesce(nullif(c.name, ''), nullif(s.data #>> '{profile,name}', ''), nullif(p.name, ''), 'Cần Thủ') as name,
        case when coalesce(c.gender, s.data #>> '{profile,gender}', 'm') = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s.data -> 'profile', '{}'::jsonb), coalesce(c.gender, 'm')) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(s.data -> 'cosmetics', '{}'::jsonb), nullif(c.cosmetics, '{}'::jsonb), '{}'::jsonb)) as cosmetics,
        coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo') as rod_id,
        nullif(
          (s.data -> 'rodEnchants') ->> coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo'),
          ''
        ) as rod_enchant,
        coalesce(nullif(s.data #>> '{fishingGear,reel}', ''), nullif(c.reel_id, ''), 'reel_wood') as reel_id,
        coalesce(nullif(s.data #>> '{fishingGear,bobber}', ''), nullif(c.bobber_id, ''), 'bobber_classic') as bobber_id,
        greatest(
          1,
          coalesce(c.level, 1),
          coalesce(p.level, 1),
          case when jsonb_typeof(s.data -> 'player' -> 'level') = 'number' then floor((s.data #>> '{player,level}')::numeric)::int else 1 end
        ) as level,
        coalesce(nullif(s.data #>> '{titles,active}', ''), p.active_title) as active_title,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then floor((s.data #>> '{stats,fish}')::numeric)::int else 0 end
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
  dk         text := public.nt_day_key_vn(now());
  c          public.characters;
  s_data     jsonb;
  p_row      public.players;
  ws_scores  jsonb;
  f_row      public.friendships;
  v_gender   text;
  v_rod      text;
  v_big_id   text;
  v_big_name text;
  v_titles   jsonb;
  v_likes    int := 0;
  v_liked    boolean := false;
  v_affinity int := 0;
  v_pinned   boolean := false;
  v_gift_out boolean := false;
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

  if c.id is null and s_data is null and p_row.user_id is null then
    return null;
  end if;

  select ws.scores into ws_scores
  from public.weekly_scores ws
  where ws.user_id = p_target_id and ws.week_key = wk;

  select * into f_row
  from public.friendships f
  where least(f.requester_id, f.addressee_id) = least(uid, p_target_id)
    and greatest(f.requester_id, f.addressee_id) = greatest(uid, p_target_id)
  limit 1;

  if f_row.id is not null and f_row.status = 'accepted' then
    v_affinity := coalesce(f_row.affinity_xp, 0);
    v_pinned := case when f_row.requester_id = uid then coalesce(f_row.pinned_by_req, false)
                     else coalesce(f_row.pinned_by_addr, false) end;
    select exists(
      select 1 from public.friend_gifts fg
      where fg.sender_id = uid and fg.receiver_id = p_target_id and fg.day_key = dk
    ) into v_gift_out;
  end if;

  v_gender := case
    when coalesce(c.gender, s_data #>> '{profile,gender}', 'm') = 'f' then 'f'
    else 'm'
  end;
  v_rod := coalesce(nullif(s_data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo');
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
    'name',              coalesce(nullif(c.name, ''), nullif(s_data #>> '{profile,name}', ''), nullif(p_row.name, ''), nullif(p_row.username, ''), 'Cần Thủ'),
    'gender',            v_gender,
    'chibi_id',          public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s_data -> 'profile', '{}'::jsonb), v_gender),
    'appearance',        public.nt_safe_appearance(coalesce(c.appearance, '{}'::jsonb), coalesce(s_data -> 'profile', '{}'::jsonb), v_gender),
    'cosmetics',         public.nt_safe_cosmetics(coalesce(nullif(s_data -> 'cosmetics', '{}'::jsonb), nullif(c.cosmetics, '{}'::jsonb), '{}'::jsonb)),
    'rod_id',            v_rod,
    'rod_enchant',       nullif((s_data -> 'rodEnchants') ->> v_rod, ''),
    'reel_id',           coalesce(nullif(s_data #>> '{fishingGear,reel}', ''), nullif(c.reel_id, ''), 'reel_wood'),
    'bobber_id',         coalesce(nullif(s_data #>> '{fishingGear,bobber}', ''), nullif(c.bobber_id, ''), 'bobber_classic'),
    'level',             greatest(
                           1,
                           coalesce(c.level, 1),
                           coalesce(p_row.level, 1),
                           case when jsonb_typeof(s_data -> 'player' -> 'level') = 'number' then floor((s_data #>> '{player,level}')::numeric)::int else 1 end
                         ),
    'fish_count',        greatest(
                           coalesce(c.fish_count, 0),
                           case when jsonb_typeof(s_data -> 'stats' -> 'fish') = 'number' then floor((s_data #>> '{stats,fish}')::numeric)::int else 0 end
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
    'active_title',      coalesce(nullif(s_data #>> '{titles,active}', ''), p_row.active_title),
    'titles_owned',      v_titles,
    'pinned_moments',    public.nt_safe_pinned_moments(s_data),
    'aquarium_count',    public.nt_aquarium_count(s_data),
    'combo_best',        case when jsonb_typeof(s_data -> 'fishingCombo' -> 'best') = 'number'
                              then greatest(0, floor((s_data #>> '{fishingCombo,best}')::numeric)::int) else 0 end,
    'likes_count',       v_likes,
    'is_liked_by_me',    v_liked,
    'friend_status',     public.nt_friend_status(uid, p_target_id),
    'affinity_xp',       v_affinity,
    'is_pinned',         v_pinned,
    'gift_sent_today',   v_gift_out,
    'updated_at',        coalesce(c.updated_at, p_row.updated_at, now())
  );
end $$;

-- Tìm kiếm cần thủ: hỗ trợ không dấu tiếng Việt, tìm theo tên nhân vật, username hoặc mã bạn bè (#XXXXXXXX / UUID)
create or replace function public.search_anglers(
  p_query text default '',
  p_limit int  default 15
)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid    uuid := public.nt_uid();
  wk     text := public.nt_week_key(now());
  q_raw  text := left(trim(coalesce(p_query, '')), 40);
  q_norm text := public.nt_unaccent_lower(q_raw);
  q_code text := lower(regexp_replace(q_raw, '^#?(htb[-_ ]?)?', '', 'i'));
  pat    text := '%' || replace(replace(replace(q_norm, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  lim    int  := least(30, greatest(1, coalesce(p_limit, 15)));
begin
  return coalesce((
    with active_chars as (
      select distinct on (c.user_id)
        c.user_id, c.name, c.gender, c.appearance, c.cosmetics,
        c.rod_id, c.reel_id, c.bobber_id, c.level, c.fish_count, c.biggest_cm, c.updated_at
      from public.characters c
      order by c.user_id, c.is_active desc, c.updated_at desc
    ),
    all_users as (
      select user_id from active_chars
      union
      select user_id from public.players
      union
      select user_id from public.saves
    ),
    likes_agg as (
      select l.target_id as user_id, count(*)::int as likes_count,
             bool_or(l.liker_id = uid) as is_liked_by_me
      from public.angler_likes l
      group by l.target_id
    ),
    candidates as (
      select
        u.user_id,
        coalesce(nullif(c.name, ''), nullif(s.data #>> '{profile,name}', ''), nullif(p.name, ''), nullif(p.username, ''), 'Cần Thủ') as name,
        coalesce(p.username, '') as username,
        case when coalesce(c.gender, s.data #>> '{profile,gender}', 'm') = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s.data -> 'profile', '{}'::jsonb), coalesce(c.gender, s.data #>> '{profile,gender}', 'm')) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(s.data -> 'cosmetics', '{}'::jsonb), nullif(c.cosmetics, '{}'::jsonb), '{}'::jsonb)) as cosmetics,
        coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo') as rod_id,
        nullif(
          (s.data -> 'rodEnchants') ->> coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo'),
          ''
        ) as rod_enchant,
        coalesce(nullif(s.data #>> '{fishingGear,reel}', ''), nullif(c.reel_id, ''), 'reel_wood') as reel_id,
        coalesce(nullif(s.data #>> '{fishingGear,bobber}', ''), nullif(c.bobber_id, ''), 'bobber_classic') as bobber_id,
        greatest(
          1,
          coalesce(c.level, 1),
          coalesce(p.level, 1),
          case when jsonb_typeof(s.data -> 'player' -> 'level') = 'number' then floor((s.data #>> '{player,level}')::numeric)::int else 1 end
        ) as level,
        coalesce(nullif(s.data #>> '{titles,active}', ''), p.active_title) as active_title,
        greatest(
          coalesce(c.biggest_cm, 0),
          case when jsonb_typeof(s.data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
               then (s.data #>> '{fishing,biggest,cm}')::numeric else 0 end
        ) as biggest_cm,
        nullif(s.data #>> '{fishing,biggest,id}', '') as biggest_fish_id,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then floor((s.data #>> '{stats,fish}')::numeric)::int else 0 end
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
        public.nt_friend_status(uid, u.user_id) as friend_status,
        coalesce(c.updated_at, s.updated_at, p.updated_at, now()) as updated_at
      from all_users u
      left join active_chars c on c.user_id = u.user_id
      left join public.saves s on s.user_id = u.user_id
      left join public.players p on p.user_id = u.user_id
      left join public.weekly_scores ws on ws.user_id = u.user_id and ws.week_key = wk
      left join likes_agg la on la.user_id = u.user_id
      where u.user_id <> uid
    ),
    matched as (
      select
        cand.*,
        case
          when q_norm = '' then 3
          when length(q_code) >= 6 and lower(cand.user_id::text) like q_code || '%' then 0
          when public.nt_unaccent_lower(cand.name) = q_norm or lower(cand.username) = q_norm then 0
          when public.nt_unaccent_lower(cand.name) like replace(replace(replace(q_norm, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\' then 1
          else 2
        end as match_rank
      from candidates cand
      where q_norm = ''
         or public.nt_unaccent_lower(cand.name) like pat escape '\'
         or (cand.username <> '' and lower(cand.username) like pat escape '\')
         or (length(q_code) >= 4 and lower(cand.user_id::text) like q_code || '%')
      order by match_rank asc, cand.level desc, cand.fish_count desc, cand.updated_at desc
      limit lim
    )
    select jsonb_agg(
      to_jsonb(r) - 'username' - 'match_rank'
      order by r.match_rank asc, r.level desc, r.fish_count desc, r.updated_at desc
    )
    from matched r
  ), '[]'::jsonb);
end $$;

-- Gợi ý kết bạn thông minh: trả về những cần thủ thật năng động chưa có quan hệ bạn bè với mình
create or replace function public.list_suggested_anglers(p_limit int default 12)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  wk  text := public.nt_week_key(now());
  lim int  := least(24, greatest(1, coalesce(p_limit, 12)));
begin
  return coalesce((
    with active_chars as (
      select distinct on (c.user_id)
        c.user_id, c.name, c.gender, c.appearance, c.cosmetics,
        c.rod_id, c.reel_id, c.bobber_id, c.level, c.fish_count, c.biggest_cm, c.updated_at
      from public.characters c
      order by c.user_id, c.is_active desc, c.updated_at desc
    ),
    excluded as (
      select case when f.requester_id = uid then f.addressee_id else f.requester_id end as other_id
      from public.friendships f
      where f.requester_id = uid or f.addressee_id = uid
    ),
    likes_agg as (
      select l.target_id as user_id, count(*)::int as likes_count,
             bool_or(l.liker_id = uid) as is_liked_by_me
      from public.angler_likes l
      group by l.target_id
    ),
    picks as (
      select
        c.user_id,
        coalesce(nullif(c.name, ''), nullif(s.data #>> '{profile,name}', ''), nullif(p.name, ''), 'Cần Thủ') as name,
        case when coalesce(c.gender, s.data #>> '{profile,gender}', 'm') = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s.data -> 'profile', '{}'::jsonb), coalesce(c.gender, 'm')) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(s.data -> 'cosmetics', '{}'::jsonb), nullif(c.cosmetics, '{}'::jsonb), '{}'::jsonb)) as cosmetics,
        coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo') as rod_id,
        nullif((s.data -> 'rodEnchants') ->> coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo'), '') as rod_enchant,
        coalesce(nullif(s.data #>> '{fishingGear,reel}', ''), nullif(c.reel_id, ''), 'reel_wood') as reel_id,
        coalesce(nullif(s.data #>> '{fishingGear,bobber}', ''), nullif(c.bobber_id, ''), 'bobber_classic') as bobber_id,
        greatest(1, coalesce(c.level, 1), coalesce(p.level, 1)) as level,
        coalesce(nullif(s.data #>> '{titles,active}', ''), p.active_title) as active_title,
        greatest(
          coalesce(c.biggest_cm, 0),
          case when jsonb_typeof(s.data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
               then (s.data #>> '{fishing,biggest,cm}')::numeric else 0 end
        ) as biggest_cm,
        nullif(s.data #>> '{fishing,biggest,id}', '') as biggest_fish_id,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then floor((s.data #>> '{stats,fish}')::numeric)::int else 0 end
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
        'none'::text as friend_status,
        greatest(c.updated_at, coalesce(s.updated_at, c.updated_at)) as updated_at
      from active_chars c
      left join public.saves s on s.user_id = c.user_id
      left join public.players p on p.user_id = c.user_id
      left join public.weekly_scores ws on ws.user_id = c.user_id and ws.week_key = wk
      left join likes_agg la on la.user_id = c.user_id
      where c.user_id <> uid
        and not exists (select 1 from excluded e where e.other_id = c.user_id)
      order by greatest(c.updated_at, coalesce(s.updated_at, c.updated_at)) desc, c.level desc, c.fish_count desc
      limit lim
    )
    select jsonb_agg(to_jsonb(r) order by r.updated_at desc, r.level desc, r.fish_count desc)
    from picks r
  ), '[]'::jsonb);
end $$;

create or replace function public.send_friend_request(p_target_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid           uuid := public.nt_uid();
  f             public.friendships;
  v_pending_cnt int := 0;
  v_friend_cnt  int := 0;
  v_target_cnt  int := 0;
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
  select count(*)::int into v_target_cnt
  from public.friendships where (requester_id = p_target_id or addressee_id = p_target_id) and status = 'accepted';
  if v_target_cnt >= 200 then
    raise exception 'Danh sách bạn bè của đối phương đã đầy (200 người)' using errcode = 'check_violation';
  end if;

  insert into public.friendships (requester_id, addressee_id, status)
  values (uid, p_target_id, 'pending')
  on conflict do nothing;

  -- Trường hợp hiếm 2 người bấm cùng lúc trong tích tắc
  select * into f
  from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_target_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_target_id)
  for update;

  if found and f.status = 'pending' and f.requester_id = p_target_id then
    update public.friendships set status = 'accepted', updated_at = now() where id = f.id;
    return jsonb_build_object('ok', true, 'status', 'accepted');
  end if;

  return jsonb_build_object('ok', true, 'status', coalesce(case when f.status = 'accepted' then 'accepted' else 'pending_sent' end, 'pending_sent'));
end $$;

create or replace function public.accept_friend_request(p_requester_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid          uuid := public.nt_uid();
  f            public.friendships;
  v_friend_cnt int := 0;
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

  if f.status = 'accepted' then
    return jsonb_build_object('ok', true, 'status', 'accepted');
  end if;

  select count(*)::int into v_friend_cnt
  from public.friendships where (requester_id = uid or addressee_id = uid) and status = 'accepted';
  if v_friend_cnt >= 200 then
    raise exception 'Danh sách bạn bè đã đạt tối đa 200 người' using errcode = 'check_violation';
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
  dk  text := public.nt_day_key_vn(now());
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
        coalesce(f.affinity_xp, 0) as affinity_xp,
        case when f.requester_id = uid then coalesce(f.pinned_by_req, false)
             else coalesce(f.pinned_by_addr, false) end as is_pinned,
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
    sent_today as (
      select fg.receiver_id as user_id
      from public.friend_gifts fg
      where fg.sender_id = uid and fg.day_key = dk
    ),
    unclaimed_in as (
      select distinct on (fg.sender_id) fg.sender_id as user_id, fg.id as gift_id
      from public.friend_gifts fg
      where fg.receiver_id = uid and fg.claimed = false
      order by fg.sender_id, fg.created_at desc
    ),
    enriched as (
      select
        r.other_id as user_id,
        coalesce(nullif(c.name, ''), nullif(s.data #>> '{profile,name}', ''), nullif(p.name, ''), nullif(p.username, ''), 'Cần Thủ') as name,
        case when coalesce(c.gender, s.data #>> '{profile,gender}', 'm') = 'f' then 'f' else 'm' end as gender,
        public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s.data -> 'profile', '{}'::jsonb), coalesce(c.gender, s.data #>> '{profile,gender}', 'm')) as chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(s.data -> 'cosmetics', '{}'::jsonb), nullif(c.cosmetics, '{}'::jsonb), '{}'::jsonb)) as cosmetics,
        coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo') as rod_id,
        nullif(
          (s.data -> 'rodEnchants') ->> coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), nullif(c.rod_id, ''), 'rod_bamboo'),
          ''
        ) as rod_enchant,
        coalesce(nullif(s.data #>> '{fishingGear,reel}', ''), nullif(c.reel_id, ''), 'reel_wood') as reel_id,
        coalesce(nullif(s.data #>> '{fishingGear,bobber}', ''), nullif(c.bobber_id, ''), 'bobber_classic') as bobber_id,
        greatest(
          1,
          coalesce(c.level, 1),
          coalesce(p.level, 1),
          case when jsonb_typeof(s.data -> 'player' -> 'level') = 'number' then floor((s.data #>> '{player,level}')::numeric)::int else 1 end
        ) as level,
        coalesce(nullif(s.data #>> '{titles,active}', ''), p.active_title) as active_title,
        greatest(
          coalesce(c.biggest_cm, 0),
          case when jsonb_typeof(s.data -> 'fishing' -> 'biggest' -> 'cm') = 'number'
               then (s.data #>> '{fishing,biggest,cm}')::numeric else 0 end,
          case when jsonb_typeof(ws.scores -> 'fish_big') = 'number'
               then (ws.scores ->> 'fish_big')::numeric else 0 end
        ) as biggest_cm,
        nullif(s.data #>> '{fishing,biggest,id}', '') as biggest_fish_id,
        greatest(
          coalesce(c.fish_count, 0),
          case when jsonb_typeof(s.data -> 'stats' -> 'fish') = 'number' then floor((s.data #>> '{stats,fish}')::numeric)::int else 0 end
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
        r.affinity_xp,
        r.is_pinned,
        (st.user_id is not null) as gift_sent_today,
        ui.gift_id as unclaimed_gift_id,
        coalesce(c.updated_at, s.updated_at, p.updated_at, r.since) as updated_at,
        r.since
      from rels r
      left join active_chars c on c.user_id = r.other_id
      left join public.saves s on s.user_id = r.other_id
      left join public.players p on p.user_id = r.other_id
      left join public.weekly_scores ws on ws.user_id = r.other_id and ws.week_key = wk
      left join likes_agg la on la.user_id = r.other_id
      left join sent_today st on st.user_id = r.other_id
      left join unclaimed_in ui on ui.user_id = r.other_id
    )
    select jsonb_build_object(
      'friends',  coalesce((select jsonb_agg(to_jsonb(e) order by e.is_pinned desc, e.affinity_xp desc, e.week_points desc, e.level desc, e.since desc) from enriched e where e.friend_status = 'accepted'), '[]'::jsonb),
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
    -- Cộng nhẹ +5 Độ Thân Mật nếu đã là bạn bè
    update public.friendships
    set affinity_xp = least(99999, affinity_xp + 5)
    where least(requester_id, addressee_id) = least(uid, p_target_id)
      and greatest(requester_id, addressee_id) = greatest(uid, p_target_id)
      and status = 'accepted';
  end if;

  select count(*)::int into v_cnt from public.angler_likes where target_id = p_target_id;
  return jsonb_build_object('liked', v_liked, 'likes_count', v_cnt);
end $$;

-- ⭐ Ghim / bỏ ghim Bạn Thân lên đầu danh sách
create or replace function public.toggle_pin_friend(p_friend_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  f   public.friendships;
  v_pinned boolean := false;
begin
  if p_friend_id is null or p_friend_id = uid then
    raise exception 'Bạn bè không hợp lệ' using errcode = 'check_violation';
  end if;
  select * into f
  from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_friend_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_friend_id)
    and status = 'accepted'
  for update;

  if not found then
    raise exception 'Hai người chưa là bạn bè' using errcode = 'check_violation';
  end if;

  if f.requester_id = uid then
    v_pinned := not coalesce(f.pinned_by_req, false);
    update public.friendships set pinned_by_req = v_pinned where id = f.id;
  else
    v_pinned := not coalesce(f.pinned_by_addr, false);
    update public.friendships set pinned_by_addr = v_pinned where id = f.id;
  end if;

  return jsonb_build_object('ok', true, 'pinned', v_pinned);
end $$;

-- 💖 Cộng Độ Thân Mật khi câu chung, lập tổ đội hoặc thi đấu 1v1
create or replace function public.add_friend_affinity(p_friend_id uuid, p_points int default 5)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid   uuid := public.nt_uid();
  pts   int  := least(25, greatest(1, coalesce(p_points, 5)));
  v_xp  int  := 0;
begin
  if p_friend_id is null or p_friend_id = uid then
    return jsonb_build_object('ok', false, 'affinity_xp', 0);
  end if;
  update public.friendships
  set affinity_xp = least(99999, affinity_xp + pts)
  where least(requester_id, addressee_id) = least(uid, p_friend_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_friend_id)
    and status = 'accepted'
  returning affinity_xp into v_xp;

  if not found then
    return jsonb_build_object('ok', false, 'affinity_xp', 0);
  end if;
  return jsonb_build_object('ok', true, 'affinity_xp', v_xp);
end $$;

-- 🎁 Tặng Quà Hằng Ngày cho bạn bè (miễn phí 1 lần/bạn/ngày, tối đa 20 bạn/ngày, +15 Độ Thân Mật)
create or replace function public.send_friend_gift(
  p_target_id uuid,
  p_gift_kind text default 'bait_pack',
  p_note      text default ''
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid        uuid := public.nt_uid();
  dk         text := public.nt_day_key_vn(now());
  v_kind     text := case when p_gift_kind in ('bait_pack', 'lucky_gold', 'shell_pearl') then p_gift_kind else 'bait_pack' end;
  v_note     text := left(trim(coalesce(p_note, '')), 80);
  v_sent_cnt int := 0;
  v_gift_id  uuid;
  v_aff      int := 0;
begin
  if p_target_id is null or p_target_id = uid then
    raise exception 'Không thể tự tặng quà cho chính mình' using errcode = 'check_violation';
  end if;

  if not exists (
    select 1 from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(uid, p_target_id)
      and greatest(f.requester_id, f.addressee_id) = greatest(uid, p_target_id)
      and f.status = 'accepted'
  ) then
    raise exception 'Chỉ có thể tặng quà cho người đã kết bạn' using errcode = 'check_violation';
  end if;

  if exists (
    select 1 from public.friend_gifts fg
    where fg.sender_id = uid and fg.receiver_id = p_target_id and fg.day_key = dk
  ) then
    raise exception 'Hôm nay bạn đã gửi quà cho người bạn này rồi!' using errcode = 'check_violation';
  end if;

  select count(*)::int into v_sent_cnt
  from public.friend_gifts fg
  where fg.sender_id = uid and fg.day_key = dk;
  if v_sent_cnt >= 20 then
    raise exception 'Bạn đã đạt giới hạn tặng 20 phần quà hôm nay — quay lại vào ngày mai nhé!' using errcode = 'P0429';
  end if;

  insert into public.friend_gifts (sender_id, receiver_id, day_key, gift_kind, note)
  values (uid, p_target_id, dk, v_kind, v_note)
  returning id into v_gift_id;

  update public.friendships
  set affinity_xp = least(99999, affinity_xp + 15)
  where least(requester_id, addressee_id) = least(uid, p_target_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_target_id)
    and status = 'accepted'
  returning affinity_xp into v_aff;

  return jsonb_build_object(
    'ok',          true,
    'gift_id',     v_gift_id,
    'gift_kind',   v_kind,
    'affinity_xp', coalesce(v_aff, 0),
    'daily_sent',  v_sent_cnt + 1
  );
end $$;

-- 🎁 Danh sách Quà Chờ Nhận + Trạng thái đã tặng hôm nay
create or replace function public.list_friend_gifts()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := public.nt_uid();
  dk  text := public.nt_day_key_vn(now());
begin
  return (
    with incoming_raw as (
      select fg.id, fg.sender_id, fg.gift_kind, fg.note, fg.day_key, fg.created_at
      from public.friend_gifts fg
      where fg.receiver_id = uid and fg.claimed = false
      order by fg.created_at desc
      limit 30
    ),
    active_chars as (
      select distinct on (c.user_id)
        c.user_id, c.name, c.gender, c.appearance, c.cosmetics, c.level
      from public.characters c
      where c.user_id in (select sender_id from incoming_raw)
      order by c.user_id, c.is_active desc, c.updated_at desc
    ),
    incoming_enriched as (
      select
        ir.id,
        ir.sender_id,
        coalesce(nullif(c.name, ''), nullif(s.data #>> '{profile,name}', ''), nullif(p.name, ''), 'Bạn Bè') as sender_name,
        case when coalesce(c.gender, s.data #>> '{profile,gender}', 'm') = 'f' then 'f' else 'm' end as sender_gender,
        public.nt_safe_chibi_id(coalesce(c.appearance, '{}'::jsonb), coalesce(s.data -> 'profile', '{}'::jsonb), coalesce(c.gender, 'm')) as sender_chibi_id,
        public.nt_safe_cosmetics(coalesce(nullif(s.data -> 'cosmetics', '{}'::jsonb), nullif(c.cosmetics, '{}'::jsonb), '{}'::jsonb)) as sender_cosmetics,
        greatest(1, coalesce(c.level, 1), coalesce(p.level, 1)) as sender_level,
        ir.gift_kind,
        ir.note,
        ir.day_key,
        ir.created_at,
        coalesce((
          select f.affinity_xp from public.friendships f
          where least(f.requester_id, f.addressee_id) = least(uid, ir.sender_id)
            and greatest(f.requester_id, f.addressee_id) = greatest(uid, ir.sender_id)
          limit 1
        ), 0) as affinity_xp
      from incoming_raw ir
      left join active_chars c on c.user_id = ir.sender_id
      left join public.saves s on s.user_id = ir.sender_id
      left join public.players p on p.user_id = ir.sender_id
    )
    select jsonb_build_object(
      'incoming',       coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from incoming_enriched e), '[]'::jsonb),
      'sent_today_ids', coalesce((select jsonb_agg(fg.receiver_id) from public.friend_gifts fg where fg.sender_id = uid and fg.day_key = dk), '[]'::jsonb),
      'daily_sent',     (select count(*)::int from public.friend_gifts fg where fg.sender_id = uid and fg.day_key = dk),
      'day_key',        dk
    )
  );
end $$;

-- 🎁 Nhận 1 phần quà từ bạn bè (+10 Độ Thân Mật)
create or replace function public.claim_friend_gift(p_gift_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid   uuid := public.nt_uid();
  g     public.friend_gifts;
  v_aff int := 0;
begin
  if p_gift_id is null then
    raise exception 'Quà không hợp lệ' using errcode = 'check_violation';
  end if;

  select * into g
  from public.friend_gifts fg
  where fg.id = p_gift_id and fg.receiver_id = uid
  for update;

  if not found then
    raise exception 'Không tìm thấy phần quà này' using errcode = 'check_violation';
  end if;
  if g.claimed then
    raise exception 'Phần quà này đã được nhận rồi' using errcode = 'check_violation';
  end if;

  update public.friend_gifts
  set claimed = true, claimed_at = now()
  where id = g.id;

  update public.friendships
  set affinity_xp = least(99999, affinity_xp + 10)
  where least(requester_id, addressee_id) = least(uid, g.sender_id)
    and greatest(requester_id, addressee_id) = greatest(uid, g.sender_id)
    and status = 'accepted'
  returning affinity_xp into v_aff;

  return jsonb_build_object(
    'ok',          true,
    'gift_id',     g.id,
    'sender_id',   g.sender_id,
    'gift_kind',   g.gift_kind,
    'affinity_xp', coalesce(v_aff, 0)
  );
end $$;

-- ================================================================ QUYỀN & RLS

alter table public.friendships  enable row level security;
alter table public.angler_likes enable row level security;
alter table public.friend_gifts enable row level security;

revoke all on table public.friendships, public.angler_likes, public.friend_gifts from public, anon, authenticated;
grant select on table public.friendships, public.angler_likes, public.friend_gifts to authenticated;

drop policy if exists "friendships: đọc của mình" on public.friendships;
create policy "friendships: đọc của mình" on public.friendships
  for select to authenticated using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "angler_likes: đọc liên quan" on public.angler_likes;
create policy "angler_likes: đọc liên quan" on public.angler_likes
  for select to authenticated using (auth.uid() = liker_id or auth.uid() = target_id);

drop policy if exists "friend_gifts: đọc của mình" on public.friend_gifts;
create policy "friend_gifts: đọc của mình" on public.friend_gifts
  for select to authenticated using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- Hàm phụ nt_*: tuyệt đối không lộ qua /rpc
revoke all on function public.nt_unaccent_lower(text) from public, anon, authenticated;
revoke all on function public.nt_day_key_vn(timestamptz) from public, anon, authenticated;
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
revoke all on function public.list_suggested_anglers(int) from public, anon;
revoke all on function public.send_friend_request(uuid) from public, anon;
revoke all on function public.accept_friend_request(uuid) from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.list_friends() from public, anon;
revoke all on function public.toggle_angler_like(uuid) from public, anon;
revoke all on function public.toggle_pin_friend(uuid) from public, anon;
revoke all on function public.add_friend_affinity(uuid, int) from public, anon;
revoke all on function public.send_friend_gift(uuid, text, text) from public, anon;
revoke all on function public.list_friend_gifts() from public, anon;
revoke all on function public.claim_friend_gift(uuid) from public, anon;

grant execute on function public.get_leaderboard_rich(text, text, int) to authenticated;
grant execute on function public.get_public_angler_profile(uuid) to authenticated;
grant execute on function public.search_anglers(text, int) to authenticated;
grant execute on function public.list_suggested_anglers(int) to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.list_friends() to authenticated;
grant execute on function public.toggle_angler_like(uuid) to authenticated;
grant execute on function public.toggle_pin_friend(uuid) to authenticated;
grant execute on function public.add_friend_affinity(uuid, int) to authenticated;
grant execute on function public.send_friend_gift(uuid, text, text) to authenticated;
grant execute on function public.list_friend_gifts() to authenticated;
grant execute on function public.claim_friend_gift(uuid) to authenticated;
