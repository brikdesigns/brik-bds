import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ForwardRefExoticComponent,
  type ReactNode,
  type RefAttributes,
} from 'react';
import { Button, type ButtonVariant, type ButtonSize } from './Button';

/**
 * IconButton props — label is required for accessibility.
 *
 * @deprecated Prefer `<Button iconPurpose="..." label="..." />` directly. IconButton
 * is retained as a thin wrapper around the unified Button API for backward
 * compatibility and will be removed in a future major version.
 */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Visual style variant */
  variant?: ButtonVariant;
  /** Size of the button */
  size?: ButtonSize;
  /** The icon to render */
  icon: ReactNode;
  /** Accessible label — required, announced by screen readers */
  label: string;
  /** Loading state — shows spinner and disables interaction */
  loading?: boolean;
  /** Selected state — modifier on top of variant */
  selected?: boolean;
}

/**
 * IconButton — icon-only button with required accessible label.
 *
 * @deprecated Use `<Button iconPurpose="..." label="..." />` directly. The unified
 * Button API enforces the same `label`-required constraint via a discriminated
 * union and supports all the same variants/sizes. IconButton currently
 * delegates to `<Button>` and will be removed in a future major version.
 *
 * @summary Deprecated icon-only button wrapper — delegates to Button
 */
/**
 * `Button`'s public type no longer takes an icon node (#3623). IconButton is
 * itself deprecated, so rather than grow a purpose it forwards its node through
 * Button's runtime-only retired `icon` path, which renders it and warns once.
 */
const ButtonWithRetiredIcon = Button as unknown as ForwardRefExoticComponent<
  IconButtonProps & RefAttributes<HTMLButtonElement>
>;

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant, size, loading, selected, ...rest },
  ref,
) {
  return (
    <ButtonWithRetiredIcon
      ref={ref}
      icon={icon}
      label={label}
      variant={variant}
      size={size}
      loading={loading}
      selected={selected}
      {...rest}
    />
  );
});

IconButton.displayName = 'IconButton';

export default IconButton;
