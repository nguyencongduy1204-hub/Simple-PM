import { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { DndContext, DragOverlay, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { db, deleteProject, PRIORITIES, saveTask, STATUSES, type Status, type Task } from '../db';
import { Avatar, DueBadge, isOverdue, PriorityBadge, ProjectModal, Select, StatusBadge, TimerButton, type Draft } from '../ui';

const BUCKETS = ['Quá hạn', 'Hôm nay', '7 ngày tới', 'Sau đó', 'Không có hạn'];
// Groups a task by its due date relative to today (done tasks are never "Quá hạn").
function bucket(t: Task) {
  if (!t.due) return BUCKETS[4];
  if (isOverdue(t)) return BUCKETS[0];
  const days = differenceInCalendarDays(parseISO(t.due), new Date());
  return days <= 0 ? BUCKETS[1] : days <= 7 ? BUCKETS[2] : BUCKETS[3];
}

function Card({ t, onOpen, overlay }: { t: Task; onOpen?: () => void; overlay?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: t.id, data: { status: t.status } });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={onOpen}
      className={`card cursor-grab border-l-[3px] p-3 ${isDragging && !overlay ? 'opacity-40' : ''} ${overlay ? 'shadow-lg' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition, borderLeftColor: STATUSES.find(s => s.id === t.status)!.color }}>
      <div className="flex items-start gap-2">
        <div className={`flex-1 font-medium ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>{t.title}</div>
        <TimerButton t={t} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <PriorityBadge p={t.priority} /><DueBadge t={t} />
        {t.tags.map(g => <span key={g} className="text-xs font-medium text-zinc-500">#{g}</span>)}
        {t.assignee && <span className="ml-auto"><Avatar name={t.assignee} /></span>}
      </div>
    </div>
  );
}

function Column({ status, label, tasks, open }: { status: Status; label: string; tasks: Task[]; open: (d: Draft) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { status } });
  return (
    <div ref={setNodeRef} className={`flex min-w-72 flex-1 flex-col rounded-lg bg-ink/[.03] p-2.5 ${isOver ? 'ring-2 ring-ink/30' : ''}`}>
      <div className="flex items-center justify-between px-2 py-1.5 font-semibold">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: STATUSES.find(s => s.id === status)!.color }} />{label} <span className="text-zinc-400">{tasks.length}</span></span>
        <button className="btn-ghost !p-1" onClick={() => open({ status })}><Plus size={16} /></button>
      </div>
      <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-20 flex-1 flex-col gap-2">
          {tasks.map(t => <Card key={t.id} t={t} onOpen={() => open(t)} />)}
        </div>
      </SortableContext>
    </div>
  );
}

export default function Board() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const setDraft = useOutletContext<(d: Draft) => void>();
  const project = useLiveQuery(() => db.projects.get(id), [id]);
  const all = useLiveQuery(() => db.tasks.where('projectId').equals(id).sortBy('order'), [id]) ?? [];
  const [view, setView] = useState<'kanban' | 'list' | 'time'>('kanban');
  const [f, setF] = useState({ q: '', assignee: '', priority: '', time: '' });
  const q = f.q.toLowerCase();
  const tasks = all.filter(t =>
    (!q || t.title.toLowerCase().includes(q) || t.tags.some(g => g.toLowerCase().includes(q))) &&
    (!f.assignee || t.assignee === f.assignee) && (!f.priority || t.priority === +f.priority) && (!f.time || bucket(t) === f.time));
  const [active, setActive] = useState<Task | null>(null);
  const [editing, setEditing] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  if (!project) return null;
  const open = (d: Draft) => setDraft({ projectId: id, ...d });
  const done = all.filter(t => t.status === 'done').length;

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    if (!over) return;
    const status = over.data.current?.status as Status;
    const col = tasks.filter(t => t.status === status && t.id !== a.id);
    const idx = col.findIndex(t => t.id === over.id);
    // Drop onto a card → insert before it; onto empty column area → append.
    const prev = idx === -1 ? col.at(-1) : col[idx - 1];
    const next = idx === -1 ? undefined : col[idx];
    const order = prev && next ? (prev.order + next.order) / 2 : next ? next.order - 1 : prev ? prev.order + 1 : Date.now();
    const cur = tasks.find(t => t.id === a.id)!;
    saveTask({ ...cur, order, status });
  };

  return (
    <div className="flex h-full flex-col p-6">
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="size-4 rounded-full" style={{ background: project.color }} />
          <h1 className="flex-1 truncate text-2xl font-bold">{project.name}</h1>
          <button className="btn-ghost" onClick={() => setEditing(true)}><Pencil size={18} />Sửa</button>
          <button className="btn-ghost hover:!text-rose-600" title="Xóa dự án" onClick={async () => {
            if (confirm(`Xóa dự án "${project.name}" và toàn bộ task?`)) { await deleteProject(id); nav('/'); }
          }}><Trash2 size={18} /></button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-500">
          {(project.start || project.end) && <span>{project.start && format(parseISO(project.start), 'dd/MM/yyyy')} → {project.end ? format(parseISO(project.end), 'dd/MM/yyyy') : '…'}</span>}
          {!!project.members.length && <span className="flex -space-x-1.5">{project.members.map(m => <Avatar key={m} name={m} />)}</span>}
          {project.tags.map(g => <span key={g} className="rounded-full bg-white px-2.5 py-0.5 font-medium text-zinc-700 ring-1 ring-zinc-200">#{g}</span>)}
          <span className="ml-auto flex items-center gap-3 font-medium">{done}/{tasks.length} hoàn thành
            <span className="h-2 w-36 overflow-hidden rounded-full bg-zinc-200">
              <span className="block h-full rounded-full" style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%`, background: project.color }} />
            </span>
          </span>
        </div>
      </header>
      {editing && <ProjectModal project={project} onClose={() => setEditing(false)} />}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-ink/15 p-0.5">
          {([['kanban', 'Kanban'], ['list', 'Danh sách'], ['time', 'Theo thời gian']] as const).map(([v, l]) => (
            <button key={v} onClick={() => setView(v)} className={`rounded px-2.5 py-1 font-medium ${view === v ? 'bg-ink text-white' : 'text-ink/65 hover:bg-ink/[.05]'}`}>{l}</button>
          ))}
        </div>
        <div className="relative ml-auto w-56">
          <Search size={14} className="absolute top-2.5 left-2.5 text-zinc-400" />
          <input className="input !pl-8" placeholder="Tìm task…" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
        </div>
        <Select className="w-40" value={f.assignee} onChange={v => setF({ ...f, assignee: v })}
          options={[{ value: '', label: 'Mọi người' }, ...project.members.map(m => ({ value: m, label: m }))]} />
        <Select className="w-36" value={f.priority} onChange={v => setF({ ...f, priority: v })}
          options={[{ value: '', label: 'Mọi ưu tiên' }, ...PRIORITIES.map((p, i) => ({ value: String(i), label: p }))]} />
        <Select className="w-36" value={f.time} onChange={v => setF({ ...f, time: v })}
          options={[{ value: '', label: 'Mọi thời hạn' }, ...BUCKETS.map(b => ({ value: b, label: b }))]} />
      </div>
      {view === 'kanban' && (
        <DndContext sensors={sensors} collisionDetection={closestCorners}
          onDragStart={e => setActive(tasks.find(t => t.id === e.active.id) ?? null)} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
          <div className="flex flex-1 gap-3 overflow-x-auto">
            {STATUSES.map(s => <Column key={s.id} status={s.id} label={s.label} tasks={tasks.filter(t => t.status === s.id)} open={open} />)}
          </div>
          <DragOverlay>{active && <Card t={active} overlay />}</DragOverlay>
        </DndContext>
      )}
      {view !== 'kanban' && (
        <div className="space-y-5">
          {(view === 'list' ? STATUSES.map(s => [s.label, tasks.filter(t => t.status === s.id)] as const)
            : BUCKETS.map(b => [b, tasks.filter(t => bucket(t) === b).sort((a, c) => a.due.localeCompare(c.due))] as const))
            .filter(([, ts]) => ts.length).map(([label, ts]) => (
              <section key={label}>
                <h2 className="mb-1 px-2 font-semibold">{label} <span className="text-zinc-400">{ts.length}</span></h2>
                <div className="divide-y divide-ink/[.06] border-y border-ink/10">
                  {ts.map(t => (
                    <div key={t.id} onClick={() => open(t)} className="flex cursor-pointer items-center gap-3 px-2 py-1.5 hover:bg-ink/[.03]">
                      <span className={`flex-1 truncate ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>{t.title}</span>
                      <span className="w-24 shrink-0"><StatusBadge s={t.status} /></span><TimerButton t={t} /><span className="w-24 shrink-0"><PriorityBadge p={t.priority} /></span><span className="w-14 shrink-0"><DueBadge t={t} /></span>
                      <span className="w-6">{t.assignee && <Avatar name={t.assignee} />}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          {!tasks.length && <p className="py-8 text-center text-zinc-400">Không có task phù hợp.</p>}
        </div>
      )}
    </div>
  );
}
