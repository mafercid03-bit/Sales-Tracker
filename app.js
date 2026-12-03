const STORAGE_KEY = "sales_tracker_nature_v5";

function crearCentro(i) {
  return {
    id: `cv-${i + 1}`,
    nombre: `Centro ${i + 1}`,
    ventaSemanal: 0,
    ventaMensual: 0,
    presupuestoSemanal: 0,
    presupuestoMensual: 0,
    devolucionSemanal: 0,
    devolucionMensual: 0,
    porDia: {}
  };
}

const ESTADO_INICIAL = {
  configurado: false,
  modoEntrada: "archivo",
  vistaActiva: "general",
  periodo: "semanal",
  diaSeleccionado: "todos",
  diasDisponibles: [],
  monitoreo: {
    ventas: true,
    devoluciones: true
  },
  centros: [crearCentro(0), crearCentro(1), crearCentro(2)]
};

let estado = cargarEstado();
let secuenciaAnim = 0;
let ultimoResumenPlano = "";

function cargarEstado() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredClone(ESTADO_INICIAL);
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.centros) || parsed.centros.length === 0) {
      return structuredClone(ESTADO_INICIAL);
    }
    return {
      ...structuredClone(ESTADO_INICIAL),
      ...parsed,
      monitoreo: {
        ...ESTADO_INICIAL.monitoreo,
        ...(parsed.monitoreo || {})
      }
    };
  } catch {
    return structuredClone(ESTADO_INICIAL);
  }
}

function guardarEstado() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
}

function moneda(n) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0
  }).format(Math.max(0, Number(n) || 0));
}

function irAPestana(tabNombre) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabNombre);
  });
  document.querySelectorAll(".tab").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabNombre}`);
  });
  if (tabNombre === "dashboard") {
    refrescarGraficos(true);
  }
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => irAPestana(btn.dataset.tab));
});

document.getElementById("irSetupBtn").addEventListener("click", () => {
  renderSetup();
  irAPestana("setup");
});

document.getElementById("repetirAnimBtn").addEventListener("click", () => {
  refrescarGraficos(true);
});

function refrescarGraficos(conAnimacion) {
  if (conAnimacion) secuenciaAnim++;
  renderDashboard(conAnimacion);
}

const periodoSelect = document.getElementById("periodoSelect");
periodoSelect.addEventListener("change", (e) => {
  estado.periodo = e.target.value;
  guardarEstado();
  renderSetup();
  refrescarGraficos(true);
});

const diaSelect = document.getElementById("diaSelect");
diaSelect.addEventListener("change", (e) => {
  estado.diaSeleccionado = e.target.value;
  guardarEstado();
  refrescarGraficos(true);
});

function sincronizarSelectorDias() {
  const dias = Array.isArray(estado.diasDisponibles) ? estado.diasDisponibles : [];
  if (dias.length === 0) {
    estado.diaSeleccionado = "todos";
    diaSelect.style.display = "none";
    return;
  }

  diaSelect.style.display = "inline-block";
  diaSelect.innerHTML = [
    `<option value="todos">Todos los días (acumulado)</option>`,
    ...dias.map((d) => `<option value="${d}">${d}</option>`)
  ].join("");

  diaSelect.value =
    estado.diaSeleccionado === "todos" || dias.includes(estado.diaSeleccionado)
      ? estado.diaSeleccionado
      : "todos";
}

function setModo(modo) {
  estado.modoEntrada = modo;
  document.getElementById("modoArchivoBtn").classList.toggle("active", modo === "archivo");
  document.getElementById("modoManualBtn").classList.toggle("active", modo === "manual");
  document.getElementById("panelArchivo").classList.toggle("active", modo === "archivo");
  document.getElementById("panelManual").classList.toggle("active", modo === "manual");
  guardarEstado();
}

document.getElementById("modoArchivoBtn").addEventListener("click", () => setModo("archivo"));
document.getElementById("modoManualBtn").addEventListener("click", () => setModo("manual"));

const cantSelect = document.getElementById("cantidadCentrosSelect");
cantSelect.addEventListener("change", (e) => {
  leerSetupDOM();
  const cant = Number(e.target.value) || 1;
  const lista = estado.centros.slice(0, cant);
  while (lista.length < cant) {
    lista.push(crearCentro(lista.length));
  }
  estado.centros = lista;
  renderSetup();
});

document.getElementById("chkVentas").addEventListener("change", (e) => {
  estado.monitoreo.ventas = e.target.checked;
  guardarEstado();
  renderSetup();
});

document.getElementById("chkDevoluciones").addEventListener("change", (e) => {
  estado.monitoreo.devoluciones = e.target.checked;
  guardarEstado();
  renderSetup();
});

function renderSetup() {
  cantSelect.value = String(estado.centros.length);
  document.getElementById("chkVentas").checked = Boolean(estado.monitoreo.ventas);
  document.getElementById("chkDevoluciones").checked = Boolean(estado.monitoreo.devoluciones);
  setModo(estado.modoEntrada || "archivo");

  document.getElementById("nombresCentrosGrid").innerHTML = estado.centros
    .map(
      (c, i) => `
      <div class="mini-card" data-nombre-idx="${i}">
        <label>
          Nombre del centro ${i + 1}
          <input type="text" class="inp-nombre" value="${c.nombre}" required />
        </label>
      </div>
    `
    )
    .join("");

  const sem = estado.periodo === "semanal";
  document.getElementById("manualCentrosGrid").innerHTML = estado.centros
    .map((c, i) => {
      const v = sem ? c.ventaSemanal : c.ventaMensual;
      const p = sem ? c.presupuestoSemanal : c.presupuestoMensual;
      const d = sem ? c.devolucionSemanal : c.devolucionMensual;
      return `
        <div class="mini-card" data-manual-idx="${i}">
          <strong>${c.nombre}</strong>
          ${
            estado.monitoreo.ventas
              ? `
                <label>Venta (${estado.periodo}) ($)<input type="number" min="0" step="1" data-m="venta" value="${v}" /></label>
                <label>Presupuesto (${estado.periodo}) ($)<input type="number" min="0" step="1" data-m="presupuesto" value="${p}" /></label>
              `
              : ""
          }
          ${
            estado.monitoreo.devoluciones
              ? `
                <label>Devolución o pérdida (${estado.periodo}) ($)<input type="number" min="0" step="1" data-m="devolucion" value="${d}" /></label>
              `
              : ""
          }
        </div>
      `;
    })
    .join("");

  renderResumenArchivo();
}

function leerSetupDOM() {
  document.querySelectorAll("[data-nombre-idx]").forEach((box) => {
    const idx = Number(box.dataset.nombreIdx);
    const inp = box.querySelector(".inp-nombre");
    if (estado.centros[idx] && inp) {
      estado.centros[idx].nombre = inp.value.trim() || `Centro ${idx + 1}`;
    }
  });

  if (estado.modoEntrada === "manual") {
    const sem = estado.periodo === "semanal";
    document.querySelectorAll("[data-manual-idx]").forEach((box) => {
      const idx = Number(box.dataset.manualIdx);
      const c = estado.centros[idx];
      if (!c) return;
      box.querySelectorAll("input[data-m]").forEach((inp) => {
        const val = Number(inp.value) || 0;
        if (inp.dataset.m === "venta") {
          if (sem) c.ventaSemanal = val;
          else c.ventaMensual = val;
        } else if (inp.dataset.m === "presupuesto") {
          if (sem) c.presupuestoSemanal = val;
          else c.presupuestoMensual = val;
        } else if (inp.dataset.m === "devolucion") {
          if (sem) c.devolucionSemanal = val;
          else c.devolucionMensual = val;
        }
      });
    });
  }
}

function renderResumenArchivo() {
  const sem = estado.periodo === "semanal";
  document.getElementById("resumenArchivo").innerHTML = estado.centros
    .map((c) => {
      const v = sem ? c.ventaSemanal : c.ventaMensual;
      const p = sem ? c.presupuestoSemanal : c.presupuestoMensual;
      const d = sem ? c.devolucionSemanal : c.devolucionMensual;
      return `<div class="dev-row"><span><strong>${c.nombre}</strong></span><span>Venta: ${moneda(v)} · Ppto: ${moneda(p)} · Dev/Pérdida: ${moneda(d)}</span></div>`;
    })
    .join("");
}

document.getElementById("generarBtn").addEventListener("click", () => {
  if (!estado.monitoreo.ventas && !estado.monitoreo.devoluciones) {
    document.getElementById("msgGeneral").textContent = "Selecciona al menos una métrica en el paso 2.";
    return;
  }
  leerSetupDOM();
  estado.configurado = true;
  if (estado.centros.length === 1) {
    estado.vistaActiva = estado.centros[0].id;
  } else if (!estado.centros.some((c) => c.id === estado.vistaActiva)) {
    estado.vistaActiva = "general";
  }
  guardarEstado();
  document.getElementById("msgGeneral").textContent = "Tablero generado.";
  irAPestana("dashboard");
});

document.getElementById("resetBtn").addEventListener("click", () => {
  estado = structuredClone(ESTADO_INICIAL);
  guardarEstado();
  renderSetup();
  refrescarGraficos(true);
  document.getElementById("msgGeneral").textContent = "Configuración restablecida.";
});

function numLimpio(v) {
  return Number(String(v ?? 0).replace(/[^0-9.-]/g, "")) || 0;
}

function normalizarTexto(txt) {
  return String(txt ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function parsearMatriz(matriz) {
  const resultados = [];
  let centroActual = null;
  const diasBase = ["Jueves", "Viernes", "Sabado", "Lunes", "Martes", "Miercoles"];
  let diasDetectados = [];

  for (let r = 0; r < matriz.length; r++) {
    const fila = matriz[r] || [];
    const textosDias = fila
      .map((x) => String(x ?? "").trim())
      .filter((t) =>
        ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].includes(
          normalizarTexto(t)
        )
      );
    if (textosDias.length >= 2) {
      diasDetectados = textosDias;
      break;
    }
  }
  if (diasDetectados.length === 0) {
    diasDetectados = diasBase;
  }

  for (let r = 0; r < matriz.length; r++) {
    const fila = matriz[r] || [];
    const col0 = String(fila[0] ?? "").trim();
    const col1 = normalizarTexto(fila[1]);

    if (col0 && normalizarTexto(col0) !== "concepto") {
      centroActual = {
        centro: col0,
        venta: 0,
        presupuesto: 0,
        devolucion: 0,
        porDia: {}
      };
      resultados.push(centroActual);
    }

    if (centroActual && col1) {
      const celdasRaw = fila.slice(2);
      const nums = celdasRaw
        .filter((x) => x !== null && x !== undefined && String(x).trim() !== "")
        .map(numLimpio);
      const suma = nums.reduce((a, b) => a + b, 0);

      let campo = null;
      if (col1.includes("presupuesto")) campo = "presupuesto";
      else if (col1 === "venta") campo = "venta";
      else if (!col1.startsWith("%") && (col1.includes("devolucion") || col1.includes("perdida"))) {
        campo = "devolucion";
      }

      if (campo) {
        centroActual[campo] = suma;
        nums.forEach((valNum, idxDia) => {
          const nombreDia = diasDetectados[idxDia] || `Día ${idxDia + 1}`;
          centroActual.porDia[nombreDia] = centroActual.porDia[nombreDia] || {
            venta: 0,
            presupuesto: 0,
            devolucion: 0
          };
          centroActual.porDia[nombreDia][campo] = valNum;
        });
      }
    }
  }

  const validosMatriz = resultados.filter(
    (x) => x.venta > 0 || x.presupuesto > 0 || x.devolucion > 0
  );
  if (validosMatriz.length > 0) {
    return { registros: validosMatriz, dias: diasDetectados };
  }

  const simples = matriz.slice(1).map((fila) => ({
    centro: fila[0],
    venta: numLimpio(fila[1]),
    presupuesto: numLimpio(fila[2]),
    devolucion: numLimpio(fila[3]),
    porDia: {}
  }));
  return { registros: simples, dias: [] };
}

function aplicarRegistros(parsedObj, nombreArchivo) {
  const { registros, dias } = parsedObj;
  leerSetupDOM();
  const sem = estado.periodo === "semanal";

  if (registros.length > 0 && registros.length !== estado.centros.length) {
    estado.centros = registros.map((reg, idx) => ({
      id: `cv-${idx + 1}`,
      nombre: String(reg.centro || `Centro ${idx + 1}`).trim(),
      ventaSemanal: 0,
      ventaMensual: 0,
      presupuestoSemanal: 0,
      presupuestoMensual: 0,
      devolucionSemanal: 0,
      devolucionMensual: 0,
      porDia: {}
    }));
  }

  estado.diasDisponibles = dias;
  estado.diaSeleccionado = "todos";
  let actualizados = 0;

  registros.forEach((reg, idx) => {
    const buscado = normalizarTexto(reg.centro);
    let centro = estado.centros.find((c) => normalizarTexto(c.nombre) === buscado);
    if (!centro && estado.centros[idx]) {
      centro = estado.centros[idx];
      if (reg.centro) centro.nombre = String(reg.centro).trim();
    }
    if (!centro) return;

    if (sem) {
      centro.ventaSemanal = reg.venta;
      centro.presupuestoSemanal = reg.presupuesto;
      centro.devolucionSemanal = reg.devolucion;
    } else {
      centro.ventaMensual = reg.venta;
      centro.presupuestoMensual = reg.presupuesto;
      centro.devolucionMensual = reg.devolucion;
    }
    centro.porDia = reg.porDia || {};
    actualizados++;
  });

  estado.modoEntrada = "archivo";
  estado.configurado = true;
  estado.vistaActiva = estado.centros.length > 1 ? "general" : estado.centros[0].id;
  guardarEstado();
  renderSetup();
  sincronizarSelectorDias();
  refrescarGraficos(true);

  const extraDia = dias.length > 0 ? ` Días detectados: ${dias.join(", ")}.` : "";
  document.getElementById("msgArchivo").textContent =
    actualizados > 0
      ? `Datos cargados en ${actualizados} centro(s) desde "${nombreArchivo}".${extraDia}`
      : `No se encontraron datos válidos en "${nombreArchivo}".`;
}

document.getElementById("archivoInput").addEventListener("change", (e) => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  const nombre = archivo.name.toLowerCase();

  if (nombre.endsWith(".csv")) {
    const lector = new FileReader();
    lector.onload = (ev) => {
      const lineas = ev.target.result.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lineas.length < 2) {
        document.getElementById("msgArchivo").textContent = "El CSV está vacío.";
        return;
      }
      const matriz = lineas.map((l) => l.split(",").map((p) => p.trim()));
      aplicarRegistros(parsearMatriz(matriz), archivo.name);
    };
    lector.readAsText(archivo);
    return;
  }

  if (typeof XLSX === "undefined") {
    document.getElementById("msgArchivo").textContent = "No cargó el lector de Excel; usa CSV.";
    return;
  }

  const lectorExcel = new FileReader();
  lectorExcel.onload = (ev) => {
    try {
      const datos = new Uint8Array(ev.target.result);
      const libro = XLSX.read(datos, { type: "array" });
      const hoja = libro.Sheets[libro.SheetNames[0]];
      const matriz = XLSX.utils.sheet_to_json(hoja, { header: 1 });
      aplicarRegistros(parsearMatriz(matriz), archivo.name);
    } catch {
      document.getElementById("msgArchivo").textContent = "No se pudo leer el archivo.";
    }
  };
  lectorExcel.readAsArrayBuffer(archivo);
});

document.getElementById("descargarPlantillaBtn").addEventListener("click", () => {
  leerSetupDOM();
  const csv = [
    "centro,venta,presupuesto,devolucion",
    ...estado.centros.map((c) => `${c.nombre},0,0,0`)
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "plantilla_ventas.csv";
  a.click();
  URL.revokeObjectURL(url);
});

function metricasCentro(c) {
  const dia = estado.diaSeleccionado;
  const sem = estado.periodo === "semanal";
  const baseVenta = Number(sem ? c.ventaSemanal : c.ventaMensual) || 0;
  const basePpto = Number(sem ? c.presupuestoSemanal : c.presupuestoMensual) || 0;
  const baseDev = Number(sem ? c.devolucionSemanal : c.devolucionMensual) || 0;

  let venta = baseVenta;
  let presupuesto = basePpto;
  let devolucion = baseDev;

  if (dia && dia !== "todos" && c.porDia && c.porDia[dia]) {
    venta = Number(c.porDia[dia].venta) || 0;
    presupuesto = Number(c.porDia[dia].presupuesto) || 0;
    devolucion = Number(c.porDia[dia].devolucion) || 0;
  }

  const alcance = presupuesto > 0 ? Math.round((venta / presupuesto) * 1000) / 10 : 0;
  const faltante = Math.max(0, presupuesto - venta);
  const pctDev = venta > 0 ? Math.round((devolucion / venta) * 1000) / 10 : 0;

  let tag = { cls: "bad", txt: "Por debajo" };
  if (alcance >= 90) tag = { cls: "", txt: "En meta" };
  else if (alcance >= 70) tag = { cls: "warn", txt: "En seguimiento" };

  return { venta, presupuesto, devolucion, alcance, faltante, pctDev, tag };
}

function construirBarrasSvg(items, key) {
  const w = 680;
  const h = 215;
  const padL = 40;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxV = Math.max(
    1,
    ...items.map((x) => (estado.monitoreo.ventas ? Math.max(x.venta, x.presupuesto) : x.devolucion))
  );

  const stepW = plotW / Math.max(1, items.length);
  const bw = Math.min(30, stepW * 0.25);

  const bars = items
    .map((it, idx) => {
      const cx = padL + idx * stepW + stepW / 2;
      const v1 = estado.monitoreo.ventas ? it.venta : it.devolucion;
      const h1 = Math.round((v1 / maxV) * plotH);
      const y1 = padT + plotH - h1;

      let b2 = "";
      let x1 = cx - bw / 2;

      if (estado.monitoreo.ventas) {
        const h2 = Math.round((it.presupuesto / maxV) * plotH);
        const y2 = padT + plotH - h2;
        x1 = cx - bw - 4;
        b2 = `<rect x="${(cx + 4).toFixed(1)}" y="${y2.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(4, h2).toFixed(1)}" rx="${(bw / 2).toFixed(1)}" fill="#e07a5f" class="bar-grow" style="animation-delay:${idx * 90 + 60}ms" />`;
      }

      return `
        <g>
          <rect x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(4, h1).toFixed(1)}" rx="${(bw / 2).toFixed(1)}" fill="#6da9a0" class="bar-grow" style="animation-delay:${idx * 90}ms" />
          ${b2}
          <text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#786c60" font-size="11" font-weight="700">${it.centro.nombre}</text>
        </g>
      `;
    })
    .join("");

  return `
    <svg key="${key}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico animado de barras">
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#e6d5bc" stroke-width="1.5" />
      ${bars}
    </svg>
  `;
}

function construirResumenEscrito(esGeneral, calc, totVenta, totPpto, totDev, alcGlobal, faltGlobal, devPctGlobal) {
  const tituloEl = document.getElementById("tituloResumenEscrito");
  const etiquetaEl = document.getElementById("etiquetaVistaResumen");
  const contEl = document.getElementById("textoResumenEscrito");

  const contextoHtml =
    estado.diaSeleccionado && estado.diaSeleccionado !== "todos"
      ? `día <strong>${estado.diaSeleccionado}</strong> (${estado.periodo})`
      : `periodo <strong>${estado.periodo}</strong>`;

  const contextoPlano =
    estado.diaSeleccionado && estado.diaSeleccionado !== "todos"
      ? `día ${estado.diaSeleccionado} (${estado.periodo})`
      : `periodo ${estado.periodo}`;

  if (!esGeneral && calc.length === 1) {
    const item = calc[0];
    tituloEl.textContent = `Resumen de ${item.centro.nombre}`;
    etiquetaEl.textContent = item.centro.nombre;

    const pHtml = [];
    const pTxt = [];

    if (estado.monitoreo.ventas) {
      pHtml.push(
        `En el ${contextoHtml}, el centro <strong>${item.centro.nombre}</strong> reporta una venta de <strong>${moneda(item.venta)}</strong> frente a un presupuesto de <strong>${moneda(item.presupuesto)}</strong>, con un <strong>${item.alcance}%</strong> de alcance y un faltante de <strong>${moneda(item.faltante)}</strong>.`
      );
      pTxt.push(
        `En el ${contextoPlano}, el centro ${item.centro.nombre} reporta una venta de ${moneda(item.venta)} frente a un presupuesto de ${moneda(item.presupuesto)}, con un ${item.alcance}% de alcance y un faltante de ${moneda(item.faltante)}.`
      );
    }
    if (estado.monitoreo.devoluciones) {
      pHtml.push(
        `En devolución o pérdida, <strong>${item.centro.nombre}</strong> registra <strong>${moneda(item.devolucion)}</strong>, lo que equivale al <strong>${item.pctDev}%</strong> de su venta.`
      );
      pTxt.push(
        `En devolución o pérdida, ${item.centro.nombre} registra ${moneda(item.devolucion)}, lo que equivale al ${item.pctDev}% de su venta.`
      );
    }

    contEl.innerHTML = pHtml.map((p) => `<p>${p}</p>`).join("");
    ultimoResumenPlano = pTxt.join("\n");
    return;
  }

  tituloEl.textContent = "Resumen general del conjunto";
  etiquetaEl.textContent = `General (${calc.length} centros)`;

  const pHtml = [];
  const pTxt = [];

  if (estado.monitoreo.ventas) {
    pHtml.push(
      `En la vista general (${calc.length} centros, ${contextoHtml}), se reporta una venta de <strong>${moneda(totVenta)}</strong> contra un presupuesto de <strong>${moneda(totPpto)}</strong>, con un <strong>${alcGlobal}%</strong> de alcance y un faltante de <strong>${moneda(faltGlobal)}</strong>.`
    );
    pTxt.push(
      `En la vista general (${calc.length} centros, ${contextoPlano}), se reporta una venta de ${moneda(totVenta)} contra un presupuesto de ${moneda(totPpto)}, con un ${alcGlobal}% de alcance y un faltante de ${moneda(faltGlobal)}.`
    );
  }
  if (estado.monitoreo.devoluciones) {
    pHtml.push(
      `Las devoluciones o pérdidas suman <strong>${moneda(totDev)}</strong>, equivalente al <strong>${devPctGlobal}%</strong> sobre la venta.`
    );
    pTxt.push(
      `Las devoluciones o pérdidas suman ${moneda(totDev)}, equivalente al ${devPctGlobal}% sobre la venta.`
    );
  }

  const itemsHtml = calc
    .map((x) => {
      const partes = [];
      if (estado.monitoreo.ventas) partes.push(`venta de ${moneda(x.venta)} (${x.alcance}% de meta)`);
      if (estado.monitoreo.devoluciones) partes.push(`devolución o pérdida de ${moneda(x.devolucion)} (${x.pctDev}%)`);
      return `<li><strong>${x.centro.nombre}:</strong> ${partes.join(" y ")}.</li>`;
    })
    .join("");

  const itemsTxt = calc
    .map((x) => {
      const partes = [];
      if (estado.monitoreo.ventas) partes.push(`venta de ${moneda(x.venta)} (${x.alcance}% de meta)`);
      if (estado.monitoreo.devoluciones) partes.push(`devolución o pérdida de ${moneda(x.devolucion)} (${x.pctDev}%)`);
      return `- ${x.centro.nombre}: ${partes.join(" y ")}.`;
    })
    .join("\n");

  if (itemsHtml) {
    pHtml.push(`<ul style="padding-left:1.2rem; display:flex; flex-direction:column; gap:0.35rem;">${itemsHtml}</ul>`);
    pTxt.push(itemsTxt);
  }

  contEl.innerHTML = pHtml.map((p) => `<p>${p}</p>`).join("");
  ultimoResumenPlano = pTxt.join("\n");
}

document.getElementById("copiarResumenBtn").addEventListener("click", async () => {
  const feedback = document.getElementById("msgCopiado");
  const texto = ultimoResumenPlano || document.getElementById("textoResumenEscrito").innerText.trim();
  if (!texto) return;

  try {
    await navigator.clipboard.writeText(texto);
    feedback.textContent = "Resumen copiado al portapapeles.";
  } catch {
    const aux = document.createElement("textarea");
    aux.value = texto;
    document.body.appendChild(aux);
    aux.select();
    document.execCommand("copy");
    document.body.removeChild(aux);
    feedback.textContent = "Resumen copiado al portapapeles.";
  }

  setTimeout(() => {
    feedback.textContent = "";
  }, 2400);
});

function renderDashboard(animar = false) {
  periodoSelect.value = estado.periodo;
  sincronizarSelectorDias();

  const subtabs = document.getElementById("vistaSubtabs");
  subtabs.innerHTML = "";

  const esMultiple = estado.centros.length > 1;
  if (esMultiple) {
    const bGen = document.createElement("button");
    bGen.className = `subtab ${estado.vistaActiva === "general" ? "active" : ""}`;
    bGen.textContent = "General";
    bGen.addEventListener("click", () => {
      estado.vistaActiva = "general";
      guardarEstado();
      refrescarGraficos(true);
    });
    subtabs.appendChild(bGen);
  } else {
    estado.vistaActiva = estado.centros[0].id;
  }

  estado.centros.forEach((c) => {
    const b = document.createElement("button");
    b.className = `subtab ${estado.vistaActiva === c.id ? "active" : ""}`;
    b.textContent = c.nombre;
    b.addEventListener("click", () => {
      estado.vistaActiva = c.id;
      guardarEstado();
      refrescarGraficos(true);
    });
    subtabs.appendChild(b);
  });

  const esGeneral = esMultiple && estado.vistaActiva === "general";
  const seleccionados = esGeneral
    ? estado.centros
    : estado.centros.filter((c) => c.id === estado.vistaActiva);

  const calc = seleccionados.map((c) => ({ centro: c, ...metricasCentro(c) }));

  const totVenta = calc.reduce((s, x) => s + x.venta, 0);
  const totPpto = calc.reduce((s, x) => s + x.presupuesto, 0);
  const totDev = calc.reduce((s, x) => s + x.devolucion, 0);
  const alcGlobal = totPpto > 0 ? Math.round((totVenta / totPpto) * 1000) / 10 : 0;
  const faltGlobal = Math.max(0, totPpto - totVenta);
  const devPctGlobal = totVenta > 0 ? Math.round((totDev / totVenta) * 1000) / 10 : 0;

  const etiquetaCorte =
    estado.diaSeleccionado && estado.diaSeleccionado !== "todos"
      ? `${estado.diaSeleccionado} · ${estado.periodo}`
      : `Periodo ${estado.periodo}`;

  const kpiGrid = document.getElementById("kpiGrid");
  kpiGrid.innerHTML = "";

  if (estado.monitoreo.ventas) {
    const tagCls = alcGlobal >= 90 ? "" : alcGlobal >= 70 ? "warn" : "bad";
    kpiGrid.innerHTML += `
      <article class="card">
        <span class="kpi-label">Venta</span>
        <div class="kpi-row">
          <strong class="kpi-val">${moneda(totVenta)}</strong>
          <span class="chip ${tagCls}">${alcGlobal}%</span>
        </div>
        <div class="kpi-sub">${etiquetaCorte}</div>
      </article>
      <article class="card">
        <span class="kpi-label">Presupuesto</span>
        <div class="kpi-row">
          <strong class="kpi-val">${moneda(totPpto)}</strong>
        </div>
        <div class="kpi-sub">Faltante: ${moneda(faltGlobal)}</div>
      </article>
    `;
  }

  if (estado.monitoreo.devoluciones) {
    kpiGrid.innerHTML += `
      <article class="card">
        <span class="kpi-label">Devolución o pérdida</span>
        <div class="kpi-row">
          <strong class="kpi-val">${moneda(totDev)}</strong>
          <span class="chip warn">${devPctGlobal}% Dev/Pérdida</span>
        </div>
        <div class="kpi-sub">Sobre venta</div>
      </article>
    `;
  }

  const pctAnillo = estado.monitoreo.ventas ? alcGlobal : devPctGlobal;
  const clamped = Math.min(100, Math.max(0, pctAnillo));
  const circunferencia = 2 * Math.PI * 54;
  const targetOffset = circunferencia - (clamped / 100) * circunferencia;
  const ringEl = document.getElementById("ringProgress");

  document.getElementById("tituloAnillo").textContent = estado.monitoreo.ventas
    ? "Alcance de meta"
    : "% Devolución o pérdida";
  document.getElementById("pctAnilloTexto").textContent = estado.monitoreo.ventas
    ? `${alcGlobal}%`
    : `${devPctGlobal}%`;
  document.getElementById("subAnilloTexto").textContent = estado.monitoreo.ventas
    ? `Faltante: ${moneda(faltGlobal)}`
    : `Devolución o pérdida: ${moneda(totDev)}`;
  document.getElementById("badgeGlobal").textContent = estado.monitoreo.ventas
    ? alcGlobal >= 90
      ? "En meta"
      : alcGlobal >= 70
      ? "En seguimiento"
      : "Por debajo"
    : `${devPctGlobal}% Dev`;

  if (animar) {
    ringEl.style.transition = "none";
    ringEl.style.strokeDashoffset = String(circunferencia);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ringEl.style.transition = "stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)";
        ringEl.style.strokeDashoffset = String(targetOffset);
      });
    });
  } else {
    ringEl.style.strokeDashoffset = String(targetOffset);
  }

  document.getElementById("devResumenLista").innerHTML = estado.monitoreo.devoluciones
    ? calc
        .map(
          (x) => `
          <div class="dev-row">
            <span><strong>${x.centro.nombre}</strong></span>
            <span>${moneda(x.devolucion)} (${x.pctDev}%)</span>
          </div>
        `
        )
        .join("")
    : "";

  document.getElementById("graficaBarrasWrap").innerHTML = construirBarrasSvg(
    calc,
    `${secuenciaAnim}-${estado.vistaActiva}-${estado.periodo}-${estado.diaSeleccionado}`
  );

  const heads = ["Centro"];
  if (estado.monitoreo.ventas) heads.push("Venta", "Presupuesto", "% Alcance", "Faltante");
  if (estado.monitoreo.devoluciones) heads.push("Devolución o pérdida (% Dev)");
  if (estado.monitoreo.ventas) heads.push("Estado");

  document.getElementById("tablaHead").innerHTML = heads.map((h) => `<th>${h}</th>`).join("");
  document.getElementById("tablaBody").innerHTML = calc
    .map((x) => {
      const cells = [`<td><strong>${x.centro.nombre}</strong></td>`];
      if (estado.monitoreo.ventas) {
        cells.push(
          `<td>${moneda(x.venta)}</td>`,
          `<td>${moneda(x.presupuesto)}</td>`,
          `<td>${x.alcance}%</td>`,
          `<td>${moneda(x.faltante)}</td>`
        );
      }
      if (estado.monitoreo.devoluciones) {
        cells.push(`<td>${moneda(x.devolucion)} (${x.pctDev}%)</td>`);
      }
      if (estado.monitoreo.ventas) {
        cells.push(`<td><span class="chip ${x.tag.cls}">${x.tag.txt}</span></td>`);
      }
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");

  construirResumenEscrito(esGeneral, calc, totVenta, totPpto, totDev, alcGlobal, faltGlobal, devPctGlobal);
}

renderSetup();
renderDashboard(true);
if (!estado.configurado) {
  irAPestana("setup");
}