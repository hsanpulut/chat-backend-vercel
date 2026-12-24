# Chat Backend: Vercel + Neon

Express sebagai serverless function di Vercel, database PostgreSQL di Neon.
Endpoint sama dengan versi Render. Akun demo otomatis: demo@chat.id / demo123

## Environment Variables di Vercel
- DATABASE_URL = connection string dari Neon (yang ada -pooler, sslmode=require)
- JWT_SECRET = kata rahasia panjang acak

## Lokal
Salin .env.example menjadi .env, isi DATABASE_URL dan JWT_SECRET, lalu:
npm install && npm start
