import { describe, it, expect, afterEach } from 'vitest'
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  existsSync,
  readdirSync,
  readFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSettingsStore } from './settings'

const dirs: string[] = []
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ds-settings-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('settings store', () => {
  it('defaults libraryRoot to <userData>/Library and onboarded=false', () => {
    const dir = tempDir()
    const store = createSettingsStore(dir)
    expect(store.getLibraryRoot()).toBe(join(dir, 'Library'))
    expect(store.get().onboarded).toBe(false)
  })

  it('persists updates to disk', () => {
    const dir = tempDir()
    const custom = join(dir, 'custom-library')
    createSettingsStore(dir).update({ libraryRoot: custom, onboarded: true })
    expect(existsSync(join(dir, 'settings.json'))).toBe(true)
  })

  it('a fresh store reads back persisted values', () => {
    const dir = tempDir()
    const custom = join(dir, 'custom-library')
    createSettingsStore(dir).update({ libraryRoot: custom, onboarded: true })
    const reloaded = createSettingsStore(dir)
    expect(reloaded.getLibraryRoot()).toBe(custom)
    expect(reloaded.get().onboarded).toBe(true)
  })

  it('getLibraryRoot() is a convenience alias for get().libraryRoot', () => {
    const dir = tempDir()
    const store = createSettingsStore(dir)
    expect(store.getLibraryRoot()).toBe(store.get().libraryRoot)
  })

  it('falls back to defaults when settings.json is corrupt JSON', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'settings.json'), '{ not valid json !!!', 'utf-8')
    const store = createSettingsStore(dir)
    expect(store.getLibraryRoot()).toBe(join(dir, 'Library'))
    expect(store.get().onboarded).toBe(false)
  })

  it('merges partial settings file with defaults', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ onboarded: true }), 'utf-8')
    const store = createSettingsStore(dir)
    // libraryRoot absent from file — should fall back to default
    expect(store.getLibraryRoot()).toBe(join(dir, 'Library'))
    expect(store.get().onboarded).toBe(true)
  })

  it('update() is additive — unmentioned fields keep their current values', () => {
    const dir = tempDir()
    const custom = join(dir, 'custom')
    const store = createSettingsStore(dir)
    store.update({ libraryRoot: custom })
    store.update({ onboarded: true })
    expect(store.getLibraryRoot()).toBe(custom)
    expect(store.get().onboarded).toBe(true)
  })

  it('activeModelId defaults to null', () => {
    const store = createSettingsStore(tempDir())
    expect(store.get().activeModelId).toBeNull()
  })

  it('activeModelId persists to disk and reloads', () => {
    const dir = tempDir()
    createSettingsStore(dir).update({ activeModelId: 'moondream2-q4' })
    const reloaded = createSettingsStore(dir)
    expect(reloaded.get().activeModelId).toBe('moondream2-q4')
  })

  it('activeModelId can be cleared back to null', () => {
    const dir = tempDir()
    const store = createSettingsStore(dir)
    store.update({ activeModelId: 'moondream2-q4' })
    store.update({ activeModelId: null })
    expect(store.get().activeModelId).toBeNull()
  })

  it('telemetryEnabled defaults to true and install ID is non-empty', () => {
    const store = createSettingsStore(tempDir())
    expect(store.get().telemetryEnabled).toBe(true)
    expect(store.get().telemetryInstallId).toBeTruthy()
    expect(typeof store.get().telemetryInstallId).toBe('string')
  })

  it('telemetryInstallId is generated once and stable across re-reads', () => {
    const dir = tempDir()
    const first = createSettingsStore(dir).get().telemetryInstallId
    expect(first).toBeTruthy()
    // A fresh store reading the same dir must see the same persisted ID.
    const reloaded = createSettingsStore(dir).get().telemetryInstallId
    expect(reloaded).toBe(first)
  })

  it('stamps the install time once, and a new install has no first suggestion yet', () => {
    const dir = tempDir()
    const first = createSettingsStore(dir, { now: () => new Date('2026-10-22T10:00:00Z') }).get()
    expect(first.installedAt).toBe('2026-10-22T10:00:00.000Z')
    expect(first.firstSuggestionSentAt).toBeNull()
    const later = createSettingsStore(dir, { now: () => new Date('2026-11-01T00:00:00Z') }).get()
    expect(later.installedAt).toBe('2026-10-22T10:00:00.000Z')
  })

  it('knows the run that created the settings file is the first launch', () => {
    const dir = tempDir()
    const first = createSettingsStore(dir)
    expect(first.isFirstLaunch()).toBe(true)
    // Still true later in the same run, once the file exists.
    first.update({ onboarded: true })
    expect(first.isFirstLaunch()).toBe(true)
    expect(createSettingsStore(dir).isFirstLaunch()).toBe(false)
  })

  it('an unreadable settings file is not a first launch', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'settings.json'), '{ not json')
    expect(createSettingsStore(dir).isFirstLaunch()).toBe(false)
  })

  it('update({ telemetryEnabled: false }) persists and reloads as false', () => {
    const dir = tempDir()
    createSettingsStore(dir).update({ telemetryEnabled: false })
    const reloaded = createSettingsStore(dir)
    expect(reloaded.get().telemetryEnabled).toBe(false)
  })

  it('starts with no pending stash change, no stash check and no update check', () => {
    const store = createSettingsStore(tempDir())
    expect(store.get()).toMatchObject({
      pendingStash: null,
      stashCheck: null,
      updatesCheckedAt: null,
      updatesLatest: null
    })
  })

  it('keeps a pending stash change and a stash check across a restart', () => {
    const dir = tempDir()
    createSettingsStore(dir).update({
      pendingStash: { path: '/new', mode: 'move', oldRoot: '/old' },
      stashCheck: {
        at: '2026-10-20T02:41:00.000Z',
        trigger: 'launch',
        result: 'in-sync',
        toReview: 0
      }
    })
    expect(createSettingsStore(dir).get()).toMatchObject({
      pendingStash: { path: '/new', mode: 'move', oldRoot: '/old' },
      stashCheck: { trigger: 'launch', result: 'in-sync' }
    })
  })

  describe('a corrupt settings file', () => {
    const backups = (dir: string): string[] =>
      readdirSync(dir).filter((name) => name.startsWith('settings.corrupt-'))

    it('is backed up untouched, then reset to defaults', () => {
      const dir = tempDir()
      writeFileSync(join(dir, 'settings.json'), '{ not valid json !!!', 'utf-8')
      const store = createSettingsStore(dir)
      expect(store.get().onboarded).toBe(false)
      const [backup] = backups(dir)
      expect(backups(dir)).toHaveLength(1)
      expect(readFileSync(join(dir, backup!), 'utf-8')).toBe('{ not valid json !!!')
      // The reset file is valid again, so the next launch is clean.
      expect(JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf-8'))).toMatchObject({
        onboarded: false
      })
    })

    it('is reported once, then reads clean on the next launch', () => {
      const dir = tempDir()
      writeFileSync(join(dir, 'settings.json'), '{ nope', 'utf-8')
      const first = createSettingsStore(dir)
      first.get()
      expect(first.loadIssue()).toEqual({ kind: 'corrupt', backedUp: true })
      const second = createSettingsStore(dir)
      second.get()
      expect(second.loadIssue()).toBeNull()
    })

    it('counts valid JSON that is not an object as corrupt', () => {
      const dir = tempDir()
      writeFileSync(join(dir, 'settings.json'), '[1, 2]', 'utf-8')
      const store = createSettingsStore(dir)
      store.get()
      expect(store.loadIssue()).toEqual({ kind: 'corrupt', backedUp: true })
      expect(backups(dir)).toHaveLength(1)
    })

    it('never overwrites an earlier backup', () => {
      const dir = tempDir()
      const fixed = () => new Date('2026-10-20T02:41:00.000Z')
      writeFileSync(join(dir, 'settings.json'), 'first', 'utf-8')
      createSettingsStore(dir, { now: fixed }).get()
      writeFileSync(join(dir, 'settings.json'), 'second', 'utf-8')
      createSettingsStore(dir, { now: fixed }).get()
      const names = backups(dir)
      expect(names).toHaveLength(2)
      expect(names.map((name) => readFileSync(join(dir, name), 'utf-8')).sort()).toEqual([
        'first',
        'second'
      ])
    })

    it('a missing file is a first launch, not a problem', () => {
      const dir = tempDir()
      const store = createSettingsStore(dir)
      store.get()
      expect(store.loadIssue()).toBeNull()
      expect(backups(dir)).toHaveLength(0)
    })

    it('still starts when the backup cannot be made', () => {
      const dir = tempDir()
      writeFileSync(join(dir, 'settings.json'), '{ nope', 'utf-8')
      const store = createSettingsStore(dir, {
        copyFile: () => {
          throw new Error('read-only')
        }
      })
      expect(store.get().onboarded).toBe(false)
      expect(store.loadIssue()).toEqual({ kind: 'corrupt', backedUp: false })
    })
  })
})

describe('saving settings', () => {
  it('a write cut off part-way leaves the last good file', () => {
    const dir = tempDir()
    const custom = join(dir, 'custom-library')
    createSettingsStore(dir).update({ libraryRoot: custom, onboarded: true })
    const store = createSettingsStore(dir, {
      writeFile: (path, data) => {
        writeFileSync(path, data.slice(0, 10), 'utf-8')
        throw new Error('power cut')
      }
    })

    expect(() => store.update({ aiRunTimes: { model: [1200] } })).toThrow('power cut')

    const reloaded = createSettingsStore(dir)
    expect(reloaded.getLibraryRoot()).toBe(custom)
    expect(reloaded.get().onboarded).toBe(true)
    expect(reloaded.loadIssue()).toBeNull()
  })

  it('leaves no half-written file beside the settings', () => {
    const dir = tempDir()
    createSettingsStore(dir).update({ onboarded: true })
    const failing = createSettingsStore(dir, {
      writeFile: () => {
        throw new Error('disk full')
      }
    })
    expect(() => failing.update({ onboarded: false })).toThrow('disk full')
    expect(readdirSync(dir).filter((name) => name.endsWith('.tmp'))).toEqual([])
  })
})

describe('the stash folder when the settings file is unreadable', () => {
  /** A folder holding a library, the way onboarding leaves one. */
  function stashWithLibrary(dir: string): string {
    const stash = join(dir, 'My Stash')
    mkdirSync(stash)
    writeFileSync(join(stash, 'designstash.db'), '')
    return stash
  }

  it('comes back to the folder it pointed at', () => {
    const dir = tempDir()
    const stash = stashWithLibrary(dir)
    createSettingsStore(dir).update({ libraryRoot: stash, onboarded: true })
    writeFileSync(join(dir, 'settings.json'), '{ "libraryRoot": "/Us', 'utf-8')

    const store = createSettingsStore(dir)

    expect(store.getLibraryRoot()).toBe(stash)
    expect(store.get().onboarded).toBe(false)
    expect(store.loadIssue()).toEqual({ kind: 'corrupt', backedUp: true })
    // The reset file holds it too, so the next launch keeps it.
    expect(createSettingsStore(dir).getLibraryRoot()).toBe(stash)
  })

  it('is kept for settings written before the stash folder had its own note', () => {
    const dir = tempDir()
    const stash = stashWithLibrary(dir)
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify({
        libraryRoot: stash,
        onboarded: true,
        telemetryInstallId: 'install-1',
        installedAt: '2026-10-01T00:00:00.000Z'
      }),
      'utf-8'
    )
    createSettingsStore(dir).get()
    writeFileSync(join(dir, 'settings.json'), '{ nope', 'utf-8')

    expect(createSettingsStore(dir).getLibraryRoot()).toBe(stash)
  })

  it('follows a later change of stash folder', () => {
    const dir = tempDir()
    const first = stashWithLibrary(dir)
    const second = join(dir, 'Moved')
    mkdirSync(second)
    writeFileSync(join(second, 'designstash.db'), '')
    const store = createSettingsStore(dir)
    store.update({ libraryRoot: first })
    store.update({ libraryRoot: second })
    writeFileSync(join(dir, 'settings.json'), '{ nope', 'utf-8')

    expect(createSettingsStore(dir).getLibraryRoot()).toBe(second)
  })

  it('falls back to the default folder when the remembered one holds no library', () => {
    const dir = tempDir()
    const gone = join(dir, 'Unplugged')
    createSettingsStore(dir).update({ libraryRoot: gone, onboarded: true })
    writeFileSync(join(dir, 'settings.json'), '{ nope', 'utf-8')

    expect(createSettingsStore(dir).getLibraryRoot()).toBe(join(dir, 'Library'))
  })
})
