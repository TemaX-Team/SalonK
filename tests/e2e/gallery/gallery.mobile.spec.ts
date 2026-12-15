import {
    test,
    devices,
} from '@playwright/test';

import {
    registerGalleryScenarios,
} from './galleryScenarios';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
});

registerGalleryScenarios(true);