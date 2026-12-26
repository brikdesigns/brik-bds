import { useEffect, useRef, type HTMLAttributes } from 'react';
import { Icon } from '../Icon';
import { Button } from '../Button';
import { ButtonGroup } from '../ButtonGroup';
import { Image } from '../Image';
import { Frame, type FrameRatio } from '../Frame';
import { File as FileIcon } from '../../icons';
import { bdsClass } from '../../utils';
import './FileCard.css';

/**
 * Preview render modes for `FileCard`. Image and SVG render `src`; icon
 * renders a generic file-type placeholder for non-renderable types (PDF, ZIP).
 */
export type FileCardPreview = 'image' | 'icon' | 'svg';

/**
 * Aspect-ratio slug applied to the preview thumbnail.
 *
 * Legacy alias of `FrameRatio` — the FileCard preview now renders through
 * `<Frame>`, which owns the ratio vocabulary. Prefer importing `FrameRatio`.
 */
export type FileCardAspectRatio = FrameRatio;

/**
 * `FileCard` component props.
 */
export interface FileCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** Render mode for the preview thumbnail. */
  preview: FileCardPreview;
  /** Source URL for the preview. Required for `preview="image"` and `preview="svg"`; ignored for `preview="icon"`. */
  src?: string;
  /** Aspect-ratio slug applied to the preview thumbnail (default `1-1`). A `FrameRatio` — backed by the `--aspect-*` token family. */
  aspectRatio?: FrameRatio;
  /** Filename label (required). */
  name: string;
  /** Optional metadata line — typically dimensions / size / mime info. */
  meta?: string;
  /** When set, the preview thumbnail becomes a link that opens the file in a new tab. */
  href?: string;
  /** Replace action handler. When omitted, the Replace button is not rendered. */
  onReplace?: () => void;
  /** Delete action handler. When omitted, the Delete button is not rendered. */
  onDelete?: () => void;
  /** Disable action buttons while preserving the visual. */
  disabled?: boolean;
  /** Accessible alt text for image / svg previews. Falls back to `name`. */
  previewAlt?: string;
}

/**
 * FileCard — populated state of a file upload.
 *
 * Renders one uploaded asset as a card surface: preview thumbnail, filename,
 * optional metadata line, optional open-in-new-tab link, and an action row
 * with optional Replace / Delete buttons. Designed to compose alongside
 * `FileUploader` (which owns the empty/dropzone state).
 *
 * Pair with `FileUploader` in the consumer:
 * - Empty slot → `<FileUploader …>`
 * - Single populated → `<FileCard …>`
 * - Multi → list of `FileCard`s + small `FileUploader` for "add more"
 *
 * The `aspectRatio` slug consumes the `--aspect-*` token family (BDS #486) so
 * CMS uploaders can encode the target image shape once — the same slug feeds
 * `<Frame ratio="…">` on the consumer side.
 *
 * @example
 * ```tsx
 * <FileCard
 *   preview="image"
 *   src="https://cdn.example/hero.jpg"
 *   aspectRatio="16-9"
 *   name="hero.jpg"
 *   meta="1600 × 900 • 248 KB"
 *   href="https://cdn.example/hero.jpg"
 *   onReplace={() => openFilePicker()}
 *   onDelete={() => clearImage()}
 * />
 * ```
 *
 * @summary Card surface for one uploaded asset — preview, filename, meta, actions.
 */
export function FileCard({
  preview,
  src,
  aspectRatio = '1-1',
  name,
  meta,
  href,
  onReplace,
  onDelete,
  disabled = false,
  previewAlt,
  className,
  ...props
}: FileCardProps) {
  const altText = previewAlt ?? name;
  const previewClassName = bdsClass(
    'bds-file-card__preview',
    `bds-file-card__preview--${preview}`,
  );

  // The preview is a <Frame anchor="height"> that owns the ratio and stretches to
  // the card's height (flush top and bottom; the card body sets that height).
  // Renderable previews (image / svg) put the BDS Image primitive inside it so
  // FileCard doesn't hand-roll an <img> — Image owns lazy loading and async
  // decode; FileCard.css fits it to the Frame. `icon` has no src, so it holds
  // the generic file placeholder instead.
  //
  // Flex can't derive a width from a height that is only fixed by stretching, so
  // the preview's height is set explicitly (px) from the body's natural height;
  // the Frame's aspect-ratio then yields the width in every engine.
  const cardRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    const body = bodyRef.current;
    if (!card || !body) return;
    const sync = () => card.style.setProperty('--bds-file-card-preview-height', `${body.getBoundingClientRect().height}px`);
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(sync);
    ro.observe(body);
    return () => ro.disconnect();
  }, []);

  const previewBox = (
    <Frame
      ratio={aspectRatio}
      anchor="height"
      fit="cover"
      className={previewClassName}
      aria-hidden={preview === 'icon' ? true : undefined}
    >
      {(preview === 'image' || preview === 'svg') && src ? (
        <Image src={src} alt={altText} />
      ) : (
        preview === 'icon' && (
          <span className="bds-file-card__preview-icon">
            <Icon icon={FileIcon} />
          </span>
        )
      )}
    </Frame>
  );

  return (
    <div
      className={bdsClass('bds-file-card', disabled ? 'bds-file-card--disabled' : undefined, className)}
      {...props}
    >
      <div className="bds-file-card__card" ref={cardRef}>
        {href ? (
          <a
            className="bds-file-card__preview-link"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${name} in new tab`}
          >
            {previewBox}
          </a>
        ) : (
          previewBox
        )}
        <div className="bds-file-card__body" ref={bodyRef}>
          <div className="bds-file-card__meta">
            <p className="bds-file-card__name">{name}</p>
            {meta && <p className="bds-file-card__metadata">{meta}</p>}
          </div>
          {href && (
            <Button
              className="bds-file-card__open"
              variant="secondary"
              size="sm"
              iconPurpose="open-external"
              label={`Open ${name} in new tab`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            />
          )}
        </div>
      </div>
      {(onReplace || onDelete) && (
        <ButtonGroup className="bds-file-card__actions">
          {onReplace && (
            <Button
              variant="secondary"
              size="sm"
              iconPurpose="upload"
              onClick={onReplace}
              disabled={disabled}
            >
              Replace
            </Button>
          )}
          {onDelete && (
            <Button
              variant="negative"
              size="sm"
              iconPurpose="delete"
              onClick={onDelete}
              disabled={disabled}
            >
              Delete
            </Button>
          )}
        </ButtonGroup>
      )}
    </div>
  );
}

export default FileCard;
