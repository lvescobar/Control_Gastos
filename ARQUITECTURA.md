# Arquitectura de Control de gastos

> Grafo generado a partir de `index.html`, `src/`, `vite.config.js`, `SPEC.md` y las pruebas.
> Estado verificado: **29 pruebas en 5 archivos, todas pasan**.
> Los diagramas usan Mermaid y se visualizan en GitHub, GitLab o con la extensión Markdown Preview Mermaid de VS Code.

## 1. Vista de contexto

```mermaid
flowchart LR
    PERSONA["Estudiante universitario"] -->|"usa en el navegador"| APP["SPA Control de gastos<br/>HTML + CSS + JavaScript"]
    APP -->|"lee y escribe"| LS[("localStorage<br/>control-gastos:datos<br/>control-gastos:tema")]
    VITE["Vite 8"] -->|"sirve en desarrollo<br/>y compila el build"| APP
    VITEST["Vitest 5 + jsdom"] -->|"prueba"| APP
```

La aplicación es 100 % cliente: no hay backend, base de datos externa, login ni conexión bancaria. La persistencia vive en `localStorage` y, si el navegador la bloquea, `main.js` cae a un almacén en memoria para no romper la sesión.

## 2. Dependencias de build y pruebas

```mermaid
flowchart LR
    IDX["index.html<br/>#app + script module"] -->|"carga"| MAIN["src/main.js"]
    MAIN -->|"importa"| CSS["src/style.css"]
    VITE["Vite 8"] -->|"dev / build"| IDX
    VITEST["Vitest 5"] -->|"environment: jsdom"| TESTS["src/*.test.js"]
    TESTS -->|"importa"| MAIN
    TESTS -->|"lee como texto"| IDX
    TESTS -->|"lee como texto"| CSS
```

`vite.config.js` solo declara `test.environment: 'jsdom'`; no hay plugins ni alias. `package.json` fija el stack en JavaScript + DOM + CSS propio, con Vite y Vitest como únicas dependencias de desarrollo.

## 3. Grafo de módulos y funciones

Todo el código de producción está en `src/main.js`. Las funciones marcadas como API pública son las que consumen las pruebas; el resto son utilidades internas o funciones creadas dentro de `renderizarApp()`.

```mermaid
flowchart TD
    subgraph API["API pública · src/main.js"]
        CAT["CATEGORIAS"]
        FCOP["formatearCOP()"]
        FFECHA["formatearFecha()"]
        FISO["fechaLocalISO()"]
        RENDER["renderizarApp()"]
    end

    subgraph UTIL["Utilidades internas"]
        ESC["escaparHTML()"]
        ID["crearId()"]
        MEM["almacenEnMemoria()"]
        OBT["obtenerAlmacen()"]
        LEER["leer()"]
        VALG["esGastoGuardado()"]
        CARGAR["cargarDatos()"]
        LEERT["leerTema()"]
        VMONTO["validarMonto()"]
        VPRES["validarPresupuesto()"]
        VFECHA["validarFecha()"]
    end

    subgraph CORE["Cierre de renderizarApp()"]
        ESTADO["estado"]
        GDATOS["guardarDatos()"]
        GTEMA["guardarTema()"]
        TOTAL["totalGastado()"]
        TEMA["aplicarTema()"]
        CAPTURAR["capturarFormulario()"]
        ITEM["itemGasto()"]
        PLANTILLA["plantilla()"]
        MPRES["manejarPresupuesto()"]
        MGASTO["manejarGasto()"]
        MELIM["eliminarGasto()"]
        MTERMA["alternarTema()"]
        EVENTOS["conectarEventos()"]
        RENDERIZAR["render()"]
    end

    RENDER --> CARGAR
    RENDER --> LEERT
    RENDER --> OBT
    RENDER --> MEM
    RENDER --> FISO
    RENDER --> ESTADO

    CARGAR --> LEER
    CARGAR --> VALG
    LEERT --> LEER

    GDATOS --> ESTADO
    GTEMA --> ESTADO
    TOTAL --> ESTADO
    TEMA --> ESTADO
    CAPTURAR --> ESTADO

    ITEM --> FCOP
    ITEM --> FFECHA
    ITEM --> ESC
    PLANTILLA --> TOTAL
    PLANTILLA --> FCOP
    PLANTILLA --> ESC
    PLANTILLA --> CAT

    MPRES --> VPRES
    MPRES --> GDATOS
    MPRES --> RENDERIZAR
    MGASTO --> VMONTO
    MGASTO --> VFECHA
    MGASTO --> ID
    MGASTO --> CAT
    MGASTO --> GDATOS
    MGASTO --> TOTAL
    MGASTO --> RENDERIZAR
    MELIM --> FCOP
    MELIM --> GDATOS
    MELIM --> RENDERIZAR
    MTERMA --> GTEMA
    MTERMA --> RENDERIZAR

    EVENTOS --> MPRES
    EVENTOS --> MGASTO
    EVENTOS --> MELIM
    EVENTOS --> MTERMA

    RENDERIZAR --> CAPTURAR
    RENDERIZAR --> TEMA
    RENDERIZAR --> PLANTILLA
    RENDERIZAR --> EVENTOS
```

### Responsabilidades por función

| Función | Responsabilidad |
|---|---|
| `formatearCOP` | Formato COP sin decimales, punto de miles y negativos como `-$ 10.000`. |
| `formatearFecha` | Convierte `YYYY-MM-DD` a `DD/MM/YYYY`. |
| `fechaLocalISO` | Fecha local `YYYY-MM-DD` sin desfase de zona horaria. |
| `cargarDatos` | Lee, valida y sanea `presupuesto` y `gastos` desde localStorage. |
| `validarMonto` | Exige entero positivo seguro. |
| `validarPresupuesto` | Exige entero mayor o igual que 0. |
| `validarFecha` | Exige fecha real, obligatoria y no futura. |
| `renderizarApp` | Monta estado, plantilla, eventos, persistencia y renderizado. |
| `guardarDatos` / `guardarTema` | Serializan el estado en localStorage. |
| `plantilla` | Genera todo el HTML de la interfaz en cada render. |
| `manejarGasto` | Valida, agrega, persiste, avisa si se supera el presupuesto y limpia el formulario. |
| `eliminarGasto` | Pide confirmación y borra el gasto solo si se acepta. |

## 4. Modelo de estado y persistencia

```mermaid
classDiagram
    class Estado {
        +number presupuesto
        +Gasto[] gastos
        +string tema
        +Aviso aviso
        +Borrador borrador
    }

    class Gasto {
        +string id
        +number monto
        +string categoria
        +string fecha
        +string descripcion
    }

    class Aviso {
        +string tipo
        +string texto
    }

    class Borrador {
        +string presupuesto
        +string monto
        +string categoria
        +string fecha
        +string descripcion
    }

    Estado "1" o-- "*" Gasto
    Estado "1" o-- "0..1" Aviso
    Estado "1" *-- "1" Borrador
```

| Dato | Regla | Almacenamiento |
|---|---|---|
| `presupuesto` | Entero seguro `>= 0`; por defecto `0`. | `control-gastos:datos` |
| `gastos` | Lista de `Gasto` válidos; se descartan los corruptos al cargar. | `control-gastos:datos` |
| `Gasto.monto` | Entero seguro `> 0` en COP. | Igual que `gastos` |
| `Gasto.categoria` | Solo `Comida`, `Transporte`, `Hogar`, `Ocio` u `Otros`. | Igual que `gastos` |
| `Gasto.fecha` | `YYYY-MM-DD`, fecha real y no futura. | Igual que `gastos` |
| `Gasto.descripcion` | Texto opcional; puede quedar vacío. | Igual que `gastos` |
| `tema` | `claro` u `oscuro`; por defecto `claro`. | `control-gastos:tema` |
| `aviso` | `{ tipo: error \| alerta \| exito, texto }` o `null`. | Solo en memoria |
| `borrador` | Valores actuales de los campos para no perderlos al re-renderizar. | Solo en memoria |

Claves de localStorage:

```text
control-gastos:datos -> {"presupuesto":500000,"gastos":[{...}]}
control-gastos:tema  -> "claro" | "oscuro"
```

## 5. Flujo de una acción

```mermaid
sequenceDiagram
    autonumber
    actor P as Persona
    participant UI as Vista
    participant C as Controlador
    participant S as estado
    participant LS as localStorage

    P->>UI: escribe y envía un formulario
    UI->>C: evento submit
    C->>C: validarMonto / validarFecha / validarPresupuesto

    alt Datos inválidos
        C->>S: aviso = error
    else Datos válidos
        C->>S: actualiza presupuesto o agrega gasto
        C->>LS: guardarDatos()
        alt totalGastado() > presupuesto
            C->>S: aviso = alerta
        else Dentro del presupuesto
            C->>S: aviso = exito
        end
    end

    C->>UI: render()
    UI->>S: capturarFormulario()
    UI->>S: aplicarTema()
    UI->>UI: plantilla() + conectarEventos()
    UI-->>P: HTML actualizado
```

Flujos concretos:

| Acción | Evento | Controlador | Efecto lateral |
|---|---|---|---|
| Guardar presupuesto | `submit #form-presupuesto` | `manejarPresupuesto` | Persiste y vuelve a renderizar. |
| Registrar gasto | `submit #form-gasto` | `manejarGasto` | Agrega, persiste, avisa si hay sobregasto y limpia campos. |
| Eliminar gasto | `click [data-accion="eliminar"]` | `eliminarGasto` | Confirma, filtra la lista y persiste. |
| Cambiar tema | `click #boton-tema` | `alternarTema` | Cambia `data-tema` y persiste. |
| Recargar página | carga del módulo | `renderizarApp` | Restaura datos y tema desde localStorage. |

## 6. Composición de la interfaz

```mermaid
flowchart TD
    APP["#app"] --> HEADER["header.encabezado"]
    APP --> MAIN["main.contenido"]

    HEADER --> H1["h1 · Control de gastos"]
    HEADER --> SUB["p.subtitulo"]
    HEADER --> BTN["#boton-tema<br/>aria-pressed"]

    MAIN --> PRES["section.panel--presupuesto"]
    PRES --> PRES_H["h2 · Presupuesto mensual"]
    PRES --> PRES_V["#presupuesto-actual"]
    PRES --> PRES_F["#form-presupuesto"]

    MAIN --> RESUMEN["section.resumen"]
    RESUMEN --> TARJ1["article.tarjeta · Total gastado"]
    RESUMEN --> TARJ2["article.tarjeta--queda · Lo que queda"]

    MAIN --> AVISO["#mensaje · role=alert"]

    MAIN --> FORM["section.panel · Registrar un gasto"]
    FORM --> F_GASTO["#form-gasto"]
    F_GASTO --> IN_MONTO["#monto"]
    F_GASTO --> IN_CAT["#categoria · 5 opciones"]
    F_GASTO --> IN_FECHA["#fecha · max=hoy"]
    F_GASTO --> IN_DESC["#descripcion · opcional"]

    MAIN --> LISTA["section.panel · Tus gastos"]
    LISTA --> UL["ul.lista-gastos"]
    LISTA --> VACIO["#estado-vacio<br/>Todavía no hay gastos."]
```

La vista se reconstruye completa en cada `render()`. Antes de reemplazar el HTML, `capturarFormulario()` guarda los valores escritos para devolverlos a los inputs; después se reaplican el tema y los listeners.

## 7. Cobertura de criterios de aceptación

```mermaid
flowchart LR
    subgraph PRUEBAS["Pruebas · 5 archivos / 29 casos"]
        T_MAIN["main.test.js"]
        T_FORMATO["formato.test.js"]
        T_GASTOS["gastos.test.js"]
        T_INTERFAZ["interfaz.test.js"]
        T_TEMA["tema.test.js"]
    end

    subgraph CODIGO["Código y artefactos"]
        M_MAIN["src/main.js"]
        M_CSS["src/style.css"]
        M_HTML["index.html"]
    end

    T_MAIN --> M_MAIN
    T_FORMATO --> M_MAIN
    T_GASTOS --> M_MAIN
    T_INTERFAZ --> M_MAIN
    T_INTERFAZ --> M_HTML
    T_INTERFAZ --> M_CSS
    T_TEMA --> M_MAIN
```

| Criterio | Implementación principal | Prueba |
|---|---|---|
| CA-01 Registrar gasto válido | `manejarGasto`, `plantilla`, `totalGastado` | `gastos.test.js` |
| CA-02 a CA-04 Monto inválido | `validarMonto`, `manejarGasto` | `gastos.test.js` |
| CA-05 y CA-06 Fecha inválida o futura | `validarFecha`, `manejarGasto` | `gastos.test.js` |
| CA-07 Fecha del día | `validarFecha`, `fechaLocalISO` | `gastos.test.js` |
| CA-08 Sobregasto con alerta | `manejarGasto`, `estado.aviso` | `gastos.test.js` |
| CA-09 Persistencia al recargar | `guardarDatos`, `cargarDatos` | `gastos.test.js` |
| CA-10 y CA-11 Eliminar con confirmación | `eliminarGasto`, `confirmar` | `gastos.test.js` |
| CA-12 Formato de moneda | `formatearCOP` | `formato.test.js` |
| CA-13 y CA-14 Descripción opcional | `itemGasto`, `manejarGasto` | `gastos.test.js` |
| CA-15 Estado vacío | `TEXTO_SIN_GASTOS`, `plantilla` | `gastos.test.js` |
| CA-16 Categorías permitidas | `CATEGORIAS`, `plantilla` | `gastos.test.js` |
| CA-17 Interfaz intuitiva en español | `plantilla`, `index.html` | `interfaz.test.js` |
| CA-18 Responsive 375 / 1280 px | `style.css`, `@media` | `interfaz.test.js` |
| CA-19 Tema claro y oscuro | `alternarTema`, variables CSS | `tema.test.js`, `interfaz.test.js` |

## 8. Observaciones de arquitectura

- **Un solo módulo de producción**: `src/main.js` concentra formato, validación, persistencia, estado y vista. Funciona bien para el tamaño actual, pero si crece conviene separar en `formato.js`, `validacion.js`, `almacenamiento.js` y `vista.js`.
- **Render completo por acción**: se reemplaza `innerHTML` en cada cambio. Es simple y predecible; a cambio, se pierde el foco de los campos y se reenganchan todos los eventos. `capturarFormulario()` mitiga la pérdida de valores.
- **Persistencia tolerante a fallos**: `localStorage` se envuelve en `try/catch` y existe un almacén en memoria de respaldo; los datos corruptos se descartan al cargar.
- **Confirmación inyectable**: `renderizarApp` acepta `confirmar`, `almacen` y `hoy` por opciones, lo que hace las pruebas deterministas sin tocar el reloj ni el diálogo nativo.
- **Sin dependencias de runtime**: solo Vite y Vitest como herramientas de desarrollo. No hay router, framework ni librería de estado.
