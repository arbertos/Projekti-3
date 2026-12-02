# Junatutka 2.0 🚆🗺️

- **Tekijä:** Arttu Laine
- **Kurssi:** Projekti 3 – JS-sovellus ulkoisia kirjastoja käyttäen

## Projektisuunnitelma

- **Projektin idea:** Junatutka 2.0 on jatkokehitetty versio Projekti 2:n Junatutkasta. Sovelluksesta näkee minkä tahansa Suomen rautatieaseman lähtevät ja saapuvat junat reaaliajassa. Uutena ominaisuutena junan reitti ja reaaliaikainen sijainti näytetään kartalla. Natiivi JavaScript on korvattu ulkoisilla kirjastoilla (jQuery, jQuery UI, Axios ja Leaflet).

- **Suunnitellut toiminnot:**
  1. Aseman haku ehdotuslistalla (jQuery UI Autocomplete) tai valinta pudotusvalikosta
  2. Lähtevien ja saapuvien junien näyttäminen: aika, arvioitu aika, linja, määränpää, raide ja tila
  3. Suodatus junatyypin (lähi- tai kaukojunat) ja määrän mukaan
  4. Junan koko reitti aikajanana **ja kartalla** (Leaflet + OpenStreetMap)
  5. Kulussa olevan junan **GPS-sijainti kartalla**, päivittyy 15 sekunnin välein
  6. Junalistan automaattinen päivitys minuutin välein
  7. Efektit: tulokset liukuvat esiin, junakortit ilmestyvät porrastetusti, modaali häivytetään ja virheilmoitus "ravistaa"

- **Rautalankamalli / luonnos:**

  ![Rautalankamalli](kuvat/rautalankamalli.png)

## Verkkolinkit

- Julkaistu sovellus (Netlify): *lisää linkki*
- GitHub-repositorio: *lisää linkki*
- Esittelyvideo (unlisted): *lisää linkki*

## Käytetyt kirjastot ja mihin niitä käytetään

| Kirjasto | Versio | Käyttö sovelluksessa |
|---|---|---|
| [jQuery](https://jquery.com/) | 3.7.1 | Kaikki DOM-skriptaus `$`-funktiolla: elementtien haku, luonti (`$("<li>", {...})`), sisällön muokkaus (`.text()`, `.append()`, `.empty()`), tapahtumankäsittelijät (`.on()`, myös tapahtumadelegointi junalistassa), `$(() => …)` käynnistys sekä efektit (`.slideDown()`, `.fadeIn()`, `.fadeOut()`, `.delay()`, `.animate()`) |
| [jQuery UI](https://jqueryui.com/autocomplete/) | 1.13.3 | Aseman hakukentän ehdotuslista (Autocomplete). Hakee nimen alusta, nimen sisältä ja asemalyhenteestä, ja valinta käynnistää haun heti |
| [Axios](https://axios-http.com/) | 1.7.7 | Kaikki AJAX-kutsut. `axios.create()` määrittää yhteisen perusosoitteen ja aikakatkaisun, kyselyparametrit annetaan `params`-oliona, ja JSON muunnetaan automaattisesti. Virheet käsitellään Axiosin virheolion avulla (`err.response.status`, aikakatkaisu) |
| [Leaflet](https://leafletjs.com/) | 1.9.4 | Interaktiivinen kartta: OpenStreetMap-karttapohja, reitin pysähdykset (`circleMarker` + tooltip), kuljettu osuus yhtenäisenä ja jäljellä oleva katkoviivana (`polyline`), junan sijainti (`marker` + `divIcon`) ja näkymän sovitus reittiin (`fitBounds`) |

Kirjastot ladataan CDN-linkeillä `index.html`:ssä, joten erillistä build-vaihetta ei tarvita.

## Tietoja sovelluksesta

Sovellus hakee Axiosilla dataa Fintrafficin [Digitraffic-rautatierajapinnasta](https://www.digitraffic.fi/rautatieliikenne/). Rajapinta ei vaadi API-avainta.

Käytetyt rajapintakutsut:
1. `/metadata/stations`: asemalista ja asemien koordinaatit (valikko, ehdotukset ja kartan pisteet)
2. `/live-trains/station/{asema}`: aseman lähtevät tai saapuvat junat
3. `/trains/{päivä}/{junanumero}`: yksittäisen junan koko reitti
4. `/train-locations/latest/{junanumero}`: junan viimeisin GPS-sijainti ja nopeus (**uusi**)

## Muutokset Projekti 2:een verrattuna

| Projekti 2 (natiivi JS) | Projekti 3 (kirjastot) |
|---|---|
| `fetch()` + `response.ok` + `response.json()` | `api.get()` (Axios), JSON valmiina `response.data`:ssa |
| `URLSearchParams` | Axiosin `params`-olio |
| `document.getElementById`, `createElement`, `textContent` | `$("#id")`, `$("<div>", {...})`, `.text()` |
| `addEventListener` + `closest()` | `.on("click", ".train-card", …)` |
| `<datalist>` | jQuery UI Autocomplete |
| `hidden`-attribuutti | `.slideDown()`, `.fadeIn()`, `.fadeOut()` |
| Reitti vain listana | Reitti listana **ja Leaflet-kartalla** + junan live-sijainti |

## Sovelluksen käyttö

1. Avaa sovellus selaimessa.
2. Kirjoita aseman nimi hakukenttään ja valitse ehdotus, tai valitse asema pudotusvalikosta.
3. Valitse lähtevät tai saapuvat junat, sekä halutessasi junatyyppi ja määrä.
4. Klikkaa junaa: reitti näkyy kartalla ja aikajanana. Jos juna on kulussa, sen sijainti päivittyy kartalla.

## Sovelluksen käynnistäminen paikallisesti

1. Kloonaa tai lataa repositorio.
2. Avaa `index.html` selaimessa (tai VS Coden Live Serverillä). Kirjastot ladataan CDN:stä, joten tarvitaan internetyhteys.

## Kuvakaappaukset

*Lisää kuvakaappaus, esim.* `![Kuvakaappaus](kuvat/junatutka2.png)`

## Tunnetut virheet / puutteet

- Jos hakusana sopii usealle asemalle, lomakkeen lähetys valitsee ensimmäisen osuman (ehdotuslistasta voi valita tarkasti).
- Kaikilla junilla ei ole GPS-sijaintia saatavilla. Silloin kartalla näkyy vain reitti.
- Reittiviiva piirretään suorina viivoina asemien välille, ei raiteiden mukaan.
- Ei voi hakea yhteyttä kahden aseman välillä (esim. lähtöasema → määränpää), kuten VR:n sovelluksessa.

## Työn jakautuminen

Tehty yksilötyönä.

## Oma arvio ja oppimisen reflektointi

- **Mikä onnistui?** *täydennä*
- **Mikä oli haastavaa?** *täydennä*
- **Mitä parantaisin, jos aikaa olisi enemmän?** *täydennä*
- **Mitä opin kirjastojen käytöstä (jQuery, Axios, Leaflet)?** *täydennä*
- **Mikä jäi epäselväksi / mistä haluaisin oppia lisää?** *täydennä*
- **Itsearvio:** */10 pistettä*
- **Käytetty aika:** *tuntia*

## Lähteet

- Data: [Fintraffic / Digitraffic](https://www.digitraffic.fi/rautatieliikenne/), lisenssi CC 4.0 BY
- Kartta: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-tekijät
- [jQuery API -dokumentaatio](https://api.jquery.com/)
- [jQuery UI Autocomplete](https://jqueryui.com/autocomplete/)
- [Axios-dokumentaatio](https://axios-http.com/docs/intro)
- [Leaflet-dokumentaatio](https://leafletjs.com/reference.html)

- **Tekoäly:** Sovellus pohjautuu omaan Projekti 2:n Junatutkaani. Claudea (Anthropic) käytin koodin muuntamiseen natiivista JavaScriptistä jQuery- ja Axios-versioksi sekä Leaflet-kartan, junan sijaintihaun ja jQuery UI -ehdotuslistan toteutukseen. *Täydennä omin sanoin, mitä teit itse ja mitä muokkasit.*
