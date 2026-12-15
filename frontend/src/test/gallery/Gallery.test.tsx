import {
    act,
    render,
    screen,
    fireEvent,
    waitFor,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import Gallery from '@/pages/gallery/Gallery';

import {
    getGalleryImages,
    uploadGalleryImage,
    deleteGalleryImage,
} from '@/pages/gallery/galleryApi';

import { createTestI18n } from '@/test/i18nTestInstance';
import { expectNoAxeViolations } from '@/test/axe';

import type {
    GalleryImage,
} from '@/pages/gallery/galleryTypes';

// Authentication mocks

const auth = vi.hoisted(() => ({
    authenticated: true,
    role: 'Owner' as string | undefined,
    token: vi.fn(),
}));

vi.mock('@auth0/auth0-react', () => ({
    useAuth0: () => ({
        isAuthenticated: auth.authenticated,
        getAccessTokenSilently: auth.token,
    }),
}));

vi.mock('@/auth/AuthContext', () => ({
    useAuth: () => ({
        role: auth.role,
        isAuthenticated: auth.authenticated,
        isLoading: false,
    }),
}));

// Gallery API mocks

vi.mock('@/pages/gallery/galleryApi', () => ({
    getGalleryImages: vi.fn(),
    uploadGalleryImage: vi.fn(),
    deleteGalleryImage: vi.fn(),
}));

// Test fixtures

const image: GalleryImage = {
    id: 'larry-123',
    url: 'https://example.com/larry.png',
    description: 'Larry the Evil King',
    createdAt: '2026-12-14T12:00:00Z',
};

const imageWithoutDescription: GalleryImage = {
    ...image,
    id: 'larry-456',
    description: null,
};

// Test helpers

async function renderGallery(language = 'en') {
    const i18n = await createTestI18n(language);

    const result = render(
        <I18nextProvider i18n={i18n}>
            <Gallery />
        </I18nextProvider>
    );

    return { ...result, i18n };
}

async function waitForGalleryLoad() {
    await waitFor(() => {
        expect(
            screen.queryByText(/loading gallery/i)
        ).not.toBeInTheDocument();
    });
}

function createFile(type = 'image/png') {
    return new File(['image'], 'larry.png', {
        type,
    });
}

async function openUploadForm() {
    const user = userEvent.setup();

    await user.click(
        await screen.findByRole('button', {
            name: 'Upload image',
            exact: true,
        })
    );

    return user;
}

function selectImage(file: File) {
    const input = screen.getByLabelText(
        'Select an image'
    ) as HTMLInputElement;

    fireEvent.change(input, {
        target: {
            files: [file],
        },
    });

    return input;
}

async function submitUploadForm() {
    const input = screen.getByLabelText(
        'Select an image'
    ) as HTMLInputElement;

    const form = input.closest('form');

    if (!form) {
        throw new Error('Gallery upload form not found.');
    }

    await act(async () => {
        fireEvent.submit(form);
    });
}

async function submitImage(file = createFile()) {
    await openUploadForm();

    selectImage(file);

    await submitUploadForm();
}

// Gallery component tests

describe('SLK-87 Gallery', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        auth.authenticated = true;
        auth.role = 'Owner';
        auth.token.mockResolvedValue('test-token');

        vi.mocked(getGalleryImages).mockResolvedValue([]);
        vi.mocked(uploadGalleryImage).mockResolvedValue(image);
        vi.mocked(deleteGalleryImage).mockResolvedValue(undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // Gallery rendering

    it('displays the gallery heading', async () => {
        await renderGallery();

        expect(
            screen.getByRole('heading', {
                name: 'Our Gallery',
            })
        ).toBeInTheDocument();

        await waitForGalleryLoad();
    });

    it('displays a loading state', async () => {
        let resolveRequest!: (images: GalleryImage[]) => void;

        vi.mocked(getGalleryImages).mockReturnValue(
            new Promise(resolve => {
                resolveRequest = resolve;
            })
        );

        await renderGallery();

        expect(
            screen.getByText(/loading/i)
        ).toBeInTheDocument();

        await act(async () => {
            resolveRequest([]);
        });

        expect(
            screen.queryByText(/loading/i)
        ).not.toBeInTheDocument();

        expect(
            screen.getByText(
                'Our gallery is coming to life. Check back soon!'
            )
        ).toBeInTheDocument();
    });

    it('displays the empty gallery state', async () => {
        await renderGallery();

        expect(
            await screen.findByText(
                'Our gallery is coming to life. Check back soon!'
            )
        ).toBeInTheDocument();
    });

    it('displays images and descriptions', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        await renderGallery();

        expect(
            await screen.findByRole('img', {
                name: image.description!,
            })
        ).toHaveAttribute('src', image.url);

        expect(
            screen.getByText(image.description!)
        ).toBeInTheDocument();
    });

    it('provides alternative text for an image without a description', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([
            imageWithoutDescription,
        ]);

        await renderGallery();

        expect(
            await screen.findByRole('img', {
                name: 'SalonK gallery image',
            })
        ).toBeInTheDocument();
    });

    it('displays a retrieval error', async () => {
        vi.mocked(getGalleryImages).mockRejectedValue(
            new Error('API error')
        );

        await renderGallery();

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to load the gallery.'
        );
    });

    // Role-based permissions
    // Only the owner can manage gallery images.

    it('allows an authenticated owner to see the upload button', async () => {
        auth.role = 'Owner';

        await renderGallery();
        await waitForGalleryLoad();

        expect(
            await screen.findByRole('button', {
                name: 'Upload image',
                exact: true,
            })
        ).toBeInTheDocument();
    });

    it('does not allow an artist to upload images', async () => {
        auth.role = 'Artist';

        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        await renderGallery();

        expect(
            await screen.findByRole('img', {
                name: image.description!,
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: 'Upload image',
                exact: true,
            })
        ).not.toBeInTheDocument();

        expect(uploadGalleryImage).not.toHaveBeenCalled();
    });

    it('does not allow a client to upload', async () => {
        auth.role = 'Client';

        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        await renderGallery();

        await screen.findByRole('img');

        expect(
            screen.queryByRole('button', {
                name: 'Upload image',
            })
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: 'Delete image',
            })
        ).not.toBeInTheDocument();
    });

    it('does not show management controls to visitors', async () => {
        auth.authenticated = false;
        auth.role = undefined;

        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        await renderGallery();

        await screen.findByRole('img');

        expect(
            screen.queryByRole('button', {
                name: 'Upload image',
            })
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: 'Delete image',
            })
        ).not.toBeInTheDocument();
    });

    // Upload form

    it('opens and cancels the upload form', async () => {
        await renderGallery();

        const user = await openUploadForm();

        expect(
            screen.getByLabelText('Select an image')
        ).toBeInTheDocument();

        await user.click(
            screen.getByRole('button', {
                name: 'Cancel',
            })
        );

        expect(
            screen.queryByLabelText('Select an image')
        ).not.toBeInTheDocument();
    });

    it('disables submission until a file is selected', async () => {
        await renderGallery();

        await openUploadForm();

        expect(
            screen.getByRole('button', {
                name: 'Upload image',
                exact: true,
            })
        ).toBeDisabled();
    });

    it('uploads an image with a description', async () => {
        await renderGallery();

        const user = await openUploadForm();
        const file = createFile();

        selectImage(file);

        await user.type(
            screen.getByLabelText('Description (optional)'),
            'Larry the Evil King'
        );

        await submitUploadForm();

        await waitFor(() => {
            expect(uploadGalleryImage).toHaveBeenCalledWith(
                {
                    file,
                    description: 'Larry the Evil King',
                },
                'test-token'
            );
        });

        expect(auth.token).toHaveBeenCalled();

        expect(
            await screen.findByRole('img', {
                name: image.description!,
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByLabelText('Select an image')
        ).not.toBeInTheDocument();
    });

    it('rejects unsupported file types', async () => {
        await renderGallery();

        const file = new File(
            ['text'],
            'invalid.txt',
            {
                type: 'text/plain',
            }
        );

        await submitImage(file);

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Please select a JPEG, PNG or WebP image.'
        );

        expect(uploadGalleryImage).not.toHaveBeenCalled();
    });

    it('rejects images exceeding 5 MB', async () => {
        await renderGallery();

        const file = new File(
            [new Uint8Array(5 * 1024 * 1024 + 1)],
            'large.png',
            {
                type: 'image/png',
            }
        );

        await submitImage(file);

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'The image must not exceed 5 MB.'
        );

        expect(uploadGalleryImage).not.toHaveBeenCalled();
    });

    it('handles an upload failure', async () => {
        vi.mocked(uploadGalleryImage).mockRejectedValue(
            new Error('Upload failed')
        );

        await renderGallery();

        await submitImage();

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to upload the image.'
        );

        expect(uploadGalleryImage).toHaveBeenCalled();

        expect(
            screen.queryByRole('img')
        ).not.toBeInTheDocument();
    });

    it('handles a missing access token during upload', async () => {
        auth.token.mockResolvedValue(undefined);

        await renderGallery();

        await submitImage();

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to upload the image.'
        );

        expect(auth.token).toHaveBeenCalled();
        expect(uploadGalleryImage).not.toHaveBeenCalled();
    });

    it('displays the uploading state', async () => {
        let resolveUpload!: (value: GalleryImage) => void;

        vi.mocked(uploadGalleryImage).mockReturnValue(
            new Promise(resolve => {
                resolveUpload = resolve;
            })
        );

        await renderGallery();

        await submitImage();

        expect(
            await screen.findByRole('button', {
                name: /uploading/i,
            })
        ).toBeDisabled();

        expect(uploadGalleryImage).toHaveBeenCalled();

        await act(async () => {
            resolveUpload(image);
        });

        expect(
            await screen.findByRole('img', {
                name: image.description!,
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: /uploading/i,
            })
        ).not.toBeInTheDocument();
    });

    // Image preview

    it('opens and closes an image preview', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        const user = userEvent.setup();

        await renderGallery();

        await user.click(
            await screen.findByRole('button', {
                name: 'View image',
            })
        );

        expect(
            screen.getByRole('dialog')
        ).toBeInTheDocument();

        await user.click(
            screen.getByRole('button', {
                name: 'Close',
            })
        );

        expect(
            screen.queryByRole('dialog')
        ).not.toBeInTheDocument();
    });

    it('closes the preview with Escape', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        await renderGallery();

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'View image',
            })
        );

        expect(
            screen.getByRole('dialog')
        ).toBeInTheDocument();

        fireEvent.keyDown(screen.getByRole('dialog'), {
            key: 'Escape',
            code: 'Escape',
        });

        expect(
            screen.queryByRole('dialog')
        ).not.toBeInTheDocument();
    });

    it('closes the preview by clicking the backdrop', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        const { container } = await renderGallery();

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'View image',
            })
        );

        expect(
            screen.getByRole('dialog')
        ).toBeInTheDocument();

        const overlay = container.querySelector(
            '.gallery-overlay'
        );

        expect(overlay).not.toBeNull();

        fireEvent.click(overlay!);

        expect(
            screen.queryByRole('dialog')
        ).not.toBeInTheDocument();
    });

    // Image deletion

    it('allows an owner to delete an image', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        vi.spyOn(window, 'confirm').mockReturnValue(true);

        const user = userEvent.setup();

        await renderGallery();

        await user.click(
            await screen.findByRole('button', {
                name: 'Delete image',
            })
        );

        await waitFor(() => {
            expect(deleteGalleryImage).toHaveBeenCalledWith(
                image.id,
                'test-token'
            );
        });

        await waitFor(() => {
            expect(
                screen.queryByRole('img')
            ).not.toBeInTheDocument();
        });

        expect(
            screen.getByText(
                'Our gallery is coming to life. Check back soon!'
            )
        ).toBeInTheDocument();
    });

    it('cancels deletion when confirmation is declined', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        vi.spyOn(window, 'confirm').mockReturnValue(false);

        const user = userEvent.setup();

        await renderGallery();

        await user.click(
            await screen.findByRole('button', {
                name: 'Delete image',
            })
        );

        expect(deleteGalleryImage).not.toHaveBeenCalled();

        expect(
            screen.getByRole('img')
        ).toBeInTheDocument();
    });

    it('handles deletion errors', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        vi.mocked(deleteGalleryImage).mockRejectedValue(
            new Error('Deletion failed')
        );

        vi.spyOn(window, 'confirm').mockReturnValue(true);

        const user = userEvent.setup();

        await renderGallery();

        await user.click(
            await screen.findByRole('button', {
                name: 'Delete image',
            })
        );

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to delete the image.'
        );

        expect(
            screen.getByRole('img')
        ).toBeInTheDocument();
    });

    it('handles a missing access token during deletion', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        auth.token.mockResolvedValue(undefined);

        vi.spyOn(window, 'confirm').mockReturnValue(true);

        const user = userEvent.setup();

        await renderGallery();

        await user.click(
            await screen.findByRole('button', {
                name: 'Delete image',
            })
        );

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to delete the image.'
        );

        expect(auth.token).toHaveBeenCalled();
        expect(deleteGalleryImage).not.toHaveBeenCalled();

        expect(
            screen.getByRole('img')
        ).toBeInTheDocument();
    });

    it('does not allow artists to delete gallery images', async () => {
        auth.role = 'Artist';

        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        await renderGallery();

        await screen.findByRole('img');

        expect(
            screen.queryByRole('button', {
                name: 'Delete image',
            })
        ).not.toBeInTheDocument();

        expect(deleteGalleryImage).not.toHaveBeenCalled();
    });

    // Localization

    it('switches the gallery between English and French', async () => {
        const { i18n } = await renderGallery();

        await waitForGalleryLoad();

        expect(
            screen.getByRole('heading', {
                name: 'Our Gallery',
            })
        ).toBeInTheDocument();

        await act(async () => {
            await i18n.changeLanguage('fr');
        });

        expect(
            await screen.findByRole('heading', {
                name: 'Notre galerie',
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('heading', {
                name: 'Our Gallery',
            })
        ).not.toBeInTheDocument();

        await act(async () => {
            await i18n.changeLanguage('en');
        });

        expect(
            await screen.findByRole('heading', {
                name: 'Our Gallery',
            })
        ).toBeInTheDocument();
    });

    // Accessibility

    it('has no detectable accessibility violations in the gallery', async () => {
        vi.mocked(getGalleryImages).mockResolvedValue([image]);

        const { container } = await renderGallery();

        await screen.findByRole('img');

        await expectNoAxeViolations(container);
    });

    it('has no detectable accessibility violations in the upload form', async () => {
        const { container } = await renderGallery();

        await openUploadForm();
        await waitForGalleryLoad();

        await expectNoAxeViolations(container);
    });
});