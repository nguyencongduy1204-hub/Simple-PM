import { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { DndContext, DragOverlay, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { db, deleteProject, saveTask, STATUSES, type Status, type Task } from '../db';
import { Avatar, DueBadge, PriorityBadge, ProjectModal, type Draft } from '../ui';

function Card({ t, onOpen, overlay }: { t: Task; onOpen?: () => void; overlay?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: t.id, data: { status: t.status } });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={onOpen}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`card cursor-grab p-3.5 transition-shadow hover:shadow-md ${isDragging && !overlay ? 'opacity-40' : ''} ${overlay ? 'rotate-2 shadow-xl' : ''}`}>
      <div className={`font-medium ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>{t.title}</div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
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
    <div ref={setNodeRef} className={`flex w-80 shrink-0 flex-col rounded-2xl bg-zinc-200/40 p-2.5 ${isOver ? 'ring-2 ring-indigo-300' : ''}`}>
      <div className="flex items-center justify-between px-2 py-1.5 font-bold">
        <span>{label} <span className="ml-1 text-zinc-400">{tasks.length}</span></span>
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
  const tasks = useLiveQuery(() => db.tasks.where('projectId').equals(id).sortBy('order'), [id]) ?? [];
  const [active, setActive] = useState<Task | null>(null);
  const [editing, setEditing] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  if (!project) return null;
  const open = (d: Draft) => setDraft({ projectId: id, ...d });
  const done = tasks.filter(t => t.status === 'done').length;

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
          <h1 className="flex-1 truncate text-3xl font-extrabold tracking-tight">{project.name}</h1>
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
              <span className="block h-full rounded-full transition-all" style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%`, background: project.color }} />
            </span>
          </span>
        </div>
      </header>
      {editing && <ProjectModal project={project} onClose={() => setEditing(false)} />}
      <DndContext sensors={sensors} collisionDetection={closestCorners}
        onDragStart={e => setActive(tasks.find(t => t.id === e.active.id) ?? null)} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
        <div className="flex flex-1 gap-4 overflow-x-auto">
          {STATUSES.map(s => <Column key={s.id} status={s.id} label={s.label} tasks={tasks.filter(t => t.status === s.id)} open={open} />)}
        </div>
        <DragOverlay>{active && <Card t={active} overlay />}</DragOverlay>
      </DndContext>
    </div>
  );
}
