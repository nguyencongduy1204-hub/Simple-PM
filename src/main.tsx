import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, NavLink, Outlet, RouterProvider, useNavigate } from 'react-router-dom';
import { CalendarDays, Download, LayoutDashboard, ListTodo, NotebookPen, Plus, Upload } from 'lucide-react';
import clsx from 'clsx';
import './index.css';
import { exportJSON, importJSON } from './db';
import { ProjectModal, TaskModal, useProjects, type Draft } from './ui';
import Dashboard from './pages/Dashboard';
import Board from './pages/Board';
import Tasks from './pages/Tasks';
import CalendarPage from './pages/Calendar';
import Notes from './pages/Notes';

const navCls = ({ isActive }: { isActive: boolean }) =>
  clsx('flex items-center gap-2.5 rounded-md px-2 py-1.5 font-medium',
    isActive ? 'bg-ink/[.08] text-ink' : 'text-ink/65 hover:bg-ink/[.05]');

function Layout() {
  const projects = useProjects();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newProject, setNewProject] = useState(false);
  const allTags = [...new Set(projects.flatMap(p => p.tags))].sort((a, b) => a.localeCompare(b, 'vi'));
  const [tagPref, setTagPref] = useState(() => localStorage.getItem('gon.projectTag') ?? '');
  const tag = allTags.includes(tagPref) ? tagPref : '';
  const pickTag = (g: string) => { setTagPref(g); localStorage.setItem('gon.projectTag', g); };
  const shown = tag ? projects.filter(p => p.tags.includes(tag)) : projects;

  return (
    <div className="flex h-screen">
      <div className="w-60 shrink-0">
      <aside className="flex h-full flex-col gap-0.5 border-r border-ink/10 bg-[#f7f7f5] p-2">
        <div className="mb-3 flex items-center gap-2.5 px-1 font-semibold">
          <span className="grid size-6 shrink-0 place-items-center rounded bg-ink text-xs text-white">G</span>Gọn
        </div>
        <button className="btn-primary mb-2 !px-2" onClick={() => setDraft({})}><Plus size={16} className="shrink-0" />Task mới</button>
        <NavLink to="/" end className={navCls}><LayoutDashboard size={16} className="shrink-0" />Tổng quan</NavLink>
        <NavLink to="/tasks" className={navCls}><ListTodo size={16} className="shrink-0" />Tất cả task</NavLink>
        <NavLink to="/calendar" className={navCls}><CalendarDays size={16} className="shrink-0" />Lịch</NavLink>
        <NavLink to="/notes" className={navCls}><NotebookPen size={16} className="shrink-0" />Ghi chú</NavLink>
        <div className="mt-4 mb-1 flex items-center justify-between px-2 text-xs font-medium text-ink/45">
          Dự án<button className="rounded p-0.5 hover:bg-ink/10" title="Thêm dự án" onClick={() => setNewProject(true)}><Plus size={14} /></button>
        </div>
        {allTags.length > 0 && (
          <div className="mb-1 flex flex-wrap gap-1 px-2">
            {allTags.map(g => (
              <button key={g} onClick={() => pickTag(tag === g ? '' : g)}
                className={clsx('rounded px-1.5 py-0.5 text-xs', tag === g ? 'bg-ink text-white' : 'bg-ink/[.06] text-ink/65 hover:bg-ink/10')}>#{g}</button>
            ))}
          </div>
        )}
        <div className="flex-1 space-y-0.5 overflow-y-auto">
          {shown.map(p => (
            <NavLink key={p.id} to={`/p/${p.id}`} className={navCls}>
              <span className="mx-[5px] size-2 shrink-0 rounded-full" style={{ background: p.color }} /><span className="truncate">{p.name}</span>
            </NavLink>
          ))}
        </div>
        <div className="flex flex-col border-t border-ink/10 pt-2">
          <button className={navCls({ isActive: false })} onClick={exportJSON}><Download size={16} className="shrink-0" />Sao lưu</button>
          <button className={navCls({ isActive: false })} onClick={() => fileRef.current?.click()}><Upload size={16} className="shrink-0" />Khôi phục</button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f && confirm('Khôi phục sẽ GHI ĐÈ toàn bộ dữ liệu hiện tại. Tiếp tục?'))
              await importJSON(f).catch(err => alert(err.message));
          }} />
        </div>
      </aside>
      </div>
      <main className="flex-1 overflow-auto"><Outlet context={setDraft} /></main>
      {draft && <TaskModal draft={draft} onClose={() => setDraft(null)} />}
      {newProject && <ProjectModal onClose={() => setNewProject(false)} onSaved={id => nav(`/p/${id}`)} />}
    </div>
  );
}

const router = createHashRouter([{
  element: <Layout />,
  children: [
    { path: '/', element: <Dashboard /> },
    { path: '/tasks', element: <Tasks /> },
    { path: '/calendar', element: <CalendarPage /> },
    { path: '/notes', element: <Notes /> },
    { path: '/p/:id', element: <Board /> },
  ],
}]);

createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
