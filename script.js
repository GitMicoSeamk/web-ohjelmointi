console.log("script.js ladattu");

const TEEMA_AVAIN = "rantasaunat-teema";

function asetaTeema(teema) {
    const onTumma = teema === "dark";
    if (onTumma) {
        document.documentElement.setAttribute("data-theme", "dark");
    } else {
        document.documentElement.removeAttribute("data-theme");
    }

    localStorage.setItem(TEEMA_AVAIN, onTumma ? "dark" : "light");

    const nappi = document.getElementById("teema-nappi");
    if (nappi) {
        nappi.setAttribute("aria-pressed", String(onTumma));
        nappi.textContent = onTumma ? "Vaalea tila" : "Tumma tila";
    }
}

asetaTeema(localStorage.getItem(TEEMA_AVAIN) || "light");

document.addEventListener("DOMContentLoaded", () => {
    const ASIAKASNUMERO = "6";
    const KANTA_URL = "https://vectorsigma.org/briefer/api/v1";
    const KIELI_PARAM = "lang=fi";
    const UUTIS_URL = `${KANTA_URL}/items?customer=${encodeURIComponent(6)}&${KIELI_PARAM}&mode=normal`;

    const teemaNappi = document.getElementById("teema-nappi");
    if (teemaNappi) {
        teemaNappi.addEventListener("click", () => {
            const nykyinenOnTumma = document.documentElement.getAttribute("data-theme") === "dark";
            asetaTeema(nykyinenOnTumma ? "light" : "dark");
        });
    }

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

    function laskeRetryAfterMs(headerArvo, oletusMs) {
        if (!headerArvo) return oletusMs;
        const sekunnit = Number(headerArvo);
        if (Number.isFinite(sekunnit) && sekunnit >= 0) {
            return Math.min(sekunnit * 1000, 10000);
        }
        const paivaMs = Date.parse(headerArvo);
        if (Number.isFinite(paivaMs)) {
            return Math.min(Math.max(paivaMs - Date.now(), 0), 10000);
        }
        return oletusMs;
    }

    // Hakee JSON-datan ja käsittelee 429 (Too Many Requests): odottaa -> yrittää uudelleen -> luovuttaa
    async function haeJsonTurvallisesti(url, maxYrityksia = 3) {
        let viiveMs = 1000;

        for (let yritys = 1; yritys <= maxYrityksia; yritys++) {
            const vastaus = await fetch(url, { cache: "no-store" });

            if (vastaus.status === 429) {
                if (yritys === maxYrityksia) {
                    throw new Error(
                        "Palvelin on ruuhkautunut (HTTP 429). Yritä hetken kuluttua uudelleen."
                    );
                }
                const retryAfter = vastaus.headers.get("Retry-After");
                const odotusAika = laskeRetryAfterMs(retryAfter, viiveMs);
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
    let virheTaiLatausViesti = "";
    let apiVirheTilassa = false;

    function asetaVirheNaytto(viesti) {
        apiVirheTilassa = true;
        virheTaiLatausViesti = viesti;

        if (tilarivi) {
            tilarivi.textContent = viesti;
            tilarivi.hidden = false;
        }

        if (saunaLista) {
            saunaLista.textContent = "";
            const p = document.createElement("p");
            p.className = "virhe-teksti";
            p.setAttribute("role", "alert");
            p.textContent = viesti;
            saunaLista.appendChild(p);
        }

        if (naytaLisaaNappi) {
            naytaLisaaNappi.hidden = true;
        }
    }

    function paivitaSuodatettuNaytto() {
        if (!saunaLista) return;

        if (apiVirheTilassa) {
            if (tilarivi) {
                tilarivi.textContent =
                    virheTaiLatausViesti || "Rajapinta ei ole juuri nyt käytettävissä.";
            }
            return;
        }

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

        apiVirheTilassa = false;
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

            apiVirheTilassa = false;
            seuraavaItemsUrl = muodostaSeuraavaUrl(data && data.next);

            kaikkiKohteetData = lisaaOlemassaOleviin
                ? [...kaikkiKohteetData, ...uudetKohteet]
                : uudetKohteet;

            renderoiKohteet(kaikkiKohteetData);

            if (naytaLisaaNappi) {
                naytaLisaaNappi.hidden = !seuraavaItemsUrl;
            }
        } catch (virhe) {
            const viesti = siistiTeksti(
                virhe && virhe.message,
                "Rajapinta ei ole juuri nyt käytettävissä. Yritä myöhemmin uudelleen."
            );
            if (!lisaaOlemassaOleviin) {
                kaikkiKohteetData = [];
            }
            asetaVirheNaytto(viesti);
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
            const asiakas = data && data.customer ? data.customer : data;

            customerContainer.textContent = "";
            const otsikko = document.createElement("h3");
            otsikko.textContent = siistiTeksti(asiakas.name || asiakas.nimi, "Kuivasjärven Rantasaunat");

            const aukiolo = document.createElement("p");
            aukiolo.textContent = siistiTeksti(
                asiakas.openingHours || asiakas.opening_hours || asiakas.aukioloajat,
                "Aukioloajat päivitetään pian."
            );

            customerContainer.append(otsikko, aukiolo);
        } catch (virhe) {
            customerContainer.textContent = "";
            const virheKappale = document.createElement("p");
            virheKappale.textContent = siistiTeksti(
                virhe && virhe.message,
                "Asiakastietoja ei saatu haettua juuri nyt."
            );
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
        const puhtaat = pvm.trim().split("T")[0];
        const osat = puhtaat.split("-");
        if (osat.length !== 3) return siistiTeksti(pvm);

        const vuosi = Number(osat[0]);
        const kuukausi = Number(osat[1]);
        const paiva = Number(osat[2]);

        if (!vuosi || !kuukausi || !paiva) return siistiTeksti(pvm);
        return `${paiva}.${kuukausi}.${vuosi}`;
    }

    function teeUutisAvain(uutinen) {
        const id = siistiTeksti(uutinen.id);
        const pvm = siistiTeksti(uutinen.pvm ?? uutinen.date ?? uutinen.publishedAt);
        const otsikko = siistiTeksti(uutinen.otsikko ?? uutinen.title ?? uutinen.name);
        const teksti = siistiTeksti(
            uutinen.teksti ?? uutinen.body ?? uutinen.content ?? uutinen.description
        );
        return `${id}::${pvm}::${otsikko}::${teksti}`;
    }

    function haeLuetut() {
        try {
            const raaka = localStorage.getItem(LUETUT_AVAIN);
            const lista = raaka ? JSON.parse(raaka) : [];
            return Array.isArray(lista) ? lista : [];
        } catch {
            return [];
        }
    }

    function tallennaLuetut(lista) {
        try {
            localStorage.setItem(LUETUT_AVAIN, JSON.stringify(lista));
        } catch {
            // Ohita tallennusvirhe
        }
    }

    function renderoiUutiset(uutiset) {
        if (!newsContainer || !uutisetTila) return;
        newsContainer.textContent = "";
        const luetut = new Set(haeLuetut());

        const kolmeTuoreinta = [...uutiset]
            .sort((a, b) => {
                const pvmA = String(a.pvm ?? a.date ?? a.publishedAt ?? "");
                const pvmB = String(b.pvm ?? b.date ?? b.publishedAt ?? "");
                return pvmB.localeCompare(pvmA);
            })
            .slice(0, 3);

        if (kolmeTuoreinta.length === 0) {
            uutisetTila.textContent = "Ei uutisia näytettäväksi.";
            return;
        }

        uutisetTila.textContent = "";

        kolmeTuoreinta.forEach((uutinen, idx) => {
            const id = siistiTeksti(uutinen.id, String(idx));
            const pvm = uutinen.pvm ?? uutinen.date ?? uutinen.publishedAt ?? "";
            const otsikko = siistiTeksti(uutinen.otsikko ?? uutinen.title ?? uutinen.name, "Uutinen");
            const teksti = siistiTeksti(
                uutinen.teksti ?? uutinen.body ?? uutinen.content ?? uutinen.description,
                ""
            );
            const avain = teeUutisAvain(uutinen);

            let onLuettu = luetut.has(avain);

            const artikkeli = document.createElement("article");
            artikkeli.className = "uutinen-kortti";
            artikkeli.dataset.id = id;
            if (onLuettu) {
                artikkeli.dataset.read = "true";
            }

            const pvmElementti = document.createElement("p");
            pvmElementti.className = "uutinen-paiva";
            pvmElementti.textContent = muotoilePaivamaara(pvm);

            const otsikkoElementti = document.createElement("h3");
            otsikkoElementti.textContent = otsikko;

            const tekstiElementti = document.createElement("p");
            tekstiElementti.textContent = teksti;

            const nappi = document.createElement("button");
            nappi.type = "button";
            nappi.className = "uutinen-nappi";
            nappi.setAttribute("aria-pressed", String(onLuettu));
            nappi.textContent = onLuettu ? "Luettu" : "Merkitse luetuksi";

            nappi.addEventListener("click", () => {
                onLuettu = true;
                artikkeli.dataset.read = "true";
                nappi.setAttribute("aria-pressed", "true");
                nappi.textContent = "Luettu";

                const ajantasainen = new Set(haeLuetut());
                ajantasainen.add(avain);
                tallennaLuetut(Array.from(ajantasainen));
            });

            artikkeli.append(pvmElementti, otsikkoElementti, tekstiElementti, nappi);
            newsContainer.appendChild(artikkeli);
        });
    }

    async function lataaUutiset() {
        if (!newsContainer || !uutisetTila) return;
        uutisetTila.textContent = "Ladataan...";

        try {
            const data = await haeJsonTurvallisesti(UUTIS_URL);
            const lista = Array.isArray(data)
                ? data
                : Array.isArray(data.items)
                  ? data.items
                  : Array.isArray(data.news)
                    ? data.news
                    : null;

            if (!lista) {
                throw new Error("Tuntematon rajapintamuoto");
            }
            renderoiUutiset(lista);
        } catch (virhe) {
            newsContainer.textContent = "";
            uutisetTila.textContent = siistiTeksti(
                virhe && virhe.message,
                "Uutisia ei ole saatavilla juuri nyt."
            );
        }
    }

    lataaUutiset();

    // --- 4. Varauslomake (localStorage) ---
    const lomake = document.getElementById("varauslomake");
    if (lomake) {
        const tallennusAvain = "kuivasjarvi_varauspyynnot_v1";

        const nimiInput = document.getElementById("nimi");
        const puhelinInput = document.getElementById("puhelin");
        const saunaSelect = document.getElementById("sauna");
        const iltaInput = document.getElementById("ilta");
        const viestiInput = document.getElementById("viesti");

        const virheNimi = document.getElementById("virhe-nimi");
        const virhePuhelin = document.getElementById("virhe-puhelin");
        const virheSauna = document.getElementById("virhe-sauna");
        const virheIlta = document.getElementById("virhe-ilta");
        const lomakeTila = document.getElementById("lomake-tila");

        const listaElementti = document.getElementById("tallennetut-pyynnot");
        const tyhjennaNappi = document.getElementById("tyhjenna-pyynnot");

        const kentatJaVirheet = [
            { input: nimiInput, virhe: virheNimi },
            { input: puhelinInput, virhe: virhePuhelin },
            { input: saunaSelect, virhe: virheSauna },
            { input: iltaInput, virhe: virheIlta }
        ];

        function asetaKentanVirhe(input, virheElementti, viesti) {
            if (virheElementti) {
                virheElementti.textContent = viesti;
            }
            if (input) {
                if (viesti) {
                    input.setAttribute("aria-invalid", "true");
                    if (virheElementti && virheElementti.id) {
                        input.setAttribute("aria-describedby", virheElementti.id);
                    }
                } else {
                    input.removeAttribute("aria-invalid");
                }
            }
        }

        function haePyynnot() {
            try {
                const raaka = localStorage.getItem(tallennusAvain);
                const parsed = raaka ? JSON.parse(raaka) : [];
                return Array.isArray(parsed) ? parsed : [];
            } catch {
                return [];
            }
        }

        function tallennaPyynnot(pyynnot) {
            try {
                localStorage.setItem(tallennusAvain, JSON.stringify(pyynnot));
            } catch {
                // Ohita tallennusvirhe
            }
        }

        function naytaTallennetutPyynnot() {
            if (!listaElementti) return;
            const pyynnot = haePyynnot();
            listaElementti.textContent = "";

            if (pyynnot.length === 0) {
                const tyhjaLi = document.createElement("li");
                tyhjaLi.textContent = "Ei vielä tallennettuja varauspyyntöjä.";
                listaElementti.appendChild(tyhjaLi);
                return;
            }

            pyynnot.forEach((pyynto) => {
                const li = document.createElement("li");
                const lisatietoTeksti = pyynto.viesti ? ` – Lisätiedot: ${pyynto.viesti}` : "";
                li.textContent = `${pyynto.ilta} | ${pyynto.sauna} | ${pyynto.nimi} (${pyynto.puhelin})${lisatietoTeksti}`;
                listaElementti.appendChild(li);
            });
        }

        function tyhjennaVirheet() {
            kentatJaVirheet.forEach(({ input, virhe }) => {
                asetaKentanVirhe(input, virhe, "");
            });
            if (lomakeTila) lomakeTila.textContent = "";
        }

        lomake.addEventListener("submit", (event) => {
            event.preventDefault();
            tyhjennaVirheet();

            const nimi = nimiInput ? nimiInput.value.trim() : "";
            const puhelin = puhelinInput ? puhelinInput.value.trim() : "";
            const sauna = saunaSelect ? saunaSelect.value : "";
            const ilta = iltaInput ? iltaInput.value : "";
            const viesti = viestiInput ? viestiInput.value.trim() : "";

            const puhelinNumerot = puhelin.replace(/[^\d+]/g, "");
            let ensimmainenVirheKentta = null;

            if (nimi.length < 2) {
                asetaKentanVirhe(nimiInput, virheNimi, "Syötä nimesi (vähintään 2 merkkiä).");
                ensimmainenVirheKentta = ensimmainenVirheKentta || nimiInput;
            }

            if (puhelinNumerot.length < 7) {
                asetaKentanVirhe(
                    puhelinInput,
                    virhePuhelin,
                    "Syötä kelvollinen puhelinnumero (vähintään 7 numeroa)."
                );
                ensimmainenVirheKentta = ensimmainenVirheKentta || puhelinInput;
            }

            if (!sauna) {
                asetaKentanVirhe(saunaSelect, virheSauna, "Valitse listalta sauna.");
                ensimmainenVirheKentta = ensimmainenVirheKentta || saunaSelect;
            }

            if (!ilta) {
                asetaKentanVirhe(iltaInput, virheIlta, "Valitse ilta päivämääräkentästä.");
                ensimmainenVirheKentta = ensimmainenVirheKentta || iltaInput;
            }

            if (ensimmainenVirheKentta) {
                if (lomakeTila) {
                    lomakeTila.textContent = "Tarkista korostetut kentät ennen lähettämistä.";
                }
                ensimmainenVirheKentta.focus();
                return;
            }

            const uusiPyynto = {
                nimi,
                puhelin,
                sauna,
                ilta,
                viesti,
                tallennettu: new Date().toISOString()
            };

            const olemassaOlevat = haePyynnot();
            olemassaOlevat.unshift(uusiPyynto);
            tallennaPyynnot(olemassaOlevat);
            naytaTallennetutPyynnot();

            lomake.reset();
            if (lomakeTila) {
                lomakeTila.textContent =
                    "Varauspyyntö on valmis ja tallennettu selaimeen. Vahvistamme varauksen puhelimitse.";
            }
        });

        if (tyhjennaNappi) {
            tyhjennaNappi.addEventListener("click", () => {
                localStorage.removeItem(tallennusAvain);
                naytaTallennetutPyynnot();
                if (lomakeTila) {
                    lomakeTila.textContent = "Tallennetut varauspyynnöt on tyhjennetty.";
                }
            });
        }

        naytaTallennetutPyynnot();
    }
});