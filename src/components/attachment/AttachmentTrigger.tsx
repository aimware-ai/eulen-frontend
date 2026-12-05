import { Paperclip } from "lucide-react";
import { type ChangeEvent, useRef } from "react";
import { useIntl } from "react-intl";
import { type ButtonSize, type ButtonVariant, IconButton } from "../button";

export interface AttachmentTriggerProps {
  /** The files the student chose. Called once per choice, never with an empty list. */
  onFiles: (files: File[]) => void;
  /**
   * The types the picker offers, as the file input's `accept` ("application/pdf,.docx"). Build it from
   * `GET /v1/capabilities/attachments`, so the picker never offers what cannot be read.
   */
  accept?: string | undefined;
  /** Default `true`. */
  multiple?: boolean | undefined;
  disabled?: boolean | undefined;
  /** The button's name. Default "Attach files". */
  label?: string | undefined;
  /** Default `ghost`. */
  variant?: ButtonVariant | undefined;
  /** Default `md`. */
  size?: ButtonSize | undefined;
}

/**
 * The button that opens the device's file picker. The picker is the browser's own (a hidden native
 * file input), so it works with every input method and assistive technology; the button is what the
 * student sees, names and reaches.
 */
export function AttachmentTrigger({
  onFiles,
  accept,
  multiple = true,
  disabled = false,
  label,
  variant = "ghost",
  size = "md",
}: AttachmentTriggerProps) {
  const intl = useIntl();
  const input = useRef<HTMLInputElement>(null);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.currentTarget.files ?? [])];
    // Cleared, so choosing the same file again (after removing it) is a change.
    event.currentTarget.value = "";
    if (files.length > 0) onFiles(files);
  };

  return (
    <>
      <IconButton
        variant={variant}
        size={size}
        disabled={disabled}
        label={label ?? intl.formatMessage({ id: "composer.attach" })}
        className="eulen-attachment-trigger"
        onClick={() => input.current?.click()}
      >
        <Paperclip strokeWidth={2} />
      </IconButton>
      <input
        ref={input}
        type="file"
        className="eulen-attachment-input"
        tabIndex={-1}
        aria-hidden="true"
        {...(accept === undefined ? {} : { accept })}
        multiple={multiple}
        disabled={disabled}
        onChange={onChange}
      />
    </>
  );
}
