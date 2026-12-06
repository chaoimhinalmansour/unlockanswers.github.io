"use strict";

const ROOT = new URL(self.registration.scope);
const SETTINGS = {"release":"vcd704f37f087d77c","bases":["/unlock-media-morning-01/","/unlock-media-morning-02/","/unlock-media-morning-03/","/unlock-media-homework/","/unlock-media-classroom/"],"pages":["classroom/index.html","comic.html","courseware/index.html","courseware/units/B01-LS-U01.html","courseware/units/B01-LS-U02.html","courseware/units/B01-LS-U03.html","courseware/units/B01-LS-U04.html","courseware/units/B01-LS-U05.html","courseware/units/B01-LS-U06.html","courseware/units/B01-LS-U07.html","courseware/units/B01-LS-U08.html","courseware/units/B01-RW-U01.html","courseware/units/B01-RW-U02.html","courseware/units/B01-RW-U03.html","courseware/units/B01-RW-U04.html","courseware/units/B01-RW-U05.html","courseware/units/B01-RW-U06.html","courseware/units/B01-RW-U07.html","courseware/units/B01-RW-U08.html","courseware/units/B02-LS-U01.html","courseware/units/B02-LS-U02.html","courseware/units/B02-LS-U03.html","courseware/units/B02-LS-U04.html","courseware/units/B02-LS-U05.html","courseware/units/B02-LS-U06.html","courseware/units/B02-LS-U07.html","courseware/units/B02-LS-U08.html","courseware/units/B02-RW-U01.html","courseware/units/B02-RW-U02.html","courseware/units/B02-RW-U03.html","courseware/units/B02-RW-U04.html","courseware/units/B02-RW-U05.html","courseware/units/B02-RW-U06.html","courseware/units/B02-RW-U07.html","courseware/units/B02-RW-U08.html","courseware/units/B03-LS-U01.html","courseware/units/B03-LS-U02.html","courseware/units/B03-LS-U03.html","courseware/units/B03-LS-U04.html","courseware/units/B03-LS-U05.html","courseware/units/B03-LS-U06.html","courseware/units/B03-LS-U07.html","courseware/units/B03-LS-U08.html","courseware/units/B03-RW-U01.html","courseware/units/B03-RW-U02.html","courseware/units/B03-RW-U03.html","courseware/units/B03-RW-U04.html","courseware/units/B03-RW-U05.html","courseware/units/B03-RW-U06.html","courseware/units/B03-RW-U07.html","courseware/units/B03-RW-U08.html","courseware/units/B04-LS-U01.html","courseware/units/B04-LS-U02.html","courseware/units/B04-LS-U03.html","courseware/units/B04-LS-U04.html","courseware/units/B04-LS-U05.html","courseware/units/B04-LS-U06.html","courseware/units/B04-LS-U07.html","courseware/units/B04-LS-U08.html","courseware/units/B04-RW-U01.html","courseware/units/B04-RW-U02.html","courseware/units/B04-RW-U03.html","courseware/units/B04-RW-U04.html","courseware/units/B04-RW-U05.html","courseware/units/B04-RW-U06.html","courseware/units/B04-RW-U07.html","courseware/units/B04-RW-U08.html","courseware/units/B05-LS-U01.html","courseware/units/B05-LS-U02.html","courseware/units/B05-LS-U03.html","courseware/units/B05-LS-U04.html","courseware/units/B05-LS-U05.html","courseware/units/B05-LS-U06.html","courseware/units/B05-LS-U07.html","courseware/units/B05-LS-U08.html","courseware/units/B05-LS-U09.html","courseware/units/B05-LS-U10.html","courseware/units/B05-RW-U01.html","courseware/units/B05-RW-U02.html","courseware/units/B05-RW-U03.html","courseware/units/B05-RW-U04.html","courseware/units/B05-RW-U05.html","courseware/units/B05-RW-U06.html","courseware/units/B05-RW-U07.html","courseware/units/B05-RW-U08.html","courseware/units/B05-RW-U09.html","courseware/units/B05-RW-U10.html","feedback/index.html","homework-alpha.html","homework-pdfs/index.html","homework.html","index.html","morning-read/index.html","practice/index.html","practice/pe/b01-u01/comic.html","practice/pe/b01-u01/index.html","practice/pe/b01-u02/comic.html","practice/pe/b01-u02/index.html","practice/pe/b01-u03/comic.html","practice/pe/b01-u03/index.html","practice/pe/b01-u04/comic.html","practice/pe/b01-u04/index.html","practice/pe/b01-u05/comic.html","practice/pe/b01-u05/index.html","practice/pe/b01-u06/comic.html","practice/pe/b01-u06/index.html","practice/pe/b01-u07/comic.html","practice/pe/b01-u07/index.html","practice/pe/b01-u08/comic.html","practice/pe/b01-u08/index.html","practice/pe/b02-u01/comic.html","practice/pe/b02-u01/index.html","practice/pe/b02-u02/comic.html","practice/pe/b02-u02/index.html","practice/pe/b02-u03/comic.html","practice/pe/b02-u03/index.html","practice/pe/b02-u04/comic.html","practice/pe/b02-u04/index.html","practice/pe/b02-u05/comic.html","practice/pe/b02-u05/index.html","practice/pe/b02-u06/comic.html","practice/pe/b02-u06/index.html","practice/pe/b02-u07/comic.html","practice/pe/b02-u07/index.html","practice/pe/b02-u08/comic.html","practice/pe/b02-u08/index.html","practice/pe/b03-u01/comic.html","practice/pe/b03-u01/index.html","practice/pe/b03-u03/comic.html","practice/pe/b03-u03/index.html","practice/pe/b03-u04/comic.html","practice/pe/b03-u04/index.html","practice/pe/b03-u05/comic.html","practice/pe/b03-u05/index.html","practice/pe/b03-u06/comic.html","practice/pe/b03-u06/index.html","practice/pe/b03-u07/comic.html","practice/pe/b03-u07/index.html","practice/pe/b03-u08/comic.html","practice/pe/b03-u08/index.html","practice/pe/b04-u01/comic.html","practice/pe/b04-u01/index.html","practice/pe/b04-u02/comic.html","practice/pe/b04-u02/index.html","practice/pe/b04-u03/comic.html","practice/pe/b04-u03/index.html","practice/pe/b04-u04/comic.html","practice/pe/b04-u04/index.html","practice/pe/b04-u05/comic.html","practice/pe/b04-u05/index.html","practice/pe/b04-u06/comic.html","practice/pe/b04-u06/index.html","practice/pe/b04-u07/comic.html","practice/pe/b04-u07/index.html","practice/pe/b04-u08/comic.html","practice/pe/b04-u08/index.html","practice/pe/b05-u01/comic.html","practice/pe/b05-u01/index.html","practice/pe/b05-u02/comic.html","practice/pe/b05-u02/index.html","practice/pe/b05-u03/comic.html","practice/pe/b05-u03/index.html","practice/pe/b05-u04/comic.html","practice/pe/b05-u04/index.html","practice/pe/b05-u05/comic.html","practice/pe/b05-u05/index.html","practice/pe/b05-u06/comic.html","practice/pe/b05-u06/index.html","practice/pe/b05-u07/comic.html","practice/pe/b05-u07/index.html","practice/pe/b05-u08/comic.html","practice/pe/b05-u08/index.html","practice/pe/b05-u09/comic.html","practice/pe/b05-u09/index.html","practice/pe/b05-u10/comic.html","practice/pe/b05-u10/index.html","practice/preview-p1.html","practice/review.html","practice/speaking.html","practice/teaching.html","practice/vocabulary-homework.html","student-alpha.html","student.html","teacher-alpha.html","teacher.html","writing-review.html"],"shards":{"assets":"1-login-4043f6a4","assets/B2U01/pictures":"2","assets/B2U02/pictures":"3","assets/B2U03/pictures":"4","assets/B2U04/pictures":"5","assets/B2U05/pictures":"6","assets/B2U06/pictures":"7","assets/B2U07/pictures":"8","assets/B2U08/pictures":"9","assets/B3U01/pictures":"10","assets/B3U02/pictures":"11","assets/B3U03/pictures":"12","assets/B3U04/pictures":"13","assets/B3U05/pictures":"14","assets/B3U06/pictures":"15","assets/B3U07/pictures":"16","assets/B3U08/pictures":"17","assets/alpha/audio":"18","assets/classroom/audio":"19","assets/classroom/images":"20","assets/homework-vocabulary/media":"21","assets/lesson-dictation-audio-v1":"22","assets/preclass-vocabulary/media":"23","assets/stp1116/audio":"24","assets/stp1116/pictures":"25","assets/unlock-vocabulary/media":"26-pe-vd819153815067196","assets/vocabulary-feedback-v1":"27","assets/word-dictation-en-gb-v1":"28","assets/word-dictation-v1":"29","courseware/media/lesson-art":"30","courseware/runtime/base":"31","courseware/runtime/framed":"32","courseware/runtime/shared":"33","courseware/runtime/unit6":"34","courseware/visuals":"35","homework-pdfs":"36","homework-pdfs/alpha":"37","morning-read/checkpoints":"38","morning-read/podcasts":"39","morning-read/shared/podcast-portraits":"40","morning-read/spelling-assets/audio":"41","practice/data/classroom-vocabulary":"42","practice/speaking/b01-ls-u01-h1":"43","practice/speaking/b01-ls-u01-h2":"44","practice/speaking/b01-ls-u01-h3":"45","practice/speaking/b01-ls-u02-h1":"46","practice/speaking/b01-ls-u02-h2":"47","practice/speaking/b01-ls-u02-h3":"48","practice/speaking/b01-ls-u03-h1":"49","practice/speaking/b01-ls-u03-h2":"50","practice/speaking/b01-ls-u03-h3":"51","practice/speaking/b01-ls-u04-h1":"52","practice/speaking/b01-ls-u04-h2":"53","practice/speaking/b01-ls-u04-h3":"54","practice/speaking/b01-ls-u05-h1":"55","practice/speaking/b01-ls-u05-h2":"56","practice/speaking/b01-ls-u05-h3":"57","practice/speaking/b01-ls-u06-h1":"58","practice/speaking/b01-ls-u06-h2":"59","practice/speaking/b01-ls-u06-h3":"60","practice/speaking/b01-ls-u07-h1":"61","practice/speaking/b01-ls-u07-h2":"62","practice/speaking/b01-ls-u07-h3":"63","practice/speaking/b01-ls-u08-h1":"64","practice/speaking/b01-ls-u08-h2":"65","practice/speaking/b01-ls-u08-h3":"66","practice/speaking/b02-ls-u01-h1":"67","practice/speaking/b02-ls-u01-h2":"68","practice/speaking/b02-ls-u01-h3":"69","practice/speaking/b02-ls-u02-h1":"70","practice/speaking/b02-ls-u02-h2":"71","practice/speaking/b02-ls-u02-h3":"72","practice/speaking/b02-ls-u03-h1":"73","practice/speaking/b02-ls-u03-h2":"74","practice/speaking/b02-ls-u03-h3":"75","practice/speaking/b02-ls-u04-h1":"76","practice/speaking/b02-ls-u04-h2":"77","practice/speaking/b02-ls-u04-h3":"78","practice/speaking/b02-ls-u05-h1":"79","practice/speaking/b02-ls-u05-h2":"80","practice/speaking/b02-ls-u05-h3":"81","practice/speaking/b02-ls-u06-h1":"82","practice/speaking/b02-ls-u06-h2":"83","practice/speaking/b02-ls-u06-h3":"84","practice/speaking/b02-ls-u07-h1":"85","practice/speaking/b02-ls-u07-h2":"86","practice/speaking/b02-ls-u07-h3":"87","practice/speaking/b02-ls-u08-h1":"88","practice/speaking/b02-ls-u08-h2":"89","practice/speaking/b02-ls-u08-h3":"90","practice/speaking/b03-ls-u01-h1":"91","practice/speaking/b03-ls-u01-h2":"92","practice/speaking/b03-ls-u01-h3":"93","practice/speaking/b03-ls-u02":"94","practice/speaking/b03-ls-u02-h1":"95","practice/speaking/b03-ls-u02-h2":"96","practice/speaking/b03-ls-u02-h3":"97","practice/speaking/b03-ls-u03-h1":"98","practice/speaking/b03-ls-u03-h2":"99","practice/speaking/b03-ls-u03-h3":"100","practice/speaking/b03-ls-u04-h1":"101","practice/speaking/b03-ls-u04-h2":"102","practice/speaking/b03-ls-u04-h3":"103","practice/speaking/b03-ls-u05-h1":"104","practice/speaking/b03-ls-u05-h2":"105","practice/speaking/b03-ls-u05-h3":"106","practice/speaking/b03-ls-u06-h1":"107","practice/speaking/b03-ls-u06-h2":"108","practice/speaking/b03-ls-u06-h3":"109","practice/speaking/b03-ls-u07-h1":"110","practice/speaking/b03-ls-u07-h2":"111","practice/speaking/b03-ls-u07-h3":"112","practice/speaking/b03-ls-u08-h1":"113","practice/speaking/b03-ls-u08-h2":"114","practice/speaking/b03-ls-u08-h3":"115","practice/speaking/b04-ls-u01-h1":"116","practice/speaking/b04-ls-u01-h2":"117","practice/speaking/b04-ls-u01-h3":"118","practice/speaking/b04-ls-u02-h1":"119","practice/speaking/b04-ls-u02-h2":"120","practice/speaking/b04-ls-u02-h3":"121","practice/speaking/b04-ls-u03-h1":"122","practice/speaking/b04-ls-u03-h2":"123","practice/speaking/b04-ls-u03-h3":"124","practice/speaking/b04-ls-u04-h1":"125","practice/speaking/b04-ls-u04-h2":"126","practice/speaking/b04-ls-u04-h3":"127","practice/speaking/b04-ls-u05-h1":"128","practice/speaking/b04-ls-u05-h2":"129","practice/speaking/b04-ls-u05-h3":"130","practice/speaking/b04-ls-u06-h1":"131","practice/speaking/b04-ls-u06-h2":"132","practice/speaking/b04-ls-u06-h3":"133","practice/speaking/b04-ls-u07-h1":"134","practice/speaking/b04-ls-u07-h2":"135","practice/speaking/b04-ls-u07-h3":"136","practice/speaking/b04-ls-u08-h1":"137","practice/speaking/b04-ls-u08-h2":"138","practice/speaking/b04-ls-u08-h3":"139","practice/speaking/b05-ls-u01-h1":"140","practice/speaking/b05-ls-u01-h2":"141","practice/speaking/b05-ls-u01-h3":"142","practice/speaking/b05-ls-u02-h1":"143","practice/speaking/b05-ls-u02-h2":"144","practice/speaking/b05-ls-u02-h3":"145","practice/speaking/b05-ls-u03-h1":"146","practice/speaking/b05-ls-u03-h2":"147","practice/speaking/b05-ls-u03-h3":"148","practice/speaking/b05-ls-u04-h1":"149","practice/speaking/b05-ls-u04-h2":"150","practice/speaking/b05-ls-u04-h3":"151","practice/speaking/b05-ls-u05-h1":"152","practice/speaking/b05-ls-u05-h2":"153","practice/speaking/b05-ls-u05-h3":"154","practice/speaking/b05-ls-u06-h1":"155","practice/speaking/b05-ls-u06-h2":"156","practice/speaking/b05-ls-u06-h3":"157","practice/speaking/b05-ls-u07-h1":"158","practice/speaking/b05-ls-u07-h2":"159","practice/speaking/b05-ls-u07-h3":"160","practice/speaking/b05-ls-u08-h1":"161","practice/speaking/b05-ls-u08-h2":"162","practice/speaking/b05-ls-u08-h3":"163","practice/speaking/b05-ls-u09-h1":"164","practice/speaking/b05-ls-u09-h2":"165","practice/speaking/b05-ls-u09-h3":"166","practice/speaking/b05-ls-u10-h1":"167","practice/speaking/b05-ls-u10-h2":"168","practice/speaking/b05-ls-u10-h3":"169","practice/speaking/media":"170"},"mediaRelease":"v953a0d6967283833","updatedPages":["classroom/index.html","comic.html","feedback/index.html","index.html","morning-read/index.html","practice/index.html","practice/pe/b01-u01/comic.html","practice/pe/b01-u01/index.html","practice/pe/b01-u02/comic.html","practice/pe/b01-u02/index.html","practice/pe/b01-u03/comic.html","practice/pe/b01-u03/index.html","practice/pe/b01-u04/comic.html","practice/pe/b01-u04/index.html","practice/pe/b01-u05/comic.html","practice/pe/b01-u05/index.html","practice/pe/b01-u06/comic.html","practice/pe/b01-u06/index.html","practice/pe/b01-u07/comic.html","practice/pe/b01-u07/index.html","practice/pe/b01-u08/comic.html","practice/pe/b01-u08/index.html","practice/pe/b02-u01/comic.html","practice/pe/b02-u01/index.html","practice/pe/b02-u02/comic.html","practice/pe/b02-u02/index.html","practice/pe/b02-u03/comic.html","practice/pe/b02-u03/index.html","practice/pe/b02-u04/comic.html","practice/pe/b02-u04/index.html","practice/pe/b02-u05/comic.html","practice/pe/b02-u05/index.html","practice/pe/b02-u06/comic.html","practice/pe/b02-u06/index.html","practice/pe/b02-u07/comic.html","practice/pe/b02-u07/index.html","practice/pe/b02-u08/comic.html","practice/pe/b02-u08/index.html","practice/pe/b03-u01/comic.html","practice/pe/b03-u01/index.html","practice/pe/b03-u03/comic.html","practice/pe/b03-u03/index.html","practice/pe/b03-u04/comic.html","practice/pe/b03-u04/index.html","practice/pe/b03-u05/comic.html","practice/pe/b03-u05/index.html","practice/pe/b03-u06/comic.html","practice/pe/b03-u06/index.html","practice/pe/b03-u07/comic.html","practice/pe/b03-u07/index.html","practice/pe/b03-u08/comic.html","practice/pe/b03-u08/index.html","practice/pe/b04-u01/comic.html","practice/pe/b04-u01/index.html","practice/pe/b04-u02/comic.html","practice/pe/b04-u02/index.html","practice/pe/b04-u03/comic.html","practice/pe/b04-u03/index.html","practice/pe/b04-u04/comic.html","practice/pe/b04-u04/index.html","practice/pe/b04-u05/comic.html","practice/pe/b04-u05/index.html","practice/pe/b04-u06/comic.html","practice/pe/b04-u06/index.html","practice/pe/b04-u07/comic.html","practice/pe/b04-u07/index.html","practice/pe/b04-u08/comic.html","practice/pe/b04-u08/index.html","practice/pe/b05-u01/comic.html","practice/pe/b05-u01/index.html","practice/pe/b05-u02/comic.html","practice/pe/b05-u02/index.html","practice/pe/b05-u03/comic.html","practice/pe/b05-u03/index.html","practice/pe/b05-u04/comic.html","practice/pe/b05-u04/index.html","practice/pe/b05-u05/comic.html","practice/pe/b05-u05/index.html","practice/pe/b05-u06/comic.html","practice/pe/b05-u06/index.html","practice/pe/b05-u07/comic.html","practice/pe/b05-u07/index.html","practice/pe/b05-u08/comic.html","practice/pe/b05-u08/index.html","practice/pe/b05-u09/comic.html","practice/pe/b05-u09/index.html","practice/pe/b05-u10/comic.html","practice/pe/b05-u10/index.html","practice/preview-p1.html","practice/review.html","practice/speaking.html","practice/teaching.html","student.html"]};
const RELEASE = SETTINGS.release;
const MEDIA = SETTINGS.mediaRelease;
const UPDATED = new Set(SETTINGS.updatedPages);
const PAGES = new Set(SETTINGS.pages);
const SHARDS = SETTINGS.shards;
const ASSET = /\.(?:mp3|wav|m4a|ogg|opus|aac|flac|webm|mp4|mov|png|webp|jpe?g|svg|gif|avif|bmp|ico|tiff?|pdf)$/i;
const manifestCache = new Map();
const transientMediaStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);
const mediaRetryDelays = [0, 225, 650];
let enabledUntil = 0;
let enabled = false;
let checking;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

function relativePath(url) {
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return null;
  try {
    return decodeURIComponent(url.pathname.slice(ROOT.pathname.length));
  } catch {
    return null;
  }
}

const assetPath = path => path.split("/").map(encodeURIComponent).join("/");
const shardKey = path => path.split("/").slice(0, Math.min(3, path.split("/").length - 1)).join("/");

function releaseIsActive() {
  if (Date.now() < enabledUntil) return Promise.resolve(enabled);
  if (checking) return checking;
  checking = (async () => {
    try {
      const response = await fetch(new URL("_media/release.json", ROOT), {
        cache: "no-cache", redirect: "error", credentials: "omit"
      });
      enabled = response.ok && (await response.json()).release === RELEASE;
    } catch {
      enabled = false;
    } finally {
      enabledUntil = Date.now() + (enabled ? 20000 : 2000);
      checking = undefined;
    }
    return enabled;
  })();
  return checking;
}

async function fetchMediaWithRetry(address, options) {
  for (const delay of mediaRetryDelays) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const last = delay === mediaRetryDelays.at(-1);
    options.signal?.throwIfAborted();
    try {
      const response = await fetch(address, delay ? { ...options, cache: "reload" } : options);
      if (last || !transientMediaStatuses.has(response.status)) return response;
      void response.body?.cancel().catch(() => {});
    } catch (error) {
      if (last || options.signal?.aborted) throw error;
    }
  }
}

function routeTable(shard) {
  if (!manifestCache.has(shard)) {
    const url = new URL("_media/maps/" + MEDIA + "/" + shard + ".json", ROOT);
    const load = fetchMediaWithRetry(url, { cache: "force-cache", redirect: "error", credentials: "omit" })
      .then(response => {
        if (!response.ok) throw new Error("Media index unavailable");
        return response.json();
      })
      .catch(error => {
        manifestCache.delete(shard);
        throw error;
      });
    manifestCache.set(shard, load);
  }
  return manifestCache.get(shard);
}

async function openPage(request, page) {
  if (!(await releaseIsActive())) return fetch(request);
  try {
    const version = UPDATED.has(page) ? RELEASE : MEDIA;
    const url = new URL("_media/pages/" + version + "/" + assetPath(page), ROOT);
    const cache = page.startsWith("courseware/units/") ? "no-cache" : "force-cache";
    const response = await fetch(url, { cache, redirect: "error", credentials: "omit" });
    if (response.ok) {
      return new Response(response.body, {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }
  } catch {
    // The normal page remains the recovery entry.
  }
  return fetch(request);
}

async function openMedia(request, url, path, shard) {
  // Open exercises retain the media map they were built with across page releases.
  let routes;
  try {
    routes = await routeTable(shard);
  } catch {
    return fetch(request);
  }
  if (!Object.hasOwn(routes, path)) return fetch(request);
  const entry = routes[path];
  const volume = Array.isArray(entry) ? entry[0] : entry;
  const file = Array.isArray(entry) ? entry[1] : path;
  const base = new URL(SETTINGS.bases[volume], ROOT);
  const destination = new URL(assetPath(file), base);
  destination.search = url.search;
  destination.searchParams.set("unlock-media", MEDIA);
  const headers = new Headers();
  for (const name of ["Range", "If-Range"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const response = await fetchMediaWithRetry(destination, {
    method: request.method,
    headers,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: request.signal
  });
  if (response.status !== 404 && response.status !== 410) return response;
  void response.body?.cancel().catch(() => {});
  return fetch(request);
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" && request.method !== "HEAD") return;
  const url = new URL(request.url);
  const path = relativePath(url);
  if (path === null || path.startsWith("_media/")) return;
  const page = path.endsWith("/") || !path ? path + "index.html" : path;
  if (request.mode === "navigate" && PAGES.has(page)) {
    event.respondWith(openPage(request, page));
    return;
  }
  if (!ASSET.test(path)) return;
  const key = shardKey(path);
  if (!Object.hasOwn(SHARDS, key)) return;
  event.respondWith(openMedia(request, url, path, SHARDS[key]));
});
