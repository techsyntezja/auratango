// Install synchronously before the existing form handlers, loading the module on demand.
window.auraProtectedFetch=(...args)=>import('/turnstile-client.js?v=staff-session-4').then(({protectedFetch})=>protectedFetch(...args));
