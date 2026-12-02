import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Baseline, Bold, Highlighter, Italic, List, NotebookPen, Plus, Search, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { db, uid } from '../db';

const isHtml = (s: string) => /<[a-z][^>]*>/i.test(s);
const toHtml = (s: string) => isHtml(s) ? s : s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
const toText = (s: string) => !isHtml(s) ? s : s.replace(/<(br|\/div|\/p|\/li)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

const COLORS = ['', '#e03e3e', '#d9730d', '#0f9d58', '#2f80ed', '#9065b0', '#787774'];
const BGS = ['transparent', '#fbe4e4', '#fbf3db', '#ddedea', '#ddebf1', '#eae4f2', '#e9e9e7'];

function Editor({ html, onChange }: { html: string; onChange: (h: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>();
  const [pal, setPal] = useState<'c' | 'h'>();

  useEffect(() => {
    ref.current!.innerHTML = toHtml(html);
    const onSel = () => {
      const s = getSelection();
      if (!s || s.isCollapsed || !s.rangeCount || !ref.current!.contains(s.anchorNode)) { setPos(undefined); setPal(undefined); return; }
      const r = s.getRangeAt(0).getBoundingClientRect();
      setPos({ x: r.left + r.width / 2, y: r.top });
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (cmd: string, val?: string) => {
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(cmd, false, val);
    setPal(undefined);
    onChange(ref.current!.innerHTML);
  };
  const btn = 'grid h-7 w-7 place-items-center rounded hover:bg-white/15';

  return (
    <>
      <div ref={ref} contentEditable suppressContentEditableWarning data-ph="Viết gì đó…" onInput={e => onChange(e.currentTarget.innerHTML)}
        className="flex-1 overflow-y-auto leading-relaxed outline-none empty:before:text-zinc-300 empty:before:content-[attr(data-ph)] [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" />
      {pos && (
        <div className="fixed z-50 -translate-x-1/2 -translate-y-full rounded-md bg-ink p-1 text-white shadow-lg" style={{ left: pos.x, top: pos.y - 8 }}
          onMouseDown={e => e.preventDefault()}>
          <div className="flex items-center gap-0.5">
            <button className={btn} title="In đậm (Ctrl+B)" onClick={() => run('bold')}><Bold size={15} /></button>
            <button className={btn} title="In nghiêng (Ctrl+I)" onClick={() => run('italic')}><Italic size={15} /></button>
            <button className={clsx(btn, pal === 'c' && 'bg-white/15')} title="Màu chữ" onClick={() => setPal(pal === 'c' ? undefined : 'c')}><Baseline size={15} /></button>
            <button className={clsx(btn, pal === 'h' && 'bg-white/15')} title="Highlight" onClick={() => setPal(pal === 'h' ? undefined : 'h')}><Highlighter size={15} /></button>
            <button className={btn} title="Bullet point" onClick={() => run('insertUnorderedList')}><List size={15} /></button>
          </div>
          {pal && (
            <div className="mt-1 flex gap-1 border-t border-white/15 p-1 pt-2">
              {(pal === 'c' ? COLORS : BGS).map(c => (
                <button key={c} title={c === '' || c === 'transparent' ? 'Mặc định' : c} className="h-5 w-5 rounded border border-white/30"
                  style={{ background: pal === 'c' ? (c || '#fff') : c }}
                  onClick={() => run(pal === 'c' ? 'foreColor' : 'hiliteColor', pal === 'c' ? (c || '#37352f') : c)} />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
export default function Notes() {
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray(), []) ?? [];
  const [sel, setSel] = useState<string>();
  const [q, setQ] = useState('');
  const cur = notes.find(n => n.id === sel) ?? notes[0];
  const list = notes.filter(n => (n.title + toText(n.content)).toLowerCase().includes(q.toLowerCase()));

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
          <h1 className="text-xl font-bold">Ghi chú</h1>
          <button className="btn-primary !p-2" title="Ghi chú mới" onClick={create}><Plus size={18} /></button>
        </div>
        <div className="relative mb-3">
          <Search size={16} className="absolute top-3 left-3 text-zinc-400" />
          <input className="input !pl-9" placeholder="Tìm ghi chú…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {list.map(n => (
            <button key={n.id} onClick={() => setSel(n.id)}
              className={clsx('w-full rounded-md px-3 py-2.5 text-left', n.id === cur?.id ? 'bg-ink/[.08] text-ink' : 'hover:bg-zinc-200/60')}>
              <div className="truncate font-semibold">{n.title || 'Không tiêu đề'}</div>
              <div className={clsx('truncate text-sm', n.id === cur?.id ? 'text-zinc-300' : 'text-zinc-500')}>{toText(n.content).split('\n')[0] || '…'}</div>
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
          <input className="mb-4 bg-transparent text-2xl font-bold outline-none placeholder:text-zinc-300" placeholder="Tiêu đề"
            defaultValue={cur.title} onChange={e => update({ title: e.target.value })} />
          <Editor html={cur.content} onChange={content => update({ content })} />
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
