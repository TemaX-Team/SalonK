import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    getGalleryImages,
    uploadGalleryImage,
    deleteGalleryImage,
} from '@/pages/gallery/galleryApi';

import type {
    GalleryImage,
} from '@/pages/gallery/galleryTypes';

const image: GalleryImage = {
    id: 123,
    url: 'https://example.com/gallery/image.png',
    description: 'Larry the Evil King',
    createdAt: '2026-12-14T12:00:00Z',
};

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json',
        },
    });
}

describe('Gallery API', () => {
    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('retrieves gallery images', async () => {
        fetchMock.mockResolvedValue(jsonResponse([image]));

        expect(await getGalleryImages()).toEqual([image]);

        expect(fetchMock).toHaveBeenCalledWith('/api/gallery');
    });

    it('returns an empty gallery', async () => {
        fetchMock.mockResolvedValue(jsonResponse([]));

        expect(await getGalleryImages()).toEqual([]);
    });

    it('rejects a failed gallery request', async () => {
        fetchMock.mockResolvedValue(
            new Response(null, { status: 500 })
        );

        await expect(getGalleryImages()).rejects.toThrow(
            'Failed to retrieve gallery images.'
        );
    });

    it('uploads an image with a description and token', async () => {
        const file = new File(['image'], 'larry.png', {
            type: 'image/png',
        });

        fetchMock.mockResolvedValue(jsonResponse(image, 201));

        const result = await uploadGalleryImage(
            {
                file,
                description: 'Larry',
            },
            'test-token'
        );

        expect(result).toEqual(image);
        expect(typeof result.id).toBe('number');

        const [url, options] = fetchMock.mock.calls[0];

        expect(url).toBe('/api/gallery');
        expect(options?.method).toBe('POST');

        expect(options?.headers).toEqual({
            Authorization: 'Bearer test-token',
        });

        const body = options?.body as FormData;

        expect(body.get('file')).toEqual(file);
        expect(body.get('description')).toBe('Larry');
    });

    it('uploads an image without a description', async () => {
        const file = new File(['image'], 'larry.png', {
            type: 'image/png',
        });

        fetchMock.mockResolvedValue(jsonResponse(image, 201));

        await uploadGalleryImage({ file }, 'test-token');

        const body =
            fetchMock.mock.calls[0][1]?.body as FormData;

        expect(body.get('file')).toEqual(file);
        expect(body.has('description')).toBe(false);
    });

    it('rejects a failed upload request', async () => {
        fetchMock.mockResolvedValue(
            new Response(null, { status: 400 })
        );

        const file = new File(['image'], 'larry.png', {
            type: 'image/png',
        });

        await expect(
            uploadGalleryImage({ file }, 'test-token')
        ).rejects.toThrow('Failed to upload image.');
    });

    it('deletes an image with authentication', async () => {
        fetchMock.mockResolvedValue(
            new Response(null, { status: 204 })
        );

        await deleteGalleryImage(123, 'test-token');

        expect(fetchMock).toHaveBeenCalledWith(
            '/api/gallery/123',
            {
                method: 'DELETE',
                headers: {
                    Authorization: 'Bearer test-token',
                },
            }
        );
    });

    it('supports the maximum unsigned integer ID', async () => {
        fetchMock.mockResolvedValue(
            new Response(null, { status: 204 })
        );

        await deleteGalleryImage(4294967295, 'test-token');

        expect(fetchMock).toHaveBeenCalledWith(
            '/api/gallery/4294967295',
            {
                method: 'DELETE',
                headers: {
                    Authorization: 'Bearer test-token',
                },
            }
        );
    });

    it('rejects an unauthorized deletion', async () => {
        fetchMock.mockResolvedValue(
            new Response(null, { status: 403 })
        );

        await expect(
            deleteGalleryImage(123, 'test-token')
        ).rejects.toThrow('Failed to delete image.');
    });

    it('propagates a network error', async () => {
        fetchMock.mockRejectedValue(new Error('Network error'));

        await expect(getGalleryImages()).rejects.toThrow(
            'Network error'
        );
    });
});