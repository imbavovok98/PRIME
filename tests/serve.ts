import { club } from "../server";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
let release = 1;
export function publishUpdate() {
  release++;
}
export function serve() {
  const service=club(":memory:");
  const server=createServer(async (req, res) => {
    if(req.url?.startsWith("/club/"))return service.api(req,res);
    const path = req.url?.split("?")[0] ?? "";
    if (!/^\/PRIME\/(?:assets\/)?[\w.-]*$/.test(path) || path.includes("..")) {
      res.writeHead(404).end();
      return;
    }
    const file = path.slice(7) || "index.html";
    const types: Record<string, string> = {
      ".html": "text/html",
      ".js": "application/javascript",
      ".css": "text/css",
      ".woff2": "font/woff2",
      ".webmanifest": "application/manifest+json",
      ".png": "image/png",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
    };
    try {
      const body = await readFile("dist/" + file);
      res.writeHead(200, {
        "Content-Type": types[extname(file)],
        "Cache-Control": "no-store",
      });
      res.end(
        file === "sw.js"
          ? body
              .toString()
              .replace('const version="', 'const version="test' + release + "-")
          : body,
      );
    } catch {
      res.writeHead(404).end();
    }
  });
  server.on("close",service.close);
  return server;
}
