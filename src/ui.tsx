import { useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, isBefore, parseISO, startOfToday } from 'date-fns';
import { Calendar, Trash2, X } from 'lucide-react';
import clsx from 'clsx';
import { db, PRIORITIES, saveTask, STATUSES, type Task } from './db';

export const useProjects = () => useLiveQuery(() => db.projects.orderBy('createdAt').toArray(), []) ?? [];
export const useTasks = () => useLiveQuery(() => db.tasks.orderBy('order').toArray(), []) ?? [];

const PRIO_CLS = ['bg-zinc-100 text-zinc-600', 'bg-sky-50 text-sky-700', 'bg-amber-50 text-amber-700', 'bg-red-50 text-red-700'];
export const PriorityBadge = ({ p }: { p: number }) => (
  <span className={clsx('rounded-md px-1.5 py-0.5 text-[11px] font-medium', PRIO_CLS[p])}>{PRIORITIES[p]}</span>
);

export const isOverdue = (t: Task) => !!t.due && t.status !== 'done' && isBefore(parseISO(t.due), startOfToday());

export const DueBadge = ({ t }: { t: Task }) =>
  t.due ? (
    <span className={clsx('inline-flex items-center gap-1 text-[11px]', isOverdue(t) ? 'text-red-600 font-medium' : 'text-zinc-500')}>
      <Calendar size={12} />{format(parseISO(t.due), 'dd/MM')}
    </span>
  ) : null;

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-900/30 p-4 pt-[10vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div className="card w-full max-w-lg p-5 shadow-xl" onMouseDown={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">{title}</h2>
          <button className="btn-ghost !p-1" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type Draft = Partial<Task> & { projectId?: string };

export function TaskModal({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const projects = useProjects();
  const [t, setT] = useState<Draft>({ priority: 1, status: 'todo', due: '', notes: '', tags: [], ...draft });
  const set = (p: Draft) => setT(s => ({ ...s, ...p }));
  const projectId = t.projectId || projects[0]?.id;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!t.title?.trim() || !projectId) return;
    await saveTask({ ...t, projectId, title: t.title.trim() });
    onClose();
  };
  if (!projects.length) return <Modal title="Task" onClose={onClose}><p className="text-sm text-zinc-500">Hãy tạo dự án trước.</p></Modal>;
  return (
    <Modal title={t.id ? 'Sửa task' : 'Task mới'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <input autoFocus className="input !text-base font-medium" placeholder="Tên task" value={t.title ?? ''} onChange={e => set({ title: e.target.value })} />
        <textarea className="input min-h-20" placeholder="Ghi chú" value={t.notes} onChange={e => set({ notes: e.target.value })} />
        <div className="grid grid-cols-2 gap-3 text-xs text-zinc-500">
          <label>Dự án<select className="input mt-1" value={projectId} onChange={e => set({ projectId: e.target.value })}>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>Trạng thái<select className="input mt-1" value={t.status} onChange={e => set({ status: e.target.value as Task['status'] })}>
            {STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          <label>Ưu tiên<select className="input mt-1" value={t.priority} onChange={e => set({ priority: +e.target.value })}>
            {PRIORITIES.map((p, i) => <option key={i} value={i}>{p}</option>)}</select></label>
          <label>Hạn chót<input type="date" className="input mt-1" value={t.due} onChange={e => set({ due: e.target.value })} /></label>
          <label className="col-span-2">Nhãn (phân tách bằng dấu phẩy)<input className="input mt-1" value={t.tags?.join(', ')}
            onChange={e => set({ tags: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} /></label>
        </div>
        <div className="flex justify-between pt-2">
          {t.id ? <button type="button" className="btn-ghost !text-red-600" onClick={async () => { await db.tasks.delete(t.id!); onClose(); }}><Trash2 size={16} />Xóa</button> : <span />}
          <button className="btn-primary">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}
