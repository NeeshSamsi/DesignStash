import { useUiStore } from '../stores/uiStore'

/** The label every error offers to open the feedback dialog. */
export const REPORT_THIS = 'Report this'

/** Opens the feedback dialog with Problem picked and this error's title and screen in the details. */
export const reportThis = (errorTitle: string) =>
  void useUiStore.getState().openReport({ from: 'error', kind: 'problem', errorTitle })

/**
 * For an error on screen: the click handler that reports it, or null where there is no feedback
 * dialog to open (before the app shell is up, as on the crash screen).
 */
export function useReportThis(errorTitle: string): (() => void) | null {
  const hosted = useUiStore((s) => s.reportHost)
  return hosted ? () => reportThis(errorTitle) : null
}
