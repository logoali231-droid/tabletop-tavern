/*
 * Tabletop Tavern — service worker.
 *
 * O jogo tem que abrir sem rede: o casco (index + manifest + ícones) fica em
 * cache na instalação, as páginas são network-first (para pegar deploy novo) e
 * os assets com hash do Vite são cache-first. Requisições para outros domínios
 * (MantleDB) passam direto: save na nuvem nunca é cacheado.
 */
const VERSION = 'tabletop-tavern-v1';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const SHELL_FILES = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];
/** Limite simples para o cache de runtime não crescer sem fim. */
const RUNTIME_MAX_ENTRIES = 80;

/**
 * Além do casco, guarda os arquivos com hash que o index.html referencia.
 * Sem isso, o primeiro acesso offline dependeria do cache HTTP do navegador.
 */
async function precacheBuild(cache) {
  const response = await fetch('/index.html', { cache: 'reload' });
  if (!response.ok) return;
  const html = await response.text();
  await cache.put('/index.html', new Response(html, { headers: response.headers }));
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  await Promise.all(assets.map((url) => cache.add(url).catch(() => {})));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(async (cache) => {
        await cache.addAll(SHELL_FILES);
        await precacheBuild(cache);
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

async function trimRuntimeCache() {
  const cache = await caches.open(RUNTIME_CACHE);
  const keys = await cache.keys();
  if (keys.length <= RUNTIME_MAX_ENTRIES) return;
  await Promise.all(keys.slice(0, keys.length - RUNTIME_MAX_ENTRIES).map((key) => cache.delete(key)));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro, cache depois — assim um deploy novo aparece e o
  // jogo ainda abre no metrô.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(async () => (
          (await caches.match('/index.html')) ?? (await caches.match('/'))
        )),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(RUNTIME_CACHE)
            .then((cache) => cache.put(request, copy))
            .then(trimRuntimeCache)
            .catch(() => {});
        }
        return response;
      });
    }),
  );
});
