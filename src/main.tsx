import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, NavLink, Outlet, RouterProvider, useLocation, useSearchParams } from 'react-router-dom';
import { Download, LayoutDashboard, NotebookPen, PanelLeftClose, PanelLeftOpen, Plus, Upload } from 'lucide-react';
import clsx from 'clsx';
import './index.css';
import { exportJSON, importJSON } from './db';
import { TaskModal, type Draft } from './ui';
import Overview from './pages/Overview';
import Notes from './pages/Notes';

const navCls = ({ isActive }: { isActive: boolean }) =>
  clsx('flex items-center gap-2.5 rounded-md px-2 py-1.5 font-medium whitespace-nowrap',
    isActive ? 'bg-ink/[.08] text-ink' : 'text-ink/65 hover:bg-ink/[.05]');

function Layout() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('tatt.navCollapsed') === '1');
  const toggle = () => { localStorage.setItem('tatt.navCollapsed', collapsed ? '0' : '1'); setCollapsed(!collapsed); };
  // New tasks default to the project the Overview is filtered on (`?p=<id>`; `#tag` scopes have no single project).
  const [params] = useSearchParams();
  const p = useLocation().pathname === '/' ? params.get('p') ?? '' : '';
  const label = (s: string) => !collapsed && <span className="truncate">{s}</span>;

  return (
    <div className="flex h-screen">
      <aside className={clsx('flex h-full shrink-0 flex-col gap-0.5 overflow-hidden border-r border-ink/10 bg-[#f7f7f5] p-2', collapsed ? 'w-14' : 'w-60')}>
        <div className="mb-3 flex items-center gap-2.5 px-1 font-semibold">
          <span className="grid size-6 shrink-0 place-items-center rounded bg-ink text-xs text-white">T</span>{label('Tátt')}
        </div>
        <NavLink to="/" end className={navCls} title="Tổng quan"><LayoutDashboard size={16} className="shrink-0" />{label('Tổng quan')}</NavLink>
        <NavLink to="/notes" className={navCls} title="Ghi chú"><NotebookPen size={16} className="shrink-0" />{label('Ghi chú')}</NavLink>
        <div className="mt-auto flex flex-col border-t border-ink/10 pt-2">
          <button className={navCls({ isActive: false })} title="Sao lưu" onClick={exportJSON}><Download size={16} className="shrink-0" />{label('Sao lưu')}</button>
          <button className={navCls({ isActive: false })} title="Khôi phục" onClick={() => fileRef.current?.click()}><Upload size={16} className="shrink-0" />{label('Khôi phục')}</button>
          <button className={navCls({ isActive: false })} title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'} onClick={toggle}>
            {collapsed ? <PanelLeftOpen size={16} className="shrink-0" /> : <PanelLeftClose size={16} className="shrink-0" />}{label('Thu gọn menu')}
          </button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f && confirm('Khôi phục sẽ GHI ĐÈ toàn bộ dữ liệu hiện tại. Tiếp tục?'))
              await importJSON(f).catch(err => alert(err.message));
          }} />
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-auto"><Outlet context={setDraft} /></main>
      <button className="fixed right-6 bottom-6 z-30 grid size-12 place-items-center rounded-full bg-ink text-white shadow-lg hover:scale-105" title="Task mới"
        onClick={() => setDraft(p && !p.startsWith('#') ? { projectId: p } : {})}><Plus size={22} /></button>
      {draft && <TaskModal draft={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

const router = createHashRouter([{
  element: <Layout />,
  children: [
    { path: '/', element: <Overview /> },
    { path: '/notes', element: <Notes /> },
  ],
}]);

createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
