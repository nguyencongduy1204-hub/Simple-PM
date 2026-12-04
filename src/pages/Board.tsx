import { useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus } from 'lucide-react';
import { saveTask, STATUSES, type Project, type Status, type Task } from '../db';
import { Avatar, DueBadge, PriorityBadge, TimerButton, type Draft } from '../ui';

function Card({ t, project, onOpen, overlay }: { t: Task; project?: Project; onOpen?: () => void; overlay?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: t.id, data: { status: t.status } });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={onOpen}
      className={`card cursor-grab border-l-[3px] p-3 ${isDragging && !overlay ? 'opacity-40' : ''} ${overlay ? 'shadow-lg' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition, borderLeftColor: STATUSES.find(s => s.id === t.status)!.color }}>
      <div className="flex items-start gap-2">
        <div className={`flex-1 font-medium ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>{t.title}</div>
        <TimerButton t={t} />
      </div>
      {project && <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><span className="size-2 shrink-0 rounded-full" style={{ background: project.color }} /><span className="truncate">{project.name}</span></div>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <PriorityBadge p={t.priority} /><DueBadge t={t} />
        {t.tags.map(g => <span key={g} className="text-xs font-medium text-zinc-500">#{g}</span>)}
        {t.assignee && <span className="ml-auto"><Avatar name={t.assignee} /></span>}
      </div>
    </div>
  );
}

function Column({ status, label, tasks, open, pMap }: { status: Status; label: string; tasks: Task[]; open: (d: Draft) => void; pMap?: Map<string, Project> }) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { status } });
  return (
    <div ref={setNodeRef} className={`flex min-w-72 flex-1 flex-col rounded-lg bg-ink/[.03] p-2.5 ${isOver ? 'ring-2 ring-ink/30' : ''}`}>
      <div className="flex items-center justify-between px-2 py-1.5 font-semibold">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: STATUSES.find(s => s.id === status)!.color }} />{label} <span className="text-zinc-400">{tasks.length}</span></span>
        <button className="btn-ghost !p-1" onClick={() => open({ status })}><Plus size={16} /></button>
      </div>
      <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-20 flex-1 flex-col gap-2">
          {tasks.map(t => <Card key={t.id} t={t} project={pMap?.get(t.projectId)} onOpen={() => open(t)} />)}
        </div>
      </SortableContext>
    </div>
  );
}

export default function Board({ tasks, projects, showProject, open }: { tasks: Task[]; projects: Project[]; showProject: boolean; open: (d: Draft) => void }) {
  const [active, setActive] = useState<Task | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const pMap = showProject ? new Map(projects.map(p => [p.id, p])) : undefined;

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
    <DndContext sensors={sensors} collisionDetection={closestCorners}
      onDragStart={e => setActive(tasks.find(t => t.id === e.active.id) ?? null)} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
      <div className="flex flex-1 gap-3 overflow-x-auto">
        {STATUSES.map(s => <Column key={s.id} status={s.id} label={s.label} tasks={tasks.filter(t => t.status === s.id)} open={open} pMap={pMap} />)}
      </div>
      <DragOverlay>{active && <Card t={active} project={pMap?.get(active.projectId)} overlay />}</DragOverlay>
    </DndContext>
  );
}
