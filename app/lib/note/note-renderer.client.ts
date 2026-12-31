import {
  NOTE_FONT_SIZES,
  NOTE_HEIGHT,
  NOTE_SCALE,
  NOTE_WIDTH,
  type NoteFontSize,
} from "~/lib/note/note-options";
import noteCss from "./note-card.css?raw";

const COLUMN_WIDTH = NOTE_WIDTH - 44 * 2;
const COLUMN_HEIGHT = 596;
const COLUMN_GAP = 40;
const COLUMN_STEP = COLUMN_WIDTH + COLUMN_GAP;
/** Longer code may continue on the next picture; moving it would leave a gap. */
const MAX_UNBROKEN_CODE_LINES = 10;

/* Same browns as note-card.css; Mermaid needs literal colours. */
const DIAGRAM_COLORS = {
  background: "#fffdf6",
  primaryColor: "#f5eedf",
  primaryBorderColor: "#cdb48f",
  primaryTextColor: "#453930",
  secondaryColor: "#f0e6d2",
  tertiaryColor: "#faf5e9",
  lineColor: "#a8937a",
  textColor: "#5f5147",
  edgeLabelBackground: "#fffdf6",
  clusterBkg: "#faf5e9",
  clusterBorder: "#e2d3ba",
};

export type NoteSource = {
  /** Rendered Markdown. It is copied, never changed. */
  content: HTMLElement;
  title: string;
  date: string;
  author: string;
  fontSize: NoteFontSize;
};

type NoteLayout = {
  card: HTMLElement;
  pageCount: number;
  /** Data URLs by `data-image` key. */
  images: Map<string, string>;
  /** Pictures and diagrams that could not be drawn. */
  missing: string[];
};

function element(tag: string, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* `append` is not usable here: the Workers types declare another `Element`. */
function addTo<T extends Node>(parent: T, ...children: Node[]) {
  for (const child of children) parent.appendChild(child);
  return parent;
}

function buildCard({ author, content, date, fontSize, title }: NoteSource) {
  const card = element("div", "note-card");
  const variables = {
    "--note-width": NOTE_WIDTH,
    "--note-height": NOTE_HEIGHT,
    "--note-column": COLUMN_WIDTH,
    "--note-column-height": COLUMN_HEIGHT,
    "--note-gap": COLUMN_GAP,
    "--note-font-size": NOTE_FONT_SIZES[fontSize],
  };
  for (const [name, value] of Object.entries(variables)) {
    card.style.setProperty(name, `${value}px`);
  }

  const flow = element("div", "note-flow");
  if (title) {
    const header = addTo(
      element("div", "note-header"),
      element("p", "note-title", title),
      element("p", "note-date", date),
    );
    addTo(flow, header);
  }
  addTo(flow, ...Array.from(content.cloneNode(true).childNodes));

  const footer = addTo(
    element("div", "note-footer"),
    element("span", "note-author", author),
    element("span", "note-page", title ? "" : date),
  );
  addTo(
    card,
    element("div", "note-frame"),
    addTo(element("div", "note-window"), flow),
    footer,
  );
  return { card, flow };
}

/** Fixed pixels, so a page lays out the same whether or not the image is there. */
function fitToColumn(node: HTMLElement | SVGElement, width: number, height: number) {
  const scale = Math.min(1, COLUMN_WIDTH / width, COLUMN_HEIGHT / height);
  node.style.width = `${Math.floor(width * scale)}px`;
  node.style.height = `${Math.floor(height * scale)}px`;
  node.style.maxWidth = "none";
}

function readAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function loadImage(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

async function fetchImage(address: string) {
  const url = new URL(address, window.location.href);
  const isRemote =
    url.protocol !== "data:" && url.origin !== window.location.origin;
  const response = await fetch(
    isRemote ? `/admin/image?src=${encodeURIComponent(url.href)}` : url,
  );
  const blob = await response.blob();
  if (!response.ok || !blob.type.startsWith("image/")) {
    throw new Error(`Image request failed: ${response.status}`);
  }
  const dataUrl = await readAsDataUrl(blob);
  const { naturalHeight, naturalWidth } = await loadImage(dataUrl);
  return {
    dataUrl,
    height: naturalHeight || COLUMN_WIDTH,
    width: naturalWidth || COLUMN_WIDTH,
  };
}

async function prepareImages(flow: HTMLElement, layout: NoteLayout) {
  await Promise.all(
    Array.from(flow.querySelectorAll("img"), async (image, index) => {
      const address = image.getAttribute("src") ?? "";
      const key = String(index);
      image.removeAttribute("src");
      try {
        const { dataUrl, height, width } = await fetchImage(address);
        layout.images.set(key, dataUrl);
        image.dataset.image = key;
        fitToColumn(image, width, height);
      } catch {
        const name = image.alt || address;
        layout.missing.push(name);
        image.replaceWith(element("span", "note-missing", `［图片：${name}］`));
      }
    }),
  );
}

async function prepareDiagrams(flow: HTMLElement, layout: NoteLayout) {
  const blocks = flow.querySelectorAll("pre > code.language-mermaid");
  if (!blocks.length) return;

  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    themeVariables: {
      ...DIAGRAM_COLORS,
      fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif',
    },
  });

  // Mermaid keeps global state while drawing, so one at a time.
  for (const [index, block] of Array.from(blocks).entries()) {
    try {
      const { svg } = await mermaid.render(
        `note-diagram-${index}`,
        (block.textContent ?? "").trim(),
      );
      const figure = element("div", "note-diagram");
      figure.innerHTML = svg;
      const drawing = figure.querySelector("svg");
      if (!drawing) throw new Error("Mermaid returned no drawing.");
      const { height, width } = drawing.viewBox.baseVal;
      fitToColumn(drawing, width, height);
      block.parentElement?.replaceWith(figure);
    } catch {
      layout.missing.push(`流程图 ${index + 1}`);
    }
  }
}

function keepShortCodeTogether(flow: HTMLElement) {
  for (const block of flow.querySelectorAll("pre")) {
    const lines = (block.textContent ?? "").trimEnd().split("\n").length;
    if (lines <= MAX_UNBROKEN_CODE_LINES) block.classList.add("note-keep");
  }
}

async function layOut(source: NoteSource): Promise<NoteLayout> {
  const { card, flow } = buildCard(source);
  const layout: NoteLayout = {
    card,
    images: new Map(),
    missing: [],
    pageCount: 1,
  };

  // The shadow root keeps the site's styles out, as the exported SVG does.
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "all:initial;position:fixed;top:0;left:-10000px";
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = noteCss;
  addTo(root, style, card);
  addTo(document.body, host);

  try {
    await prepareImages(flow, layout);
    await prepareDiagrams(flow, layout);
    keepShortCodeTogether(flow);

    layout.pageCount = Math.max(
      1,
      Math.round((flow.scrollWidth + COLUMN_GAP) / COLUMN_STEP),
    );
    const start = flow.getBoundingClientRect().left;
    for (const image of flow.querySelectorAll<HTMLElement>("img[data-image]")) {
      const offset = image.getBoundingClientRect().left - start;
      image.dataset.page = String(Math.floor(offset / COLUMN_STEP));
    }
    return layout;
  } finally {
    host.remove();
  }
}

function buildPage({ card, images, pageCount }: NoteLayout, page: number) {
  const copy = card.cloneNode(true) as HTMLElement;
  const flow = copy.querySelector<HTMLElement>(".note-flow");
  if (flow) flow.style.marginLeft = `${-page * COLUMN_STEP}px`;

  const pageLabel = copy.querySelector(".note-page");
  if (pageLabel && pageCount > 1) {
    pageLabel.textContent = `${page + 1} / ${pageCount}`;
  }
  for (const image of copy.querySelectorAll<HTMLImageElement>("img[data-image]")) {
    const dataUrl = images.get(image.dataset.image ?? "");
    if (dataUrl && image.dataset.page === String(page)) image.src = dataUrl;
  }
  return copy;
}

async function drawPage(layout: NoteLayout, page: number) {
  const width = NOTE_WIDTH * NOTE_SCALE;
  const height = NOTE_HEIGHT * NOTE_SCALE;
  const markup = new XMLSerializer()
    .serializeToString(buildPage(layout, page))
    // Control characters are legal in HTML text but make the SVG unreadable.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${NOTE_WIDTH} ${NOTE_HEIGHT}">` +
    `<foreignObject width="${NOTE_WIDTH}" height="${NOTE_HEIGHT}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml"><style>${noteCss}</style>${markup}</div>` +
    `</foreignObject></svg>`;
  const image = await loadImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The picture could not be exported."));
    }, "image/png");
  });
}

/** Splits a post into note pictures and draws them in order. */
export async function renderNotePictures(
  source: NoteSource,
  options: {
    onProgress: (done: number, total: number) => void;
    signal: AbortSignal;
  },
) {
  const layout = await layOut(source);
  const pictures: Blob[] = [];
  for (let page = 0; page < layout.pageCount; page += 1) {
    options.signal.throwIfAborted();
    options.onProgress(page, layout.pageCount);
    pictures.push(await drawPage(layout, page));
  }
  options.signal.throwIfAborted();
  return { missing: layout.missing, pictures };
}
