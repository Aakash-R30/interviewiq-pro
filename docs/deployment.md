# Deployment & Operations Guide

## 1. One-Command Local Run (Docker Compose)

```bash
cp .env.example .env
docker compose up --build
```

- Web UI: `http://localhost:5173`
- API Server: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/api/docs`

To also run a self-hosted Judge0 CE coding sandbox locally:

```bash
docker compose --profile judge0 up --build
```

## 2. Production Deployment (Vercel + Render + MongoDB Atlas)

### Database (MongoDB Atlas)

1. Create a free M0 cluster in MongoDB Atlas.
2. Add network access (`0.0.0.0/0` or Render outbound IPs) and create a database user.
3. Copy the connection string into `MONGODB_URI`.

### Backend API (Render via `render.yaml`)

1. Connect your GitHub repository on Render using **Blueprints** (`render.yaml`).
2. Set `MONGODB_URI`, `APP_URL` (your Vercel URL), and `CORS_ORIGINS` (your Vercel URL).
3. Keep `MOCK_AI=true`, `MOCK_PAYMENTS=true`, `MOCK_CODE_RUNNER=true`, `MOCK_AUTH=true`, `ALLOW_DEMO_LOGIN=true` for zero-key demo mode, OR swap any flag to `false` once you provide its API secrets.

### Frontend Web (Vercel)

1. Import the repo in Vercel with Root Directory set to `apps/web`.
2. Add environment variable `VITE_API_URL=https://<your-render-api>.onrender.com`.
3. Deploy!

### Keep-Alive & Cold Start Mitigation

- Configure GitHub Actions repository secret `API_HEALTH_URL=https://<your-render-api>.onrender.com`. `.github/workflows/keepalive.yml` pings `/health` and `/ready` every 10 minutes.
- The frontend displays an automatic `"Waking up the API server..."` banner whenever initial requests exceed 2.2 seconds.
