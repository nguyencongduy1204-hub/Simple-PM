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
  clsx('flex items-center gap-3 rounded-xl px-3 py-2 font-medium transition-colors',
    isActive ? 'bg-zinc-900 text-white shadow-md' : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900');

function Layout() {
  const projects = useProjects();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newProject, setNewProject] = useState(false);

  return (
    <div className="flex h-screen">
      <aside className="flex w-64 shrink-0 flex-col gap-1 border-r border-zinc-200/80 bg-white/70 p-4 backdrop-blur">
        <div className="mb-4 flex items-center gap-2.5 px-1 text-lg font-extrabold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm text-white shadow-md shadow-indigo-500/30">PM</span>
          Simple PM
        </div>
        <button className="btn-primary mb-3 justify-center" onClick={() => setDraft({})}><Plus size={18} />Task mới</button>
        <NavLink to="/" end className={navCls}><LayoutDashboard size={18} />Tổng quan</NavLink>
        <NavLink to="/tasks" className={navCls}><ListTodo size={18} />Tất cả task</NavLink>
        <NavLink to="/calendar" className={navCls}><CalendarDays size={18} />Lịch</NavLink>
        <NavLink to="/notes" className={navCls}><NotebookPen size={18} />Ghi chú</NavLink>
        <div className="mt-5 mb-1 flex items-center justify-between px-3 text-xs font-bold tracking-wider text-zinc-400 uppercase">
          Dự án<button className="rounded-md p-0.5 hover:bg-zinc-200 hover:text-zinc-800" title="Thêm dự án" onClick={() => setNewProject(true)}><Plus size={16} /></button>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto">
          {projects.map(p => (
            <NavLink key={p.id} to={`/p/${p.id}`} className={navCls}>
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} /><span className="truncate">{p.name}</span>
            </NavLink>
          ))}
        </div>
        <div className="flex gap-1 border-t border-zinc-200 pt-3">
          <button className="btn-ghost flex-1 !px-2 !text-sm" onClick={exportJSON}><Download size={16} />Sao lưu</button>
          <button className="btn-ghost flex-1 !px-2 !text-sm" onClick={() => fileRef.current?.click()}><Upload size={16} />Khôi phục</button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f && confirm('Khôi phục sẽ GHI ĐÈ toàn bộ dữ liệu hiện tại. Tiếp tục?'))
              await importJSON(f).catch(err => alert(err.message));
          }} />
        </div>
      </aside>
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
