/**
 * Pointer input that only a real display can prove: dragging the Sun, clicking
 * the world map and the clock face, and text that follows a language change.
 *
 * Usage: npx playwright test tests/browser/pointer-input.spec.ts
 */

import { expect, type Page, test } from "@playwright/test";

type Point = { x: number; y: number };

/** Runs `body` in the page with `model`, `view` and `sim` of the selected screen in scope. */
const inSim = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate(`(() => {
    const sim = window.phet.joist.sim;
    const screen = sim.selectedScreenProperty.value;
    const model = screen.model;
    const view = screen.view;
    ${body}
  })()`) as Promise<T>;

const open = async (page: Page, screen: number, query = ""): Promise<void> => {
  await page.goto(`/?screens=${screen}&ea${query}`);
  await page.waitForFunction("window.phet?.joist?.sim?.isConstructionCompleteProperty?.value === true", undefined, {
    timeout: 60_000,
  });
  await expect(page.locator("#splash-container")).toHaveCount(0);
};

const hourOfDay = (page: Page): Promise<number> => inSim(page, "return (model.dayOfYearProperty.value % 1) * 24;");

/** Global position of the Sun with the clock at `hour`; the time is restored afterwards. */
const sunPositionAt = (page: Page, hour: number): Promise<Point> =>
  inSim(
    page,
    `const day = model.dayOfYearProperty.value;
     model.dayOfYearProperty.value = Math.floor(day) + ${hour} / 24;
     const sun = view.skyNode.sunNode;
     const { x, y } = sun.parentToGlobalPoint(sun.center);
     model.dayOfYearProperty.value = day;
     return { x, y };`,
  );

test("dragging the Sun to its 13:00 position sets the time to 13:00", async ({ page }) => {
  await open(page, 1);
  const start = await sunPositionAt(page, 12);
  const end = await sunPositionAt(page, 13);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 10 });
  await page.mouse.up();
  expect(await hourOfDay(page)).toBeCloseTo(13, 1);
});

test("a click on the world map or the clock face takes effect", async ({ page }) => {
  await open(page, 1);
  const map = await page.evaluate(`(() => {
    const view = window.phet.joist.sim.selectedScreenProperty.value.view;
    const find = (node, name) => node.constructor.name.replace(/^_/, "") === name
      ? node : node.children.map((child) => find(child, name)).find(Boolean);
    const at = (name, x, y) => {
      const node = find(view, name);
      const p = node.localToGlobalPoint(node.translation.setXY(x, y));
      return { x: p.x, y: p.y };
    };
    return { map: at("WorldMapNode", 20, 66), clock: at("SunClockNode", 50, 0) };
  })()`);
  const { map: mapPoint, clock } = map as { map: Point; clock: Point };
  await page.mouse.click(mapPoint.x, mapPoint.y);
  expect(await inSim(page, "return model.latitudeProperty.value;")).toBeCloseTo(-45, 0);
  await page.mouse.click(clock.x, clock.y);
  expect(await hourOfDay(page)).toBeCloseTo(6, 1);
});

test("the date follows a language change", async ({ page }) => {
  await open(page, 1);
  const texts = (): Promise<string[]> =>
    inSim(
      page,
      `const collect = (node) => [...(typeof node.string === "string" ? [node.string] : []), ...node.children.flatMap(collect)];
       return collect(view).map((s) => s.replace(/[\\u202a-\\u202c]/g, ""));`,
    );
  expect(await texts()).toContain("May 27");
  await page.evaluate("window.phet.joist.sim.preferencesModel.localizationModel.localeProperty.value = 'fr'");
  expect(await texts()).toContain("27 mai");
});
