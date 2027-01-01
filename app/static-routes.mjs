import { copyFile, mkdir } from "node:fs/promises";

// GitHub Pages serves directory indexes for direct visits without SPA rewrites.
for (const path of ["dishes", "products", "shopping"]) {
  await mkdir("dist/" + path, { recursive: true });
  await copyFile("dist/index.html", "dist/" + path + "/index.html");
}
