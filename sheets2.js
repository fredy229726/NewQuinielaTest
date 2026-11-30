// ⚠️ Pega aquí el mismo ID de tu Sheet que ya tenías funcionando
const SHEET_ID = '1rjxTkDtMvTQGPLsTVCjXwylJr1t83M4LMNk3kWiCQEI';
const HOJAS_GRUPOS = ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D'];
const COLUMNAS_POR_FILA = 5;

const modal = document.getElementById('modal-stats');
const btnCerrar = document.getElementById('cerrar-modal');
const titulo = document.getElementById('titulo-jugador');
const contenedorTablas = document.getElementById('contenido-tablas');

let cacheDatos = null;

function limpiarClave(texto) {
  return (texto || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function parsearCSV(texto) {
  const filas = [];
  let fila = [];
  let celda = '';
  let enComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const sig = texto[i + 1];

    if (enComillas) {
      if (c === '"' && sig === '"') {
        celda += '"';
        i++;
      } else if (c === '"') {
        enComillas = false;
      } else {
        celda += c;
      }
    } else {
      if (c === '"') {
        enComillas = true;
      } else if (c === ',') {
        fila.push(celda);
        celda = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && sig === '\n') i++;
        fila.push(celda);
        filas.push(fila);
        fila = [];
        celda = '';
      } else {
        celda += c;
      }
    }
  }
  if (celda || fila.length) {
    fila.push(celda);
    filas.push(fila);
  }
  return filas;
}

async function descargarHoja(nombreHoja) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(nombreHoja)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo leer la hoja ${nombreHoja}`);
  return parsearCSV(await res.text());
}

async function obtenerDatosSheet() {
  if (cacheDatos) return cacheDatos;

  const [filasPokedex, ...tablasGrupos] = await Promise.all([
    descargarHoja('Pokedex'),
    ...HOJAS_GRUPOS.map(descargarHoja)
  ]);

  const pokedex = new Map();
  for (let i = 1; i < filasPokedex.length; i++) {
    const row = filasPokedex[i];
    const nombre = (row[1] || '').trim();   // Col B
    const showdown = (row[6] || '').trim(); // Col G
    const icon = (row[8] || '').trim();     // Col I
    if (!nombre) continue;

    const info = {
      nombre,
      showdown: showdown || limpiarClave(nombre),
      icon
    };
    pokedex.set(limpiarClave(nombre), info);
    if (showdown) pokedex.set(limpiarClave(showdown), info);
  }

  cacheDatos = { pokedex, tablasGrupos };
  return cacheDatos;
}

function extraerPicksEnRango(tabla, filaInicio, colInicio, colFin, pokedex) {
  const picks = [];
  const vistos = new Set();
  let filasSinPoke = 0;

  for (let r = filaInicio + 1; r < Math.min(tabla.length, filaInicio + 24); r++) {
    let encontroEnFila = false;
    for (let c = colInicio; c <= colFin; c++) {
      const clave = limpiarClave(tabla[r]?.[c]);
      if (clave && pokedex.has(clave)) {
        const poke = pokedex.get(clave);
        if (!vistos.has(poke.nombre)) {
          vistos.add(poke.nombre);
          picks.push(poke);
        }
        encontroEnFila = true;
      }
    }

    if (encontroEnFila) {
      filasSinPoke = 0;
    } else if (picks.length > 0) {
      filasSinPoke++;
      if (filasSinPoke >= 2) break;
    }
  }
  return picks;
}

function buscarPicksEquipo(nombreBuscado, { pokedex, tablasGrupos }) {
  const objetivo = limpiarClave(nombreBuscado);

  for (const tabla of tablasGrupos) {
    for (let r = 0; r < tabla.length; r++) {
      for (let c = 0; c < tabla[r].length; c++) {
        const claveCelda = limpiarClave(tabla[r][c]);
        if (!claveCelda) continue;

        const coincide =
          claveCelda === objetivo ||
          (objetivo.length >= 4 && claveCelda.includes(objetivo));

        if (!coincide) continue;

        let colFin = Math.min(c + 5, tabla[r].length - 1);
        for (let k = c + 1; k <= colFin; k++) {
          if (limpiarClave(tabla[r][k])) {
            colFin = k - 1;
            break;
          }
        }

        let picks = extraerPicksEnRango(tabla, r, c, colFin, pokedex);
        if (picks.length === 0 && c > 0) {
          picks = extraerPicksEnRango(tabla, r, c - 1, colFin, pokedex);
        }
        if (picks.length >= 3) return picks;
      }
    }
  }
  return [];
}

// 👇 Aquí quedó agregado el onerror con doble respaldo automático
function construirTablaHTML(picks) {
  let filas = '';
  for (let i = 0; i < picks.length; i += COLUMNAS_POR_FILA) {
    const bloque = picks.slice(i, i + COLUMNAS_POR_FILA);
    const celdas = bloque
      .map((p) => {
        const idShowdown = (p.showdown || p.nombre)
          .toLowerCase()
          .trim()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9-]/g, '');

        const respaldo1 = `https://play.pokemonshowdown.com/sprites/gen5/${idShowdown}.png`;
        const respaldo2 = `https://play.pokemonshowdown.com/sprites/dex/${idShowdown}.png`;
        const src = p.icon || respaldo1;

        return `<td class="pokemon">
          <img
            src="${src}"
            alt="${p.nombre}"
            title="${p.nombre}"
            class="imagen-zoom"
            data-respaldo1="${respaldo1}"
            data-respaldo2="${respaldo2}"
            onerror="if (!this.dataset.intento) { this.dataset.intento = '1'; this.src = this.dataset.respaldo1; } else if (this.dataset.intento === '1') { this.dataset.intento = '2'; this.src = this.dataset.respaldo2; } else { this.onerror = null; }"
          >
        </td>`;
      })
      .join('');
    filas += `<tr>${celdas}</tr>`;
  }

  return `
    <h4>Tabla de Picks</h4><br>
    <table class="tables">
      <thead>
        <tr><th colspan="${COLUMNAS_POR_FILA}">Picks (${picks.length})</th></tr>
      </thead>
      <tbody class="logo-equipo">${filas}</tbody>
    </table>
  `;
}

document.querySelectorAll('.btn-stats').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const nombre = btn.dataset.nombre || btn.dataset.jugador;
    titulo.textContent = `Historial de ${nombre}`;
    contenedorTablas.innerHTML = '<p>Consultando Sheet...</p>';
    modal.showModal();

    try {
      const datos = await obtenerDatosSheet();
      const picks = buscarPicksEquipo(nombre, datos);
      if (picks.length === 0) {
        contenedorTablas.innerHTML = '<p>No se encontraron picks para este equipo en el Sheet.</p>';
        return;
      }
      contenedorTablas.innerHTML = construirTablaHTML(picks);
    } catch (error) {
      console.error(error);
      contenedorTablas.innerHTML = '<p>Error al leer el Sheet (revisa que sea público en modo lectura).</p>';
    }
  });
});

btnCerrar.addEventListener('click', () => modal.close());
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.close();
});