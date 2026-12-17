import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { PeriodRanking, RankingDocument, RepositorySnapshot } from '../domain/repository'

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temporaryPath = `${path}.tmp`
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  try {
    await rename(temporaryPath, path)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'EPERM' && code !== 'EEXIST') throw error
    await copyFile(temporaryPath, path)
    await rm(temporaryPath, { force: true })
  }
}

export async function loadCurrentRanking(root: string): Promise<RankingDocument | null> {
  return readJson<RankingDocument>(join(root, 'public', 'data', 'current.json'))
}

export async function loadSnapshotHistory(root: string, beforeDate: string, count = 8): Promise<RepositorySnapshot[]> {
  const directory = join(root, 'data', 'snapshots')
  try {
    const names = await readdir(directory)
    const eligibleNames = names
      .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
      .filter((name) => name.slice(0, 10) < beforeDate)
      .sort()
      .slice(-count)
    const snapshots = await Promise.all(
      eligibleNames.map((name) => readJson<RepositorySnapshot>(join(directory, name)))
    )
    return snapshots.filter((snapshot): snapshot is RepositorySnapshot => snapshot !== null)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export async function saveDailyOutputs(
  root: string,
  document: RankingDocument,
  snapshot: RepositorySnapshot,
  report: string
): Promise<void> {
  const date = document.dataDate
  await Promise.all([
    writeJsonAtomic(join(root, 'public', 'data', 'current.json'), document),
    writeJsonAtomic(join(root, 'public', 'data', 'history', `${date}.json`), document),
    writeJsonAtomic(join(root, 'data', 'snapshots', `${date}.json`), snapshot),
    mkdir(join(root, 'reports'), { recursive: true }).then(() =>
      writeFile(join(root, 'reports', `${date}.md`), report, 'utf8')
    )
  ])
}

export async function savePeriodRanking(root: string, ranking: PeriodRanking): Promise<void> {
  await writeJsonAtomic(join(root, 'public', 'data', `${ranking.period}.json`), ranking)
}

/** Number of stored daily snapshots dated before the given day. */
export async function countSnapshots(root: string, beforeDate: string): Promise<number> {
  try {
    const names = await readdir(join(root, 'data', 'snapshots'))
    return names.filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name) && name.slice(0, 10) < beforeDate).length
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 0
    throw error
  }
}

export async function loadJsonFile<T>(root: string, ...path: string[]): Promise<T | null> {
  return readJson<T>(join(root, ...path))
}

export async function saveJsonFile(root: string, value: unknown, ...path: string[]): Promise<void> {
  await writeJsonAtomic(join(root, ...path), value)
}

/** Writes the list of dates that have a stored chart, for the archive navigation on the site. */
export async function saveHistoryDates(root: string): Promise<string[]> {
  const names = await readdir(join(root, 'public', 'data', 'history'))
  const dates = names.filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name)).map((name) => name.slice(0, 10)).sort()
  await writeJsonAtomic(join(root, 'public', 'data', 'dates.json'), dates)
  return dates
}
