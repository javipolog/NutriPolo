# Auditoría de NutriPolo v1.21.0 (29 de diciembre de 2026)

La revisión fue de solo lectura.

**Estado (29/12/2026)**: hechos el bloque 1 (A1-A7, borradores en pendiente de cobro, céntimo de las rectificativas y rectificativas repetidas), el bloque 2 (A8-A13) y el bloque 3 (uso diario: diálogos, Inicio, próxima cita, búsqueda y estado de los planes). Del bloque 4 están hechos los fallos del calendario y los recordatorios de primera hora, la publicación (catálogo aparte, novedades en el aviso de actualización y caché de Rust), las listas largas, la limpieza de textos y archivos, y tres funciones: resumen del paciente en el editor de planes, exportar los datos de un paciente y aviso de solapes.

Pendiente: «Datos y seguridad», «Planes y mediciones», la primera sincronización de muchos eventos, y las funciones 3, 4 (la revisión antes de enviar), 5, 7 y 8 (arrastrar citas) de la sección 4.

**Cómo leerlo**

- **Comprobado**: reproducido con una prueba o visto en la app en marcha (navegador, datos inventados).
- **Código**: confirmado leyendo el código, sin reproducirlo.
- **Por confirmar**: lo encontró una revisión auxiliar y no se ha vuelto a comprobar. Hay que reproducirlo antes de arreglarlo.
- **Esfuerzo**: S (horas), M (un día o dos), L (más).

**No revisado**: la app instalada con Tauri, Google, Drive, SMTP y WhatsApp reales, el PC de la consulta ni datos reales. El código Rust no se ha compilado aquí; lo hace el CI.

## Estado general

La base es sólida: pasan los 368 tests, el build funciona, el CI está en verde y casi toda la auditoría de noviembre está hecha. Los fallos importantes se concentran en la recuperación de datos, las facturas al restaurar o rectificar, algunos cálculos y avisos de salud, y casos límite del calendario.

## 1. Prioridad alta

### Datos y copias

| # | Problema | Dónde | Estado | Arreglo |
|---|---|---|---|---|
| A1 | Si `nutripolo-storage` está dañado o vacío y se restaura desde la pantalla de error, la app parece normal pero no vuelve a escribir sus archivos de datos. Al reiniciar aparece vacía. Las copias automáticas sí se siguen escribiendo (por confirmar), así que se podría recuperar. | `store.js:258,297,2641`, `LoadErrorScreen.jsx` | Comprobado | S: reiniciar el estado del almacenamiento tras la cuarentena y vaciar la cola hasta el final |
| A2 | Si lo dañado es solo una parte, restaurar funciona, pero sale un error falso de «no se han podido guardar». | igual | Comprobado | Con A1 |
| A3 | Restaurar una copia devuelve a borrador una factura ya emitida y su número vuelve a quedar libre (riesgo de duplicado). También se pierde la marca de anulada. | `store.js:1317-1329` | Comprobado | S: si la factura actual está emitida, conservarla |
| A4 | En un PC nuevo, la primera subida puede sobrescribir la copia buena de Drive de ese día. La de días anteriores queda. | `driveBackupService.js:90-91` | Código | S: archivo aparte si la copia de hoy no la subió esta instalación |

### Facturación

| # | Problema | Dónde | Estado | Arreglo |
|---|---|---|---|---|
| A5 | Se puede emitir una factura sin fecha o de un cliente borrado (destinatario vacío). | `invoicing.js:81,115-128`, `InvoiceModal.jsx:141,337` | Comprobado | S: bloquearlo en `issueProblems` |
| A6 | Las facturas sin fecha no llegan al libro de ingresos; una fecha futura bloquea la serie; una rectificativa puede ser anterior a su original. | igual | Por confirmar | Con A5 |
| A7 | Los totales de cobrado y pendiente salen mal tras rectificar. | `Dashboard.jsx:627-634,685-693`, `invoicing.js:216-227` | Por confirmar | M: una única función de estado de cobro |

### Salud y pacientes

| # | Problema | Dónde | Estado | Arreglo |
|---|---|---|---|---|
| A8 | Los decimales con punto y tres cifras se leen como miles: `1.375` → 1375, `72.500` → 72500. Con coma va bien. Un factor de actividad así dispara las kcal. | `energia.js:36-37` | Comprobado | S: aceptar miles solo en campos de kcal |
| A9 | Al redactar un plan no se ven las alergias ni las intolerancias del paciente. Tampoco en la cabecera de la ficha, solo en Perfil. | `plan/PlanificacionEditor.jsx` (~1067) | Comprobado | S: franja fija |
| A10 | Al pasar un plan de deportivo a general se queda la guía de raciones de deportista. | `PlanificacionEditor.jsx:924-925` | Por confirmar | S |

### Calendario y avisos

| # | Problema | Dónde | Estado | Arreglo |
|---|---|---|---|---|
| A11 | Reactivar una cita cancelada sin conexión, o mientras sincroniza, puede acabar borrándola, sin deshacer. | `googleCalendarService.js` (~715, 1255, 1359) | Comprobado | S: marcar `restoreRemote` |
| A12 | Pacientes con el mismo nombre se mezclan: se asigna por nombre aunque el teléfono de la cita no coincida con la ficha. Un recordatorio podría ir a otra persona. | `fuzzyMatcher.js` (`decidePatient`), `store.js:1741` | Comprobado | M: si el contacto contradice, solo proponer |
| A13 | Cuando caduca la sesión de Google no sale el aviso de caducidad y los recordatorios retenidos no cuentan en el indicador. | `useBackgroundJobs.js` (~299-303) | Comprobado | S |

## 2. Prioridad media

### Facturación

- **Los borradores cuentan como «Pendiente de cobro»** en Inicio: con datos de prueba, de 530 € a 1.529 €. Comprobado.
- **Anular del todo puede fallar por 1 céntimo**: 45,50 € con 15 % de IRPF da 38,67 y −38,68, y la original sigue pendiente (`store.js:476-496`). Comprobado.
- **Se pueden emitir dos rectificativas totales** de la misma factura; el neto queda en negativo. Comprobado.
- **«Emitir» es irreversible y no pide confirmación** ni enseña una vista previa. Por confirmar.

### Inicio y uso diario

- **«Próxima cita» en la consulta se guarda, pero no se usa en ningún sitio.** Debería crear la cita. Comprobado.
- **Los planes nacen como «Borrador» y nada los activa al enviarlos**: «Planes activos» marcaba 0 con 25 planes. Comprobado.
- **Etiquetas cambiadas en la tarjeta de clientes** («este mes» / «vs mes anterior»). Código.
- **Las citas pasadas solo se completan a mano**, y de eso dependen última visita, sin facturar y seguimientos. Código.
- **«Consultas sin facturar» y «clientes sin seguimiento» abren la lista completa**, sin filtrar. Comprobado.
- **La búsqueda distingue acentos** en Facturación: «jose» 0 resultados, «josé» 4. Comprobado. En Ctrl+K pasa igual con planes y facturas, y sus resultados cambian de vista sin abrir el elemento. Código.

### Diseño

- **Todos los diálogos y el editor quedan 20 px por debajo de su sitio** y asoma la página de detrás (`UI.jsx:265,551`, `PlanificacionEditor.jsx:1057`). Arreglo S: montarlos con un portal. Comprobado.

### Calendario

Comprobado con pruebas simuladas:

- Mover una cita entre calendarios la deja cancelada o sin paciente.
- Si una cita creada en la app se hace periódica en Google, las repeticiones no aparecen.
- Reiniciar la agenda devuelve sin paciente las citas creadas en la app.
- «Ignorar» hace lo mismo que «Aceptar borrados».
- Una cancelación sin conexión se pierde si Google cambió después.
- Restaurar una copia antigua reactiva recordatorios ya enviados.
- Títulos como «Cita con Ana López» o «Ana López online» proponen un paciente nuevo.

Por confirmar: con 3-12 h de antelación, los recordatorios de citas a primera hora no salen (`reminderService.js:139`).

### Datos y seguridad

- Restaurar en un PC nuevo pierde la configuración de Google. Código.
- Por confirmar: un cambio de contraseña del cifrado puede quedar a medias (`main.rs:850-888`), las copias sin cifrar siguen en Drive tras activar el cifrado, una actualización puede cerrar la app con un formulario abierto, y borrar un PDF puede fallar sin avisar.
- No hay clave de recuperación del cifrado (por confirmar) ni exportación de los datos de un paciente (código).

### Planes y mediciones (por confirmar)

- Copiar un plan entre pacientes arrastra notas y datos de la competición.
- «Copiar todas» desde un plan general quita entrenamientos y competición, aunque la confirmación dice otra cosa.
- Se aceptan valores imposibles (edad, altura en metros, cafeína por kg).
- El peso escrito en la tarjeta de energía manda sobre los pesajes posteriores.
- La portada del PDF se desborda con 11 entradas o más.

### Rendimiento y publicación

- **Publicar una versión tarda unos 34 minutos, y 25 son la importación del catálogo de Mercadona.** El build son 4 min y los tests de Rust, 3. Sacarla a un flujo aparte es S-M. Comprobado.
- Por confirmar: la caché de Rust no se aprovecha, y la 1.21.0 salió con 281 de 291 alimentos.
- Por confirmar, con 400 clientes y 5.000 citas: la primera sincronización de 1.000 eventos bloquea ~1,6 s, y Facturas con todos los años tarda 232 ms en abrir y 104 ms por tecla.
- `save_data` y `load_data` son síncronas en Rust. Código.
- No hay registro de errores en producción ni ESLint. Por confirmar.

## 3. Prioridad baja

- Ficha: los planes salen como «29/12/2026 —» y «borrador» en crudo, sin ordenar; los documentos están dentro de «Planes».
- «60 clientes» y «25 planes» salen en catalán aunque la app esté en castellano.
- A 1366×768 caben unos 5 clientes por pantalla, no se pueden ordenar, y el menú semanal se corta con la vista previa abierta.
- Los botones de recordatorio miden 21×21 px, pequeños para acertar.
- Ctrl+K pierde lo que se teclea en los primeros 50 ms.
- El aviso de actualización solo dice «Descarga el instalador MSI para actualizar.» (`release.yml:60`): debería contar las novedades.
- Sobran `public/pdf.worker.min.mjs` (1,08 MB) y `public/logo-polo.png`; `CLAUDE.md` cita `ConsultationsView.jsx`, que ya no existe.
- Por confirmar: 134 claves de traducción sin usar y 132 sin inglés; el PDF de factura toma ubicación y texto de IVA de los ajustes actuales; las rectificativas negativas muestran el IBAN.

**VeriFactu**: una nota de la AEAT (actualizada el 10/12/2026) habla de estar adaptado antes del 6 de octubre de 2028. No distingue autónomos de sociedades: confirmarlo con el gestor.

## 4. Funciones que más aportarían

1. **Contexto del paciente en el editor de planes**: alergias, gustos, necesidades y último peso; después, resaltar los alérgenos en los platos.
2. **Cerrar la consulta en un paso** desde la agenda de hoy: Completada / No vino, Facturar y Próxima cita.
3. **Estado de los avisos**: qué ha salido, qué está retenido y por qué.
4. **Revisión antes de enviar un plan**, que además lo active.
5. Bonos o packs vinculados a consultas, y factura mensual por clínica.
6. Exportar los datos de un paciente.
7. Cifrado con código de recuperación, compatible con la copia en Drive.
8. Agenda: arrastrar citas y avisar de solapes.

## 5. Simplificar

- Una sola función para cada cosa: validar números, estado de cobro y quitar acentos.
- Sacar las migraciones de `store.js`, separar `i18n.js` por idioma y la sección de Google de `SettingsView.jsx`.
- Una única fuente para el número de versión.
- Tauri 2, más adelante (L).

## 6. Orden propuesto

1. **Datos y facturas**: A1-A7, borradores en pendiente y céntimo de las rectificativas.
2. **Salud y pacientes**: A8-A13.
3. **Uso diario**: diálogos, Inicio, próxima cita, búsqueda y estado de los planes.
4. **Resto**: calendario, publicación, listas largas, limpieza y funciones nuevas.
