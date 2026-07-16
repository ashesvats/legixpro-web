/**
 * Report Studio — starter templates.
 *
 * A template is a report definition that lives under `report-templates/`
 * instead of `public/reports/`: same folder shape, same manifest, but it is
 * never rendered for a customer, never has a ReportRun, and is never served
 * statically. Templates ship with the repo.
 *
 * "Create from template" is a folder copy, which is the same primitive the
 * archive importer publishes with — see `library.ts` `materializeReport`.
 */

import { cp, readdir } from "node:fs/promises"
import path from "node:path"
import {
  DEFAULT_PREVIEW_FILE,
  ReportIdSchema,
  type ReportManifest,
  type ReportTemplateSummary,
} from "@/lib/report-studio/contract"
import { LibraryError, materializeReport, resolveNewReportId } from "@/lib/report-studio/library"
import { resolveDefinitionRoot, templatesRootDir } from "@/lib/report-studio/paths"
import { readDefinitionManifest, writeManifestToRoot } from "@/lib/report-studio/manifest"

/** Folder names under `report-templates/` that are valid template ids. */
async function listTemplateDirNames(): Promise<string[]> {
  let entries
  try {
    entries = await readdir(templatesRootDir(), { withFileTypes: true })
  } catch {
    // No report-templates/ yet — the New report screen still offers Blank.
    return []
  }

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => ReportIdSchema.safeParse(name).success)
}

/** List the templates offered on the "New report" screen. */
export async function listReportTemplateSummaries(): Promise<ReportTemplateSummary[]> {
  const ids = await listTemplateDirNames()

  const summaries: ReportTemplateSummary[] = []
  for (const id of ids) {
    const manifest = await readDefinitionManifest("template", id)
    // A template with an unreadable manifest can't produce a working report,
    // so it is omitted rather than offered as a broken card.
    if (!manifest) continue
    summaries.push({ id, name: manifest.name })
  }

  summaries.sort((a, b) => a.name.localeCompare(b.name))
  return summaries
}

/** True if `templateId` names a usable template. */
export async function templateExists(templateId: string): Promise<boolean> {
  const parsed = ReportIdSchema.safeParse(templateId)
  if (!parsed.success) return false
  return (await readDefinitionManifest("template", parsed.data)) !== null
}

/**
 * Copy a template into a new report, then rewrite the copy's manifest so the
 * new report owns its own id/name and does not inherit the template's.
 */
export async function createReportFromTemplate(input: {
  templateId: string
  name: string
  id?: string
}): Promise<{ id: string }> {
  const templateParsed = ReportIdSchema.safeParse(input.templateId)
  if (!templateParsed.success) {
    throw new LibraryError("Invalid template id.")
  }
  const templateId = templateParsed.data

  const templateManifest = await readDefinitionManifest("template", templateId)
  if (!templateManifest) {
    throw new LibraryError(`Template "${templateId}" was not found.`)
  }

  const name = input.name.trim()
  const id = await resolveNewReportId({ name, id: input.id })
  const templateRoot = resolveDefinitionRoot("template", templateId)

  // The template's cover image is the TEMPLATE's, and the new report will
  // diverge from it the moment it is edited. Leaving it out means the report
  // renders its own on first view instead of inheriting a picture that is
  // never regenerated (previews are only generated when absent).
  const templatePreviewPath = path.join(
    templateRoot,
    ...(templateManifest.preview ?? DEFAULT_PREVIEW_FILE).split("/")
  )

  await materializeReport(id, async (stagingPath) => {
    await cp(templateRoot, stagingPath, {
      recursive: true,
      // Templates are repo content, but a symlink here would resolve outside
      // the report folder once copied — copy the link, never its target.
      dereference: false,
      // The staging dir already exists; overwrite what's in it (nothing).
      force: true,
      filter: (source) => source !== templatePreviewPath,
    })

    const manifest: ReportManifest = {
      ...templateManifest,
      id,
      name,
      // The copy is a new report, not a continuation of the template's history.
      createdAt: undefined,
      updatedAt: undefined,
    }
    await writeManifestToRoot(stagingPath, manifest)
  })

  return { id }
}
