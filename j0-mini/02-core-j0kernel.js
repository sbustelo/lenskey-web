(function () {
	"use strict";
	
	// Prevención de doble ejecución
	if (window.j0 && window.j0.registry) return;

	// Inicialización del Espacio de Nombres
	window.j0 = window.j0 || {};
	
	// Vinculación con el EventBus (Cargado previamente en 01-bus-j0kernel.js)
	window.j0.bus = window.j0.bus || new EventChannel("global");
	window.j0.bus.schema = window.j0.bus.schema || {};

	// Registros Base y Manifiesto de Memoria
	window.j0.registry = window.j0.registry || new Map();
	window.j0.manifest = window.j0.manifest || { bases: {}, tpl_bases: {} };

	// Métodos Globales del Core
	window.j0.register = (name, instance) => {
		window.j0.registry.set(name, instance);
		window.j0.bus.emit("module:registered", { name });
	};

	window.j0.get = (name) => window.j0.registry.get(name);
})();