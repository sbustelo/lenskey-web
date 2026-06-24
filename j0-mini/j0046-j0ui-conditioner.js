/* j046-j0ui-conditioner.js — V1.0.0 */
/* Conditioner: muestra, oculta o habilita elementos según el estado de la app.   */
/*                                                                                 */
/* ATRIBUTOS EN EL ELEMENTO:                                                       */
/*   data-j0-show-when="canal:valor"    Visible solo cuando el estado coincide    */
/*   data-j0-hide-when="canal:valor"    Oculto cuando el estado coincide          */
/*   data-j0-enable-when="canal:valor"  Habilitado solo cuando coincide           */
/*   data-j0-scope="nombre"             Limita a un scope nombrado (opcional)     */
/*                                                                                 */
/* ESTADO: se declara via bus con evento "state:set"                              */
/*   j0.bus.emit('state:set', { canal: 'inspector', valor: 'one-node' })          */
/*                                                                                 */
/* MÚLTIPLES CONDICIONES: separadas por espacio, se evalúan con OR               */
/*   data-j0-show-when="inspector:one-node inspector:two-nodes"                   */
/*                                                                                 */
/* API PÚBLICA:                                                                    */
/*   j0.ui.setState(canal, valor)   → emite state:set y actualiza el DOM         */
/*   j0.ui.getState(canal)          → devuelve el valor actual                    */

(function () {
    'use strict';

    if (!window.j0?.bus) {
        console.error('[j0ui:Conditioner] requiere window.j0.bus.');
        return;
    }

    window.j0.ui = window.j0.ui || {};

    /* =========================================================================
       ESTADO INTERNO
       ========================================================================= */
    const _state = new Map(); // canal → valor actual

    /* =========================================================================
       EVALUACIÓN DE CONDICIÓN
       "canal:valor" → true si el estado actual del canal coincide con valor
       Múltiples condiciones separadas por espacio → OR
       ========================================================================= */
    function _eval(condStr) {
        if (!condStr) return false;
        return condStr.trim().split(/\s+/).some(cond => {
            const sep = cond.indexOf(':');
            if (sep === -1) return false;
            const canal = cond.slice(0, sep);
            const valor = cond.slice(sep + 1);
            return _state.get(canal) === valor;
        });
    }

    /* =========================================================================
       APLICAR CONDICIONES A UN ELEMENTO
       ========================================================================= */
    function _apply(el) {
        const showWhen   = el.getAttribute('data-j0-show-when');
        const hideWhen   = el.getAttribute('data-j0-hide-when');
        const enableWhen = el.getAttribute('data-j0-enable-when');

        if (showWhen !== null) {
            const visible = _eval(showWhen);
            el.style.display = visible ? '' : 'none';
            el.setAttribute('aria-hidden', visible ? 'false' : 'true');
        }

        if (hideWhen !== null) {
            const hide = _eval(hideWhen);
            el.style.display = hide ? 'none' : '';
            el.setAttribute('aria-hidden', hide ? 'true' : 'false');
        }

        if (enableWhen !== null) {
            const enabled = _eval(enableWhen);
            el.toggleAttribute('disabled', !enabled);
            el.style.pointerEvents = enabled ? '' : 'none';
            el.style.opacity = enabled ? '' : '0.4';
        }
    }

    /* =========================================================================
       ACTUALIZAR TODOS LOS ELEMENTOS CONDICIONADOS
       Scope opcional: si se pasa, solo actualiza dentro de ese contenedor.
       ========================================================================= */
    function _updateAll(scope) {
        const root = scope || document;
        root.querySelectorAll('[data-j0-show-when],[data-j0-hide-when],[data-j0-enable-when]')
            .forEach(_apply);
    }

    /* =========================================================================
       API PÚBLICA
       ========================================================================= */
    window.j0.ui.setState = function (canal, valor) {
        _state.set(canal, valor);
        window.j0.bus.emit('state:set', { canal, valor });
        window.j0.bus.emit(`state:${canal}`, { valor });
        _updateAll();
        window.j0.logger?.log(`[j0ui:Conditioner] ${canal} → ${valor}`);
    };

    window.j0.ui.getState = function (canal) {
        return _state.get(canal);
    };

    /* =========================================================================
       ESCUCHA DEL BUS
       Permite que cualquier módulo cambie el estado via bus sin acceder a j0.ui
       ========================================================================= */
    window.j0.bus.on('state:set', ({ canal, valor }) => {
        if (_state.get(canal) === valor) return; // ya estaba, no hacer nada
        _state.set(canal, valor);
        _updateAll();
    });

    /* =========================================================================
       BOOT: evaluar estado inicial (todos ocultos/deshabilitados por defecto
       hasta que algo emita state:set)
       ========================================================================= */
    window.j0.bus.on('system:ready', () => {
        _updateAll();
    });

    window.j0.logger?.log('[j0ui:Conditioner] inicializado.');

})();
