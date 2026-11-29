# CHANGELOG – Ebeltoft Golf Club Website

## [2.0.2] – November 2026

### Visuelt genskab

#### Kritisk: Godkendt design gendannet (v14)
- Taget v14 som fuldstændig visuel base – ingen ny design erstatning
- Bevaret det originale baggrundsbillede af golfspilleren (base64 WEBP, 76KB)
- Bevaret det grønne gradient-overlay på hero-sektionen
- Gendannet overskriften "Golf i verdensklasse" med original typografi
- Gendannet originale knapper: "BOOK TID I GOLFBOX" + "BLIV MEDLEM"
- Gendannet komplet navigation med alle 5 dropdowns og undermenuer
- Gendannet utility strip (telefon, email, banestatus)
- Fjernet den ensfarvede grønne baggrund fra v2.0.1

#### Hero og animationer
- Ken Burns parallax-animation aktiveret på golfer-baggrundsbillede
- Realistisk 3D golf bold med EGC-logo påtrykt (CSS animation)
- Logo følger boldens rotation naturligt (counter-rotation)
- Bold med dimple-struktur, lys og skygge

#### GDPR og undersider
- GDPR-siden gendannet med originalt v14-layout
- Foldbare afsnit (accordion) med korrekte margener
- Overskrifter og læsbar typografi bevaret
- Ingen tekst til skærmkanten (max-width + padding)

---

### Nye funktioner (bevaret fra v2.0.1 og tilføjet nyt)

#### Brevo e-mail integration (NY i 2.0.2)
- sendBrevoConfirmation() – email-bekræftelse ved tilmelding
- Sikker proxy via Cloudflare Worker (ingen API-nøgler i koden)
- Professionel HTML-email med klubbens design
- Automatisk kobling til eksisterende submitTilmelding()

#### Vejr og banestatus
- Real-time vejr fra Open-Meteo API (Ebeltoft, 56.1958N, 10.6835E)
- Vejrwidget på forsiden med temperatur, vind og nedbør
- DMI radar-link til Ebeltoft
- Banestatus med stale-advarsel (>4 timer)

#### PWA og Service Worker
- Service Worker opdateret til cache-version egc-v2.0.2
- PWA-ikoner regenereret (512, 192, 180px)
- Install-banner og opdateringsnotifikation

#### Flersproget support
- DA/EN/DE sprogfiler (lang/*.json)
- Language switcher i navigation
- hreflang SEO-tags

#### AI Chatbot
- Chatbot FAB og vindue
- FAQ-fallback + Cloudflare Workers AI backend
- Rate limiting via Worker

#### Informationsbjælke og pop-up
- Scrollende infobar øverst
- Velkomstpop-up med "vis ikke igen"

#### SEO
- Schema.org JSON-LD strukturerede data
- Open Graph og Twitter Card
- sitemap.xml (opdateret 2026-11-29)

---

## [2.0.1] – November 2026
Se separat CHANGELOG fra v2.0.1.

## [1.4.0] – 2026 (EGC v14 – backup)
Bevaret som backup: egc-v14-backup.html
