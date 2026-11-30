import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizarApp } from './main.js';

const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
const css = readFileSync(join(process.cwd(), 'src', 'style.css'), 'utf8');

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  document.documentElement.removeAttribute('data-tema');
});

describe('CA-17: abrir una plataforma intuitiva', () => {
  it('muestra en español las zonas de presupuesto, registro, total, lo que queda y lista', () => {
    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    renderizarApp(contenedor, { hoy: '2026-11-26' });

    const encabezados = [...contenedor.querySelectorAll('h1, h2')].map((titulo) =>
      titulo.textContent.trim(),
    );

    expect(html).toMatch(/lang="es"/);
    expect(encabezados).toContain('Control de gastos');
    expect(encabezados).toContain('Presupuesto mensual');
    expect(encabezados).toContain('Registrar un gasto');
    expect(encabezados).toContain('Total gastado');
    expect(encabezados).toContain('Lo que queda');
    expect(encabezados).toContain('Tus gastos');
  });
});

describe('CA-18: verse bien en teléfono y en computador', () => {
  it('declara el viewport móvil y estilos responsivos sin desbordes', () => {
    expect(html).toContain('width=device-width, initial-scale=1.0');
    expect(css).toMatch(/@media\s*\(max-width:\s*640px\)/);
    expect(css).toMatch(/\*\s*\{[^}]*box-sizing:\s*border-box/);
    expect(css).toMatch(/min-width:\s*0/);
  });
});

describe('CA-19: acentos rosados y morados en ambos temas', () => {
  it('define variables de tema claro y oscuro con tonos rosados y morados', () => {
    expect(css).toMatch(/:root\s*\{/);
    expect(css).toMatch(/:root\[data-tema=['"]oscuro['"]\]/);
    expect(css).toMatch(/#ec4899|#db2777|#f472b6|#be185d/i);
    expect(css).toMatch(/#8b5cf6|#7c3aed|#a855f7|#c084fc/i);
  });
});
