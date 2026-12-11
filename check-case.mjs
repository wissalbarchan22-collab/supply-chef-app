import fs from "fs";
import path from "path";

const cwd = process.cwd();
const exts = ["", ".ts", ".tsx", ".js", ".jsx", ".json", ".css"];

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]
  );

const exact = (p) => {
  let cur = path.resolve(p);
  while (cur !== cwd && cur.startsWith(cwd)) {
    const dir = path.dirname(cur);
    if (!fs.existsSync(dir) || !fs.readdirSync(dir).includes(path.basename(cur))) return false;
    cur = dir;
  }
  return true;
};

const re = /(?:from\s+|import\s*\(?\s*)['"](\.[^'"]+)['"]/g;
let problems = 0;

for (const file of walk("src").filter((f) => /\.(tsx?|jsx?)$/.test(f))) {
  const code = fs.readFileSync(file, "utf8");
  for (const m of code.matchAll(re)) {
    const base = path.resolve(path.dirname(file), m[1]);
    const cands = exts.flatMap((e) => [base + e, path.join(base, "index" + e)]);
    const found = cands.filter((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (found.length && !found.some(exact)) {
      problems++;
      console.log(`${file}\n   import "${m[1]}"  ->  fichier réel : ${path.relative(cwd, found[0])}\n`);
    }
  }
}
console.log(problems ? `${problems} problème(s) de majuscules.` : "Aucun problème de majuscules.");