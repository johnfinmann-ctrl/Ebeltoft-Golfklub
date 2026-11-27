# CHANGELOG – Ebeltoft Golf Club Website

## [2.0.1] – November 2026

### Rettelser og forbedringer i EGC 2.0.1

#### Kritisk: Gendannelse af sideindhold
- Gendannet fuldt indhold på 16 sider der i v2.0 var reduceret til tynde stubs
  (kun 3-27% af v14's indhold bevaret)
- Tilføjet 4 manglende sider der ikke var med i v2.0:
  - pg-bestyrelsen (Bestyrelsesoversigt)
  - pg-generalforsamling (Generalforsamlingsdokumenter)
  - pg-om-klubben (Om Klubben – hub-side)
  - pg-referater (Referater og årsberetninger)

#### Navigation
- Tilføjet "Om Klubben" dropdown i topnavigation med links til:
  Om Klubben, Bestyrelsen, Referater, Generalforsamling, Kontakt
- Opdateret mobil menu med tilsvarende sektioner
- 27 sider i alt (mod 24 i v2.0)

#### CSS / Design
- Injiceret v14's fulde CSS-bibliotek (61KB renset) for at sikre
  korrekt rendering af alle gendannede sider
- Bevaret alle layout-klasser: .sec-inner, .sec-sand, .g2, .g3, .g4,
  .lbl, .lbl-light, .h2-light, .sub-light, .divg, .con-card

#### Dynamiske sider (hybridmodel)
- pg-arrangementer: v14 hero + v2.0's dynamiske #events-grid-full
- pg-frivillig: v14 hero + v2.0's dynamiske #volunteer-list
- pg-turneringer: v14 hero + v2.0's dynamiske #tournament-list

#### PWA
- Service Worker opdateret til cache-version egc-v2.0.1
- PNG-ikoner genereret fra icon.svg: icon-192.png, icon-512.png, icon-180.png

#### Versionsmarkering
- VERSION konstant opdateret til '2.0.1' i index.html

---

## [2.0.0] – November 2026

### Nyt i EGC 2.0 – Digital Golf Experience

#### Modul 1: Animationer
- Ken Burns parallax-animation på hero-billede
- Golf ball roll animation øverst på siden
- Scroll-reveal (IntersectionObserver) på alle sektioner
- Stagger-animation på shortcut-cards
- prefers-reduced-motion respekteret på alle animationer

#### Modul 2: PWA (Progressive Web App)
- Installérbar som app på iOS, Android og desktop
- Service Worker med versionstyret cache (egc-v2.0.0)
- Offline-fallback side
- Install-banner efter 5 sekunder
- Automatisk opdateringsnotifikation ved ny version

#### Modul 3: DA/EN/DE Sprogunderstøttelse
- Komplet tresproget interface (Dansk/English/Deutsch)
- Dynamisk indlæsning af sprogfiler
- hreflang SEO-tags i <head> og sitemap.xml
- Sprogpræference huskes på enheden

#### Modul 4: AI Chatbot
- Integreret EGC AI Chatbot v1.3-final
- Cloudflare Workers AI (@cf/meta/llama-3.2-3b-instruct)
- FAQ-fallback uden AI-konfiguration (10 hyppige spørgsmål)
- Rate limiting: 10/min, 50/dag
- Maks 300 tegn input, 300 tokens output

#### Modul 5: Vejr og Banestatus
- Realtidsvejr fra Open-Meteo API (gratis, ingen API-nøgle)
- 5-timers vejrudsigt med temperatur, regn, vind og vindstød
- Banestatus (åben/lukket/begrænset) administreret af admin
- Automatisk stale-advarsel hvis status er >4 timer gammel
- DMI radar-link til Ebeltoft

#### Modul 6: Infobar og Pop-up
- Scrollende informationsbånd øverst på siden
- Tidsstyret aktivering og deaktivering
- Velkomstpop-up med "vis ikke igen"-funktion
- Preview-funktion i admin-panelet

#### Modul 7: Arrangementer og Frivillige
- Komplet arrangement-system med tilmelding/framelding
- Dobbelttilmeldingsbeskyttelse
- Add-to-Calendar (Google Calendar og ICS)
- Modtagelseskvittering ved tilmelding
- Kapacitetsstyring med "Fuldt booket"-badge
- Arkiv for tidligere arrangementer
- Frivilligopgaver med separat tilmelding

#### Modul 8: Admin Panel
- Sikkert login med SHA-256-hashet adgangskode
- Session-tokens med automatisk udløb
- 7 admin-faner: Banestatus, Infobar, Pop-up, Arrangementer,
  Frivillige, Turneringer, Tilmeldinger
- CSV-eksport af tilmeldinger (UTF-8 BOM til Excel)
- Komplet CRUD for alle datatyper
- Admin-handlingslog i Google Sheets

#### Modul 9: SEO
- Opdaterede sidetitler og meta-beskrivelser
- Schema.org strukturerede data (SportsClub JSON-LD)
- Open Graph og Twitter Card
- sitemap.xml med hreflang for DA/EN/DE
- robots.txt med admin-blokering

#### Modul 10: Indholdsrettelser
- Verificeret telefonnummer (71 78 10 06) på alle sider
- Auto-copyright-årstal (JavaScript)
- Ubekræftede testimonials fjernet
- Footer: "Website udviklet af Nordic Operations"

#### Modul 11: QA-rapport
- Komplet uafhængig QA-rapport (TESTRAPPORT-2.0.1.txt)
- Godkendelsestjekliste for alle 12 moduler

#### Modul 12: Datostyring
- Copenhagen timezone (Europe/Copenhagen) i al datohåndtering
- isActive() og isFuture() med publishFrom/expiresAt
- Automatisk midnatsopdatering
- Interval-refresh hvert 5. minut for banestatus og infobar
- GDPR 365-dages retention med automatisk oprydning

### Backend
- Google Apps Script backend (10 Google Sheets-ark)
- SHA-256 adgangskodehashing
- Brute-force forsinkelse (500ms)
- GDPR daglig cleanup trigger
- AdminLog-ark for revision

---

## [1.4.0] – 2026 (EGC v14 – backup)

Eksisterende hjemmeside preserveret som backup i:
`egc-v14-backup.html`

Funktioner fra v14 bevaret i v2.0.1:
- Alle eksisterende sider og navigation (27 sider)
- Design-tokens (farver, typografi)
- Cormorant Garamond + DM Sans fonte
- SPA-system (.pg/.pg.on + goTo())
- PDF-links til eksisterende dokumenter
- Alle eksisterende sektioner og indhold fra v14
