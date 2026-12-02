/**
 * Junatutka 2.0 – rautatieasemien reaaliaikaiset aikataulut, reittihaku ja junat kartalla
 * Datalähde: Digitraffic rautatieliikenteen avoin REST-rajapinta
 * https://rata.digitraffic.fi/api/v1
 *
 * Projekti 3: sama sovellus kuin Projekti 2, mutta natiivin JavaScriptin
 * sijaan käytetään ulkoisia kirjastoja:
 *   - jQuery        → DOM-skriptaus, tapahtumankäsittelijät ja efektit ($-funktio)
 *   - jQuery UI     → asemakenttien ehdotuslistat (Autocomplete)
 *   - Axios         → AJAX-kutsut rajapintaan
 *   - Leaflet       → junan reitti ja reaaliaikainen sijainti kartalla
 *
 * Kaksi hakutapaa:
 *   1) Asemahaku:  vain "Mistä" täytetty → aseman kaikki lähtevät tai saapuvat junat
 *   2) Reittihaku: "Mistä" ja "Minne" täytetty → suorat junat asemien välillä
 */
"use strict";

/* ===== Vakiot ===== */
const REFRESH_INTERVAL_MS = 60 * 1000;   // junalistan automaattinen päivitys
const LOCATION_INTERVAL_MS = 15 * 1000;  // junan sijainnin päivitys kartalla

/**
 * Hakusanat, jotka eivät ole asemien nimiä, mutta joilla käyttäjät usein hakevat.
 * Esim. Vantaalla ei ole "Vantaa"-nimistä asemaa, vaan pääasema on Tikkurila.
 */
const ALIASES = {
  vantaa: "TKL",
  "helsinki-vantaa": "LEN",
  lentokenttä: "LEN",
  "helsinki-vantaan lentoasema": "LEN"
};

/* ===== Axios: yhteinen perusosoite ja aikakatkaisu kaikille kutsuille ===== */
const api = axios.create({
  baseURL: "https://rata.digitraffic.fi/api/v1",
  timeout: 15000,
  headers: { Accept: "application/json" }
});

/* ===== Sovelluksen tila ===== */
const state = {
  stations: [],          // henkilöliikenneasemat [{ code, name, lat, lon, aliases }]
  stationInfo: {},       // hakutaulu lyhenne -> { name, lat, lon } (kaikki asemat)
  currentStation: null,  // lähtöasema ("Mistä")
  destStation: null,     // määränpää ("Minne"), null = asemahaku
  refreshTimer: null,    // junalistan päivitysajastin
  locationTimer: null,   // junan sijainnin päivitysajastin
  map: null,             // Leaflet-kartta (luodaan kerran)
  routeLayer: null,      // reittiviiva ja asemapisteet
  trainMarker: null      // junan sijaintimerkki
};

/* =====================================================================
 *  1. Asemien lataus (Axios)
 * ===================================================================== */

/** Lataa asemat, suodattaa henkilöliikenneasemat ja ottaa hakukentät käyttöön. */
async function loadStations() {
  showStatus("Ladataan asemalistaa…", true);
  try {
    // Axios muuntaa JSON-vastauksen automaattisesti olioksi (response.data)
    const { data } = await api.get("/metadata/stations");

    $.each(data, (_, s) => {
      state.stationInfo[s.stationShortCode] = {
        name: cleanName(s.stationName),
        lat: s.latitude,
        lon: s.longitude
      };
    });

    state.stations = data
      .filter((s) => s.passengerTraffic && s.countryCode === "FI")
      .map((s) => ({
        code: s.stationShortCode,
        name: cleanName(s.stationName),
        lat: s.latitude,
        lon: s.longitude,
        // Aliakset, jotka osoittavat tähän asemaan (esim. Tikkurila ← "vantaa")
        aliases: Object.keys(ALIASES).filter((a) => ALIASES[a] === s.stationShortCode)
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "fi"));

    initAutocomplete("#station-search");
    initAutocomplete("#dest-search");
    $("#station-search").prop("disabled", false).attr("placeholder", "esim. Vantaa, Tampere, Oulu…").trigger("focus");
    $("#dest-search").prop("disabled", false);
    showStatus("");

    restoreFromHash();
  } catch (err) {
    showError("Asemalistan lataus epäonnistui. Tarkista verkkoyhteys ja päivitä sivu. (" + errorText(err) + ")");
  }
}

/** Poistaa nimestä turhan " asema"-päätteen: "Helsinki asema" -> "Helsinki". */
function cleanName(name) {
  return name.replace(/ asema$/i, "").trim();
}

/**
 * Jos osoitteessa on asemakoodi, haetaan suoraan:
 *   #TPE      → Tampereen junat
 *   #TKL-JNS  → junat Tikkurilasta Joensuuhun
 */
function restoreFromHash() {
  const [from, to] = decodeURIComponent(location.hash.slice(1)).split("-");
  const fromStation = from && findStation(from);
  if (!fromStation) return;
  state.currentStation = fromStation;
  state.destStation = (to && findStation(to)) || null;
  syncInputs();
  loadTrains();
}

/**
 * jQuery UI Autocomplete: ehdotuslista hakukenttään.
 * Osumat haetaan nimestä, lyhenteestä ja aliaksista; ensin ne, jotka alkavat hakusanalla.
 */
function initAutocomplete(selector) {
  $(selector).autocomplete({
    minLength: 1,
    delay: 0,
    source(request, response) {
      const q = request.term.trim().toLowerCase();
      const starts = [];
      const contains = [];
      $.each(state.stations, (_, s) => {
        const name = s.name.toLowerCase();
        const aliasHit = s.aliases.find((a) => a.startsWith(q));
        if (name.startsWith(q) || s.code.toLowerCase() === q || aliasHit) starts.push({ s, aliasHit });
        else if (name.includes(q)) contains.push({ s });
      });
      response(
        starts.concat(contains).slice(0, 10).map(({ s, aliasHit }) => ({
          // Aliaksella löytyneelle näytetään selitys, esim. "Tikkurila (TKL) – Vantaa"
          label: `${s.name} (${s.code})` + (aliasHit ? ` – ${capitalize(aliasHit)}` : ""),
          value: s.name,
          station: s
        }))
      );
    },
    
    select(event, ui) {
      if (this.id === "station-search") state.currentStation = ui.item.station;
      else state.destStation = ui.item.station;
      $(this).val(ui.item.value);
      if (state.currentStation) loadTrains();
      return false;
    }
  });
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}


function findStation(query) {
  const q = String(query).trim().toLowerCase();
  if (!q) return null;
  const byCode = (code) => state.stations.find((s) => s.code === code);
  return (
    (ALIASES[q] && byCode(ALIASES[q])) ||
    state.stations.find((s) => s.name.toLowerCase() === q || s.code.toLowerCase() === q) ||
    state.stations.find((s) => s.name.toLowerCase().startsWith(q)) ||
    state.stations.find((s) => s.name.toLowerCase().includes(q)) ||
    null
  );
}

function syncInputs() {
  $("#station-search").val(state.currentStation ? state.currentStation.name : "");
  $("#dest-search").val(state.destStation ? state.destStation.name : "");

  const hash = state.currentStation
    ? state.currentStation.code + (state.destStation ? "-" + state.destStation.code : "")
    : "";
  history.replaceState(null, "", hash ? "#" + hash : location.pathname);

  const routeMode = Boolean(state.destStation);
  $("#direction-field").toggleClass("is-disabled", routeMode).find("input").prop("disabled", routeMode);
}

/* =====================================================================
 *  2. Junien haku (Axios)
 * ===================================================================== */

function loadTrains(options) {
  syncInputs();
  if (state.destStation) return loadConnections(options);
  return loadStationTrains(options);
}

async function runSearch(statusText, silent, task) {
  if (!silent) showStatus(statusText, true);
  $("#search-btn").prop("disabled", true);
  try {
    await task();
    showStatus("");
  } catch (err) {
    showError("Junien haku epäonnistui: " + errorText(err));
  } finally {
    $("#search-btn").prop("disabled", false);
  }
}

/** Asemahaku: aseman lähtevät tai saapuvat junat. */
function loadStationTrains({ silent = false } = {}) {
  const station = state.currentStation;
  const direction = $("input[name='direction']:checked").val();
  const count = Number($("#count-select").val());
  const typeFilter = $("#type-select").val();
  const fetchCount = count * 2;

  return runSearch(`Haetaan junia asemalta ${station.name}…`, silent, async () => {
    // Axios muodostaa kyselyparametrit (?arrived_trains=0&...) params-oliosta
    const { data: trains } = await api.get(`/live-trains/station/${station.code}`, {
      params: {
        arrived_trains: 0,
        arriving_trains: direction === "ARRIVAL" ? fetchCount : 0,
        departed_trains: 0,
        departing_trains: direction === "DEPARTURE" ? fetchCount : 0,
        include_nonstopping: false
      }
    });

    const rows = trains
      .map((train) => toDisplayRow(train, station.code, direction))
      .filter(Boolean)
      .filter((r) => typeFilter === "all" || r.category === typeFilter)
      .sort((a, b) => a.scheduled - b.scheduled)
      .slice(0, count);

    const isDeparture = direction === "DEPARTURE";
    renderTrains(rows, silent, {
      title: `${isDeparture ? "Lähtevät" : "Saapuvat"} junat – ${station.name}`,
      card: (r) => createTrainCard(r, isDeparture)
    });
  });
}

function loadConnections({ silent = false } = {}) {
  const from = state.currentStation;
  const to = state.destStation;
  const count = Number($("#count-select").val());
  const typeFilter = $("#type-select").val();

  if (from.code === to.code) {
    showError("Lähtö- ja määränpääasema ovat samat. Valitse eri asemat.");
    return Promise.resolve();
  }

  return runSearch(`Haetaan junia ${from.name} → ${to.name}…`, silent, async () => {
    const { data: trains } = await api.get(`/live-trains/station/${from.code}/${to.code}`, {
      params: {
        startDate: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        limit: count * 2,
        include_nonstopping: false
      }
    });

    const rows = trains
      .map((train) => toConnectionRow(train, from.code, to.code))
      .filter(Boolean)
      .filter((r) => typeFilter === "all" || r.category === typeFilter)
      .sort((a, b) => a.scheduled - b.scheduled)
      .slice(0, count);

    renderTrains(rows, silent, {
      title: `${from.name} → ${to.name}`,
      card: createConnectionCard
    });
  });
}

/**
 * Poimii junasta valitun aseman aikataulurivin ja muodostaa siitä
 * yksinkertaisen olion näyttämistä varten. Palauttaa null, jos juna
 * ei sovi listaan (esim. tavarajuna tai jo lähtenyt).
 */
function toDisplayRow(train, stationCode, direction) {
  if (!isPassengerTrain(train)) return null;

  const rows = train.timeTableRows;
  const stop = rows.find((r) => r.stationShortCode === stationCode && r.type === direction && isStop(r));
  if (!stop || stop.actualTime) return null;

  return {
    ...baseInfo(train),
    scheduled: new Date(stop.scheduledTime),
    estimate: stop.liveEstimateTime ? new Date(stop.liveEstimateTime) : null,
    delay: stop.differenceInMinutes || 0,
    track: stop.commercialTrack || "–",
    cancelled: train.cancelled || stop.cancelled
  };
}

/**
 * Reittihaun rivi: lähtö "Mistä"-asemalta ja saapuminen "Minne"-asemalle.
 * Saapumisrivin pitää olla aikataulussa lähtörivin jälkeen (oikea ajosuunta).
 */
function toConnectionRow(train, fromCode, toCode) {
  if (!isPassengerTrain(train)) return null;

  const rows = train.timeTableRows;
  const depIndex = rows.findIndex((r) => r.stationShortCode === fromCode && r.type === "DEPARTURE" && isStop(r));
  if (depIndex === -1) return null;
  const dep = rows[depIndex];
  const arr = rows.slice(depIndex + 1).find((r) => r.stationShortCode === toCode && r.type === "ARRIVAL" && isStop(r));
  if (!arr || dep.actualTime) return null; // väärä suunta tai juna on jo lähtenyt

  const arrScheduled = new Date(arr.scheduledTime);
  const arrEstimate = arr.liveEstimateTime ? new Date(arr.liveEstimateTime) : null;

  return {
    ...baseInfo(train),
    scheduled: new Date(dep.scheduledTime),
    estimate: dep.liveEstimateTime ? new Date(dep.liveEstimateTime) : null,
    delay: dep.differenceInMinutes || 0,
    track: dep.commercialTrack || "–",
    arrScheduled,
    arrEstimate,
    arrDelay: arr.differenceInMinutes || 0,
    durationMin: Math.round((arrScheduled - new Date(dep.scheduledTime)) / 60000),
    cancelled: train.cancelled || dep.cancelled || arr.cancelled
  };
}

/** Vain henkilöjunat (lähi- ja kaukojunat), ei tavarajunia. */
function isPassengerTrain(train) {
  return train.trainCategory === "Commuter" || train.trainCategory === "Long-distance";
}

/** Aikataulurivi, jolla juna pysähtyy matkustajia varten. */
function isStop(row) {
  return row.trainStopping && row.commercialStop;
}

/** Junan perustiedot, jotka ovat samat molemmissa hakutavoissa. */
function baseInfo(train) {
  const rows = train.timeTableRows;
  return {
    trainNumber: train.trainNumber,
    departureDate: train.departureDate,
    category: train.trainCategory,
    // Lähijunille linjatunnus (esim. "R"), muille tyyppi + numero (esim. "IC 27")
    label: train.commuterLineID || `${train.trainType} ${train.trainNumber}`,
    fullName: `${train.trainType} ${train.trainNumber}`,
    origin: stationName(rows[0].stationShortCode),
    destination: stationName(rows[rows.length - 1].stationShortCode)
  };
}

function stationName(code) {
  return state.stationInfo[code] ? state.stationInfo[code].name : code;
}

function formatTime(date) {
  return date.toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

/* =====================================================================
 *  3. Tulosten näyttäminen (jQuery + efektit)
 * ===================================================================== */

/**
 * Piirtää junalistan. options.card on funktio, joka tekee yhden kortin
 * (eri korttityyppi asemahaulle ja reittihaulle).
 */
function renderTrains(rows, silent, options) {
  const $list = $("#train-list").empty();

  $("#results-title").text(options.title);
  $("#results-meta").text(
    `Päivitetty klo ${formatTime(new Date())} · ${rows.length} junaa · klikkaa junaa nähdäksesi reitin kartalla`
  );

  // Tulosalue liukuu esiin ensimmäisellä haulla
  $("#results").slideDown(300);

  if (rows.length === 0) {
    const text = state.destStation
      ? "Asemien välillä ei löytynyt suoria junia seuraavan vuorokauden aikana. Kokeile toista asemaa (vaihdollisia yhteyksiä ei haeta)."
      : "Ei tulevia junia valituilla hakuehdoilla.";
    $("<li>", { class: "empty", text }).hide().appendTo($list).fadeIn(300);
    return;
  }

  $.each(rows, (i, r) => {
    const $card = options.card(r).appendTo($list);
    // Kortit ilmestyvät porrastetusti yksi kerrallaan (ei automaattisessa päivityksessä)
    if (!silent) $card.hide().delay(i * 40).fadeIn(250);
  });
}

function cardBase(r) {
  const $li = $("<li>", {
    class: "train-card",
    tabindex: 0,
    "data-number": r.trainNumber,
    "data-date": r.departureDate
  });
  if (r.cancelled) $li.addClass("is-cancelled");
  else if (r.delay > 0) $li.addClass("is-late");

  const $badge = $("<div>", { class: "badge-col" }).append(
    $("<span>", { class: "badge" + (r.category === "Long-distance" ? " long" : ""), text: r.label })
  );
  return { $li, $time: timeBlock(r.scheduled, r.estimate, r.delay, r.cancelled), $badge };
}

function timeBlock(scheduled, estimate, delay, cancelled) {
  const $time = $("<div>", { class: "time" });
  if (delay > 0 && estimate && !cancelled) {
    $time.text(formatTime(estimate)).append($("<span>", { class: "old", text: formatTime(scheduled) }));
  } else {
    $time.text(formatTime(scheduled));
  }
  return $time;
}

function rightBlock(r) {
  let stateClass = "ontime";
  let stateText = "Ajallaan";
  if (r.cancelled) {
    stateClass = "cancel";
    stateText = "Peruttu";
  } else if (r.delay > 0) {
    stateClass = "late";
    stateText = `+${r.delay} min`;
  }
  return $("<div>", { class: "right" }).append(
    $("<div>", { class: "track", text: "Raide" }).append($("<strong>", { text: r.track })),
    $("<div>", { class: `state ${stateClass}`, text: stateText })
  );
}

function createTrainCard(r, isDeparture) {
  const { $li, $time, $badge } = cardBase(r);
  const $info = $("<div>").append(
    $("<div>", { class: "destination", text: isDeparture ? r.destination : `Saapuu asemalta ${r.origin}` }),
    $("<div>", { class: "sub", text: `${r.fullName} · ${r.origin} → ${r.destination}` })
  );
  return $li.append($time, $badge, $info, rightBlock(r));
}

/** Reittihaun kortti: lähtöaika, saapumisaika määränpäähän ja matkan kesto. */
function createConnectionCard(r) {
  const { $li, $time, $badge } = cardBase(r);

  const arrTime = r.arrDelay > 0 && r.arrEstimate && !r.cancelled ? r.arrEstimate : r.arrScheduled;
  const $arrive = $("<div>", { class: "destination" }).append(
    document.createTextNode(`Perillä ${state.destStation.name} klo `),
    $("<span>", { class: r.arrDelay > 0 ? "late-text" : "", text: formatTime(arrTime) })
  );
  if (r.arrDelay > 0 && !r.cancelled) {
    $arrive.append($("<span>", { class: "sub", text: ` (aikataulu ${formatTime(r.arrScheduled)})` }));
  }

  const $info = $("<div>").append(
    $arrive,
    $("<div>", { class: "sub", text: `Kesto ${formatDuration(r.durationMin)} · ${r.fullName} · ${r.origin} → ${r.destination}` })
  );
  return $li.append($time, $badge, $info, rightBlock(r));
}

/* =====================================================================
 *  4. Junan reittinäkymä: aikajana + Leaflet-kartta
 * ===================================================================== */

/** Onko asema käyttäjän valitsema lähtö- tai määränpääasema (korostetaan). */
function isSelectedStation(code) {
  return (
    (state.currentStation && state.currentStation.code === code) ||
    (state.destStation && state.destStation.code === code)
  );
}

/** Luo Leaflet-kartan ensimmäisellä kerralla. */
function ensureMap() {
  if (state.map) return;
  state.map = L.map("map", { scrollWheelZoom: false }).setView([62.5, 25.5], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(state.map);
  state.routeLayer = L.layerGroup().addTo(state.map);
}

/** Hakee junan reitin ja näyttää sen aikajanana sekä kartalla. */
async function openTrainRoute(trainNumber, departureDate) {
  $("#modal-title").text(`Juna ${trainNumber}`);
  $("#modal-meta").html('<span class="spinner"></span>Ladataan reittiä…');
  $("#route-list").empty();
  $("#train-live").hide();

  $("#modal").fadeIn(200, () => {
    ensureMap();
    state.map.invalidateSize();
  });

  try {
    const { data } = await api.get(`/trains/${departureDate}/${trainNumber}`);
    const train = data[0];
    if (!train) throw new Error("Junaa ei löytynyt");

    $("#modal-title").text(
      train.commuterLineID
        ? `${train.commuterLineID}-juna (${train.trainType} ${train.trainNumber})`
        : `${train.trainType} ${train.trainNumber}`
    );

    const stops = [];
    $.each(train.timeTableRows, (_, row) => {
      if (!isStop(row)) return;
      const prev = stops[stops.length - 1];
      if (prev && prev.code === row.stationShortCode) prev.row = row;
      else stops.push({ code: row.stationShortCode, row });
    });

    const first = stops[0];
    const last = stops[stops.length - 1];
    $("#modal-meta").text(`${stationName(first.code)} → ${stationName(last.code)} · ${stops.length} pysähdystä`);

    const nextIndex = stops.findIndex((s) => !s.row.actualTime);
    renderRouteList(stops, nextIndex, train.runningCurrently);
    drawRouteOnMap(stops);

    clearInterval(state.locationTimer);
    if (train.runningCurrently) {
      updateTrainLocation(trainNumber, departureDate);
      state.locationTimer = setInterval(
        () => updateTrainLocation(trainNumber, departureDate),
        LOCATION_INTERVAL_MS
      );
    }
  } catch (err) {
    $("#modal-meta").text("Reitin lataus epäonnistui: " + errorText(err));
  }
}

/** Piirtää reitin aikajanan (pysähdykset listana). */
function renderRouteList(stops, nextIndex, running) {
  const $list = $("#route-list").empty();
  $.each(stops, (i, s) => {
    const t = s.row.actualTime || s.row.liveEstimateTime || s.row.scheduledTime;
    const diff = s.row.differenceInMinutes;
    const $li = $("<li>").append(
      $("<span>", { text: stationName(s.code) }),
      $("<span>", { class: "rtime", text: formatTime(new Date(t)) + (diff > 0 ? ` (+${diff})` : "") })
    );
    if (s.row.actualTime) $li.addClass("passed");
    if ((i === nextIndex && running) || isSelectedStation(s.code)) $li.addClass("current");
    $list.append($li);
  });
}

function drawRouteOnMap(stops) {
  ensureMap();
  state.routeLayer.clearLayers();
  if (state.trainMarker) {
    state.map.removeLayer(state.trainMarker);
    state.trainMarker = null;
  }

  const points = [];
  let lastPassed = -1; // viimeisen ohitetun aseman indeksi points-taulukossa
  $.each(stops, (i, s) => {
    const info = state.stationInfo[s.code];
    if (!info || info.lat == null) return;
    const latlng = [info.lat, info.lon];
    points.push(latlng);
    if (s.row.actualTime) lastPassed = points.length - 1;

    const selected = isSelectedStation(s.code);
    const passed = Boolean(s.row.actualTime);
    const t = s.row.actualTime || s.row.liveEstimateTime || s.row.scheduledTime;

    L.circleMarker(latlng, {
      radius: selected ? 8 : 5,
      color: selected ? "#b45309" : "#0b6b3a",
      weight: 2,
      fillColor: selected ? "#ffd400" : passed ? "#0b6b3a" : "#ffffff",
      fillOpacity: 1
    })
      .bindTooltip(`${info.name} ${formatTime(new Date(t))}`, { permanent: selected, direction: "top" })
      .addTo(state.routeLayer);
  });

  if (points.length > 1) {
    if (lastPassed > 0) {
      L.polyline(points.slice(0, lastPassed + 1), { color: "#0b6b3a", weight: 4 }).addTo(state.routeLayer);
    }
    if (lastPassed < points.length - 1) {
      L.polyline(points.slice(Math.max(lastPassed, 0)), { color: "#0b6b3a", weight: 3, dashArray: "6 6", opacity: 0.6 })
        .addTo(state.routeLayer);
    }
    setTimeout(() => {
      state.map.invalidateSize();
      state.map.fitBounds(points, { padding: [30, 30] });
    }, 220);
  }
}

/** Hakee junan viimeisimmän GPS-sijainnin ja siirtää junamerkin kartalla. */
async function updateTrainLocation(trainNumber, departureDate) {
  try {
    const { data } = await api.get(`/train-locations/latest/${trainNumber}`);
    const loc = data.find((d) => d.departureDate === departureDate) || data[0];
    if (!loc) return;

    // GeoJSON-koordinaatit ovat järjestyksessä [pituus, leveys], Leaflet haluaa [leveys, pituus]
    const [lon, lat] = loc.location.coordinates;
    const icon = L.divIcon({ className: "train-icon", html: "🚆", iconSize: [28, 28], iconAnchor: [14, 14] });

    if (state.trainMarker) state.trainMarker.setLatLng([lat, lon]);
    else state.trainMarker = L.marker([lat, lon], { icon, zIndexOffset: 1000 }).addTo(state.map);

    state.trainMarker.bindTooltip(`Nopeus ${loc.speed} km/h`);
    $("#train-live")
      .text(`📍 Junan sijainti päivitetty klo ${formatTime(new Date(loc.timestamp))} · nopeus ${loc.speed} km/h`)
      .fadeIn(200);
  } catch (err) {
    // Sijaintia ei ole aina saatavilla (esim. junalla ei GPS-dataa) – reitti näkyy silti
    console.warn("Sijainnin haku epäonnistui:", errorText(err));
  }
}

function closeModal() {
  clearInterval(state.locationTimer);
  $("#modal").fadeOut(200);
}

/* =====================================================================
 *  5. Tila-ilmoitukset ja automaattinen päivitys
 * ===================================================================== */

function showStatus(message, loading = false) {
  const $status = $("#status").removeClass("error").empty();
  if (loading) $status.append($("<span>", { class: "spinner" }));
  $status.append(document.createTextNode(message));
}

function showError(message) {
  // Virheilmoitus "ravistaa" huomiota herättävästi (jQuery animate)
  $("#status")
    .addClass("error")
    .text(message)
    .animate({ marginLeft: "-8px" }, 60)
    .animate({ marginLeft: "8px" }, 60)
    .animate({ marginLeft: "-4px" }, 60)
    .animate({ marginLeft: "0px" }, 60);
}

/** Muodostaa luettavan virheviestin Axiosin virheoliosta. */
function errorText(err) {
  if (err.response) return `palvelin vastasi virheellä ${err.response.status}`;
  if (err.code === "ECONNABORTED") return "palvelin ei vastannut ajoissa";
  return err.message;
}

function updateAutoRefresh() {
  clearInterval(state.refreshTimer);
  if ($("#auto-refresh").is(":checked")) {
    state.refreshTimer = setInterval(() => {
      if (state.currentStation) loadTrains({ silent: true });
    }, REFRESH_INTERVAL_MS);
  }
}

/* =====================================================================
 *  6. Tapahtumankäsittelijät (jQuery .on)
 * ===================================================================== */

function addEventHandlers() {
  // Lomakkeen lähetys: luetaan molemmat kentät ja haetaan
  $("#search-form").on("submit", (e) => {
    e.preventDefault();
    $(".ui-autocomplete-input").autocomplete("close");

    const fromText = $("#station-search").val();
    const toText = $("#dest-search").val().trim();
    const from = findStation(fromText);
    const to = toText ? findStation(toText) : null;

    if (!from) {
      showError(fromText.trim() ? `Asemaa "${fromText}" ei löytynyt. Kokeile toista hakusanaa.` : "Kirjoita lähtöasema.");
      return;
    }
    if (toText && !to) {
      showError(`Asemaa "${toText}" ei löytynyt. Kokeile toista hakusanaa.`);
      return;
    }
    state.currentStation = from;
    state.destStation = to;
    loadTrains();
  });

  // Jos "Minne"-kenttä tyhjennetään, palataan asemahakuun
  $("#dest-search").on("input", function () {
    if (!$(this).val().trim() && state.destStation) {
      state.destStation = null;
      if (state.currentStation) loadTrains();
    }
  });

  // ⇄-nappi vaihtaa lähtö- ja määränpääaseman keskenään
  $("#swap-btn").on("click", function () {
    const fromText = $("#station-search").val();
    $("#station-search").val($("#dest-search").val());
    $("#dest-search").val(fromText);
    // Pieni pyörähdysefekti napille (jQuery animate + step)
    $(this).animate({ deg: 180 }, {
      duration: 250,
      step: (now) => $(this).css("transform", `rotate(${now}deg)`),
      complete: () => $(this).css({ deg: 0, transform: "" })
    });
    if ($("#station-search").val().trim()) $("#search-form").trigger("submit");
  });

  // Suunnan, määrän tai junatyypin vaihto päivittää listan
  $("input[name='direction'], #count-select, #type-select").on("change", () => {
    if (state.currentStation) loadTrains();
  });

  $("#auto-refresh").on("change", updateAutoRefresh);

  // Tapahtumadelegointi: yksi käsittelijä listalle, toimii myös myöhemmin lisätyille korteille
  $("#train-list").on("click", ".train-card", function () {
    openTrainRoute($(this).data("number"), $(this).data("date"));
  });
  $("#train-list").on("keydown", ".train-card", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openTrainRoute($(this).data("number"), $(this).data("date"));
    }
  });

  $("#modal").on("click", "[data-close]", closeModal);
  $(document).on("keydown", (e) => {
    if (e.key === "Escape" && $("#modal").is(":visible")) closeModal();
  });
}

/* =====================================================================
 *  Käynnistys: jQueryn ready-funktio
 * ===================================================================== */
$(() => {
  addEventHandlers();
  updateAutoRefresh();
  loadStations();
});