// Windows delivers host messages as events; pass them to the handler the interface already has.
window.chrome?.webview?.addEventListener("message", (e) => window.onNative && window.onNative(JSON.parse(e.data)));
