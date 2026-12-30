"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import type { CreateWaitlistCampaignInput } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import Input from "@/common/components/Input";
import Modal from "@/common/components/Modal";
import {
  buildCampaignPreview,
  ensureCampaignIdempotencyKey,
  normalizeCampaignFormValues,
  resolveCampaignAttemptKeyAfterResult,
  validateCampaignForm,
  type CampaignFormErrors,
  type CampaignFormValues,
} from "../../campaignForm";

export type CreateCampaignSubmitResult = {
  success: boolean;
  error?: string;
  status?: number;
};

type CreateCampaignModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (
    input: CreateWaitlistCampaignInput,
    idempotencyKey: string,
  ) => Promise<CreateCampaignSubmitResult>;
};

const emptyValues: CampaignFormValues = {
  name: "",
  subject: "",
  body: "",
};

const fieldLabelClassName = "mb-1.5 block text-small font-medium text-foreground";
const fieldErrorClassName = "mt-1.5 text-caption text-admin-danger";

export default function CreateCampaignModal({
  open,
  onClose,
  onSubmit,
}: CreateCampaignModalProps) {
  const nameId = useId();
  const subjectId = useId();
  const bodyId = useId();
  const nameErrorId = useId();
  const subjectErrorId = useId();
  const bodyErrorId = useId();

  const [values, setValues] = useState<CampaignFormValues>(emptyValues);
  const [errors, setErrors] = useState<CampaignFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [attemptKey, setAttemptKey] = useState<string | null>(null);

  const resetAndClose = useCallback(() => {
    if (submitting) return;
    setValues(emptyValues);
    setErrors({});
    setSubmitError(null);
    setAttemptKey(null);
    onClose();
  }, [onClose, submitting]);

  const updateField = <K extends keyof CampaignFormValues>(
    field: K,
    value: CampaignFormValues[K],
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setAttemptKey(null);
    setSubmitError(null);
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateCampaignForm(values);
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.subject || nextErrors.body) {
      return;
    }

    const normalized = normalizeCampaignFormValues(values);
    setValues(normalized);
    const key = ensureCampaignIdempotencyKey(attemptKey);
    setAttemptKey(key);
    setSubmitting(true);
    setSubmitError(null);

    const result = await onSubmit(normalized, key);
    setSubmitting(false);
    setAttemptKey(resolveCampaignAttemptKeyAfterResult(key, result));

    if (!result.success) {
      setSubmitError(result.error ?? "Failed to create campaign.");
      return;
    }

    setValues(emptyValues);
    setErrors({});
    onClose();
  };

  const preview = buildCampaignPreview(values);
  const previewSubject = preview.subject || "Subject preview";
  const previewBody = preview.body || "Campaign body preview will appear here.";

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Create campaign draft"
      className="max-w-[720px]"
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor={nameId} className={fieldLabelClassName}>
            Campaign name
          </label>
          <Input
            id={nameId}
            name="name"
            value={values.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder="Launch announcement"
            error={Boolean(errors.name)}
            aria-describedby={errors.name ? nameErrorId : undefined}
            disabled={submitting}
            autoComplete="off"
            maxLength={120}
            required
          />
          {errors.name ? (
            <p id={nameErrorId} role="alert" className={fieldErrorClassName}>
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={subjectId} className={fieldLabelClassName}>
            Subject
          </label>
          <Input
            id={subjectId}
            name="subject"
            value={values.subject}
            onChange={(event) => updateField("subject", event.target.value)}
            placeholder="Doot launches January 13, 2027"
            error={Boolean(errors.subject)}
            aria-describedby={errors.subject ? subjectErrorId : undefined}
            disabled={submitting}
            autoComplete="off"
            maxLength={200}
            required
          />
          {errors.subject ? (
            <p id={subjectErrorId} role="alert" className={fieldErrorClassName}>
              {errors.subject}
            </p>
          ) : null}
          <p className="mt-1 text-caption text-muted-foreground">
            Plain text, single line. Control characters and line breaks are not allowed.
          </p>
        </div>

        <div>
          <label htmlFor={bodyId} className={fieldLabelClassName}>
            Body
          </label>
          <textarea
            id={bodyId}
            name="body"
            value={values.body}
            onChange={(event) => updateField("body", event.target.value)}
            rows={8}
            placeholder="Write the campaign announcement body in plain text…"
            aria-invalid={Boolean(errors.body) || undefined}
            aria-describedby={errors.body ? bodyErrorId : undefined}
            disabled={submitting}
            maxLength={5000}
            required
            className="w-full rounded-control border border-border bg-background px-4 py-3 text-body text-foreground placeholder:text-muted-foreground transition-colors hover:border-foreground/25 focus:border-foreground focus:outline-none focus:ring-1 focus:ring-foreground/10 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60 aria-[invalid=true]:border-foreground"
          />
          {errors.body ? (
            <p id={bodyErrorId} role="alert" className={fieldErrorClassName}>
              {errors.body}
            </p>
          ) : null}
          <p className="mt-1 text-caption text-muted-foreground">
            Stored as plain text. The backend renders HTML with escaping.
          </p>
        </div>

        <section
          aria-labelledby={`${subjectId}-preview-heading`}
          className="rounded-lg border border-border bg-surface/40 p-4"
        >
          <p
            id={`${subjectId}-preview-heading`}
            className="text-caption font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Plain-text preview
          </p>
          <h3 className="mt-2 break-words text-body font-semibold text-foreground">
            {previewSubject}
          </h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-small leading-relaxed text-muted-foreground">
            {previewBody}
          </p>
        </section>

        <p className="rounded-control border border-border bg-surface/50 px-4 py-3 text-small text-muted-foreground">
          Creating a campaign stores a{" "}
          <strong className="text-foreground">draft only</strong>. No email is sent
          until you review the campaign and explicitly start it.
        </p>

        {submitError ? (
          <div
            role="alert"
            className="rounded-control border border-admin-danger/30 bg-red-50 px-4 py-3 text-small text-admin-danger"
          >
            {submitError}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={resetAndClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting} aria-busy={submitting}>
            {submitting ? "Creating draft…" : "Create campaign draft"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
