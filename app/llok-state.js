/* PATH: ./app/llok-state.js */
/* Global State Manager Module connected to j0 EventBus */

(function () {
    'use strict';

    if (!window.j0 || !window.j0.bus) return;
    const bus = window.j0.bus;

    const state = {
        gameIndex: -1, 
        images: { 1: null, 2: null },
        rect: { x: 0, y: 0, w: 0, h: 0 }
    };

    function initDefaultUIStates() {
        window.j0.ui?.setState('game', 'unselected');
        window.j0.ui?.setState('image1', 'empty');
        window.j0.ui?.setState('image2', 'empty');
        window.j0.ui?.setState('box', 'empty');
        window.j0.ui?.setState('mac-method', 'drop');
    }

    bus.on('ui:game-selected', (payload) => {
        if (payload.trigger) {
            const selectedVal = parseInt(payload.trigger.value, 10);
            if (selectedVal >= 0) {
                state.gameIndex = selectedVal;
                window.j0.ui?.setState('game', 'selected');
                bus.emit('state:matrix-changed', { gameIndex: state.gameIndex });
            }
        }
    });

    bus.on('ui:mac-method-changed', (payload) => {
        if (payload.trigger && window.j0.ui?.setState) {
            window.j0.ui.setState('mac-method', payload.trigger.value);
        }
    });

    bus.on('ingest:image-loaded', (payload) => {
        const { panel, image } = payload;
        state.images[panel] = image;
        window.j0.ui?.setState(`image${panel}`, 'loaded');
        bus.emit('state:image-updated', { panel, image });
    });

    bus.on('workspace:box-drawn', (payload) => {
        state.rect = payload.rect;
        if (state.rect.w !== 0 || state.rect.h !== 0) {
            window.j0.ui?.setState('box', 'drawn');
        }
        bus.emit('state:box-updated', { rect: state.rect });
    });

    bus.on('app:reset', () => {
        state.gameIndex = -1;
        state.images = { 1: null, 2: null };
        state.rect = { x: 0, y: 0, w: 0, h: 0 };
        
        document.querySelectorAll('input[name="llok-game"]').forEach(radio => {
            radio.checked = false;
        });

        window.j0.ui?.setState('game', 'unselected');
        window.j0.ui?.setState('image1', 'empty');
        window.j0.ui?.setState('image2', 'empty');
        window.j0.ui?.setState('box', 'empty');
        window.j0.ui?.setState('mac-method', 'drop');
        
        bus.emit('state:reset');
    });

    window.j0.register('llokState', {
        get: () => ({ ...state })
    });

    window.addEventListener('DOMContentLoaded', initDefaultUIStates);

})();