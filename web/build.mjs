// The site is plain HTML/CSS/JS, so "building" just copies the files into dist/.
// Amplify expects a Node project with an output folder; this gives it one.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";

const skip = new Set(["dist", "node_modules", "package.json", "package-lock.json", "build.mjs"]);

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const name of readdirSync(".")) {
  if (!skip.has(name)) cpSync(name, `dist/${name}`, { recursive: true });
}
console.log("Copied site files to dist/");
