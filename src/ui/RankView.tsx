import { useEffect, useState } from 'react';
import { WEEK_REWARDS } from '../game/config/meta';
import {
  ACTIVE_TITLE_BOARDS,
  BOARDS,
  MIN_BOARD_SCORE_FOR_TITLE,
  TIER_NAME,
  TITLE_BY_ID,
  TOP_TITLE_COUNT,
  getTitleStyle,
  topTitleId,
  type BoardId,
} from '../game/config/titles';
import { weekRewardGems } from '../game/logic/meta';
import { boardEntries, lastWeekRank, playerRank } from '../game/logic/ranks';
import { WEEK_MS, fmt, fmtTime, weekStart } from '../game/utils';
import { useGame } from '../store';
import { BoardSource } from './AuthPanel';
import { TitleBadge } from './TitleBadge';
import { refreshBoards } from '../services/online';

const MEDALS = ['🥇', '🥈', '🥉'];

export function RankView() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const [tab, setTab] = useState<BoardId>('gold');

  useEffect(() => {
    void refreshBoards();
  }, [tab]);

  const b = BOARDS.find((x) => x.id === tab)!;
  const board = boardEntries(g, now, tab);
  const myRank = playerRank(g, now, tab);
  const last = b.weekly ? lastWeekRank(g, tab) : 0;
  const myScore = board.find((e) => e.isPlayer)!.score;

  return (
    <>
      <div className="tabs rank-tabs">
        {BOARDS.map((x) => (
          <button key={x.id} className={`tab-btn ${tab === x.id ? 'on' : ''}`} onClick={() => setTab(x.id)}>
            {x.icon} {x.name}
          </button>
        ))}
      </div>

      <section className="card">
        <h2>
          {b.icon} Bảng {b.name}
        </h2>
        <p className="muted small">
          {b.desc}.{' '}
          {b.weekly ? (
            <>
              Chốt bảng sau <b>{fmtTime(weekStart(now) + WEEK_MS - now)}</b>.
            </>
          ) : (
            'Bảng không reset.'
          )}
        </p>
        <div className="my-rank">
          <div>
            <small>Hạng của bạn</small>
            <b>{myRank ? `#${myRank}` : '—'}</b>
          </div>
          <div>
            <small>{b.weekly ? 'Tuần này' : 'Hiện tại'}</small>
            <b>
              {b.icon} {fmt(myScore)} {b.unit}
            </b>
          </div>
          {tab === 'gold' ? (
            <div>
              <small>Thưởng hiện tại</small>
              <b>💎 {weekRewardGems(myRank || 99)}</b>
            </div>
          ) : (
            <div>
              <small>Tuần trước</small>
              <b>{last ? `#${last}` : '—'}</b>
            </div>
          )}
        </div>
        {tab === 'gold' && (
          <div className="chips">
            {WEEK_REWARDS.map((r) => (
              <span key={r.top} className="chip static">
                Top {r.top}: 💎{r.gems}
              </span>
            ))}
          </div>
        )}

        <div className="row between top-titles-header">
          <h3 className="small">
            🏷️ Tranh Đua Danh Hiệu Top {TOP_TITLE_COUNT}
            {!ACTIVE_TITLE_BOARDS.includes(tab) ? ' (Không phát danh hiệu)' : ''}
          </h3>
          <small className="muted">Cập nhật theo thời gian thực · Cần đạt ngưỡng điểm tối thiểu</small>
        </div>
        <div className="top-titles">
          {b.titles.slice(0, TOP_TITLE_COUNT).map((_, i) => {
            const rank = i + 1;
            const t = TITLE_BY_ID[topTitleId(tab, rank)];
            const st = getTitleStyle(t);
            const minScore = MIN_BOARD_SCORE_FOR_TITLE[tab]?.[i] ?? 0;
            const holder = board[i];
            const hasHolder = holder && holder.score > 0 && holder.score >= minScore;
            const isMe = hasHolder && holder.isPlayer;
            const targetScore = hasHolder ? holder.score : minScore;
            const diff = myScore < targetScore ? targetScore - myScore : 0;
            const passed = myRank > 0 && myRank < rank && myScore >= minScore;

            return (
              <div
                key={t.id}
                className={`top-title-card t-${t.tier} ${isMe ? 'is-me' : ''}`}
                style={{ ['--tc' as string]: st.accent }}
              >
                {/* Dòng 1: Thứ hạng, Huy hiệu Danh hiệu & Bậc phẩm */}
                <div className="top-title-head">
                  <span className="pos">{MEDALS[i] ?? `#${rank}`}</span>
                  <TitleBadge title={t} size="sm" locked={!ACTIVE_TITLE_BOARDS.includes(tab)} />
                  <span className="tier-tag">{TIER_NAME[t.tier]}</span>
                </div>

                {/* Dòng 2: Người đang nắm giữ & Tình hình tranh đua */}
                <div className="top-title-holder">
                  <div className="holder-info">
                    <span className="holder-label">Đang nắm giữ:</span>
                    {hasHolder ? (
                      <span className={`holder-name ${isMe ? 'me' : ''}`}>
                        {isMe ? '👑 Bạn' : `👤 ${holder.name}`}
                        <span className="holder-score">
                          {b.icon} {fmt(holder.score)} {b.unit}
                        </span>
                      </span>
                    ) : (
                      <span className="holder-empty">
                        Chưa đạt mốc ({fmt(minScore)} {b.unit})
                      </span>
                    )}
                  </div>

                  <div className="race-status">
                    {isMe ? (
                      <span className="race-badge leader">
                        {rank === 1 ? '🔥 Bạn đang dẫn đầu Top 1!' : '🔥 Bạn đang giữ Top!'}
                      </span>
                    ) : passed ? (
                      <span className="race-badge passed">✓ Bạn đã vượt qua</span>
                    ) : diff > 0 ? (
                      <span className="race-badge chase" title={`Cần thêm +${fmt(diff)} ${b.unit}`}>
                        ⚔️ Thiếu <b>{fmt(diff)}</b> {b.unit}
                      </span>
                    ) : (
                      <span className="race-badge open">⚡ Đủ điều kiện tranh Top!</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="small muted">
          Chỉ Top 1–{TOP_TITLE_COUNT} đạt mốc điểm tối thiểu trên Bảng Câu Cá &amp; Tài Phú mới nhận danh hiệu độc quyền. Bị vượt qua sẽ lập tức chuyển giao.
        </p>
      </section>

      <section className="card">
        <ol className="board">
          {board.filter((e) => e.score > 0).map((e, i) => (
            <li key={`${i}-${e.name}`} className={e.isPlayer ? 'me' : ''}>
              <span className="pos">{MEDALS[i] ?? i + 1}</span>
              <span className="grow">
                {e.name}{' '}
                {i < TOP_TITLE_COUNT &&
                  ACTIVE_TITLE_BOARDS.includes(tab) &&
                  e.score >= (MIN_BOARD_SCORE_FOR_TITLE[tab]?.[i] ?? 0) && (
                    <TitleBadge title={topTitleId(tab, i + 1)} size="xs" />
                  )}
              </span>
              <b>
                {b.icon} {fmt(e.score)}
              </b>
            </li>
          ))}
          {board.filter((e) => e.score > 0).length === 0 && (
            <p className="muted small center" style={{ padding: '16px 0' }}>
              Tuần này chưa có ai ghi điểm — hãy là người đầu tiên bứt phá ghi tên lên Bảng Vinh Danh!
            </p>
          )}
        </ol>
      </section>
      <BoardSource offline="" />
    </>
  );
}
