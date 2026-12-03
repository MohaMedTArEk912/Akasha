import type { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { safeJsonParse } from '../utils/safeJsonParse.js';

export async function getWorkspace(req: Request, res: Response) {
    try {
        let projects;
        const user = (req as any).user;
        if (user?.id) {
            try {
                const orgMemberMod = '../../models/OrgMember.js'; const { default: OrgMember } = await import(orgMemberMod);
                const memberships = await OrgMember.find({ userId: user.id, status: 'accepted' });
                const myOrgIds = memberships.map((m: any) => m.orgId.toString());
                projects = await prisma.project.findMany({
                    where: {
                        OR: [
                            { userId: user.id },
                            { orgId: { in: myOrgIds } }
                        ]
                    },
                    orderBy: { updatedAt: 'desc' },
                    include: { pages: { take: 1 } }
                });
            } catch {
                projects = await prisma.project.findMany({
                    where: { userId: user.id },
                    orderBy: { updatedAt: 'desc' },
                    include: { pages: { take: 1 } }
                });
            }
        } else {
            // Standalone mode: list all projects in this workspace
            projects = await prisma.project.findMany({
                orderBy: { updatedAt: 'desc' },
                include: { pages: { take: 1 } }
            });
        }

        const projectIds = projects.map((p) => p.id);
        const [models, apis, dbPages, useCases] = projectIds.length
            ? await Promise.all([
                  prisma.dataModel.findMany({ where: { projectId: { in: projectIds } } }).catch(() => []),
                  prisma.apiEndpoint.findMany({ where: { projectId: { in: projectIds } } }).catch(() => []),
                  prisma.page.findMany({ where: { projectId: { in: projectIds } } }).catch(() => []),
                  prisma.useCase.findMany({ where: { projectId: { in: projectIds } } }).catch(() => []),
              ])
            : [[], [], [], []];

        const countByProject = (rows: any[]) => {
            const map = new Map<string, number>();
            for (const r of rows) {
                if (r?.archived) continue;
                const pid = String(r?.projectId || '');
                if (!pid) continue;
                map.set(pid, (map.get(pid) || 0) + 1);
            }
            return map;
        };

        const modelCounts = countByProject(models);
        const apiCounts = countByProject(apis);
        const pageCounts = countByProject(dbPages);
        const useCaseCounts = countByProject(useCases);

        res.json({
            workspace_path: 'Cloud Workspace',
            projects: projects.map(p => {
                const parsedSettings = safeJsonParse<Record<string, any>>(p.settings, {});
                const sandboxPages = Array.isArray(parsedSettings?.sandbox?.pages)
                    ? parsedSettings.sandbox.pages.filter((sp: any) => !sp?.archived).length
                    : 0;
                return {
                    id: p.id,
                    name: p.name,
                    description: p.description || '',
                    created_at: p.createdAt.toISOString(),
                    updated_at: p.updatedAt.toISOString(),
                    root_path: p.rootPath || '',
                    version: '1.0.0',
                    settings: parsedSettings,
                    stats: {
                        models: modelCounts.get(p.id) || 0,
                        apis: apiCounts.get(p.id) || 0,
                        pages: Math.max(pageCounts.get(p.id) || 0, sandboxPages),
                        useCases: useCaseCounts.get(p.id) || 0,
                    },
                    blocks: [],
                    pages: [],
                    apis: [],
                    logic_flows: [],
                    data_models: [],
                    components: []
                };
            })
        });
    } catch (error) {
        console.error('Error getting workspace:', error);
        res.status(500).json({ error: 'Failed to get workspace' });
    }
}
