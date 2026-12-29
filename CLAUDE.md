# CLAUDE.md - NutriPolo App

## Descripcion del Projecte

Aplicacio d'escriptori per a Windows 11 per a la gestio de consultes de nutricionistes. Desenvolupada amb **Tauri 1.5** (Rust + React), permet gestionar clients, consultes, plans nutricionals, facturacio, mesures corporals, documents, integracio amb Google Calendar i recordatoris de cites (email + WhatsApp).

**Autor:** Javier Polo Garcia
**Llicencia:** MIT
**Versio:** 1.21.0
**Identificador:** com.nutripolo.app

---

## Stack Tecnologic

### Frontend (React 18)
- **React 18.2** - Biblioteca d'UI
- **Zustand 4.4** - Gestio d'estat global amb persistencia
- **Tailwind CSS 3.3** - Estils utility-first
- **Lucide React** - Icones
- **Recharts 2.10** - Grafics i visualitzacions
- **pdf-lib + fontkit** - Generacio de PDFs vectorials (factures i plans), tots amb Onest

### Backend (Rust)
- **Tauri 1.5** - Framework d'apps d'escriptori
- **Serde / Serde JSON** - Serialitzacio
- **lettre 0.11** - Enviament d'emails SMTP
- **reqwest 0.12** - Client HTTP (Google Calendar OAuth)
- **base64** - Codificacio de fitxers

### Build Tools
- **Vite 5** - Bundler i dev server
- **PostCSS + Autoprefixer** - Processament CSS

---

## Estructura del Projecte

```
nutripolo-app/
├── src/                              # Frontend React
│   ├── components/                   # Components UI
│   │   ├── CalendarView.jsx          # Vista calendari (setmana/mes)
│   │   ├── ClientDetailView.jsx      # Fitxa completa del client (tabs)
│   │   ├── client/InterviewTab.jsx   # Pestanya Entrevista (primera visita, amb teclat)
│   │   ├── client/FollowUpTable.jsx  # Taula de seguiments de pesatge (mètriques × dates)
│   │   ├── client/EnergyNeedsCard.jsx # Necessitats energètiques (TMB, NEED, macros)
│   │   ├── client/FoodAlerts.jsx     # Franja d'al·lèrgies i intoleràncies (editors de plans i capçalera de la fitxa)
│   │   ├── client/ClientBrief.jsx    # Resum de la clienta als editors de plans (pes, necessitats, gustos, salut)
│   │   ├── client/fields.jsx         # Camps compactes (AutoTextarea, NumberInput, dreceres)
│   │   ├── ClientDocuments.jsx       # Gestio de documents per client
│   │   ├── ClientModal.jsx           # Modal creacio/edicio clients
│   │   ├── ClientsView.jsx           # Llistat de clients
│   │   ├── CommandPalette.jsx        # Paleta de comandes (Ctrl+K)
│   │   ├── ConsultationModal.jsx     # Modal creacio/edicio consultes + GCal push
│   │   ├── Dashboard.jsx             # Vista principal amb estadistiques
│   │   ├── AppointmentsToClose.jsx   # Inici: cites passades per tancar (Completada / No va venir)
│   │   ├── UnbilledConsultations.jsx # Facturació: consultes sense facturar, per client
│   │   ├── DriveBackupBanner.jsx     # Avís a l'Inici mentre la còpia a Drive no funciona (reconnectar amb un clic)
│   │   ├── DocumentMetadataModal.jsx # Modal metadades de documents
│   │   ├── InvoiceModal.jsx          # Modal creacio/edicio factures
│   │   ├── Invoices.jsx              # Llistat de factures
│   │   ├── MeasurementChart.jsx      # Pestanya Mediciones: seguiments + grafic + necessitats
│   │   ├── LoadErrorScreen.jsx       # Pantalla si el fitxer de dades no es pot llegir
│   │   ├── NutritionPlanEditor.jsx   # Vista Planes (pestanyes Planes / Alimentos / Recetas) + editor antic (per àpats)
│   │   ├── plan/FoodsView.jsx        # Pestanya Alimentos: catàleg d'aliments bàsics (Mercadona + nutrició)
│   │   ├── plan/PlanificacionEditor.jsx # Editor a pantalla completa de la planificació setmanal
│   │   ├── plan/SportEditors.jsx     # Parts esportives de l'editor (tipus i pes, preses d'entrenament, pla de competició)
│   │   ├── plan/editorParts.jsx      # Estils i botons compartits pels editors de planificació
│   │   ├── plan/PdfPreview.jsx       # Vista prèvia en viu d'un PDF (pdf.js)
│   │   ├── plan/WebRecipePicker.jsx  # Llista de receptes de nutripoloraquel.com (WebRecipeList: selector i pestanya Recetas)
│   │   ├── plan/FoodCatalogPicker.jsx # Selector del catàleg d'aliments amb foto
│   │   ├── PatientSuggestionsInbox.jsx # Pacients de Google Calendar per revisar (vincular / crear fitxa)
│   │   ├── RemindersPanel.jsx        # Panells de recordatoris i de ressenyes (Dashboard)
│   │   ├── SendEmailModal.jsx        # Modal enviament d'emails amb adjunts
│   │   ├── ServicesView.jsx          # Gestio de serveis/tarifes
│   │   ├── SettingsView.jsx          # Configuracio de l'app
│   │   ├── settings/RemindersSection.jsx # Ajustos de recordatoris + editor de plantilles
│   │   ├── settings/ReviewRequestsSection.jsx # Ajustos de ressenyes de Google
│   │   ├── settings/DriveBackupSection.jsx # Còpia a Google Drive (interruptor, estat, pujar, restaurar)
│   │   ├── UnlockScreen.jsx          # Desbloqueig (xifratge AES-256)
│   │   └── UI.jsx                    # Components base reutilitzables (toast, confirm, etc.)
│   │
│   ├── hooks/
│   │   ├── useBackgroundJobs.js      # Auto-sync GCal + enviament automatic de recordatoris
│   │   ├── useReminderActions.js     # Accions de recordatori (WhatsApp / email) amb registre
│   │   ├── useWebRecipes.js          # Receptes de la web en memòria cau + sincronització
│   │   ├── useShowMore.js            # Llistes llargues: les primeres 60 i «Mostrar més» (amb ShowMore de UI.jsx)
│   │   ├── usePlanDelivery.js        # Un pla passa a actiu quan s'envia (o ho ofereix en baixar-lo)
│   │   ├── useOpenFocused.js         # Obre l'element triat a Ctrl+K en arribar a la vista
│   │   ├── useKeyboardForm.js        # Navegacio de caselles tipus full de calcul
│   │   └── useNow.js                 # Rellotge que es refresca
│   │
│   ├── services/                     # Serveis de negoci
│   │   ├── backupPolicy.js           # Regles de les còpies: recomptes, caiguda brusca, fitxers de Drive (pur, amb tests)
│   │   ├── driveBackupService.js     # Còpia a Google Drive (pujar, llistar, restaurar)
│   │   ├── clientBrief.js            # Resum per a l'editor de plans (pur, amb tests)
│   │   ├── clientExport.js           # Còpia de les dades d'un pacient (pur, amb tests)
│   │   ├── clientList.js             # Ordre del llistat de clients (pur, amb tests)
│   │   ├── dailyWork.js              # Cites per tancar, pròxima cita i solapaments (pur, amb tests)
│   │   ├── planStatus.js             # Estat dels plans: vigent, activar en enviar (pur, amb tests)
│   │   ├── search.js                 # Cerca sense accents: foldText, matchesText, foldRange (pur, amb tests)
│   │   ├── documentService.js        # Upload/open/delete documents via Tauri
│   │   ├── emailService.js           # Enviament d'emails via SMTP
│   │   ├── googleCalendarService.js  # Sync bidireccional amb Google Calendar
│   │   ├── invoiceDesignPresets.js   # Presets de disseny per factures
│   │   ├── foodCatalog.js            # Càrrega i filtres del catàleg d'aliments (pur, amb tests)
│   │   ├── genericFoods.js           # Aliments genèrics amb foto (pur, amb tests)
│   │   ├── fuzzyMatcher.js           # Quin pacient es cada cita importada (pur, amb tests)
│   │   ├── pdfFonts.js               # Fonts dels PDF (Onest) i fetch amb cache
│   │   ├── pdfLogo.js                # Marca NutriPolo vectorial per als PDF (planificacions i factures)
│   │   ├── invoicing.js              # Factures: esborrany → emesa, rectificatives, llibre d'ingressos (pur, amb tests)
│   │   ├── pdfInvoiceGenerator.js    # Generacio PDF factures (pdf-lib)
│   │   ├── pdfPlanGenerator.js       # Generacio PDF plans antics per àpats (pdf-lib)
│   │   ├── pdfPlanificacionGenerator.js # PDF de la planificació (substitueix Canva; Onest + icones Lucide)
│   │   ├── planificacion.js          # Model de la planificació (pur, amb tests)
│   │   ├── deportiva.js              # Planificació esportiva: g/kg, preses d'entrenament, competició (pur, amb tests)
│   │   ├── planPdf.js                # Tria generador segons format + imatges de productes
│   │   ├── reminderService.js        # Logica de recordatoris (pura, amb tests) + wa.me / SMTP
│   │   ├── webRecipes.js             # Receptari de la web: API REST + parseig HTML (pur, amb tests)
│   │   ├── reviewRequestService.js   # Peticio de ressenya a Google despres de la consulta (pura, amb tests)
│   │   ├── entrevista.js             # Model de l'entrevista de primera visita (pur, amb tests)
│   │   ├── energia.js                # TMB, NEED, macros i parseDecimal (pur, amb tests)
│   │   └── keyboardGrid.js           # On salta cada tecla en els formularis rapids (pur, amb tests)
│   │
│   ├── data/
│   │   ├── recetasPlanificaciones.json # Receptes dels plans antics de Canva (llavor de "Mis recetas")
│   │   └── recetasPlanificacionesV15.json # Firma de cada recepta de la v1.18.0 → la nova (migració v16)
│   │
│   ├── stores/                       # Estat global (Zustand)
│   │   └── store.js                  # Store unic amb totes les entitats
│   │
│   ├── App.jsx                       # Component arrel + navegacio per vistes
│   ├── i18n.js                       # Traduccions ES/CA/EN (fallback per clau a ES)
│   ├── whatsNew.js                   # Novetats de la versió: finestra de l'app i notes de la release
│   ├── main.jsx                      # Punt d'entrada React
│   └── styles.css                    # Variables de tema (paleta clar/fosc) i estils globals
│
├── src-tauri/                        # Backend Rust
│   ├── src/
│   │   ├── main.rs                   # Comandes IPC: save/load, email SMTP, documents, keyring
│   │   ├── encryption.rs             # AES-256-GCM + Argon2id
│   │   ├── google_calendar.rs        # OAuth2 + API Google Calendar
│   │   └── google_drive.rs           # Còpia a Google Drive (scope drive.file)
│   ├── icons/                        # Icones de l'aplicacio
│   ├── Cargo.toml                    # Dependencies Rust
│   └── tauri.conf.json               # Configuracio Tauri + CSP + bundle
│
├── public/                           # Assets estatics
│   ├── alimentos/                    # Fotos del catàleg d'aliments (480 px, fons blanc)
│   ├── icon.svg                      # Icona SVG
│   └── icon-nutripolo.svg            # Icona NutriPolo
│
├── package.json                      # Dependencies Node.js
├── vite.config.js                    # Configuracio Vite
├── tailwind.config.js                # Configuracio Tailwind (paleta NutriPolo)
└── postcss.config.js                 # Configuracio PostCSS
```

---

## Comandes Principals

```bash
# Instal·lar dependencies
npm install

# Desenvolupament amb hot-reload
npm run tauri:dev

# Nomes frontend (sense Tauri)
npm run dev

# Compilar frontend
npm run build

# Tests unitaris (vitest); el CI (.github/workflows/ci.yml) els passa a cada PR, amb el build, cargo test i clippy
npm test

# Compilar aplicacio completa (.exe)
npm run tauri:build

# Preview del build frontend
npm run preview
```

---

## Funcions Tauri (IPC)

### Comandes disponibles (Rust -> JS)

```rust
// Dades
fn save_data(app_handle, key, value) -> Result<(), String>      // escriptura atomica (.tmp + rename)
fn load_data(app_handle, key) -> Result<String, String>
fn delete_data(app_handle, key) -> Result<(), String>
fn quarantine_data(app_handle, key) -> Result<(), String>       // mou un fitxer illegible a *.corrupt-<ts>
fn list_data_keys(app_handle, prefix) -> Result<Vec<String>, String>  // claus al disc (troba les còpies encara que el manifest es perdi)

// Secrets (Windows Credential Manager)
fn store_smtp_password / get_smtp_password / clear_smtp_password / has_smtp_password
fn secret_set(name, value) / secret_get(name) / secret_clear(name)  // nomes gcal_refresh_token, gcal_client_secret

// Xifratge
fn encryption_is_enabled / encryption_is_unlocked / encryption_setup / encryption_unlock
fn encryption_lock / encryption_change_password

// Fitxers
fn open_file(path) -> Result<(), String>   // nomes PDF; desxifra a temporal si cal
fn copy_file_to_documents(app_handle, source_path, client_id, dest_filename) -> Result<String, String>
fn read_file_as_base64(app_handle, path) -> Result<String, String>
fn delete_document_file(app_handle, path) -> Result<(), String>
fn delete_documents_directory(app_handle, client_id) -> Result<(), String>
fn save_bytes_to_documents(app_handle, client_id, dest_filename, base64_data) -> Result<String, String>

// Email SMTP
fn send_email_smtp(to_email, to_name, subject, body_text, pdf_base64, pdf_filename, smtp_config) -> SendEmailResult
fn test_smtp_connection(smtp_config) -> SendEmailResult

// Google Calendar (modul google_calendar)
fn gcal_start_auth(client_id) -> Result<AuthResponse, String>
fn gcal_exchange_token(client_id, client_secret, code, redirect_uri) -> Result<TokenResponse, String>
fn gcal_refresh_token(client_id, client_secret, refresh_token) -> Result<TokenResponse, String>
fn gcal_revoke_token(token) -> Result<(), String>
fn gcal_list_calendars(token) -> Result<String, String>
fn gcal_list_events(token, calendar_id, time_min, time_max, time_zone) -> Result<String, String>  // inclou cancel·lats (showDeleted) i `attendees` (correus, sense el propietari ni sales) + `organizer` / `organizer_self`
fn gcal_get_event(token, calendar_id, event_id) -> Result<String, String>
fn gcal_create_event(token, calendar_id, event_json) -> Result<String, String>      // id determinista; 409 → PATCH
fn gcal_update_event(token, calendar_id, event_id, event_json) -> Result<String, String>  // PATCH
fn gcal_delete_event(token, calendar_id, event_id) -> Result<(), String>

// Google Drive (modul google_drive, scope drive.file: només la carpeta i els fitxers que crea l'app)
fn gdrive_find_or_create_folder(token, name) -> Result<String, String>
fn gdrive_list_files(token, folder_id) -> Result<Vec<DriveFile>, String>
fn gdrive_upload_file(token, folder_id, name, content, file_id?) -> Result<DriveFile, String>  // amb file_id el reescriu; si ja no hi és, el crea
fn gdrive_download_file(token, file_id) -> Result<String, String>
fn gdrive_delete_file(token, file_id) -> Result<(), String>

// Receptari de la web (nomes nutripoloraquel.com: /wp-json/wp/v2/receta i /receta/...)
fn recipes_fetch(path) -> Result<String, String>

// Segon pla (safata del sistema + inici amb Windows)
fn autostart_is_enabled() / autostart_set(enabled)   // clau Run del registre, arrenca amb --hidden
fn configure_tray(close_to_tray, show_label, quit_label)
fn quit_app()                                         // el JS el crida despres de flushAllPending (event `tray-quit`)
fn cancel_quit()                                      // el JS es queda obert (canvis sense desar o escriptura fallida) i mostra la finestra
```

---

## Patrons i Convencions

### Components React
- Components funcionals amb hooks
- Props destructurades
- Navegacio per vistes via `currentView` al store (sense React Router)
- i18n via `src/i18n.js` amb suport ES/CA
- `viewFocus` (store, no es desa): `openView(vista, { list })` obre la llista només amb el que compta un avís d'Inici (`followups`, `expiring`, `unbilled`; `ListFocusBar` per treure el filtre) i `openView(vista, { open: id })` obre l'element (Ctrl+K, `useOpenFocused`). `setCurrentView` el neteja
- Cerques: sempre amb `matchesText` / `foldText` (sense accents ni majúscules), mai `toLowerCase().includes`

### Dia a dia (Inici i cites)
- «Citas por cerrar» (`appointmentsToClose`): cites acabades que encara són `programada` i tenen pacient. Es tanquen amb `setConsultationsEstado`, que no toca `localUpdatedAt` (Google no té aquest estat); l'última visita, els seguiments i el que queda per facturar només compten les `completada`
- «Próxima cita» a la fitxa de la cita crea la cita en desar (`buildNextAppointment`: mateix client, lloc i durada; després d'una primera visita, «Seguimiento»). El camp antic `proximaCita` només es llegeix, per oferir la data que hi havia anotada
- Estat dels plans: neixen `borrador`; en enviar-los per email passen a `activo` i l'anterior del mateix client i tipus a `completado` (`deliverPlan`, amb Desfer); posar-ne un en actiu a mà, a la llista o a l'editor, també tanca l'anterior (`activatePlan`). En baixar el PDF o desar-lo a la fitxa només s'ofereix. «Planes activos» compta els vigents (`isPlanInForce`: actius i sense data de fi passada)

### Gestio d'Estat
- **Zustand** amb persistencia automatica al filesystem via Tauri, per parts (vegeu Persistencia de Dades)
- Store unic (`store.js`) amb totes les entitats i accions
- Undo/redo integrat (`_history`, `_future`)
- Migracions a `migrateStore` (STORE_VERSION); `config` es fusiona amb els valors per defecte en hidratar
- Si el fitxer de dades no es pot llegir, les escriptures queden bloquejades (`getLoadFailure`); també un `.enc` sense `encryption.json` (`not_unlocked`). `LoadErrorScreen` llegeix i valida la còpia abans de moure el fitxer a quarantena i crida `restartStorage()` abans de posar les dades (sense això no es tornaria a desar res)
- `flushAllPending()` torna `true` si tot és al disc (espera també les escriptures en curs i la segona tanda del fitxer principal). Sortir i instal·lar una actualització no continuen si no (ni amb un formulari amb canvis: `setUnsavedWork` / `hasUnsavedWork` a `UI.jsx`, que ja fan servir `Modal guardChanges` i l'editor de planificacions). El bloqueig automàtic, en aquests casos, tapa la pantalla amb `ScreenLock` (sense recarregar, la clau segueix en memòria per poder desar) en lloc de no bloquejar
- Còpies automàtiques: una per dia des de `useBackgroundJobs` (també amb l'app a la safata), 7 a la rotació, mai d'un store buit; la del dia es reescriu un minut després de cada canvi (`runAutoBackup({ refresh: true })`, 5 com a molt) i, si la nova sembla una caiguda brusca (`looksShrunk`: una llista buida o una de 10+ reduïda a la meitat), abans es desa l'anterior a `backup-safety` (`reason: 'shrink'`); la llista surt dels fitxers (`list_data_keys`), no només del manifest. Restaurar o importar: `readBackup` valida (rebutja altres JSON i versions més noves), es desa abans `backup-safety` ("Abans de l'última restauració") i es conserven les factures posteriors a la còpia, les que ja estan emeses tal com són ara (número, anul·lació, cobrament) i l'estat dels recordatoris (`restoredState`)
- Còpia a Google Drive (`driveBackupService`, `config.driveBackup.enabled`, estat a `driveBackup`): mateixa connexió de Google, carpeta «NutriPolo - Copias de seguridad», un fitxer per dia (`nutripolo-copia-AAAA-MM-DD.json`) reescrit 3 min després dels canvis (15 com a molt, mai més sovint que cada 10) i un cop si l'última té més de 12 h; 30 dies. Una caiguda brusca respecte a l'última pujada, o un fitxer del dia que no ha pujat aquesta instal·lació (PC nou o segon PC: `lastFile`), va a un fitxer apart amb l'hora i el del dia no es toca. Cal reconnectar Google per donar el permís de Drive i tenir l'API de Drive activada al projecte de Google Cloud. Amb el xifratge activat la còpia a Drive s'atura (`reason: 'encrypted'`: es pujaria en clar) fins que s'implementi pujar-la xifrada: es comprova en començar i just abans d'enviar (si no es pot saber, no es puja) i `gdrive_upload_file` també ho rebutja (`drive_encrypted`); `encryption_setup` atura les pujades noves i espera les que estan en curs (`hold_drive_uploads` / `begin_drive_upload`), perquè el bloqueig del vault no es pot mantenir durant una pujada. Es pot restaurar des d'Ajustes amb Google connectat i el permís de Drive, encara que la pujada estigui aturada o apagada. Mentre no funciona (sense connectar, caducada, sense permís, errors o més d'un dia sense còpia: `driveBackupAlert`) hi ha un avís a l'Inici que només es pot ajornar 4 h; si Google ja estava configurat reconnecta amb un clic (`googleCalendar.reconnect`, que també fa servir Ajustes) i, si no, obre Ajustes a la secció (`openSettingsAt`). En obrir l'app, un avís més si fa 3 dies (o mai) que no hi ha còpia. La connexió amb Google no és obligatòria: l'app ha de funcionar sense xarxa
- Xifratge (Rust): totes les lectures/escriptures prenen `VAULT` (RwLock) i l'activació / canvi de contrasenya l'agafen en exclusiva. El canvi de contrasenya és transaccional (`backup_pre_rekey`: si falla es restaura; a l'arrencada `recover_vault` resol un canvi tallat). `encryption.json` té una còpia a `encryption.backup.json`. `write_atomic` fa `sync_all` abans del rename
- Canvis de sincronitzacio o de recordatoris no han de tocar `localUpdatedAt` (si no, es fa push a Google)

### Google Calendar
- Scopes minims: `calendar.events` + `calendar.calendarlist.readonly` + `drive.file` (còpia a Drive); OAuth loopback a `127.0.0.1` amb PKCE + `state`
- Totes les escriptures a Google (push, esborrat, sync) passen per una sola cua a `googleCalendarService`
- Escriptures del sync: `updateConsultation(id, data, { sync: true })`; les de l'usuari descarten els camps de sync (`SYNC_FIELDS`) i actualitzen `localUpdatedAt`
- Esdeveniments creats amb id determinista (`googleEventIdFor`) → mai duplicats
- Un esdeveniment mogut de calendari conserva l'id i sembla esborrat a l'antic: abans de treure una cita es busca als altres calendaris (`_settleRemoved`) i, si hi és viu, la cita el segueix amb pacient i notes (`_adopt`). Una cita de l'app feta periòdica a Google queda vinculada a la seva repetició (`_relinkSeries`) i les altres s'importen amb el mateix pacient. Una cancel·lació feta aquí guanya sempre a un canvi posterior a Google
- Avís d'esborrat massiu: «Conservar las citas» marca les que han perdut l'esdeveniment amb `remoteKept` (cap sync les treu ni les puja; la marca marxa si l'esdeveniment torna); «Aceptar borrados» les treu
- `sentByEvent` recorda per esdeveniment el que ja s'ha enviat i, en reiniciar l'agenda, el pacient triat a mà o a l'app
- Esborrar: `googleCalendar.deleteConsultation` (tombstone a `gcalPendingDeletes` si no hi ha xarxa o el calendari es de nomes lectura); esborrat a Google → s'esborra si la cita es buida, si no queda `cancelada` + `remoteDeleted`
- Reactivar una cita (`cancelada` → `programada`) marca `restoreRemote` (`reactivatedSyncFields` a `updateConsultation`): el sync restaura l'esdeveniment en lloc de prendre'l per un esborrat; en un calendari on no es pot escriure i ja esborrat a Google, passa a ser local
- Errors del backend: `"<op> failed (<status>) [<reason>]: <msg>"`; es reintenten xarxa, 5xx, 429 i 403 de rate limit
- Pacient de cada cita importada (tots els calendaris de consultes, propi i de clíniques): `_resolvePatient` / `_rematch` amb `matchPatient` (`fuzzyMatcher.js`), clients indexats un cop per sync (`clientIndex`). Ordre: correu dels convidats o correu/telèfon de la descripció (telèfons sense espais ni +34) → nom exacte únic → difús. S'assigna sol (`matchStatus: 'exact'`, `matchedBy: 'system'`, `matchedVia`, `matchedAt`, `matchScore`) només per contacte o nom exacte únic i si l'organitzador és el mateix calendari (`organizer_self` o `organizer` = id del calendari): una invitació d'algú altre (Google les afegeix soles) només es proposa (`pending-confirm`); un nom repetit o un contacte compartit → suggeriment `pending`; difús ≥ 0,92 → `pending-confirm` sense `clienteId`; res → suggeriment sense candidats (crear fitxa, prerrellenada amb `displayName`, `contactEmail`, `contactPhone`). Un nom que coincideix però amb un telèfon o correu que contradiu el de la fitxa mai s'assigna ni es confirma amb un clic: queda `pending` amb `contactMismatch`
- Un suggeriment per pacient i calendari (`normalizedName` i contacte: `pickSuggestion` separa dues persones amb el mateix nom i telèfon o correu diferents), amb `consultationIds`; una invitació d'algú altre (`external`) mai s'ajunta amb un suggeriment del calendari ni omple el contacte de la fitxa nova, porta avís (`ExternalWarning`), no entra a «Confirmar tot» i descartar-la no silencia les cites pròpies (`isDismissed`); els noms descartats no tornen, tret que el contacte sigui un altre. Soroll (`NOISE_TITLES`: bloqueig, dinar, personal…, sense títol, "Consulta" sola, tot el dia sense coincidència segura) no genera res
- No es torna a avaluar mai: cita amb `clienteId`, decisió de l'usuari (`matchedBy: 'user'`, `manual`, `exact`, `dismissed`) ni la creada en aquesta instal·lació (`nutripolo_id` = el seu id). Les importades sense pacient ni suggeriment viu s'omplen al sync següent; si Google canvia el títol, es refà. `eventToConsultation` no porta `clienteId`, així un canvi remot mai esborra un vincle
- Nom del títol (`extractPatientName`): de les parts al voltant d'un guió amb espai o de dos punts es queda la primera que no és només una etiqueta de tipus (`TYPE_TOKENS`: nutrició, valoració, online, 1a visita…), perquè «Nutrición - X» no agrupi pacients diferents; també treu les paraules de cita enganxades al nom («Cita con X», «X online»: `EDGE_TOKENS`, mai les que poden ser cognom). Un contacte que apunta a una fitxa amb un nom diferent al títol (`nameFits`) només es proposa. `ignoreEmails`: tots els calendaris, el compte de Google (`userEmail`) i `config.email`
- Ubicació per calendari (`calendars[].locationId`, Ajustos): les cites importades la prenen (`eventToConsultation`) i en triar-la s'omplen les que no en tenen. Una cita `cancelada` aquí en un calendari on no es pot escriure no torna a `programada` per un canvi a Google
- Notes per al client: no van a Google tret que `googleCalendar.syncNotes` (desactivat per defecte) i mai a calendaris de clínica (`notesGoToGoogle`); si no van, el PATCH no porta descripció (`keep_remote_description`) i el pull no les sobreescriu
- Recordatoris automàtics: les cites de calendaris desactualitzats (sync fallit, desconnectat, sense sync la darrera hora, guarda d'esborrat massiu: `staleCalendarIds`) no s'envien soles; avís un cop, i mentrestant compten com a pendents a l'indicador d'Inici (`staleCalendars` al store, no es desa). La sessió de Google caducada s'avisa un cop, també en obrir l'app (`notifyReauth`)
- Assignar no escriu mai a Google; una cita vinculada pel sync conserva el títol de Google en fer push. Desfer: `unlinkAutoMatch` (cita o fitxa), sense `localUpdatedAt`. `syncAll` torna `suggested` (suggeriments nous) → avís amb "Revisar" (`notifySuggestions`)

### Recordatoris de cites
- Configuracio a `config.reminders` (valors per defecte a `DEFAULT_REMINDER_CONFIG`)
- Estat per consulta a `consultation.reminders.{email|whatsapp}` = `{ status, at, slot, attempts?, error? }`; `slot` = `fecha + 'T' + hora` (reprogramar torna a activar el recordatori)
- Preferencies del client: `client.recordatorios.{email|whatsapp}` (opt-out) i `client.idioma`
- Hores de silenci: si duren fins que ja seria massa tard (primera cita del dia amb poca antelació), el recordatori surt el vespre abans (`reminderOpensAt`)
- Email automatic per SMTP des de `useBackgroundJobs` (cada 5 min, nomes amb l'app en marxa); WhatsApp semiautomatic via wa.me
- Ressenya de Google despres de la consulta: `config.reviewRequests` (defectes a `DEFAULT_REVIEW_CONFIG`): primera visita / seguiment (per historial del client), enllac i interruptor per ubicacio (`locations[id]`, si no `defaultUrl`), `delayHours` despres del final. Estat a `consultation.reviewRequest.{email|whatsapp}`; nomes un cop per client (`already_asked`); opt-out a `client.recordatorios.review`
- Segon pla: en tancar la finestra l'app queda a la safata (`config.closeToTray`) i pot arrencar amb Windows amagada (`--hidden`); instancia unica (tauri-plugin-single-instance). Amb xifratge cal desbloquejar abans que s'envii res

### Facturació
- Regles a `services/invoicing.js` (pures, amb tests). Una factura és **esborrany** (sense número, editable i esborrable) fins que s'**emet** (`issueInvoice`): llavors pren el número següent de la seva sèrie i any (`NP-AAAA-NNN`, rectificatives `R-AAAA-NNN`) i desa les dades de l'emissora i de la clienta tal com són aquell dia (`emisor`, `destinatario`). El PDF d'una emesa surt sempre d'aquestes dades, encara que la fitxa canviï o s'esborri
- Una emesa no s'edita ni s'esborra: només `PAYMENT_FIELDS` (estat de cobrament, `fechaCobro`, forma de pagament). Per corregir-la: «Rectificar» (`createCorrectiveDraft`, línies en negatiu i `motivoRectificacion`); si l'anul·len sencera (una o la suma de diverses, `cancelsInFull`), l'original passa a `anulada`, conserva `fechaCobro` si estava cobrada i allibera les seves consultes (`billedConsultationIds`). Si la fitxa del client ja no hi és, la rectificativa pren el `destinatario` de l'original
- Abans d'emetre (`issueProblems`): NIF propi; amb IRPF, NIF i adreça de la clienta; client amb nom; data vàlida, no futura i no anterior a l'última de la sèrie; a les rectificatives, motiu, data no anterior a l'original, i que l'original no estigui anul·lada ni es rectifiqui més del que en queda
- PDF (`pdfInvoiceGenerator.js`): marca (logo d'Ajustos o la de NutriPolo) i títol «Factura» amb número i data, professional | client, taula de conceptes (continua a la pàgina següent), forma de pagament (IBAN si és transferència) al costat dels totals, i a sota rectificació, notes i exempció. Escala `T`, colors del disseny triat (`validateDesign`); la miniatura d'Ajustos (`InvoiceDesignSection`) l'imita i s'ha de canviar amb ell
- IVA 0 % → menció d'exempció al PDF (`config.textoExencionIva`, si és buit `DEFAULT_VAT_EXEMPTION_TEXT`). IBAN a Ajustos (`isValidIban`), surt amb transferència
- Cobrament: sempre amb `invoiceStatus`, `collectedInvoices` i `outstanding` (pendent, quantes i per tornar; els esborranys no compten i cada rectificativa resta de la seva original). No mireu `estado` directament per sumar imports
- Llibre d'ingressos en CSV (`incomeBookCsv`: `;`, coma decimal, BOM) i xifres del període per any/trimestre (`periodTotals`; les anul·lades a mà d'abans de la v17 no compten). La migració v17 dona per emeses les factures anteriors amb les dades d'aquell moment
- Pendent de decidir amb el gestor: VeriFactu, mòdul de despeses, bons/packs vinculats a consultes, model 347

### Planificacions (dietes setmanals)
- Format nou: `nutritionPlans` amb `formato: 'planificacion'` (model a `planificacion.js`); els plans sense `formato` són els antics per àpats i conserven el seu editor i PDF
- Seccions: `desayunos` / `mediaManana` / `merienda` (opcions), `cantidades`, `menu.dias[]` (7 dies × `comida`/`cena` × `a`/`b`, amb `receta` enllaçada al PDF) i `productos` (ids)
- Ordre de les seccions: `plan.orden` (`normalizeOrder`: les que falten van darrere de la que les precedeix a `SECTION_ORDER`). Es tria arrossegant les seccions al menú lateral de l'editor (esdeveniments de punter, `moveSectionTo`: l'arrossegament HTML5 no va a Tauri/Windows) o amb Alt+↑/↓ (`moveSection`, que salta les amagades) i mana a l'índex de la portada i al PDF, on cada secció és una funció (`renderOptions`, `renderCantidades`…) cridada en aquest ordre
- Productes reutilitzables a `planLibrary.productos` (`{ id, nombre, imagen }`, JPEG petit en data URL); inclosos a les còpies de seguretat
- Secció Productos: un aliment de la planificació que es diu igual que un de la biblioteca d'aliments (`foodMatcher`: primer els genèrics, després el bàsic de Mercadona sense parèntesi) agafa la foto amb un clic; el botó "Biblioteca de alimentos" (`FoodCatalogPicker`) tria de tota la biblioteca. La foto es copia a `planLibrary.productos` (`foodPhotoDataUrl`)
- "Copiar contingut d'una altra planificació" (Dades generals) només substitueix les seccions que es marquen (cap per defecte; `copySections` / `copyableSections`). Si es marquen totes és la còpia sencera (també ordre i tipus); entrenaments o competició d'una esportiva la fan esportiva; el pes no es copia mai
- Una planificació nova copia el contingut de l'última del client; els títols de "Mis recetas" i de la web autocompleten ingredients (`buildDishIndex`)
- "Mis recetas": `planLibrary.recetas` (`{ id, titulo, alimentos, receta, nota, updatedAt }`, clau = `dishKey(titulo)`). En desar una planificació s'hi desen sols els plats i opcions amb títol i aliments nous o canviats des que es va obrir l'editor (`collectOwnRecipes` + `mergeOwnRecipes`), excepte receptes de la web sense retocar (així una recepta esborrada no torna); la migració v13 la sembra amb les planificacions existents. Es tria i s'esborra des de la pestanya del selector de receptes
- Receptes dels plans antics de Canva: `src/data/recetasPlanificaciones.json` (~1.260 plats i opcions, `{ titulo, alimentos, receta?, nota? }`), afegides a "Mis recetas" per la migració v15 (`addMissingRecipes`: només els títols que no hi són). Es regenera amb `scripts/recetas/extract-planificaciones.py` (PyMuPDF) + `build-recetas.py`, que treu les notes amb noms de pacients, corregeix errates (`WORD_FIXES`), escriu les quantitats en "g" / "ml", treu majúscules i fusiona el mateix plat escrit de maneres diferents (`merge_key`: sense ordre, articles, parèntesis ni plurals); `--review` en treu la llista per revisar. Els PDF i l'extracció intermèdia no van a git
- La v1.18.0 va sembrar la versió sense netejar. La migració v16 (`replaceSeedRecipes`) canvia les receptes d'aquella llavor que no s'han tocat (`seedSignature`, FNV-1a de títol + aliments + enllaç) per la nova segons `recetasPlanificacionesV15.json`; les editades o esborrades no es toquen. Si es torna a canviar la llavor, cal una migració i un mapa nous a partir de la publicada
- PDF: Onest en una sola família; salvia i taronja del logo com a accents, text en `ink`/`soft`/`olive` (AA) i res per sota de ~7 pt. Mides de text només de l'escala `T` del generador (una mida per rol)
- Ingredients "Nom (170 g)" → quantitat alineada a la dreta (`splitQuantity`); a la guia, "Pa: 60 g" → taula aliment | ració
- El menú va en una pàgina horitzontal si el text hi cap a mida llegible; si no, es parteix en comidas i cenas
- Receptes de la web (`webRecipes.js`): llista per l'API REST de WordPress (tipus `receta`) i ingredients/temps/etiquetes llegits de l'HTML de cada recepta (camps ACF que l'API no exposa). Memòria cau a `planLibrary.recetasWeb` (`{ items, syncedAt }`); es resincronitza en obrir l'editor si té més de 6 h i només es baixen les receptes amb `modified` nou. El servidor atén les peticions en sèrie (~6 s cadascuna): les pàgines es baixen d'una en una, la llista es mostra de seguida amb `ingredientes: null` per a les pendents, i una recepta pendent es baixa a l'acte si es tria (`loadWebRecipeNow`). Triar-ne una omple títol, enllaç (`receta`) i només els ingredients clau (`summarizeIngredients`: sense quantitats, rebost, espècies ni opcionals, i les verdures de sofrit en una línia), o la versió retocada si n'hi ha una a "Mis recetas"; també surten a l'autocompletat de títols (`buildDishIndex`, per darrere de "Mis recetas")
- Les imatges de la web porten `referrerPolicy="no-referrer"`: el servidor talla la connexió si rep un Referer d'un altre lloc

### Nutrició esportiva (planificació `tipo: 'deportiva'`)
- El mateix format `planificacion`, amb `tipo: 'deportiva'` (sense `tipo` = general). Model a `deportiva.js`; replica l'estructura dels plans d'esportistes de la Raquel
- `deporte.peso` (tal com s'escriu) és el pes de totes les xifres per kg: en crear-la o passar a esportiva es posa el de l'últim pesatge; no es copia d'una altra planificació. `perKg` arrodoneix de 5 en 5 g (mg de 10 en 10)
- Opcions d'esmorzar / mig matí / berenar: `entreno` = el que canvia els dies d'entrenament ("Cornflakes: 60 g → 90 g"). Guia de quantitats: la ració d'entrenament va després d'una fletxa (`splitTraining`) i surt en taronja; en canviar de tipus (`setPlanTipo`), la guia de la plantilla que no s'ha tocat passa a la del tipus nou, en els dos sentits (`DEFAULT_CANTIDADES` / `DEFAULT_CANTIDADES_DEPORTE`)
- Preses d'entrenament (`sesiones`, secció `entrenos`): nom, presa, moment (`pre`/`post`), opcions i pauta (objectiu, hidrats i proteïna amb rang en g/kg, greixos, fibra, volum, quan). Cada presa és una secció del PDF; si la presa és una secció d'opcions (`sessionOptionSection`), aquesta surt com la dels dies de descans (`restSections`)
- Pla de competició (`competicion`, null fins que s'afegeix): prova, data, durada i blocs `previa`, `desayuno`, `cafeina`, `durante`, `recuperacion` (cadascun amb `activo`). "Durant": el text i els hidrats/hora escrits o, si són buits, `duringRecommendation` segons la durada
- Tornar a general no esborra res més: les seccions esportives només s'amaguen

### Catàleg d'aliments (pestanya Alimentos de Planes)
- Planes té tres pestanyes (`plansSection` al store, no es desa): Planes, Alimentos i Recetas (receptari de la web; en prémer una recepta s'obre al navegador). La paleta (Ctrl+K) porta directament a cada pestanya
- Per a les releases el genera `.github/workflows/catalog.yml` (mensual, en canviar `scripts/catalog` a main o a mà) i `release.yml` en baixa l'últim; si no n'hi ha, el genera allà mateix. `scripts/catalog/check.mjs` atura la release si hi falta més d'un 5 %
- El genera `node scripts/catalog/import-mercadona.mjs` a `public/catalog/` (`foods.json` + `images/<id>.jpg`, fora de git); s'empaqueta amb l'app i es llegeix amb `fetch('/catalog/foods.json')` (`foodCatalog.js`). No passa pel store ni per les còpies de seguretat
- Llista curta a `scripts/catalog/basics.json`: ~290 bàsics, cadascun amb un producte de Mercadona (`id`), el nom genèric (`basico`) i, si cal, l'aliment genèric de BEDCA (`bedca`, `aprox`)
- Nutrició per 100 g: Open Food Facts per EAN; si no hi és o no quadra (control Atwater), BEDCA. `nutricion.fuente` / `nutricion.control` (`ok`, `revisar`, `incompleto`, `sin_datos`)
- Fotos: les originals de la botiga (600×600 sobre blanc), sense retocar
- Una sola biblioteca (`buildFoodLibrary` / `loadFoodLibrary`, hook `useFoodLibrary`): els bàsics de Mercadona i els aliments genèrics de `genericFoods.js`, que van primer dins de cada categoria (les mateixes que Mercadona) i prenen la nutrició del producte equivalent (`mercadona` = sourceId, `nutricion.equivalente`). Si Mercadona no s'ha generat, només hi ha els genèrics
- Canvis propis: des del detall d'un aliment es pot canviar la foto i escriure els valors per 100 g. Es guarden a `planLibrary.alimentos` (`{ [foodId]: { imagen?, por100g?, updatedAt } }`, `setFoodEdit` / `clearFoodEdit`), entren a les còpies de seguretat i s'apliquen amb `applyFoodEdits` (`useFoodLibrary`); el catàleg no es toca i es pot tornar a la foto o als valors originals. Els productes de la planificació també poden canviar de foto (`updatePlanProduct`)
- Genèrics: fotos reals de Pixabay a `public/alimentos/<id>.jpg` (sí que van a git), totes retallades sobre blanc amb la mateixa mida i ombra (`scripts/food-catalog-photos.py`, cal Pillow). Res d'imatges generades amb IA

### Entrevista, seguiments i necessitats energètiques (fitxa del client)
- Replica el full de recollida de dades de la Raquel (3 pestanyes): pestanya **Entrevista** i, a **Mediciones**, la taula de seguiments i la targeta de necessitats energètiques
- Una entrevista per client a `client.entrevista` (text lliure; `gustos.{grup}.{si|no}`, `rutina.{lun…dom}`, `fecha`, `updatedAt`). Les preguntes que ja són camps del perfil (`patologias`, `alergias`, `intolerancias`, `medicacion`, `ejercicio`) editen el client directament (`CLIENT_FIELDS` / `entrevistaPatch`); embaràs i anticonceptius s'amaguen si `genero === 'M'`
- Desat automàtic a cada tecla (`updateClient`, l'escriptura ja s'agrupa cada 300 ms); el canvi es construeix des de `useStore.getState()`, no des de les props
- Números escrits a mà: `parseDecimal` (el punt sempre és decimal: "72.500" = 72,5) i, només per a kcal, `parseKcal` ("1.500" = 1500; `NumberInput parse={parseKcal}`)
- Al·lèrgies i intoleràncies: `FoodAlerts` (`foodAlerts` a `entrevista.js`), sempre visible als dos editors de plans i a la capçalera de la fitxa
- Teclat (`useKeyboardForm` + `keyboardGrid.js`): caselles amb `data-field`, `data-section`, `data-grid/row/col`, `data-enter="down"`. Enter / Maj+Enter = següent / anterior, Alt+Enter = salt de línia, fletxes a les graelles quan el cursor és a la vora, Ctrl+↑/↓ = secció. Ctrl+1…7 ja canvia de vista (no el feu servir aquí)
- Pesatges: noves mètriques a `measurement` (`masaMuscularPct`, `masaGrasa`, `masaOsea`, `tasaMetabolica`, `edadMetabolica`, `regla`); la columna buida de la dreta crea la mesura en escriure-hi. `updateMeasurement` recalcula l'`imc` si canvia el pes
- Necessitats: `client.energia` (valors tal com s'escriuen; buit = perfil o últim pesatge), Harris-Benedict / Mifflin-St Jeor / bàscula, NEED = TMB × FA × FE, macros 4/4/9 per a NEED i dos objectius
- El full original té dades reals de pacients: no en copieu res a codi, tests ni fixtures

### Estils
- **Tailwind CSS** amb paleta personalitzada: `sage` (neutres càlids), `wellness` (color principal), `terra` (accent) i semàntics (`success`, `warning`, `danger`, `info`)
- `sage`, `wellness` i `terra` són variables CSS a `styles.css` (clar i fosc); no feu servir colors de Tailwind (`red-*`, `orange-*`…) ni hex als components
- Contrast WCAG AA: `sage-400`+ com a text; `wellness-400` / `terra-500` porten text blanc
- Dark mode via `data-theme` a `<html>`; les excepcions (`bg-white`, text semàntic) són a `styles.css`
- Components base a `UI.jsx`: `Button`, `Badge`, `StatusBadge`, `SegmentedControl`, `Combobox` (llistes llargues, p. ex. clients), `Modal` (muntat a `<body>` amb `DialogPortal`, com qualsevol capa a pantalla completa: dins d'una vista agafaria el marge de `space-y-*`; prop `footer` fora del scroll; `guardChanges` als formularis: Escape, ✕ o clic fora pregunten abans de descartar). Amb un diàleg obert (`hasOpenDialog`) les dreceres globals no actuen. Esborrats amb `confirm({ message, danger: true, confirmText: t.delete })` (focus a Cancel·lar)
- Tipografia: **Onest a tot arreu** (UI, títols i PDFs). `font-serif` / `font-mono` són només rols (títols de vista `font-serif text-title`, codis) i també són Onest; xifres amb `tabular-nums`; res per sota d'11 px
- UI: Onest empaquetada amb @fontsource (`main.jsx`); PDFs: instàncies estàtiques completes (latin-ext, fletxes) a `public/fonts` amb `Onest-OFL.txt`, via `pdfFonts.js`. Cap petició a Google Fonts

### Nomenclatura
- **Components:** PascalCase (`InvoiceModal.jsx`)
- **Funcions:** camelCase (`generateInvoiceNumber`)
- **Constants:** SCREAMING_SNAKE_CASE (`DEFAULT_IVA`)
- **Fitxers:** camelCase per serveis, PascalCase per components

---

## Persistencia de Dades

Les dades es guarden localment a:

```
Windows: C:\Users\<usuari>\AppData\Roaming\com.nutripolo.app\
```

El store es desa per parts (`STORE_PARTS` a `store.js`): `nutripolo-clients`, `-consultations`, `-measurements`, `-plans`, `-invoices`, `-documents`, `-suggestions`, `-personal-events`, `-library` i `-library-products` (les fotos), més `nutripolo-storage` amb la resta (config, sync, preferències) i la marca `split`. Cada canvi reescriu només les parts que han canviat per referència; canviar de vista no escriu res. Fins que totes les parts s'han escrit un cop, `nutripolo-storage` conserva el store sencer (migració des del fitxer únic); un fitxer `split` amb una part que falta és un error de càrrega. No s'escriu res fins que el que s'ha llegit ja és a l'estat (`storeLoaded`, a `onRehydrateStorage`). Mai s'arrenca buit amb dades al disc: un principal sense `split` amb pacients, consultes, plans o factures buits mentre la part del costat en té es carrega amb les parts (`partsOverStaleMain`), i un principal absent amb parts al disc és un error de càrrega. Si una d'aquestes quatre llistes passa de tenir dades a buida, abans es desa el que hi havia a `backup-safety` (`reason: 'emptied'`).
Documents dels clients es guarden a `documents/<clientId>/`.

---

## Seguretat

- Dades guardades localment (no cloud)
- CSP sense hosts externs a `connect-src` (Google, receptes, SMTP i actualitzacions passen pel backend Rust); imatges nomes de nutripoloraquel.com
- Validacio de magic bytes per PDFs
- Limit de 50MB per document
- Path traversal protection en lectura/eliminacio de documents
- SMTP password i secrets de Google al Windows Credential Manager (mai al store ni als backups)
- Scope de fs limitat a `$APP` i `$APPDATA`; els camins triats en dialegs s'afegeixen sols (totes les lectures/escriptures de fitxers del JS passen per un dialeg)

---

## Contacte

**Desenvolupador:** Javier Polo Garcia
**Projecte:** NutriPolo App
**Tecnologies:** Tauri 1.5 + React 18 + Rust
