const encoder = new TextEncoder();
const COOKIE_NAME = "biberstein_private";
const SESSION_SECONDS = 8 * 60 * 60;

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function privatePage(message = "", admin = false) {
  return `<!doctype html>
<html lang="de-CH">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Privat | Biberstein IT &amp; Consulting</title>
  <style>
    :root { color-scheme: light; font-family: Arial, sans-serif; background: #f4f6f2; color: #18352e; }
    * { box-sizing: border-box; }
    body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 24px; }
    main { width: min(100%, 420px); padding: 42px; border: 1px solid #e0e6df; border-radius: 24px; background: white; box-shadow: 0 18px 55px #18352e14; }
    .brand { margin: 0 0 28px; color: #286252; font-size: 14px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    h1 { margin: 0 0 12px; font-size: clamp(26px,7.4vw,38px); letter-spacing:-.03em; }
    p { color: #62716b; line-height: 1.6; }
    label { display: block; margin: 22px 0 8px; font-size: 14px; font-weight: 700; }
    input { width: 100%; padding: 13px 14px; border: 1px solid #cbd6cf; border-radius: 10px; font: inherit; }
    input:focus { outline: 3px solid #d7eab0; border-color: #286252; }
    button { width: 100%; margin-top: 14px; padding: 13px 18px; border: 0; border-radius: 999px; background: #286252; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    button:hover { background: #173e34; }
    .message { min-height: 1.5em; color: #a23328; }
    .back { display: inline-block; margin-top: 22px; color: #286252; }
    @media (max-width: 480px) { main { padding: 30px 24px; } }
  </style>
</head>
<body>
  <main>
    <p class="brand">Biberstein IT &amp; Consulting</p>
    <h1>${admin ? 'Davos verwalten' : 'Privat'}</h1>
    <p>${admin ? 'Melde dich mit deinem Passwort für «Privat» an. Das Gruppenpasswort gilt nur für die Reiseseite.' : 'Dieser Bereich ist passwortgeschützt. Bitte gib das Passwort ein.'}</p>
    <form method="post" action="/privat/login${admin ? '?next=davos' : ''}">
      <label for="password">Passwort</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
      <button type="submit">Anmelden</button>
    </form>
    <p class="message" role="alert">${message}</p>
    <a class="back" href="/">Zurück zur Website</a>
  </main>
</body>
</html>`;
}

function authorizedPage() {
  return `<!doctype html>
<html lang="de-CH">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Privat | Biberstein IT &amp; Consulting</title>
  <style>
    :root { color-scheme: light; font-family: Arial, sans-serif; background: #f4f6f2; color: #18352e; }
    * { box-sizing: border-box; }
    body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 24px; }
    main { width: min(100%, 620px); padding: 42px; border: 1px solid #e0e6df; border-radius: 24px; background: white; box-shadow: 0 18px 55px #18352e14; }
    .brand { margin: 0 0 28px; color: #286252; font-size: 14px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    h1 { margin: 0 0 12px; font-size: 42px; }
    p { color: #62716b; line-height: 1.6; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 28px; }
    button { padding: 11px 18px; border: 0; border-radius: 999px; background: #286252; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    a { color: #286252; }
    @media (max-width: 480px) { main { padding: 30px 24px; } }
  </style>
</head>
<body>
  <main>
    <p class="brand">Biberstein IT &amp; Consulting</p>
    <h1>Privat</h1>
    <a href="/davos/" style="display:block;text-decoration:none;background:#102e54 url('/davos/panorama.webp') 66% center/cover;border-radius:18px;overflow:hidden;margin-top:24px;color:#fff">
      <div style="background:linear-gradient(90deg,#0c274ddd,transparent 85%);padding:30px 22px"><span style="font-size:14px;letter-spacing:.04em;font-weight:bold">26. – 28. Dezember 2026</span>
      <strong style="display:block;font-size:36px;letter-spacing:-.04em;margin:8px 0">Davos</strong>
      <span style="font-size:16px;font-weight:bold">Reiseseite öffnen</span></div>
    </a>
    <a href="/privat/davos/" style="display:block;background:#edf4f1;color:#184c40;padding:19px 22px;border-radius:16px;margin-top:12px;text-decoration:none">
      <strong style="font-size:20px">Davos verwalten</strong>
      <span style="display:block;margin-top:6px;line-height:1.45">Sicherungen, Speicher und Löschrechte</span>
    </a>
    <div class="actions">
      <form method="post" action="/privat/logout"><button type="submit">Abmelden</button></form>
      <a href="/">Zurück zur Website</a>
    </div>
  </main>
</body>
</html>`;
}

function constantTimeEqual(left, right) {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

async function signSession(secret, expiry) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(`${COOKIE_NAME}:${expiry}`)),
  );
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hasValidSession(request, secret) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const cookie = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!cookie) return false;

  const value = cookie.slice(COOKIE_NAME.length + 1);
  const separator = value.indexOf(".");
  if (separator < 1) return false;
  const expiry = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  if (!/^\d{10}$/.test(expiry) || Number(expiry) <= Math.floor(Date.now() / 1000)) return false;
  return constantTimeEqual(signature, await signSession(secret, expiry));
}

function htmlResponse(content, status = 200, additionalHeaders = {}) {
  return new Response(content, {
    status,
    headers: {
      ...securityHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      ...additionalHeaders,
    },
  });
}

function redirect(path, headers = {}) {
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store", ...headers },
  });
}

function sameOriginPost(request, url) {
  const origin = request.headers.get("Origin");
  return !origin || origin === url.origin;
}

__DAVOS_SERVER__


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if(path==='/mcp')return dvPrivateTools(request,env);
    if (path === "/davos" || path.startsWith("/davos/")) {
      try { return await davos(request,env,url); }
      catch { return path.startsWith("/davos/api/") ? dvJson({error:"Verbindung fehlgeschlagen. Bitte versuche es erneut."},503) : dvLogin("Dienst vorübergehend nicht verfügbar. Versuche es erneut.",503); }
    }

    if (path === "/privat/davos") return redirect(dvAdminPath);
    if (path.startsWith(dvAdminPath)) {
      try { return await dvAdmin(request,env,url); }
      catch { return dvJson({error:"Verwaltung vorübergehend nicht verfügbar. Bitte nochmals versuchen."},503); }
    }
    if (path === "/privat" || path === "/privat/") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD", ...securityHeaders } });
      }
      const secret = env.PRIVATE_PAGE_PASSWORD;
      if (typeof secret !== "string" || !secret) {
        return htmlResponse("<h1>Zugang vorübergehend nicht verfügbar</h1>", 503);
      }
      if (await hasValidSession(request, secret)) {
        return htmlResponse(request.method === "HEAD" ? "" : authorizedPage());
      }
      return htmlResponse(request.method === "HEAD" ? "" : privatePage());
    }

    if (path === "/privat/login" && request.method === "POST") {
      if (!sameOriginPost(request, url)) return new Response("Forbidden", { status: 403, headers: securityHeaders });
      const secret = env.PRIVATE_PAGE_PASSWORD;
      if (typeof secret !== "string" || !secret) {
        return htmlResponse("<h1>Zugang vorübergehend nicht verfügbar</h1>", 503);
      }
      const admin = url.searchParams.get('next') === 'davos';
      const declaredLength = Number(request.headers.get("Content-Length") || 0);
      if (declaredLength > 4096) return new Response("Payload too large", { status: 413, headers: securityHeaders });
      let filter;
      if (env.DB) {
        try {
          filter = await dvAttempt(request,env,'private');
          if(filter.limited)return htmlResponse(privatePage('Zu viele Versuche. Bitte warte zehn Minuten.',admin),429);
        } catch {return htmlResponse(privatePage('Anmeldung vorübergehend nicht verfügbar.',admin),503)}
      }
      let submitted = "";
      try {
        const form = await request.formData();
        const value = form.get("password");
        if (typeof value === "string") submitted = value.slice(0, 256);
      } catch {
        return htmlResponse(privatePage("Bitte gib das Passwort ein.",admin), 400);
      }
      if (!constantTimeEqual(submitted, secret)) {
        return htmlResponse(privatePage("Das Passwort stimmt nicht. Bitte versuche es nochmals.",admin), 401);
      }
      if(filter)await env.DB.prepare('DELETE FROM dv_attempts WHERE id=? OR expires<=?').bind(filter.address,Date.now()).run();
      const expiry = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
      const signature = await signSession(secret, expiry);
      const cookie = `${COOKIE_NAME}=${expiry}.${signature}; Path=/privat; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
      return redirect(admin ? dvAdminPath : "/privat", { "Set-Cookie": cookie });
    }

    if (path === "/privat/logout" && request.method === "POST") {
      if (!sameOriginPost(request, url)) return new Response("Forbidden", { status: 403, headers: securityHeaders });
      return redirect("/privat", {
        "Set-Cookie": `${COOKIE_NAME}=; Path=/privat; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
      });
    }

    if (path.startsWith("/privat/")) return new Response("Not found", { status: 404, headers: securityHeaders });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD", ...securityHeaders } });
    }

    if (path === "/") return redirect("/davos/");
    return new Response("Not found", { status: 404, headers: securityHeaders });
  },
};
