# Amigo Secreto

La ruta `/amigo-secreto` admite un grupo por base de datos. Funciona en el mismo servidor Next.js que Teilen, sin cuentas adicionales. La portada pública solo explica el flujo. El enlace del grupo da acceso a la dirección, la fecha, los nombres y las preferencias. Para consultar un resultado y editar deseos se necesita el enlace personal y su código de cuatro dígitos.

## Variables

Usa el gestor de secretos del hosting o `.env.local` para desarrollo. Mantén los entornos de prueba y producción en bases separadas.

| Variable | Uso |
| --- | --- |
| `AMIGO_SECRETO_ADMIN` | Clave privada del panel de 8 a 256 caracteres. Se recomienda una contraseña única, aleatoria y de al menos 16 caracteres. En Vercel, actualiza la variable de producción y vuelve a desplegar. El cambio invalida las sesiones del panel. |
| `AMIGO_SECRETO_KEY` | Clave independiente de cifrado AES-256-GCM. Genera 64 caracteres hexadecimales con `openssl rand -hex 32`. Guárdala junto a tus respaldos de manera segura y separada de la base. Cambiarla sin volver a cifrar deja el evento ilegible. |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase que usa la web. Requerida para la opción Supabase. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública de la web. Por sí sola no da acceso al evento. |
| `AMIGO_SECRETO_DB_KEY` | Clave aleatoria de 64 caracteres hexadecimales en minúsculas, exclusiva de este servidor. La política RLS comprueba su huella SHA-256. Mantenla separada de las otras claves. |
| `AMIGO_SECRETO_SQLITE` | Ruta absoluta de un archivo en un directorio privado y persistente. Definirla selecciona SQLite en vez de Supabase. Déjala sin definir en Vercel. |
| `NEXT_PUBLIC_AMIGO_SECRETO_PHOTO` | Opcional. Ruta local pública de la foto, por ejemplo `/amigo-secreto/foto.webp` si la agregas a `public/amigo-secreto/`. Sin esta variable se usa la ilustración de Luna. Cualquier visitante podrá ver la foto. |

## Ejecución y publicación

1. Usa Node.js 22.13 o superior y conserva la configuración habitual de Teilen. Instala con `npm ci`. El proyecto descarga las fuentes durante la compilación y las sirve desde el propio dominio.
2. Elige un almacenamiento y configura las variables anteriores.
   - **Supabase y Vercel.** En una instalación nueva genera una clave de acceso con `openssl rand -hex 32` y calcula la huella con `printf %s "$AMIGO_SECRETO_DB_KEY" | openssl dgst -sha256`. Aplica primero [la tabla](../supabase/migrations/20261216134339_amigo_secreto.sql) y después [las políticas](../supabase/migrations/20261216134346_amigo_secreto_server_access.sql) con esa huella en ambos lugares. Solo la huella va al SQL. Las políticas limitan la lectura y actualización de la fila inicial al servidor que conoce la clave. Para rotar la clave actualiza ambas políticas y la variable de Vercel en el mismo mantenimiento. No se requiere una clave administrativa de Supabase. El API de datos debe estar habilitado. No ejecutes un despliegue masivo de migraciones sobre la base existente. Configura los secretos de producción en el proyecto de la web.
   - **Railway o servidor con volumen.** Monta un volumen privado en `/data`, usa una sola réplica y define `AMIGO_SECRETO_SQLITE=/data/amigo-secreto.sqlite`. El proceso necesita permiso de escritura en el directorio. En local usa un directorio privado fuera de `public` y del repositorio. El adaptador usa el módulo integrado `node:sqlite`. Nunca hay cambio automático de base ante errores.
3. Ejecuta `npm run dev` y abre [la portada local](http://localhost:3000/amigo-secreto). Para producción ejecuta `npm run build` y `npm start` o el proceso habitual de Vercel. Usa HTTPS para compartir y copiar enlaces. Si usas otro servidor, sirve tanto `/amigo-secreto` como `/api/amigo-secreto` desde el mismo dominio junto con los archivos de Next.js.
4. Desactiva el registro de cuerpos de solicitudes y respuestas y la grabación de sesiones en esta ruta, incluidos proxies y herramientas de monitoreo. Configura límites de tráfico por IP en el hosting. El límite interno de 10 intentos de clave fallidos por minuto es por instancia y se reinicia al reiniciar el proceso.
5. Abre **Panel de organización**, ingresa la clave, completa el evento y carga de 2 a 100 nombres distinguibles. Con dos personas el resultado es evidente. Puedes indicar exclusiones en ambos sentidos y deseos iniciales. Los cambios de hora en Santiago que generan horas ambiguas o inexistentes se rechazan. La fecha se exporta a un archivo de calendario en UTC.
6. Guarda el evento y pulsa **Sortear**. Comparte la portada con el grupo. En la fila de cada participante, **Compartir invitación** abre el menú nativo con un único mensaje que incluye su saludo, código de cuatro dígitos y enlace. Selecciona su chat privado de WhatsApp. **Copiar mensaje** copia la misma invitación completa. Si el menú no está disponible, también se copia el mensaje. Cualquiera que reciba ese mensaje puede abrir la invitación. El código se incluye en el texto, nunca en la URL ni en la miniatura. Los sorteos anteriores al cambio aceptan también los códigos originales de ocho dígitos hasta repetir o eliminar el sorteo. El panel se cierra al salir o recargar y la autorización vence en una hora.
7. Para corregir datos de fecha, lugar o título, edita el evento. Cambiar los nombres, su orden o las exclusiones anula los enlaces y requiere un nuevo sorteo. Se conservan los deseos de quienes mantienen su nombre exacto. **Repetir sorteo** requiere confirmación y rota todos los enlaces. Puede repetirse algún destinatario. Si otra persona cambió el evento mientras lo editabas, vuelve a entrar al panel antes de guardar.

8. **Eliminar sorteo** conserva el evento, las personas, sus deseos y las exclusiones. Anula los resultados y genera una nueva portada de grupo. **Eliminar evento** vacía la fila cifrada y deja el formulario listo para empezar de nuevo. Ambas opciones requieren escribir ELIMINAR y revocan los enlaces anteriores.

## Privacidad y pruebas

Los enlaces contienen 32 bytes aleatorios después de `#`. El cliente los envía en el cuerpo de un POST al servidor. El panel no recibe la lista de asignaciones. El código se comprueba en el servidor al abrir la invitación, consultar el resultado y modificar los deseos. Se deriva de una clave secreta y el enlace, sin guardar el código en el navegador al cerrar la invitación. Hay un máximo de seis intentos fallidos por enlace y minuto en cada instancia. Quien tenga el enlace y su código puede usarlos, incluida la persona que organiza. No se verifica la identidad. La miniatura de Luna es pública e idéntica para todas las personas. No compartas capturas ni enlaces personales en el chat grupal. Los cambios de preferencias se ven al volver a abrir o recargar la página. Revocar un enlace impide nuevas consultas, pero no borra información ya vista o copiada.

Ejecuta `node --experimental-strip-types --test scripts/amigo-secreto.test.mjs` para comprobar 10.000 sorteos con 15 participantes y 10.000 con exclusiones, grupos imposibles y la zona horaria. En una base de pruebas verifica además que el enlace del grupo no permita editar ni revelar, que los deseos se conserven al recargar y que al repetir el sorteo los enlaces previos dejen de funcionar. No hagas estas pruebas sobre un sorteo real.
