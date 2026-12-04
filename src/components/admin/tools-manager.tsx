"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteTool, saveTool } from "@/app/admin/actions";
import type { AdminTool } from "@/lib/admin/row-types";
import { DataTable, EmptyState, StatusPill } from "@/components/admin/ui";

export interface ToolFormCopy {
  add: string;
  editTitle: string;
  formTitle: string;
  formSubtitle: string;
  nameLabel: string;
  slugLabel: string;
  categoryLabel: string;
  iconLabel: string;
  iconHint: string;
  descriptionLabel: string;
  seoTitle: string;
  seoDescription: string;
  statusLabel: string;
  save: string;
  saving: string;
  cancel: string;
  delete: string;
  deleteConfirm: string;
  errorMissing: string;
  errorSlug: string;
  errorSave: string;
  saved: string;
}

export interface ToolManagerCopy extends ToolFormCopy {
  name: string;
  category: string;
  allCategories: string;
  filterLabel: string;
  status: string;
  usage: string;
  actions: string;
  empty: string;
  statusLive: string;
  statusDraft: string;
  statusHidden: string;
}

function SubmitButton({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="ap-btn ap-btn--primary">
      {pending ? pendingLabel : label}
    </button>
  );
}

export function ToolsManager({
  tools,
  categories,
  copy,
}: {
  tools: AdminTool[];
  categories: { slug: string; label: string }[];
  copy: ToolManagerCopy;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminTool | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [state, formAction] = useActionState(saveTool, {
    status: "idle" as const,
  });

  const visibleTools = categoryFilter
    ? tools.filter((tool) => tool.category === categoryFilter)
    : tools;

  const close = () => {
    setFormOpen(false);
    setEditing(null);
    router.refresh();
  };

  const errorMessage =
    state.status === "error"
      ? state.message === "invalid_slug"
        ? copy.errorSlug
        : state.message === "missing_fields"
          ? copy.errorMissing
          : copy.errorSave
      : null;

  return (
    <div className="flex flex-col gap-5">
      {formOpen ? (
        <section className="ap-card ap-glass ap-rise">
          <div className="ap-card-head">
            <div>
              <h2 className="ap-card-title">
                {editing ? copy.editTitle : copy.formTitle}
              </h2>
              <p className="ap-card-desc">{copy.formSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={close}
              className="ap-icon-btn"
              aria-label={copy.cancel}
            >
              <X aria-hidden="true" />
            </button>
          </div>

          <form
            key={editing?.id ?? "new"}
            action={formAction}
            className="flex flex-col gap-5"
          >
            {editing ? (
              <input type="hidden" name="id" value={editing.id} />
            ) : null}

            <div className="ap-form-grid">
              <label className="ap-field" htmlFor="tool-title">
                <span className="ap-label">{copy.nameLabel}</span>
                <input
                  id="tool-title"
                  name="title"
                  required
                  defaultValue={editing?.title ?? ""}
                  className="ap-input"
                />
              </label>

              <label className="ap-field" htmlFor="tool-slug">
                <span className="ap-label">{copy.slugLabel}</span>
                <input
                  id="tool-slug"
                  name="slug"
                  required
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  defaultValue={editing?.slug ?? ""}
                  className="ap-input"
                />
              </label>

              <label className="ap-field" htmlFor="tool-category">
                <span className="ap-label">{copy.categoryLabel}</span>
                <select
                  id="tool-category"
                  name="category"
                  defaultValue={editing?.category ?? ""}
                  required
                  className="ap-select"
                >
                  <option value="" disabled>
                    {copy.categoryLabel}
                  </option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ap-field" htmlFor="tool-status">
                <span className="ap-label">{copy.statusLabel}</span>
                <select
                  id="tool-status"
                  name="status"
                  defaultValue={editing?.status ?? "draft"}
                  className="ap-select"
                >
                  <option value="live">{copy.statusLive}</option>
                  <option value="draft">{copy.statusDraft}</option>
                  <option value="hidden">{copy.statusHidden}</option>
                </select>
              </label>

              <div className="ap-field">
                <label className="ap-label" htmlFor="tool-icon">
                  {copy.iconLabel}
                </label>
                <input
                  id="tool-icon"
                  name="icon"
                  defaultValue={editing?.icon ?? ""}
                  placeholder="FileText"
                  className="ap-input"
                />
                <span className="ap-hint">{copy.iconHint}</span>
              </div>
            </div>

            <label className="ap-field" htmlFor="tool-description">
              <span className="ap-label">{copy.descriptionLabel}</span>
              <textarea
                id="tool-description"
                name="description"
                required
                rows={3}
                defaultValue={editing?.description ?? ""}
                className="ap-textarea"
              />
            </label>

            <div className="ap-form-grid">
              <label className="ap-field" htmlFor="tool-seo-title">
                <span className="ap-label">{copy.seoTitle}</span>
                <input
                  id="tool-seo-title"
                  name="seoTitle"
                  defaultValue={editing?.seo_title ?? ""}
                  className="ap-input"
                />
              </label>

              <label className="ap-field" htmlFor="tool-seo-description">
                <span className="ap-label">{copy.seoDescription}</span>
                <textarea
                  id="tool-seo-description"
                  name="seoDescription"
                  rows={2}
                  defaultValue={editing?.seo_description ?? ""}
                  className="ap-textarea"
                />
              </label>
            </div>

            {errorMessage ? (
              <p role="alert" className="ap-alert ap-alert--error">
                {errorMessage}
              </p>
            ) : null}
            {state.status === "success" ? (
              <p role="status" className="ap-alert ap-alert--success">
                {copy.saved}
              </p>
            ) : null}

            <div className="ap-form-actions">
              <SubmitButton label={copy.save} pendingLabel={copy.saving} />
              <button type="button" onClick={close} className="ap-btn ap-btn--ghost">
                {copy.cancel}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="ap-card ap-glass ap-card--flush">
        <div className="ap-toolbar px-4 py-4 sm:px-6">
          <div className="ap-toolbar-group">
            <label htmlFor="tool-category-filter" className="ap-hint font-semibold">
              {copy.filterLabel}
            </label>
            <select
              id="tool-category-filter"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="ap-select"
              style={{ width: "auto", minWidth: 180 }}
            >
              <option value="">{copy.allCategories}</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="ap-btn ap-btn--primary"
          >
            <Plus aria-hidden="true" />
            {copy.add}
          </button>
        </div>

        {visibleTools.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState message={copy.empty} />
          </div>
        ) : (
          <DataTable
            headers={[
              copy.name,
              copy.category,
              copy.status,
              copy.usage,
              copy.actions,
            ]}
          >
            {visibleTools.map((tool) => (
              <tr key={tool.id}>
                <td>
                  <span className="ap-table-primary block">{tool.title}</span>
                  <span className="ap-table-secondary block">{tool.slug}</span>
                </td>
                <td className="text-[var(--ap-muted)]">{tool.category}</td>
                <td>
                  <StatusPill status={tool.status} />
                </td>
                <td className="tabular-nums">
                  {tool.usage_count}
                </td>
                <td>
                  <div className="ap-table-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(tool);
                        setFormOpen(true);
                      }}
                      className="ap-icon-btn"
                      aria-label={`${copy.editTitle}: ${tool.title}`}
                    >
                      <Pencil aria-hidden="true" />
                    </button>
                    <form
                      action={async () => {
                        if (window.confirm(copy.deleteConfirm)) {
                          await deleteTool(tool.id);
                          router.refresh();
                        }
                      }}
                    >
                      <button
                        type="submit"
                        className="ap-icon-btn"
                        data-danger="true"
                        aria-label={`${copy.delete}: ${tool.title}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </section>
    </div>
  );
}
