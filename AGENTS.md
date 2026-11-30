# Control de gastos

## Propósito
Aplicación web para que estudiantes universitarios anoten los gastos del mes y vean cuánto les queda del presupuesto.

## Dónde está la información
- Contexto del producto: `docs/01-contexto.md`
- Qué construir y criterios de aceptación: `SPEC.md`

## Stack
- JavaScript con el DOM y CSS propio.
- Vite (desarrollo y build), Vitest con jsdom (pruebas).
- Se pueden añadir dependencias si se justifica; no cambiar el stack base sin pedir permiso.

## Comandos
- Ejecutar: `npm run dev`
- Probar: `npm test`
- Compilar: `npm run build`

## Límites
- No modificar `SPEC.md`, `docs/`, `plantillas/` ni `README.md`; son la fuente de verdad.
- No editar ni borrar pruebas existentes; añadir pruebas nuevas está permitido.
- No implementar nada de la sección «Fuera de alcance» de `SPEC.md` sin pedirlo antes.

## Reglas
- Antes de programar, leer `SPEC.md` y el criterio de aceptación que se va a cumplir.
- Toda funcionalidad nueva o corregida lleva su prueba en `src/*.test.js`.
- Los textos de la interfaz van en español.
- Ante una duda del `SPEC.md`, preguntar; no inventar reglas de negocio.

## Definición de terminado
- `npm test` pasa sin errores.
- `npm run build` termina sin errores.
- Los criterios de aceptación afectados de `SPEC.md` se cumplen.
