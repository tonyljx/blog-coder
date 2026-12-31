import { strToU8, zipSync } from "fflate/browser";
import type { NoteText } from "~/lib/note/note-text";

/** One zip with every picture, plus the texts to paste next to them. */
export async function createNoteArchive(
  pictures: File[],
  texts: Pick<NoteText, "label" | "value">[],
) {
  const entries = await Promise.all(
    pictures.map(
      async (file) =>
        [file.name, new Uint8Array(await file.arrayBuffer())] as const,
    ),
  );
  const text = texts
    .map(({ label, value }) => `【${label}】\n${value}\n`)
    .join("\n");

  return new Blob(
    [
      zipSync(
        {
          ...Object.fromEntries(entries),
          // Without the byte order mark some editors garble Chinese text.
          "文字.txt": strToU8(`\uFEFF${text}`),
        },
        // PNG is compressed already.
        { level: 0 },
      ),
    ],
    { type: "application/zip" },
  );
}
