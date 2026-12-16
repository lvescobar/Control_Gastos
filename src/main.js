import './style.css';

const CLAVE_DATOS = 'control-gastos:datos';
const CLAVE_TEMA = 'control-gastos:tema';
const TEXTO_SIN_GASTOS = 'Todavía no hay gastos.';

export const CATEGORIAS = ['Comida', 'Transporte', 'Hogar', 'Ocio', 'Otros'];

let contadorIds = 0;

/**
 * Formatea un monto en pesos colombianos: sin decimales, con punto de miles
 * y un espacio después del signo. Los negativos llevan el signo antes del $.
 */
export function formatearCOP(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '$ 0';

  const entero = Math.trunc(numero);
  const signo = entero < 0 ? '-' : '';
  const digitos = Math.abs(entero)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return `${signo}$ ${digitos}`;
}

export function formatearFecha(fechaISO) {
  const partes = String(fechaISO).split('-');
  if (partes.length !== 3) return String(fechaISO);
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

/** Fecha local en formato YYYY-MM-DD, sin desfases por zona horaria. */
export function fechaLocalISO(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Texto de una vista previa de monto mientras se escribe ("25000" -> "$ 25.000"). */
function vistaMonto(texto) {
  const limpio = String(texto ?? '').trim();
  return /^\d+$/.test(limpio) && Number.isSafeInteger(Number(limpio))
    ? formatearCOP(Number(limpio))
    : '';
}

/** Ordena del gasto más reciente al más antiguo (a igual fecha, el último registrado primero). */
export function ordenarGastos(gastos, orden = 'recientes') {
  const indexados = gastos.map((gasto, indice) => ({ gasto, indice }));
  const comparadores = {
    recientes: (a, b) => b.gasto.fecha.localeCompare(a.gasto.fecha) || b.indice - a.indice,
    antiguos: (a, b) => a.gasto.fecha.localeCompare(b.gasto.fecha) || a.indice - b.indice,
    mayor: (a, b) => b.gasto.monto - a.gasto.monto || b.indice - a.indice,
    menor: (a, b) => a.gasto.monto - b.gasto.monto || b.indice - a.indice,
  };
  return indexados.sort(comparadores[orden] ?? comparadores.recientes).map((item) => item.gasto);
}

/** Suma de lo gastado por cada categoría (solo las que tienen gastos). */
export function totalesPorCategoria(gastos) {
  return CATEGORIAS.map((categoria) => {
    const delaCategoria = gastos.filter((gasto) => gasto.categoria === categoria);
    return {
      categoria,
      cantidad: delaCategoria.length,
      total: delaCategoria.reduce((suma, gasto) => suma + gasto.monto, 0),
    };
  }).filter((fila) => fila.cantidad > 0);
}

function celdaCSV(valor) {
  const texto = String(valor ?? '');
  return /[",\n\r;]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Genera el contenido CSV (separado por punto y coma, útil para Excel en español). */
export function generarCSV(gastos) {
  const filas = [['Fecha', 'Categoría', 'Monto (COP)', 'Descripción']];
  for (const gasto of ordenarGastos(gastos, 'antiguos')) {
    filas.push([gasto.fecha, gasto.categoria, gasto.monto, gasto.descripcion ?? '']);
  }
  return filas.map((fila) => fila.map(celdaCSV).join(';')).join('\r\n');
}

function escaparHTML(texto) {
  return String(texto).replace(
    /[&<>"']/g,
    (caracter) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[caracter],
  );
}

function crearId() {
  contadorIds += 1;
  return `gasto-${Date.now().toString(36)}-${contadorIds}`;
}

function almacenEnMemoria() {
  const datos = new Map();
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
  };
}

function obtenerAlmacen(ventana) {
  try {
    return ventana?.localStorage ?? null;
  } catch {
    return null;
  }
}

function leer(almacen, clave) {
  try {
    return almacen.getItem(clave);
  } catch {
    return null;
  }
}

function esGastoGuardado(gasto) {
  return (
    gasto !== null &&
    typeof gasto === 'object' &&
    typeof gasto.id === 'string' &&
    gasto.id.length > 0 &&
    Number.isSafeInteger(gasto.monto) &&
    gasto.monto > 0 &&
    CATEGORIAS.includes(gasto.categoria) &&
    typeof gasto.fecha === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(gasto.fecha)
  );
}

function cargarDatos(almacen) {
  const crudo = leer(almacen, CLAVE_DATOS);
  if (!crudo) return { presupuesto: 0, gastos: [] };

  try {
    const datos = JSON.parse(crudo);
    const presupuesto =
      Number.isSafeInteger(datos?.presupuesto) && datos.presupuesto >= 0 ? datos.presupuesto : 0;
    const gastos = Array.isArray(datos?.gastos)
      ? datos.gastos.filter(esGastoGuardado).map((gasto) => ({
          id: gasto.id,
          monto: gasto.monto,
          categoria: gasto.categoria,
          fecha: gasto.fecha,
          descripcion: typeof gasto.descripcion === 'string' ? gasto.descripcion : '',
        }))
      : [];

    return { presupuesto, gastos };
  } catch {
    return { presupuesto: 0, gastos: [] };
  }
}

function leerTema(almacen) {
  return leer(almacen, CLAVE_TEMA) === 'oscuro' ? 'oscuro' : 'claro';
}

function validarMonto(texto) {
  const limpio = String(texto ?? '').trim();
  if (!/^\d+$/.test(limpio)) {
    return { valido: false, mensaje: 'El monto debe ser un número entero mayor que 0.' };
  }

  const valor = Number(limpio);
  if (!Number.isSafeInteger(valor) || valor <= 0) {
    return { valido: false, mensaje: 'El monto debe ser un número entero mayor que 0.' };
  }

  return { valido: true, valor };
}

function validarPresupuesto(texto) {
  const limpio = String(texto ?? '').trim();
  if (!/^\d+$/.test(limpio)) {
    return {
      valido: false,
      mensaje: 'El presupuesto debe ser un número entero mayor o igual que 0.',
    };
  }

  const valor = Number(limpio);
  if (!Number.isSafeInteger(valor)) {
    return { valido: false, mensaje: 'El presupuesto es demasiado grande.' };
  }

  return { valido: true, valor };
}

function validarFecha(texto, hoy) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return { valido: false, mensaje: 'La fecha es obligatoria.' };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    return { valido: false, mensaje: 'La fecha no es válida.' };
  }

  const [anio, mes, dia] = limpio.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  const esReal =
    fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia;

  if (!esReal) return { valido: false, mensaje: 'La fecha no es válida.' };
  if (limpio > hoy) return { valido: false, mensaje: 'La fecha no puede ser futura.' };

  return { valido: true, valor: limpio };
}

export function renderizarApp(contenedor, opciones = {}) {
  const documento = contenedor.ownerDocument;
  const ventana = documento.defaultView;
  const almacen = opciones.almacen ?? obtenerAlmacen(ventana) ?? almacenEnMemoria();
  const confirmar =
    opciones.confirmar ??
    ((mensaje) => (typeof ventana?.confirm === 'function' ? ventana.confirm(mensaje) : false));
  const hoy = opciones.hoy ?? fechaLocalISO();

  const datos = cargarDatos(almacen);
  const estado = {
    presupuesto: datos.presupuesto,
    gastos: datos.gastos,
    tema: leerTema(almacen),
    aviso: null,
    editandoId: null,
    filtro: { categoria: '', texto: '', orden: 'recientes' },
    borrador: borradorVacio(datos.presupuesto),
  };

  function borradorVacio(presupuesto = estado.presupuesto) {
    return {
      presupuesto: presupuesto > 0 ? String(presupuesto) : '',
      monto: '',
      categoria: '',
      fecha: hoy,
      descripcion: '',
    };
  }

  function guardarDatos() {
    try {
      almacen.setItem(
        CLAVE_DATOS,
        JSON.stringify({ presupuesto: estado.presupuesto, gastos: estado.gastos }),
      );
    } catch {
      // Si el navegador bloquea localStorage, la app sigue funcionando en memoria.
    }
  }

  function guardarTema() {
    try {
      almacen.setItem(CLAVE_TEMA, estado.tema);
    } catch {
      // Sin persistencia disponible.
    }
  }

  function totalGastado() {
    return estado.gastos.reduce((suma, gasto) => suma + gasto.monto, 0);
  }

  function aplicarTema() {
    documento.documentElement.dataset.tema = estado.tema;
  }

  function capturarFormulario() {
    const campos = {
      presupuesto: '#presupuesto',
      monto: '#monto',
      categoria: '#categoria',
      fecha: '#fecha',
      descripcion: '#descripcion',
    };

    for (const [clave, selector] of Object.entries(campos)) {
      const campo = contenedor.querySelector(selector);
      if (campo) estado.borrador[clave] = campo.value;
    }
  }

  function gastosVisibles() {
    const texto = estado.filtro.texto.trim().toLowerCase();
    const filtrados = estado.gastos.filter(
      (gasto) =>
        (!estado.filtro.categoria || gasto.categoria === estado.filtro.categoria) &&
        (!texto || gasto.descripcion.toLowerCase().includes(texto)),
    );
    return ordenarGastos(filtrados, estado.filtro.orden);
  }

  function itemGasto(gasto) {
    const descripcion = gasto.descripcion
      ? `<span class="gasto__descripcion">${escaparHTML(gasto.descripcion)}</span>`
      : '';
    const enEdicion = gasto.id === estado.editandoId ? ' gasto--editando' : '';

    return `
      <li class="gasto${enEdicion}" data-id="${escaparHTML(gasto.id)}">
        <div class="gasto__info">
          <div class="gasto__linea">
            <span class="gasto__monto">${formatearCOP(gasto.monto)}</span>
            <span class="gasto__categoria">${escaparHTML(gasto.categoria)}</span>
          </div>
          <div class="gasto__detalle">
            <time datetime="${escaparHTML(gasto.fecha)}">${formatearFecha(gasto.fecha)}</time>
            ${descripcion}
          </div>
        </div>
        <div class="gasto__acciones">
          <button
            type="button"
            class="boton-editar"
            data-accion="editar"
            data-id="${escaparHTML(gasto.id)}"
            aria-label="Editar gasto de ${formatearCOP(gasto.monto)}"
          >
            Editar
          </button>
          <button
            type="button"
            class="boton-eliminar"
            data-accion="eliminar"
            data-id="${escaparHTML(gasto.id)}"
            aria-label="Eliminar gasto de ${formatearCOP(gasto.monto)}"
          >
            Eliminar
          </button>
        </div>
      </li>
    `;
  }

  function listaHTML() {
    if (estado.gastos.length === 0) {
      return `<p id="estado-vacio" class="estado-vacio">${TEXTO_SIN_GASTOS}</p>`;
    }

    const visibles = gastosVisibles();
    if (visibles.length === 0) {
      return '<p id="sin-resultados" class="estado-vacio">Ningún gasto coincide con el filtro.</p>';
    }

    return `<ul class="lista-gastos">${visibles.map(itemGasto).join('')}</ul>`;
  }

  function resumenFiltroHTML() {
    if (estado.gastos.length === 0) return '';
    const visibles = gastosVisibles();
    const suma = visibles.reduce((acumulado, gasto) => acumulado + gasto.monto, 0);
    const filtrando = estado.filtro.categoria || estado.filtro.texto.trim();
    const cantidad = `${visibles.length} ${visibles.length === 1 ? 'gasto' : 'gastos'}`;
    return filtrando
      ? `Mostrando ${cantidad} por ${formatearCOP(suma)}`
      : `${cantidad} registrados`;
  }

  function progresoHTML() {
    const total = totalGastado();
    if (estado.presupuesto <= 0) {
      return `
        <div class="progreso" id="progreso">
          <p class="progreso__texto">Define un presupuesto para ver cuánto llevas usado.</p>
        </div>`;
    }

    const porcentaje = Math.round((total / estado.presupuesto) * 100);
    const ancho = Math.min(porcentaje, 100);
    const nivel = porcentaje > 100 ? 'excedido' : porcentaje >= 80 ? 'cerca' : 'bien';
    const frase =
      nivel === 'excedido'
        ? `Superaste el presupuesto (${porcentaje} % usado).`
        : nivel === 'cerca'
          ? `Cuidado: llevas ${porcentaje} % del presupuesto.`
          : `Llevas ${porcentaje} % del presupuesto.`;

    return `
      <div class="progreso progreso--${nivel}" id="progreso">
        <div
          class="progreso__barra"
          role="progressbar"
          aria-label="Presupuesto usado"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="${ancho}"
        >
          <div class="progreso__relleno" style="width: ${ancho}%"></div>
        </div>
        <p class="progreso__texto">${frase}</p>
      </div>`;
  }

  function categoriasHTML() {
    const filas = totalesPorCategoria(estado.gastos);
    if (filas.length === 0) return '';
    const total = totalGastado();

    return `
      <section class="panel" aria-labelledby="titulo-categorias">
        <h2 id="titulo-categorias">Gastos por categoría</h2>
        <ul class="por-categoria" id="por-categoria">
          ${filas
            .map((fila) => {
              const parte = total > 0 ? Math.round((fila.total / total) * 100) : 0;
              return `<li><span class="por-categoria__nombre">${escaparHTML(
                fila.categoria,
              )}</span><span class="por-categoria__detalle">${formatearCOP(
                fila.total,
              )} · ${parte} %</span></li>`;
            })
            .join('')}
        </ul>
      </section>`;
  }

  function plantilla() {
    const total = totalGastado();
    const queda = estado.presupuesto - total;
    const esOscuro = estado.tema === 'oscuro';
    const editando = estado.editandoId !== null;

    const aviso = estado.aviso
      ? `<p id="mensaje" class="mensaje mensaje--${estado.aviso.tipo}" role="alert">${escaparHTML(
          estado.aviso.texto,
        )}</p>`
      : '<p id="mensaje" class="mensaje" role="alert"></p>';

    const opcionesCategoria = CATEGORIAS.map((categoria) => {
      const seleccionada = estado.borrador.categoria === categoria ? ' selected' : '';
      return `<option value="${categoria}"${seleccionada}>${categoria}</option>`;
    }).join('');

    const opcionesFiltro = CATEGORIAS.map((categoria) => {
      const seleccionada = estado.filtro.categoria === categoria ? ' selected' : '';
      return `<option value="${categoria}"${seleccionada}>${categoria}</option>`;
    }).join('');

    const opcionesOrden = [
      ['recientes', 'Más recientes primero'],
      ['antiguos', 'Más antiguos primero'],
      ['mayor', 'Monto: de mayor a menor'],
      ['menor', 'Monto: de menor a mayor'],
    ]
      .map(
        ([valor, texto]) =>
          `<option value="${valor}"${estado.filtro.orden === valor ? ' selected' : ''}>${texto}</option>`,
      )
      .join('');

    return `
      <header class="encabezado">
        <div class="encabezado__texto">
          <h1>Control de gastos</h1>
          <p class="subtitulo">Anota tus gastos y descubre cuánto te queda del mes.</p>
        </div>
        <button
          type="button"
          id="boton-tema"
          class="boton-tema"
          aria-label="${esOscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}"
          aria-pressed="${esOscuro}"
        >
          <span aria-hidden="true">${esOscuro ? '☀' : '☾'}</span>
          ${esOscuro ? 'Tema claro' : 'Tema oscuro'}
        </button>
      </header>

      <main class="contenido">
        <section class="panel panel--presupuesto" aria-labelledby="titulo-presupuesto">
          <div class="panel__encabezado">
            <h2 id="titulo-presupuesto">Presupuesto mensual</h2>
            <p class="monto monto--presupuesto" id="presupuesto-actual">${formatearCOP(
              estado.presupuesto,
            )}</p>
          </div>
          <form id="form-presupuesto" class="form-presupuesto" novalidate>
            <label class="campo campo--presupuesto" for="presupuesto">
              <span>Presupuesto del mes (COP)</span>
              <input
                id="presupuesto"
                name="presupuesto"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="Ej. 500000"
                value="${escaparHTML(estado.borrador.presupuesto)}"
              />
              <small class="vista-monto" data-vista-de="presupuesto">${vistaMonto(
                estado.borrador.presupuesto,
              )}</small>
            </label>
            <button class="boton" type="submit">Guardar presupuesto</button>
          </form>
        </section>

        <section class="resumen" aria-label="Resumen del mes">
          <article class="tarjeta">
            <h2>Total gastado</h2>
            <p class="monto" id="total-gastado">${formatearCOP(total)}</p>
          </article>
          <article class="tarjeta tarjeta--queda">
            <h2>Lo que queda</h2>
            <p class="monto ${queda < 0 ? 'monto--negativo' : ''}" id="queda">${formatearCOP(
              queda,
            )}</p>
          </article>
        </section>

        ${progresoHTML()}

        ${aviso}

        <section class="panel${editando ? ' panel--edicion' : ''}" aria-labelledby="titulo-registro">
          <h2 id="titulo-registro">${editando ? 'Editar gasto' : 'Registrar un gasto'}</h2>
          <form id="form-gasto" class="form-gasto" novalidate>
            <label class="campo" for="monto">
              <span>Monto (COP)</span>
              <input
                id="monto"
                name="monto"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="Ej. 25000"
                value="${escaparHTML(estado.borrador.monto)}"
              />
              <small class="vista-monto" data-vista-de="monto">${vistaMonto(
                estado.borrador.monto,
              )}</small>
            </label>
            <label class="campo" for="categoria">
              <span>Categoría</span>
              <select id="categoria" name="categoria">
                <option value="">Elige una categoría</option>
                ${opcionesCategoria}
              </select>
            </label>
            <label class="campo" for="fecha">
              <span>Fecha</span>
              <input
                id="fecha"
                name="fecha"
                type="date"
                max="${escaparHTML(hoy)}"
                value="${escaparHTML(estado.borrador.fecha)}"
              />
            </label>
            <label class="campo" for="descripcion">
              <span>Descripción (opcional)</span>
              <input
                id="descripcion"
                name="descripcion"
                type="text"
                autocomplete="off"
                maxlength="120"
                placeholder="Ej. Almuerzo"
                value="${escaparHTML(estado.borrador.descripcion)}"
              />
            </label>
            <div class="form-gasto__acciones">
              <button class="boton boton--ancho" type="submit">${
                editando ? 'Guardar cambios' : 'Registrar gasto'
              }</button>
              ${
                editando
                  ? '<button class="boton-secundario" type="button" id="cancelar-edicion">Cancelar</button>'
                  : ''
              }
            </div>
          </form>
        </section>

        ${categoriasHTML()}

        <section class="panel" aria-labelledby="titulo-lista">
          <div class="panel__encabezado">
            <h2 id="titulo-lista">Tus gastos</h2>
            <p class="resumen-filtro" id="resumen-filtro">${resumenFiltroHTML()}</p>
          </div>
          ${
            estado.gastos.length > 0
              ? `<div class="filtros" id="filtros">
                  <label class="campo" for="filtro-texto">
                    <span>Buscar en la descripción</span>
                    <input id="filtro-texto" type="search" autocomplete="off" placeholder="Ej. almuerzo" value="${escaparHTML(
                      estado.filtro.texto,
                    )}" />
                  </label>
                  <label class="campo" for="filtro-categoria">
                    <span>Categoría</span>
                    <select id="filtro-categoria">
                      <option value="">Todas</option>
                      ${opcionesFiltro}
                    </select>
                  </label>
                  <label class="campo" for="filtro-orden">
                    <span>Ordenar por</span>
                    <select id="filtro-orden">${opcionesOrden}</select>
                  </label>
                </div>`
              : ''
          }
          <div id="lista-gastos">${listaHTML()}</div>
          ${
            estado.gastos.length > 0
              ? '<div class="acciones-lista"><button type="button" class="boton-secundario" id="exportar-csv">Descargar CSV</button></div>'
              : ''
          }
        </section>
      </main>
    `;
  }

  function manejarPresupuesto(evento) {
    evento.preventDefault();

    const resultado = validarPresupuesto(contenedor.querySelector('#presupuesto').value);
    if (!resultado.valido) {
      estado.aviso = { tipo: 'error', texto: resultado.mensaje };
      render();
      return;
    }

    estado.presupuesto = resultado.valor;
    estado.aviso = { tipo: 'exito', texto: 'Presupuesto guardado.' };
    guardarDatos();
    render();
  }

  function manejarGasto(evento) {
    evento.preventDefault();

    const monto = validarMonto(contenedor.querySelector('#monto').value);
    if (!monto.valido) {
      estado.aviso = { tipo: 'error', texto: monto.mensaje };
      render();
      return;
    }

    const categoria = contenedor.querySelector('#categoria').value;
    if (!CATEGORIAS.includes(categoria)) {
      estado.aviso = { tipo: 'error', texto: 'Elige una categoría válida.' };
      render();
      return;
    }

    const fecha = validarFecha(contenedor.querySelector('#fecha').value, hoy);
    if (!fecha.valido) {
      estado.aviso = { tipo: 'error', texto: fecha.mensaje };
      render();
      return;
    }

    const descripcion = contenedor.querySelector('#descripcion').value.trim();
    const editando = estado.editandoId !== null;

    if (editando) {
      estado.gastos = estado.gastos.map((gasto) =>
        gasto.id === estado.editandoId
          ? { ...gasto, monto: monto.valor, categoria, fecha: fecha.valor, descripcion }
          : gasto,
      );
      estado.editandoId = null;
    } else {
      estado.gastos.push({
        id: crearId(),
        monto: monto.valor,
        categoria,
        fecha: fecha.valor,
        descripcion,
      });
    }
    guardarDatos();

    if (totalGastado() > estado.presupuesto) {
      estado.aviso = {
        tipo: 'alerta',
        texto: 'Superaste el presupuesto. El gasto se guardó de todos modos.',
      };
    } else {
      estado.aviso = { tipo: 'exito', texto: editando ? 'Gasto actualizado.' : 'Gasto registrado.' };
    }

    estado.borrador = borradorVacio();
    render(false);
  }

  function empezarEdicion(id) {
    const gasto = estado.gastos.find((item) => item.id === id);
    if (!gasto) return;

    capturarFormulario();
    estado.editandoId = id;
    estado.aviso = null;
    estado.borrador = {
      presupuesto: estado.borrador.presupuesto,
      monto: String(gasto.monto),
      categoria: gasto.categoria,
      fecha: gasto.fecha,
      descripcion: gasto.descripcion,
    };
    render(false);
    const campo = contenedor.querySelector('#monto');
    campo?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    campo?.focus?.({ preventScroll: true });
  }

  function cancelarEdicion() {
    estado.editandoId = null;
    estado.aviso = null;
    estado.borrador = borradorVacio();
    render(false);
  }

  function eliminarGasto(id) {
    const gasto = estado.gastos.find((item) => item.id === id);
    if (!gasto) return;

    const detalle = gasto.descripcion ? ` «${gasto.descripcion}»` : '';
    const confirmado = confirmar(
      `¿Eliminar el gasto de ${formatearCOP(gasto.monto)}${detalle}? Esta acción no se puede deshacer.`,
    );
    if (!confirmado) return;

    estado.gastos = estado.gastos.filter((item) => item.id !== id);
    if (estado.editandoId === id) {
      estado.editandoId = null;
      estado.borrador = borradorVacio();
      render(false);
    }
    estado.aviso = { tipo: 'exito', texto: 'Gasto eliminado.' };
    guardarDatos();
    render();
  }

  function alternarTema() {
    estado.tema = estado.tema === 'oscuro' ? 'claro' : 'oscuro';
    guardarTema();
    render();
  }

  function exportarCSV() {
    const URLNavegador = ventana?.URL;
    if (typeof Blob === 'undefined' || typeof URLNavegador?.createObjectURL !== 'function') return;

    const blob = new Blob(['\ufeff', generarCSV(estado.gastos)], { type: 'text/csv;charset=utf-8' });
    const enlace = documento.createElement('a');
    enlace.href = URLNavegador.createObjectURL(blob);
    enlace.download = `gastos-${hoy}.csv`;
    documento.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    ventana.setTimeout(() => URLNavegador.revokeObjectURL(enlace.href), 1000);
  }

  /** Actualiza solo la lista (sin perder el foco del cuadro de búsqueda). */
  function actualizarLista() {
    const lista = contenedor.querySelector('#lista-gastos');
    if (lista) lista.innerHTML = listaHTML();
    const resumen = contenedor.querySelector('#resumen-filtro');
    if (resumen) resumen.textContent = resumenFiltroHTML();
    conectarEventosLista();
  }

  function conectarEventosLista() {
    contenedor.querySelectorAll('[data-accion="eliminar"]').forEach((boton) => {
      boton.addEventListener('click', () => eliminarGasto(boton.dataset.id));
    });
    contenedor.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
      boton.addEventListener('click', () => empezarEdicion(boton.dataset.id));
    });
  }

  function conectarEventos() {
    contenedor.querySelector('#form-presupuesto')?.addEventListener('submit', manejarPresupuesto);
    contenedor.querySelector('#form-gasto')?.addEventListener('submit', manejarGasto);
    contenedor.querySelector('#boton-tema')?.addEventListener('click', alternarTema);
    contenedor.querySelector('#cancelar-edicion')?.addEventListener('click', cancelarEdicion);
    contenedor.querySelector('#exportar-csv')?.addEventListener('click', exportarCSV);

    for (const id of ['presupuesto', 'monto']) {
      contenedor.querySelector(`#${id}`)?.addEventListener('input', (evento) => {
        const vista = contenedor.querySelector(`[data-vista-de="${id}"]`);
        if (vista) vista.textContent = vistaMonto(evento.target.value);
      });
    }

    contenedor.querySelector('#filtro-texto')?.addEventListener('input', (evento) => {
      estado.filtro.texto = evento.target.value;
      actualizarLista();
    });
    contenedor.querySelector('#filtro-categoria')?.addEventListener('change', (evento) => {
      estado.filtro.categoria = evento.target.value;
      actualizarLista();
    });
    contenedor.querySelector('#filtro-orden')?.addEventListener('change', (evento) => {
      estado.filtro.orden = evento.target.value;
      actualizarLista();
    });

    conectarEventosLista();
  }

  function render(capturar = true) {
    if (capturar) capturarFormulario();
    aplicarTema();
    contenedor.innerHTML = plantilla();
    conectarEventos();
  }

  render();
  return contenedor;
}

const contenedorInicial = typeof document !== 'undefined' ? document.querySelector('#app') : null;

if (contenedorInicial) {
  renderizarApp(contenedorInicial);
}
