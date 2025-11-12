import { prisma } from "../../db.js";
import path from 'path';
import fs from 'fs/promises';
import { processAndStoreImage } from '../../middlewares/upload.js';

export const createPage = async(req, res) =>{
   try {
    const title = req.body.title || 'Untitled Page';
    const slug = title.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9\-]/g, '');
    const page = await prisma.page.create({ data: { title, slug } });
    if (page) {
        // redirect to the dashboard page editor for the new page
        return res.redirect(`/dashboard/pages/${page.id}`);
    }
   } catch (error) {
        console.log(error);
        res.status(500).send(error);

   } 
    
}


export const viewPage = async(req, res) => {
    const page = await prisma.page.findUnique({
        where: {
            id: parseInt(req.params.id)
        },
        include: {
            sections: true

        }
    });
    const latestEvents = await prisma.section.findMany({
        where: {
            pageId: page.id,
            type: "events",
            isNew: true
        },
        orderBy: {
            createdAt: "desc"
        }
    });
    res.render('dashboard/page', {page, latestEvents});

}


export const editSection = async (req, res) => {
    const id = parseInt(req.params.id);
    const section = await prisma.section.findUnique({ where: { id } });
    if (!section) return res.status(404).send('Section not found');
    // Normalize date for the edit form: produce YYYY-MM-DD or empty string
    let dateInput = '';
    if (section.date) {
        const d = new Date(section.date);
        if (!isNaN(d.getTime())) dateInput = d.toISOString().slice(0,10);
    }
    // pass a safe string to the template to avoid calling toISOString in EJS
    res.render('dashboard/edit-section', { section: { ...section, dateInput } });
}

export const updateSection = async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { title, date, time, location, content, isNew } = req.body;
        const updated = await prisma.section.update({
            where: { id },
            data: {
                title,
                date: date || null,
                time: time || '',
                location: location || '',
                content: content || '',
                isNew: isNew === 'true' || isNew === true
            }
        });
        res.redirect(`/dashboard/pages/${updated.pageId}`);
    } catch (err) {
        console.error(err);
        res.status(500).send('Failed to update section');
    }
}

export const deleteSection = async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const section = await prisma.section.findUnique({ where: { id } });
        if (!section) return res.status(404).send('Section not found');
        await prisma.section.delete({ where: { id } });
        res.redirect(`/dashboard/pages/${section.pageId}`);
    } catch (err) {
        console.error(err);
        res.status(500).send('Failed to delete section');
    }
}

export const updatePage = async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { title } = req.body;
        const page = await prisma.page.update({ where: { id }, data: { title } });
        res.redirect(`/dashboard/pages/${page.id}`);
    } catch (err) {
        console.error(err);
        res.status(500).send('Failed to update page');
    }
}


export const addSectionEvents = async(req, res) => {
    try {
    const { title, isNew, date, location, time, content } = req.body;
    const page = await prisma.page.findUnique({
        where: { id: parseInt(req.params.id) }
        })
    const section = await prisma.section.create({
        data: {
            title: title,
            isNew: req.body.isNew === "true" ,
            type: "events",
            date : date,
            location : location,
            time : time,
            content: content,
            image : "",
            buttonText : "Get Tickets",
            buttonLink : "",
            quote : "",
            author : "",
            pageId: page.id
        }
    });
    if (section) {
        res.status(201).send(section);
    }
    } catch (error) {
        console.log('====================================');
        console.log(error);
        console.log('====================================');
    }
    
            

}

export const uploadSectionImage = async (req, res) => {
    try {
        if (!req.file) return res.status(400).send('No file uploaded');

        const sectionId = parseInt(req.params.id);
        const section = await prisma.section.findUnique({ where: { id: sectionId } });
        if (!section) return res.status(404).send('Section not found');

        const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
        const info = await processAndStoreImage(req.file.buffer, req.file.originalname, uploadsDir);

        if (section.type === 'gallery') {
            // create gallery image record
            const created = await prisma.galleryImage.create({
                data: {
                    sectionId,
                    filename: info.filename,
                    url: info.url,
                    thumbnail: info.thumbnail,
                    width: info.width || null,
                    height: info.height || null,
                    metadata: { format: info.format }
                }
            });

            // Also keep backward compatibility by appending to section.content.images array
            try {
                const current = section.content || {};
                const images = Array.isArray(current.images) ? current.images : [];
                await prisma.section.update({ where: { id: sectionId }, data: { content: { ...current, images: [...images, { id: created.id, url: created.url }] } } });
            } catch (e) {
                console.warn('Failed to update section content images:', e.message || e);
            }
        } else {
            // update featured image for other section types
            await prisma.section.update({ where: { id: sectionId }, data: { image: info.url } });
        }

        res.redirect(`/dashboard/sections/edit/${sectionId}`);
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).send('Error uploading image');
    }
};


export const removeSectionImage = async (req, res) => {
    try {
        const sectionId = parseInt(req.params.id);
        const imageUrl = req.body.imageUrl;

        const section = await prisma.section.findUnique({
            where: { id: sectionId }
        });

        if (!section) {
            return res.status(404).send('Section not found');
        }

        if (section.type === 'gallery') {
            // Prefer deleting a GalleryImage record if it exists
            const galleryImg = await prisma.galleryImage.findFirst({ where: { url: imageUrl, sectionId } });
            if (galleryImg) {
                // delete files
                try {
                    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
                    await fs.unlink(path.join(uploadsDir, galleryImg.filename));
                    if (galleryImg.thumbnail) await fs.unlink(path.join(uploadsDir, 'thumbs', path.basename(galleryImg.thumbnail)));
                } catch (e) { /* ignore */ }
                await prisma.galleryImage.delete({ where: { id: galleryImg.id } });
            }

            // Also remove from section.content.images if present
            if (section.content?.images) {
                const updatedImages = section.content.images.filter(img => img.url !== imageUrl && img !== imageUrl);
                await prisma.section.update({ where: { id: sectionId }, data: { content: { ...section.content, images: updatedImages }, image: section.image === imageUrl ? '' : section.image } });
            }
        } else {
            // For non-gallery sections, just clear the featured image if it matches
            if (section.image === imageUrl) {
                await prisma.section.update({ where: { id: sectionId }, data: { image: '' } });
            }
        }

        // Redirect back to the edit page
        res.redirect(`/dashboard/sections/edit/${sectionId}`);
    } catch (error) {
        console.error('Error removing image:', error);
        res.status(500).send('Error removing image');
    }
};

export const addSection = async (req, res) => {
    try {
        const pageId = parseInt(req.params.id);
        const page = await prisma.page.findUnique({ where: { id: pageId } });
        if (!page) return res.status(404).send('Page not found');

        const { title, type, content } = req.body;
        const section = await prisma.section.create({
            data: {
                title: title || 'New Section',
                type: type || 'hero',
                content: content || '',
                image: '',
                buttonText: '',
                buttonLink: '',
                pageId: page.id
            }
        });
        res.redirect(`/dashboard/pages/${page.id}`);
    } catch (err) {
        console.error(err);
        res.status(500).send('Failed to add section');
    }
}




// export const AddSection = async(req, res) => {
//     try {
//     const page = await prisma.page.findUnique({
//         where: { id: parseInt(req.params.id) }
//         })
//     const section = await prisma.section.create({
//         data: {
//             title: "Voidx",
//             type: "hero",
//             date : "",
//             location : "",
//             time : "",
//             content: "Welcome to Voidx, your ultimate destination for cutting-edge technology and innovation.",
//             image : "",
//             buttonText : "view events",
//             buttonLink : "",
//             quote : "",
//             author : "Test Author",
//             pageId: page.id
//         }
//     });
//     if (section) {
//         res.status(201).send(section);
//     }
//     } catch (error) {
//         console.log('====================================');
//         console.log(error);
//         console.log('====================================');
//     }
    
            

// }

