import { beforeEach, describe, expect, it } from 'vitest';
import { generarCSV, ordenarGastos, renderizarApp, totalesPorCategoria } from './main.js';

const HOY = '2026-11-26';

function abrirApp(opciones = {}) {
  const contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  renderizarApp(contenedor, { hoy: HOY, ...opciones });
  return contenedor;
}

function enviar(contenedor, selector) {
  contenedor
    .querySelector(selector)
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function guardarPresupuesto(contenedor, valor) {
  contenedor.querySelector('#presupuesto').value = String(valor);
  enviar(contenedor, '#form-presupuesto');
}

function registrarGasto(contenedor, { monto, categoria, fecha = '2026-11-20', descripcion = '' }) {
  contenedor.querySelector('#monto').value = String(monto);
  contenedor.querySelector('#categoria').value = categoria;
  contenedor.querySelector('#fecha').value = fecha;
  contenedor.querySelector('#descripcion').value = descripcion;
  enviar(contenedor, '#form-gasto');
}

function filas(contenedor) {
  return [...contenedor.querySelectorAll('#lista-gastos li')];
}

function cambiar(contenedor, selector, valor, evento = 'change') {
  const campo = contenedor.querySelector(selector);
  campo.value = valor;
  campo.dispatchEvent(new Event(evento, { bubbles: true }));
}

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  document.documentElement.removeAttribute('data-tema');
});

describe('despliegue: rutas relativas', () => {
  it('el build usa base relativa para funcionar en GitHub Pages', async () => {
    const { readFileSync } = await import('node:fs');
    const config = readFileSync('vite.config.js', 'utf8');
    expect(config).toMatch(/base:\s*['"]\.\/['"]/);
  });
});

describe('orden de la lista', () => {
  it('muestra primero el gasto más reciente', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 1000, categoria: 'Comida', fecha: '2026-11-01', descripcion: 'viejo' });
    registrarGasto(c, { monto: 2000, categoria: 'Comida', fecha: '2026-11-20', descripcion: 'nuevo' });

    expect(filas(c)[0].textContent).toContain('nuevo');
    expect(filas(c)[1].textContent).toContain('viejo');
  });

  it('permite ordenar por monto de mayor a menor', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 1000, categoria: 'Comida', descripcion: 'barato' });
    registrarGasto(c, { monto: 9000, categoria: 'Hogar', descripcion: 'caro' });
    cambiar(c, '#filtro-orden', 'menor');

    expect(filas(c)[0].textContent).toContain('barato');
    cambiar(c, '#filtro-orden', 'mayor');
    expect(filas(c)[0].textContent).toContain('caro');
  });

  it('ordenarGastos no modifica el arreglo original', () => {
    const original = [
      { fecha: '2026-11-01', monto: 1 },
      { fecha: '2026-11-05', monto: 2 },
    ];
    ordenarGastos(original);
    expect(original[0].monto).toBe(1);
  });
});

describe('filtros', () => {
  it('filtra por categoría y muestra el subtotal', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 10000, categoria: 'Comida' });
    registrarGasto(c, { monto: 5000, categoria: 'Ocio' });
    registrarGasto(c, { monto: 7000, categoria: 'Comida' });

    cambiar(c, '#filtro-categoria', 'Comida');

    expect(filas(c)).toHaveLength(2);
    expect(c.querySelector('#resumen-filtro').textContent).toContain('$ 17.000');
    expect(c.querySelector('#total-gastado').textContent).toBe('$ 22.000');
  });

  it('busca por texto en la descripción sin distinguir mayúsculas', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 10000, categoria: 'Comida', descripcion: 'Almuerzo' });
    registrarGasto(c, { monto: 3000, categoria: 'Transporte', descripcion: 'Bus' });

    cambiar(c, '#filtro-texto', 'almu', 'input');

    expect(filas(c)).toHaveLength(1);
    expect(filas(c)[0].textContent).toContain('Almuerzo');
  });

  it('avisa cuando ningún gasto coincide', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 10000, categoria: 'Comida', descripcion: 'Almuerzo' });

    cambiar(c, '#filtro-texto', 'zzz', 'input');

    expect(filas(c)).toHaveLength(0);
    expect(c.querySelector('#sin-resultados').textContent).toContain('Ningún gasto coincide');
    expect(c.querySelector('#estado-vacio')).toBeNull();
  });

  it('conserva el filtro al registrar otro gasto', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 10000, categoria: 'Comida' });
    cambiar(c, '#filtro-categoria', 'Comida');
    registrarGasto(c, { monto: 4000, categoria: 'Ocio' });

    expect(c.querySelector('#filtro-categoria').value).toBe('Comida');
    expect(filas(c)).toHaveLength(1);
  });
});

describe('editar un gasto', () => {
  it('carga el gasto en el formulario y guarda los cambios', () => {
    const c = abrirApp();
    guardarPresupuesto(c, 500000);
    registrarGasto(c, { monto: 25000, categoria: 'Comida', descripcion: 'Almuerzo' });

    c.querySelector('[data-accion="editar"]').click();

    expect(c.querySelector('#titulo-registro').textContent).toBe('Editar gasto');
    expect(c.querySelector('#monto').value).toBe('25000');
    expect(c.querySelector('#categoria').value).toBe('Comida');

    c.querySelector('#monto').value = '30000';
    c.querySelector('#categoria').value = 'Ocio';
    enviar(c, '#form-gasto');

    expect(filas(c)).toHaveLength(1);
    expect(filas(c)[0].textContent).toContain('$ 30.000');
    expect(filas(c)[0].textContent).toContain('Ocio');
    expect(c.querySelector('#total-gastado').textContent).toBe('$ 30.000');
    expect(c.querySelector('#queda').textContent).toBe('$ 470.000');
    expect(c.querySelector('#titulo-registro').textContent).toBe('Registrar un gasto');
  });

  it('aplica las mismas reglas de validación al editar', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 25000, categoria: 'Comida' });
    c.querySelector('[data-accion="editar"]').click();

    c.querySelector('#monto').value = '0';
    enviar(c, '#form-gasto');

    expect(c.querySelector('#mensaje').textContent).not.toBe('');
    expect(c.querySelector('#total-gastado').textContent).toBe('$ 25.000');
  });

  it('cancelar la edición no cambia el gasto', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 25000, categoria: 'Comida' });
    c.querySelector('[data-accion="editar"]').click();
    c.querySelector('#monto').value = '99999';
    c.querySelector('#cancelar-edicion').click();

    expect(c.querySelector('#total-gastado').textContent).toBe('$ 25.000');
    expect(c.querySelector('#monto').value).toBe('');
  });

  it('conserva la edición al recargar', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 25000, categoria: 'Comida' });
    c.querySelector('[data-accion="editar"]').click();
    c.querySelector('#monto').value = '26000';
    enviar(c, '#form-gasto');
    c.remove();

    const recargada = abrirApp();
    expect(recargada.querySelector('#total-gastado').textContent).toBe('$ 26.000');
  });
});

describe('barra de progreso y categorías', () => {
  it('muestra el porcentaje del presupuesto usado', () => {
    const c = abrirApp();
    guardarPresupuesto(c, 100000);
    registrarGasto(c, { monto: 25000, categoria: 'Comida' });

    expect(c.querySelector('#progreso').textContent).toContain('25 %');
    expect(c.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('25');
  });

  it('limita la barra al 100 % pero indica que se superó el presupuesto', () => {
    const c = abrirApp();
    guardarPresupuesto(c, 10000);
    registrarGasto(c, { monto: 15000, categoria: 'Comida' });

    expect(c.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('100');
    expect(c.querySelector('#progreso').textContent).toContain('Superaste');
  });

  it('pide definir el presupuesto cuando es 0', () => {
    const c = abrirApp();
    expect(c.querySelector('#progreso').textContent).toContain('Define un presupuesto');
  });

  it('suma lo gastado por categoría', () => {
    const gastos = [
      { categoria: 'Comida', monto: 10000 },
      { categoria: 'Comida', monto: 5000 },
      { categoria: 'Ocio', monto: 2000 },
    ];
    expect(totalesPorCategoria(gastos)).toEqual([
      { categoria: 'Comida', cantidad: 2, total: 15000 },
      { categoria: 'Ocio', cantidad: 1, total: 2000 },
    ]);
  });

  it('muestra la lista de gastos por categoría con porcentajes', () => {
    const c = abrirApp();
    registrarGasto(c, { monto: 30000, categoria: 'Comida' });
    registrarGasto(c, { monto: 10000, categoria: 'Ocio' });

    const texto = c.querySelector('#por-categoria').textContent;
    expect(texto).toContain('$ 30.000 · 75 %');
    expect(texto).toContain('$ 10.000 · 25 %');
  });
});

describe('vista previa del monto y fecha por defecto', () => {
  it('formatea el monto mientras se escribe', () => {
    const c = abrirApp();
    cambiar(c, '#monto', '1250000', 'input');
    expect(c.querySelector('[data-vista-de="monto"]').textContent).toBe('$ 1.250.000');
  });

  it('propone la fecha de hoy en el formulario', () => {
    const c = abrirApp();
    expect(c.querySelector('#fecha').value).toBe(HOY);
  });
});

describe('exportar CSV', () => {
  it('genera encabezado y filas, escapando comillas y punto y coma', () => {
    const csv = generarCSV([
      { fecha: '2026-11-20', categoria: 'Comida', monto: 25000, descripcion: 'Pan; "integral"' },
      { fecha: '2026-11-10', categoria: 'Ocio', monto: 5000, descripcion: '' },
    ]);
    const lineas = csv.split('\r\n');

    expect(lineas[0]).toBe('Fecha;Categoría;Monto (COP);Descripción');
    expect(lineas[1]).toBe('2026-11-10;Ocio;5000;');
    expect(lineas[2]).toBe('2026-11-20;Comida;25000;"Pan; ""integral"""');
  });

  it('muestra el botón solo cuando hay gastos', () => {
    const c = abrirApp();
    expect(c.querySelector('#exportar-csv')).toBeNull();
    registrarGasto(c, { monto: 1000, categoria: 'Otros' });
    expect(c.querySelector('#exportar-csv')).not.toBeNull();
  });
});
