# Security Fixes — cabeceras de seguridad y redirect HTTPS

Rama: `security-hardening` · PR: https://github.com/SilviaMogas/VitalID/pull/126
Ámbito: solo seguridad. No cambia contenido visual ni lógica de negocio.
No se despliega nada desde este repo en este cambio (producción es sitio en vivo).

## Qué se añadió y dónde

### 1. Cabeceras de seguridad — `next.config.ts`

Regla global `source: "/:path*"` dentro del `headers()` existente (que ya llevaba
`X-Robots-Tag` para rutas no indexables). Open-Next (`@opennextjs/cloudflare`) aplica
estas cabeceras en el worker de Cloudflare a **todas** las respuestas que sirve
Next.js: HTML, rutas de API y assets estáticos.

| Cabecera | Valor | Por qué |
|---|---|---|
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` | Fuerza HTTPS en el navegador durante 2 años, incluidos subdominios. |
| `X-Content-Type-Options` | `nosniff` | Evita MIME-sniffing. |
| `X-Frame-Options` | `SAMEORIGIN` | Anti-clickjacking. Se mantiene porque el CSP es Report-Only y su `frame-ancestors` todavía no protege de verdad; se puede quitar al pasar el CSP a enforcing. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limita la fuga de URLs (con datos de usuario) a terceros. |
| `Content-Security-Policy-Report-Only` | ver abajo | Detecta y reporta violaciones **sin bloquear nada** (riesgo de rotura ≈ 0). Nunca se usa CSP enforcing para no romper el sitio. |

CSP (Report-Only):

```
default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline';
script-src 'self' 'unsafe-inline' https:; connect-src 'self' https: wss:
https://*.supabase.co; font-src 'self' data: https:; frame-ancestors 'self';
object-src 'none'; base-uri 'self'; form-action 'self' https:
```

Decisiones de la policy:

- `script-src 'unsafe-inline'`: necesario para los bootstrap scripts de Next.js y el
  bloque JSON-LD de `app/layout.tsx`.
- `connect-src https: wss: https://*.supabase.co`: cubre Supabase
  (`NEXT_PUBLIC_SUPABASE_URL`) y las APIs de wearables (Strava, Whoop, Oura…),
  llamadas desde el servidor.
- No hay scripts de terceros en el cliente (sin analytics; Stripe va por API de
  servidor), así que la policy es conservadora y no debería generar violaciones
  relevantes más allá del ruido inicial.

### 2. Redirect HTTP→HTTPS — `middleware.ts`

Nueva función `httpsRedirect()`, ejecutada como **primera** comprobación de
`middleware()` (antes del CSRF y del refresco de tokens):

- Solo en producción (`NODE_ENV === "production"`).
- Solo dispara si el edge/origen reporta explícitamente `x-forwarded-proto` ≠ `https`.
  Sin esa cabecera (dev local, health checks directos al origen) no redirige nada.
- Excluye `localhost`, `127.0.0.1`, `[::1]`, `0.0.0.0`, `*.localhost` y `*.local`,
  para no romper el preview local ni los tests.
- Código de estado **308** (preserva método y body: seguro para los POSTs de la app
  móvil en `/api/mobile/v1/` y del webhook de Stripe).
- El redirect y el CSRF no se tocan entre sí; el flujo existente del middleware
  (CSRF + refresco de tokens Supabase) queda intacto.

Límite conocido: el matcher del middleware excluye `_next/static`, `_next/image`,
`favicon.ico`, `/demo/`, `/companions/`, `/brand/`; esas rutas no pasan por el
redirect (las cabeceras sí las cubren, porque van por `next.config.ts`).

## Cómo verificarlo

Tras el despliegue del cambio en producción (`www.vitalid.site`):

```bash
# Cabeceras en una página HTML
curl -sI https://www.vitalid.site/ | grep -iE "strict-transport|x-content-type|x-frame|referrer-policy|content-security-policy"

# Esperado:
# strict-transport-security: max-age=63072000; includeSubDomains
# x-content-type-options: nosniff
# x-frame-options: SAMEORIGIN
# referrer-policy: strict-origin-when-cross-origin
# content-security-policy-report-only: default-src 'self'; ...

# Redirect HTTP → HTTPS (el worker debe responder 308)
curl -sI http://www.vitalid.site/ | head -3

# Esperado:
# HTTP/1.1 308 Permanent Redirect
# location: https://www.vitalid.site/

# El redirect no debe afectar a dev local (no hay x-forwarded-proto):
# npm run dev && curl -sI http://localhost:3000/   → 200, sin redirect
```

Verificación sintáctica usada en este cambio (sin installs pesados):

```bash
node --experimental-strip-types --check middleware.ts
node --experimental-strip-types --check next.config.ts
```

## Pendientes del panel de hosting

1. **Cloudflare — "Always Use HTTPS"**: activarlo en el dashboard de la zona
   `vitalid.site` cubriría el redirect al 100% de rutas (incluidas `_next/static`,
   `/demo/`, `/companions/`, `/brand/`, que hoy se saltan el redirect del middleware
   por el matcher). Si se activa, el redirect del middleware pasa a ser redundante
   (no dañino) y puede mantenerse como cinturón o retirarse.
2. **Vercel**: no aplica — el sitio se sirve desde Cloudflare Workers con dominio
   custom (`routes` en `wrangler.jsonc`), no hay deployment de Vercel que reactivar.
3. **CSP a enforcing** (futuro, opcional): monitorizar las violaciones de
   `Content-Security-Policy-Report-Only` en la consola del navegador; cuando el
   ruido sea cero o conocido, mover la cabecera a `Content-Security-Policy`
   (enforcing) y retirar `X-Frame-Options` (ya cubierto por `frame-ancestors`).
4. **HSTS**: confirmar antes de mergear que ningún subdominio de `vitalid.site`
   deba seguir servido por HTTP. Una vez los navegadores registran la política,
   es efectivamente irreversible durante el `max-age` (2 años).
