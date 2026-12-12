const URL_POSICIONES_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSMj2qYcX0uPCq48laKeZC9hj8nt9GyyxssjUCSYGQPsOP3eXz1tZPlwDpZfh8nLiGW3uQ4YiXtyli1/pub?output=csv";

// Configuración por división: tbody donde se pinta, carpeta de logos y cuántos puestos llevan color de podio
const CONFIG_DIVISIONES = {
  "Super Grupo": { tbodyId: "tbody-super", carpeta: "11va Temp/1raDiv/", podioMax: 2 },
  "1ra Div":     { tbodyId: "tbody-1ra",   carpeta: "11va Temp/1raDiv/", podioMax: 3 },
  "2da Div":     { tbodyId: "tbody-2da",   carpeta: "11va Temp/2daDiv/", podioMax: 3 },
  "3ra Div":     { tbodyId: "tbody-3ra",   carpeta: "11va Temp/3raDiv/", podioMax: 3 }
};

const COLORES_PODIO = {
  1: "rgba(255, 215, 0, 0.8)",   // Oro
  2: "rgba(192, 192, 192, 0.8)", // Plata
  3: "rgba(205, 127, 50, 0.8)"   // Bronce
};

function formatearDiff(valor) {
  if (!valor) return "?";
  const num = Number(valor);
  if (!Number.isNaN(num) && num > 0 && !valor.startsWith("+")) {
    return `+${valor}`;
  }
  return valor;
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

async function cargarPosiciones() {
  try {
    const respuesta = await fetch(URL_POSICIONES_CSV);
    const texto = await respuesta.text();
    const filas = texto.trim().split(/\r?\n/);

    // Agrupamos los renglones por división
    const grupos = {
      "Super Grupo": [],
      "1ra Div": [],
      "2da Div": [],
      "3ra Div": []
    };

    for (let i = 1; i < filas.length; i++) {
      const celdas = filas[i].split(",").map(c => c.trim());
      const [division, jugador, imagen, played, winrate, ptsDiff, pts] = celdas;

      if (!division || !grupos[division] || !jugador) continue;

      grupos[division].push({
        jugador,
        imagen: imagen || "",
        played: played || "",
        winrate: winrate || "",
        ptsDiff: ptsDiff || "",
        pts: pts || ""
      });
    }

    // Pintamos cada tabla
    for (const [nombreDiv, config] of Object.entries(CONFIG_DIVISIONES)) {
      const tbody = document.getElementById(config.tbodyId);
      if (!tbody) continue;

      const equipos = grupos[nombreDiv];
      const tieneEstadisticas = equipos.some(e => e.winrate !== "" || e.pts !== "");

      // Si la división ya tiene datos cargados, ordena por Winrate -> Pts Diff -> Pts
      if (tieneEstadisticas) {
        equipos.sort((a, b) => {
          const aConDatos = a.winrate !== "" || a.pts !== "" ? 1 : 0;
          const bConDatos = b.winrate !== "" || b.pts !== "" ? 1 : 0;
          if (bConDatos !== aConDatos) return bConDatos - aConDatos;

          const wrDiff = (Number(b.winrate) || 0) - (Number(a.winrate) || 0);
          if (wrDiff !== 0) return wrDiff;

          const pdDiff = (Number(b.ptsDiff) || 0) - (Number(a.ptsDiff) || 0);
          if (pdDiff !== 0) return pdDiff;

          return (Number(b.pts) || 0) - (Number(a.pts) || 0);
        });
      }

      tbody.innerHTML = "";

      equipos.forEach((eq, index) => {
        const pos = index + 1;
        const tr = document.createElement("tr");

        // 1. Posición con color de podio automático
        const thPos = document.createElement("th");
        thPos.textContent = pos;
        if (pos <= config.podioMax && COLORES_PODIO[pos]) {
          thPos.style.backgroundColor = COLORES_PODIO[pos];
        }
        tr.appendChild(thPos);

        // 2. Logo del equipo + evento click para el modal de zoom
        const thLogo = document.createElement("th");
        thLogo.className = "logo-equipo";
        const img = document.createElement("img");
        img.className = "imagen-zoom";
        img.alt = eq.jugador;

        if (eq.imagen) {
          const rutaCompleta = `${config.carpeta}${eq.imagen}`;
          img.src = rutaCompleta;
          img.addEventListener("click", () => abrirModalImagen(rutaCompleta, eq.jugador));
        } else {
          img.src = "";
        }

        thLogo.appendChild(img);
        tr.appendChild(thLogo);

        // 3. Played, Winrate, Pts Diff y Pts
        const valores = [
          eq.played || "?",
          eq.winrate || "?",
          formatearDiff(eq.ptsDiff),
          eq.pts || "?"
        ];

        for (const val of valores) {
          const th = document.createElement("th");
          th.textContent = val;
          tr.appendChild(th);
        }

        tbody.appendChild(tr);
      });
    }
  } catch (error) {
    console.error("Error al cargar posiciones:", error);
    for (const config of Object.values(CONFIG_DIVISIONES)) {
      const tbody = document.getElementById(config.tbodyId);
      if (tbody) {
        tbody.innerHTML = '<tr><th colspan="6">No se pudieron cargar las posiciones.</th></tr>';
      }
    }
  }
}

cargarPosiciones();