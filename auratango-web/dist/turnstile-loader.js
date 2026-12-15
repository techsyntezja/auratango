// Install synchronously before the existing form handlers, loading the module on demand.
window.auraProtectedFetch=(...args)=>import('/turnstile-client.js?v=staff-security-2').then(({protectedFetch})=>protectedFetch(...args));
