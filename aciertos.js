const URL_SHEET_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSh6VYjHoxxj1S6H0b0qN7rMRC00FI1SEOH1V55MURw8tTCZfV9mYtk4Q36HtFUyCww8w0TAYIy-Cgy/pub?gid=0&single=true&output=csv";

function actualizarEncabezados(tbody, encabezados) {
  const tabla = tbody.closest("table");
  const thead = tabla ? tabla.querySelector("thead") : null;
  if (!thead) return;

  const filasHead = thead.querySelectorAll("tr");
  if (filasHead.length === 0) return;

  // Si hay una fila de título arriba (con colspan), la ajusta al nuevo total de columnas
  for (let i = 0; i < filasHead.length - 1; i++) {
    const thTitulo = filasHead[i].querySelector("th[colspan], td[colspan]");
    if (thTitulo) thTitulo.colSpan = encabezados.length;
  }

  // Reconstruye la fila de nombres de columnas conservando el estilo inline si tenía
  const filaCols = filasHead[filasHead.length - 1];
  const thEjemplo = filaCols.querySelector("th");
  const estiloPrevio = thEjemplo ? thEjemplo.getAttribute("style") : null;

  filaCols.innerHTML = "";
  for (const titulo of encabezados) {
    const th = document.createElement("th");
    if (estiloPrevio) th.setAttribute("style", estiloPrevio);
    th.textContent = titulo;
    filaCols.appendChild(th);
  }
}

async function cargarAciertos() {
  const tbody = document.getElementById("cuerpo-tabla");

  try {
    const respuesta = await fetch(URL_SHEET_CSV);
    const texto = await respuesta.text();

    const filas = texto.trim().split(/\r?\n/);
    if (filas.length === 0) return;

    // 1. Leemos los encabezados reales desde la fila 1 del CSV
    const encabezados = filas[0].split(",").map(c => c.trim());
    while (encabezados.length > 0 && encabezados[encabezados.length - 1] === "") {
      encabezados.pop();
    }

    const totalColumnas = encabezados.length;
    const indiceTotal = totalColumnas - 1;

    actualizarEncabezados(tbody, encabezados);

    // 2. Guardamos todos los jugadores válidos
    const jugadores = [];
    for (let i = 1; i < filas.length; i++) {
      const celdas = filas[i].split(",");
      if (!celdas[0] || celdas[0].trim() === "") continue;
      jugadores.push(celdas);
    }

    // 3. Ordenamos de mayor a menor por la última columna (Total) y desempate A-Z
    jugadores.sort((a, b) => {
      const totalA = Number(a[indiceTotal]) || 0;
      const totalB = Number(b[indiceTotal]) || 0;
      if (totalB !== totalA) {
        return totalB - totalA;
      }
      return a[0].trim().localeCompare(b[0].trim());
    });

    // 4. Pintamos todas las columnas dinámicamente
    tbody.innerHTML = "";
    for (const celdas of jugadores) {
      const tr = document.createElement("tr");

      for (let j = 0; j < totalColumnas; j++) {
        const th = document.createElement("th");
        const valor = celdas[j] ? celdas[j].trim() : "";
        th.textContent = valor === "" ? "?" : valor;
        tr.appendChild(th);
      }

      tbody.appendChild(tr);
    }
  } catch (error) {
    console.error("Error al leer Google Sheets:", error);
    tbody.innerHTML = '<tr><th colspan="19">No se pudieron cargar los resultados.</th></tr>';
  }
}

cargarAciertos();