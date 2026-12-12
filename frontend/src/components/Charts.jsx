import { useState } from 'react';
import { formatCurrency } from '../utils/formatters';

export function CashflowBarChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(
    1000,
    ...data.flatMap((d) => [d.income || 0, d.expenses || 0])
  );

  const chartHeight = 190;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          marginBottom: 14,
          fontSize: 12,
          color: 'var(--text-secondary)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              background: '#059669',
              display: 'inline-block',
            }}
          />
          Income
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              background: '#6366f1',
              display: 'inline-block',
            }}
          />
          Expenses
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(data.length, 1)}, minmax(0, 1fr))`,
          gap: 'clamp(4px, 1.5vw, 12px)',
          alignItems: 'end',
          height: chartHeight + 36,
          paddingTop: 12,
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        {data.map((item, idx) => {
          const incHeight = Math.round(((item.income || 0) / maxVal) * chartHeight);
          const expHeight = Math.round(((item.expenses || 0) / maxVal) * chartHeight);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={item.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                position: 'relative',
              }}
            >
              {isHovered && (
                <div
                  style={{
                    position: 'absolute',
                    top: -10,
                    background: '#0f172a',
                    color: '#fff',
                    fontSize: 11,
                    padding: '5px 8px',
                    borderRadius: 6,
                    whiteSpace: 'nowrap',
                    zIndex: 10,
                    boxShadow: 'var(--shadow-md)',
                  }}
                >
                  +{formatCurrency(item.income)} / -{formatCurrency(item.expenses)}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 5,
                  height: chartHeight,
                }}
              >
                <div
                  title={`Income: ${formatCurrency(item.income)}`}
                  style={{
                    width: 'clamp(10px, 2.4vw, 16px)',
                    height: Math.max(incHeight, 6),
                    background: '#059669',
                    borderRadius: '5px 5px 0 0',
                    transition: 'height 0.25s ease',
                    opacity: hoveredIdx === null || isHovered ? 1 : 0.6,
                  }}
                />
                <div
                  title={`Expenses: ${formatCurrency(item.expenses)}`}
                  style={{
                    width: 'clamp(10px, 2.4vw, 16px)',
                    height: Math.max(expHeight, 6),
                    background: '#6366f1',
                    borderRadius: '5px 5px 0 0',
                    transition: 'height 0.25s ease',
                    opacity: hoveredIdx === null || isHovered ? 1 : 0.6,
                  }}
                />
              </div>

              <span
                style={{
                  fontSize: 12,
                  color: isHovered ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontWeight: isHovered ? 600 : 500,
                }}
              >
                {item.month}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DONUT_COLORS = ['#059669', '#4f46e5', '#d97706', '#0284c7', '#e11d48', '#8b5cf6'];

export function SpendingDonutChart({ items = [] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 22,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ position: 'relative', width: 150, height: 150, flexShrink: 0 }}>
        <svg viewBox="0 0 150 150" width="150" height="150">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth="18"
          />
          {items.map((item, idx) => {
            const pct = item.value / total;
            const dashArray = `${pct * circumference} ${circumference}`;
            const dashOffset = -cumulativePercent * circumference;
            cumulativePercent += pct;
            return (
              <circle
                key={item.label}
                cx="75"
                cy="75"
                r={radius}
                fill="transparent"
                stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                strokeWidth="18"
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 75 75)"
              />
            );
          })}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total</span>
          <strong className="tabular-nums" style={{ fontSize: 15 }}>
            {formatCurrency(total)}
          </strong>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 160 }}>
        {items.map((item, idx) => {
          const pct = Math.round((item.value / total) * 100);
          return (
            <div
              key={item.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 13,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: DONUT_COLORS[idx % DONUT_COLORS.length],
                  }}
                />
                {item.label}
              </span>
              <span className="tabular-nums" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                {formatCurrency(item.value)} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
