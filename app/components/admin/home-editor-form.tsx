import {
  IconArrowDown,
  IconArrowUp,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { Form, Link, useNavigation } from "react-router";
import { FieldError, inputClassName } from "~/components/admin/field";
import { HomeIntro, homeIcons, HomeSections } from "~/components/home-content";
import { Section } from "~/components/row";
import {
  HOME_ICONS,
  parseHomeContent,
  type HomeContent,
  type HomeFieldErrors,
  type HomeItem,
  type HomeSection,
} from "~/lib/home/home-content";

const EMPTY_ITEM: HomeItem = {
  title: "",
  description: "",
  href: "",
  icon: "",
  note: "",
};

function replaceAt<T>(list: T[], index: number, value: T) {
  return list.map((entry, position) => (position === index ? value : entry));
}

function removeAt<T>(list: T[], index: number) {
  return list.filter((_, position) => position !== index);
}

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}

function Field({
  children,
  error,
  hint,
  label,
}: {
  children: ReactNode;
  error?: string;
  hint?: string;
  label: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="text-foreground/70 mb-1 block text-[0.8125rem] font-medium">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="text-foreground/55 mt-1 block text-xs">{hint}</span>
      ) : null}
      <FieldError message={error} />
    </label>
  );
}

const iconButtonClassName =
  "text-foreground/55 hover:bg-muted hover:text-foreground focus-visible:ring-foreground/20 inline-flex size-8 cursor-pointer items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";

const addButtonClassName =
  "border-border bg-background hover:bg-muted focus-visible:ring-foreground/20 inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm outline-none transition-colors focus-visible:ring-2";

function ListControls({
  count,
  index,
  name,
  onMove,
  onRemove,
}: {
  count: number;
  index: number;
  name: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex shrink-0 gap-0.5">
      <button
        type="button"
        aria-label={`Move ${name} up`}
        title="Move up"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className={iconButtonClassName}
      >
        <IconArrowUp aria-hidden className="size-4" stroke={1.8} />
      </button>
      <button
        type="button"
        aria-label={`Move ${name} down`}
        title="Move down"
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
        className={iconButtonClassName}
      >
        <IconArrowDown aria-hidden className="size-4" stroke={1.8} />
      </button>
      <button
        type="button"
        aria-label={`Remove ${name}`}
        title="Remove"
        onClick={onRemove}
        className={`${iconButtonClassName} hover:text-destructive`}
      >
        <IconTrash aria-hidden className="size-4" stroke={1.8} />
      </button>
    </div>
  );
}

function ItemFields({
  controls,
  errors,
  item,
  onChange,
  path,
}: {
  controls: ReactNode;
  errors: HomeFieldErrors;
  item: HomeItem;
  onChange: (item: HomeItem) => void;
  path: string;
}) {
  return (
    <li className="grid gap-3 py-4 sm:grid-cols-2">
      <div className="flex items-start gap-2 sm:col-span-2">
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[2fr_3fr]">
          <Field label="Name" error={errors[`${path}.title`]}>
            <input
              value={item.title}
              onChange={(event) =>
                onChange({ ...item, title: event.currentTarget.value })
              }
              className={inputClassName}
            />
          </Field>
          <Field label="Link" error={errors[`${path}.href`]}>
            <input
              inputMode="url"
              value={item.href}
              onChange={(event) =>
                onChange({ ...item, href: event.currentTarget.value })
              }
              placeholder="https://example.com (optional)"
              className={inputClassName}
            />
          </Field>
        </div>
        <div className="pt-6.5">{controls}</div>
      </div>
      <div className="sm:col-span-2">
        <Field label="Description" error={errors[`${path}.description`]}>
          <textarea
            rows={1}
            value={item.description}
            onChange={(event) =>
              onChange({ ...item, description: event.currentTarget.value })
            }
            className={`${inputClassName} block field-sizing-content`}
          />
        </Field>
      </div>
      <Field label="Icon" error={errors[`${path}.icon`]}>
        <select
          value={item.icon}
          onChange={(event) =>
            onChange({
              ...item,
              icon: event.currentTarget.value as HomeItem["icon"],
            })
          }
          className={inputClassName}
        >
          <option value="">None</option>
          {HOME_ICONS.map((icon) => (
            <option key={icon} value={icon}>
              {homeIcons[icon].label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Note" error={errors[`${path}.note`]}>
        <input
          value={item.note}
          onChange={(event) =>
            onChange({ ...item, note: event.currentTarget.value })
          }
          placeholder="React, Go (optional)"
          className={inputClassName}
        />
      </Field>
    </li>
  );
}

function SectionFields({
  controls,
  errors,
  onChange,
  path,
  section,
}: {
  controls: ReactNode;
  errors: HomeFieldErrors;
  onChange: (section: HomeSection) => void;
  path: string;
  section: HomeSection;
}) {
  const { items } = section;
  const setItems = (next: HomeItem[]) => onChange({ ...section, items: next });

  return (
    <section
      aria-label={section.title || "Untitled section"}
      className="border-border bg-background rounded-md border p-4 sm:p-5"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Section title" error={errors[`${path}.title`]}>
            <input
              value={section.title}
              onChange={(event) =>
                onChange({ ...section, title: event.currentTarget.value })
              }
              className={`${inputClassName} font-semibold`}
            />
          </Field>
        </div>
        <div className="pt-6.5">{controls}</div>
      </div>

      <ul className="divide-border mt-2 divide-y">
        {items.map((item, index) => (
          <ItemFields
            key={index}
            controls={
              <ListControls
                count={items.length}
                index={index}
                name={item.title || "row"}
                onMove={(to) => setItems(move(items, index, to))}
                onRemove={() => setItems(removeAt(items, index))}
              />
            }
            errors={errors}
            item={item}
            onChange={(next) => setItems(replaceAt(items, index, next))}
            path={`${path}.items.${index}`}
          />
        ))}
      </ul>
      <FieldError message={errors[`${path}.items`]} />
      <button
        type="button"
        onClick={() => setItems([...items, EMPTY_ITEM])}
        className={`${addButtonClassName} mt-2`}
      >
        <IconPlus aria-hidden className="size-4" stroke={1.8} />
        Add row
      </button>
    </section>
  );
}

export function HomeEditorForm({
  content: savedContent,
  formError,
  hasInvalidFields,
  isSaved,
  version,
}: {
  content: HomeContent;
  formError?: string;
  /** Set once a save was rejected; from then on errors follow the typing. */
  hasInvalidFields: boolean;
  /** The page was opened by a save that just went through. */
  isSaved: boolean;
  version: number;
}) {
  const navigation = useNavigation();
  const isSaving = navigation.state !== "idle" && Boolean(navigation.formData);
  const [content, setContent] = useState(savedContent);
  const json = JSON.stringify(content);
  const isDirty = json !== JSON.stringify(savedContent);
  const errors: HomeFieldErrors =
    (hasInvalidFields && parseHomeContent(json).errors) || {};
  const { sections } = content;
  const setSections = (next: HomeSection[]) =>
    setContent((current) => ({ ...current, sections: next }));

  return (
    <Form
      method="post"
      preventScrollReset
      className="grid items-start gap-8 xl:grid-cols-2"
    >
      <input type="hidden" name="content" value={json} />
      <input type="hidden" name="expectedVersion" value={version} />

      <div className="min-w-0 space-y-6">
        <div className="border-border bg-background space-y-4 rounded-md border p-4 sm:p-5">
          <Field label="Headline" error={errors.headline}>
            <input
              value={content.headline}
              onChange={(event) =>
                setContent({ ...content, headline: event.currentTarget.value })
              }
              className={inputClassName}
            />
          </Field>
          <Field
            label="Introduction"
            hint="Leave a blank line between paragraphs."
            error={errors.intro}
          >
            <textarea
              rows={6}
              value={content.intro}
              onChange={(event) =>
                setContent({ ...content, intro: event.currentTarget.value })
              }
              className={`${inputClassName} leading-6`}
            />
          </Field>
          <Field
            label="Search description"
            hint="For search results and link previews. Not shown on the page."
            error={errors.description}
          >
            <textarea
              rows={2}
              value={content.description}
              onChange={(event) =>
                setContent({
                  ...content,
                  description: event.currentTarget.value,
                })
              }
              className={inputClassName}
            />
          </Field>
        </div>

        {sections.map((section, index) => (
          <SectionFields
            key={index}
            controls={
              <ListControls
                count={sections.length}
                index={index}
                name={`section ${section.title}`}
                onMove={(to) => setSections(move(sections, index, to))}
                onRemove={() => setSections(removeAt(sections, index))}
              />
            }
            errors={errors}
            onChange={(next) => setSections(replaceAt(sections, index, next))}
            path={`sections.${index}`}
            section={section}
          />
        ))}
        <FieldError message={errors.sections} />
        <button
          type="button"
          onClick={() =>
            setSections([...sections, { title: "", items: [EMPTY_ITEM] }])
          }
          className={addButtonClassName}
        >
          <IconPlus aria-hidden className="size-4" stroke={1.8} />
          Add section
        </button>

        <div className="border-border bg-background sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-4 py-3 sm:mx-0 sm:rounded-t-md sm:border-x">
          <button
            type="submit"
            disabled={!isDirty || isSaving}
            className="bg-primary text-primary-foreground cursor-pointer rounded-md px-4 py-2 text-sm font-medium disabled:cursor-default disabled:opacity-40"
          >
            {isSaving ? "Saving…" : "Save changes"}
          </button>
          <p role="status" className="text-foreground/60 min-w-0 flex-1 text-sm">
            {formError ? (
              <span className="text-destructive">{formError}</span>
            ) : Object.keys(errors).length ? (
              <span className="text-destructive">
                Fix the fields marked in red, then save again.
              </span>
            ) : isDirty ? (
              "Unsaved changes"
            ) : isSaved ? (
              <>
                Saved.{" "}
                <Link
                  to="/"
                  target="_blank"
                  className="text-link underline underline-offset-4"
                >
                  View the home page
                </Link>
              </>
            ) : null}
          </p>
        </div>
      </div>

      <section
        aria-label="Preview"
        className="border-border bg-background min-w-0 rounded-md border xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto"
      >
        <p className="border-border text-foreground/60 border-b px-5 py-3 text-sm">
          Preview
        </p>
        <div className="mx-auto max-w-2xl px-5 py-8">
          <HomeIntro headline={content.headline} intro={content.intro} />
          <div className="mt-16 flex flex-col gap-16">
            <Section title="Writing">
              <p className="text-muted-foreground">
                Your five latest posts appear here.
              </p>
            </Section>
            <HomeSections sections={sections} />
          </div>
        </div>
      </section>
    </Form>
  );
}
