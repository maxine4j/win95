import { expect, test } from "@playwright/test";

const notepad = "Notepad";
const explorer = "Internet Explorer";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  const accountSelection = page.getByRole("region", { name: "Account selection" });
  const account = accountSelection.getByRole("button", { name: "Demo account" });
  const taskbar = page.getByRole("navigation", { name: "Taskbar" });
  const password = page.locator('input[type="password"]');

  await expect(accountSelection.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(taskbar).toBeHidden();
  await expect(password).toHaveCount(0);
  await account.click();
  await expect(page.getByRole("status").filter({ hasText: "Welcome…" })).toBeVisible();
  await expect(password).toHaveCount(0);
  await expect(taskbar.getByRole("button", { name: "Start" })).toBeFocused();
  await expect(accountSelection).toBeHidden();
  await expect(password).toHaveCount(0);
});

for (const launcher of ["Start", "desktop shortcuts"] as const) {
  test(`launch both apps through ${launcher} and manage their windows`, async ({ page }) => {
    const start = page.getByRole("button", { name: "Start", exact: true });
    const shortcuts = page.getByRole("group", { name: "Desktop shortcuts" });
    const apps = page.getByRole("group", { name: "Apps", exact: true });
    const tasks = page.getByRole("group", { name: "Open windows" });
    const task = (name: string) => tasks.getByRole("button", { name, exact: true });
    const appWindow = (name: string) => page.getByRole("region", { name, exact: true });
    const control = (action: string, name: string) =>
      appWindow(name).getByRole("button", { name: `${action} ${name}` });
    const currentTask = tasks.locator('[aria-current="true"]');

    const expectActive = async (name: string) => {
      await expect(currentTask).toHaveText(name);
      await expect(appWindow(name)).toBeVisible();
      await expect(appWindow(name)).toHaveClass(/\bapp-window-active\b/);
    };

    for (const name of [notepad, explorer]) {
      await test.step(`Launch ${name}`, async () => {
        if (launcher === "Start") {
          await start.click();
          await apps.getByRole("button", { name, exact: true }).click();
          await expect(apps).toBeHidden();
        } else {
          const shortcut = shortcuts.getByRole("button", { name, exact: true });
          await shortcut.click();
          await expect(shortcut).toHaveAttribute("aria-pressed", "true");
          await expect(task(name)).toHaveCount(0);
          await shortcut.dblclick();
        }
        await expectActive(name);
      });
    }

    const editor = appWindow(notepad).getByRole("textbox", { name: "Notepad editor" });
    await expect(editor).toBeVisible();
    await expect(
      appWindow(explorer).getByRole("heading", { name: "Welcome to the Demo Web" }),
    ).toBeVisible();
    await expect(tasks.getByRole("button")).toHaveCount(2);

    await test.step("Switch between the window and taskbar controls", async () => {
      await editor.click();
      await expectActive(notepad);
      await editor.fill("Draft survives minimizing");
      await task(explorer).click();
      await expectActive(explorer);
      await expect(control("Close", explorer)).toBeFocused();
    });

    await test.step("Minimize both windows and restore them from the taskbar", async () => {
      await control("Minimize", explorer).click();
      await expect(appWindow(explorer)).toBeHidden();
      await expect(task(explorer)).toBeVisible();
      await expectActive(notepad);
      await expect(control("Close", notepad)).toBeFocused();

      await control("Minimize", notepad).click();
      await expect(appWindow(notepad)).toBeHidden();
      await expect(task(notepad)).toBeVisible();
      await expect(currentTask).toHaveCount(0);
      await expect(start).toBeFocused();

      await task(explorer).click();
      await expectActive(explorer);
      await task(notepad).click();
      await expectActive(notepad);
      await expect(editor).toHaveValue("Draft survives minimizing");
    });

    await test.step("Close the active window and then the last window", async () => {
      await control("Close", notepad).click();
      await expect(appWindow(notepad)).toBeHidden();
      await expect(task(notepad)).toHaveCount(0);
      await expectActive(explorer);
      await expect(control("Close", explorer)).toBeFocused();

      await control("Close", explorer).click();
      await expect(appWindow(explorer)).toBeHidden();
      await expect(tasks.getByRole("button")).toHaveCount(0);
      await expect(start).toBeFocused();
    });
  });
}

test("open and dismiss desktop and shortcut context menus", async ({ page }) => {
  const start = page.getByRole("button", { name: "Start", exact: true });
  const blankDesktop = page.locator(".desktop-workspace-layout");
  const shortcuts = page.getByRole("group", { name: "Desktop shortcuts" });
  const menu = page.locator(".desktop-context-menu");
  const open = menu.getByRole("button", { name: "Open", exact: true });

  await blankDesktop.click({ button: "right" });
  await expect(menu.getByRole("button", { name: "Refresh" })).toBeFocused();
  await expect(open).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(start).toBeFocused();

  const notepadShortcut = shortcuts.getByRole("button", { name: notepad });
  await notepadShortcut.click({ button: "right" });
  await expect(open).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(notepadShortcut).toBeFocused();

  const explorerShortcut = shortcuts.getByRole("button", { name: explorer });
  await explorerShortcut.click({ button: "right" });
  await expect(open).toBeFocused();
  await start.click();
  await expect(menu).toHaveCount(0);
  const apps = page.getByRole("group", { name: "Apps", exact: true });
  await expect(apps).toBeVisible();
  const tasks = page.getByRole("group", { name: "Open windows" });
  await expect(tasks.getByRole("button")).toHaveCount(0);

  await explorerShortcut.click({ button: "right" });
  await expect(apps).toBeHidden();
  await open.click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("region", { name: explorer, exact: true })).toBeVisible();
});
