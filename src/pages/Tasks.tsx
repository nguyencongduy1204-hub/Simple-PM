import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PRIORITIES, saveTask, STATUSES, type Task } from '../db';
import { Avatar, DueBadge, PriorityBadge, Select, StatusBadge, TimerButton, useProjects, useTasks, type Draft } from '../ui';

const SORTS: Record<string, (a: Task, b: Task) => number> = {
  due: (a, b) => (a.due || '9999').localeCompare(b.due || '9999'),
  priority: (a, b) => b.priority - a.priority,
  created: (a, b) => b.createdAt - a.createdAt,
};

export default function Tasks() {
  const setDraft = useOutletContext<(d: Draft) => void>();
  const projects = useProjects();
  const tasks = useTasks();
  const [f, setF] = useState({ q: '', project: '', status: '', priority: '', sort: 'due' });
  const set = (p: Partial<typeof f>) => setF(s => ({ ...s, ...p }));
  const pMap = new Map(projects.map(p => [p.id, p]));
  const q = f.q.toLowerCase();

  const rows = tasks.filter(t =>
    (!q || t.title.toLowerCase().includes(q) || t.tags.some(g => g.toLowerCase().includes(q))) &&
    (!f.project || t.projectId === f.project) &&
    (!f.status || t.status === f.status) &&
    (!f.priority || t.priority === +f.priority),
  ).sort(SORTS[f.sort]);

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold">Tất cả task</h1>
      <div className="mb-5 flex flex-wrap gap-2.5">
        <div className="relative min-w-60 flex-1">
          <Search size={18} className="absolute top-2.5 left-3 text-zinc-400" />
          <input className="input !pl-10" placeholder="Tìm theo tên hoặc nhãn…" value={f.q} onChange={e => set({ q: e.target.value })} />
        </div>
        <Select className="w-44" value={f.project} onChange={v => set({ project: v })}
          options={[{ value: '', label: 'Mọi dự án' }, ...projects.map(p => ({ value: p.id, label: p.name }))]} />
        <Select className="w-40" value={f.status} onChange={v => set({ status: v })}
          options={[{ value: '', label: 'Mọi trạng thái' }, ...STATUSES.map(s => ({ value: s.id as string, label: s.label }))]} />
        <Select className="w-40" value={f.priority} onChange={v => set({ priority: v })}
          options={[{ value: '', label: 'Mọi ưu tiên' }, ...PRIORITIES.map((p, i) => ({ value: String(i), label: p }))]} />
        <Select className="w-48" value={f.sort} onChange={v => set({ sort: v })}
          options={[{ value: 'due', label: 'Sắp xếp: Hạn chót' }, { value: 'priority', label: 'Sắp xếp: Ưu tiên' }, { value: 'created', label: 'Sắp xếp: Mới tạo' }]} />
      </div>
      <div className="card divide-y divide-zinc-100">
        {rows.map(t => (
          <div key={t.id} className="flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-zinc-50" onClick={() => setDraft(t)}>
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
