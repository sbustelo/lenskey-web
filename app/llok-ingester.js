/* PATH: ./app/llok-ingester.js */
/* Image Ingestion Module: Panels as Dropzones, Clipboard Paste and Alternate Upload Action Links */

(function () {
    'use strict';

    const bus = window.j0?.bus;
    if (!bus) return;

    let activePanelId = '1';

    function setActivePanel(panelId) {
        activePanelId = panelId;
        document.querySelectorAll('.llok-panel').forEach(p => p.classList.remove('active'));
        const target = document.querySelector(`[data-llok-panel="${panelId}"]`);
        if (target) target.classList.add('active');
    }

    document.querySelectorAll('[data-llok-panel]').forEach(panel => {
        panel.addEventListener('pointerdown', (e) => {
            if (panel.hasAttribute('disabled')) return;
            if (e.target.closest('.llok-canvas-container')) return;
            setActivePanel(panel.getAttribute('data-llok-panel'));
        });
    });

    function processFile(file, panelId) {
        if (!file || !file.type.startsWith('image/')) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                bus.emit('ingest:image-loaded', { panel: panelId, image: img });
                if (panelId === '1') setActivePanel('2');
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }

    function getPanelId(element) {
        const panel = element.closest('[data-llok-panel]');
        return panel ? panel.getAttribute('data-llok-panel') : null;
    }

    document.querySelectorAll('[data-llok-hook^="dropzone-"]').forEach(zone => {
        zone.addEventListener('dragover', e => { 
            e.preventDefault(); 
            zone.classList.add('dragover'); 
        });
        zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
        zone.addEventListener('drop', e => {
            e.preventDefault();
            zone.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                const pid = getPanelId(zone);
                if (pid) {
                    setActivePanel(pid);
                    processFile(e.dataTransfer.files[0], pid);
                }
            }
        });
    });

    document.querySelectorAll('[data-llok-hook^="file-input-"]').forEach(input => {
        input.addEventListener('change', e => {
            if (e.target.files.length) {
                const pid = getPanelId(input);
                if (pid) {
                    setActivePanel(pid);
                    processFile(e.target.files[0], pid);
                }
            }
            input.value = ''; 
        });
    });

    window.addEventListener('paste', e => {
        const items = e.clipboardData.items;
        for (let item of items) {
            if (item.type.indexOf('image') !== -1) {
                processFile(item.getAsFile(), activePanelId);
                break;
            }
        }
    });

    bus.on('app:reset', () => setActivePanel('1'));

})();