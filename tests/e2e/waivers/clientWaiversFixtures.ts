import type { Page } from '@playwright/test';

// Fill out waiver end to end. The shared Development data has no service that
// requires a waiver, and signing or booking would change it for every other test,
// so these helpers give the first service a test waiver and answer the client's
// waiver and booking calls in the browser. Nothing is saved.

export const testWaiver = {
  waiverId: 9001,
  waiverVersionId: 90011,
  versionNumber: 1,
  titleFr: 'Décharge de test E2E',
  titleEn: 'E2E test waiver',
  bodyFr: 'Je comprends les risques du service de test.',
  bodyEn: 'I understand the risks of the test service.',
};

export interface SignedRequest {
  waiverId: number;
  waiverVersionId: number;
  signedName: string;
  agreed: boolean;
  language: string;
}

/** The first service in the catalogue now requires the test waiver. */
export async function mockFirstServiceNeedsWaiver(page: Page) {
  await page.route(/\/api\/v1\/services$/, async route => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }

    const response = await route.fetch();
    const services = (await response.json()) as { waivers?: unknown[] }[];
    if (services.length > 0) {
      services[0] = {
        ...services[0],
        waivers: [{ waiverId: testWaiver.waiverId, titleFr: testWaiver.titleFr, titleEn: testWaiver.titleEn }],
      };
    }
    await route.fulfill({ response, json: services });
  });
}

/**
 * Answers /api/v1/clients/me/waivers: the test waiver is required, starts
 * unsigned (unless alreadySigned), and becomes signed once POSTed.
 * Returns the signatures the page sent.
 */
export async function mockClientWaivers(page: Page, alreadySigned = false): Promise<SignedRequest[]> {
  const sent: SignedRequest[] = [];
  let signedAt: string | null = alreadySigned ? '2026-12-01T15:00:00Z' : null;

  const signature = (request: { signedName: string; language: string }) => ({
    waiverSignatureId: 1,
    ...testWaiver,
    signedName: request.signedName,
    language: request.language,
    signedAt: signedAt!,
  });

  await page.route(/\/api\/v1\/clients\/me\/waivers\/required\?/, route =>
    route.fulfill({ json: [{ ...testWaiver, signed: signedAt !== null, signedAt }] }),
  );

  await page.route(/\/api\/v1\/clients\/me\/waivers\/signatures$/, async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as SignedRequest;
      sent.push(body);
      signedAt = new Date().toISOString();
      await route.fulfill({ status: 201, json: signature(body) });
      return;
    }

    await route.fulfill({
      json: signedAt ? [signature({ signedName: 'Client E2E', language: 'fr' })] : [],
    });
  });

  return sent;
}

/** Answers the booking POST without saving anything. Returns how many were sent. */
export async function mockBooking(page: Page): Promise<{ count: number }> {
  const posts = { count: 0 };

  await page.route(/\/api\/v\d\/clients\/[^/]+\/appointments$/, async route => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }

    posts.count += 1;
    const { startTime } = route.request().postDataJSON() as { startTime: string };
    await route.fulfill({
      status: 201,
      json: {
        appointmentId: '999999',
        startTime,
        endTime: startTime,
        durationMinutes: 60,
        totalPrice: 100,
        status: 'Booked',
        services: [],
        notes: null,
        confirmationSent: true,
      },
    });
  });

  return posts;
}
