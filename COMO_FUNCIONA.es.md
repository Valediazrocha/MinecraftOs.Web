# Cómo funciona MineOS · Misión Kernel

## 1. La idea en una frase
Un servidor de un juego de bloques tiene **más tareas que tiempo**: cada 50 ms (un *tick*) debe atender jugadores, circuitos, criaturas y cultivos. Decidir **quién va primero** es justo el trabajo de un planificador de un sistema operativo. Esa comparación es la puerta de entrada para enseñar OS a estudiantes de colegio.

Es una **analogía**: el servidor es una aplicación, no un sistema operativo, y el juego real no tiene que funcionar como este modelo. Conviene decirlo así en la sustentación.

## 2. Qué abrir primero
| Quiero… | Abro |
|---|---|
| Ver la página | `site/index.html` (doble clic) |
| Un solo archivo para llevar en USB | `python3 tools/build-standalone.py` → `dist/mineos-standalone.html` |
| El informe | `docs/latex/main.tex` |
| Probar que todo funciona | `node --test tests/*.test.js` |

## 3. Las piezas y por qué están separadas
1. **Motores** (`site/js/engine/`): hacen las cuentas y no dibujan nada. Por eso se pueden probar solos con casos de libro.
2. **Contenido** (`site/js/content/`): lecciones, textos, manual y resultados, en español e inglés.
3. **Interfaz** (`site/js/ui/`): navegación, retos y laboratorios. No calcula: pregunta a los motores y muestra.
4. **Mundo** (`site/js/world/`): la isla 3D hecha con three.js. Sus dos demostraciones usan los mismos motores.

La ventaja: si un número está mal, hay **un solo lugar** donde buscar.

## 4. Qué pasa cuando alguien usa la página
### El mundo
La isla es un diccionario «posición → tipo de bloque». Solo se dibujan los bloques visibles y todos los de un mismo tipo se envían juntos a la tarjeta gráfica (*instancing*), por eso corre sin un computador potente. Las texturas se **pintan con código** al abrir la página: son originales y por eso pueden ser de dominio público.

### La dirección de la página
Cada pantalla tiene una ruta, por ejemplo `#/lab/cpu/rr`. `app.js` la lee y dibuja la vista. No hay servidor ni base de datos. El avance se guarda en el navegador (`localStorage`).

### El laboratorio de CPU
1. Lee la tabla de procesos y valida los datos.
2. `cpu.simulate(...)` calcula **toda** la ejecución, unidad por unidad, y guarda una «foto» de cada paso.
3. Los botones solo avanzan o retroceden entre esas fotos.

En cada unidad de tiempo el motor: recibe llegadas y regresos de I/O, aplica aging, decide si debe expropiar, elige proceso y ejecuta una unidad.

**Ejemplo resuelto.** P1 = 24, P2 = 3, P3 = 3; todos llegan en 0.
- **FCFS:** P1 [0,24), P2 [24,27), P3 [27,30). Esperas 0, 24, 27 → **17**.
- **Round Robin, q = 4:** P1 [0,4), P2 [4,7), P3 [7,10), P1 [10,30). Esperas 6, 4, 7 → **5,67**.
- **Por qué cambia:** el trabajo total sigue siendo 30; lo que cambia es **quién espera** mientras el proceso largo ocupa la CPU.

| Algoritmo | Regla | Qué cuidar |
|---|---|---|
| FCFS | Orden de llegada | Efecto convoy |
| SJF / SRTF | La ráfaga (o lo que falta) más corta | Hay que conocer o predecir la duración |
| Round Robin | Turnos de un quantum | Quantum muy pequeño = muchos cambios de contexto |
| Priority | Número menor primero | Inanición; se mitiga con aging |
| Priority Queue | Varias colas fijas | La cola baja puede no correr |
| MFQ | Quien agota su turno baja de cola | Premia lo corto, no lo importante |
| CFS simplificado | Menor *vruntime* | No es el CFS real de Linux |

### Memoria
- **Contigua:** cada proceso necesita **un** hueco suficiente. First = el primero; Best = el más ajustado; Worst = el más grande; Segregated = busca por clases de tamaño. En el escenario «First ≠ Best ≠ Worst», con la misma petición cada una elige un hueco distinto, y con Worst Fit un proceso posterior se queda sin entrar.
- **Paginación:** `página = dirección div tamaño`, `desplazamiento = dirección mod tamaño`, `física = marco × tamaño + desplazamiento`. Con páginas de 4 y tabla [5, 6, 1, 2], la dirección 13 es página 3, desplazamiento 1, marco 2 → **9**.
- **Segmentación:** primero se comprueba `d < límite`; solo entonces `física = base + d`.

## 5. La mejora implementada
**Problema:** con FCFS la acción de un jugador espera detrás de lo que haya llegado antes; si el trabajo pasa de 50 ms, bajan los TPS.

**Solución en dos partes:**
1. **Planificador por prioridad:** jugador > circuitos > criaturas > bloques, con Round Robin de 2 ms y *aging* de 3 ticks.
2. **Presupuesto de 50 ms:** al cumplirse, el tick se corta y lo pendiente queda en cola. Si llega una actualización repetida de algo que aún está pendiente, se descarta.

**Lo limpio de la implementación:** en Java todos los planificadores cumplen la interfaz `TickScheduler`. Para probar una política nueva se escribe una clase; el motor y las métricas no se tocan.

**Resultados (escenario pesado, promedio de 10 semillas):**

| Configuración | TPS | p99 del jugador | Actualizaciones de entidades descartadas |
|---|---|---|---|
| FCFS sin presupuesto | 9,4 | 107,6 ms | 0 % |
| Priority sin presupuesto | 9,4 | 7,5 ms | 0 % |
| FCFS + presupuesto | 20 | 119,8 ms | 57 % |
| Priority + presupuesto | 20 | 7,5 ms | 64 % |

Cómo explicarlo:
- **Priority protege al jugador**, pero solo no sube los TPS: la CPU hace el mismo trabajo en otro orden.
- **El presupuesto recupera los 20 TPS**, pero no acelera la CPU: aplaza y descarta trabajo.
- **El costo:** con Priority + presupuesto, los ticks de bloques suben a ≈ 265 ms de p99 y se descarta el 64 % de las actualizaciones de entidades.
- **MFQ + presupuesto** deja los circuitos en ≈ 8,6 s de p99: un ejemplo claro de inanición.

El laboratorio «Servidor» del sitio usa una carga más pequeña, así que sus cifras no son las de esta tabla.

## 6. Cómo sabemos que está bien
- 35 pruebas del sitio (casos de libro, paridad español/inglés, respuestas de los retos) y 31 pruebas JUnit.
- La lógica de planificación de JavaScript se comparó con la de Java sobre las mismas trazas: 288 métricas, 0 diferencias.
- Recorrido automático en un navegador Chromium, en tamaño de computador y de celular.

Detalle: [VERIFICATION.md](VERIFICATION.md).

## 7. Cómo publicarla
1. Que **todo el equipo** acepte dedicar el trabajo a dominio público (CC0). Es una decisión que no se puede revertir para las copias ya distribuidas.
2. Revisar que el repositorio no tenga nada privado, incluido el historial, y hacerlo público (en GitHub Free, Pages lo exige).
3. Unir la rama `web-steam` a `main`.
4. *Settings → Pages → Source: GitHub Actions*.

CC0 cubre lo original. three.js (MIT) y la fuente VT323 (OFL) conservan su licencia, y ninguna licencia cede la marca Minecraft. El sitio lleva el aviso de que no es un producto oficial; antes de promocionarlo conviene revisar las *Minecraft Usage Guidelines* vigentes.

## 8. Lo que se debe decir con honestidad
- Es una simulación educativa con **costos sintéticos**; no mide un servidor real.
- Un solo núcleo; sin red, plugins ni recolector de basura.
- El sitio no incluye memoria virtual.
- El plugin de Paper **nunca se compiló ni se probó**.
- El material **no se ha probado con estudiantes**; los tiempos del taller son estimaciones.
- El mundo es de **estilo** bloques con arte original; no es una copia del juego.

## 9. Preguntas probables en la sustentación
**¿Por qué no usaron las texturas reales de Minecraft?** Pertenecen a Mojang/Microsoft; no se pueden publicar como dominio público.

**¿Por qué no hay backend?** Para el objetivo no se necesita: se publica gratis, no se recogen datos de menores y cualquiera puede copiarlo.

**¿Qué diferencia hay entre Priority y MFQ?** Priority sabe de antemano qué es importante; MFQ solo observa cuánto usa cada tarea. Por eso MFQ no distingue una tarea corta importante de otra corta sin importancia.

**¿El presupuesto es «gratis»?** No. Cambia lag global por actualizaciones menos frecuentes y más espera para lo de baja prioridad.

**¿Cómo agrego un algoritmo?** En el sitio: su regla de selección en `cpu.js`, su nombre en `labs.js` y una prueba con una traza hecha a mano. En Java: una clase que implemente `TickScheduler`.
