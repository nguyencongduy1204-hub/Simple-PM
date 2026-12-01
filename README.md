# QLDA — Quản lý dự án cá nhân

Local-first: dữ liệu lưu trong IndexedDB của trình duyệt, không có backend. Stack: Vite + React 19 + TypeScript + Tailwind v4 + Dexie + dnd-kit.

## Chạy
```bash
bun install
bun run dev      # http://localhost:5173
bun run build    # xuất ra dist/
```

## Deploy miễn phí (site tĩnh)
Đang chạy tại https://simple-pm.pages.dev. Cập nhật bằng lệnh `bun run deploy` (cần `bunx wrangler login` một lần).

- **Cloudflare Pages**: kết nối repo GitHub, build command `bun run build`, output `dist`.
- **GitHub Pages / Netlify / Vercel**: dùng cùng thiết lập. App dùng hash router và `base: './'`, nên không cần cấu hình rewrite.

## Sao lưu
Dữ liệu chỉ nằm trên trình duyệt đang dùng. Bấm **Sao lưu** để tải file JSON và **Khôi phục** để nạp lại, nhớ là khôi phục sẽ ghi đè toàn bộ dữ liệu hiện có. Nên sao lưu định kỳ, vì xóa dữ liệu trình duyệt sẽ làm mất dữ liệu.
