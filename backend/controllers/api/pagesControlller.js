import { prisma } from "../../db.js";
export const pages = async(req, res) => {
    const pages = await prisma.page.findMany();
    // Return minimal shape expected by frontend navbar
    const list = pages.map(p => ({ title: p.title, path: p.slug }));
    res.json(list);
}

export const pagesFull = async(req, res) => {
    // include sections so the frontend can fetch one request for pages + their content
    const pages = await prisma.page.findMany({ include: { sections: true } });
    res.json(pages);
}
export const pageSections = async(req, res) => {
    // support both: /api/sections  (returns all sections)
    // and /api/pages/:id/sections (returns sections for a specific page)
    const paramId = req.params.id;
    const queryPageId = req.query.pageId;
    let pageId = null;
    if (paramId) pageId = parseInt(paramId);
    else if (queryPageId) pageId = parseInt(queryPageId);

    if (pageId && !isNaN(pageId)) {
        const sections = await prisma.section.findMany({ where: { pageId } });
        return res.json(sections);
    }

    // default: return all sections
    const sections = await prisma.section.findMany();
    res.json(sections);
}