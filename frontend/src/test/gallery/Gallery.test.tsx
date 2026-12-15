import type {
    GalleryImage,
} from '@/pages/gallery/galleryTypes';

const image: GalleryImage = {
    id: 123,
    url: 'https://example.com/larry.png',
    description: 'Larry the Evil King',
    createdAt: '2026-12-14T12:00:00Z',
};

const imageWithoutDescription: GalleryImage = {
    ...image,
    id: 456,
    description: null,
};