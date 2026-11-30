// A Province Builder draft (base44/entities/ProvinceDraft.jsonc) is the exported layout file and a little about
// it, so a draft, a download and a build-time file of one layout are the same text. PURE.
import { LAYOUT_VERSION, exportLayout, importLayout } from "@/lib/province-builder/format";

export function draftFields(layout, errors = 0) {
  return { name: layout.name, province_id: layout.id, layout_json: exportLayout(layout), errors, format_version: LAYOUT_VERSION };
}

// A saved draft back to its layout, or null if it cannot be read.
export function layoutOfDraft(row) {
  return importLayout(row?.layout_json).layout || null;
}