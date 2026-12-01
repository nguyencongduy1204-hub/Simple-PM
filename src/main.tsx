import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, NavLink, Outlet, RouterProvider, useNavigate } from 'react-router-dom';
import { CalendarDays, Download, LayoutDashboard, ListTodo, Plus, Upload } from 'lucide-react';
import clsx from 'clsx';
import './index.css';
import { addProject, COLORS, exportJSON, importJSON } from './db';
import { TaskModal, useProjects, type Draft } from './ui';
import Dashboard from './pages/Dashboard';
import Board from './pages/Board';
import Tasks from './pages/Tasks';
import CalendarPage from './pages/Calendar';

const navCls = ({ isActive }: { isActive: boolean }) =>
  clsx('flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
    isActive ? 'bg-white font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200' : 'text-zinc-600 hover:bg-zinc-200/50');

function Layout() {
  const projects = useProjects();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const newProject = async () => {
    const name = prompt('Tên dự án');
    if (name?.trim()) nav(`/p/${await addProject(name.trim(), COLORS[projects.length % COLORS.length])}`);
  };

  return (
    <div className="flex h-screen">
      <aside className="flex w-60 shrink-0 flex-col gap-1 border-r border-zinc-200 bg-zinc-100/60 p-3">
        <div className="mb-3 flex items-center gap-2 px-2 pt-1 font-semibold">
          <span className="grid size-7 place-items-center rounded-lg bg-indigo-600 text-xs text-white">QL</span>QLDA
        </div>
        <button className="btn-primary mb-2 justify-center" onClick={() => setDraft({})}><Plus size={16} />Task mới</button>
        <NavLink to="/" end className={navCls}><LayoutDashboard size={16} />Tổng quan</NavLink>
        <NavLink to="/tasks" className={navCls}><ListTodo size={16} />Tất cả task</NavLink>
        <NavLink to="/calendar" className={navCls}><CalendarDays size={16} />Lịch</NavLink>
        <div className="mt-4 mb-1 flex items-center justify-between px-2.5 text-xs font-medium text-zinc-400 uppercase">
          Dự án<button className="hover:text-zinc-700" title="Thêm dự án" onClick={newProject}><Plus size={14} /></button>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto">
          {projects.map(p => (
            <NavLink key={p.id} to={`/p/${p.id}`} className={navCls}>
              <span className="size-2.5 rounded-full" style={{ background: p.color }} /><span className="truncate">{p.name}</span>
            </NavLink>
          ))}
        </div>
        <div className="flex gap-1 border-t border-zinc-200 pt-2">
          <button className="btn-ghost flex-1 !text-xs" onClick={exportJSON}><Download size={14} />Sao lưu</button>
          <button className="btn-ghost flex-1 !text-xs" onClick={() => fileRef.current?.click()}><Upload size={14} />Khôi phục</button>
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
    </div>
  );
}

const router = createHashRouter([{
  element: <Layout />,
  children: [
    { path: '/', element: <Dashboard /> },
    { path: '/tasks', element: <Tasks /> },
    { path: '/calendar', element: <CalendarPage /> },
    { path: '/p/:id', element: <Board /> },
  ],
}]);

createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
