# MitraPasok Server

## Menjalankan
1. `npm install`
2. Salin `.env.example` menjadi `.env`, lalu isi.
3. Jalankan `sql/akun.sql` pada database (4 akun untuk jurnal).
4. `npm run dev`

Log request: `logs/access.log`. Log error server: `logs/error.log`.

## Endpoint
| Method | Path | Akses |
|---|---|---|
| GET | /health | publik |
| POST | /api/login | publik |
| GET | /api/me | login |
| POST | /api/register | pemilik |
| GET | /api/dashboard | login |
| GET | /api/products, /api/suppliers, /api/stock | login |
| POST | /api/stock/movements | login |
| POST | /api/agent/tasks | login |
| GET | /api/agent/tasks/:id | login |
| GET | /api/approvals | login |
| POST | /api/approvals/:id/approve, /reject | pemilik |
| GET | /api/purchase-orders, /api/purchase-orders/:id | login |
| PUT | /api/purchase-orders/:id | pemilik |
| POST | /api/purchase-orders/:id/send | pemilik |
| POST | /api/purchase-orders/:id/receive, /journal | login |
| GET | /api/journals, /api/logs | login |
| GET | /api/internal/suppliers?produk=, /api/internal/cash | agen |
| POST | /api/internal/purchase-orders, /api/internal/tasks/:id/steps | agen |
| PATCH | /api/internal/tasks/:id | agen |

Akses `agen` memakai header `X-Internal-Key`, bukan token pengguna.
