import type { DragEvent } from 'react'
import { hoursLabel } from '../../domain/calendar'
import { subjectKey, type Dataset, type Subject } from '../../domain/model'
import { entrySubject, isPlannable, weekCandidates, type GoalRow, type weekSummary } from '../../domain/planning'
import { GoalProgress } from './controls'
import './WeeklyGoals.css'

const statusOrder = { remaining: 0, scheduled: 1, unset: 2, completed: 3 }

function goalStatus(row: GoalRow): keyof typeof statusOrder {
  if (row.current.reached) return 'completed'
  return row.budget > 0 ? 'remaining' : 'scheduled'
}

export function WeeklyGoals({ week, data, now, draggable, onDragStart, onDragEnd }: {
  week: ReturnType<typeof weekSummary>; data: Dataset; now: string; draggable: boolean;
  onDragStart: (event: DragEvent, subject: Subject) => void; onDragEnd: () => void;
}) {
  const goals = week.items.filter(row => row.item.status === 'active')
  const cards = [
    ...goals.map(row => ({ row, subject: row.item, entry: row.entry, status: goalStatus(row) })),
    ...weekCandidates(data, week.week, now).map(entry => ({ row: null, subject: entrySubject(entry), entry, status: 'unset' as const })),
  ].sort((a, b) => statusOrder[a.status] - statusOrder[b.status])
  return <section className="board-goals" aria-label="日程中的本周目标">
    <div className="board-goals-header">
      <h2>本周目标</h2><a href="#planning">{goals.length ? '查看本周目标' : '设定本周目标'}</a>
    </div>
    {cards.length > 0 && <div className="board-goals-items">
      {cards.map(({ row, subject, entry, status }) => {
        const canDrag = draggable && !!entry && isPlannable(entry, data)
        return <article key={subjectKey(subject)} className={`board-goal board-goal-${status}`} draggable={canDrag}
          title={canDrag ? '拖到日程时段新增安排' : undefined}
          onDragStart={canDrag ? event => onDragStart(event, subject) : undefined} onDragEnd={canDrag ? onDragEnd : undefined}>
          <div className="board-goal-heading">
            <h3>{entry?.title}</h3>
            <span className="board-goal-details">
              {status === 'completed' && <strong className="board-goal-completion">目标已完成</strong>}
              {!row ? <span>待设目标</span> : row.budget === 0 ? <span>已排满</span> :
                <span className={row.budget < 0 ? 'warning-text' : ''}>
                  {row.budget < 0 ? '超出预算' : '预算剩余'} <strong>{hoursLabel(Math.abs(row.budget))}</strong>
                </span>}
            </span>
          </div>
          {row && <GoalProgress row={row} />}
        </article>
      })}
    </div>}
  </section>
}
