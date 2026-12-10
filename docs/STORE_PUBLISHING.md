# Publicación automática en Chrome Web Store y Firefox Add-ons

`.github/workflows/publish.yml` envía a revisión en ambas tiendas los mismos zips que
`release.yml` adjuntó al release `v<versión>` de GitHub (no vuelve a compilar; antes corre
`web-ext lint` sobre el paquete de Firefox). Se ejecuta:

- **Automáticamente** cuando `release.yml` crea un release nuevo (es decir, al subir a `main` un cambio
  de versión en `src/manifest.base.json`).
- **A mano** desde *Actions → Publish to stores → Run workflow*, eligiendo `both`, `chrome` o `firefox`
  (el release de esa versión tiene que existir).

Las tiendas rechazan una versión que ya tienen: sube la versión en `src/manifest.base.json` antes de publicar.
Si faltan los secretos de una tienda, ese job se salta con un aviso (no falla).

## Secretos

Los valores los generan las tiendas, no se pueden crear desde aquí. Ejecuta los comandos (Nushell) desde
la carpeta del repo: `gh secret set NOMBRE` sin `--body` pide el valor con entrada oculta, así que no
queda en el historial ni en la pantalla.

### Firefox (addons.mozilla.org)

1. Abre <https://addons.mozilla.org/developers/addon/api/key/> con la cuenta dueña del add-on y genera
   las credenciales (*Generate new credentials*).
2. Guárdalas en GitHub:

   ```nu
   ^gh secret set AMO_JWT_ISSUER   # pega "JWT issuer" (user:12345:67)
   ^gh secret set AMO_JWT_SECRET   # pega "JWT secret"
   ```

El job usa `web-ext sign --channel listed`: la versión queda en la cola de revisión de AMO.

### Chrome Web Store (API v2)

La API v1 dejó de tener soporte el 15 de octubre de 2026; el workflow usa la v2.

1. **ID del publicador**: Developer Dashboard (<https://chrome.google.com/webstore/devconsole/>) →
   *Publisher → Settings*.

   Ya configurado: `CWS_PUBLISHER_ID` = `23b6782b-ef23-496e-8096-3971336c63ef` y
   `CHROME_EXTENSION_ID` = `jappfnpemaaconilafnlhdkndccfkgen`.

2. **Credenciales**, una de estas dos opciones:

   **a) Cuenta de servicio sin claves, con Workload Identity Federation (recomendada, ya configurada)**

   La organización `mattxdd10-org` aplica la política `iam.disableServiceAccountKeyCreation`, así que no se
   pueden crear claves JSON. En su lugar, GitHub Actions cambia su token OIDC por un token de corta
   duración de la cuenta de servicio, y solo lo acepta para este repositorio (por `repository_id`).
   Configuración (proyecto `chrome-web-store-489420`, número `427682591025`):

   - Cuenta de servicio `cws-publisher@chrome-web-store-489420.iam.gserviceaccount.com`, sin roles,
     agregada en Developer Dashboard → *Settings → Service account* (solo se permite una por publicador).
   - APIs habilitadas: Chrome Web Store, IAM, IAM Credentials y STS.
   - Pool `github` con proveedor OIDC `ucursednt` (emisor `https://token.actions.githubusercontent.com`,
     condición `assertion.repository_id=='828705737'`).
   - `roles/iam.workloadIdentityUser` sobre la cuenta de servicio para
     `principalSet://iam.googleapis.com/projects/427682591025/locations/global/workloadIdentityPools/github/attribute.repository_id/828705737`.
   - Secretos `CWS_WIF_PROVIDER` (`projects/427682591025/locations/global/workloadIdentityPools/github/providers/ucursednt`)
     y `CWS_SERVICE_ACCOUNT` (el email de la cuenta de servicio).

   El job necesita `id-token: write`, y como `release.yml` llama a `publish.yml`, también ese job de
   `release.yml` debe tenerlo (un workflow llamado no puede tener más permisos que quien lo llama).

   **b) OAuth de usuario (respaldo)**
   `CHROME_CLIENT_ID`, `CHROME_CLIENT_SECRET` y `CHROME_REFRESH_TOKEN` (creados en marzo de 2026) solo se
   usan si faltan los secretos de la opción (a). Si la pantalla de consentimiento de OAuth está en modo
   *Testing*, Google invalida el refresh token a los 7 días, así que lo más probable es que ya no sirva.

## Comprobar

```nu
^gh secret list
^gh workflow run publish.yml -f store=both
^gh run watch
```
