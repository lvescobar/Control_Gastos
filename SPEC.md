# Control de gastos

## Objetivo

Registrar gastos y saber cuánto queda del presupuesto mensual.

Para quién es el producto y qué problema resuelve está en [docs/01-contexto.md](docs/01-contexto.md). Este documento no repite ese contexto: describe lo que se debe poder hacer y cómo se comprueba.

## Alcance

La persona puede:

- Registrar un gasto.
- Ver la lista de gastos.
- Eliminar un gasto.
- Definir el presupuesto mensual.
- Ver el total gastado y lo que queda del presupuesto.

La plataforma es intuitiva y responsive, y tiene tema claro y tema oscuro, ambos en tonos rosados y morados.

## Fuera de alcance

- Inicio de sesión (login).
- Servidor, base de datos externa o backend.
- Gráficas.
- Conexión con bancos.

## Reglas de negocio

- El monto de un gasto es un número entero mayor que 0, en pesos colombianos (COP). El cero, los negativos y los decimales no son válidos.
- Todo monto se muestra sin decimales, con punto para separar los miles y un espacio después del signo de pesos. La forma es `$ 1.250.000`. El cero se muestra como `$ 0`.
- Lo que queda es el presupuesto mensual menos el total gastado. Si el total gastado es mayor que el presupuesto, lo que queda se muestra en negativo con el mismo formato, por ejemplo `-$ 10.000`.
- Cada gasto tiene una categoría. Solo puede ser una de estas: Comida, Transporte, Hogar, Ocio u Otros.
- La fecha es obligatoria. Se acepta la fecha del día o una anterior. No se acepta una fecha futura.
- La descripción es un texto opcional. Un gasto se puede guardar con descripción o sin ella.
- El presupuesto y los gastos se conservan al recargar la página. Esa conservación ocurre en el navegador, en localStorage.
- Si un gasto hace que el total gastado supere el presupuesto, se muestra una alerta y el gasto sí se guarda.
- Eliminar un gasto pide confirmación. Si la persona no confirma, el gasto sigue igual. Si confirma, el gasto se borra y no se puede recuperar.
- Si no hay gastos, se muestra el mensaje: «Todavía no hay gastos.»
- La plataforma es intuitiva: los textos están en español y, al abrirla, se ve sin instrucciones adicionales dónde definir el presupuesto, dónde registrar un gasto, el total gastado, lo que queda y la lista de gastos.
- La plataforma es responsive: con un ancho de 375 px y con un ancho de 1280 px no aparece desplazamiento horizontal, y el presupuesto, el registro de un gasto, el total gastado y lo que queda siguen visibles.
- Hay un control visible para pasar de tema claro a tema oscuro, y al revés. El tema claro usa fondo claro con acentos rosados y morados. El tema oscuro usa fondo oscuro con acentos rosados y morados.

## Criterios de aceptación

- **CA-01. Registrar un gasto válido**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se registra un gasto de $ 25.000, categoría Comida, fecha 20 de noviembre de 2026 y descripción «Almuerzo».
  - Entonces el gasto aparece en la lista con esos datos, el total gastado pasa de $ 0 a $ 25.000 y lo que queda es $ 475.000.

- **CA-02. Rechazar el monto cero**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se intenta registrar un gasto de monto 0, categoría Comida y fecha 20 de noviembre de 2026.
  - Entonces se muestra un error, el gasto no aparece en la lista y el total gastado sigue en $ 0.

- **CA-03. Rechazar un monto negativo**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se intenta registrar un gasto de monto -5000, categoría Transporte y fecha 20 de noviembre de 2026.
  - Entonces se muestra un error, el gasto no aparece en la lista y el total gastado sigue en $ 0.

- **CA-04. Rechazar un monto con decimales**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se intenta registrar un gasto de monto 20,5 (veinte pesos con cincuenta centavos), categoría Ocio y fecha 20 de noviembre de 2026.
  - Entonces se muestra un error, el gasto no aparece en la lista y el total gastado sigue en $ 0.

- **CA-05. Rechazar un gasto sin fecha**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se intenta registrar un gasto de $ 10.000, categoría Comida, sin fecha.
  - Entonces se muestra un error, el gasto no aparece en la lista y el total gastado sigue en $ 0.

- **CA-06. Rechazar una fecha futura**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se intenta registrar un gasto de $ 10.000, categoría Otros, con una fecha posterior al día de la prueba. Ejemplo: si la prueba es el 26 de noviembre de 2026, la fecha usada es el 27 de noviembre de 2026.
  - Entonces se muestra un error, el gasto no aparece en la lista y el total gastado sigue en $ 0.

- **CA-07. Aceptar la fecha del día**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se registra un gasto de $ 10.000, categoría Otros, con la fecha del mismo día de la prueba. Ejemplo: el 26 de noviembre de 2026, si se prueba ese día.
  - Entonces el gasto aparece en la lista y el total gastado es $ 10.000.

- **CA-08. Avisar al superar el presupuesto y guardar el gasto**
  - Dado que el presupuesto mensual es $ 100.000 y ya hay dos gastos que suman $ 90.000: $ 50.000 en Comida y $ 40.000 en Transporte, ambos del 10 de noviembre de 2026.
  - Cuando se registra un gasto nuevo de $ 20.000, categoría Ocio, fecha 20 de noviembre de 2026.
  - Entonces se muestra una alerta que indica que se superó el presupuesto, el gasto de $ 20.000 sí aparece en la lista, el total gastado queda en $ 110.000 y lo que queda queda en -$ 10.000.

- **CA-09. Conservar los datos al recargar**
  - Dado que el presupuesto mensual es $ 500.000 y hay un gasto de $ 25.000, categoría Comida, fecha 20 de noviembre de 2026 y descripción «Almuerzo».
  - Cuando se recarga la página.
  - Entonces el presupuesto sigue en $ 500.000, el gasto sigue en la lista, el total gastado sigue en $ 25.000 y lo que queda sigue en $ 475.000.

- **CA-10. Eliminar un gasto al confirmar**
  - Dado que el presupuesto mensual es $ 200.000 y hay dos gastos: $ 30.000 en Ocio, descripción «Cine», y $ 10.000 en Transporte, ambos del 18 de noviembre de 2026. El total gastado es $ 40.000 y lo que queda es $ 160.000.
  - Cuando se elimina el gasto de Ocio y se confirma.
  - Entonces ese gasto desaparece, el de Transporte sigue en la lista, el total gastado queda en $ 10.000 y lo que queda queda en $ 190.000. Al recargar la página, el gasto de Ocio no vuelve.

- **CA-11. No eliminar si no se confirma**
  - Dado que el gasto de $ 30.000 en Ocio, descripción «Cine», del 18 de noviembre de 2026, está en la lista y el total gastado es $ 40.000.
  - Cuando se pide eliminar ese gasto y no se confirma.
  - Entonces el gasto sigue en la lista y el total gastado sigue en $ 40.000.

- **CA-12. Mostrar la moneda como $ 1.250.000**
  - Dado que se define un presupuesto de 1250000 pesos y se registra un gasto de 1250000 pesos, categoría Hogar, fecha 20 de noviembre de 2026.
  - Cuando se miran el presupuesto, el gasto y el total gastado.
  - Entonces los tres se ven exactamente como `$ 1.250.000`, sin decimales.

- **CA-13. Guardar un gasto con descripción**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se registra un gasto de $ 18.000, categoría Comida, fecha 20 de noviembre de 2026 y descripción «Almuerzo en la cafetería».
  - Entonces el gasto aparece en la lista y se ve el texto «Almuerzo en la cafetería».

- **CA-14. Guardar un gasto sin descripción**
  - Dado que no hay gastos y el presupuesto mensual es $ 500.000.
  - Cuando se registra un gasto de $ 8.000, categoría Transporte, fecha 20 de noviembre de 2026, y se deja la descripción vacía.
  - Entonces el gasto aparece en la lista, la descripción queda vacía y el total gastado es $ 8.000.

- **CA-15. Mostrar el estado vacío**
  - Dado que no hay gastos registrados.
  - Cuando se abre la página.
  - Entonces se muestra el mensaje «Todavía no hay gastos.» y el total gastado es $ 0.

- **CA-16. Usar solo las categorías definidas**
  - Dado que se va a registrar un gasto.
  - Cuando se elige la categoría.
  - Entonces las únicas opciones son Comida, Transporte, Hogar, Ocio y Otros. Al guardar un gasto de $ 12.000 en Hogar, con fecha 20 de noviembre de 2026, la lista muestra la categoría Hogar.

- **CA-17. Abrir una plataforma intuitiva**
  - Dado que se abre la página.
  - Cuando se mira la primera pantalla, sin instrucciones adicionales.
  - Entonces los textos están en español y se distingue dónde definir el presupuesto, dónde registrar un gasto, el total gastado, lo que queda y la lista de gastos (o el mensaje «Todavía no hay gastos.»).

- **CA-18. Verse bien en teléfono y en computador**
  - Dado que la página está abierta.
  - Cuando se consulta con un ancho de 375 px y, por separado, con un ancho de 1280 px.
  - Entonces no hay desplazamiento horizontal de la página, y siguen visibles el presupuesto, el registro de un gasto, el total gastado y lo que queda.

- **CA-19. Cambiar entre tema claro y tema oscuro**
  - Dado que la página está abierta.
  - Cuando se elige el tema claro.
  - Entonces el fondo es claro y los acentos visibles, como botones o títulos, usan tonos rosados y morados.
  - Cuando se elige el tema oscuro.
  - Entonces el fondo es oscuro y los acentos visibles usan tonos rosados y morados, y se puede volver al tema claro.

## Preguntas abiertas

Ninguna.
