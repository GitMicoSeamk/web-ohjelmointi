# Handover – Kuivasjärven Rantasaunat

## Mikä muuttui suunnitelmasta
- **Jätettiin pois (vapaaehtoiset lisät):** GitHub Actions -tarkistukset, oma palvelinympäristö ja `llms.txt` jätettiin pois aikataulun ja pakollisiin vaatimuksiin keskittymisen vuoksi.
- **Lisättiin / täydennettiin (E5):** Sivukohtaiset metatiedot ja Open Graph -tagit (`contact.html` ym.), `<noscript>`-varavaihtoehdot, `robots.txt`, `sitemap.xml`, juuripoluilla toimiva `404.html` sekä `performance.md`.
- **Tehtiin toisin / tarkentui (E6):** Saavutettavuustyössä painotettiin axe WCAG 2.2 A/AA -virheiden nollaamista (erityisesti kontrastit `1.4.3`, näkyvä `:focus-visible` `2.4.7` sekä tumman tilan linkit ja korttien/painikkeiden tilat) ja koottiin tulokset `a11y.md`-raporttiin.

## Mitä käyttäjätesti näytti
- **Löydökset:**
  - Automaattitarkistuksessa (axe WCAG 2.2 A/AA) löytyi kontrastivirheitä (1.4.3) mm. `.tagline`-tekstistä, `.uutinen-nappi`-painikkeista (ml. Luettu-tila), alatunnisteen sähköpostilinkistä sekä tumman tilan linkeistä.
  - Manuaalitarkistuksissa käsiteltiin näppäimistönavigointi (`Tab`/`Shift+Tab`, `Enter`/`Space`, popover), 200 % zoom ja ruudunlukijan perusluettavuus.
- **Korjaukset ja commitit:**
  - Kontrasti- ja focus-korjaukset `style.css`-tiedostoon sekä raportti `a11y.md`-tiedostoon (katso tarkemmat hashit: `<commit-hash-1>`, `<commit-hash-2>`, `<commit-hash-3>` / linkki repo-committeihin).
- **Mitä jätettiin tekemättä (ja miksi):**
  - Laajempia visuaalisia uudistuksia tai erillisiä testaajien ehdottamia lisäominaisuuksia ei toteutettu, jotta kurssin pakolliset E5- ja E6-vaatimukset valmistuivat hallitusti.

## Tunnetut ongelmat, jatko
- **Ei vielä valmista / huomioitavaa:**
  - `sitemap.xml`- ja `robots.txt`-tiedostoissa on syytä varmistaa lopullinen julkaisu-URL (jos vielä luonnososoitteessa).
  - Varaukset tallentuvat toistaiseksi selaimeen (`localStorage`) ja vahvistetaan puhelimitse; varsinaista palvelinpuolen varaustietokantaa ei ole.
  - Kuvien kokoja (`performance.md`) ei ole vielä pakattu pienemmiksi, jos sivuston latausaikaa halutaan kiristää.
- **Seuraavat askeleet asiakkaalle:**
  1. Vaihda lopullinen verkkotunnus `sitemap.xml`- ja `robots.txt`-tiedostoihin julkaisun yhteydessä.
  2. Varmista palvelimen asetuksista, että tuntemattomat polut palauttavat HTTP `404` ja näyttävät `404.html`-sivun.
  3. Halutessasi ota käyttöön `llms.txt`, kuvien optimointi ja automaattiset GitHub Actions -tarkistukset.
