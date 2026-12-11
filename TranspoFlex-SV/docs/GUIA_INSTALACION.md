# Guía: conectar Google Sheets con Google Apps Script

1. **Abrir Apps Script:** abre tu hoja (ID `1Z55Q7mECJo9y2WevhcETsi4MDdsIgG2TpG4TSXXXMro`) → menú **Extensiones → Apps Script**.
2. **Crear el proyecto:** se abre un proyecto vinculado a la hoja. Cámbiale el nombre a «TranspoFlex SV API».
3. **Pegar el código:** borra el contenido de `Código.gs` y pega todo `google-apps-script/Code.gs`. Guarda.
4. **Vincular la hoja:** el ID ya está en `SHEET_ID`. Selecciona la función `setup` y pulsa **Ejecutar**. Acepta los permisos (Google mostrará «app no verificada»: Configuración avanzada → Ir a … → Permitir). Se crea la pestaña «Solicitudes».
5. **Desplegar:** **Implementar → Nueva implementación** → tipo **Aplicación web**.
6. **Permisos:** «Ejecutar como: **Yo**» y «Quién tiene acceso: **Cualquier usuario**» (necesario para que visitantes sin cuenta Google registren solicitudes). La hoja sigue privada: no la compartas con permisos de edición públicos.
7. **Obtener la URL:** copia la URL de la aplicación web (termina en `/exec`).
8. **Colocarla:** en `js/config.js`, `APPS_SCRIPT_URL: "https://script.google.com/macros/s/…/exec"`.
9. **Probar la conexión:** abre la URL `/exec` en el navegador; debe mostrar `{"ok":true,...,"status":"online"}`. En el editor, ejecuta `probarRegistro` y revisa el registro: debe devolver `"ok":true` con un ID.
10. **Verificar en Sheets:** debe aparecer una fila «PRUEBA» con estado «Pendiente». Bórrala. Luego haz una solicitud desde la web y confirma que aparece con el mismo ID mostrado en pantalla.

**Si cambias el código:** Implementar → Administrar implementaciones → editar (lápiz) → Versión: **Nueva versión**. Así la URL no cambia.

## Notas técnicas
- La web envía `POST` con `Content-Type: text/plain` (sin preflight CORS) y sigue la redirección de Apps Script, por lo que **sí lee la respuesta** y solo muestra éxito si el script confirma el registro. No se usa `no-cors`.
- Anti-duplicados: cada envío lleva una clave; si se reintenta, el script devuelve el mismo ID (pestaña oculta `_Control`).
- El script solo agrega filas: la web no puede leer, editar ni borrar registros. `doGet` no devuelve datos.
- Si cambias nombres de vehículos en `js/config.js`, actualiza `VEHICULOS` en `Code.gs`.
