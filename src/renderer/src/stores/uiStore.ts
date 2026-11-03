import { create } from 'zustand'
import { IPC_CHANNELS } from '@shared/ipc'
import type { FeedbackContext, FeedbackFrom, FeedbackKind } from '@shared/ipc/app'
import type { DriftReport } from '@shared/integrity'
import type { SettingsLayoutSection } from '../components/SettingsLayout'

/** `all` and `starred` are My Stash pages. Settings is a modal (`settingsOpen`), not a page. */
export type AppView = 'all' | 'starred' | 'to-sort' | 'to-stash' | 'trash'

export type Modal =
  /** The stash check's changes. `report` is what the launch check already found, if anything. */
  { kind: 'reconcile'; report?: DriftReport }

/** What the feedback dialog opens with. `screenshot` is the window as it was just before the dialog came up. */
export interface FeedbackRequest {
  from: FeedbackFrom
  kind: FeedbackKind
  /** The error it was opened from: shown in the details before Send. */
  context?: FeedbackContext
  screenshot: string | null
}

export const SCREEN_NAMES: Record<AppView, string> = {
  all: 'My Stash',
  starred: 'Starred',
  'to-sort': 'To sort',
  'to-stash': 'To stash',
  trash: 'Trash'
}

export interface OpenFeedbackOptions {
  from?: FeedbackFrom
  kind?: FeedbackKind
  /** The error's title. The screen is added from where the person is. */
  errorTitle?: string
}

interface UiState {
  view: AppView
  modal: Modal | null
  /** What the title-bar search field shows. The library query follows it after a 250 ms pause. */
  searchText: string
  /** Settings is a modal over whatever page is on show. */
  settingsOpen: boolean
  /** The pane Settings shows. */
  settingsSection: SettingsLayoutSection
  setSettingsSection: (section: SettingsLayoutSection) => void
  /** Opens Settings on a pane; without one it opens on My Stash. */
  openSettings: (section?: SettingsLayoutSection) => void
  closeSettings: () => void
  /** The menu's Check for Updates… asked for a check that Settings › About hasn't run yet. */
  updateCheckPending: boolean
  requestUpdateCheck: () => void
  /** Settings › About takes the pending check: true once per request. */
  takeUpdateCheck: () => boolean
  /** Send feedback, over whatever is on show: from the Help menu, Settings › About or an error. */
  reportOpen: boolean
  reportRequest: FeedbackRequest
  /** Takes the window picture first, then opens the dialog. Asking again while it opens does nothing. */
  openReport: (options?: OpenFeedbackOptions) => Promise<void>
  closeReport: () => void
  /** AppShell sets this while it hosts the feedback dialog, so "Report this" only shows where it can open. */
  reportHost: boolean
  setReportHost: (host: boolean) => void
  setSearchText: (text: string) => void
  openModal: (modal: Modal) => void
  closeModal: () => void
  setView: (view: AppView) => void
}

let opening = false

/** The window as a small JPEG, or null when it can't be captured. The dialog still opens. */
async function captureWindow(): Promise<string | null> {
  try {
    const res = await window.api.invoke(IPC_CHANNELS.REPORT_CAPTURE, undefined)
    return res.success ? res.data.dataUrl : null
  } catch {
    return null
  }
}

export const useUiStore = create<UiState>((set, get) => ({
  view: 'all',
  modal: null,
  searchText: '',
  settingsOpen: false,
  settingsSection: 'my-stash',
  setSettingsSection: (settingsSection) => set({ settingsSection }),
  openSettings: (section = 'my-stash') => set({ settingsOpen: true, settingsSection: section }),
  closeSettings: () => set({ settingsOpen: false }),
  updateCheckPending: false,
  requestUpdateCheck: () => set({ updateCheckPending: true }),
  takeUpdateCheck: () => {
    if (!get().updateCheckPending) return false
    set({ updateCheckPending: false })
    return true
  },
  reportOpen: false,
  reportRequest: { from: 'menu', kind: 'problem', screenshot: null },
  openReport: async ({ from = 'menu', kind = 'problem', errorTitle } = {}) => {
    if (get().reportOpen || opening) return
    opening = true
    const screenshot = await captureWindow()
    opening = false
    const { settingsOpen, view } = get()
    set({
      reportOpen: true,
      reportRequest: {
        from,
        kind,
        screenshot,
        ...(errorTitle !== undefined && {
          context: { title: errorTitle, screen: settingsOpen ? 'Settings' : SCREEN_NAMES[view] }
        })
      }
    })
  },
  closeReport: () => set({ reportOpen: false }),
  reportHost: false,
  setReportHost: (reportHost) => set({ reportHost }),
  setSearchText: (searchText) => set({ searchText }),
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  setView: (view) => set({ view })
}))
