import { useState } from 'react';
import { getPlantById, getPlantImagePath } from '../config/plants.js';
import { computeStreakStats } from '../utils/streak.js';
import { formatDuration, formatSessionDate } from '../utils/time.js';

/**
 * Displays the user's personal streak summary and session history
 * (combining solo sessions and completed/early group sessions when signed in).
 */
export default function StreakAndHistory({ sessions, isGuest }) {
  const [showAll, setShowAll] = useState(false);
  const stats = computeStreakStats(sessions);

  const sortedSessions = [...sessions].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
  const visibleSessions = showAll ? sortedSessions : sortedSessions.slice(0, 8);

  return (
    <section className="card" aria-labelledby="streak-heading">
      <div className="garden-header">
        <h2 id="streak-heading" className="card-title">
          Streak &amp; History
        </h2>
        <p className="garden-summary">
          {isGuest ? 'Saved in this browser' : 'Synced across devices'}
        </p>
      </div>

      <div className="streak-stats-grid">
        <div className="stat-box">
          <span className="stat-value">
            {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
          </span>
          <span className="stat-label">Current streak</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">
            {stats.longestStreak} {stats.longestStreak === 1 ? 'day' : 'days'}
          </span>
          <span className="stat-label">Best streak</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{stats.completedCount}</span>
          <span className="stat-label">Completed</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{formatDuration(stats.totalFocusSeconds)}</span>
          <span className="stat-label">Total focus</span>
        </div>
      </div>

      {sortedSessions.length === 0 ? (
        <p className="history-empty">
          Your completed and early-stopped sessions will appear here.
        </p>
      ) : (
        <>
          <ul id="history-list" className="history-list">
            {visibleSessions.map((item) => {
              const plantMeta = getPlantById(item.type);
              const isFull = item.stage === 'full' || item.outcome === 'completed';
              return (
                <li key={item.id} className="history-row">
                  <img
                    src={getPlantImagePath(item.type, isFull ? 'full' : 'sprout')}
                    alt=""
                    className="history-thumb"
                  />
                  <div className="history-main">
                    <span className="history-title">
                      {plantMeta.name} · {isFull ? 'Full bloom' : 'Sprout'}
                    </span>
                    <span className="history-meta">
                      {formatSessionDate(item.completedAt)} ·{' '}
                      {formatDuration(item.durationSeconds)}
                    </span>
                  </div>
                  <span className="history-source">
                    {item.sourceLabel || 'Solo'}
                  </span>
                </li>
              );
            })}
          </ul>

          {sortedSessions.length > 8 && (
            <button
              type="button"
              className="btn btn-secondary btn-compact history-toggle-btn"
              aria-expanded={showAll}
              aria-controls="history-list"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Show fewer'
                : `Show all ${sortedSessions.length} sessions`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
