import Dexie, { type EntityTable } from 'dexie';

export type Status = 'todo' | 'doing' | 'done';
export const STATUSES: { id: Status; label: string }[] = [
  { id: 'todo', label: 'Cần làm' },
  { id: 'doing', label: 'Đang làm' },
  { id: 'done', label: 'Hoàn thành' },
];
export const PRIORITIES = ['Thấp', 'Trung bình', 'Cao', 'Khẩn cấp'];
export const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];

export interface Project {
  id: string; name: string; color: string; createdAt: number;
  members: string[]; tags: string[]; start: string; end: string;
}
export interface Task {
  id: string; projectId: string; title: string; notes: string;
  status: Status; priority: number; due: string; tags: string[];
  assignee: string; order: number; createdAt: number; doneAt?: number;
}
export interface Note { id: string; title: string; content: string; updatedAt: number }

export const db = new Dexie('qlda') as Dexie & {
  projects: EntityTable<Project, 'id'>;
  tasks: EntityTable<Task, 'id'>;
  notes: EntityTable<Note, 'id'>;
};
db.version(1).stores({ projects: 'id, createdAt', tasks: 'id, projectId, status, due, order' });
db.version(2).stores({ notes: 'id, updatedAt' }).upgrade(async tx => {
  await tx.table('projects').toCollection().modify(p => Object.assign(p, { members: p.members ?? [], tags: p.tags ?? [], start: p.start ?? '', end: p.end ?? '' }));
  await tx.table('tasks').toCollection().modify(t => { t.assignee ??= ''; });
});

export const uid = () => crypto.randomUUID();

export const saveProject = async (p: Omit<Project, 'id' | 'createdAt'> & { id?: string }) => {
  if (p.id) { await db.projects.update(p.id, p); return p.id; }
  return db.projects.add({ ...p, id: uid(), createdAt: Date.now() });
};

export const deleteProject = (id: string) =>
  db.transaction('rw', db.projects, db.tasks, async () => {
    await db.tasks.where('projectId').equals(id).delete();
    await db.projects.delete(id);
  });

export const saveTask = async (t: Partial<Task> & { projectId: string; title: string }) => {
  if (t.id) {
    const patch: Partial<Task> = { ...t };
    const old = await db.tasks.get(t.id);
    if (t.status && t.status !== old?.status) patch.doneAt = t.status === 'done' ? Date.now() : undefined;
    await db.tasks.update(t.id, patch);
    return t.id;
  }
  const id = uid();
  await db.tasks.add({
    notes: '', status: 'todo', priority: 1, due: '', tags: [], assignee: '', ...t,
    id, order: Date.now(), createdAt: Date.now(),
    doneAt: t.status === 'done' ? Date.now() : undefined,
  });
  return id;
};

export async function exportJSON() {
  const data = { version: 2, projects: await db.projects.toArray(), tasks: await db.tasks.toArray(), notes: await db.notes.toArray() };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = `qlda-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function importJSON(file: File) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data.projects) || !Array.isArray(data.tasks)) throw new Error('File không hợp lệ');
  await db.transaction('rw', db.projects, db.tasks, db.notes, async () => {
    await Promise.all([db.projects.clear(), db.tasks.clear(), db.notes.clear()]);
    await db.projects.bulkAdd(data.projects.map((p: Partial<Project>) => ({ members: [], tags: [], start: '', end: '', ...p })));
    await db.tasks.bulkAdd(data.tasks.map((t: Partial<Task>) => ({ assignee: '', ...t })));
    await db.notes.bulkAdd(data.notes ?? []);
  });
}
