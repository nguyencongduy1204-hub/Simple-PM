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
    { label: 'Đang mở', value: open.length, cls: 'from-zinc-900 to-zinc-700 text-white' },
    { label: 'Đến hạn hôm nay', value: dueToday.length, cls: 'from-amber-300 to-orange-400 text-amber-950' },
    { label: 'Quá hạn', value: overdue.length, cls: 'from-rose-400 to-pink-500 text-white' },
    { label: 'Xong trong 7 ngày', value: doneWeek, cls: 'from-emerald-300 to-teal-400 text-emerald-950' },
  ];

  const List = ({ title, items }: { title: string; items: Task[] }) => (
    <section className="card p-5">
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      {items.length ? items.slice(0, 8).map(t => (
        <button key={t.id} onClick={() => setDraft(t)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-zinc-100">
          <span className="flex-1 truncate">{t.title}</span><PriorityBadge p={t.priority} /><DueBadge t={t} />
        </button>
      )) : <p className="px-2 py-3 text-zinc-400">Không có việc nào.</p>}
    </section>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Tổng quan</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} className={`rounded-2xl bg-gradient-to-br p-5 shadow-sm ${s.cls}`}>
            <div className="text-sm font-medium opacity-80">{s.label}</div>
            <div className="mt-2 text-4xl font-extrabold">{s.value}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <List title="Quá hạn" items={overdue} />
        <List title="Hôm nay" items={dueToday} />
      </div>
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-bold">Tiến độ dự án</h2>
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
