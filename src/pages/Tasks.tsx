import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PRIORITIES, saveTask, STATUSES, type Task } from '../db';
import { DueBadge, PriorityBadge, useProjects, useTasks, type Draft } from '../ui';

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
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-5 text-xl font-semibold">Tất cả task</h1>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute top-2 left-2.5 text-zinc-400" />
          <input className="input !pl-8" placeholder="Tìm theo tên hoặc nhãn…" value={f.q} onChange={e => set({ q: e.target.value })} />
        </div>
        <select className="input !w-auto" value={f.project} onChange={e => set({ project: e.target.value })}>
          <option value="">Mọi dự án</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select className="input !w-auto" value={f.status} onChange={e => set({ status: e.target.value })}>
          <option value="">Mọi trạng thái</option>{STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        <select className="input !w-auto" value={f.priority} onChange={e => set({ priority: e.target.value })}>
          <option value="">Mọi ưu tiên</option>{PRIORITIES.map((p, i) => <option key={i} value={i}>{p}</option>)}</select>
        <select className="input !w-auto" value={f.sort} onChange={e => set({ sort: e.target.value })}>
          <option value="due">Sắp xếp: Hạn chót</option><option value="priority">Sắp xếp: Ưu tiên</option><option value="created">Sắp xếp: Mới tạo</option></select>
      </div>
      <div className="card divide-y divide-zinc-100">
        {rows.map(t => (
          <div key={t.id} className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-zinc-50" onClick={() => setDraft(t)}>
            <input type="checkbox" className="size-4 accent-indigo-600" checked={t.status === 'done'} onClick={e => e.stopPropagation()}
              onChange={e => saveTask({ ...t, status: e.target.checked ? 'done' : 'todo' })} />
            <span className={`flex-1 truncate ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>{t.title}</span>
            {t.tags.map(g => <span key={g} className="text-xs text-indigo-600">#{g}</span>)}
            <span className="flex w-32 items-center gap-1.5 truncate text-xs text-zinc-500">
              <span className="size-2 shrink-0 rounded-full" style={{ background: pMap.get(t.projectId)?.color }} />{pMap.get(t.projectId)?.name}
            </span>
            <span className="w-20 text-xs text-zinc-500">{STATUSES.find(s => s.id === t.status)?.label}</span>
            <span className="w-20"><PriorityBadge p={t.priority} /></span>
            <span className="w-12"><DueBadge t={t} /></span>
          </div>
        ))}
        {!rows.length && <p className="p-8 text-center text-sm text-zinc-400">Không có task nào.</p>}
      </div>
    </div>
  );
}
