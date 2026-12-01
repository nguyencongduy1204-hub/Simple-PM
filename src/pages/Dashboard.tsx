import { Link, useOutletContext } from 'react-router-dom';
import { format } from 'date-fns';
import { isOverdue, PriorityBadge, DueBadge, useProjects, useTasks, type Draft } from '../ui';
import type { Task } from '../db';

export default function Dashboard() {
  const setDraft = useOutletContext<(d: Draft) => void>();
  const projects = useProjects();
  const tasks = useTasks();
  const today = format(new Date(), 'yyyy-MM-dd');
  const open = tasks.filter(t => t.status !== 'done');
  const overdue = open.filter(isOverdue);
  const dueToday = open.filter(t => t.due === today);
  const weekAgo = Date.now() - 7 * 864e5;
  const doneWeek = tasks.filter(t => t.doneAt && t.doneAt > weekAgo).length;

  const stats = [
    { label: 'Đang mở', value: open.length, cls: 'text-zinc-900' },
    { label: 'Đến hạn hôm nay', value: dueToday.length, cls: 'text-amber-600' },
    { label: 'Quá hạn', value: overdue.length, cls: 'text-red-600' },
    { label: 'Xong trong 7 ngày', value: doneWeek, cls: 'text-emerald-600' },
  ];

  const List = ({ title, items }: { title: string; items: Task[] }) => (
    <section className="card p-4">
      <h2 className="mb-2 text-sm font-medium">{title}</h2>
      {items.length ? items.slice(0, 8).map(t => (
        <button key={t.id} onClick={() => setDraft(t)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-zinc-50">
          <span className="flex-1 truncate">{t.title}</span><PriorityBadge p={t.priority} /><DueBadge t={t} />
        </button>
      )) : <p className="px-2 py-3 text-sm text-zinc-400">Không có gì 🎉</p>}
    </section>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-xl font-semibold">Tổng quan</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} className="card p-4">
            <div className="text-xs text-zinc-500">{s.label}</div>
            <div className={`mt-1 text-2xl font-semibold ${s.cls}`}>{s.value}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <List title="Quá hạn" items={overdue} />
        <List title="Hôm nay" items={dueToday} />
      </div>
      <section className="card p-4">
        <h2 className="mb-3 text-sm font-medium">Tiến độ dự án</h2>
        {projects.length ? projects.map(p => {
          const pt = tasks.filter(t => t.projectId === p.id);
          const done = pt.filter(t => t.status === 'done').length;
          const pct = pt.length ? Math.round((done / pt.length) * 100) : 0;
          return (
            <Link key={p.id} to={`/p/${p.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-zinc-50">
              <span className="size-2.5 rounded-full" style={{ background: p.color }} />
              <span className="w-48 truncate">{p.name}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: p.color }} />
              </div>
              <span className="w-24 text-right text-xs text-zinc-500">{done}/{pt.length} · {pct}%</span>
            </Link>
          );
        }) : <p className="text-sm text-zinc-400">Chưa có dự án. Bấm + ở thanh bên để tạo.</p>}
      </section>
    </div>
  );
}
