import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { format, startOfToday } from 'date-fns';
import { fmtDuration, isOverdue, PriorityBadge, DueBadge, StatusBadge, TimerButton, useProjects, useTasks, type Draft } from '../ui';
import { spentIn, type Task } from '../db';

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
  const running = tasks.some(t => t.runningSince);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const i = setInterval(() => tick(x => x + 1), 30000);
    return () => clearInterval(i);
  }, [running]);
  const dayStart = startOfToday().getTime();
  const worked = tasks.map(t => ({ t, ms: spentIn(t, dayStart) })).filter(x => x.ms > 0).sort((a, b) => b.ms - a.ms);
  const totalToday = worked.reduce((s, x) => s + x.ms, 0);
  const doneToday = tasks.filter(t => t.doneAt && t.doneAt >= dayStart);
  const doing = tasks.filter(t => t.status === 'doing');
  const pName = new Map(projects.map(p => [p.id, p.name]));

  const stats = [
    { label: 'Đang mở', value: open.length, cls: '' },
    { label: 'Đến hạn hôm nay', value: dueToday.length, cls: '' },
    { label: 'Quá hạn', value: overdue.length, cls: '' },
    { label: 'Xong trong 7 ngày', value: doneWeek, cls: '' },
  ];

  const List = ({ title, items }: { title: string; items: Task[] }) => (
    <section className="card p-5">
      <h2 className="mb-2 font-semibold">{title}</h2>
      {items.length ? items.slice(0, 8).map(t => (
        <button key={t.id} onClick={() => setDraft(t)} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left hover:bg-zinc-100">
          <span className="flex-1 truncate">{t.title}</span><PriorityBadge p={t.priority} /><DueBadge t={t} />
        </button>
      )) : <p className="px-2 py-3 text-zinc-400">Không có việc nào.</p>}
    </section>
  );

  return (
    <div className="space-y-6 p-8">
      <h1 className="text-2xl font-bold">Tổng quan</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} className={`card p-4`}>
            <div className="text-sm font-medium opacity-80">{s.label}</div>
            <div className="mt-2 text-3xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>
      <section className="card p-5">
        <h2 className="mb-3 font-semibold">Báo cáo hôm nay · {format(new Date(), 'dd/MM/yyyy')}</h2>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[['Thời gian làm việc', fmtDuration(totalToday)], ['Task đã làm', worked.length], ['Đã xong hôm nay', doneToday.length], ['Đang làm', doing.length]].map(([k, v]) => (
            <div key={k} className="rounded-md bg-ink/[.03] px-3 py-2"><div className="text-xs text-zinc-500">{k}</div><div className="text-xl font-bold">{v}</div></div>
          ))}
        </div>
        <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 text-sm font-medium text-zinc-500">Đã làm hôm nay</h3>
            {worked.length ? worked.map(({ t, ms }) => (
              <div key={t.id} onClick={() => setDraft(t)} className="flex cursor-pointer items-center gap-2 border-b border-ink/[.06] px-1 py-1.5 hover:bg-ink/[.03]">
                <span className="flex-1 truncate">{t.title} <span className="text-zinc-400">· {pName.get(t.projectId)}</span></span>
                <StatusBadge s={t.status} />
                <span className="w-24 text-right text-sm tabular-nums" title="Hôm nay / tổng">{fmtDuration(ms)} <span className="text-zinc-400">/ {fmtDuration(spentIn(t))}</span></span>
              </div>
            )) : <p className="py-2 text-zinc-400">Chưa ghi nhận thời gian nào hôm nay. Bấm biểu tượng đồng hồ trên task để bắt đầu.</p>}
          </div>
          <div>
            <h3 className="mb-1 text-sm font-medium text-zinc-500">Đang làm</h3>
            {doing.length ? doing.map(t => (
              <div key={t.id} onClick={() => setDraft(t)} className="flex cursor-pointer items-center gap-2 border-b border-ink/[.06] px-1 py-1.5 hover:bg-ink/[.03]">
                <span className="flex-1 truncate">{t.title} <span className="text-zinc-400">· {pName.get(t.projectId)}</span></span>
                <TimerButton t={t} />
              </div>
            )) : <p className="py-2 text-zinc-400">Không có task đang làm.</p>}
          </div>
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <List title="Quá hạn" items={overdue} />
        <List title="Hôm nay" items={dueToday} />
      </div>
      <section className="card p-5">
        <h2 className="mb-3 font-semibold">Tiến độ dự án</h2>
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
