import { readdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

const targets = [
  "src/app/globals.css",
  "src/components/tools/workspaces",
  "src/lib/tools",
  "messages",
  "content-parts",
  "scripts",
];

function findInvalid(buffer) {
  const invalid = [];
  for (let index = 0; index < buffer.length; ) {
    const byte = buffer[index];
    let length = 1;
    if (byte < 0x80) length = 1;
    else if ((byte & 0xe0) === 0xc0) length = 2;
    else if ((byte & 0xf0) === 0xe0) length = 3;
    else if ((byte & 0xf8) === 0xf0) length = 4;
    else {
      invalid.push(index);
      index += 1;
      continue;
    }
    let ok = true;
    for (let offset = 1; offset < length; offset += 1) {
      if (index + offset >= buffer.length || (buffer[index + offset] & 0xc0) !== 0x80) {
        ok = false;
        break;
      }
    }
    if (!ok) {
      invalid.push(index);
      index += 1;
      continue;
    }
    index += length;
  }
  return invalid;
}

async function walk(path) {
  const info = await stat(path);
  if (info.isFile()) return [path];
  const entries = await readdir(path);
  const files = [];
  for (const entry of entries) files.push(...await walk(join(path, entry)));
  return files;
}

let failed = false;
for (const target of targets) {
  for (const file of await walk(join(root, target))) {
    const buffer = await readFile(file);
    const invalid = findInvalid(buffer);
    if (invalid.length) {
      failed = true;
      console.log(`INVALID ${file.replace(root, ".")} at ${invalid.join(", ")}`);
      console.log(`   ${JSON.stringify(buffer.slice(Math.max(0, invalid[0] - 50), invalid[0] + 50).toString("latin1"))}`);
    }
  }
}
console.log(failed ? "FAILED: invalid UTF-8 found" : "ALL FILES ARE VALID UTF-8");
process.exit(failed ? 1 : 0);
