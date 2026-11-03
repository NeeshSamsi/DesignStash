import { useCallback, useState } from 'react'
import { IPC_CHANNELS } from '@shared/ipc'
import { CenteredLayout } from '@renderer/components/CenteredLayout'
import { ConsentPanel } from '@renderer/components/ConsentPanel'
import { OnboardingStep } from '@renderer/components/OnboardingStep'
import { track } from '@renderer/telemetry'
import { AiStep, type AiStepResult } from './AiStep'
import { StashStep } from './StashStep'
import { DONE_STEP, PRIVACY_STEP, WELCOME, WELCOME_NOTE } from './onboarding-copy'

export type OnboardingPage = 'welcome' | 'stash' | 'ai' | 'privacy' | 'done'

const ORDER: OnboardingPage[] = ['welcome', 'stash', 'ai', 'privacy', 'done']

export interface OnboardingFlowProps {
  /** Opens My Stash. */
  onComplete: () => void
  /** Where to start. Boot's “settings were reset” screen starts at the stash step. */
  start?: OnboardingPage
}

/**
 * The five first-run pages inside the centred layout: welcome, stash folder, AI setup, privacy and
 * all set. Figma: ↳ Start › A · Onboarding, A3 · AI setup.
 * Choosing a different stash folder takes effect on the next launch, so the last button restarts
 * the app into it instead of opening the old one.
 */
export function OnboardingFlow({ onComplete, start = 'welcome' }: OnboardingFlowProps) {
  const [page, setPage] = useState<OnboardingPage>(start)
  const [moved, setMoved] = useState(false)
  const [deciding, setDeciding] = useState(false)
  // Anonymous usage data is on until the person switches it off (opt-out).
  const [share, setShare] = useState(true)

  // Started from the “settings were reset” screen, not from the welcome page.
  const rerun = start !== 'welcome'
  /** Telemetry: a step's primary button was pressed, with what the step decided. Switches and ids only. */
  const completed = (step: OnboardingPage, extra: Record<string, string | number | boolean> = {}) =>
    track('onboarding_step_completed', { step, rerun, ...extra })

  const go = useCallback((delta: 1 | -1) => {
    setPage(
      (current) =>
        ORDER[Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(current) + delta))] ?? current
    )
  }, [])

  const decide = async () => {
    setDeciding(true)
    await window.api.invoke(IPC_CHANNELS.TELEMETRY_SET_CONSENT, {
      enabled: share,
      where: 'onboarding'
    })
    setDeciding(false)
    completed('privacy')
    go(1)
  }

  const finish = () => {
    completed('done')
    if (moved) void window.api.invoke(IPC_CHANNELS.APP_RELAUNCH, undefined)
    else onComplete()
  }

  return (
    <CenteredLayout
      variant="card"
      content={
        <>
          {page === 'welcome' && (
            <OnboardingStep
              variant="welcome"
              title={WELCOME.title}
              body={WELCOME.body}
              showNote
              note={WELCOME_NOTE}
              onPrimary={() => {
                completed('welcome')
                go(1)
              }}
            />
          )}
          {page === 'stash' && (
            <StashStep
              onBack={() => go(-1)}
              onNext={(changed, existingLibrary) => {
                completed('stash', { custom_location: changed, existing_library: existingLibrary })
                if (changed) setMoved(true)
                go(1)
              }}
            />
          )}
          {page === 'ai' && (
            <AiStep
              onBack={() => go(-1)}
              onNext={(result: AiStepResult) => {
                completed('ai', { ...result })
                go(1)
              }}
            />
          )}
          {page === 'privacy' && (
            <OnboardingStep
              variant="standard"
              step="4"
              title={PRIVACY_STEP.title}
              body={PRIVACY_STEP.body}
              busyLabel="Saving…"
              onBack={() => go(-1)}
              onPrimary={() => void decide()}
              busy={deciding}
              content={<ConsentPanel mode="card" enabled={share} onEnabledChange={setShare} />}
            />
          )}
          {page === 'done' && (
            <OnboardingStep
              variant="standard"
              step="5"
              title={DONE_STEP.title}
              body={DONE_STEP.body}
              content={null}
              primaryLabel="Open My Stash"
              onBack={() => go(-1)}
              onPrimary={finish}
            />
          )}
        </>
      }
    />
  )
}
