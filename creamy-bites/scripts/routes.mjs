import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("dist/admin", { recursive: true });
copyFileSync("dist/index.html", "dist/admin/index.html");
