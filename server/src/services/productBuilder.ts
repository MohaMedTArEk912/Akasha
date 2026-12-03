import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import prisma from '../lib/prisma.js';
import { serializeProjectById } from './projectTransfer.js';

export interface ProductFileEntry {
  path: string;
  content: string;
  size: number;
  language: string;
}

export interface ProductBuildResult {
  success: boolean;
  projectId: string;
  projectName: string;
  outputDir: string;
  previewUrl: string;
  downloadUrl: string;
  builtAt: string;
  stats: {
    filesCount: number;
    modelsCount: number;
    apisCount: number;
    pagesCount: number;
    useCasesCount: number;
  };
  files: ProductFileEntry[];
}

function getProductDir(projectId: string): string {
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('Invalid project ID');
  return path.resolve(process.cwd(), 'projects', safeId, 'product');
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'app'
  );
}

function toSnakeCase(value: string): string {
  return (
    value
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'item'
  );
}

function toPluralSlug(value: string): string {
  const slug = slugify(value);
  return slug.endsWith('s') ? slug : `${slug}s`;
}

function mapSqlType(fieldType: string): string {
  const t = (fieldType || 'string').toLowerCase();
  if (t.includes('int') || t === 'number') return 'INTEGER';
  if (t.includes('float') || t.includes('decimal')) return 'NUMERIC(12,2)';
  if (t.includes('bool')) return 'BOOLEAN DEFAULT FALSE';
  if (t.includes('date') || t.includes('time')) return 'TIMESTAMPTZ DEFAULT NOW()';
  if (t.includes('json')) return 'JSONB';
  if (t === 'uuid') return 'UUID PRIMARY KEY DEFAULT gen_random_uuid()';
  return 'TEXT';
}

function mapPrismaType(fieldType: string): string {
  const t = (fieldType || 'string').toLowerCase();
  if (t.includes('int')) return 'Int';
  if (t.includes('float') || t.includes('decimal') || t === 'number') return 'Float';
  if (t.includes('bool')) return 'Boolean';
  if (t.includes('date') || t.includes('time')) return 'DateTime';
  if (t.includes('json')) return 'Json';
  return 'String';
}

function detectLanguage(filePath: string): string {
  if (filePath.endsWith('.json')) return 'json';
  if (filePath.endsWith('.sql')) return 'sql';
  if (filePath.endsWith('.prisma')) return 'prisma';
  if (filePath.endsWith('.html')) return 'html';
  if (filePath.endsWith('.css')) return 'css';
  if (filePath.endsWith('.mjs') || filePath.endsWith('.js')) return 'javascript';
  if (filePath.endsWith('.md')) return 'markdown';
  return 'text';
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateDefaultPixelFaviconSvg(name: string): string {
  const palettes = [
    { bg: '#0d2b45', accent: '#00f5d4', ink: '#f8fafc' },
    { bg: '#2b193d', accent: '#f72585', ink: '#fff1f2' },
    { bg: '#143625', accent: '#38b000', ink: '#f0fdf4' },
    { bg: '#3a1c0e', accent: '#ffbe0b', ink: '#fefce8' },
    { bg: '#1d2b53', accent: '#29adff', ink: '#eff6ff' },
  ];
  let hash = 2166136261;
  for (let i = 0; i < name.length; i++) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const pal = palettes[(hash >>> 0) % palettes.length]!;
  const words = (name || 'AK').replace(/[^a-zA-Z0-9\s_-]+/g, ' ').split(/[\s_-]+/).filter(Boolean);
  const initials = words.length >= 2
    ? `${words[0]![0]!}${words[1]![0]!}`.toUpperCase()
    : (words[0] || 'AK').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#18181b"/><rect x="1" y="1" width="14" height="14" fill="${pal.bg}"/><rect x="2" y="2" width="2" height="2" fill="${pal.accent}"/><rect x="12" y="12" width="2" height="2" fill="${pal.accent}"/><text x="8" y="10.6" text-anchor="middle" font-family="monospace" font-weight="900" font-size="6.4" fill="${pal.ink}">${escapeHtml(initials)}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Pure Node CRC32 + ZIP builder (zero external dependencies)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export async function buildRealProduct(projectId: string): Promise<ProductBuildResult> {
  const serialized = await serializeProjectById(projectId);
  if (!serialized) {
    throw new Error('Project not found');
  }

  const projectName = serialized.name || 'Akasha App';
  const appSlug = slugify(projectName);
  const settings = (serialized.settings && typeof serialized.settings === 'object' ? serialized.settings : {}) as Record<string, any>;
  const ideaDetails = settings.ideaDetails || {};
  const tagline =
    ideaDetails?.ideaMetadata?.tagline ||
    serialized.description ||
    `Full-stack application generated by Akasha MCP Studio.`;

  const models = (serialized.data_models || []).filter((m: any) => !m.archived);
  const apis = (serialized.apis || []).filter((a: any) => !a.archived);
  const useCases = (serialized.use_cases || []).filter((u: any) => !u.archived);
  const dbPages = (serialized.pages || []).filter((p: any) => !p.archived);
  const sandboxPages = Array.isArray(settings?.sandbox?.pages) ? settings.sandbox.pages : [];

  // Merge pages from DB & sandbox cleanly
  const pageMap = new Map<string, { name: string; path: string; description: string; html?: string }>();
  for (const p of dbPages) {
    pageMap.set(slugify(p.name || 'home'), {
      name: p.name || 'Home',
      path: p.path || '/',
      description: `Workspace view for ${p.name || 'Home'}`,
    });
  }
  for (const sp of sandboxPages) {
    const key = slugify(sp.name || sp.title || 'page');
    pageMap.set(key, {
      name: sp.name || sp.title || 'Page',
      path: sp.path || `/${key}`,
      description: sp.description || '',
      html: sp._html || sp.html || undefined,
    });
  }
  if (pageMap.size === 0) {
    pageMap.set('overview', {
      name: 'Overview',
      path: '/',
      description: tagline,
    });
  }
  const pagesList = Array.from(pageMap.values());

  // 1. package.json
  const packageJson = JSON.stringify(
    {
      name: appSlug,
      version: '1.0.0',
      private: true,
      type: 'module',
      description: tagline,
      scripts: {
        start: 'node server/index.mjs',
        dev: 'node --watch server/index.mjs',
      },
      dependencies: {
        cors: '^2.8.5',
        express: '^4.21.2',
      },
    },
    null,
    2
  );

  // 2. database/schema.sql
  const sqlBlocks = models.map((m: any) => {
    const tableName = toPluralSlug(m.name || 'item').replace(/-/g, '_');
    const fields = Array.isArray(m.fields) && m.fields.length > 0
      ? m.fields
      : [{ name: 'id', field_type: 'uuid', primary_key: true }];
    const cols = fields.map((f: any) => {
      const colName = toSnakeCase(f.name || 'field');
      const sqlType = mapSqlType(f.field_type || f.type || 'string');
      const notNull = f.required && !f.primary_key ? ' NOT NULL' : '';
      return `  ${colName} ${sqlType}${notNull}`;
    });
    if (!cols.some((c: string) => c.trim().startsWith('created_at'))) {
      cols.push('  created_at TIMESTAMPTZ DEFAULT NOW()');
    }
    return `CREATE TABLE IF NOT EXISTS ${tableName} (\n${cols.join(',\n')}\n);`;
  });
  const schemaSql =
    sqlBlocks.length > 0
      ? `-- Generated by Akasha MCP Studio for ${projectName}\n\n${sqlBlocks.join('\n\n')}\n`
      : `-- No data models defined yet. Add models via MCP Agent to populate tables.\nCREATE TABLE IF NOT EXISTS items (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  name TEXT NOT NULL,\n  created_at TIMESTAMPTZ DEFAULT NOW()\n);\n`;

  // 3. database/schema.prisma
  const prismaBlocks = models.map((m: any) => {
    const modelName = (m.name || 'Item').replace(/[^a-zA-Z0-9]/g, '') || 'Item';
    const fields = Array.isArray(m.fields) && m.fields.length > 0
      ? m.fields
      : [{ name: 'id', field_type: 'string', primary_key: true }];
    const lines = fields.map((f: any) => {
      const name = toSnakeCase(f.name || 'field');
      const pType = mapPrismaType(f.field_type || f.type || 'string');
      const opt = f.required || f.primary_key ? '' : '?';
      const attr = f.primary_key || name === 'id' ? ' @id @default(uuid())' : '';
      return `  ${name} ${pType}${opt}${attr}`;
    });
    return `model ${modelName} {\n${lines.join('\n')}\n  createdAt DateTime @default(now())\n}`;
  });
  const schemaPrisma = `// Generated by Akasha MCP Studio for ${projectName}

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

${prismaBlocks.join('\n\n')}
`;

  // 4. server/index.mjs — Real runnable Express backend with JSON persistence
  const modelMeta = models.map((m: any) => ({
    name: m.name,
    resource: toPluralSlug(m.name),
    fields: (m.fields || []).map((f: any) => ({
      name: f.name,
      type: f.field_type || f.type || 'string',
    })),
  }));

  const apiMeta = apis.map((a: any) => ({
    name: a.name,
    method: (a.method || 'GET').toUpperCase(),
    path: a.path || '/api/custom',
    description: a.description || '',
  }));

  const serverJs = `import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DB_FILE = path.join(ROOT_DIR, 'data', 'db.json');

const MODELS = ${JSON.stringify(modelMeta, null, 2)};
const CUSTOM_APIS = ${JSON.stringify(apiMeta, null, 2)};

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(ROOT_DIR, 'public')));

async function readDb() {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    const initial = {};
    for (const m of MODELS) initial[m.resource] = [];
    return initial;
  }
}

async function writeDb(db) {
  await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: ${JSON.stringify(projectName)}, models: MODELS.length, apis: CUSTOM_APIS.length });
});

app.get('/api/meta', (_req, res) => {
  res.json({ name: ${JSON.stringify(projectName)}, models: MODELS, apis: CUSTOM_APIS });
});

// Auto-mounted CRUD REST routes for every Data Model
for (const model of MODELS) {
  const base = \`/api/\${model.resource}\`;

  app.get(base, async (_req, res) => {
    const db = await readDb();
    res.json(db[model.resource] || []);
  });

  app.post(base, async (req, res) => {
    const db = await readDb();
    const list = db[model.resource] || [];
    const record = { id: randomUUID(), ...req.body, createdAt: new Date().toISOString() };
    list.unshift(record);
    db[model.resource] = list;
    await writeDb(db);
    res.status(201).json(record);
  });

  app.put(\`\${base}/:id\`, async (req, res) => {
    const db = await readDb();
    const list = db[model.resource] || [];
    const idx = list.findIndex((item) => item.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    list[idx] = { ...list[idx], ...req.body, updatedAt: new Date().toISOString() };
    db[model.resource] = list;
    await writeDb(db);
    res.json(list[idx]);
  });

  app.delete(\`\${base}/:id\`, async (req, res) => {
    const db = await readDb();
    const list = db[model.resource] || [];
    db[model.resource] = list.filter((item) => item.id !== req.params.id);
    await writeDb(db);
    res.json({ deleted: true });
  });
}

// Custom REST endpoints from project specification
for (const ep of CUSTOM_APIS) {
  const method = ep.method.toLowerCase();
  if (typeof app[method] === 'function') {
    app[method](ep.path, (req, res) => {
      res.json({
        endpoint: \`\${ep.method} \${ep.path}\`,
        name: ep.name,
        params: req.params,
        query: req.query,
        body: req.body,
        timestamp: new Date().toISOString(),
      });
    });
  }
}

app.listen(PORT, () => {
  console.log(\`${projectName} running on http://localhost:\${PORT}\`);
});
`;

  // 5. public/styles.css
  const stylesCss = `:root {
  --bg: #08080a;
  --surface: #121218;
  --text: #f5f5f7;
  --muted: #a1a1aa;
  --accent: #00f5d4;
  --border: rgba(255, 255, 255, 0.14);
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  background-image: radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px);
  background-size: 20px 20px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 24px;
  border-bottom: 1px solid var(--border);
  background: rgba(12, 12, 16, 0.9);
  backdrop-filter: blur(12px);
  position: sticky;
  top: 0;
  z-index: 10;
}
.brand { font-weight: 800; letter-spacing: 0.04em; font-size: 15px; display: flex; align-items: center; gap: 10px; }
.dot { width: 10px; height: 10px; background: var(--accent); display: inline-block; }
nav { display: flex; gap: 8px; flex-wrap: wrap; }
button.tab {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  padding: 7px 14px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
button.tab.active {
  background: var(--accent);
  color: #08080a;
  border-color: var(--accent);
}
main { max-width: 1120px; margin: 0 auto; padding: 24px; display: grid; gap: 20px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 18px;
}
.muted { color: var(--muted); font-size: 13px; line-height: 1.5; }
.badge {
  display: inline-block;
  font-family: monospace;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--border);
  margin-right: 6px;
}
form.inline { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
input, select {
  background: #08080a;
  border: 1px solid var(--border);
  color: var(--text);
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12px;
}
button.primary {
  background: var(--accent);
  color: #08080a;
  border: 0;
  padding: 8px 14px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}
table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--border); }
`;

  // 6. public/app.js — Interactive app with live Express API + preview fallback
  const productManifest = {
    projectName,
    tagline,
    pages: pagesList.map((p) => ({ name: p.name, path: p.path, description: p.description, hasCustomHtml: Boolean(p.html), html: p.html || '' })),
    models: modelMeta,
    apis: apiMeta,
    useCases: useCases.map((u: any) => ({ name: u.name, description: u.description, steps: u.steps || [] })),
  };

  const appJs = `const MANIFEST = ${JSON.stringify(productManifest)};
const STORAGE_KEY = 'akasha_product_demo_' + ${JSON.stringify(appSlug)};
let activeTab = 'pages';
let localStore = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

function saveLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(localStore));
}

async function fetchModelItems(resource) {
  try {
    const res = await fetch('/api/' + resource);
    if (res.ok && res.headers.get('content-type')?.includes('json')) {
      return await res.json();
    }
  } catch {}
  return localStore[resource] || [];
}

async function createModelItem(resource, payload) {
  try {
    const res = await fetch('/api/' + resource, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok && res.headers.get('content-type')?.includes('json')) {
      return await res.json();
    }
  } catch {}
  const list = localStore[resource] || [];
  const item = { id: Math.random().toString(36).slice(2, 9), ...payload };
  list.unshift(item);
  localStore[resource] = list;
  saveLocal();
  return item;
}

async function render() {
  const nav = document.getElementById('nav-tabs');
  const root = document.getElementById('app-root');
  const tabs = [
    { id: 'pages', label: 'Pages (' + MANIFEST.pages.length + ')' },
    { id: 'data', label: 'Live Data (' + MANIFEST.models.length + ')' },
    { id: 'apis', label: 'REST APIs (' + MANIFEST.apis.length + ')' },
    { id: 'workflows', label: 'Workflows (' + MANIFEST.useCases.length + ')' },
  ];
  nav.innerHTML = tabs.map((t) =>
    '<button class="tab ' + (activeTab === t.id ? 'active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>'
  ).join('');
  nav.querySelectorAll('button[data-tab]').forEach((btn) => {
    btn.onclick = () => { activeTab = btn.getAttribute('data-tab'); render(); };
  });

  if (activeTab === 'pages') {
    root.innerHTML = '<div class="card"><h2>' + MANIFEST.projectName + '</h2><p class="muted">' + MANIFEST.tagline + '</p></div>' +
      '<div class="grid">' +
      MANIFEST.pages.map((p) =>
        '<div class="card"><div class="badge">' + p.path + '</div><h3>' + p.name + '</h3><p class="muted">' + (p.description || 'Interactive workspace page') + '</p>' +
        (p.html ? '<div style="margin-top:10px;padding:10px;border:1px solid rgba(255,255,255,0.1);border-radius:8px;overflow:auto;max-height:180px">' + p.html + '</div>' : '') +
        '</div>'
      ).join('') + '</div>';
  } else if (activeTab === 'data') {
    if (MANIFEST.models.length === 0) {
      root.innerHTML = '<div class="card"><h3>No Data Models Yet</h3><p class="muted">Ask the MCP Agent in the bottom chat to add a model (e.g. "Add Product model with name and price").</p></div>';
      return;
    }
    const sections = await Promise.all(MANIFEST.models.map(async (m) => {
      const items = await fetchModelItems(m.resource);
      const editableFields = m.fields.filter((f) => f.name !== 'id').slice(0, 3);
      const formInputs = editableFields.map((f) =>
        '<input name="' + f.name + '" placeholder="' + f.name + ' (' + f.type + ')" required />'
      ).join('') || '<input name="name" placeholder="name" required />';
      const rows = items.slice(0, 8).map((row) =>
        '<tr>' + Object.keys(row).slice(0, 4).map((k) => '<td>' + String(row[k]) + '</td>').join('') + '</tr>'
      ).join('');
      return '<div class="card"><h3>' + m.name + ' <span class="badge">/api/' + m.resource + '</span></h3>' +
        '<form class="inline" data-resource="' + m.resource + '">' + formInputs + '<button class="primary" type="submit">Add ' + m.name + '</button></form>' +
        (items.length ? '<table><thead><tr>' + Object.keys(items[0]).slice(0, 4).map((k) => '<th>' + k + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' : '<p class="muted" style="margin-top:10px">No records yet — add one above.</p>') +
        '</div>';
    }));
    root.innerHTML = sections.join('');
    root.querySelectorAll('form[data-resource]').forEach((form) => {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const resource = form.getAttribute('data-resource');
        const payload = {};
        new FormData(form).forEach((v, k) => { payload[k] = v; });
        await createModelItem(resource, payload);
        render();
      };
    });
  } else if (activeTab === 'apis') {
    root.innerHTML = '<div class="grid">' +
      (MANIFEST.apis.length ? MANIFEST.apis.map((a) =>
        '<div class="card"><span class="badge">' + a.method + '</span><span class="badge">' + a.path + '</span><h3>' + a.name + '</h3><p class="muted">' + (a.description || 'REST endpoint wired in server/index.mjs') + '</p></div>'
      ).join('') : '<div class="card"><h3>No Custom APIs Yet</h3><p class="muted">CRUD APIs are still auto-generated for every Data Model.</p></div>') +
      '</div>';
  } else {
    root.innerHTML = '<div class="grid">' +
      (MANIFEST.useCases.length ? MANIFEST.useCases.map((u) =>
        '<div class="card"><h3>' + u.name + '</h3><p class="muted">' + (u.description || '') + '</p></div>'
      ).join('') : '<div class="card"><h3>No Workflows Yet</h3><p class="muted">Add a workflow via Data & APIs or ask the MCP Agent.</p></div>') +
      '</div>';
  }
}

render();
`;

  // 7. public/index.html
  const customFavicon = typeof settings?.favicon === 'string' ? settings.favicon.trim() : '';
  const faviconHref = customFavicon || generateDefaultPixelFaviconSvg(projectName);

  const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(projectName)}</title>
    <link rel="icon" href="${escapeHtml(faviconHref)}" />
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <header>
      <div class="brand"><img src="${escapeHtml(faviconHref)}" alt="" style="width:22px;height:22px;image-rendering:pixelated;border-radius:4px;border:1px solid rgba(255,255,255,0.25);" /><span>${escapeHtml(projectName)}</span></div>
      <nav id="nav-tabs"></nav>
    </header>
    <main id="app-root"></main>
    <script type="module" src="./app.js"></script>
  </body>
</html>
`;

  // 8. README.md & .env.example
  const readmeMd = `# ${projectName}

${tagline}

## Generated Full-Stack Stack
- **Backend**: Express REST API (\`server/index.mjs\`) with live CRUD endpoints for ${models.length} Data Model(s) and ${apis.length} custom route(s)
- **Database**: SQL (\`database/schema.sql\`) and Prisma (\`database/schema.prisma\`)
- **Frontend**: Interactive web application (\`public/index.html\`, \`public/styles.css\`, \`public/app.js\`)

## Run Locally
\`\`\`bash
npm install
npm start
\`\`\`
Then open \`http://localhost:4000\`.
`;

  const envExample = `PORT=4000\nDATABASE_URL="postgresql://user:password@localhost:5432/${appSlug}"\n`;

  const filesToWrite: Array<{ path: string; content: string }> = [
    { path: 'package.json', content: packageJson },
    { path: 'server/index.mjs', content: serverJs },
    { path: 'database/schema.sql', content: schemaSql },
    { path: 'database/schema.prisma', content: schemaPrisma },
    { path: 'public/index.html', content: indexHtml },
    { path: 'public/styles.css', content: stylesCss },
    { path: 'public/app.js', content: appJs },
    { path: 'README.md', content: readmeMd },
    { path: '.env.example', content: envExample },
  ];

  const outputDir = getProductDir(projectId);
  await fs.mkdir(outputDir, { recursive: true });

  const fileEntries: ProductFileEntry[] = [];
  for (const file of filesToWrite) {
    const absPath = path.join(outputDir, file.path);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    await fs.writeFile(absPath, file.content, 'utf8');
    fileEntries.push({
      path: file.path,
      content: file.content,
      size: Buffer.byteLength(file.content, 'utf8'),
      language: detectLanguage(file.path),
    });
  }

  return {
    success: true,
    projectId,
    projectName,
    outputDir,
    previewUrl: `/api/akasha/product/${projectId}/preview/index.html`,
    downloadUrl: `/api/akasha/product/${projectId}/download`,
    builtAt: new Date().toISOString(),
    stats: {
      filesCount: fileEntries.length,
      modelsCount: models.length,
      apisCount: apis.length,
      pagesCount: pagesList.length,
      useCasesCount: useCases.length,
    },
    files: fileEntries,
  };
}

export async function listProductFiles(projectId: string): Promise<{
  built: boolean;
  outputDir: string;
  previewUrl: string;
  downloadUrl: string;
  files: ProductFileEntry[];
}> {
  const outputDir = getProductDir(projectId);
  const previewUrl = `/api/akasha/product/${projectId}/preview/index.html`;
  const downloadUrl = `/api/akasha/product/${projectId}/download`;

  if (!existsSync(outputDir)) {
    return { built: false, outputDir, previewUrl, downloadUrl, files: [] };
  }

  const collected: ProductFileEntry[] = [];
  async function walk(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === 'data') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        const rel = path.relative(outputDir, full).replace(/\\/g, '/');
        const content = await fs.readFile(full, 'utf8').catch(() => '');
        collected.push({
          path: rel,
          content,
          size: Buffer.byteLength(content, 'utf8'),
          language: detectLanguage(rel),
        });
      }
    }
  }

  await walk(outputDir);
  return {
    built: collected.length > 0,
    outputDir,
    previewUrl,
    downloadUrl,
    files: collected.sort((a, b) => a.path.localeCompare(b.path)),
  };
}

export function getProductPublicDir(projectId: string): string {
  return path.join(getProductDir(projectId), 'public');
}

export async function createProductZipBuffer(projectId: string): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const listed = await listProductFiles(projectId);
  const files = listed.built ? listed.files : (await buildRealProduct(projectId)).files;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  const slug = slugify(project?.name || 'akasha-product');

  const zipBuffer = buildZipBuffer(
    files.map((f) => ({
      name: `${slug}/${f.path}`,
      data: Buffer.from(f.content, 'utf8'),
    }))
  );

  return {
    filename: `${slug}-product.zip`,
    buffer: zipBuffer,
  };
}
