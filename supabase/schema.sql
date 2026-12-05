-- Nông Trại Mạo Hiểm — bản online (Supabase)
-- Cách chạy: `npm run db:apply` (đọc DIRECT_URL trong .env.local), hoặc dán toàn bộ file vào
-- Supabase Dashboard → SQL Editor → Run. Chạy lại nhiều lần cũng được (không xoá dữ liệu cũ).

-- ================================================================ BẢNG

-- tiến trình chơi (mỗi tài khoản 1 dòng)
create table if not exists public.saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- người chơi (tên hiển thị, cấp — bảng Cao Thủ). Dòng được tạo tự động khi đăng ký (trigger trên auth.users).
create table if not exists public.players (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique,
  name       text not null default '',
  level      int  not null default 1,
  updated_at timestamptz not null default now()
);

-- điểm tuần (Đại Gia, Nông Dân, Thợ Săn, Câu Cá, Thả Diều…)
-- scores: {"gold": 1200, "farm": 30, "hunt": 85, "kite": 140, "fish": 900, "fish_big": 62.5}
create table if not exists public.weekly_scores (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week_key   text not null,             -- ngày thứ Hai đầu tuần, vd 2026-10-26
  name       text not null default '',
  scores     jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, week_key)
);
create index if not exists weekly_scores_week_idx on public.weekly_scores (week_key);

-- ================================================================ HÀM PHỤ

-- số khoá của 1 object jsonb (dùng trong CHECK, vì CHECK không cho subquery)
create or replace function public.nt_jsonb_key_count(j jsonb)
returns int language sql immutable strict parallel safe set search_path = ''
as $$ select count(*)::int from pg_catalog.jsonb_object_keys(j) $$;

-- true = lời gọi đến từ người chơi qua API (anon/authenticated) → phải kiểm tra chặt.
-- false = admin (SQL Editor, `npm run db:apply`, service_role) → bỏ qua giới hạn tốc độ / nhảy cấp.
create or replace function public.nt_is_client()
returns boolean language plpgsql stable set search_path = ''
as $$
declare
  claims text := current_setting('request.jwt.claims', true);
  r text;
begin
  if session_user = 'authenticator' then
    r := coalesce(nullif(claims, '')::jsonb ->> 'role', '');
    return r <> 'service_role';
  end if;
  if claims is not null and claims <> '' then
    r := coalesce(claims::jsonb ->> 'role', '');
    return r in ('anon', 'authenticated', '');
  end if;
  return false;
end $$;

-- true = thao tác ghi nội bộ hợp pháp từ RPC SECURITY DEFINER trên server (vd: redeem_giftcode, fish_finish)
create or replace function public.nt_is_server_write()
returns boolean language sql stable set search_path = ''
as $$ select coalesce(current_setting('nt.server_write', true), '') = '1' $$;

-- loại bỏ ký tự điều khiển / BiDi override chống giả mạo hiển thị tên
create or replace function public.nt_clean_text(p_text text, p_max int)
returns text language sql immutable set search_path = ''
as $$
  select left(
    trim(regexp_replace(
      regexp_replace(coalesce(p_text, ''), E'[\\x00-\\x1F\\x7F\\u202A-\\u202E\\u2066-\\u2069\\u200B-\\u200F\\uFEFF]', '', 'g'),
      '\s+', ' ', 'g'
    )),
    greatest(0, coalesce(p_max, 24))
  )
$$;

-- ================================================================ auth.users: kiểm tra tài khoản mới

create or replace function public.nt_auth_user_check()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  u text := new.raw_user_meta_data ->> 'username';
begin
  if u is null or u !~ '^[a-z0-9_]{3,16}$' then
    raise exception 'Tên đăng nhập không hợp lệ (3–16 ký tự a-z, 0-9, _)'
      using errcode = 'check_violation', hint = 'username';
  end if;
  if u in ('admin', 'root', 'system', 'mod', 'moderator', 'support', 'gm') then
    raise exception 'Tên đăng nhập "%" được giữ lại, hãy chọn tên khác', u
      using errcode = 'check_violation', hint = 'username';
  end if;
  if lower(coalesce(new.email, '')) <> u || '@example.com' then
    raise exception 'Email phải đúng dạng <tên đăng nhập>@example.com'
      using errcode = 'check_violation', hint = 'email';
  end if;
  return new;
end $$;

-- chặn đổi email / username sau khi đã tạo (updateUser từ client) — tên đăng nhập là cố định
create or replace function public.nt_auth_user_lock()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) is distinct from lower(coalesce(old.email, '')) then
    raise exception 'Không được đổi email của tài khoản' using errcode = 'check_violation';
  end if;
  if (new.raw_user_meta_data ->> 'username') is distinct from (old.raw_user_meta_data ->> 'username') then
    raise exception 'Không được đổi tên đăng nhập' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- tự tạo dòng players khi đăng ký → username duy nhất do server quyết định
create or replace function public.nt_auth_user_created()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.players (user_id, username, name, level)
  values (new.id, new.raw_user_meta_data ->> 'username', '', 1)
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists nt_auth_user_check on auth.users;
create trigger nt_auth_user_check before insert on auth.users
  for each row execute function public.nt_auth_user_check();

drop trigger if exists nt_auth_user_lock on auth.users;
create trigger nt_auth_user_lock before update of email, raw_user_meta_data on auth.users
  for each row execute function public.nt_auth_user_lock();

drop trigger if exists nt_auth_user_created on auth.users;
create trigger nt_auth_user_created after insert on auth.users
  for each row execute function public.nt_auth_user_created();

-- ================================================================ players

create or replace function public.nt_players_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  real_name text;
begin
  new.name := public.nt_clean_text(new.name, 24);
  if public.nt_is_client() and not public.nt_is_server_write() then
    if lower(new.name) ~ '(^|[\s\[\(])(admin|administrator|gm|gamemaster|system|moderator|support)([\s\]\)]|$)' then
      raise exception 'Tên hiển thị chứa từ khóa hệ thống bị cấm' using errcode = 'check_violation';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    -- username không bao giờ đổi
    new.username := old.username;
    new.user_id := old.user_id;
    if public.nt_is_client() and not public.nt_is_server_write() then
      if new.level < old.level then
        raise exception 'Cấp độ không thể giảm (% → %)', old.level, new.level using errcode = 'check_violation';
      end if;
      -- chặn spam tăng cấp liên tục (< 2s)
      if new.level > old.level and old.updated_at > now() - interval '2 seconds' then
        raise exception 'Cập nhật cấp độ quá nhanh' using errcode = 'P0429';
      end if;
      -- nhảy cấp quá nhanh = sửa save. Lần đẩy đầu tiên (name còn trống) tối đa cấp 50; sau đó tối đa +5 cấp/lần.
      if (old.name <> '' and new.level > old.level + 5)
         or (old.name = '' and new.level > 50) then
        raise exception 'Cấp tăng bất thường (% → %)', old.level, new.level using errcode = 'check_violation';
      end if;
    end if;
  else
    select coalesce(u.raw_user_meta_data ->> 'username', split_part(u.email, '@', 1))
      into real_name from auth.users u where u.id = new.user_id;
    if real_name is not null then
      new.username := real_name;
    end if;
    if public.nt_is_client() and not public.nt_is_server_write() and new.level > 50 then
      raise exception 'Cấp độ khởi tạo không hợp lệ (% > 50)', new.level using errcode = 'check_violation';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists nt_players_guard on public.players;
create trigger nt_players_guard before insert or update on public.players
  for each row execute function public.nt_players_guard();

-- ================================================================ saves

create or replace function public.nt_saves_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  new_gold numeric;
  new_gems numeric;
  new_shells numeric;
  new_res int;
  new_level int;
  old_gold numeric;
  old_gems numeric;
  old_shells numeric;
  old_level int;
  sec_diff numeric;
  max_gold_gain numeric;
  max_gems_gain numeric;
  max_shells_gain numeric;
  inv_k text;
  inv_v jsonb;
  inv_cnt int := 0;
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
  end if;

  if jsonb_typeof(new.data) <> 'object' then
    raise exception 'data phải là object JSON' using errcode = 'check_violation';
  end if;

  -- Chỉ kiểm tra chặt chẽ khi gọi từ client (bỏ qua khi RPC tin cậy như redeem_giftcode tự cập nhật)
  if public.nt_is_client() and not public.nt_is_server_write() then
    -- Chống spam / bot gửi save quá nhanh (dưới 1.5s)
    if tg_op = 'UPDATE' and old.updated_at > now() - interval '1500 milliseconds' then
      raise exception 'Lưu tiến trình quá nhanh, vui lòng đợi giây lát' using errcode = 'P0429';
    end if;

    -- Xác thực kiểu số chặt chẽ (chặn tiêm chuỗi 'NaN' / 'Infinity' / object)
    if (new.data ? 'gold') and jsonb_typeof(new.data -> 'gold') <> 'number' then
      raise exception 'Trường gold phải là số hợp lệ' using errcode = 'check_violation';
    end if;
    if (new.data ? 'gems') and jsonb_typeof(new.data -> 'gems') <> 'number' then
      raise exception 'Trường gems phải là số hợp lệ' using errcode = 'check_violation';
    end if;
    if (new.data ? 'shells') and jsonb_typeof(new.data -> 'shells') <> 'number' then
      raise exception 'Trường shells phải là số hợp lệ' using errcode = 'check_violation';
    end if;
    if (new.data ? 'rodBoxResonance') and jsonb_typeof(new.data -> 'rodBoxResonance') <> 'number' then
      raise exception 'Trường rodBoxResonance phải là số hợp lệ' using errcode = 'check_violation';
    end if;
    if jsonb_typeof(new.data -> 'player') = 'object'
       and ((new.data -> 'player') ? 'level')
       and jsonb_typeof(new.data -> 'player' -> 'level') <> 'number' then
      raise exception 'Trường player.level phải là số hợp lệ' using errcode = 'check_violation';
    end if;

    new_gold := coalesce((new.data ->> 'gold')::numeric, 0);
    new_gems := coalesce((new.data ->> 'gems')::numeric, 0);
    new_shells := coalesce((new.data ->> 'shells')::numeric, 0);
    new_res := coalesce(floor((new.data ->> 'rodBoxResonance')::numeric)::int, 0);
    new_level := coalesce(floor((new.data -> 'player' ->> 'level')::numeric)::int, 1);

    if new_gold < 0 or new_gold > 1000000000000 then
      raise exception 'Số dư vàng không hợp lệ (%): vượt ngưỡng cho phép', new_gold using errcode = 'check_violation';
    end if;
    if new_gems < 0 or new_gems > 10000000 then
      raise exception 'Số dư kim cương không hợp lệ (%): vượt ngưỡng cho phép', new_gems using errcode = 'check_violation';
    end if;
    if new_shells < 0 or new_shells > 10000000 then
      raise exception 'Số dư Sò Biển không hợp lệ (%): vượt ngưỡng cho phép', new_shells using errcode = 'check_violation';
    end if;
    if new_res < 0 or new_res > 100 then
      raise exception 'Điểm Cộng Hưởng không hợp lệ (%): chỉ từ 0 đến 100', new_res using errcode = 'check_violation';
    end if;
    if new_level < 1 or new_level > 100 then
      raise exception 'Cấp độ không hợp lệ (%): chỉ từ 1 đến 100', new_level using errcode = 'check_violation';
    end if;

    -- Chặn tài khoản mới bơm max tiền/cấp ngay ở lần lưu đầu tiên (INSERT)
    if tg_op = 'INSERT' then
      if new_gold > 2000000
         and not exists (select 1 from public.wallets w where w.user_id = new.user_id and w.gold >= new_gold) then
        raise exception 'Số dư vàng khởi tạo vượt ngưỡng cho phép (% > 2.000.000)', new_gold using errcode = 'check_violation';
      end if;
      if new_gems > 5000
         and not exists (select 1 from public.wallets w where w.user_id = new.user_id and w.gems >= new_gems) then
        raise exception 'Số dư kim cương khởi tạo vượt ngưỡng cho phép (% > 5.000)', new_gems using errcode = 'check_violation';
      end if;
      if new_shells > 10000 then
        raise exception 'Số dư Sò Biển khởi tạo vượt ngưỡng cho phép (% > 10.000)', new_shells using errcode = 'check_violation';
      end if;
      if new_level > 50 then
        raise exception 'Cấp độ khởi tạo vượt ngưỡng cho phép (% > 50)', new_level using errcode = 'check_violation';
      end if;
    end if;

    -- Kiểm tra đột biến khi cập nhật
    if tg_op = 'UPDATE' then
      old_gold := case when jsonb_typeof(old.data -> 'gold') = 'number' then (old.data ->> 'gold')::numeric else 0 end;
      old_gems := case when jsonb_typeof(old.data -> 'gems') = 'number' then (old.data ->> 'gems')::numeric else 0 end;
      old_shells := case when jsonb_typeof(old.data -> 'shells') = 'number' then (old.data ->> 'shells')::numeric else 0 end;
      old_level := case when jsonb_typeof(old.data -> 'player' -> 'level') = 'number' then floor((old.data -> 'player' ->> 'level')::numeric)::int else 1 end;

      -- Cấp độ không được giảm
      if new_level < old_level then
        raise exception 'Cấp độ nhân vật không thể giảm (% -> %)', old_level, new_level using errcode = 'check_violation';
      end if;

      -- Cấp độ không được nhảy vọt quá 5 cấp trong 1 lần lưu
      if new_level > old_level + 5 then
        raise exception 'Cấp độ tăng bất thường (% -> %)', old_level, new_level using errcode = 'check_violation';
      end if;

      -- Chống tiêm vàng ảo (tăng quá nhanh)
      sec_diff := greatest(1, least(3600, extract(epoch from (now() - old.updated_at))));
      max_gold_gain := 1500000 + (sec_diff * 35000);
      if new_gold > old_gold and (new_gold - old_gold) > max_gold_gain then
        raise exception 'Phát hiện can thiệp số dư vàng bất thường (+% vàng trong %s)', (new_gold - old_gold), round(sec_diff)
          using errcode = 'check_violation';
      end if;

      -- Chống tiêm kim cương ảo (cho phép khớp với ví server sau khi nhận Giftcode)
      max_gems_gain := 250 + round(sec_diff * 1.0);
      if new_gems > old_gems and (new_gems - old_gems) > max_gems_gain
         and not exists (select 1 from public.wallets w where w.user_id = new.user_id and w.gems >= new_gems) then
        raise exception 'Phát hiện can thiệp kim cương bất thường (+% kc)', (new_gems - old_gems)
          using errcode = 'check_violation';
      end if;

      -- Chống tiêm Sò Biển ảo
      max_shells_gain := 2500 + round(sec_diff * 15);
      if new_shells > old_shells and (new_shells - old_shells) > max_shells_gain then
        raise exception 'Phát hiện can thiệp Sò Biển bất thường (+% sò)', (new_shells - old_shells)
          using errcode = 'check_violation';
      end if;
    end if;

    -- Chặn phình mảng memories / fishBag để phá rare_score hoặc gây DoS JSON
    if jsonb_typeof(new.data -> 'memories') = 'array' and jsonb_array_length(new.data -> 'memories') > 200 then
      raise exception 'Danh sách khoảnh khắc vượt giới hạn tối đa (200)' using errcode = 'check_violation';
    end if;
    if jsonb_typeof(new.data -> 'fishing' -> 'fishBag') = 'array' and jsonb_array_length(new.data -> 'fishing' -> 'fishBag') > 500 then
      raise exception 'Kho cá vượt giới hạn tối đa (500 con)' using errcode = 'check_violation';
    end if;

    -- Kiểm tra kho đồ không chứa số lượng âm, quá 99.999 hoặc quá 300 mã
    if jsonb_typeof(new.data -> 'inventory') = 'object' then
      for inv_k, inv_v in select * from jsonb_each(new.data -> 'inventory') loop
        inv_cnt := inv_cnt + 1;
        if inv_cnt > 300 then
          raise exception 'Số loại vật phẩm trong kho vượt giới hạn (300)' using errcode = 'check_violation';
        end if;
        if inv_k !~ '^[a-z0-9_]{1,40}$' then
          raise exception 'Mã vật phẩm trong kho không hợp lệ: %', inv_k using errcode = 'check_violation';
        end if;
        if jsonb_typeof(inv_v) <> 'number' or (inv_v #>> '{}')::numeric < 0 or (inv_v #>> '{}')::numeric > 99999 then
          raise exception 'Số lượng vật phẩm % không hợp lệ: %', inv_k, inv_v using errcode = 'check_violation';
        end if;
      end loop;
    end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists nt_saves_guard on public.saves;
create trigger nt_saves_guard before insert or update on public.saves
  for each row execute function public.nt_saves_guard();

-- ================================================================ weekly_scores

create or replace function public.nt_weekly_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  wk date;
  k text;
  v jsonb;
  v_fish_pts bigint;
  v_fish_cm numeric;
begin
  if new.week_key !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'week_key phải dạng YYYY-MM-DD: %', new.week_key using errcode = 'check_violation';
  end if;
  begin
    wk := new.week_key::date;
  exception when others then
    raise exception 'week_key không phải ngày hợp lệ: %', new.week_key using errcode = 'check_violation';
  end;
  if extract(isodow from wk) <> 1 then
    raise exception 'week_key phải là thứ Hai: %', new.week_key using errcode = 'check_violation';
  end if;

  new.name := public.nt_clean_text(new.name, 24);

  if public.nt_is_client() and not public.nt_is_server_write() then
    if tg_op = 'UPDATE' and old.updated_at > now() - interval '1500 milliseconds' then
      raise exception 'Cập nhật bảng điểm quá nhanh, vui lòng đợi giây lát' using errcode = 'P0429';
    end if;
    -- tuần tương lai = gian lận / đồng hồ sai
    if wk > current_date + 1 then
      raise exception 'week_key ở tương lai: %', new.week_key using errcode = 'check_violation';
    end if;
    -- tuần quá cũ: bỏ qua lặng lẽ (save lâu không chơi vẫn còn khoá tuần cũ; không làm hỏng cả lô upsert)
    if wk < current_date - 14 then
      return null;
    end if;
  end if;

  if jsonb_typeof(new.scores) <> 'object' then
    raise exception 'scores phải là object' using errcode = 'check_violation';
  end if;
  for k, v in select * from jsonb_each(new.scores) loop
    if k !~ '^[a-z0-9_]{1,24}$' then
      raise exception 'Tên bảng điểm không hợp lệ: %', k using errcode = 'check_violation';
    end if;
    if public.nt_is_client() and not public.nt_is_server_write()
       and k not in ('gold', 'farm', 'hunt', 'kite', 'fish', 'fish_big') then
      raise exception 'Bảng điểm "%" không nằm trong danh mục cho phép', k using errcode = 'check_violation';
    end if;
    if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric < 0 or (v #>> '{}')::numeric >= 1e12 then
      raise exception 'Điểm "%" không hợp lệ: %', k, v using errcode = 'check_violation';
    end if;

    -- Trần giới hạn điểm hợp lý hàng tuần chống hack bảng xếp hạng
    if public.nt_is_client() and not public.nt_is_server_write() then
      if k = 'farm' and (v #>> '{}')::numeric > 100000 then
        raise exception 'Điểm Nông Dân tuần vượt ngưỡng hợp lệ (% > 100.000)', v using errcode = 'check_violation';
      elsif k = 'hunt' and (v #>> '{}')::numeric > 100000 then
        raise exception 'Điểm Thợ Săn tuần vượt ngưỡng hợp lệ (% > 100.000)', v using errcode = 'check_violation';
      elsif k = 'fish' and (v #>> '{}')::numeric > 50000 then
        raise exception 'Điểm Câu Cá tuần vượt ngưỡng hợp lệ (% > 50.000)', v using errcode = 'check_violation';
      elsif k = 'kite' and (v #>> '{}')::numeric > 20000 then
        raise exception 'Điểm Thả Diều tuần vượt ngưỡng hợp lệ (% > 20.000)', v using errcode = 'check_violation';
      elsif k = 'fish_big' and (v #>> '{}')::numeric > 2000 then
        raise exception 'Điểm Kích Thước Cá tuần vượt ngưỡng hợp lệ (% > 2.000cm)', v using errcode = 'check_violation';
      elsif k = 'gold' and (v #>> '{}')::numeric > 1000000000 then
        raise exception 'Điểm Đại Gia tuần vượt ngưỡng hợp lệ (% > 1.000.000.000)', v using errcode = 'check_violation';
      end if;

      -- Chống nhảy điểm đột biến trong 1 lần đẩy
      if tg_op = 'UPDATE' then
        if k = 'fish' and (v #>> '{}')::numeric > coalesce(case when jsonb_typeof(old.scores -> 'fish') = 'number' then (old.scores ->> 'fish')::numeric else 0 end, 0) + 8000 then
          raise exception 'Điểm Câu Cá tăng đột biến trong 1 lần đồng bộ' using errcode = 'check_violation';
        elsif k = 'gold' and (v #>> '{}')::numeric > coalesce(case when jsonb_typeof(old.scores -> 'gold') = 'number' then (old.scores ->> 'gold')::numeric else 0 end, 0) + 5000000 then
          raise exception 'Điểm Đại Gia tăng đột biến trong 1 lần đồng bộ' using errcode = 'check_violation';
        end if;
      end if;
    end if;
  end loop;

  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.week_key := old.week_key;
  end if;

  -- Tự động đồng bộ điểm câu cá tuần từ catch_log (chống việc client đẩy 0 đè mất điểm thực)
  select coalesce(sum(points), 0)::bigint, coalesce(max(cm), 0)::numeric
    into v_fish_pts, v_fish_cm
    from public.catch_log
   where user_id = new.user_id and week_key = new.week_key;

  if v_fish_pts > 0 then
    new.scores := new.scores || jsonb_build_object(
      'fish', greatest(coalesce((new.scores->>'fish')::bigint, 0), coalesce(case when tg_op = 'UPDATE' then (old.scores->>'fish')::bigint else 0 end, 0), v_fish_pts),
      'fish_big', greatest(coalesce((new.scores->>'fish_big')::numeric, 0), coalesce(case when tg_op = 'UPDATE' then (old.scores->>'fish_big')::numeric else 0 end, 0), v_fish_cm)
    );
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists nt_weekly_guard on public.weekly_scores;
create trigger nt_weekly_guard before insert or update on public.weekly_scores
  for each row execute function public.nt_weekly_guard();

-- hàm trigger/hàm phụ không cho client gọi qua /rpc (trigger vẫn chạy bình thường)
revoke all on function public.nt_is_client() from public, anon, authenticated;
revoke all on function public.nt_is_server_write() from public, anon, authenticated;
revoke all on function public.nt_clean_text(text, int) from public, anon, authenticated;
revoke all on function public.nt_auth_user_check() from public, anon, authenticated;
revoke all on function public.nt_auth_user_lock() from public, anon, authenticated;
revoke all on function public.nt_auth_user_created() from public, anon, authenticated;
revoke all on function public.nt_players_guard() from public, anon, authenticated;
revoke all on function public.nt_saves_guard() from public, anon, authenticated;
revoke all on function public.nt_weekly_guard() from public, anon, authenticated;

-- ================================================================ CHECK (NOT VALID rồi thử VALIDATE → dữ liệu cũ sai không làm hỏng lần chạy)

alter table public.players drop constraint if exists players_username_format;
alter table public.players add constraint players_username_format check (username ~ '^[a-z0-9_]{3,16}$') not valid;
alter table public.players drop constraint if exists players_name_len;
alter table public.players add constraint players_name_len check (char_length(name) <= 24) not valid;
alter table public.players drop constraint if exists players_level_range;
alter table public.players add constraint players_level_range check (level between 1 and 999) not valid;

alter table public.saves drop constraint if exists saves_data_object;
alter table public.saves add constraint saves_data_object check (jsonb_typeof(data) = 'object') not valid;
alter table public.saves drop constraint if exists saves_data_size;
alter table public.saves add constraint saves_data_size check (pg_column_size(data) < 512 * 1024) not valid;

alter table public.weekly_scores drop constraint if exists weekly_week_key_format;
alter table public.weekly_scores add constraint weekly_week_key_format check (week_key ~ '^\d{4}-\d{2}-\d{2}$') not valid;
alter table public.weekly_scores drop constraint if exists weekly_scores_shape;
alter table public.weekly_scores add constraint weekly_scores_shape
  check (jsonb_typeof(scores) = 'object' and public.nt_jsonb_key_count(scores) <= 20) not valid;
alter table public.weekly_scores drop constraint if exists weekly_name_len;
alter table public.weekly_scores add constraint weekly_name_len check (char_length(name) <= 24) not valid;

do $$
declare c record;
begin
  for c in
    select conrelid::regclass::text as tbl, conname from pg_constraint
    where conrelid in ('public.players'::regclass, 'public.saves'::regclass, 'public.weekly_scores'::regclass)
      and contype = 'c' and not convalidated
  loop
    begin
      execute format('alter table %s validate constraint %I', c.tbl, c.conname);
    exception when check_violation then
      raise notice 'Giữ NOT VALID: %.% (dữ liệu cũ vi phạm, dòng mới vẫn bị kiểm tra)', c.tbl, c.conname;
    end;
  end loop;
end $$;

-- ================================================================ BACKFILL: tài khoản tạo trước khi có trigger chưa có dòng players

insert into public.players (user_id, username, name, level)
select u.id,
       coalesce(u.raw_user_meta_data ->> 'username', split_part(u.email, '@', 1)),
       left(coalesce(s.data #>> '{profile,name}', ''), 24),
       least(999, greatest(1, coalesce(case when s.data #>> '{player,level}' ~ '^\d{1,6}$'
                                            then (s.data #>> '{player,level}')::int end, 1)))
from auth.users u
left join public.saves s on s.user_id = u.id
where not exists (select 1 from public.players p where p.user_id = u.id)
  and coalesce(u.raw_user_meta_data ->> 'username', split_part(u.email, '@', 1)) ~ '^[a-z0-9_]{3,16}$'
on conflict do nothing;

-- ================================================================ QUYỀN: ai đăng nhập cũng xem được BXH, chỉ sửa được dòng của mình

alter table public.saves enable row level security;
alter table public.players enable row level security;
alter table public.weekly_scores enable row level security;

-- chưa đăng nhập (anon) không được gì; đã đăng nhập chỉ select/insert/update — không xoá được
revoke all on table public.saves, public.players, public.weekly_scores from public, anon;
revoke all on table public.saves, public.players, public.weekly_scores from authenticated;
grant select, insert, update on table public.saves, public.players, public.weekly_scores to authenticated;

drop policy if exists "save: đọc của mình" on public.saves;
drop policy if exists "save: ghi của mình" on public.saves;
drop policy if exists "save: sửa của mình" on public.saves;
create policy "save: đọc của mình" on public.saves for select to authenticated using (auth.uid() = user_id);
create policy "save: ghi của mình" on public.saves for insert to authenticated with check (auth.uid() = user_id);
create policy "save: sửa của mình" on public.saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "player: xem tất cả" on public.players;
drop policy if exists "player: ghi của mình" on public.players;
drop policy if exists "player: sửa của mình" on public.players;
create policy "player: xem tất cả" on public.players for select to authenticated using (true);
create policy "player: ghi của mình" on public.players for insert to authenticated with check (auth.uid() = user_id);
create policy "player: sửa của mình" on public.players for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "week: xem tất cả" on public.weekly_scores;
drop policy if exists "week: ghi của mình" on public.weekly_scores;
drop policy if exists "week: sửa của mình" on public.weekly_scores;
create policy "week: xem tất cả" on public.weekly_scores for select to authenticated using (true);
create policy "week: ghi của mình" on public.weekly_scores for insert to authenticated with check (auth.uid() = user_id);
create policy "week: sửa của mình" on public.weekly_scores for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- (cố ý KHÔNG có policy delete nào)
