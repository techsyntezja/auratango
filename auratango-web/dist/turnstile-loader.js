// Install synchronously before the existing form handlers, loading the module on demand.
window.auraProtectedFetch=(...args)=>import('/turnstile-client.js?v=1').then(()=>window.auraProtectedFetch(...args));
