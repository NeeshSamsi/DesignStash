import { test, expect } from '../fixtures/app'
import { seedStash, showMyStash } from '../fixtures/seed'

/** Send feedback: the dialog, the real picture of the window, Report this on a failure, and stacking over Settings. */

test.describe('Send feedback', () => {
  test.describe.configure({ timeout: 120_000 })

  test('Help › Send Feedback offers a real picture of the window, off until ticked', async ({
    app
  }) => {
    const { window } = app
    await expect(window.getByRole('navigation', { name: 'Primary' })).toBeVisible()

    await app.app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('menu:command', 'send-feedback')
    })
    const dialog = window.getByRole('dialog', { name: 'Send feedback' })
    await expect(dialog).toBeVisible()

    // The picture comes from Electron's capturePage, fitted for the report.
    const picture = dialog.getByTestId('report-screenshot')
    await expect(picture).toBeVisible()
    const shot = await picture.evaluate(async (el) => {
      const image = el as HTMLImageElement
      await image.decode()
      return { src: image.src, width: image.naturalWidth, height: image.naturalHeight }
    })
    expect(shot.src.startsWith('data:image/jpeg')).toBe(true)
    expect(shot.width).toBeGreaterThan(0)
    expect(shot.width).toBeLessThanOrEqual(1280)
    expect(shot.height).toBeGreaterThan(0)
    // About 600 KB as base64, and more than an empty frame.
    expect(shot.src.length).toBeLessThan(820_000)
    expect(shot.src.length).toBeGreaterThan(1_000)
    await expect(dialog.getByRole('checkbox', { name: /Include a screenshot/ })).not.toBeChecked()

    // The type changes what the box asks.
    await expect(dialog.getByPlaceholder('What happened?')).toBeVisible()
    await dialog.getByRole('button', { name: 'Idea' }).click()
    await expect(dialog.getByPlaceholder('What would you like DesignStash to do?')).toBeVisible()

    // A test build has no key, so Send can't go out: the report is offered as Copy instead.
    await dialog.getByRole('textbox').fill('An idea from the e2e suite.')
    await dialog.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Copy report' })).toBeVisible()
  })

  test('Report this on a failed action opens the dialog with the error named', async ({ app }) => {
    const { window } = app
    await seedStash(app, ['can', 'pouch'])
    await showMyStash(app)
    const card = window.locator('[data-mockup-id]').first()
    await expect(card).toBeVisible()

    // Starring fails from here on, as a broken database would.
    await app.app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('mockup:set-favourite')
      ipcMain.handle('mockup:set-favourite', () => ({
        success: false,
        error: { code: 'UNEXPECTED_ERROR', message: 'stubbed' }
      }))
    })
    await card.hover()
    await card.getByRole('button', { name: /^Star / }).click()

    const failure = 'Couldn’t update the star. Try again.'
    await expect(window.getByText(failure)).toBeVisible()
    await window.getByRole('button', { name: 'Report this' }).click()

    const dialog = window.getByRole('dialog', { name: 'Send feedback' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(`About this error: ${failure}`)).toBeVisible()
    await expect(dialog.getByPlaceholder('What happened?')).toBeVisible()
  })

  test('over Settings, the dialog takes the keyboard and closing it leaves Settings open', async ({
    app
  }) => {
    const { window } = app
    await expect(window.getByRole('navigation', { name: 'Primary' })).toBeVisible()
    await app.app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('menu:command', 'about')
    })
    const settings = window.locator('[data-ds="SettingsLayout"]')
    await expect(settings).toBeVisible()

    await settings.getByRole('button', { name: 'Send feedback' }).click()
    const dialog = window.getByRole('dialog', { name: 'Send feedback' })
    await expect(dialog).toBeVisible()

    // It's on top, and typing reaches it.
    const box = dialog.getByRole('textbox')
    await box.click()
    await box.fill('Typed over Settings.')
    await expect(box).toHaveValue('Typed over Settings.')

    await window.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(settings).toBeVisible()
  })
})
