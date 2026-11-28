import { readFile, access } from "node:fs/promises";
const catalog = JSON.parse(await readFile("public/programs.json", "utf8"));
const ids = new Set();
for (const program of catalog.programs) {
  if (!program.id || ids.has(program.id))
    throw new Error("Each program needs a unique id");
  ids.add(program.id);
  for (const field of ["name", "version", "summary", "description", "logo"])
    if (!program[field]) throw new Error(`${program.id}: missing ${field}`);
  for (const platform of program.platforms)
    if (!["Windows", "Android", "Web"].includes(platform))
      throw new Error(`Unknown platform: ${platform}`);
  for (const asset of [
    program.logo,
    ...program.screenshots.map((s) => s.src),
  ]) {
    if (!asset.startsWith("/assets/")) throw new Error("Use local assets");
    await access("public" + asset);
  }
  for (const download of program.downloads) {
    const url = new URL(download.url);
    if (url.protocol !== "https:") throw new Error("HTTPS required");
    if (
      download.kind !== "web" &&
      (url.hostname !== "github.com" ||
        !url.pathname.includes("/releases/download/"))
    )
      throw new Error("Binary downloads must use GitHub Releases");
  }
}
console.log(
  `Catalog OK: ${ids.size} programs. Assets and download URL structure verified.`,
);
