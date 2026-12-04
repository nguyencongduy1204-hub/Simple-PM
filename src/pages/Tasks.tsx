import { useState } from 'react';
import { saveTask, STATUSES, type Project, type Task } from '../db';
import { Avatar, DueBadge, PriorityBadge, Select, StatusBadge, TimerButton, type Draft } from '../ui';

const SORTS: Record<string, (a: Task, b: Task) => number> = {
  due: (a, b) => (a.due || '9999').localeCompare(b.due || '9999'),
  priority: (a, b) => b.priority - a.priority,
  created: (a, b) => b.createdAt - a.createdAt,
};

export default function Tasks({ tasks, projects, open }: { tasks: Task[]; projects: Project[]; open: (d: Draft) => void }) {
  const [f, setF] = useState({ status: '', sort: 'due' });
  const pMap = new Map(projects.map(p => [p.id, p]));
  const rows = tasks.filter(t => !f.status || t.status === f.status).sort(SORTS[f.sort]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Select className="w-40" value={f.status} onChange={v => setF({ ...f, status: v })}
          options={[{ value: '', label: 'Mọi trạng thái' }, ...STATUSES.map(s => ({ value: s.id as string, label: s.label }))]} />
        <Select className="w-48" value={f.sort} onChange={v => setF({ ...f, sort: v })}
          options={[{ value: 'due', label: 'Sắp xếp: Hạn chót' }, { value: 'priority', label: 'Sắp xếp: Ưu tiên' }, { value: 'created', label: 'Sắp xếp: Mới tạo' }]} />
      </div>
      <div className="card divide-y divide-zinc-100">
        {rows.map(t => (
          <div key={t.id} className="flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-zinc-50" onClick={() => open(t)}>
            <input type="checkbox" className="size-[18px] accent-zinc-900" checked={t.status === 'done'} onClick={e => e.stopPropagation()}
              onChange={e => saveTask({ ...t, status: e.target.checked ? 'done' : 'todo' })} />
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <span className={`truncate font-medium ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>{t.title}</span>
              {t.tags.map(g => <span key={g} className="shrink-0 text-sm text-zinc-500">#{g}</span>)}
            </span>
            <span className="flex w-44 shrink-0 items-center gap-2 text-sm text-zinc-500">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: pMap.get(t.projectId)?.color }} /><span className="truncate">{pMap.get(t.projectId)?.name}</span>
            </span>
            <span className="w-24 shrink-0"><StatusBadge s={t.status} /></span>
            <TimerButton t={t} />
            <span className="w-24 shrink-0"><PriorityBadge p={t.priority} /></span>
            <span className="w-14 shrink-0"><DueBadge t={t} /></span>
            <span className="w-6 shrink-0">{t.assignee && <Avatar name={t.assignee} />}</span>
          </div>
        ))}
        {!rows.length && <p className="p-8 text-center text-sm text-zinc-400">Không có task nào.</p>}
      </div>
    </div>
  );
}
