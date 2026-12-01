import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { NotebookPen, Plus, Search, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { db, uid } from '../db';

export default function Notes() {
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray(), []) ?? [];
  const [sel, setSel] = useState<string>();
  const [q, setQ] = useState('');
  const cur = notes.find(n => n.id === sel) ?? notes[0];
  const list = notes.filter(n => (n.title + n.content).toLowerCase().includes(q.toLowerCase()));

  const create = async () => {
    const id = uid();
    await db.notes.add({ id, title: '', content: '', updatedAt: Date.now() });
    setSel(id);
  };
  const update = (patch: { title?: string; content?: string }) => cur && db.notes.update(cur.id, { ...patch, updatedAt: Date.now() });

  return (
    <div className="flex h-full">
      <div className="flex w-80 shrink-0 flex-col border-r border-zinc-200/80 bg-white/50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-2xl font-extrabold tracking-tight">Ghi chú</h1>
          <button className="btn-primary !p-2" title="Ghi chú mới" onClick={create}><Plus size={18} /></button>
        </div>
        <div className="relative mb-3">
          <Search size={16} className="absolute top-3 left-3 text-zinc-400" />
          <input className="input !pl-9" placeholder="Tìm ghi chú…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {list.map(n => (
            <button key={n.id} onClick={() => setSel(n.id)}
              className={clsx('w-full rounded-xl px-3 py-2.5 text-left transition-colors', n.id === cur?.id ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-200/60')}>
              <div className="truncate font-semibold">{n.title || 'Không tiêu đề'}</div>
              <div className={clsx('truncate text-sm', n.id === cur?.id ? 'text-zinc-300' : 'text-zinc-500')}>{n.content.split('\n')[0] || '…'}</div>
            </button>
          ))}
        </div>
      </div>
      {cur ? (
        <div key={cur.id} className="flex flex-1 flex-col p-8">
          <div className="mb-2 flex items-center gap-3 text-sm text-zinc-400">
            <span className="flex-1">Sửa {formatDistanceToNow(cur.updatedAt, { addSuffix: true, locale: vi })} · tự động lưu</span>
            <button className="btn-ghost !p-2 hover:!text-rose-600" title="Xóa ghi chú"
              onClick={() => confirm('Xóa ghi chú này?') && db.notes.delete(cur.id)}><Trash2 size={18} /></button>
          </div>
          <input className="mb-4 bg-transparent text-3xl font-extrabold tracking-tight outline-none placeholder:text-zinc-300" placeholder="Tiêu đề"
            defaultValue={cur.title} onChange={e => update({ title: e.target.value })} />
          <textarea className="flex-1 resize-none bg-transparent text-lg leading-relaxed outline-none placeholder:text-zinc-300" placeholder="Viết gì đó…"
            defaultValue={cur.content} onChange={e => update({ content: e.target.value })} />
        </div>
      ) : (
        <div className="grid flex-1 place-items-center text-center text-zinc-400">
          <div><NotebookPen size={40} className="mx-auto mb-3" /><p className="mb-4">Chưa có ghi chú nào.</p>
            <button className="btn-primary" onClick={create}><Plus size={18} />Tạo ghi chú</button></div>
        </div>
      )}
    </div>
  );
}
