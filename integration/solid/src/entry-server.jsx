import { createHandler, StartServer } from "@solidjs/start/server";
export default createHandler(() => (
  <StartServer
    document={(p) => (
      <html lang="ar" dir="rtl">
        <head>{p.assets}</head>
        <body>
          <div id="app">{p.children}</div>
          {p.scripts}
        </body>
      </html>
    )}
  />
));
