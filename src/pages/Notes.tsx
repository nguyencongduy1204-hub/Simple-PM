import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Baseline, Bold, ChevronDown, ChevronRight, Download, Highlighter, Italic, List, NotebookPen, Plus, Search, Table, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { db, uid, type Note } from '../db';

const isHtml = (s: string) => /<[a-z][^>]*>/i.test(s);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (s: string) => isHtml(s) ? s : esc(s).replace(/\n/g, '<br>');
const toText = (s: string) => !isHtml(s) ? s : s.replace(/<(br|\/div|\/p|\/li|\/tr)[^>]*>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

/** Converts note HTML to Markdown (`md`) or plain text, walking the DOM so tables and lists keep their shape. */
function convert(html: string, md: boolean) {
  const wrap = (s: string, m: string) => {
    const [, a, body, b] = s.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    return md && body ? a + m + body + m + b : s;
  };
  const walk = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent!.replace(/\u00a0/g, ' ');
    if (!(n instanceof HTMLElement)) return '';
    const inner = () => [...n.childNodes].map(walk).join('');
    switch (n.tagName) {
      case 'BR': return '\n';
      case 'DIV': case 'P': return `\n${inner()}\n`;
      case 'UL': case 'OL':
        return '\n' + [...n.children].map((li, i) => `${n.tagName === 'OL' ? `${i + 1}.` : '-'} ${walk(li).trim()}\n`).join('') + '\n';
      case 'TABLE': {
        const rows = [...n.querySelectorAll('tr')].map(tr => [...tr.cells].map(c => {
          const s = walk(c).trim().replace(/\s*\n\s*/g, ' ');
          return md ? s.replace(/\|/g, '\\|') : s;
        }));
        if (!md) return `\n${rows.map(r => r.join('\t')).join('\n')}\n`;
        const line = (r: string[]) => `| ${r.join(' | ')} |`;
        return `\n\n${[line(rows[0] ?? []), line((rows[0] ?? []).map(() => '---')), ...rows.slice(1).map(line)].join('\n')}\n\n`;
      }
    }
    let s = inner();
    const w = n.style.fontWeight;
    if (n.tagName === 'B' || n.tagName === 'STRONG' || w === 'bold' || +w >= 600) s = wrap(s, '**');
    if (n.tagName === 'I' || n.tagName === 'EM' || n.style.fontStyle === 'italic') s = wrap(s, '*');
    return s;
  };
  return walk(new DOMParser().parseFromString(toHtml(html), 'text/html').body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const docHtml = (n: Note) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(n.title || 'Ghi chú')}</title><style>
body{font-family:Segoe UI,Arial,sans-serif;line-height:1.6;max-width:800px;margin:32px auto;padding:0 16px;color:#37352f}
table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #bbb;padding:4px 8px;vertical-align:top}
</style></head><body><h1>${esc(n.title || 'Không tiêu đề')}</h1>${toHtml(n.content)}</body></html>`;

const FORMATS = [
  { ext: 'doc', label: 'Word (.doc)' },
  { ext: 'pdf', label: 'PDF (.pdf)' },
  { ext: 'html', label: 'Trang web (.html)' },
  { ext: 'md', label: 'Markdown (.md)' },
  { ext: 'txt', label: 'Văn bản (.txt)' },
] as const;

function exportNote(n: Note, ext: typeof FORMATS[number]['ext']) {
  const html = docHtml(n);
  if (ext === 'pdf') {
    // Browser print dialog → "Lưu dưới dạng PDF"; a hidden iframe avoids popup blockers.
    const f = Object.assign(document.createElement('iframe'), { srcdoc: html });
    f.style.cssText = 'position:fixed;width:0;height:0;border:0';
    f.onload = () => { f.contentWindow!.print(); setTimeout(() => f.remove(), 1000); };
    document.body.append(f);
    return;
  }
  const title = n.title || 'Không tiêu đề';
  const [data, type] =
    ext === 'md' ? [`# ${title}\n\n${convert(n.content, true)}\n`, 'text/markdown'] :
    ext === 'txt' ? [`${title}\n\n${convert(n.content, false)}\n`, 'text/plain'] :
    [html, ext === 'doc' ? 'application/msword' : 'text/html'];
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob(['\ufeff', data], { type: `${type};charset=utf-8` })),
    download: `${title.replace(/[\\/:*?"<>|]/g, '').trim() || 'ghi-chu'}.${ext}`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

const COLORS = ['', '#e03e3e', '#d9730d', '#0f9d58', '#2f80ed', '#9065b0', '#787774'];
const BGS = ['transparent', '#fbe4e4', '#fbf3db', '#ddedea', '#ddebf1', '#eae4f2', '#e9e9e7'];

function TablePicker({ onPick }: { onPick: (r: number, c: number) => void }) {
  const [open, setOpen] = useState(false);
  const [h, setH] = useState({ r: 0, c: 0 });
  return (
    <div className="relative" onMouseDown={e => e.preventDefault()}>
      <button className="btn-ghost !px-2 !py-1 text-sm" onClick={() => setOpen(!open)}><Table size={15} />Chèn bảng</button>
      {open && (
        <div className="absolute top-full left-0 z-40 mt-1 rounded-md border border-ink/10 bg-white p-2 shadow-lg" onMouseLeave={() => setH({ r: 0, c: 0 })}>
          <div className="grid grid-cols-8 gap-0.5">
            {Array.from({ length: 48 }, (_, i) => {
              const r = Math.floor(i / 8) + 1, c = (i % 8) + 1;
              return <button key={i} className={clsx('size-4 rounded-sm border', r <= h.r && c <= h.c ? 'border-ink/60 bg-ink/20' : 'border-ink/15')}
                onMouseEnter={() => setH({ r, c })} onClick={() => { onPick(r, c); setOpen(false); }} />;
            })}
          </div>
          <div className="mt-1.5 text-center text-xs text-zinc-500">{h.r ? `${h.r} × ${h.c}` : 'Chọn kích thước'}</div>
        </div>
      )}
    </div>
  );
}

function Editor({ html, onChange }: { html: string; onChange: (h: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const saved = useRef<Range>(null);
  const [cell, setCell] = useState<HTMLTableCellElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>();
  const [pal, setPal] = useState<'c' | 'h'>();

  useEffect(() => {
    ref.current!.innerHTML = toHtml(html);
    const onSel = () => {
      const s = getSelection();
      if (!s?.rangeCount || !ref.current!.contains(s.anchorNode)) { setPos(undefined); setPal(undefined); return; }
      saved.current = s.getRangeAt(0).cloneRange();
      const a = s.anchorNode;
      setCell((a instanceof Element ? a : a?.parentElement)?.closest('td,th') ?? null);
      if (s.isCollapsed) { setPos(undefined); setPal(undefined); return; }
      const r = s.getRangeAt(0).getBoundingClientRect();
      setPos({ x: r.left + r.width / 2, y: r.top });
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => onChange(ref.current!.innerHTML);
  const run = (cmd: string, val?: string) => {
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(cmd, false, val);
    setPal(undefined);
    save();
  };
  const insertTable = (r: number, c: number) => {
    const el = ref.current!;
    el.focus();
    let range = saved.current;
    if (!range || !el.contains(range.startContainer)) { range = document.createRange(); range.selectNodeContents(el); range.collapse(false); }
    const s = getSelection()!;
    s.removeAllRanges();
    s.addRange(range);
    const row = `<tr>${'<td><br></td>'.repeat(c)}</tr>`;
    document.execCommand('insertHTML', false, `<table data-new><tbody>${row.repeat(r)}</tbody></table><div><br></div>`);
    const t = el.querySelector('table[data-new]')!;
    t.removeAttribute('data-new');
    s.collapse(t.querySelector('td'), 0);
    save();
  };
  // Structural edits on the table holding the caret; drop the table once it has no cells left.
  const edit = (fn: (tr: HTMLTableRowElement, table: HTMLTableElement, i: number) => void) => {
    if (!cell) return;
    const tr = cell.parentElement as HTMLTableRowElement, table = cell.closest('table')!;
    fn(tr, table, cell.cellIndex);
    if (!table.querySelector('td,th')) table.remove();
    if (!cell.isConnected) setCell(null);
    save();
  };
  const tableOps: [string, () => void][] = [
    ['+ Hàng', () => edit(tr => tr.after(Object.assign(tr.cloneNode(false), { innerHTML: '<td><br></td>'.repeat(tr.cells.length) })))],
    ['+ Cột', () => edit((_, t, i) => [...t.rows].forEach(r => { r.insertCell(Math.min(i + 1, r.cells.length)).innerHTML = '<br>'; }))],
    ['− Hàng', () => edit(tr => tr.remove())],
    ['− Cột', () => edit((_, t, i) => [...t.rows].forEach(r => r.cells[i]?.remove()))],
    ['Xóa bảng', () => edit((_, t) => t.remove())],
  ];
  const btn = 'grid h-7 w-7 place-items-center rounded hover:bg-white/15';

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-ink/10 pb-2">
        <TablePicker onPick={insertTable} />
        {cell && tableOps.map(([l, f]) => (
          <button key={l} className="rounded px-2 py-1 text-sm text-ink/70 hover:bg-ink/[.06]" onMouseDown={e => e.preventDefault()} onClick={f}>{l}</button>
        ))}
      </div>
      <div ref={ref} contentEditable suppressContentEditableWarning data-ph="Viết gì đó…" onInput={save}
        className="flex-1 overflow-y-auto leading-relaxed outline-none empty:before:text-zinc-300 empty:before:content-[attr(data-ph)] [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_td]:min-w-16 [&_td]:border [&_td]:border-zinc-300 [&_td]:px-2 [&_td]:py-1 [&_td]:align-top" />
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

function ExportMenu({ note }: { note: Note }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button className="btn-ghost !p-2" title="Lưu thành file" onClick={() => setOpen(!open)}><Download size={18} /></button>
      {open && <>
        <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div className="absolute top-full right-0 z-40 mt-1 w-48 rounded-md border border-ink/10 bg-white p-1 text-ink shadow-lg">
          {FORMATS.map(f => (
            <button key={f.ext} className="block w-full rounded px-3 py-1.5 text-left hover:bg-ink/[.05]"
              onClick={() => { exportNote(note, f.ext); setOpen(false); }}>{f.label}</button>
          ))}
        </div>
      </>}
    </div>
  );
}

export default function Notes() {
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray(), []) ?? [];
  const [sel, setSel] = useState<string>();
  const [q, setQ] = useState('');
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const cur = notes.find(n => n.id === sel) ?? notes[0];
  const ids = new Set(notes.map(n => n.id));
  const isRoot = (n: Note) => !n.parentId || !ids.has(n.parentId);
  const kids = (id: string) => notes.filter(n => n.parentId === id);
  const hit = (n: Note) => (n.title + toText(n.content)).toLowerCase().includes(q.toLowerCase());
  const parent = cur && !isRoot(cur) ? notes.find(n => n.id === cur.parentId) : undefined;

  const create = async (parentId?: string) => {
    const id = uid();
    await db.notes.add({ id, title: '', content: '', updatedAt: Date.now(), ...(parentId && { parentId }) });
    if (parentId) setFolded(s => { const x = new Set(s); x.delete(parentId); return x; });
    setSel(id);
  };
  const update = (patch: { title?: string; content?: string }) => cur && db.notes.update(cur.id, { ...patch, updatedAt: Date.now() });
  const remove = (n: Note) => {
    const sub = isRoot(n) ? kids(n.id) : [];
    if (confirm(sub.length ? `Xóa ghi chú này và ${sub.length} ghi chú con?` : 'Xóa ghi chú này?')) db.notes.bulkDelete([n.id, ...sub.map(k => k.id)]);
  };

  const Item = ({ n, child }: { n: Note; child?: boolean }) => {
    const sub = child ? [] : kids(n.id);
    const isOpen = !!q || !folded.has(n.id);
    return (
      <div onClick={() => setSel(n.id)}
        className={clsx('group flex cursor-pointer items-start gap-1 rounded-md py-2 pr-2', child ? 'pl-7' : 'pl-1', n.id === cur?.id ? 'bg-ink/[.08] text-ink' : 'hover:bg-zinc-200/60')}>
        {!child && (
          <button className={clsx('mt-0.5 rounded p-0.5 text-zinc-400 hover:bg-ink/10', !sub.length && 'invisible')} title={isOpen ? 'Thu gọn' : 'Mở rộng'}
            onClick={e => { e.stopPropagation(); setFolded(s => { const x = new Set(s); if (x.has(n.id)) x.delete(n.id); else x.add(n.id); return x; }); }}>
            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{n.title || 'Không tiêu đề'}</div>
          <div className="truncate text-sm text-zinc-500">{toText(n.content).split('\n')[0] || '…'}</div>
        </div>
        {!child && (
          <button className="mt-0.5 rounded p-0.5 text-zinc-400 opacity-0 group-hover:opacity-100 hover:bg-ink/10 hover:text-ink" title="Thêm ghi chú con"
            onClick={e => { e.stopPropagation(); create(n.id); }}><Plus size={14} /></button>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full">
      <div className="flex w-80 shrink-0 flex-col border-r border-zinc-200/80 bg-white/50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-xl font-bold">Ghi chú</h1>
          <button className="btn-primary !p-2" title="Ghi chú mới" onClick={() => create()}><Plus size={18} /></button>
        </div>
        <div className="relative mb-3">
          <Search size={16} className="absolute top-3 left-3 text-zinc-400" />
          <input className="input !pl-9" placeholder="Tìm ghi chú…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto">
          {notes.filter(isRoot).map(n => {
            const sub = kids(n.id).filter(k => !q || hit(k));
            if (q && !hit(n) && !sub.length) return null;
            return (
              <div key={n.id} className="space-y-0.5">
                <Item n={n} />
                {(q || !folded.has(n.id)) && sub.map(k => <Item key={k.id} n={k} child />)}
              </div>
            );
          })}
        </div>
      </div>
      {cur ? (
        <div key={cur.id} className="flex min-w-0 flex-1 flex-col p-8">
          <div className="mb-2 flex items-center gap-1 text-sm text-zinc-400">
            <span className="flex-1">
              {parent && <><button className="hover:text-ink hover:underline" onClick={() => setSel(parent.id)}>{parent.title || 'Không tiêu đề'}</button> / </>}
              Sửa {formatDistanceToNow(cur.updatedAt, { addSuffix: true, locale: vi })} · tự động lưu
            </span>
            {isRoot(cur) && <button className="btn-ghost !px-2 !py-1.5" title="Thêm ghi chú con" onClick={() => create(cur.id)}><Plus size={16} />Ghi chú con</button>}
            <ExportMenu note={cur} />
            <button className="btn-ghost !p-2 hover:!text-rose-600" title="Xóa ghi chú" onClick={() => remove(cur)}><Trash2 size={18} /></button>
          </div>
          <input className="mb-4 bg-transparent text-2xl font-bold outline-none placeholder:text-zinc-300" placeholder="Tiêu đề"
            defaultValue={cur.title} onChange={e => update({ title: e.target.value })} />
          <Editor html={cur.content} onChange={content => update({ content })} />
        </div>
      ) : (
        <div className="grid flex-1 place-items-center text-center text-zinc-400">
          <div><NotebookPen size={40} className="mx-auto mb-3" /><p className="mb-4">Chưa có ghi chú nào.</p>
            <button className="btn-primary" onClick={() => create()}><Plus size={18} />Tạo ghi chú</button></div>
        </div>
      )}
    </div>
  );
}
