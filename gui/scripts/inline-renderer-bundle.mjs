import { readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = resolve(root, "dist/renderer");
const indexPath = resolve(outputRoot, "index.html");
const html = await readFile(indexPath, "utf8");
const entries = [
  ...html.matchAll(/<script\b[^>]*\bsrc="(\.\/assets\/[^"]+\.js)"[^>]*><\/script>/g),
];

if (entries.length !== 1) {
  throw new Error(`Expected one Vite renderer entrypoint, found ${entries.length}`);
}

const [entry] = entries;
const scriptPath = resolve(outputRoot, entry[1]);
const script = (await readFile(scriptPath, "utf8")).replaceAll("</script", "<\\/script");
const inlined = html.replace(
  entry[0],
  () => `<script type="application/jarvis-renderer">${script}</script>`,
);

await writeFile(indexPath, inlined);
await rm(resolve(outputRoot, "assets"), { recursive: true, force: true });
console.log("Inlined WKWebView renderer bundle");
