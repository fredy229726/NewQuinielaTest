const URL_RESULTADOS_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTqpraWsUrHTKgwPbOqxSkr5ucLv3dO3Z5ol278C98MzmDDGeFOWov2CIgx8ROXOFsS_NqzRscVOUFt/pub?gid=0&single=true&output=csv";

const CONFIG_DIVISIONES = {
  "Super Grupo": { titulo: "Resultados - Super Grupo", carpeta: "11va Temp/1raDiv/" },
  "1ra Div":     { titulo: "Resultados - 1ra División", carpeta: "11va Temp/1raDiv/" },
  "2da Div":     { titulo: "Resultados - 2da División", carpeta: "11va Temp/2daDiv/" },
  "3ra Div":     { titulo: "Resultados - 3ra División", carpeta: "11va Temp/3raDiv/" }
};

const ORDEN_DIVISIONES = ["Super Grupo", "1ra Div", "2da Div", "3ra Div"];

function parsearFilaCSV(linea) {
  const resultado = [];
  let actual = "";
  let dentroComillas = false;

  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') {
      if (dentroComillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        dentroComillas = !dentroComillas;
      }
    } else if (ch === "," && !dentroComillas) {
      resultado.push(actual.trim());
      actual = "";
    } else {
      actual += ch;
    }
  }
  resultado.push(actual.trim());
  return resultado;
}

function abrirModalImagen(src, alt) {
  const modal = document.getElementById("miModal");
  const imgModal = document.getElementById("imgModal");
  if (modal && imgModal && src) {
    modal.style.display = "flex";
    imgModal.src = src;
    imgModal.alt = alt || "";
  }
}

function crearCeldaLogo(carpeta, imagen, jugador) {
  const th = document.createElement("th");
  th.rowSpan = 3;
  th.className = "logo-equipo";

  const img = document.createElement("img");
  img.className = "imagen-zoom";
  img.alt = jugador || "";

  if (imagen) {
    const ruta = `${carpeta}${imagen}`;
    img.src = ruta;
    img.addEventListener("click", () => abrirModalImagen(ruta, jugador));
  } else {
    img.src = "";
  }

  th.appendChild(img);
  return th;
}

function crearCeldaReplay(url, numero) {
  const th = document.createElement("th");
  if (url && url.startsWith("http")) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = `Replay${numero}`;
    th.appendChild(a);
  } else {
    th.textContent = "—";
  }
  return th;
}

async function cargarResultados() {
  const contenedor = document.getElementById("contenedor-resultados");
  const tituloJornada = document.getElementById("titulo-jornada");

  try {
    const respuesta = await fetch(URL_RESULTADOS_CSV);
    const texto = await respuesta.text();
    const filas = texto.trim().split(/\r?\n/);

    const porDivision = {};
    let jornadaDetectada = "";

    for (let i = 1; i < filas.length; i++) {
      const celdas = parsearFilaCSV(filas[i]);
      const [
        jornada, division, jugador1, imagen1, score1,
        score2, imagen2, jugador2, replay1, replay2, replay3
      ] = celdas;

      if (!jugador1 && !jugador2) continue;
      if (!jornadaDetectada && jornada) jornadaDetectada = jornada;

      const claveDiv = division || "Super Grupo";
      if (!porDivision[claveDiv]) porDivision[claveDiv] = [];

      porDivision[claveDiv].push({
        jugador1: jugador1 || "",
        imagen1: imagen1 || "",
        score1: score1 !== undefined && score1 !== "" ? score1 : "?",
        score2: score2 !== undefined && score2 !== "" ? score2 : "?",
        imagen2: imagen2 || "",
        jugador2: jugador2 || "",
        replays: [replay1 || "", replay2 || "", replay3 || ""]
      });
    }

    if (jornadaDetectada && tituloJornada) {
      tituloJornada.textContent = jornadaDetectada;
    }

    contenedor.innerHTML = "";

    const divisionesPresentes = [
      ...ORDEN_DIVISIONES.filter(d => porDivision[d] && porDivision[d].length > 0),
      ...Object.keys(porDivision).filter(d => !ORDEN_DIVISIONES.includes(d))
    ];

    if (divisionesPresentes.length === 0) {
      contenedor.innerHTML = "<p>Aún no hay resultados registrados para esta jornada.</p>";
      return;
    }

    for (const nombreDiv of divisionesPresentes) {
      const config = CONFIG_DIVISIONES[nombreDiv] || {
        titulo: `Resultados - ${nombreDiv}`,
        carpeta: "11va Temp/1raDiv/"
      };

      const tabla = document.createElement("table");

      const thead = document.createElement("thead");
      thead.innerHTML = `
        <tr>
          <th colspan="5" style="background-color: green;">${config.titulo}</th>
        </tr>
      `;
      tabla.appendChild(thead);

      const tbody = document.createElement("tbody");

      for (const combate of porDivision[nombreDiv]) {
        // Fila 1 del combate: Logo 1 | Score 1 | Replay 1 | Score 2 | Logo 2
        const tr1 = document.createElement("tr");
        tr1.appendChild(crearCeldaLogo(config.carpeta, combate.imagen1, combate.jugador1));

        const thScore1 = document.createElement("th");
        thScore1.rowSpan = 3;
        thScore1.textContent = combate.score1;
        tr1.appendChild(thScore1);

        tr1.appendChild(crearCeldaReplay(combate.replays[0], 1));

        const thScore2 = document.createElement("th");
        thScore2.rowSpan = 3;
        thScore2.textContent = combate.score2;
        tr1.appendChild(thScore2);

        tr1.appendChild(crearCeldaLogo(config.carpeta, combate.imagen2, combate.jugador2));
        tbody.appendChild(tr1);

        // Fila 2 del combate: Replay 2
        const tr2 = document.createElement("tr");
        tr2.appendChild(crearCeldaReplay(combate.replays[1], 2));
        tbody.appendChild(tr2);

        // Fila 3 del combate: Replay 3
        const tr3 = document.createElement("tr");
        tr3.appendChild(crearCeldaReplay(combate.replays[2], 3));
        tbody.appendChild(tr3);
      }

      tabla.appendChild(tbody);
      contenedor.appendChild(tabla);
      contenedor.appendChild(document.createElement("br"));
    }
  } catch (error) {
    console.error("Error al cargar resultados:", error);
    contenedor.innerHTML = "<p>No se pudieron cargar los resultados.</p>";
  }
}

cargarResultados();