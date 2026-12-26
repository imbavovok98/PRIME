import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "prime-offline",
      apply: "build",
      closeBundle() {
        const paths = readdirSync("dist", { recursive: true, encoding: "utf8" })
          .filter((x) => x.includes(".") && x !== "sw.js")
          .map((x) => x.replaceAll("\\", "/"))
          .sort();
        const hash = createHash("sha256");
        for (const x of [...paths.map((p) => "dist/" + p), "sw.js"])
          hash.update(readFileSync(x));
        writeFileSync(
          "dist/sw.js",
          'const version="' +
            hash.digest("hex").slice(0, 16) +
            '", files=' +
            JSON.stringify(paths) +
            ";\n" +
            readFileSync("sw.js", "utf8"),
        );
      },
    },
  ],
});
