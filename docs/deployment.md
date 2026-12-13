# Despliegue de Quad Tour Manager

La aplicación se despliega como frontend estático en Netlify, API Express en Render y PostgreSQL administrado en Neon. El navegador solo se comunica con la API; `DATABASE_URL` nunca se configura en Netlify.

## Conectar Git y desplegar

Sí: conecta el mismo repositorio Git a Netlify y Render. Cada plataforma construirá el servicio correspondiente desde el mismo commit.

1. Sube el repositorio a GitHub, GitLab o Bitbucket. La rama principal debe contener `netlify.toml`, `render.yaml`, `package.json` y `pnpm-lock.yaml`.
2. En Netlify, crea un sitio desde ese repositorio. Netlify detectará `netlify.toml`, construirá el frontend y publicar `artifacts/quad-tours/dist/public`.
3. En Render, crea un Blueprint desde el mismo repositorio y selecciona `render.yaml`. Render creará el servicio API, configurará Node 22.13 y solicitará `DATABASE_URL` y `CORS_ORIGIN`.
4. Anota el dominio HTTPS de Netlify y la URL HTTPS del servicio de Render.
5. En Render, configura `CORS_ORIGIN` con el dominio exacto de Netlify, sin barra final. Si tendrás más de un dominio, sepáralos por comas.
6. En Netlify, configura `VITE_API_URL` con la URL HTTPS de Render, sin barra final. Despliega nuevamente el sitio.

No configures `DATABASE_URL` en Netlify. Solo el backend de Render debe acceder a Neon.

## Preparación

1. Confirma que la base PostgreSQL de Neon está disponible y que las migraciones están aplicadas.
2. Crea el sitio Netlify para conocer su dominio de producción.
3. Despliega la API con el blueprint `render.yaml`. Configura `DATABASE_URL` en Render y `CORS_ORIGIN` con el origen exacto del sitio Netlify, por ejemplo `https://tu-sitio.netlify.app`.
4. En Netlify, configura `VITE_API_URL` con la URL HTTPS de la API de Render, sin una barra final, y vuelve a desplegar el frontend.

## Aplicar las migraciones a Neon

Desde la raíz del repositorio, con `DATABASE_URL` disponible en el entorno local:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @workspace/db migrate
```

Si la base Neon ya tiene el esquema aplicado, ejecuta solo `migrate` para comprobar que esté al día. No ejecutes `generate` salvo que hayas cambiado el esquema de la aplicación. Render no ejecuta migraciones automáticamente al arrancar.

## Importar la base SQLite existente

Haz primero una copia consistente de la base SQLite, incluyendo cualquier WAL pendiente. Ejecuta el importador una sola vez, apuntando a una base PostgreSQL vacía que ya tenga aplicadas las migraciones:

```powershell
$env:DATABASE_URL = "PEGA_AQUI_LA_URL_LOCALMENTE_SIN_COMPARTIRLA"
pnpm --filter @workspace/db import-sqlite -- "C:\ruta\al\respaldo.sqlite" --confirm-empty-target
```

El importador cancela si encuentra tablas destino con datos, preserva IDs y secuencias, comprueba los conteos y mantiene la operación dentro de una transacción. De acuerdo con la decisión contable tomada, no importa filas históricas de `anticipos`: sus montos permanecen en `reservations.paid_amount` y no se crean ingresos o sesiones de caja retroactivos. Revisa los conteos reportados antes de cambiar el tráfico a la base nueva.

## Variables de entorno

| Servicio | Variable       | Uso                                                                  |
| -------- | -------------- | -------------------------------------------------------------------- |
| Render   | `DATABASE_URL` | Connection string PostgreSQL de Neon                                 |
| Render   | `JWT_SECRET`   | Secreto de al menos 32 caracteres; Render genera uno en el blueprint |
| Render   | `CORS_ORIGIN`  | Uno o más orígenes frontend exactos, separados por comas             |
| Netlify  | `VITE_API_URL` | URL HTTPS de la API Render                                           |

Ejemplo:

```text
Render CORS_ORIGIN=https://tu-sitio.netlify.app
Netlify VITE_API_URL=https://quad-tour-api.onrender.com
```

Después del despliegue, verifica:

```text
https://quad-tour-api.onrender.com/api/healthz -> {"status":"ok"}
https://tu-sitio.netlify.app -> abre la aplicación
```

El endpoint de desarrollo `/api/migration` se retiró. El backend falla al arrancar en producción si faltan la base de datos, el secreto JWT o los orígenes CORS.

## Desarrollo local

Al clonar el repositorio, copia `.env.example` a `.env` en la raíz y configura `DATABASE_URL` con una base PostgreSQL local o una base Neon de desarrollo. `start-dev.bat`, las migraciones y el importador leen ese archivo; no uses la base productiva para desarrollar. `.env` está excluido de Git.
