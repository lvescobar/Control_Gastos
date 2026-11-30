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
    borrador: {
      presupuesto: datos.presupuesto > 0 ? String(datos.presupuesto) : '',
      monto: '',
      categoria: '',
      fecha: '',
      descripcion: '',
    },
  };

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

  function itemGasto(gasto) {
    const descripcion = gasto.descripcion
      ? `<span class="gasto__descripcion">${escaparHTML(gasto.descripcion)}</span>`
      : '';

    return `
      <li class="gasto" data-id="${escaparHTML(gasto.id)}">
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
        <button
          type="button"
          class="boton-eliminar"
          data-accion="eliminar"
          data-id="${escaparHTML(gasto.id)}"
          aria-label="Eliminar gasto de ${formatearCOP(gasto.monto)}"
        >
          Eliminar
        </button>
      </li>
    `;
  }

  function plantilla() {
    const total = totalGastado();
    const queda = estado.presupuesto - total;
    const esOscuro = estado.tema === 'oscuro';

    const aviso = estado.aviso
      ? `<p id="mensaje" class="mensaje mensaje--${estado.aviso.tipo}" role="alert">${escaparHTML(
          estado.aviso.texto,
        )}</p>`
      : '<p id="mensaje" class="mensaje" role="alert"></p>';

    const opcionesCategoria = CATEGORIAS.map((categoria) => {
      const seleccionada = estado.borrador.categoria === categoria ? ' selected' : '';
      return `<option value="${categoria}"${seleccionada}>${categoria}</option>`;
    }).join('');

    const lista =
      estado.gastos.length > 0
        ? `<ul class="lista-gastos">${estado.gastos.map(itemGasto).join('')}</ul>`
        : `<p id="estado-vacio" class="estado-vacio">${TEXTO_SIN_GASTOS}</p>`;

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

        ${aviso}

        <section class="panel" aria-labelledby="titulo-registro">
          <h2 id="titulo-registro">Registrar un gasto</h2>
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
            <button class="boton boton--ancho" type="submit">Registrar gasto</button>
          </form>
        </section>

        <section class="panel" aria-labelledby="titulo-lista">
          <h2 id="titulo-lista">Tus gastos</h2>
          <div id="lista-gastos">${lista}</div>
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

    estado.gastos.push({
      id: crearId(),
      monto: monto.valor,
      categoria,
      fecha: fecha.valor,
      descripcion,
    });
    guardarDatos();

    if (totalGastado() > estado.presupuesto) {
      estado.aviso = {
        tipo: 'alerta',
        texto: 'Superaste el presupuesto. El gasto se guardó de todos modos.',
      };
    } else {
      estado.aviso = { tipo: 'exito', texto: 'Gasto registrado.' };
    }

    for (const selector of ['#monto', '#categoria', '#fecha', '#descripcion']) {
      contenedor.querySelector(selector).value = '';
    }

    render();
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
    estado.aviso = { tipo: 'exito', texto: 'Gasto eliminado.' };
    guardarDatos();
    render();
  }

  function alternarTema() {
    estado.tema = estado.tema === 'oscuro' ? 'claro' : 'oscuro';
    guardarTema();
    render();
  }

  function conectarEventos() {
    contenedor.querySelector('#form-presupuesto')?.addEventListener('submit', manejarPresupuesto);
    contenedor.querySelector('#form-gasto')?.addEventListener('submit', manejarGasto);
    contenedor.querySelector('#boton-tema')?.addEventListener('click', alternarTema);
    contenedor.querySelectorAll('[data-accion="eliminar"]').forEach((boton) => {
      boton.addEventListener('click', () => eliminarGasto(boton.dataset.id));
    });
  }

  function render() {
    capturarFormulario();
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
