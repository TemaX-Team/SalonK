# SLK-33 - How to test locally

From the project root, run:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d database
dotnet tool restore
```

**Terminal 1 - Backend**

```powershell
$env:ConnectionStrings__DefaultConnection = "Host=localhost;Port=5433;Database=salonk;Username=salonk;Password=change_me_local"

dotnet ef database update --project backend/backend --startup-project backend/backend

$env:ASPNETCORE_ENVIRONMENT = "Development"
$env:EnableLocalOwnerPreview = "true"
$env:SeedDevelopmentData = "true"

dotnet run --project backend/backend --no-launch-profile
```

Make sure the password matches your `.env` file.

**Terminal 2 - Frontend**

```powershell
cd frontend
npm ci
$env:VITE_API_BASE_URL = "http://127.0.0.1:8081/api/v1"
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

**Open the schedule:**

http://127.0.0.1:5173/owner/schedule?date=2026-12-01&view=day

Sample appointments are available from December 1 to 4, 2026.

Note: Temporary owner authentication is included for local testing with sample data until Xavier's Auth0 implementation is ready. We'll remove it afterward. Do not enable it in production.