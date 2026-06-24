# LensKey Web

Un port web estático online y sin dependencias de la utilidad para Windows **LensKey** de Simon Owen. Emula la función física del prisma de seguridad plástico Lenslok™, descifrando patrones gráficos retro en pantalla para revelar códigos de acceso ocultos de 2 caracteres.

## La historia detrás del port

Allá por 1986, trabajando en una CZ-Spectrum (un clon local de la ZX Spectrum), me enamoré de un revolucionario software de dibujo llamado **Art Studio**. Me introdujo a los menúes gráficos y a un sistema de deshacer mucho antes de que viera o tocara una Macintosh. Pasé cientos de horas dibujando pixel art e incluso tipografías personalizadas.

Décadas más tarde, queriendo reencontrarme con mis raíces retro y preservar esa era del abandonware, me topé con un enorme obstáculo moderno: ¡no tenía el [**dispositivo Lenslok**](https://en.wikipedia.org/wiki/Lenslok) para iniciar el programa!

La aplicación nativa para Windows de Simon Owen, *LensKey*, es el decodificador matemático definitivo para estos títulos. Afortunadamente para los usuarios de Linux y macOS como yo, la publicó amablemente como código abierto. Así que, para poder usar Art Studio solo con un emulador de ZX Spectrum (y no tener que correr también uno de Windows), extraje las matrices de transformación matemática originales en C++ y las porté a un ecosistema de canvas web moderno.

## Columna vertebral arquitectónica

En lugar de caer en una lógica de estado acoplada y compleja o en una red inmantenible de importaciones cruzadas, **LensKey Web** está construido sobre una versión liviana del **motor `j0`**.

`j0` es el framework reactivo y desacoplado guiado por eventos que construí para **[FlowStyler](https://flowstyler.com)**, el primer procesador de texto para estilos Unicode.

Al aprovechar el bus de eventos desacoplado de `j0`, las interacciones de la interfaz de usuario (como seleccionar programas mediante botones de radio, arrastrar elementos de imagen o cambiar los flujos de captura) se comunican de forma limpia entre módulos de vista independientes sin una sola dependencia cruzada directa ni inyección de strings inline.

## Características

- **Guías de captura adaptadas al sistema operativo:** Detecta las cadenas de la plataforma del sistema de forma nativa para mostrar los atajos precisos del sistema (como capturas de áreas de ventanas específicas mediante `⇧ ⌘ 4` + `Espacio` en macOS, o `Alt+PrintScreen` en Windows).
- **Métodos de captura duales para macOS:** Maneja de forma transparente tanto los flujos de trabajo de `CAPTURAR Y ARRASTRAR` (procesamiento de archivos de escritorio) como de `COPIAR Y PEGAR` al portapapeles a través de la mecánica `⌃ ⇧ ⌘ 4`.
- **Matriz de alineación de interfaz impecable:** Utiliza grillas de diseño modernas que muestran los bloques de vista de calibración y decodificación final claramente alineados a nivel de píxel para facilitar su comprensión.

## Primeros pasos

Al ser una aplicación que corre completamente del lado del cliente, podés ejecutarla localmente sin configurar servidores, entornos de compilación ni dependencias de entorno:

1. Descargá este repositorio.
2. Abrí `index-es.html` directamente en cualquier navegador web moderno estándar.

## Créditos y Licencia

- Lógica de la utilidad original de Windows y extracción de matrices por **Simon Owen** ([LensKey de Simon Owen](https://simonowen.com/spectrum/lenskey/)).
- Port de la aplicación web y optimización de UX por **[Santiago Bustelo](https://www.bustelo.com.ar/en/)**, creador de **[FlowStyler](https://flowstyler.com)**.

Este port se distribuye libremente bajo la [licencia MIT](https://tldrlegal.com/license/mit-license), al igual que la utilidad de software LensKey original de Simon Owen.

*Lenslok es una marca registrada de ASAP Developments Ltd.*
