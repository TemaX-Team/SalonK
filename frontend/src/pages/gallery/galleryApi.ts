import type {
    GalleryImage,
    GalleryUploadRequest,
} from './galleryTypes';

const API_URL = '/api/gallery';

export async function getGalleryImages(): Promise<GalleryImage[]> {
    const response = await fetch(API_URL);

    if (!response.ok) {
        throw new Error('Failed to retrieve gallery images.');
    }

    return response.json();
}

export async function uploadGalleryImage(
    request: GalleryUploadRequest,
    token: string,
): Promise<GalleryImage> {
    const formData = new FormData();

    formData.append('file', request.file);

    if (request.description) {
        formData.append('description', request.description);
    }

    const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
        },
        body: formData,
    });

    if (!response.ok) {
        throw new Error('Failed to upload image.');
    }

    return response.json();
}

export async function deleteGalleryImage(
    id: string,
    token: string,
): Promise<void> {
    const response = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    if (!response.ok) {
        throw new Error('Failed to delete image.');
    }
}