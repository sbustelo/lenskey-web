/* PATH: ./app/llok-workspace.js */
/* Workspace Module: Handle Canvas rendering, OS-detection instruction strings and box sync */

(function () {
    'use strict';

    const bus = window.j0?.bus;
    if (!bus) return;

    const dragState = {
        isDragging: false,
        startX: 0,
        startY: 0
    };

    // Helper: Map screen viewport CSS coordinates to raw pixel Canvas dimensions
    function getNativeCoords(canvas, clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    }

    // Helper: Reposition and rescale DOM box overlay strictly matched to canvas CSS scaling ratio
    function updateBoxDOM(boxElement, canvas, rectData) {
        if (!boxElement || !canvas || rectData.w === 0) return;
        const domRect = canvas.getBoundingClientRect();
        const scaleX = domRect.width / canvas.width;
        const scaleY = domRect.height / canvas.height;

        const domX = rectData.x * scaleX;
        const domY = rectData.y * scaleY;
        const domW = rectData.w * scaleX;
        const domH = rectData.h * scaleY;

        boxElement.style.display = 'block';
        boxElement.style.left = `${domW < 0 ? domX + domW : domX}px`;
        boxElement.style.top = `${domH < 0 ? domY + domH : domY}px`;
        boxElement.style.width = `${Math.abs(domW)}px`;
        boxElement.style.height = `${Math.abs(domH)}px`;
    }



    // 1. Process backdrop images loaded onto canvases
    bus.on('state:image-updated', (payload) => {
        const { panel, image } = payload;
        const canvas = document.querySelector(`[data-llok-hook="canvas-${panel}"]`);
        if (!canvas) return;

        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(image, 0, 0);

        // FIX: If Panel 2 is loaded, immediately render its synchronized box overlay on top of it
        if (panel === '2') {
            const state = window.j0.get('llokState').get();
            const box2 = document.querySelector('[data-llok-hook="box-2"]');
            updateBoxDOM(box2, canvas, state.rect);
        }
    });

    // 2. Setup Active Selection Box Interaction on Panel 1 Canvas Wrapper
    const container1 = document.querySelector('[data-llok-hook="container-1"]');
    const canvas1 = document.querySelector('[data-llok-hook="canvas-1"]');
    
    if (container1 && canvas1) {
        container1.addEventListener('pointerdown', (e) => {
            dragState.isDragging = true;
            const pos = getNativeCoords(canvas1, e.clientX, e.clientY);
            dragState.startX = pos.x;
            dragState.startY = pos.y;
            
            bus.emit('workspace:box-drawn', { rect: { x: pos.x, y: pos.y, w: 0, h: 0 } });
            container1.setPointerCapture(e.pointerId);
        });

        container1.addEventListener('pointermove', (e) => {
            if (!dragState.isDragging) return;
            const pos = getNativeCoords(canvas1, e.clientX, e.clientY);
            
            const currentRect = {
                x: dragState.startX,
                y: dragState.startY,
                w: pos.x - dragState.startX,
                h: pos.y - dragState.startY
            };
            
            bus.emit('workspace:box-drawn', { rect: currentRect });
        });

        const endDrag = () => { dragState.isDragging = false; };
        container1.addEventListener('pointerup', endDrag);
        container1.addEventListener('pointercancel', endDrag);
    }

    // 3. Keep visual DOM bounding-boxes synchronized with App State broadcast events
    bus.on('state:box-updated', (payload) => {
        const { rect } = payload;
        
        const box1 = document.querySelector('[data-llok-hook="box-1"]');
        updateBoxDOM(box1, canvas1, rect);

        const box2 = document.querySelector('[data-llok-hook="box-2"]');
        const canvas2 = document.querySelector('[data-llok-hook="canvas-2"]');
        updateBoxDOM(box2, canvas2, rect);
    });

    bus.on('state:reset', () => {
        const boxes = document.querySelectorAll('.llok-selection-box');
        boxes.forEach(box => { box.style.display = 'none'; });
    });

    
function initEnvironmentState() {
    const ua = navigator.userAgent.toLowerCase();
    const isMac = ua.includes('mac') || ua.includes('os x');
    
    if (window.j0?.ui?.setState) {
        window.j0.ui.setState('os', isMac ? 'mac' : 'win');
        window.j0.ui.setState('mac-method', 'drop');
    }
}

window.addEventListener('DOMContentLoaded', initEnvironmentState);
})();