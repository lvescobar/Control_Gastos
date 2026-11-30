import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIAS, renderizarApp } from './main.js';

const HOY = '2026-11-26';

function abrirApp(opciones = {}) {
  const contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  renderizarApp(contenedor, { hoy: HOY, ...opciones });
  return contenedor;
}

function recargar(contenedor, opciones = {}) {
  contenedor.remove();
  return abrirApp(opciones);
}

function guardarPresupuesto(contenedor, valor) {
  contenedor.querySelector('#presupuesto').value = String(valor);
  contenedor
    .querySelector('#form-presupuesto')
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function registrarGasto(contenedor, { monto, categoria, fecha = '2026-11-20', descripcion = '' }) {
  contenedor.querySelector('#monto').value = String(monto);
  contenedor.querySelector('#categoria').value = categoria;
  contenedor.querySelector('#fecha').value = fecha;
  contenedor.querySelector('#descripcion').value = descripcion;
  contenedor
    .querySelector('#form-gasto')
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function gastosEnLista(contenedor) {
  return [...contenedor.querySelectorAll('#lista-gastos li')];
}

function textoDe(contenedor, selector) {
  return contenedor.querySelector(selector)?.textContent.trim() ?? '';
}

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  document.documentElement.removeAttribute('data-tema');
});

describe('CA-01: registrar un gasto válido', () => {
  it('agrega el gasto a la lista y actualiza el total y lo que queda', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 500000);

    registrarGasto(contenedor, {
      monto: 25000,
      categoria: 'Comida',
      fecha: '2026-11-20',
      descripcion: 'Almuerzo',
    });

    const [gasto] = gastosEnLista(contenedor);
    expect(gasto).toBeDefined();
    expect(gasto.textContent).toContain('$ 25.000');
    expect(gasto.textContent).toContain('Comida');
    expect(gasto.textContent).toContain('20/11/2026');
    expect(gasto.textContent).toContain('Almuerzo');
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 25.000');
    expect(textoDe(contenedor, '#queda')).toBe('$ 475.000');
  });
});

describe('CA-02 a CA-06: rechazar gastos inválidos', () => {
  const casos = [
    { ca: 'CA-02', nombre: 'el monto cero', datos: { monto: 0, categoria: 'Comida', fecha: '2026-11-20' } },
    { ca: 'CA-03', nombre: 'un monto negativo', datos: { monto: -5000, categoria: 'Transporte', fecha: '2026-11-20' } },
    { ca: 'CA-04', nombre: 'un monto con decimales', datos: { monto: '20,5', categoria: 'Ocio', fecha: '2026-11-20' } },
    { ca: 'CA-05', nombre: 'un gasto sin fecha', datos: { monto: 10000, categoria: 'Comida', fecha: '' } },
    { ca: 'CA-06', nombre: 'una fecha futura', datos: { monto: 10000, categoria: 'Otros', fecha: '2026-11-27' } },
  ];

  for (const caso of casos) {
    it(`${caso.ca} rechaza ${caso.nombre}`, () => {
      const contenedor = abrirApp();
      guardarPresupuesto(contenedor, 500000);

      registrarGasto(contenedor, caso.datos);

      expect(textoDe(contenedor, '#mensaje')).not.toBe('');
      expect(gastosEnLista(contenedor)).toHaveLength(0);
      expect(textoDe(contenedor, '#total-gastado')).toBe('$ 0');
      expect(textoDe(contenedor, '#estado-vacio')).toBe('Todavía no hay gastos.');
    });
  }
});

describe('CA-07: aceptar la fecha del día', () => {
  it('registra un gasto con la fecha de hoy', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 500000);

    registrarGasto(contenedor, { monto: 10000, categoria: 'Otros', fecha: HOY });

    expect(gastosEnLista(contenedor)).toHaveLength(1);
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 10.000');
  });
});

describe('CA-08: avisar al superar el presupuesto', () => {
  it('muestra una alerta y guarda el gasto que supera el presupuesto', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 100000);

    registrarGasto(contenedor, { monto: 50000, categoria: 'Comida', fecha: '2026-11-10' });
    registrarGasto(contenedor, { monto: 40000, categoria: 'Transporte', fecha: '2026-11-10' });
    registrarGasto(contenedor, { monto: 20000, categoria: 'Ocio', fecha: '2026-11-20' });

    expect(textoDe(contenedor, '#mensaje')).toMatch(/superaste el presupuesto/i);
    expect(gastosEnLista(contenedor)).toHaveLength(3);
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 110.000');
    expect(textoDe(contenedor, '#queda')).toBe('-$ 10.000');
  });
});

describe('CA-09: conservar los datos al recargar', () => {
  it('mantiene presupuesto, gastos y totales después de recargar', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 500000);
    registrarGasto(contenedor, {
      monto: 25000,
      categoria: 'Comida',
      fecha: '2026-11-20',
      descripcion: 'Almuerzo',
    });

    const recargada = recargar(contenedor);

    expect(textoDe(recargada, '#presupuesto-actual')).toBe('$ 500.000');
    expect(gastosEnLista(recargada)).toHaveLength(1);
    expect(recargada.querySelector('#lista-gastos').textContent).toContain('Almuerzo');
    expect(textoDe(recargada, '#total-gastado')).toBe('$ 25.000');
    expect(textoDe(recargada, '#queda')).toBe('$ 475.000');
  });
});

describe('CA-10: eliminar un gasto al confirmar', () => {
  it('borra el gasto confirmado y actualiza los totales', () => {
    const confirmar = vi.fn(() => true);
    const contenedor = abrirApp({ confirmar });
    guardarPresupuesto(contenedor, 200000);
    registrarGasto(contenedor, {
      monto: 30000,
      categoria: 'Ocio',
      fecha: '2026-11-18',
      descripcion: 'Cine',
    });
    registrarGasto(contenedor, { monto: 10000, categoria: 'Transporte', fecha: '2026-11-18' });
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 40.000');

    const ocio = gastosEnLista(contenedor).find((item) => item.textContent.includes('Ocio'));
    ocio.querySelector('button[data-accion="eliminar"]').click();

    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(gastosEnLista(contenedor)).toHaveLength(1);
    expect(gastosEnLista(contenedor)[0].textContent).toContain('Transporte');
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 10.000');
    expect(textoDe(contenedor, '#queda')).toBe('$ 190.000');

    const recargada = recargar(contenedor, { confirmar });
    expect(gastosEnLista(recargada)).toHaveLength(1);
    expect(recargada.querySelector('#lista-gastos').textContent).not.toContain('Cine');
    expect(recargada.querySelector('#lista-gastos').textContent).not.toContain('Ocio');
  });
});

describe('CA-11: no eliminar si no se confirma', () => {
  it('mantiene el gasto cuando la confirmación se rechaza', () => {
    const confirmar = vi.fn(() => false);
    const contenedor = abrirApp({ confirmar });
    guardarPresupuesto(contenedor, 200000);
    registrarGasto(contenedor, {
      monto: 30000,
      categoria: 'Ocio',
      fecha: '2026-11-18',
      descripcion: 'Cine',
    });
    registrarGasto(contenedor, { monto: 10000, categoria: 'Transporte', fecha: '2026-11-18' });
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 40.000');

    const ocio = gastosEnLista(contenedor).find((item) => item.textContent.includes('Ocio'));
    ocio.querySelector('button[data-accion="eliminar"]').click();

    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(gastosEnLista(contenedor)).toHaveLength(2);
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 40.000');
  });
});

describe('CA-12: mostrar la moneda como $ 1.250.000', () => {
  it('muestra presupuesto, gasto y total sin decimales ni errores de formato', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 1250000);
    registrarGasto(contenedor, { monto: 1250000, categoria: 'Hogar', fecha: '2026-11-20' });

    expect(textoDe(contenedor, '#presupuesto-actual')).toBe('$ 1.250.000');
    expect(gastosEnLista(contenedor)[0].querySelector('.gasto__monto').textContent).toBe('$ 1.250.000');
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 1.250.000');
    expect(textoDe(contenedor, '#queda')).toBe('$ 0');
  });
});

describe('CA-13: guardar un gasto con descripción', () => {
  it('muestra la descripción en la lista', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 500000);

    registrarGasto(contenedor, {
      monto: 18000,
      categoria: 'Comida',
      fecha: '2026-11-20',
      descripcion: 'Almuerzo en la cafetería',
    });

    expect(gastosEnLista(contenedor)[0].textContent).toContain('Almuerzo en la cafetería');
  });
});

describe('CA-14: guardar un gasto sin descripción', () => {
  it('guarda el gasto con la descripción vacía', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 500000);

    registrarGasto(contenedor, {
      monto: 8000,
      categoria: 'Transporte',
      fecha: '2026-11-20',
      descripcion: '',
    });

    const [gasto] = gastosEnLista(contenedor);
    expect(gasto).toBeDefined();
    expect(gasto.querySelector('.gasto__descripcion')).toBeNull();
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 8.000');
  });
});

describe('CA-15: mostrar el estado vacío', () => {
  it('muestra el mensaje de estado vacío y el total en cero', () => {
    const contenedor = abrirApp();

    expect(textoDe(contenedor, '#estado-vacio')).toBe('Todavía no hay gastos.');
    expect(gastosEnLista(contenedor)).toHaveLength(0);
    expect(textoDe(contenedor, '#total-gastado')).toBe('$ 0');
  });
});

describe('CA-16: usar solo las categorías definidas', () => {
  it('ofrece exactamente las cinco categorías y guarda la elegida', () => {
    const contenedor = abrirApp();

    const opciones = [...contenedor.querySelectorAll('#categoria option')]
      .map((opcion) => opcion.value)
      .filter(Boolean);
    expect(opciones).toEqual(CATEGORIAS);

    guardarPresupuesto(contenedor, 500000);
    registrarGasto(contenedor, { monto: 12000, categoria: 'Hogar', fecha: '2026-11-20' });

    expect(gastosEnLista(contenedor)[0].textContent).toContain('Hogar');
  });
});

describe('presupuesto', () => {
  it('rechaza un presupuesto inválido y conserva el anterior', () => {
    const contenedor = abrirApp();
    guardarPresupuesto(contenedor, 500000);

    guardarPresupuesto(contenedor, '-100');
    expect(textoDe(contenedor, '#mensaje')).not.toBe('');
    expect(textoDe(contenedor, '#presupuesto-actual')).toBe('$ 500.000');

    guardarPresupuesto(contenedor, '12,5');
    expect(textoDe(contenedor, '#mensaje')).not.toBe('');
    expect(textoDe(contenedor, '#presupuesto-actual')).toBe('$ 500.000');
  });
});
