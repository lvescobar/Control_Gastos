import { describe, expect, it } from 'vitest';
import { fechaLocalISO, formatearCOP, formatearFecha } from './main.js';

describe('CA-12: formato de moneda en pesos colombianos', () => {
  it('muestra los miles con punto y sin decimales', () => {
    expect(formatearCOP(1250000)).toBe('$ 1.250.000');
    expect(formatearCOP(25000)).toBe('$ 25.000');
  });

  it('muestra el cero como $ 0', () => {
    expect(formatearCOP(0)).toBe('$ 0');
  });

  it('muestra los negativos con el signo antes del símbolo', () => {
    expect(formatearCOP(-10000)).toBe('-$ 10.000');
    expect(formatearCOP(-1250000)).toBe('-$ 1.250.000');
  });

  it('no muestra decimales', () => {
    expect(formatearCOP(1250.9)).toBe('$ 1.250');
  });
});

describe('fechas', () => {
  it('muestra la fecha como día/mes/año', () => {
    expect(formatearFecha('2026-11-20')).toBe('20/11/2026');
  });

  it('arma la fecha local en formato ISO sin desfase de zona horaria', () => {
    expect(fechaLocalISO(new Date(2026, 10, 20))).toBe('2026-11-20');
    expect(fechaLocalISO(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
