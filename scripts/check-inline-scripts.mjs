import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync("docs/index.html", "utf8");
const inlineScripts = [...html.matchAll(/<script(?![^>]*\\bsrc=)[^>]*>([\\s\\S]*?)<\\/script>/gi)];
if (inlineScripts.length === 0) throw new Error("No inline scripts found in docs/index.html");
inlineScripts.forEach((match, index) => {
  try {
    const filename = "docs/index.html:inline-script-" + (index + 1);
    new vm.Script(match[1], { filename });
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
});
if (!process.exitCode) console.log("Checked " + inlineScripts.length + " inline script(s) in docs/index.html");
