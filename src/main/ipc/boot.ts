import { release } from 'node:os'
import { app, BrowserWindow, clipboard, dialog } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import { buildReport, buildReportDetails, REPORT_LOG_LINES, type ReportFacts } from '../app/report'
import { fitScreenshot, type CapturedImage } from '../app/report-screenshot'
import { logTail } from '../logger'
import type { ProblemReporter } from '../telemetry/problem-reporter'
import { checkFolder, getBootStatus } from '../boot-status'
import { stashMockupCount } from '../library/stash-folder-service'
import type { Repository } from '../db/repository'
import type { SettingsStore } from '../settings'
import { registerIpcHandler } from './register'

export interface BootHandlerDeps {
  settings: SettingsStore
  /** The open library, or null when it failed to open. The report then leaves the counts out. */
  repo: Repository | null
  writeClipboard?: (text: string) => void
  version?: () => string
  /** Sends "Report a problem". Without one (tests), Send says it is unavailable. */
  reporter?: Pick<ProblemReporter, 'send'>
  /** The log tail that goes with a report. The real log by default. */
  logTail?: (lines: number) => string
  /** The crash line for the report, e.g. "none in the last 7 days". */
  crashLine?: () => string
  /** Ids of the exceptions this launch has reported, newest last. Empty when telemetry is off. */
  recentExceptionIds?: () => string[]
  /** The window as an image, for the feedback screenshot. The focused window by default. */
  captureWindow?: () => Promise<CapturedImage | null>
}

async function captureFocusedWindow(): Promise<CapturedImage | null> {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  return win ? win.webContents.capturePage() : null
}

/**
 * Everything the screens before the app need: launch status, the folder check, settings, the
 * folder picker and the problem report. None of it needs a database, so this one set is
 * registered at launch whether or not the library opened, and no other module registers these
 * channels.
 */
export function registerBootHandlers({ settings, repo, ...deps }: BootHandlerDeps): void {
  const writeClipboard = deps.writeClipboard ?? ((text) => clipboard.writeText(text))
  const version = deps.version ?? (() => app.getVersion())

  registerIpcHandler(IPC_CHANNELS.BOOT_STATUS, () => {
    // The reply stays flat: backupKept is false outside settings-corrupt.
    const status = getBootStatus()
    return {
      state: status.state,
      backupKept: status.state === 'settings-corrupt' && status.backupKept
    }
  })

  registerIpcHandler(IPC_CHANNELS.BOOT_CHECK_FOLDER, (args) => {
    const check = checkFolder(args.path)
    return { ...check, mockupCount: check.hasLibrary ? stashMockupCount(args.path) : null }
  })

  registerIpcHandler(IPC_CHANNELS.SETTINGS_GET, () => settings.get())

  registerIpcHandler(IPC_CHANNELS.SETTINGS_SET_LIBRARY_ROOT, (args) => {
    // Persists the choice. Relocating an existing library + re-init applies on next launch
    // (full move/restart handled when onboarding lands).
    const next = settings.update({ libraryRoot: args.path })
    return { libraryRoot: next.libraryRoot }
  })

  registerIpcHandler(IPC_CHANNELS.DIALOG_SELECT_DIRECTORY, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory']
    })
    const path = result.canceled ? null : (result.filePaths[0] ?? null)
    return { path }
  })

  const readTail = deps.logTail ?? logTail
  const facts = (): ReportFacts => {
    const counts = repo?.inbox.getCounts()
    const crashes = deps.crashLine?.()
    return {
      version: version(),
      electron: process.versions.electron ?? 'unknown',
      platform: process.platform,
      arch: process.arch,
      osRelease: release(),
      stashCount: repo ? repo.library.getLibraryStats().total : null,
      toSort: counts?.toSort ?? null,
      toStash: counts?.toStash ?? null,
      trash: counts?.trash ?? null,
      stashCheck: settings.get().stashCheck?.result ?? 'not checked yet',
      aiModel: settings.get().activeModelId ?? 'none',
      ...(crashes !== undefined && { crashes }),
      recentErrors: recentIds().length
    }
  }
  const recentIds = () => deps.recentExceptionIds?.() ?? []
  const details = (context?: { title: string; screen: string }) =>
    buildReportDetails(facts(), readTail(REPORT_LOG_LINES), context)
  const captureWindow = deps.captureWindow ?? captureFocusedWindow

  registerIpcHandler(IPC_CHANNELS.REPORT_COPY, async (args) => {
    const action = args?.action ?? 'copy'
    if (action === 'preview') return { copied: false, text: details(args?.context) }
    if (action === 'send') {
      const outcome =
        (await deps.reporter?.send(args?.message ?? '', details(args?.context), {
          ...(args?.kind && { kind: args.kind }),
          ...(args?.from && { from: args.from }),
          ...(args?.screenshot && { screenshot: args.screenshot }),
          ...(recentIds().length > 0 && { relatedExceptionIds: recentIds() })
        })) ?? 'unavailable'
      return { copied: false, outcome }
    }
    if (action === 'copy-full') {
      const message = args?.message?.trim()
      const text = details(args?.context)
      writeClipboard(message ? `${message}\n\n${text}` : text)
      return { copied: true }
    }
    writeClipboard(buildReport(facts()))
    return { copied: true }
  })

  registerIpcHandler(IPC_CHANNELS.REPORT_CAPTURE, async () => {
    try {
      const image = await captureWindow()
      return { dataUrl: (image && fitScreenshot(image)?.dataUrl) ?? null }
    } catch {
      return { dataUrl: null }
    }
  })
}
