# LensKey Web

An online, zero-dependency static web port of Simon Owen's classic **LensKey** Windows utility. It emulates the physical function of the plastic Lenslok™ security prism, unscrambling on-screen retro graphics patterns to reveal hidden 2-character access codes.

## The Story Behind the Port

Back in 1986, working on a CZ-Spectrum (a local ZX Spectrum clone), I fell in love with a revolutionary drawing software called **Art Studio**. It introduced me to graphical menus and an undo system long before I ever saw or touched a Macintosh. I spent hundreds of hours drawing pixel art, tile maps, and game scenes inside that grid.

Decades later, wanting to revisit my retro roots and preserve this abandonware era, I faced a massive modern roadblock: I didn't have the [**Lenslok device**](https://en.wikipedia.org/wiki/Lenslok) to start the program!

Simon Owen's native Windows application *LensKey* is the definitive mathematical decoder for these titles. Fortunately for Linux and macOS users like me, he kindly published it as open source. So in order to be able to use Art Studio with just a ZX Spectrum emulator (and not also a Windows one), I extracted the original C++ mathematical transformation matrices and ported them into a modern web canvas ecosystem.

## Architectural Backbone

Instead of falling into messy, coupled state logic or an unmaintainable web of cross-imports, **LensKey Web** is powered by a lightweight, client-side extraction of the **`j0` core engine**. 

`j0` is the reactive, decoupled event-driven framework built for **[FlowStyler](https://flowstyler.com)** — the first word processor for Unicode styles. 

By leveraging the `j0` decoupled event bus, UI interactions (like selecting games via native radio buttons, dropping image elements, or changing capture workflows) communicate cleanly across independent view modules without a single direct cross-dependency or inline string injection.

## Features

- **Tailored OS Slicing Guidelines:** Detects system platform strings natively to display precise system shortcuts (such as window-specific area grabs via `⇧ ⌘ 4` + `Space` on macOS, or `Alt+PrintScreen` on Windows systems).
- **Dual Capture Methods for macOS:** Seamlessly handles both `CAPTURE AND DROP` (desktop file processing) and `COPY AND PASTE` clipboard workflows via `⌃ ⇧ ⌘ 4` mechanics.
- **Flawless UI Alignment Matrix:** Uses modern layout grids showing the calibration and final decoding view blocks clearly pixel-aligned to help understanding.

## Getting Started

Since this is a fully client-side application, you can run it locally without configuring servers, builders, or runtime dependencies:

1. Download this repository.
2. Open `index.html` directly in any standard modern web browser.

## Credits & License

- Original Windows utility logic and matrix extraction by **Simon Owen** ([Simon Owen's LensKey](https://simonowen.com/spectrum/lenskey/)).
- Web application port and UX optimization by **[Santiago Bustelo](https://www.bustelo.com.ar/en/)**, creator of **[FlowStyler](https://flowstyler.com)**.

This port is distributed freely under the [MIT license](https://tldrlegal.com/license/mit-license), as Simon Owen's original LensKey software utility.

*Lenslok is a trademark of ASAP Developments Ltd.*