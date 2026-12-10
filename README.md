# FPS Check

App de Windows 11 que lee el hardware de tu PC y estima cómo va a correr un juego. El resultado es un semáforo —verde, amarillo o rojo— con un rango de FPS y una lista de ajustes para que ande mejor.

No es un benchmark. No mide los FPS reales: compara tu CPU y tu placa contra los requisitos del juego, con una tabla de puntajes incluida en la app.

![Pantalla de escaneo](docs/previews/escaneo.png)

## Descargar e instalar

La app no se compila en tu máquina. Bajá el ejecutable desde [Releases](https://github.com/FacKuSalvatierra/pc-fps-check/releases).

- **FPS-Check-Setup-0.1.1.exe**: instalador. Crea el acceso directo **FPS Check** en el menú Inicio y en el escritorio. A partir de esta versión, **Buscar actualizaciones** baja la siguiente sola.
- **FPS-Check-Portable-0.1.1.exe**: no instala nada. El portable no se actualiza solo: cuando salga otra versión, bajala de la misma página.

Si todavía tenés la 0.1.0, esta vez hay que bajar el instalador a mano. Las siguientes las ofrece la app.

El `.exe` no está firmado. Windows va a mostrar SmartScreen:

1. Si dice **Windows protegió tu PC**, tocá **Más información**.
2. Después tocá **Ejecutar de todas formas**.
3. Si el instalador pregunta la carpeta, podés dejar la que viene.

Eso es normal en una app sin certificado. El código y el workflow que arma el `.exe` están en este repo.

## Cómo se usa

1. Al abrir, FPS Check escanea la PC sola. **Escanear mi PC** vuelve a leer el hardware cuando quieras.
2. Escribí el nombre de un juego. Aparecen sugerencias de la lista incluida y, si hay internet, de la ficha pública de Steam.
3. El semáforo y el rango de FPS son la lectura principal. Abajo están los FPS estimados en 1080p, 1440p y 4K, y los requisitos.
4. Si da amarillo o rojo, la app lista ajustes concretos (sombras, texturas, escalado DLSS/FSR/XeSS, ray tracing, distancia de dibujado) y muestra el semáforo de después. En verde, si hay margen, propone subir un escalón.
5. Los juegos que ya chequeaste quedan en el historial.
6. **Buscar actualizaciones** muestra la versión actual. Si hay una release nueva, ves las notas, una barra de descarga y **Reiniciar e instalar**. Al abrir, la app instalada también mira sola y deja un aviso chico. El feed es este repo (`build.publish` en `package.json`): GitHub, sin token.

![Resumen de Mi PC](docs/previews/mi-pc.png)

![Resultado verde](docs/previews/verde.png)

![Resultado amarillo, con ajustes](docs/previews/amarillo.png)

![Resultado rojo](docs/previews/rojo.png)

## Qué detecta

Sin que cargues nada a mano:

- Procesador: modelo, núcleos, hilos y relojes.
- Placas de video y VRAM. Si hay una integrada y una dedicada, la estimación usa la dedicada.
- RAM: total, tipo y velocidad cuando Windows la informa.
- Discos: NVMe, SSD o HDD, y el tamaño.
- Pantalla: resolución y Hz.
- Edición y build de Windows.

Si un modelo no está en la tabla, te pide que elijas el más parecido. No inventa un puntaje.

## Cómo estima

- Los requisitos salen de la ficha pública de Steam (`storesearch` y `appdetails`, campo `pc_requirements`) o de la lista incluida.
- Cada CPU y cada GPU tiene un puntaje relativo de rendimiento (varias generaciones de NVIDIA, AMD e Intel, de escritorio y notebook).
- El recomendado se toma como unos 60 FPS en 1080p alto, salvo que el juego aclare otra cosa. Si solo hay mínimos, el ancla son unos 30 FPS en bajo.
- También mira RAM, VRAM y si el juego pide SSD. El componente más corto queda marcado como cuello de botella.
- El rango de FPS es ±15% alrededor de la estimación, para dejar en claro que es un orden de magnitud y no una medición.

## Juegos incluidos

Funcionan sin internet y cubren varios que no están en Steam:

Valorant, League of Legends, Fortnite, GTA V (edición Enhanced), Cyberpunk 2077, Counter-Strike 2, Call of Duty: Warzone, EA Sports FC 26, Minecraft Java, Elden Ring, Red Dead Redemption 2 y Forza Horizon 5.

En Counter-Strike 2, Valve no nombra una placa. Para poder comparar usamos una GTX 1050 como piso estimado, y la ficha lo dice.

## Limitaciones

- Es una estimación. No corre el juego ni lee los FPS del contador.
- No tiene en cuenta drivers, temperatura, RAM en single channel, ni lo que tengas abierto de fondo.
- El ray tracing se asume apagado. Si lo prendés, el número de la app deja de valer.
- Algunas fichas de Steam vienen vacías o como imagen. En ese caso se usa la lista incluida o te pedimos el modelo más cercano.
- La VRAM y los Hz a veces no los informa el driver. La app lo dice en vez de adivinar.
- Una notebook con el mismo nombre de placa rinde menos. Si el modelo dice Laptop o Max-Q, usamos esa entrada. Si Windows no pone número (por ejemplo "Intel UHD Graphics" en un i3-1115G4), se estima la variante y se avisa con "estimación aproximada".
- La VRAM de una gráfica integrada se muestra como memoria compartida y no se usa para dar por perdido el juego.
- El ejecutable no está firmado: SmartScreen va a pedir el paso de **Más información**.

## Desarrollo

Hace falta Node 22.

```bash
npm install
npm test
npm run dev
```

`npm test` cubre el parser de requisitos (HTML de Steam en español e inglés) y la estimación. `npm run dev` abre Electron. `npm run dev:web` sirve solo la interfaz, sin leer el hardware.

El instalador se arma en GitHub Actions, en `windows-latest`, al pushear un tag `v*` o con el disparo manual del workflow **Release**. Publica el setup y el portable en GitHub Releases.
