/* j044-j0ui-dragger.js — V1.0.0 DEFINITIVE */
/* Motor de drag unificado para j0ui.                                              */
/*                                                                                 */
/* API:                                                                            */
/*   j0.ui.draggable(el, options)           → { destroy }                         */
/*   j0.ui.draggableGroup(els, options)     → { destroy }  (multi-thumb)          */
/*                                                                                 */
/* HELPERS:                                                                        */
/*   j0.ui.dragBounds.rect(el)             bounds del elemento                    */
/*   j0.ui.dragBounds.circle(el)           círculo inscrito en el elemento        */
/*   j0.ui.dragBounds.viewport()           viewport completo                      */
/*   j0.ui.dragTransform.cartesian()       value = { x, y } normalizados 0–1     */
/*   j0.ui.dragTransform.polar()           value = { angle, radius }              */
/*   j0.ui.dragTransform.axisX()           value = x normalizado 0–1             */
/*   j0.ui.dragTransform.axisY()           value = y normalizado 0–1             */
/*                                                                                 */
/* ctx en callbacks:                                                               */
/*   { el, x, y, dx, dy, pct:{x,y}, value, startValue, originalEvent, cancel }   */
/*                                                                                 */
/* Usa Pointer Events API + setPointerCapture (mouse + touch + stylus unificados) */

(function () {
    'use strict';

    if (!window.j0?.bus) {
        console.error('[j0ui:Dragger] requiere window.j0.bus. Verificar orden de carga.');
        return;
    }

    window.j0.ui = window.j0.ui || {};

    /* =========================================================================
       DRAG BOUNDS HELPERS
       Cada helper devuelve { minX, maxX, minY, maxY, contains(x,y), clamp(x,y) }
       El consumidor puede pasar su propio objeto con la misma forma.
       ========================================================================= */
    window.j0.ui.dragBounds = {

        rect(el) {
            return {
                get() {
                    const r = el.getBoundingClientRect();
                    return { minX: r.left, maxX: r.right, minY: r.top, maxY: r.bottom };
                },
                contains(x, y) {
                    const b = this.get();
                    return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
                },
                clamp(x, y) {
                    const b = this.get();
                    return {
                        x: Math.max(b.minX, Math.min(b.maxX, x)),
                        y: Math.max(b.minY, Math.min(b.maxY, y)),
                    };
                },
            };
        },

        circle(el) {
            return {
                get() {
                    const r  = el.getBoundingClientRect();
                    const cx = r.left + r.width  / 2;
                    const cy = r.top  + r.height / 2;
                    const radius = Math.min(r.width, r.height) / 2;
                    return { cx, cy, radius };
                },
                contains(x, y) {
                    const { cx, cy, radius } = this.get();
                    return Math.hypot(x - cx, y - cy) <= radius;
                },
                clamp(x, y) {
                    const { cx, cy, radius } = this.get();
                    const dist = Math.hypot(x - cx, y - cy);
                    if (dist <= radius) return { x, y };
                    const angle = Math.atan2(y - cy, x - cx);
                    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
                },
            };
        },

        viewport() {
            return {
                get() { return { minX: 0, maxX: window.innerWidth, minY: 0, maxY: window.innerHeight }; },
                contains(x, y) { const b = this.get(); return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY; },
                clamp(x, y)    { const b = this.get(); return { x: Math.max(b.minX, Math.min(b.maxX, x)), y: Math.max(b.minY, Math.min(b.maxY, y)) }; },
            };
        },
    };

    /* =========================================================================
       DRAG TRANSFORM HELPERS
       Reciben (pct:{x,y}, ctx) y devuelven el value semántico.
       ========================================================================= */
    window.j0.ui.dragTransform = {
        cartesian: () => (pct) => ({ x: pct.x, y: pct.y }),
        axisX:     () => (pct) => pct.x,
        axisY:     () => (pct) => pct.y,
        polar:     () => (pct) => {
            const x = pct.x * 2 - 1; // –1 a 1
            const y = pct.y * 2 - 1;
            return {
                angle:  Math.atan2(y, x),           // radianes
                radius: Math.min(1, Math.hypot(x, y)),
            };
        },
    };

    /* =========================================================================
       UTILIDADES INTERNAS
       ========================================================================= */

    /* Compensación de scale CSS en el contenedor */
    function _cssScale(el) {
        const r = el.getBoundingClientRect();
        return {
            x: el.offsetWidth  ? r.width  / el.offsetWidth  : 1,
            y: el.offsetHeight ? r.height / el.offsetHeight : 1,
        };
    }

    /* Snap a grilla uniforme o a array de valores discretos */
    function _snap(val, snap) {
        if (!snap || snap === 0) return val;
        if (Array.isArray(snap)) {
            return snap.reduce((prev, cur) => Math.abs(cur - val) < Math.abs(prev - val) ? cur : prev);
        }
        return Math.round(val / snap) * snap;
    }

    /* Cursor global durante drag */
    function _setCursor(cursor) {
        document.documentElement.style.setProperty('cursor', cursor, 'important');
        document.documentElement.style.setProperty('user-select', cursor ? 'none' : '', 'important');
    }
    function _clearCursor() {
        document.documentElement.style.removeProperty('cursor');
        document.documentElement.style.removeProperty('user-select');
    }

    /* Ghost: clonar el elemento y arrastrarlo */
    function _createGhost(el) {
        const rect = el.getBoundingClientRect();
        const ghost = el.cloneNode(true);
        ghost.style.cssText = `
            position: fixed;
            left: ${rect.left}px; top: ${rect.top}px;
            width: ${rect.width}px; height: ${rect.height}px;
            opacity: 0.5; pointer-events: none;
            z-index: 99999; box-sizing: border-box;
        `;
        document.body.appendChild(ghost);
        el.style.opacity = '0.3';
        return ghost;
    }
    function _removeGhost(ghost, el) {
        ghost?.remove();
        if (el) el.style.opacity = '';
    }

    /* Autoscroll: detectar proximidad al borde de un scroll container */
    function _findScrollContainer(el) {
        let p = el.parentElement;
        while (p && p !== document.body) {
            const { overflow, overflowX, overflowY } = getComputedStyle(p);
            if (/auto|scroll/.test(overflow + overflowX + overflowY)) return p;
            p = p.parentElement;
        }
        return null;
    }

/* REEMPLAZAR FUNCIÓN _autoScroll EN src/010-j0-ui--public-web/j044-j0ui-dragger.js */
    function _autoScroll(container, clientX, clientY) {
        if (!container) return;
        const rect  = container.getBoundingClientRect();
        const edge  = 40;
        const speed = 10;
        
        // [!] FIX BUG SCROLL HORIZONTAL: Verifica si el estilo CSS permite scrollear en cada eje.
        const style = getComputedStyle(container);
        const canScrollX = /auto|scroll/.test(style.overflowX || style.overflow);
        const canScrollY = /auto|scroll/.test(style.overflowY || style.overflow);

        if (canScrollX) {
            if (clientX < rect.left  + edge) container.scrollLeft -= speed;
            if (clientX > rect.right - edge) container.scrollLeft += speed;
        }
        if (canScrollY) {
            if (clientY < rect.top   + edge) container.scrollTop  -= speed;
            if (clientY > rect.bottom- edge) container.scrollTop  += speed;
        }
    }

    /* Momentum: velocidad media de los últimos N ms */
    const MOMENTUM_WINDOW_MS = 80;
    const MOMENTUM_DECAY     = 0.92;

    function _velocityTracker() {
        const samples = [];
        return {
            track(x, y, t) {
                samples.push({ x, y, t });
                const cutoff = t - MOMENTUM_WINDOW_MS;
                while (samples.length > 1 && samples[0].t < cutoff) samples.shift();
            },
            velocity() {
                if (samples.length < 2) return { vx: 0, vy: 0 };
                const a = samples[0], b = samples[samples.length - 1];
                const dt = b.t - a.t;
                return dt > 0
                    ? { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt }
                    : { vx: 0, vy: 0 };
            },
        };
    }

    /* Resolve bounds: string | element | object */
    function _resolveBounds(bounds, el) {
        if (!bounds || bounds === 'parent') return window.j0.ui.dragBounds.rect(el.parentElement);
        if (bounds === 'viewport')          return window.j0.ui.dragBounds.viewport();
        if (bounds instanceof Element)      return window.j0.ui.dragBounds.rect(bounds);
        return bounds; // objeto con { get, contains, clamp }
    }

    /* Normalizar posición dentro del bounds a 0–1 */
    function _normalize(x, y, boundsObj) {
        const b = boundsObj.get();
        const w = b.maxX - b.minX || 1;
        const h = b.maxY - b.minY || 1;
        return {
            x: Math.max(0, Math.min(1, (x - b.minX) / w)),
            y: Math.max(0, Math.min(1, (y - b.minY) / h)),
        };
    }

    /* =========================================================================
       CORE: draggable()
       ========================================================================= */
    window.j0.ui.draggable = function (el, opts = {}) {

        const options = Object.assign({
            axis:       'xy',
            bounds:     'parent',
            contains:   null,
            clamp:      null,
            transform:  window.j0.ui.dragTransform.cartesian(),
            threshold:  4,
            snap:       0,
            ghost:      false,
            momentum:   false,
            enabled:    () => true,
            cursor:     null,
            onStart:    null,
            onMove:     null,
            onEnd:      null,
            onCancel:   null,
            onMomentum: null,
        }, opts);

        let active      = false;
        let cancelled   = false;
        let startClientX, startClientY;
        let ghostEl     = null;
        let scrollCont  = null;
        let velTracker  = null;
        let startValue  = null;
        let currentCtx  = null;
        let rafScroll   = null;

        const boundsObj = _resolveBounds(options.bounds, el);

        function _buildCtx(clientX, clientY, event) {
            // Compensar scale CSS del contenedor
            const scale = _cssScale(el.parentElement || el);
            let x = clientX / scale.x;
            let y = clientY / scale.y;

            // Restricción de eje
            if (options.axis === 'x') y = startClientY / scale.y;
            if (options.axis === 'y') x = startClientX / scale.x;

            // Clamp personalizado o de bounds
            const clampFn = options.clamp || ((cx, cy) => boundsObj.clamp(cx, cy));
            const clamped = clampFn(x, y);
            x = clamped.x; y = clamped.y;

            // Snap
            const b = boundsObj.get();
            const w = (b.maxX - b.minX) || 1;
            const h = (b.maxY - b.minY) || 1;
            const rawPctX = Math.max(0, Math.min(1, (x - b.minX) / w));
            const rawPctY = Math.max(0, Math.min(1, (y - b.minY) / h));
            const pct = {
                x: _snap(rawPctX, options.snap),
                y: _snap(rawPctY, options.snap),
            };

            const value = options.transform(pct, { el, event });

            return {
                el,
                x, y,
                dx: x - startClientX / scale.x,
                dy: y - startClientY / scale.y,
                pct,
                value,
                startValue,
                originalEvent: event,
                cancel() { cancelled = true; },
            };
        }

        function _onPointerMove(e) {
            if (!active) return;

            // Threshold: no declarar drag hasta mover N px
            if (!currentCtx) {
                const dist = Math.hypot(e.clientX - startClientX, e.clientY - startClientY);
                if (dist < options.threshold) return;
                // Threshold superado: declarar inicio
                currentCtx = _buildCtx(startClientX, startClientY, e);
                startValue  = currentCtx.value;
                currentCtx.startValue = startValue;
                if (ghostEl === null && options.ghost) ghostEl = _createGhost(el);
                _setCursor(options.cursor || (options.axis === 'x' ? 'ew-resize' : options.axis === 'y' ? 'ns-resize' : 'grabbing'));
                options.onStart?.(currentCtx);
                if (cancelled) { _end(e, true); return; }
            }

            currentCtx = _buildCtx(e.clientX, e.clientY, e);
            if (velTracker) velTracker.track(e.clientX, e.clientY, e.timeStamp);

            // Ghost: mover el clon
            if (ghostEl) {
                const b = boundsObj.get();
                ghostEl.style.left = (currentCtx.x) + 'px';
                ghostEl.style.top  = (currentCtx.y) + 'px';
            }

            options.onMove?.(currentCtx);
            if (cancelled) { _end(e, true); return; }

            // Autoscroll
            if (scrollCont) {
                cancelAnimationFrame(rafScroll);
                rafScroll = requestAnimationFrame(() => _autoScroll(scrollCont, e.clientX, e.clientY));
            }
        }

        function _onPointerUp(e) {
            if (!active) return;
            _end(e, false);
        }

        function _onKeyDown(e) {
            if (e.key === 'Escape' && active) {
                _end(e, true);
                return;
            }
            // Keyboard drag (accesibilidad)
            if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)) return;
            e.preventDefault();

            const b   = boundsObj.get();
            const w   = (b.maxX - b.minX) || 1;
            const h   = (b.maxY - b.minY) || 1;
            const pctX = currentCtx ? currentCtx.pct.x : 0;
            const pctY = currentCtx ? currentCtx.pct.y : 0;
            const step = e.shiftKey ? 0.1 : 0.01;

            let nx = pctX, ny = pctY;
            if (e.key === 'ArrowLeft')  nx = Math.max(0, nx - step);
            if (e.key === 'ArrowRight') nx = Math.min(1, nx + step);
            if (e.key === 'ArrowUp')    ny = Math.max(0, ny - step);
            if (e.key === 'ArrowDown')  ny = Math.min(1, ny + step);
            if (e.key === 'Home')       nx = 0;
            if (e.key === 'End')        nx = 1;
            if (e.key === 'PageUp')     ny = Math.max(0, ny - 0.1);
            if (e.key === 'PageDown')   ny = Math.min(1, ny + 0.1);

            const syntheticX = b.minX + nx * w;
            const syntheticY = b.minY + ny * h;
            if (!startValue) startValue = options.transform({ x: pctX, y: pctY }, { el, event: e });
            currentCtx = _buildCtx(syntheticX, syntheticY, e);
            options.onMove?.(currentCtx);

            // ARIA
            const val = typeof currentCtx.value === 'number' ? currentCtx.value : currentCtx.pct.x;
            el.setAttribute('aria-valuenow', parseFloat(val.toFixed(4)));
        }

        function _end(e, cancel) {
            if (!active) return;
            active = false;
            el.removeEventListener('pointermove', _onPointerMove);
            el.removeEventListener('pointerup',   _onPointerUp);
            el.removeEventListener('pointercancel', _end);
            cancelAnimationFrame(rafScroll);
            _clearCursor();
            _removeGhost(ghostEl, el);
            ghostEl = null;

            if (cancel && currentCtx) {
                options.onCancel?.(currentCtx);
                return;
            }

            if (currentCtx) {
                options.onEnd?.(currentCtx);

                // Momentum
                if (options.momentum && velTracker && options.onMomentum) {
                    let { vx, vy } = velTracker.velocity();
                    let px = currentCtx.pct.x, py = currentCtx.pct.y;
                    const decay = () => {
                        if (Math.abs(vx) < 0.0001 && Math.abs(vy) < 0.0001) return;
                        px = Math.max(0, Math.min(1, px + vx));
                        py = Math.max(0, Math.min(1, py + vy));
                        vx *= MOMENTUM_DECAY;
                        vy *= MOMENTUM_DECAY;
                        const b = boundsObj.get();
                        const mc = _buildCtx(b.minX + px * (b.maxX - b.minX), b.minY + py * (b.maxY - b.minY), e);
                        options.onMomentum(mc);
                        requestAnimationFrame(decay);
                    };
                    requestAnimationFrame(decay);
                }
            }

            currentCtx = null;
            cancelled  = false;
            startValue = null;
        }

        function _onPointerDown(e) {
            if (e.button !== 0 && e.pointerType === 'mouse') return; // solo botón izquierdo
            if (!options.enabled()) return;
            e.preventDefault();

            active       = true;
            cancelled    = false;
            currentCtx   = null;
            startClientX = e.clientX;
            startClientY = e.clientY;
            velTracker   = options.momentum ? _velocityTracker() : null;
            scrollCont   = _findScrollContainer(el);

            el.setPointerCapture(e.pointerId);
            el.addEventListener('pointermove',   _onPointerMove);
            el.addEventListener('pointerup',     _onPointerUp);
            el.addEventListener('pointercancel', (ev) => _end(ev, true));
        }

        /* Accesibilidad ARIA */
        if (!el.hasAttribute('role'))     el.setAttribute('role', 'slider');
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');

        el.addEventListener('pointerdown', _onPointerDown);
        el.addEventListener('keydown',     _onKeyDown);

        return {
            destroy() {
                el.removeEventListener('pointerdown', _onPointerDown);
                el.removeEventListener('keydown',     _onKeyDown);
                if (active) _end(null, true);
            },
        };
    };

    /* =========================================================================
       MULTI-THUMB: draggableGroup()
       Gestiona orden y colisión entre thumbs sobre un track.
       ========================================================================= */
    window.j0.ui.draggableGroup = function (elements, opts = {}) {

        const options = Object.assign({
            axis:    'x',
            bounds:  'parent',
            collide: 'push',   // 'push' | 'stop' | 'snap'
            snap:    0,
            onMove:  null,
            onEnd:   null,
        }, opts);

        // Estado de posición (pct 0–1) por elemento
        // Lee la posición declarada en style.left / style.top del HTML (ej. "8%" → 0.08)
        // En lugar de espaciar uniformemente por índice, lo que causaba saltos en el primer drag.
        const axis = options.axis;
        const positions = new Map();
        elements.forEach((el, i) => {
            const styleStr = axis === 'y' ? el.style.top : el.style.left;
            const pct = parseFloat(styleStr);
            positions.set(el, isNaN(pct) ? i / Math.max(1, elements.length - 1) : pct / 100);
        });

        // Estado de snap (unidos)
        const snapped = new Map(); // el → el (su pareja)

        const handles = elements.map((el, idx) => {
            return window.j0.ui.draggable(el, {
                axis:    options.axis,
                bounds:  options.bounds,
                snap:    options.snap,
                transform: window.j0.ui.dragTransform.axisX(),
                enabled: () => true,

                onMove(ctx) {
                    let newPct = ctx.pct.x;
                    const prev = elements[idx - 1];
                    const next = elements[idx + 1];
                    const prevPct = prev ? positions.get(prev) : -Infinity;
                    const nextPct = next ? positions.get(next) :  Infinity;

                    if (options.collide === 'stop') {
                        newPct = Math.max(prevPct, Math.min(nextPct, newPct));

                    } else if (options.collide === 'push') {
                        // Empujar hacia adelante
                        if (newPct > nextPct && next) {
                            positions.set(next, newPct);
                            next.style[options.axis === 'x' ? 'left' : 'top'] = (newPct * 100) + '%';
                            options.onMove?.({ el: next, pct: { x: newPct, y: 0 }, value: newPct });
                        }
                        // Empujar hacia atrás
                        if (newPct < prevPct && prev) {
                            positions.set(prev, newPct);
                            prev.style[options.axis === 'x' ? 'left' : 'top'] = (newPct * 100) + '%';
                            options.onMove?.({ el: prev, pct: { x: newPct, y: 0 }, value: newPct });
                        }

                    } else if (options.collide === 'snap') {
                        // Snap: unirse al vecino, moverse juntos
                        const partner = snapped.get(el);
                        if (partner) {
                            // Mover juntos
                            const partnerIdx = elements.indexOf(partner);
                            const clampedForPartner = partnerIdx < idx
                                ? Math.max(positions.get(elements[partnerIdx - 1] ?? null) ?? 0, newPct)
                                : Math.min(positions.get(elements[partnerIdx + 1] ?? null) ?? 1, newPct);
                            positions.set(partner, clampedForPartner);
                            partner.style[options.axis === 'x' ? 'left' : 'top'] = (clampedForPartner * 100) + '%';
                            options.onMove?.({ el: partner, pct: { x: clampedForPartner }, value: clampedForPartner });
                        }
                        // Detectar nuevo snap
                        if (Math.abs(newPct - nextPct) < 0.01 && next && !snapped.has(el)) {
                            snapped.set(el, next); snapped.set(next, el);
                            el.setAttribute('data-j0-drag-snapped', 'true');
                            next.setAttribute('data-j0-drag-snapped', 'true');
                        }
                        // Alt: separar
                        if (ctx.originalEvent?.altKey && snapped.has(el)) {
                            const p = snapped.get(el);
                            snapped.delete(el); snapped.delete(p);
                            el.removeAttribute('data-j0-drag-snapped');
                            p?.removeAttribute('data-j0-drag-snapped');
                        }
                    }

                    positions.set(el, newPct);
                    el.style[options.axis === 'x' ? 'left' : 'top'] = (newPct * 100) + '%';

                    // Actualizar ARIA
                    el.setAttribute('aria-valuenow', newPct.toFixed(4));

                    options.onMove?.({ el, pct: { x: newPct, y: 0 }, value: newPct, allPositions: Object.fromEntries(positions) });
                },

                onEnd(ctx) {
                    options.onEnd?.({ el, pct: ctx.pct, value: ctx.value, allPositions: Object.fromEntries(positions) });
                },
            });
        });

        return {
            getPositions: () => Object.fromEntries(positions),
            setPosition(el, pct) {
                positions.set(el, pct);
                el.style[options.axis === 'x' ? 'left' : 'top'] = (pct * 100) + '%';
            },
            destroy() { handles.forEach(h => h.destroy()); },
        };
    };

    /* =========================================================================
       AUTO-INIT DESDE DOM
       Lee data-j0-drag-group en tracks y registra grupos al boot.
       ========================================================================= */
    function _autoInit() {
        // Tracks con grupos declarados en HTML
        document.querySelectorAll('[data-j0-drag-group-container]').forEach(track => {
            const collide = track.getAttribute('data-j0-drag-collide') || 'push';
            const orderAttr = track.getAttribute('data-j0-drag-order');
            const axis  = track.getAttribute('data-j0-drag-axis') || 'x';
            const snap  = parseFloat(track.getAttribute('data-j0-drag-snap') || '0');

            // Obtener thumbs en orden declarado o en orden DOM
            let thumbs;
            if (orderAttr) {
                const keys = orderAttr.split(',').map(k => k.trim());
                thumbs = keys.map(k => track.querySelector(`[data-j0-bind="${k}"]`)).filter(Boolean);
            } else {
                thumbs = Array.from(track.querySelectorAll('[data-j0-draggable]'));
            }

            if (thumbs.length < 2) return;

            const handle = window.j0.ui.draggableGroup(thumbs, {
                axis, collide, snap,
                bounds: track,
                onMove({ el, value }) {
                    const key = el.getAttribute('data-j0-bind');
                    if (key) window.j0.ui.bind(key, value, el.closest('[data-j0-bind-scope]') || document);
                },
            });

            // Guardar handle para cleanup
            track._j0DragHandle = handle;
        });

        // Elementos draggables simples
        document.querySelectorAll('[data-j0-draggable]').forEach(el => {
            if (el.closest('[data-j0-drag-group-container]')) return; // ya manejado por grupo
            const axis  = el.getAttribute('data-j0-drag-axis') || 'xy';
            const ghost = el.hasAttribute('data-j0-drag-ghost');
            const snap  = parseFloat(el.getAttribute('data-j0-drag-snap') || '0');
            const transform = axis === 'x' ? window.j0.ui.dragTransform.axisX()
                            : axis === 'y' ? window.j0.ui.dragTransform.axisY()
                            : window.j0.ui.dragTransform.cartesian();

            window.j0.ui.draggable(el, {
                axis, ghost, snap, transform,
                onMove({ el, value }) {
                    const key = el.getAttribute('data-j0-bind');
                    if (key) window.j0.ui.bind(key, value, el.closest('[data-j0-bind-scope]') || document);
                },
            });
        });
    }

    window.j0.bus.on('system:ready', _autoInit);

    // Re-init cuando j0-for agrega elementos dinámicos
    window.j0.bus.on('dom:updated', ({ container }) => {
        if (container) {
            container.querySelectorAll('[data-j0-drag-group-container], [data-j0-draggable]').forEach(() => _autoInit());
        }
    });

    // Cleanup en window:close
    window.j0.bus.on('window:close', ({ trigger }) => {
        const win = trigger?.closest('j0-window');
        win?.querySelectorAll('[data-j0-drag-group-container]').forEach(track => {
            track._j0DragHandle?.destroy();
        });
    });

    window.j0.logger?.log('[j0ui:Dragger] inicializado.');

})();
