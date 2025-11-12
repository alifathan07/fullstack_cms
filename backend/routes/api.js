import { Router } from 'express';
import { pages, pagesFull, pageSections } from '../controllers/api/pagesControlller.js';
import { eventsList } from '../controllers/api/eventsController.js';
import { galleryList, uploadGalleryImage, deleteGalleryImage, patchGalleryImage } from '../controllers/api/galleryController.js';
import { createBooking } from '../controllers/api/contactController.js';
import { uploadImage } from '../controllers/api/uploadController.js';
import { upload } from '../middlewares/upload.js';
import path from 'path';

export const apiRoute = Router();

apiRoute.get('/pages', pages);
apiRoute.get('/pages/full', pagesFull);
apiRoute.get('/sections', pageSections);
apiRoute.get('/events', eventsList);
apiRoute.get('/gallery', galleryList);
apiRoute.post('/contact', createBooking);
apiRoute.post('/upload', upload.single('image'), uploadImage);
// gallery upload and management
apiRoute.post('/gallery/:sectionId/upload', upload.single('image'), uploadGalleryImage);
apiRoute.get('/gallery/:sectionId', galleryList);
apiRoute.delete('/gallery/:sectionId/:imageId', deleteGalleryImage);
apiRoute.patch('/gallery/:sectionId/:imageId', patchGalleryImage);
