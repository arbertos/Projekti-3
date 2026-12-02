# Junatutka 2.0 🚆🗺️

- **Tekijä:** Arttu Laine
- **Kurssi:** Web-Kehitys 1 (front-end)

## Projektisuunnitelma

- **Projektin idea:** Junatutka 2.0 on jatkokehitetty versio Projekti 2:n Junatutkasta. Sovelluksesta näkee minkä tahansa Suomen rautatieaseman lähtevät ja saapuvat junat reaaliajassa. Uusina ominaisuuksina voi hakea junat kahden aseman väliltä (esim. Vantaa → Joensuu), ja junan reitti sekä reaaliaikainen sijainti näytetään kartalla. Natiivi JavaScript on korvattu ulkoisilla kirjastoilla (jQuery, jQuery UI, Axios ja Leaflet).

- **Suunnitellut toiminnot:**
  1. Aseman haku ehdotuslistalla (jQuery UI Autocomplete). Myös aliakset toimivat, esim. "Vantaa" → Tikkurila
  2. **Asemahaku:** aseman lähtevät tai saapuvat junat: aika, arvioitu aika, linja, määränpää, raide ja tila
  3. **Reittihaku:** kun myös "Minne"-kenttä täytetään, näytetään suorat junat asemien välillä: lähtö- ja saapumisaika, kesto ja myöhästymiset. ⇄-nappi vaihtaa suunnan
  4. Suodatus junatyypin (lähi- tai kaukojunat) ja määrän mukaan
  5. Junan koko reitti aikajanana **ja kartalla** (Leaflet + OpenStreetMap)
  6. Kulussa olevan junan **GPS-sijainti kartalla**, päivittyy 15 sekunnin välein
  7. Junalistan automaattinen päivitys minuutin välein
  8. Efektit: tulokset liukuvat esiin, junakortit ilmestyvät porrastetusti, modaali häivytetään ja virheilmoitus "ravistaa"

- **Rautalankamalli / luonnos:**

  ![Rautalankamalli](kuvat/rautalankamalli.png)

## Verkkolinkit

- Julkaistu sovellus (Netlify): https://junatutka2.netlify.app/
- GitHub-repositorio: https://github.com/arbertos/Projekti-3
- Esittelyvideo: https://video.laurea.fi/media/Projekti3video/0_39x253jr

## Käytetyt kirjastot ja mihin niitä käytetään

| Kirjasto | Versio | Käyttö sovelluksessa |
|---|---|---|
| [jQuery](https://jquery.com/) | 3.7.1 | Kaikki DOM-skriptaus `$`-funktiolla: elementtien haku, luonti (`$("<li>", {...})`), sisällön muokkaus (`.text()`, `.append()`, `.empty()`), tapahtumankäsittelijät (`.on()`, myös tapahtumadelegointi junalistassa), `$(() => …)` käynnistys sekä efektit (`.slideDown()`, `.fadeIn()`, `.fadeOut()`, `.delay()`, `.animate()`) |
| [jQuery UI](https://jqueryui.com/autocomplete/) | 1.13.3 | Mistä- ja Minne-kenttien ehdotuslistat (Autocomplete). Hakee nimen alusta, nimen sisältä, asemalyhenteestä ja aliaksista, ja valinta käynnistää haun heti |
| [Axios](https://axios-http.com/) | 1.7.7 | Kaikki AJAX-kutsut. `axios.create()` määrittää yhteisen perusosoitteen ja aikakatkaisun, kyselyparametrit annetaan `params`-oliona, ja JSON muunnetaan automaattisesti. Virheet käsitellään Axiosin virheolion avulla (`err.response.status`, aikakatkaisu) |
| [Leaflet](https://leafletjs.com/) | 1.9.4 | Interaktiivinen kartta: OpenStreetMap-karttapohja, reitin pysähdykset (`circleMarker` + tooltip), kuljettu osuus yhtenäisenä ja jäljellä oleva katkoviivana (`polyline`), junan sijainti (`marker` + `divIcon`) ja näkymän sovitus reittiin (`fitBounds`) |

Kirjastot ladataan CDN-linkeillä `index.html`:ssä, joten erillistä build-vaihetta ei tarvita.

## Tietoja sovelluksesta

Sovellus hakee Axiosilla dataa Fintrafficin [Digitraffic-rautatierajapinnasta](https://www.digitraffic.fi/rautatieliikenne/). Rajapinta ei vaadi API-avainta.

Käytetyt rajapintakutsut:
1. `/metadata/stations`: asemalista ja asemien koordinaatit (valikko, ehdotukset ja kartan pisteet)
2. `/live-trains/station/{asema}`: aseman lähtevät tai saapuvat junat
3. `/live-trains/station/{lähtö}/{määränpää}`: suorat junat kahden aseman välillä (**uusi**)
4. `/trains/{päivä}/{junanumero}`: yksittäisen junan koko reitti
5. `/train-locations/latest/{junanumero}`: junan viimeisin GPS-sijainti ja nopeus (**uusi**)

## Sovelluksen käyttö

1. Avaa sovellus selaimessa.
2. Kirjoita lähtöasema **Mistä**-kenttään ja valitse ehdotus.
3. Jos haluat junat tietylle asemalle, kirjoita se **Minne**-kenttään (esim. Vantaa → Joensuu). Jos jätät kentän tyhjäksi, näet aseman kaikki lähtevät tai saapuvat junat.
4. Valitse halutessasi junatyyppi ja määrä.
5. Klikkaa junaa: reitti näkyy kartalla ja aikajanana. Jos juna on kulussa, sen sijainti päivittyy kartalla.

## Sovelluksen käynnistäminen paikallisesti

1. Kloonaa tai lataa repositorio.
2. Avaa `index.html` selaimessa (tai VS Coden Live Serverillä). Kirjastot ladataan CDN:stä, joten tarvitaan internetyhteys.

## Kuvakaappaukset

![Kuvakaappaus](kuvat/junatutka2.png)

## Tunnetut virheet / puutteet

- Jos hakusana sopii usealle asemalle, lomakkeen lähetys valitsee ensimmäisen osuman (ehdotuslistasta voi valita tarkasti).
- Kaikilla junilla ei ole GPS-sijaintia saatavilla. Silloin kartalla näkyy vain reitti.
- Reittiviiva piirretään suorina viivoina asemien välille, ei raiteiden mukaan.
- Reittihaku näyttää vain suorat junat seuraavan vuorokauden ajalta. Vaihdollisia yhteyksiä ei haeta.

## Työn jakautuminen

Tehty yksilötyönä.

## Oma arvio ja oppimisen reflektointi

- **Mikä onnistui?** Onnistuin lisäämään junan koko reitin ja asemat. Myös lisäämään päätepysäkin haun.
- **Mikä oli haastavaa?** Axiosin ja Fetchin erot. Leaflet kartta koska rajapinta antoi sijainnin väärinpäin kuin miten leaflet kartta sen halusi. Jos laittaa ne väärin eli pituus,leveys niin juna olisi ollut jossain intianmerellä. Ja sitten käyttäjät usein hakevat kaupungin nimillä mutta esim Vantaa ei ole asema, vaan asemat ovat tikkurila ja lentoasema. Ratkaisuna oli aliakset.
- **Mitä parantaisin, jos aikaa olisi enemmän?** Sivun ulkoasu ehdottomasti.
- **Mitä opin kirjastojen käytöstä (jQuery, Axios, Leaflet)?** Koodi lyhenee ja selkenee. Kirjastot ladataan CDN linkeillä. Efektit ovat paljon helpompia. Mutta vaikka kirjastot lyhentävät koodia niin rivimäärä silti kasvoi koska lisäsin reittihaun ja kartan.
- **Mikä jäi epäselväksi / mistä haluaisin oppia lisää?** Kirjastojen peruskäyttö oli selkeää, mutta osa edistyneemmästä JavaScript-syntaksista jäi vielä epäselväksi, kuten destrukturointi, spread-operaattori ja callback-funktiot. Leafletissä en ymmärtänyt aluksi, miksi kartta piti päivittää invalidateSize-metodilla. Haluaisin oppia lisää siitä, miten isommat sovellukset jaetaan selkeisiin osiin.
- **Itsearvio:** 6/10 pistettä
- **Käytetty aika:** 4 tuntia

## Lähteet

- Data: [Fintraffic / Digitraffic](https://www.digitraffic.fi/rautatieliikenne/), lisenssi CC 4.0 BY
- Kartta: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-tekijät
- [jQuery API -dokumentaatio](https://api.jquery.com/)
- [jQuery UI Autocomplete](https://jqueryui.com/autocomplete/)
- [Axios-dokumentaatio](https://axios-http.com/docs/intro)
- [Leaflet-dokumentaatio](https://leafletjs.com/reference.html)

- **Tekoäly:** Sovellus pohjautuu omaan Projekti 2:n Junatutkaani. Claudea (Anthropic) käytin koodin muuntamiseen natiivista JavaScriptistä jQuery- ja Axios-versioksi sekä Leaflet-kartan, junan sijaintihaun, jQuery UI -ehdotuslistan ja kahden aseman välisen reittihaun toteutukseen.