/** `next-id` and `validate-id`. */

import { CliError } from "../errors"
import { invalidId, MEMBER, ORDINAL, seriesIdReason, seriesReason, standaloneReason } from "../ids"
import { print } from "../output"
import { locate } from "../project"
import { Store } from "../store"

/** `next-id <series-id> [--count <n>]`: the next free member IDs of a series, one per line. */
export function cmdNextId(seriesId: string, count: bigint): void {
  const loc = locate()
  const rest = seriesId.replace(ORDINAL, "")
  const reason = seriesIdReason(rest)
  if (reason !== null) throw new CliError(invalidId(rest, reason))
  const store = new Store(loc.changes)
  const archived = store
    .archived()
    .map((e) => e.id)
    .filter((id): id is string => id !== null)
  let max = 0n
  for (const id of [...store.activeIds(), ...archived]) {
    const m = MEMBER.exec(id)
    if (m !== null && m[1] === rest) {
      const n = BigInt(m[2] as string)
      if (n > max) max = n
    }
  }
  if (max + count > 99n) throw new CliError(`series ${rest} would go past -99`)
  let out = ""
  for (let n = max + 1n; n <= max + count; n++) out += `${rest}-${String(n).padStart(2, "0")}\n`
  print(out)
}

/** `validate-id <id> [--series]`: fails with the reason when `id` breaks the change ID grammar. */
export function cmdValidateId(id: string, series: boolean): void {
  const reason = series ? seriesReason(id) : standaloneReason(id)
  if (reason !== null) throw new CliError(invalidId(id, reason))
}
