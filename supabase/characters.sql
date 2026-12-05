-- Thiên Đường Câu Cá · Hồ Thanh Bình — Bảng Nhân Vật (tối đa 3 ô nhân vật / tài khoản)
-- Chạy qua `npm run db:apply` (idempotent, an toàn chạy lại nhiều lần, tự động backfill từ `saves` cũ).

create table if not exists public.characters (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  slot        smallint not null check (slot between 1 and 3),
  name        text not null check (char_length(trim(name)) between 2 and 16),
  gender      text not null default 'm' check (gender in ('m', 'f')),
  appearance  jsonb not null default '{}'::jsonb,
  cosmetics   jsonb not null default '{}'::jsonb,
  rod_id      text not null default 'rod_bamboo',
  reel_id     text not null default 'reel_wood',
  bobber_id   text not null default 'bobber_classic',
  level       int not null default 1 check (level between 1 and 100),
  xp          int not null default 0 check (xp >= 0),
  gold        bigint not null default 1200 check (gold >= 0),
  gems        int not null default 30 check (gems >= 0),
  fish_count  int not null default 0 check (fish_count >= 0),
  biggest_cm  numeric(8,1) not null default 0 check (biggest_cm >= 0),
  save_data   jsonb not null default '{}'::jsonb,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, slot)
);

create index if not exists characters_user_active_idx on public.characters (user_id, is_active);

-- Bảo vệ tính hợp lệ, chống gian lận chỉ số/BXH & khóa cố định 1 nhân vật/tài khoản
create or replace function public.nt_characters_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  sec_diff numeric;
  max_gold_gain numeric;
  max_gems_gain numeric;
  sd_gold numeric;
  sd_gems numeric;
  sd_lvl int;
  old_chibi text;
begin
  new.name := public.nt_clean_text(new.name, 16);
  if char_length(new.name) < 2 or char_length(new.name) > 16 then
    raise exception 'Tên nhân vật phải dài từ 2 đến 16 ký tự' using errcode = 'check_violation';
  end if;

  if jsonb_typeof(new.appearance) <> 'object' then
    new.appearance := '{}'::jsonb;
  end if;
  if jsonb_typeof(new.cosmetics) <> 'object' then
    new.cosmetics := '{}'::jsonb;
  end if;
  if jsonb_typeof(new.save_data) <> 'object' then
    new.save_data := '{}'::jsonb;
  end if;

  if pg_column_size(new.save_data) >= 512 * 1024 then
    raise exception 'Dữ liệu nhân vật vượt quá giới hạn cho phép' using errcode = 'check_violation';
  end if;

  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;

  if public.nt_is_client() and not public.nt_is_server_write() then
    if lower(new.name) ~ '(^|[\s\[\(])(admin|administrator|gm|gamemaster|system|moderator|support)([\s\]\)]|$)' then
      raise exception 'Tên nhân vật chứa từ khóa hệ thống bị cấm' using errcode = 'check_violation';
    end if;

    -- Chặn chỉ số vượt trần vật lý của game (chống fake Top 1 BXH Rich)
    if new.gold < 0 or new.gold > 1000000000000 then
      raise exception 'Số dư vàng nhân vật không hợp lệ' using errcode = 'check_violation';
    end if;
    if new.gems < 0 or new.gems > 10000000 then
      raise exception 'Số dư kim cương nhân vật không hợp lệ' using errcode = 'check_violation';
    end if;
    if new.xp < 0 or new.xp > 500000 then
      raise exception 'XP nhân vật không hợp lệ' using errcode = 'check_violation';
    end if;
    if new.biggest_cm < 0 or new.biggest_cm > 2000 then
      raise exception 'Kỷ lục kích thước cá không hợp lệ (% > 2000cm)', new.biggest_cm using errcode = 'check_violation';
    end if;
    if new.fish_count < 0 or new.fish_count > 10000000 then
      raise exception 'Số cá nhân vật không hợp lệ' using errcode = 'check_violation';
    end if;

    -- Xác thực save_data bên trong characters (chặn dùng characters.save_data lách guard của saves)
    sd_gold := case when jsonb_typeof(new.save_data -> 'gold') = 'number' then (new.save_data ->> 'gold')::numeric else 0 end;
    sd_gems := case when jsonb_typeof(new.save_data -> 'gems') = 'number' then (new.save_data ->> 'gems')::numeric else 0 end;
    sd_lvl  := case when jsonb_typeof(new.save_data -> 'player' -> 'level') = 'number' then floor((new.save_data -> 'player' ->> 'level')::numeric)::int else 1 end;
    if sd_gold < 0 or sd_gold > 1000000000000 or sd_gems < 0 or sd_gems > 10000000 or sd_lvl < 1 or sd_lvl > 100 then
      raise exception 'Dữ liệu save_data nhân vật vượt ngưỡng cho phép' using errcode = 'check_violation';
    end if;

    if tg_op = 'INSERT' then
      -- Mỗi tài khoản chỉ có đúng 1 nhân vật cố định ở ô #1
      if new.slot <> 1 then
        raise exception 'Chỉ được tạo nhân vật ở ô cố định #1' using errcode = 'check_violation';
      end if;
      if exists (select 1 from public.characters c where c.user_id = new.user_id) then
        raise exception 'Tài khoản đã có nhân vật cố định, không thể tạo thêm!' using errcode = 'check_violation';
      end if;
      if new.level > 50 or sd_lvl > 50
         or ((new.gold > 2000000 or sd_gold > 2000000)
             and not exists (select 1 from public.wallets w where w.user_id = new.user_id and w.gold >= greatest(new.gold, sd_gold)))
         or ((new.gems > 5000 or sd_gems > 5000)
             and not exists (select 1 from public.wallets w where w.user_id = new.user_id and w.gems >= greatest(new.gems, sd_gems))) then
        raise exception 'Chỉ số khởi tạo nhân vật vượt ngưỡng cho phép' using errcode = 'check_violation';
      end if;
    else
      -- Chống spam update liên tục
      if old.updated_at > now() - interval '1000 milliseconds' then
        raise exception 'Cập nhật nhân vật quá nhanh, vui lòng đợi giây lát' using errcode = 'P0429';
      end if;
      -- Khóa danh tính cố định (slot, tên, giới tính, chibiId) sau khi tạo
      new.slot := old.slot;
      new.name := old.name;
      new.gender := old.gender;
      old_chibi := nullif(old.appearance ->> 'chibiId', '');
      if old_chibi is not null then
        new.appearance := jsonb_set(new.appearance, '{chibiId}', to_jsonb(old_chibi), true);
      end if;

      -- Chống nhảy vọt chỉ số trên bảng characters
      if new.level < old.level or new.level > old.level + 5 then
        raise exception 'Cấp độ nhân vật thay đổi bất thường (% -> %)', old.level, new.level using errcode = 'check_violation';
      end if;
      if new.fish_count < old.fish_count or new.fish_count > old.fish_count + 500 then
        raise exception 'Số cá nhân vật thay đổi bất thường (% -> %)', old.fish_count, new.fish_count using errcode = 'check_violation';
      end if;
      sec_diff := greatest(1, least(3600, extract(epoch from (now() - old.updated_at))));
      max_gold_gain := 1500000 + (sec_diff * 35000);
      if new.gold > old.gold and (new.gold - old.gold) > max_gold_gain then
        raise exception 'Số dư vàng nhân vật tăng bất thường' using errcode = 'check_violation';
      end if;
      max_gems_gain := 250 + round(sec_diff * 1.0);
      if new.gems > old.gems and (new.gems - old.gems) > max_gems_gain then
        -- Cho phép đồng bộ lên characters nếu số kim cương mới không vượt quá ví server (ví dụ vừa đổi Giftcode)
        if not exists (select 1 from public.wallets w where w.user_id = new.user_id and w.gems >= new.gems) then
          raise exception 'Số dư kim cương nhân vật tăng bất thường' using errcode = 'check_violation';
        end if;
      end if;
    end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists nt_characters_guard on public.characters;
create trigger nt_characters_guard before insert or update on public.characters
  for each row execute function public.nt_characters_guard();

revoke all on function public.nt_characters_guard() from public, anon, authenticated;

-- Backfill: mọi tài khoản đã có nhân vật trong `saves` sẽ tự động nhận Ô nhân vật #1 (is_active = true)
insert into public.characters (
  user_id, slot, name, gender, appearance, cosmetics,
  rod_id, reel_id, bobber_id, level, xp, gold, gems, fish_count, biggest_cm,
  save_data, is_active, updated_at
)
select
  s.user_id,
  1,
  left(greatest(coalesce(nullif(trim(s.data #>> '{profile,name}'), ''), p.name, p.username, 'Cần Thủ'), 'Cần Thủ'), 16),
  case when (s.data #>> '{profile,gender}') = 'f' then 'f' else 'm' end,
  coalesce(s.data -> 'profile', '{}'::jsonb),
  coalesce(s.data -> 'cosmetics', '{}'::jsonb),
  coalesce(nullif(s.data #>> '{fishingGear,rod}', ''), 'rod_bamboo'),
  coalesce(nullif(s.data #>> '{fishingGear,reel}', ''), 'reel_wood'),
  coalesce(nullif(s.data #>> '{fishingGear,bobber}', ''), 'bobber_classic'),
  least(100, greatest(1, coalesce((s.data #>> '{player,level}')::int, p.level, 1))),
  greatest(0, coalesce((s.data #>> '{player,xp}')::int, 0)),
  greatest(0, coalesce((s.data ->> 'gold')::bigint, 1200)),
  greatest(0, coalesce((s.data ->> 'gems')::int, 30)),
  greatest(0, coalesce((s.data #>> '{stats,fish}')::int, 0)),
  greatest(0, coalesce((s.data #>> '{fishing,biggest,cm}')::numeric, 0)),
  s.data,
  true,
  s.updated_at
from public.saves s
left join public.players p on p.user_id = s.user_id
where (s.data #>> '{profile,created}') = 'true'
  and not exists (select 1 from public.characters c where c.user_id = s.user_id)
on conflict (user_id, slot) do nothing;

-- RLS: mỗi tài khoản chỉ đọc/tạo/sửa nhân vật cố định của chính mình (KHÔNG cấp quyền xóa!)
alter table public.characters enable row level security;

revoke all on table public.characters from public, anon;
revoke all on table public.characters from authenticated;
grant select, insert, update on table public.characters to authenticated;

drop policy if exists "characters: đọc của mình" on public.characters;
drop policy if exists "characters: tạo của mình" on public.characters;
drop policy if exists "characters: sửa của mình" on public.characters;
drop policy if exists "characters: xóa của mình" on public.characters;

create policy "characters: đọc của mình" on public.characters
  for select to authenticated using (auth.uid() = user_id);
create policy "characters: tạo của mình" on public.characters
  for insert to authenticated with check (auth.uid() = user_id);
create policy "characters: sửa của mình" on public.characters
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Khử trùng tên cũ (nếu có trước khi tạo unique index) để migration luôn an toàn 100%
do $$
declare
  rec record;
  suffix int := 1;
begin
  for rec in
    select id, name, row_number() over (partition by lower(btrim(name)) order by created_at asc, id asc) as rn
    from public.characters
  loop
    if rec.rn > 1 then
      suffix := rec.rn;
      while exists (select 1 from public.characters where lower(btrim(name)) = lower(left(btrim(rec.name), 13) || '_' || suffix)) loop
        suffix := suffix + 1;
      end loop;
      update public.characters
        set name = left(btrim(rec.name), 13) || '_' || suffix
      where id = rec.id;
    end if;
  end loop;
end $$;

-- Đảm bảo tên nhân vật là DUY NHẤT trên toàn máy chủ (không phân biệt hoa/thường & khoảng trắng)
create unique index if not exists characters_name_lower_unique
  on public.characters (lower(btrim(name)));

-- RPC kiểm tra tên nhân vật đã tồn tại hay chưa (bỏ qua RLS an toàn, chỉ trả true/false, không lộ dữ liệu người khác)
create or replace function public.check_character_name_available(
  p_name text,
  p_exclude_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_norm text;
begin
  perform public.nt_uid();
  v_norm := lower(public.nt_clean_text(p_name, 16));
  if char_length(v_norm) < 2 or char_length(v_norm) > 16 then
    return false;
  end if;
  return not exists (
    select 1
    from public.characters c
    where lower(btrim(c.name)) = v_norm
      and (p_exclude_id is null or c.id <> p_exclude_id)
  );
end $$;

revoke all on function public.check_character_name_available(text, uuid) from public, anon;
grant execute on function public.check_character_name_available(text, uuid) to authenticated;
