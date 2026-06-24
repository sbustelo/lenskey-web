/* PATH: ./app/llok-decoder.js */
/* LensKey Math Engine (Port of C++ StretchBlt Logic) */

import { LENS_STRIPS, STRIP_HEIGHT, RIGHT_EDGE_PERCENT, BORDER_PERCENT, GAME_DECODES } from './llok-config.js';

(function () {
    'use strict';

    const bus = window.j0?.bus;
    if (!bus) return;

    // The viewer canvas is physically 256x128 in CSS, but mathematically it holds 16x32 strips
    function setupViewers() {
        document.querySelectorAll('.llok-viewer-canvas').forEach(canvas => {
            canvas.width = LENS_STRIPS;
            canvas.height = STRIP_HEIGHT;
        });
    }

    function renderDecode(panelId) {
        const state = window.j0.get('llokState').get();
        const img = state.images[panelId];
        const rect = state.rect;
        const gameIndex = state.gameIndex;

        const viewerCanvas = document.querySelector(`[data-llok-hook="viewer-${panelId}"]`);
        const sourceCanvas = document.querySelector(`[data-llok-hook="canvas-${panelId}"]`);
        
        if (!viewerCanvas || !sourceCanvas) return;
        const ctx = viewerCanvas.getContext('2d');

        // Clear Viewer (C++: BitBlt WHITENESS)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, LENS_STRIPS, STRIP_HEIGHT);

        // Do we have an image and a valid box drawn?
        const absW = Math.abs(rect.w);
        const absH = Math.abs(rect.h);
        if (!img || absW <= 1) return;

        const gameDecode = GAME_DECODES[gameIndex];
        const startX = rect.w < 0 ? rect.x + rect.w : rect.x;
        const startY = rect.h < 0 ? rect.y + rect.h : rect.y;

        // Extract vertical strips mathematically
        for (let i = 0; i < LENS_STRIPS; i++) {
            const decodeVal = gameDecode[i] !== 0 ? gameDecode[i] : BORDER_PERCENT;
            const nOffset = Math.floor((absW * decodeVal) / RIGHT_EDGE_PERCENT);

            const srcX = Math.floor(startX + nOffset);
            const srcY = Math.floor(startY + 1);
            const srcW = 1;
            const srcH = Math.max(1, Math.floor(absH - 2));

            // Prevent out-of-bounds Canvas API crash
            if (srcX >= 0 && srcX < sourceCanvas.width) {
                // C++ StretchBlt port -> native drawImage slicing
                ctx.drawImage(sourceCanvas, srcX, srcY, srcW, srcH, i, 0, 1, STRIP_HEIGHT);
            }
        }
    }

    // Trigger decodes when Box changes (User dragging)
    bus.on('state:box-updated', () => {
        renderDecode('1');
        renderDecode('2');
    });

    // Trigger decodes when Game Matrix changes (Dropdown)
    bus.on('state:matrix-changed', () => {
        renderDecode('1');
        renderDecode('2');
    });

    // Trigger decodes when a new image is loaded inside an already active box
    bus.on('state:image-updated', (payload) => {
        renderDecode(payload.panel);
    });

    window.addEventListener('DOMContentLoaded', setupViewers);

})();