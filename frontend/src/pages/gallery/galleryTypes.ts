export interface GalleryImage {
    id: string;
    url: string;
    description: string | null;
    createdAt: string;
}

export interface GalleryUploadRequest {
    file: File;
    description?: string;
}