import { chromium } from 'playwright-core';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { profileDir, chromePath } from './x-client.mjs';

const context = await chromium.launchPersistentContext(profileDir, {
  executablePath: chromePath,
  headless: false,
  viewport: { width: 1280, height: 850 },
});
const page = context.pages()[0] || await context.newPage();
await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
const prompt = createInterface({ input: stdin, output: stdout });
await prompt.question('Sign in to the dedicated X account, then press Enter here. ');
prompt.close();
await context.close();
