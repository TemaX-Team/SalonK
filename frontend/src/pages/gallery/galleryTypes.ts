export interface GalleryImage {
    id: number;
    url: string;
    description: string | null;
    createdAt: string;
}

export interface GalleryUploadRequest {
    file: File;
    description?: string;
}