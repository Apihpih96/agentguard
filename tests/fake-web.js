// Serves files from site/ as if they were hosted at https://wardline.test/, so tests never touch the network.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const HOST = "https://wardline.test/";
const SITE = fileURLToPath(new URL("../site/", import.meta.url));

export function installFakeWeb(extra = {}) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u in extra) return new Response(extra[u], { status: 200 });
    if (!u.startsWith(HOST)) throw new TypeError("network blocked in tests");
    try {
      const body = await readFile(SITE + u.slice(HOST.length));
      return new Response(body, { status: 200 });
    } catch {
      return new Response("not found", { status: 404 });
    }
  };
  return () => { globalThis.fetch = real; };
}
