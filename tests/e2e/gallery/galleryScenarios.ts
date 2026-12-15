import {
    test,
    expect,
    type Page,
} from '@playwright/test';

import { randomUUID } from 'node:crypto';

import {
    signIn,
    ownerLogin,
    openInApp,
} from '../auth/signIn';

import {
    signInOnMobile,
    openMobileMenu,
} from '../auth/mobileNav';

// Valid 32x24 PNG image.
// No external fixture file is required.
const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAJklEQVR4nGM86VbOQEvARFPTRy0YtWDUglELRi0YtWDUglELqAYAvAABtvAkiMYAAAAASUVORK5CYII=',
    'base64'
);

async function authenticateOwner(
    page: Page,
    mobile: boolean
) {
    if (mobile) {
        await signInOnMobile(page, ownerLogin);
    } else {
        await signIn(page, ownerLogin);
    }
}

async function openNavigation(
    page: Page,
    mobile: boolean
) {
    if (!mobile) {
        return;
    }

    const menuButton = page.getByRole('button', {
        name: 'Open navigation menu',
    });

    if (await menuButton.isVisible()) {
        await openMobileMenu(page);
    }
}

async function navigateUsingNavbar(
    page: Page,
    path: string,
    mobile: boolean
) {
    await openNavigation(page, mobile);

    const link = page
        .getByRole('banner')
        .locator(`a[href="${path}"]:visible`)
        .first();

    await expect(link).toBeVisible();

    await link.click();

    await expect.poll(() => {
        return new URL(page.url()).pathname;
    }).toBe(path);
}

async function switchToEnglish(
    page: Page,
    mobile: boolean
) {
    const englishButton = page.getByRole('button', {
        name: 'EN',
        exact: true,
    });

    if (!(await englishButton.isVisible())) {
        await openNavigation(page, mobile);
    }

    await englishButton.click();

    if (mobile) {
        const closeMenu = page.getByRole('button', {
            name: 'Close navigation menu',
        });

        if (await closeMenu.isVisible()) {
            await closeMenu.click();
        }
    }
}

async function waitForGallery(page: Page) {
    await expect(
        page.locator('.gallery-page')
    ).toBeVisible();

    await expect(
        page.locator('.gallery-status[role="status"]')
    ).toHaveCount(0, {
        timeout: 30_000,
    });

    await expect(
        page.locator('.gallery-error')
    ).toHaveCount(0);
}

async function openUploadForm(page: Page) {
    await page
        .locator('.gallery-header button')
        .click();

    const form = page.locator('.gallery-upload-form');

    await expect(form).toBeVisible();

    return form;
}

export function registerGalleryScenarios(
    mobile: boolean
) {
    const device = mobile ? 'Mobile' : 'Desktop';

    // Public homepage and gallery tests

    test.describe(
        `SLK-87 ${device} public homepage and gallery`,
        () => {
            test('homepage opens and links to the gallery', async ({
                page,
            }) => {
                await page.goto('/');

                await expect(
                    page.getByRole('heading', {
                        level: 1,
                        name: 'La beauté, à votre façon.',
                    })
                ).toBeVisible();

                await page
                    .locator('.salonk-home a[href="/gallery"]')
                    .click();

                await expect(page).toHaveURL(/\/gallery$/);

                await expect(
                    page.getByRole('heading', {
                        name: 'Notre galerie',
                    })
                ).toBeVisible();

                await waitForGallery(page);
            });

            test('English remains selected when returning home', async ({
                page,
            }) => {
                await page.goto('/');

                await switchToEnglish(page, mobile);

                await expect(
                    page.getByRole('heading', {
                        name: 'Beauty, your way.',
                    })
                ).toBeVisible();

                // Detect accidental full-page reloads.
                await page.evaluate(() => {
                    document.documentElement.dataset.e2eNavigation =
                        'preserved';
                });

                await navigateUsingNavbar(
                    page,
                    '/gallery',
                    mobile
                );

                await expect(
                    page.getByRole('heading', {
                        name: 'Our Gallery',
                    })
                ).toBeVisible();

                await navigateUsingNavbar(
                    page,
                    '/',
                    mobile
                );

                await expect(
                    page.getByRole('heading', {
                        name: 'Beauty, your way.',
                    })
                ).toBeVisible();

                await expect(
                    page.getByRole('heading', {
                        name: 'La beauté, à votre façon.',
                    })
                ).toHaveCount(0);

                const navigationState = await page.evaluate(
                    () =>
                        document.documentElement.dataset
                            .e2eNavigation
                );

                expect(navigationState).toBe('preserved');
            });

            test('visitors can browse but cannot manage images', async ({
                page,
            }) => {
                await page.goto('/gallery');

                await waitForGallery(page);

                await expect(
                    page.locator('.gallery-header button')
                ).toHaveCount(0);

                await expect(
                    page.locator('.gallery-delete-button')
                ).toHaveCount(0);

                await expect(
                    page.locator('.gallery-upload-form')
                ).toHaveCount(0);

                const response = await page.request.get(
                    '/api/gallery'
                );

                expect(response.status()).toBe(200);

                const images = await response.json();

                expect(Array.isArray(images)).toBe(true);

                // Verify that existing gallery IDs are numeric.
                for (const image of images) {
                    expect(typeof image.id).toBe('number');
                    expect(Number.isInteger(image.id)).toBe(true);
                    expect(image.id).toBeGreaterThan(0);
                    expect(image.id).toBeLessThanOrEqual(4294967295);
                }
            });

            test('homepage and gallery fit the viewport', async ({
                page,
            }) => {
                for (const path of ['/', '/gallery']) {
                    await page.goto(path);

                    const selector =
                        path === '/'
                            ? '.salonk-home'
                            : '.gallery-page';

                    await expect(
                        page.locator(selector)
                    ).toBeVisible();

                    if (path === '/gallery') {
                        await waitForGallery(page);
                    }

                    const fitsViewport = await page.evaluate(
                        pageSelector => {
                            const content =
                                document.querySelector(pageSelector);

                            return (
                                !!content &&
                                content.scrollWidth <=
                                content.clientWidth + 1 &&
                                document.documentElement.scrollWidth <=
                                window.innerWidth + 1
                            );
                        },
                        selector
                    );

                    expect(fitsViewport).toBe(true);
                }
            });
        }
    );

    // Authenticated owner tests

    test.describe(
        `SLK-87 ${device} image management`,
        () => {
            test.skip(
                !ownerLogin.email || !ownerLogin.password,
                'Auth0 owner credentials are not configured.'
            );

            test.describe.configure({
                timeout: 120_000,
            });

            test('owner uploads, previews, retrieves and deletes a real image', async ({
                page,
            }) => {
                const description =
                    `E2E-Gallery-${device}-${randomUUID()}`;

                await authenticateOwner(page, mobile);

                await openInApp(page, '/gallery');

                await waitForGallery(page);

                const card = page
                    .locator('.gallery-card')
                    .filter({
                        hasText: description,
                    });

                let imageId: number | undefined;
                let authorization: string | undefined;

                try {
                    const form = await openUploadForm(page);

                    await form
                        .locator('#gallery-file')
                        .setInputFiles({
                            name: 'e2e-gallery.png',
                            mimeType: 'image/png',
                            buffer: png,
                        });

                    await form
                        .locator('#gallery-description')
                        .fill(description);

                    const uploadResponsePromise =
                        page.waitForResponse(response =>
                            response.url().endsWith('/api/gallery') &&
                            response.request().method() === 'POST'
                        );

                    await form
                        .locator('button[type="submit"]')
                        .click();

                    const uploadResponse =
                        await uploadResponsePromise;

                    authorization = await uploadResponse
                        .request()
                        .headerValue('authorization') ?? undefined;

                    expect(uploadResponse.status()).toBe(201);

                    const uploadedImage =
                        await uploadResponse.json();

                    imageId = uploadedImage.id;

                    // Verify the new uint entity ID.
                    expect(typeof imageId).toBe('number');
                    expect(Number.isInteger(imageId)).toBe(true);
                    expect(imageId).toBeGreaterThan(0);
                    expect(imageId).toBeLessThanOrEqual(4294967295);

                    expect(uploadedImage.description).toBe(
                        description
                    );

                    expect(uploadedImage.url).toMatch(
                        /^https:\/\/res\.cloudinary\.com\//
                    );

                    await expect(card).toBeVisible({
                        timeout: 30_000,
                    });

                    const image = card.locator('img');

                    await expect(image).toBeVisible();

                    // Verify the browser actually loads the image.
                    await expect.poll(
                        async () =>
                            image.evaluate(
                                (element: HTMLImageElement) =>
                                    element.complete &&
                                    element.naturalWidth > 0
                            ),
                        {
                            timeout: 30_000,
                        }
                    ).toBe(true);

                    // Verify the real Cloudinary asset.
                    const asset = await page.request.get(
                        uploadedImage.url
                    );

                    expect(asset.ok()).toBe(true);

                    // Open and close the preview.
                    await card
                        .locator('.gallery-image-button')
                        .click();

                    const dialog = page.getByRole('dialog');

                    await expect(dialog).toBeVisible();

                    await expect(
                        dialog.locator('img')
                    ).toBeVisible();

                    await dialog
                        .getByRole('button', {
                            name: /close|fermer/i,
                        })
                        .click();

                    await expect(dialog).toHaveCount(0);

                    // Verify metadata persistence.
                    const galleryResponse =
                        await page.request.get('/api/gallery');

                    expect(galleryResponse.ok()).toBe(true);

                    const images =
                        await galleryResponse.json();

                    expect(images).toEqual(
                        expect.arrayContaining([
                            expect.objectContaining({
                                id: imageId,
                                description,
                                url: uploadedImage.url,
                            }),
                        ])
                    );

                    // Navigate away and back.
                    // Preserve Auth0's in-memory authentication.
                    await openInApp(page, '/');

                    await expect(
                        page.locator('.salonk-home')
                    ).toBeVisible();

                    await openInApp(page, '/gallery');

                    await waitForGallery(page);

                    await expect(card).toBeVisible();

                    // Delete only our own test image.
                    const deletionResponsePromise =
                        page.waitForResponse(response =>
                            response.url().endsWith(
                                `/api/gallery/${imageId}`
                            ) &&
                            response.request().method() === 'DELETE'
                        );

                    page.once('dialog', dialog =>
                        dialog.accept()
                    );

                    await card
                        .locator('.gallery-delete-button')
                        .click();

                    const deletionResponse =
                        await deletionResponsePromise;

                    expect(
                        deletionResponse.status()
                    ).toBe(204);

                    await expect(card).toHaveCount(0);

                    // Confirm removal from PostgreSQL.
                    const remainingResponse =
                        await page.request.get('/api/gallery');

                    expect(remainingResponse.ok()).toBe(true);

                    const remaining =
                        await remainingResponse.json();

                    expect(
                        remaining.some(
                            (item: { id: number }) =>
                                item.id === imageId
                        )
                    ).toBe(false);

                    imageId = undefined;
                } finally {
                    // Cleanup if an assertion fails during the test.
                    if (imageId !== undefined && authorization) {
                        const cleanup = await page.request.delete(
                            `/api/gallery/${imageId}`,
                            {
                                headers: {
                                    Authorization: authorization,
                                },
                            }
                        );

                        expect(
                            [204, 404]
                        ).toContain(cleanup.status());
                    }
                }
            });

            test('owner cannot upload an unsupported file', async ({
                page,
            }) => {
                await authenticateOwner(page, mobile);

                await openInApp(page, '/gallery');

                await waitForGallery(page);

                const form = await openUploadForm(page);

                let uploadRequests = 0;

                page.on('request', request => {
                    if (
                        request.url().endsWith('/api/gallery') &&
                        request.method() === 'POST'
                    ) {
                        uploadRequests++;
                    }
                });

                await form
                    .locator('#gallery-file')
                    .setInputFiles({
                        name: 'invalid.txt',
                        mimeType: 'text/plain',
                        buffer: Buffer.from('Not an image'),
                    });

                await form
                    .locator('button[type="submit"]')
                    .click();

                await expect(
                    page.locator('.gallery-error')
                ).toBeVisible();

                expect(uploadRequests).toBe(0);
            });

            test('owner cannot upload an image exceeding 5 MB', async ({
                page,
            }) => {
                await authenticateOwner(page, mobile);

                await openInApp(page, '/gallery');

                await waitForGallery(page);

                const form = await openUploadForm(page);

                let uploadRequests = 0;

                page.on('request', request => {
                    if (
                        request.url().endsWith('/api/gallery') &&
                        request.method() === 'POST'
                    ) {
                        uploadRequests++;
                    }
                });

                await form
                    .locator('#gallery-file')
                    .setInputFiles({
                        name: 'oversized.png',
                        mimeType: 'image/png',
                        buffer: Buffer.alloc(
                            5 * 1024 * 1024 + 1
                        ),
                    });

                await form
                    .locator('button[type="submit"]')
                    .click();

                await expect(
                    page.locator('.gallery-error')
                ).toBeVisible();

                expect(uploadRequests).toBe(0);
            });
        }
    );
}   