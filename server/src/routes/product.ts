import { Router, type Request, type Response } from 'express';
import fs from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  buildRealProduct,
  createProductZipBuffer,
  getProductPublicDir,
  listProductFiles,
} from '../services/productBuilder.js';

const router = Router();

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

router.post('/:projectId/build', async (req: Request, res: Response) => {
  try {
    const projectId = String(req.params.projectId || '');
    const result = await buildRealProduct(projectId);
    res.json(result);
  } catch (err: any) {
    res.status(err?.message === 'Project not found' ? 404 : 500).json({
      error: err?.message || 'Failed to build real product',
    });
  }
});

router.get('/:projectId/files', async (req: Request, res: Response) => {
  try {
    const projectId = String(req.params.projectId || '');
    const result = await listProductFiles(projectId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to list product files' });
  }
});

router.get('/:projectId/download', async (req: Request, res: Response) => {
  try {
    const projectId = String(req.params.projectId || '');
    const { filename, buffer } = await createProductZipBuffer(projectId);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to package product ZIP' });
  }
});

async function handlePreview(req: Request, res: Response) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).end();
    return;
  }
  try {
    const projectId = String(req.params.projectId || '');
    const publicDir = getProductPublicDir(projectId);
    if (!existsSync(publicDir)) {
      await buildRealProduct(projectId);
    }

    const rawSubPath = String(req.path || '/').replace(/^\/+/, '') || 'index.html';
    const rootResolved = path.resolve(publicDir);
    const resolved = path.resolve(rootResolved, rawSubPath);
    if (resolved !== rootResolved && !resolved.startsWith(rootResolved + path.sep)) {
      res.status(403).json({ error: 'Invalid path' });
      return;
    }

    const isFile = existsSync(resolved) && statSync(resolved).isFile();
    const filePath = isFile ? resolved : path.join(rootResolved, 'index.html');
    const ext = path.extname(filePath).toLowerCase();
    const content = await fs.readFile(filePath);
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    res.send(content);
  } catch (err: any) {
    res.status(500).send(`Preview error: ${err?.message || 'Unknown error'}`);
  }
}

router.use('/:projectId/preview', handlePreview);

export default router;
