@echo off
setlocal

if not exist ".env" (
    echo No existe .env. Copia .env.example a .env y configura DATABASE_URL.
    pause
    exit /b 1
)

echo Instalando dependencias...
call pnpm install
if errorlevel 1 (
    echo Fallo pnpm install
    pause
    exit /b 1
)

echo Iniciando api-server...
start "api-server" cmd /k "set NODE_ENV=development && set PORT=3001 && pnpm --filter @workspace/api-server run dev"

echo Iniciando quad-tours...
start "quad-tours" cmd /k "set PORT=5173 && set BASE_PATH=/ && set API_ORIGIN=http://127.0.0.1:3001 && pnpm --filter @workspace/quad-tours run dev"

echo Esperando a que Vite levante...
timeout /t 5 /nobreak >nul

echo Abriendo Chrome...
start chrome http://localhost:5173

echo Listo.