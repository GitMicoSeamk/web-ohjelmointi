console.log("script.js ladattu");

document.addEventListener("DOMContentLoaded", () => {
    const saunaLista = document.getElementById("sauna-lista");
    if (!saunaLista) return;

    const hakuKentta = document.getElementById("sauna-haku");
    const kokoSuodatin = document.getElementById("koko-suodatin");
    const lajitteluValikko = document.getElementById("sauna-lajittelu");
    const nollaaNappi = document.getElementById("nollaa-suodattimet");
    const tilarivi = document.getElementById("tilarivi");

    const alkuperaisetKortit = Array.from(saunaLista.querySelectorAll(".laatikko"));

    function paivitaNaytto() {
        const hakusana = hakuKentta.value.trim().toLowerCase();
        const minKoko = Number(kokoSuodatin.value);
        const lajittelu = lajitteluValikko.value;

        // 1. Suodata kortit hakusanan ja koon mukaan
        let suodatetut = alkuperaisetKortit.filter((kortti) => {
            const teksti = kortti.textContent.toLowerCase();
            const koko = Number(kortti.dataset.koko);

            const vastaaHakua = hakusana === "" || teksti.includes(hakusana);
            const vastaaKokoa = koko >= minKoko;
            return vastaaHakua && vastaaKokoa;
        });

        // 2. Lajittele suodatetut kortit
        suodatetut = [...suodatetut].sort((a, b) => {
            if (lajittelu === "hinta-asc") {
                return Number(a.dataset.hintaArki) - Number(b.dataset.hintaArki);
            }
            if (lajittelu === "hinta-desc") {
                return Number(b.dataset.hintaArki) - Number(a.dataset.hintaArki);
            }
            if (lajittelu === "koko-desc") {
                return Number(b.dataset.koko) - Number(a.dataset.koko);
            }
            return alkuperaisetKortit.indexOf(a) - alkuperaisetKortit.indexOf(b);
        });

        // 3. Päivitä DOM: piilota suodattamattomat ja järjestä näkyvät
        alkuperaisetKortit.forEach((kortti) => {
            kortti.hidden = true;
        });

        suodatetut.forEach((kortti) => {
            kortti.hidden = false;
            saunaLista.appendChild(kortti);
        });

        // 4. Päivitä tilarivi
        const yhteensa = alkuperaisetKortit.length;
        const nakyy = suodatetut.length;
        tilarivi.textContent = `Näytetään ${nakyy} / ${yhteensa} saunaa`;
    }

    hakuKentta.addEventListener("input", paivitaNaytto);
    kokoSuodatin.addEventListener("change", paivitaNaytto);
    lajitteluValikko.addEventListener("change", paivitaNaytto);

    nollaaNappi.addEventListener("click", () => {
        hakuKentta.value = "";
        kokoSuodatin.value = "0";
        lajitteluValikko.value = "oletus";
        paivitaNaytto();
        hakuKentta.focus();
    });

    paivitaNaytto();
});

document.addEventListener("DOMContentLoaded", () => {
    const lomake = document.getElementById("varauslomake");
    if (!lomake) return;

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
        localStorage.setItem(tallennusAvain, JSON.stringify(pyynnot));
    }

    function naytaTallennetutPyynnot() {
        const pyynnot = haePyynnot();
        listaElementti.innerHTML = "";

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
        virheNimi.textContent = "";
        virhePuhelin.textContent = "";
        virheSauna.textContent = "";
        virheIlta.textContent = "";
        lomakeTila.textContent = "";
    }

    lomake.addEventListener("submit", (event) => {
        event.preventDefault();
        tyhjennaVirheet();

        const nimi = nimiInput.value.trim();
        const puhelin = puhelinInput.value.trim();
        const sauna = saunaSelect.value;
        const ilta = iltaInput.value;
        const viesti = viestiInput.value.trim();

        const puhelinNumerot = puhelin.replace(/[^\d+]/g, "");
        let ensimmainenVirheKentta = null;

        if (nimi.length < 2) {
            virheNimi.textContent = "Syötä nimesi (vähintään 2 merkkiä).";
            ensimmainenVirheKentta = ensimmainenVirheKentta || nimiInput;
        }

        if (puhelinNumerot.length < 7) {
            virhePuhelin.textContent = "Syötä kelvollinen puhelinnumero (vähintään 7 numeroa).";
            ensimmainenVirheKentta = ensimmainenVirheKentta || puhelinInput;
        }

        if (!sauna) {
            virheSauna.textContent = "Valitse listalta sauna.";
            ensimmainenVirheKentta = ensimmainenVirheKentta || saunaSelect;
        }

        if (!ilta) {
            virheIlta.textContent = "Valitse ilta päivämääräkentästä.";
            ensimmainenVirheKentta = ensimmainenVirheKentta || iltaInput;
        }

        if (ensimmainenVirheKentta) {
            lomakeTila.textContent = "Tarkista korostetut kentät ennen lähettämistä.";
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
        lomakeTila.textContent = "Varauspyyntö on valmis ja tallennettu selaimeen. Vahvistamme varauksen puhelimitse.";
    });

    tyhjennaNappi.addEventListener("click", () => {
        localStorage.removeItem(tallennusAvain);
        naytaTallennetutPyynnot();
        lomakeTila.textContent = "Tallennetut varauspyynnöt on tyhjennetty.";
    });

    naytaTallennetutPyynnot();
});

document.addEventListener("DOMContentLoaded", () => {
    const newsContainer = document.getElementById("news");
    const uutisetTila = document.getElementById("uutiset-tila");
    if (!newsContainer || !uutisetTila) return;

    const UUTISRAJAPINTA = "uutiset.json"; // Vaihda tarvittaessa rajapinnan URL-osoitteeksi
    const LUETUT_AVAIN = "kuivasjarvi_luetut_uutiset_v2";

    // "2026-12-07" -> "7.12.2026"
    function muotoilePaivamaara(pvm) {
        if (typeof pvm !== "string") return "";
        const puhtaat = pvm.trim().split("T")[0];
        const osat = puhtaat.split("-");
        if (osat.length !== 3) return pvm;

        const vuosi = Number(osat[0]);
        const kuukausi = Number(osat[1]);
        const paiva = Number(osat[2]);

        if (!vuosi || !kuukausi || !paiva) return pvm;
        return `${paiva}.${kuukausi}.${vuosi}`;
    }

    // Tunniste, joka pysyy samana olemassa olevalla uutisella, mutta muuttuu uutisen päivittyessä/uudistuessa
    function teeUutisAvain(uutinen) {
        const id = uutinen.id ?? "";
        const pvm = uutinen.pvm ?? uutinen.date ?? "";
        const otsikko = uutinen.otsikko ?? uutinen.title ?? "";
        const teksti = uutinen.teksti ?? uutinen.body ?? uutinen.content ?? "";
        return `${String(id)}::${String(pvm)}::${String(otsikko)}::${String(teksti)}`;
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
            // Ohita tallennusvirhe, ettei sivu keskeydy
        }
    }

    function renderoiUutiset(uutiset) {
        newsContainer.textContent = "";
        const luetut = new Set(haeLuetut());

        // Uusimmat ensin ja enintään 3 tuoreinta
        const kolmeTuoreinta = [...uutiset]
            .sort((a, b) => {
                const pvmA = String(a.pvm ?? a.date ?? "");
                const pvmB = String(b.pvm ?? b.date ?? "");
                return pvmB.localeCompare(pvmA);
            })
            .slice(0, 3);

        if (kolmeTuoreinta.length === 0) {
            uutisetTila.textContent = "Ei uutisia näytettäväksi.";
            return;
        }

        uutisetTila.textContent = "";

        kolmeTuoreinta.forEach((uutinen) => {
            const id = String(uutinen.id ?? "");
            const pvm = uutinen.pvm ?? uutinen.date ?? "";
            const otsikko = String(uutinen.otsikko ?? uutinen.title ?? "");
            const teksti = String(uutinen.teksti ?? uutinen.body ?? uutinen.content ?? "");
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
        try {
            const vastaus = await fetch(UUTISRAJAPINTA, { cache: "no-store" });
            if (!vastaus.ok) {
                throw new Error(`HTTP ${vastaus.status}`);
            }
            const data = await vastaus.json();
            const lista = Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : null);
            if (!lista) {
                throw new Error("Tuntematon rajapintamuoto");
            }
            renderoiUutiset(lista);
        } catch {
            newsContainer.textContent = "";
            uutisetTila.textContent = "Uutisia ei ole saatavilla juuri nyt.";
        }
    }

    lataaUutiset();
});