// Install synchronously before the existing form handlers, loading the module on demand.
window.auraProtectedFetch=(...args)=>import('/turnstile-client.js?v=staff-reads-3').then(({protectedFetch})=>protectedFetch(...args));
