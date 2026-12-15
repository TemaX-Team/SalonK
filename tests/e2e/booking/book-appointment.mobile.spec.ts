import { test, expect, devices } from '@playwright/test';
import { clientLogin, openInApp } from '../auth/signIn';
import { signInOnMobile } from '../auth/mobileNav';
import { confirmBooking, pickServiceAndTime } from './bookAppointment';

// SLK-27 Book appointment on a phone (same pattern as salon-schedule.mobile.spec.ts).
test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
  // Bootstrap scrolls smoothly unless reduced motion is asked for; while the
  // page is still gliding, Playwright's click lands on whatever passes under
  // the pointer. Real users are not affected.
  contextOptions: { reducedMotion: 'reduce' },
});

test.describe('SLK-27 book appointment on mobile', () => {
  test('a signed-out visitor is invited to create an account', async ({ page }) => {
    await page.goto('/book');

    const main = page.getByRole('main');
    await expect(main.getByRole('button', { name: 'Créer un compte' })).toBeVisible();
    await expect(main.getByRole('button', { name: 'Se connecter' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toHaveCount(0);
  });
});

test.describe('SLK-27 signed in as a client on mobile', () => {
  test.skip(
    !clientLogin.email || !clientLogin.password,
    'Auth0 test credentials are not set.'
  );
  test.describe.configure({ timeout: 120_000 });

  test('a client books an appointment on a phone', async ({ page }) => {
    await signInOnMobile(page, clientLogin);
    await openInApp(page, '/book');

    await pickServiceAndTime(page);

    // The page does not scroll sideways; only the timetable does.
    const viewport = page.viewportSize()!.width;
    const { pageWidth, tooWide } = await page.evaluate(limit => {
      // Elements that stick out past the right edge, outermost first, to say
      // what makes the page scroll sideways.
      const tooWide: string[] = [];
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        const box = el.getBoundingClientRect();
        if (box.right > limit + 1 && box.width > 0) {
          const parentBox = el.parentElement?.getBoundingClientRect();
          if (!parentBox || parentBox.right <= limit + 1) {
            tooWide.push(
              `${el.tagName.toLowerCase()}.${String(el.className).replace(/\s+/g, '.')} ` +
              `(right ${Math.round(box.right)}px, width ${Math.round(box.width)}px)`,
            );
          }
        }
      }
      return { pageWidth: document.documentElement.scrollWidth, tooWide };
    }, viewport);
    expect(pageWidth, `Too wide on a phone: ${tooWide.join(' | ')}`).toBeLessThanOrEqual(viewport + 1);

    await confirmBooking(page);
  });
});
