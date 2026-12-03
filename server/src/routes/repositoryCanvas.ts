import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { githubFetch, getToken } from "../controllers/githubController.js";
import prisma, { getDb } from "../lib/prisma.js";
import { codexStatus, generatePage, loginProgress, startLogin } from "../services/codexCanvas.js";

const router = Router();
const sources = ["index.html", "styles.css", "main.js"] as const;
const ids = z.object({ owner: z.string().regex(/^[a-z0-9-]{1,39}$/i), repo: z.string().regex(/^[a-z0-9_.-]{1,100}$/i), project: z.string().regex(/^[a-z0-9_-]{1,100}$/i) });
const local = new Set(["localhost", "127.0.0.1", "[::1]"]);

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.get("Origin");
    let localOrigin = false;
    try { localOrigin = !origin || local.has(new URL(origin).hostname); } catch { /* invalid origin */ }
    const localSocket = ["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress || "");
    if (!localSocket || !local.has(req.hostname) || !localOrigin || req.get("X-Akasha-Canvas") !== "1") {
        res.status(403).json({ error: "Open the local Akasha Studio installation to use your Codex account." });
        return;
    }
    next();
});

router.get("/status", async (_req, res) => res.json({ signedIn: await codexStatus(), login: loginProgress() }));
router.post("/sign-in", (_req, res) => res.json(startLogin()));

interface Page {
    _id: string;
    scope: string;
    slug: string;
    title: string;
    files: Record<typeof sources[number], string>;
}
const active = new Set<string>();

router.use("/:project/:owner/:repo", async (req, res, next) => {
    const { owner, repo, project } = ids.parse(req.params);
    const token = await getToken(req);
    if (!token) { res.status(401).json({ error: "Connect GitHub to open this repository." }); return; }
    const endpoint = "/repos/" + owner + "/" + repo;
    const [user, repository] = await Promise.all([githubFetch("/user", token), githubFetch(endpoint, token)]);
    res.locals.canvas = { token, endpoint, repository, project, scope: [user.id, project, repository.id].join(":") };
    next();
});

router.get("/:project/:owner/:repo", async (_req, res) => {
    const { scope } = res.locals.canvas;
    const db = await getDb();
    res.json(await db.collection<Page>("RepositoryCanvasPage").find({ scope }, { projection: { scope: 0 } }).sort({ createdAt: -1 }).toArray());
});

router.post("/:project/:owner/:repo", async (req, res) => {
    const prompt = z.string().trim().min(1).max(6000).parse(req.body?.prompt);
    const { token, endpoint, repository, project, scope } = res.locals.canvas;
    if (active.has(scope)) { res.status(409).json({ error: "Codex is already building a page for this repository." }); return; }
    active.add(scope);
    try {
        const brief = await prisma.project.findUnique({ where: { id: project }, select: { name: true, description: true } });
        const branch = repository.default_branch;
        let tree: Array<{ path: string; sha: string; size?: number; type: string }> = [];
        if (repository.size > 0) {
            const commit = await githubFetch(endpoint + "/commits/" + encodeURIComponent(branch), token);
            const data = await githubFetch(endpoint + "/git/trees/" + commit.commit.tree.sha + "?recursive=1", token);
            tree = data.tree;
        }
        const references = tree
            .filter(file => file.type === "blob" && (file.size ?? Infinity) <= 24_000 && /^(readme\.md|package\.json|(?:src\/|app\/)?(?:app|index|globals|main)\.(?:html|css|tsx|jsx|vue))$/i.test(file.path))
            .slice(0, 6);
        const context = await Promise.all(references.map(async file => {
            const blob = await githubFetch(endpoint + "/git/blobs/" + file.sha, token);
            return { path: file.path, text: Buffer.from(blob.content, "base64").toString("utf8").slice(0, 4500) };
        }));
        const page = await generatePage(prompt, { brief, repository: repository.full_name, branch, paths: tree.slice(0, 250).map(file => file.path), references: context });
        const title = page.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
        const record: Page = {
            _id: randomUUID(), scope, slug: page.slug, title: page.title,
            files: {
                "index.html": '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + '</title><link rel="stylesheet" href="./styles.css"></head><body>\n' + page.body + '\n<script type="module" src="./main.js"></script></body></html>',
                "styles.css": page.css,
                "main.js": page.javascript,
            },
        };
        const db = await getDb();
        await db.collection<Page & { createdAt: Date }>("RepositoryCanvasPage").insertOne({ ...record, createdAt: new Date() });
        res.status(201).json({ ...record, scope: undefined });
    } finally {
        active.delete(scope);
    }
});

router.put("/:project/:owner/:repo/:page", async (req, res) => {
    const { source, content, previous } = z.object({ source: z.enum(sources), content: z.string().max(180_000), previous: z.string().max(180_000) }).parse(req.body);
    // MongoDB treats periods as path delimiters. Compare and replace the complete files map.
    const collection = (await getDb()).collection<Page>("RepositoryCanvasPage");
    const filter = { _id: req.params.page as string, scope: res.locals.canvas.scope };
    const page = await collection.findOne(filter);
    if (!page || page.files[source] !== previous) {
        res.status(409).json({ error: "This page changed. Copy your edits and reload before saving." }); return;
    }
    const result = await collection.updateOne({ ...filter, files: page.files }, { $set: { files: { ...page.files, [source]: content } } });
    if (!result.matchedCount) { res.status(409).json({ error: "This page changed. Reload before saving." }); return; }
    res.json({ saved: true });
});

router.use((error: unknown, _req: import("express").Request, res: import("express").Response, _next: import("express").NextFunction) => {
    res.status(error instanceof z.ZodError ? 400 : 502).json({ error: error instanceof z.ZodError ? "Invalid page request or Codex output." : error instanceof Error ? error.message : "Repository canvas request failed." });
});
export default router;
