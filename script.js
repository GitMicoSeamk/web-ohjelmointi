console.log("script.js ladattu");

document.addEventListener("DOMContentLoaded", () => {
    const ASIAKASNUMERO = "16";
    const KANTA_URL = "https://vectorsigma.org/briefer/api/v1";
    const KIELI_PARAM = "lang=fi";
    const UUTIS_URL = `${KANTA_URL}/items?customer=${encodeURIComponent(ASIAKASNUMERO)}&${KIELI_PARAM}`;

    // --- Yhteiset apufunktiot ---
    function siistiTeksti(arvo, varateksti = "") {
        if (arvo === null || arvo === undefined) return varateksti;
        const merkkijono = String(arvo).trim();
        if (
            merkkijono === "" ||
            merkkijono.toLowerCase() === "null" ||
            merkkijono.toLowerCase() === "undefined"
        ) {
            return varateksti;
        }
        return merkkijono;
    }

    function odota(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    // Hakee JSON-datan ja käsittelee 429 (Too Many Requests): odottaa -> yrittää uudelleen -> luovuttaa
    async function haeJsonTurvallisesti(url, maxYrityksia = 3) {
        let viiveMs = 1000;

        for (let yritys = 1; yritys <= maxYrityksia; yritys++) {
            const vastaus = await fetch(url, { cache: "no-store" });

            if (vastaus.status === 429) {
                if (yritys === maxYrityksia) {
                    throw new Error("Palvelin on ruuhkautunut (429). Yritä myöhemmin uudelleen.");
                }
                const retryAfter = Number(vastaus.headers.get("Retry-After"));
                const odotusAika =
                    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : viiveMs;
                await odota(odotusAika);
                viiveMs *= 2;
                continue;
            }

            if (!vastaus.ok) {
                throw new Error(`Haku epäonnistui (HTTP ${vastaus.status}).`);
            }

            return await vastaus.json();
        }

        throw new Error("Haku epäonnistui usean yrityksen jälkeen.");
    }

    function muodostaSeuraavaUrl(seuraava) {
        if (typeof seuraava !== "string" || seuraava.trim() === "") return null;
        try {
            return new URL(seuraava, `${KANTA_URL}/`).href;
        } catch {
            return null;
        }
    }

    // --- 1. Listaussivu (/items), suodatus, haku, lajittelu ja sivutus ---
    const saunaLista = document.getElementById("sauna-lista");
    const naytaLisaaNappi = document.getElementById("nayta-lisaa");
    const hakuKentta = document.getElementById("sauna-haku");
    const kokoSuodatin = document.getElementById("koko-suodatin");
    const lajitteluValikko = document.getElementById("sauna-lajittelu");
    const nollaaNappi = document.getElementById("nollaa-suodattimet");
    const tilarivi = document.getElementById("tilarivi");

    let seuraavaItemsUrl = null;
    let kaikkiKohteetData = [];
    const alunperinHtmlssaOlleetKortit = saunaLista
        ? Array.from(saunaLista.querySelectorAll(".laatikko"))
        : [];
    let virheTaiLatausViesti = "";

    function paivitaSuodatettuNaytto() {
        if (!saunaLista) return;

        const kaikkiKortit = Array.from(saunaLista.querySelectorAll(".laatikko"));
        const hakusana = hakuKentta ? hakuKentta.value.trim().toLowerCase() : "";
        const minKoko = kokoSuodatin ? Number(kokoSuodatin.value) || 0 : 0;
        const lajittelu = lajitteluValikko ? lajitteluValikko.value : "oletus";

        const jarjestysIndeksi = new Map(
            kaikkiKortit.map((kortti, idx) => [kortti, idx])
        );

        let suodatetut = kaikkiKortit.filter((kortti) => {
            const teksti = kortti.textContent.toLowerCase();
            const koko = Number(kortti.dataset.koko) || 0;
            const vastaaHakua = hakusana === "" || teksti.includes(hakusana);
            const vastaaKokoa = koko >= minKoko;
            return vastaaHakua && vastaaKokoa;
        });

        suodatetut = [...suodatetut].sort((a, b) => {
            if (lajittelu === "hinta-asc") {
                return (Number(a.dataset.hintaArki) || 0) - (Number(b.dataset.hintaArki) || 0);
            }
            if (lajittelu === "hinta-desc") {
                return (Number(b.dataset.hintaArki) || 0) - (Number(a.dataset.hintaArki) || 0);
            }
            if (lajittelu === "koko-desc") {
                return (Number(b.dataset.koko) || 0) - (Number(a.dataset.koko) || 0);
            }
            return (jarjestysIndeksi.get(a) ?? 0) - (jarjestysIndeksi.get(b) ?? 0);
        });

        kaikkiKortit.forEach((kortti) => {
            kortti.hidden = true;
        });

        suodatetut.forEach((kortti) => {
            kortti.hidden = false;
            saunaLista.appendChild(kortti);
        });

        if (tilarivi) {
            if (virheTaiLatausViesti && kaikkiKortit.length === 0) {
                tilarivi.textContent = virheTaiLatausViesti;
            } else if (kaikkiKortit.length === 0) {
                tilarivi.textContent = "Ei näytettäviä kohteita.";
            } else {
                tilarivi.textContent = `Näytetään ${suodatetut.length} / ${kaikkiKortit.length} kohdetta`;
            }
        }
    }

    function luoKohdeKortti(kohde, indeksi) {
        const kortti = document.createElement("article");
        kortti.className = "laatikko";
        kortti.dataset.id = siistiTeksti(kohde.id, String(indeksi));

        const kokoArvo = kohde.capacity ?? kohde.size ?? kohde.koko ?? kohde.henkilomaara;
        const hintaArvo = kohde.priceWeekday ?? kohde.hintaArki ?? kohde.price ?? kohde.hinta;
        if (kokoArvo !== undefined && kokoArvo !== null && String(kokoArvo).trim() !== "") {
            kortti.dataset.koko = siistiTeksti(kokoArvo, "0");
        }
        if (hintaArvo !== undefined && hintaArvo !== null && String(hintaArvo).trim() !== "") {
            kortti.dataset.hintaArki = siistiTeksti(hintaArvo, "0");
        }

        const kuvaOsoite = siistiTeksti(kohde.image || kohde.kuva);
        if (kuvaOsoite) {
            const img = document.createElement("img");
            img.className = "laatikko-kuva";
            img.src = kuvaOsoite;
            img.alt = siistiTeksti(kohde.name || kohde.nimi, "Saunakuva");
            img.addEventListener("error", () => {
                img.hidden = true;
            });
            kortti.appendChild(img);
        }

        const nimi = document.createElement("h3");
        nimi.textContent = siistiTeksti(kohde.name || kohde.nimi, "Nimetön kohde");

        const kuvaus = document.createElement("p");
        kuvaus.textContent = siistiTeksti(kohde.description || kohde.kuvaus, "");

        kortti.append(nimi, kuvaus);
        return kortti;
    }

    function renderoiKohteet(kohteet) {
        if (!saunaLista) return;
        saunaLista.textContent = "";

        if (!Array.isArray(kohteet) || kohteet.length === 0) {
            virheTaiLatausViesti = "Ei näytettäviä kohteita.";
            paivitaSuodatettuNaytto();
            return;
        }

        virheTaiLatausViesti = "";
        kohteet.forEach((kohde, indeksi) => {
            saunaLista.appendChild(luoKohdeKortti(kohde, indeksi));
        });

        paivitaSuodatettuNaytto();
    }

    async function lataaKohteet(url, lisaaOlemassaOleviin = false) {
        if (!saunaLista) return;

        virheTaiLatausViesti = "Ladataan...";
        if (tilarivi) {
            tilarivi.textContent = virheTaiLatausViesti;
        }
        if (naytaLisaaNappi) {
            naytaLisaaNappi.hidden = true;
        }

        try {
            const data = await haeJsonTurvallisesti(url);
            const uudetKohteet = Array.isArray(data)
                ? data
                : Array.isArray(data.items)
                  ? data.items
                  : [];

            seuraavaItemsUrl = muodostaSeuraavaUrl(data && data.next);

            kaikkiKohteetData = lisaaOlemassaOleviin
                ? [...kaikkiKohteetData, ...uudetKohteet]
                : uudetKohteet;

            renderoiKohteet(kaikkiKohteetData);

            if (naytaLisaaNappi) {
                naytaLisaaNappi.hidden = !seuraavaItemsUrl;
            }
        } catch (virhe) {
            if (!lisaaOlemassaOleviin) {
                saunaLista.textContent = "";
                alunperinHtmlssaOlleetKortit.forEach((kortti) => {
                    saunaLista.appendChild(kortti);
                });
            }
            virheTaiLatausViesti = siistiTeksti(virhe && virhe.message, "Tietojen haku epäonnistui.");
            if (kaikkiKohteetData.length > 0 || alunperinHtmlssaOlleetKortit.length > 0) {
                paivitaSuodatettuNaytto();
            } else if (tilarivi) {
                tilarivi.textContent = virheTaiLatausViesti;
            }
        }
    }

    if (hakuKentta) hakuKentta.addEventListener("input", paivitaSuodatettuNaytto);
    if (kokoSuodatin) kokoSuodatin.addEventListener("change", paivitaSuodatettuNaytto);
    if (lajitteluValikko) lajitteluValikko.addEventListener("change", paivitaSuodatettuNaytto);

    if (nollaaNappi) {
        nollaaNappi.addEventListener("click", () => {
            if (hakuKentta) hakuKentta.value = "";
            if (kokoSuodatin) kokoSuodatin.value = "0";
            if (lajitteluValikko) lajitteluValikko.value = "oletus";
            paivitaSuodatettuNaytto();
            if (hakuKentta) hakuKentta.focus();
        });
    }

    if (naytaLisaaNappi) {
        naytaLisaaNappi.addEventListener("click", () => {
            if (seuraavaItemsUrl) {
                lataaKohteet(seuraavaItemsUrl, true);
            }
        });
    }

    if (saunaLista) {
        if (tilarivi) {
            tilarivi.textContent = "Ladataan...";
        }
        const alkuItemsUrl = `${KANTA_URL}/items?customer=${encodeURIComponent(ASIAKASNUMERO)}&${KIELI_PARAM}`;
        lataaKohteet(alkuItemsUrl, false);
    }

    // --- 2. Asiakastiedot (/customer) ---
    const customerContainer = document.getElementById("asiakas-tiedot");

    async function lataaAsiakastiedot() {
        if (!customerContainer) return;

        customerContainer.textContent = "Ladataan...";

        try {
            const url = `${KANTA_URL}/customer?customer=${encodeURIComponent(ASIAKASNUMERO)}&${KIELI_PARAM}`;
            const data = await haeJsonTurvallisesti(url);

            customerContainer.textContent = "";
            const otsikko = document.createElement("h3");
            otsikko.textContent = siistiTeksti(data.name || data.nimi, "Kuivasjärven Rantasaunat");

            const aukiolo = document.createElement("p");
            aukiolo.textContent = siistiTeksti(
                data.openingHours || data.aukioloajat,
                "Aukioloajat päivitetään pian."
            );

            customerContainer.append(otsikko, aukiolo);
        } catch {
            customerContainer.textContent = "";
            const virheKappale = document.createElement("p");
            virheKappale.textContent = "Asiakastietoja ei saatu haettua juuri nyt.";
            customerContainer.appendChild(virheKappale);
        }
    }

    lataaAsiakastiedot();

    // --- 3. Uutiset (#news) ---
    const newsContainer = document.getElementById("news");
    const uutisetTila = document.getElementById("uutiset-tila");
    const LUETUT_AVAIN = "kuivasjarvi_luetut_uutiset_v2";

    function muotoilePaivamaara(pvm) {
        if (typeof pvm !== "string") return "";
        const puht