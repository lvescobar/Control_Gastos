import { beforeEach, describe, expect, it } from 'vitest';
import { renderizarApp } from './main.js';

function abrirApp() {
  const contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  renderizarApp(contenedor, { hoy: '2026-11-26' });
  return contenedor;
}

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  document.documentElement.removeAttribute('data-tema');
});

describe('CA-19: cambiar entre tema claro y tema oscuro', () => {
  it('empieza en tema claro y alterna al oscuro y de vuelta', () => {
    const contenedor = abrirApp();

    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(contenedor.querySelector('#boton-tema')).not.toBeNull();

    contenedor.querySelector('#boton-tema').click();
    expect(document.documentElement.dataset.tema).toBe('oscuro');
    expect(localStorage.getItem('control-gastos:tema')).toBe('oscuro');

    contenedor.querySelector('#boton-tema').click();
    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(localStorage.getItem('control-gastos:tema')).toBe('claro');
  });

  it('conserva el tema oscuro al volver a abrir la página', () => {
    localStorage.setItem('control-gastos:tema', 'oscuro');

    abrirApp();

    expect(document.documentElement.dataset.tema).toBe('oscuro');
  });
});
