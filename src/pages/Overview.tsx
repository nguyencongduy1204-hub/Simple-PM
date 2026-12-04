import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { CalendarDays, Columns3, LayoutDashboard, ListTodo, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import clsx from 'clsx';
import { deleteProject, PRIORITIES, type Task } from '../db';
import { Avatar, isOverdue, ProjectModal, Select, useProjects, useTasks, type Draft } from '../ui';
import Dashboard from './Dashboard';
import Board from './Board';
import Tasks from './Tasks';
import CalendarPage from './Calendar';

const BUCKETS = ['Quá hạn', 'Hôm nay', '7 ngày tới', 'Sau đó', 'Không có hạn'];
// Groups a task by its due date relative to today (done tasks are never "Quá hạn").
function bucket(t: Task) {
  if (!t.due) return BUCKETS[4];
  if (isOverdue(t)) return BUCKETS[0];
  const days = differenceInCalendarDays(parseISO(t.due), new Date());
  return days <= 0 ? BUCKETS[1] : days <= 7 ? BUCKETS[2] : BUCKETS[3];
}

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'kanban', label: 'Kanban', icon: Columns3 },
  { id: 'list', label: 'Danh sách', icon: ListTodo },
  { id: 'calendar', label: 'Lịch', icon: CalendarDays },
] as const;

/** Home screen. URL `?tab=` picks the view, `?p=` scopes it to a project id or `#tag` (the sidebar's "Task mới" reads `p` too). */
export default function Overview() {
  const setDraft = useOutletContext<(d: Draft) => void>();
  const projects = useProjects();
  const all = useTasks();
  const [params, setParams] = useSearchParams();
  const setParam = (k: string, v: string) => setParams(s => { if (v) s.set(k, v); else s.delete(k); return s; }, { replace: true });
  const tab = TABS.find(t => t.id === params.get('tab'))?.id ?? 'dashboard';
  const p = params.get('p') ?? '';
  const tags = [...new Set(projects.flatMap(x => x.tags))].sort((a, b) => a.localeCompare(b, 'vi'));
  const project = projects.find(x => x.id === p);
  const tag = p.startsWith('#') && tags.includes(p.slice(1)) ? p.slice(1) : '';
  const scope = project ? [project] : tag ? projects.filter(x => x.tags.includes(tag)) : projects;
  const inScope = new Set(scope.map(x => x.id));
  const scoped = all.filter(t => inScope.has(t.projectId));

  const [f, setF] = useState({ q: '', assignee: '', priority: '', time: '' });
  const q = f.q.toLowerCase();
  const tasks = scoped.filter(t =>
    (!q || t.title.toLowerCase().includes(q) || t.tags.some(g => g.toLowerCase().includes(q))) &&
    (!f.assignee || t.assignee === f.assignee) && (!f.priority || t.priority === +f.priority) && (!f.time || bucket(t) === f.time));
  const [modal, setModal] = useState<'new' | 'edit'>();
  const open = (d: Draft) => setDraft({ ...(project && { projectId: project.id }), ...d });
  const done = scoped.filter(t => t.status === 'done').length;

  return (
    <div className="flex h-full flex-col p-6">
      <header className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-2xl font-bold">Tổng quan</h1>
        <Select className="w-60" value={project || tag ? p : ''} onChange={v => setParam('p', v)} options={[
          { value: '', label: 'Mọi dự án' },
          ...tags.map(g => ({ value: `#${g}`, label: `Nhóm #${g}` })),
          ...projects.map(x => ({ value: x.id, label: <span className="flex items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: x.color }} /><span className="truncate">{x.name}</span></span> })),
        ]} />
        {project && <>
          <button className="btn-ghost !p-2" title="Sửa dự án" onClick={() => setModal('edit')}><Pencil size={16} /></button>
          <button className="btn-ghost !p-2 hover:!text-rose-600" title="Xóa dự án" onClick={async () => {
            if (confirm(`Xóa dự án "${project.name}" và toàn bộ task?`)) { await deleteProject(project.id); setParam('p', ''); }
          }}><Trash2 size={16} /></button>
        </>}
        <button className="btn-ghost" onClick={() => setModal('new')}><Plus size={16} />Dự án</button>
        {project && (
          <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-zinc-500">
            {(project.start || project.end) && <span>{project.start && format(parseISO(project.start), 'dd/MM/yyyy')} → {project.end ? format(parseISO(project.end), 'dd/MM/yyyy') : '…'}</span>}
            {!!project.members.length && <span className="flex -space-x-1.5">{project.members.map(m => <Avatar key={m} name={m} />)}</span>}
            {project.tags.map(g => <span key={g} className="rounded-full bg-white px-2.5 py-0.5 font-medium text-zinc-700 ring-1 ring-zinc-200">#{g}</span>)}
            <span className="flex items-center gap-3 font-medium">{done}/{scoped.length} hoàn thành
              <span className="h-2 w-28 overflow-hidden rounded-full bg-zinc-200">
                <span className="block h-full rounded-full" style={{ width: `${scoped.length ? (done / scoped.length) * 100 : 0}%`, background: project.color }} />
              </span>
            </span>
          </div>
        )}
      </header>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-ink/15 p-0.5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setParam('tab', id === 'dashboard' ? '' : id)}
              className={clsx('flex items-center gap-1.5 rounded px-2.5 py-1 font-medium', tab === id ? 'bg-ink text-white' : 'text-ink/65 hover:bg-ink/[.05]')}>
              <Icon size={15} />{label}
            </button>
          ))}
        </div>
        {tab !== 'dashboard' && <>
          <div className="relative ml-auto w-56">
            <Search size={14} className="absolute top-2.5 left-2.5 text-zinc-400" />
            <input className="input !pl-8" placeholder="Tìm task…" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
          </div>
          <Select className="w-40" value={f.assignee} onChange={v => setF({ ...f, assignee: v })}
            options={[{ value: '', label: 'Mọi người' }, ...[...new Set(scope.flatMap(x => x.members))].map(m => ({ value: m, label: m }))]} />
          <Select className="w-36" value={f.priority} onChange={v => setF({ ...f, priority: v })}
            options={[{ value: '', label: 'Mọi ưu tiên' }, ...PRIORITIES.map((x, i) => ({ value: String(i), label: x }))]} />
          <Select className="w-36" value={f.time} onChange={v => setF({ ...f, time: v })}
            options={[{ value: '', label: 'Mọi thời hạn' }, ...BUCKETS.map(b => ({ value: b, label: b }))]} />
        </>}
      </div>
      {tab === 'dashboard' && <Dashboard tasks={scoped} projects={scope} open={open} pick={id => setParam('p', id)} />}
      {tab === 'kanban' && <Board tasks={tasks} projects={projects} showProject={!project} open={open} />}
      {tab === 'list' && <Tasks tasks={tasks} projects={projects} open={open} />}
      {tab === 'calendar' && <CalendarPage tasks={tasks} projects={projects} open={open} />}
      {modal && <ProjectModal project={modal === 'edit' ? project : undefined} onClose={() => setModal(undefined)} onSaved={id => setParam('p', id)} />}
    </div>
  );
}
