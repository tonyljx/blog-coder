import {
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconDownload,
  IconFileZip,
  IconShare2,
  IconX,
} from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { Link } from "react-router";
import remarkGfm from "remark-gfm";
import type { Route } from "./+types/admin-content-notes";
import {
  adminNoStoreHeaders,
  requireAdmin,
} from "~/lib/auth/admin-auth.server";
import { getContentRepository } from "~/lib/content/content-repository.server";
import { formatPostDate } from "~/lib/format-post-date";
import { createNoteArchive } from "~/lib/note/note-archive";
import {
  NOTE_FONT_SIZES,
  type NoteFontSize,
  noteFileName,
  shareBatches,
  XIAOHONGSHU_MAX_PICTURES,
} from "~/lib/note/note-options";
import { countCharacters, getNoteTexts } from "~/lib/note/note-text";
import { cn } from "~/lib/utils";

const AUTHOR = "Tony Liang";
const FONT_SIZE_LABELS: Record<NoteFontSize, string> = {
  small: "小",
  medium: "中",
  large: "大",
};
const FONT_SIZES = Object.keys(NOTE_FONT_SIZES) as NoteFontSize[];

export const meta: Route.MetaFunction = () => [
  { title: "复制为锤子便签 – Admin" },
];
export const headers = () => adminNoStoreHeaders;

export async function loader({ context, params, request }: Route.LoaderArgs) {
  await requireAdmin(request, context.cloudflare.env);
  const item = await getContentRepository(context).getAdminById(params.id);
  if (!item) throw new Response("Content not found.", { status: 404 });

  return {
    note: {
      date: formatPostDate(item.publishedAt ?? item.updatedAt),
      id: item.id,
      markdown: item.bodyMarkdown,
      slug: item.slug,
      title: item.title,
    },
    texts: getNoteTexts(item).map((text) => ({
      ...text,
      length: countCharacters(text.value),
    })),
  };
}

type Picture = { file: File; url: string };
type Drawing = {
  status: "drawing" | "ready" | "failed";
  done: number;
  missing: string[];
  pictures: Picture[];
  total: number;
};

const FIRST_DRAWING: Drawing = {
  status: "drawing",
  done: 0,
  missing: [],
  pictures: [],
  total: 0,
};

const buttonClassName =
  "border-border bg-background hover:bg-muted focus-visible:ring-ring inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50";
const primaryButtonClassName = cn(
  buttonClassName,
  "bg-primary text-primary-foreground hover:bg-primary/90 border-transparent",
);

function saveFile(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

function CopyButton({
  children,
  className,
  copy,
}: {
  children: ReactNode;
  className?: string;
  copy: () => Promise<void>;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const Icon = { idle: IconCopy, copied: IconCheck, failed: IconX }[status];

  return (
    <button
      type="button"
      className={cn(buttonClassName, className)}
      onClick={async () => {
        try {
          await copy();
          setStatus("copied");
        } catch {
          setStatus("failed");
        }
      }}
    >
      <Icon aria-hidden className="size-4" stroke={1.8} />
      <span aria-live="polite">
        {status === "copied"
          ? "已复制"
          : status === "failed"
            ? "复制失败"
            : children}
      </span>
    </button>
  );
}

/** Draws the note again whenever the post or the text size changes. */
function useNotePictures(
  note: Route.ComponentProps["loaderData"]["note"],
  fontSize: NoteFontSize,
) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [drawing, setDrawing] = useState(FIRST_DRAWING);
  const { date, slug, title } = note;

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const controller = new AbortController();
    const urls: string[] = [];

    async function draw(source: HTMLElement) {
      setDrawing((current) => ({ ...current, status: "drawing", done: 0 }));
      try {
        const { renderNotePictures } = await import(
          "~/lib/note/note-renderer.client"
        );
        const { missing, pictures } = await renderNotePictures(
          { author: AUTHOR, content: source, date, fontSize, title },
          {
            onProgress: (done, total) =>
              setDrawing((current) => ({ ...current, done, total })),
            signal: controller.signal,
          },
        );
        setDrawing({
          status: "ready",
          done: pictures.length,
          missing,
          pictures: pictures.map((blob, index) => {
            const name = noteFileName(slug, index, pictures.length);
            const url = URL.createObjectURL(blob);
            urls.push(url);
            return { file: new File([blob], name, { type: blob.type }), url };
          }),
          total: pictures.length,
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setDrawing({ ...FIRST_DRAWING, status: "failed" });
      }
    }

    void draw(content);
    return () => {
      controller.abort();
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [date, fontSize, note.markdown, slug, title]);

  return { contentRef, drawing };
}

function ShareButtons({ pictures }: { pictures: Picture[] }) {
  const [canShare, setCanShare] = useState(false);
  const first = pictures[0]?.file;

  useEffect(() => {
    setCanShare(
      Boolean(first) &&
        window.matchMedia("(pointer: coarse)").matches &&
        Boolean(navigator.canShare?.({ files: [first] })),
    );
  }, [first]);

  if (!canShare) return null;
  const batches = shareBatches(pictures);

  return batches.map(({ first: start, items }) => (
    <button
      key={start}
      type="button"
      className={primaryButtonClassName}
      onClick={() => {
        // Closing the share sheet rejects too, and needs no message.
        navigator
          .share({ files: items.map(({ file }) => file) })
          .catch(() => undefined);
      }}
    >
      <IconShare2 aria-hidden className="size-4" stroke={1.8} />
      {batches.length > 1
        ? `发送第 ${start}–${start + items.length - 1} 张`
        : "发送到小红书 / 抖音"}
    </button>
  ));
}

export default function AdminContentNotes({ loaderData }: Route.ComponentProps) {
  const { note, texts } = loaderData;
  const [fontSize, setFontSize] = useState<NoteFontSize>("medium");
  const { contentRef, drawing } = useNotePictures(note, fontSize);
  const { missing, pictures, status } = drawing;
  const isReady = status === "ready";
  const [isSaving, setIsSaving] = useState(false);

  async function saveAll() {
    setIsSaving(true);
    for (const picture of pictures) {
      saveFile(picture.url, picture.file.name);
      // Browsers drop downloads that start at the same moment.
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    setIsSaving(false);
  }

  async function downloadArchive() {
    const archive = await createNoteArchive(
      pictures.map(({ file }) => file),
      texts,
    );
    const url = URL.createObjectURL(archive);
    saveFile(url, `${note.slug}.zip`);
    // Safari still reads the URL after the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div lang="zh-CN" className="space-y-8">
      <div>
        <Link
          to="/admin"
          viewTransition
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          <IconArrowLeft aria-hidden className="size-4" stroke={1.8} />
          Posts
        </Link>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          复制为锤子便签
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {note.title || "Inspiration"}
        </p>
      </div>

      <section aria-label="图片" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p aria-live="polite" className="text-sm tabular-nums">
            {status === "failed"
              ? "图片没有生成出来，刷新页面再试一次。"
              : isReady
                ? `共 ${pictures.length} 张，1080 × 1440`
                : drawing.total
                  ? `正在生成 ${drawing.done + 1} / ${drawing.total}`
                  : "正在排版…"}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <fieldset className="flex items-center gap-2 text-sm">
              <legend className="sr-only">字号</legend>
              <span aria-hidden className="text-muted-foreground">
                字号
              </span>
              <div className="border-border bg-background flex rounded-md border p-0.5">
                {FONT_SIZES.map((size) => (
                  <label
                    key={size}
                    className="has-checked:bg-muted has-checked:text-foreground has-focus-visible:ring-ring text-muted-foreground cursor-pointer rounded-sm px-3 py-1.5 has-checked:font-medium has-focus-visible:ring-2"
                  >
                    <input
                      type="radio"
                      name="fontSize"
                      value={size}
                      checked={fontSize === size}
                      onChange={() => setFontSize(size)}
                      className="sr-only"
                    />
                    {FONT_SIZE_LABELS[size]}
                  </label>
                ))}
              </div>
            </fieldset>
            {isReady ? <ShareButtons pictures={pictures} /> : null}
            <button
              type="button"
              className={buttonClassName}
              disabled={!isReady || isSaving}
              onClick={saveAll}
            >
              <IconDownload aria-hidden className="size-4" stroke={1.8} />
              {isSaving ? "正在保存…" : "全部保存"}
            </button>
            <button
              type="button"
              className={primaryButtonClassName}
              disabled={!isReady}
              onClick={downloadArchive}
            >
              <IconFileZip aria-hidden className="size-4" stroke={1.8} />
              下载压缩包
            </button>
          </div>
        </div>

        {isReady && pictures.length > XIAOHONGSHU_MAX_PICTURES ? (
          <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            小红书一篇最多 {XIAOHONGSHU_MAX_PICTURES} 张。可以把字号调小，或者分成几篇发。
          </p>
        ) : null}
        {missing.length ? (
          <p className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-4 py-3 text-sm">
            这些内容没有画出来：{missing.join("、")}
          </p>
        ) : null}

        <ol
          aria-busy={!isReady}
          className={cn(
            "grid grid-cols-1 gap-x-5 gap-y-8 min-[30rem]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
            isReady ? null : "opacity-50",
          )}
        >
          {pictures.map((picture, index) => (
            <li key={picture.url}>
              <img
                src={picture.url}
                alt={`第 ${index + 1} 张便签`}
                width={1080}
                height={1440}
                className="border-border h-auto w-full rounded-md border"
              />
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <CopyButton
                  copy={() =>
                    navigator.clipboard.write([
                      new ClipboardItem({ "image/png": picture.file }),
                    ])
                  }
                >
                  复制图片
                </CopyButton>
                <button
                  type="button"
                  className={buttonClassName}
                  onClick={() => saveFile(picture.url, picture.file.name)}
                >
                  <IconDownload aria-hidden className="size-4" stroke={1.8} />
                  保存
                </button>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="文字" className="border-border border-t pt-8">
        <h2 className="text-lg font-medium">文字</h2>
        <ul className="border-border divide-border mt-4 divide-y border-y">
          {texts.map((text) => (
            <li
              key={text.id}
              className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4"
            >
              <div className="min-w-0 flex-1 basis-72">
                <p className="text-sm font-medium">
                  {text.label}
                  <span
                    className={cn(
                      "ml-2 font-normal tabular-nums",
                      text.length > text.limit
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-muted-foreground",
                    )}
                  >
                    {text.length} 字
                    {text.length > text.limit
                      ? `，超过小红书的 ${text.limit} 字`
                      : null}
                  </span>
                </p>
                <p className="text-muted-foreground mt-1.5 line-clamp-3 text-sm leading-6 whitespace-pre-line">
                  {text.value}
                </p>
              </div>
              <CopyButton copy={() => navigator.clipboard.writeText(text.value)}>
                复制
              </CopyButton>
            </li>
          ))}
        </ul>
      </section>

      {/* The renderer copies this markup; it is never shown. */}
      <div ref={contentRef} hidden>
        <Markdown remarkPlugins={[remarkGfm]}>{note.markdown}</Markdown>
      </div>
    </div>
  );
}
