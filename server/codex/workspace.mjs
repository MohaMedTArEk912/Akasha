import { mkdir, realpath, rename, writeFile, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";

export const validId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);

async function directory(parent, name) {
    const location = path.join(parent, name);
    await mkdir(location).catch(error => { if (error.code !== "EEXIST") throw error; });
    if (await realpath(location) !== location) throw new Error("Expected a regular workspace directory");
    return location;
}

export async function createPage(repo, project, page) {
    if (!validId(project) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(page.slug)) throw new Error("Invalid project or page name");
    const root = await directory(await realpath(repo), "akasha-ui");
    const workspace = await directory(root, project);
    const pages = await directory(workspace, "pages");
    const manifest = { private: true, scripts: { dev: "vite --host 127.0.0.1", build: "vite build" }, devDependencies: { vite: "^6.4.1" } };
    // Each page has its own entry point. Vite discovers all pages for production builds.
    const config = 'import { readdirSync } from "node:fs";\nimport { resolve } from "node:path";\nconst pages = readdirSync("pages", { withFileTypes: true }).filter(entry => entry.isDirectory() && !entry.name.startsWith("."));\nexport default { build: { rollupOptions: { input: pages.map(entry => resolve("pages", entry.name, "index.html")) } } };\n';
    for (const [name, contents] of [["package.json", JSON.stringify(manifest, null, 2)], ["vite.config.mjs", config], [".gitignore", "node_modules/\ndist/\n"]]) {
        await writeFile(path.join(workspace, name), contents, { flag: "wx" }).catch(error => { if (error.code !== "EEXIST") throw error; });
    }
    const temp = await mkdtemp(path.join(pages, ".draft-"));
    try {
        const title = page.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
        const html = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="stylesheet" href="./styles.css"></head><body>\n${page.body}\n<script type="module" src="./main.js"></script></body></html>\n`;
        for (const [name, contents] of [["index.html", html], ["styles.css", page.css], ["main.js", page.javascript]]) {
            await writeFile(path.join(temp, name), contents);
        }
        await rename(temp, path.join(pages, page.slug));
    } finally {
        await rm(temp, { recursive: true, force: true });
    }
    return { directory: path.relative(repo, path.join(pages, page.slug)), url: "/pages/" + page.slug + "/" };
}
