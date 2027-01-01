// Gives the shared interface the same bridge the Windows app has, carried over HTTP.
(function () {
  window.WEB_REMOTE = true;
  const deliver = (m) => window.onNative && window.onNative(m);
  const send = (body) => fetch("/send", { method: "POST", headers: { "Content-Type": "application/json" }, body })
    .then((r) => r.status === 200 ? r.json() : null).then((m) => m && deliver(m)).catch(() => {});
  let ready = false, open = false;
  const events = new EventSource("/events");
  events.onmessage = (e) => deliver(JSON.parse(e.data));
  events.onopen = () => { open = true; if (ready) send('{"type":"ready"}'); };
  window.chrome = window.chrome || {};
  window.chrome.webview = { postMessage(s) {
    // "ready" must wait for the event stream, or the TV's first replies are missed.
    if (s === '{"type":"ready"}') { ready = true; if (!open) return; }
    send(s);
  } };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) deliver({ type: "resume" }); });
})();
