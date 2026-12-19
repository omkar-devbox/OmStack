"use client";

// External imports
import React from "react";

// Internal imports
import { useControlTheme } from "../styles/themeManager";
import { resolveColSpanStyle } from "../fields/FieldWrapper";
import { cn } from "../utils/helpers";

// Types
export interface FormLayoutProps extends React.HTMLAttributes<HTMLDivElement> {
  columns?: 1 | 2 | 3 | 4;
  gap?: "none" | "sm" | "md" | "lg";
  layout?: "vertical" | "horizontal" | "inline";
  unstyled?: boolean;
}

export interface FormSectionProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  extra?: React.ReactNode;
  divider?: boolean;
  unstyled?: boolean;
}

export interface FormItemProps extends React.HTMLAttributes<HTMLDivElement> {
  colSpan?: 1 | 2 | 3 | 4 | "full";
}

export interface FormActionsProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: "left" | "center" | "right" | "between";
  sticky?: boolean;
  unstyled?: boolean;
}

// Constants
const GAP_MAP: Record<NonNullable<FormLayoutProps["gap"]>, string> = {
  none: "0px",
  sm: "0.75rem",
  md: "1rem",
  lg: "1.5rem",
};

// Component
/**
 * Responsive grid/inline layout container that exposes column count and gap via CSS variables.
 */
const FormLayout: React.FC<FormLayoutProps> = ({
  children,
  columns = 2,
  gap = "md",
  layout = "vertical",
  unstyled = false,
  className,
  style,
  ...rest
}) => {
  // Derived values
  const themeProps = useControlTheme(unstyled);
  const layoutClass = layout === "inline" ? "sf-layout--inline" : "sf-layout";
  const cssVars = {
    ...themeProps.style,
    "--sf-cols": String(columns),
    "--sf-gap": GAP_MAP[gap],
    ...style,
  } as React.CSSProperties;

  // Render
  return (
    <div
      {...themeProps}
      style={cssVars}
      className={cn(!unstyled && layoutClass, className)}
      {...rest}
    >
      {children}
    </div>
  );
};

/**
 * Groups related form fields under an optional header with icon, title, badge, description, and actions.
 */
const FormSection: React.FC<FormSectionProps> = ({
  title,
  description,
  icon,
  badge,
  extra,
  divider = false,
  unstyled = false,
  children,
  className,
  ...rest
}) => {
  const themeProps = useControlTheme(unstyled);
  const hasHeader = Boolean(title || description || icon || badge || extra);

  return (
    <section
      {...themeProps}
      className={cn(
        !unstyled && "sf-section",
        !unstyled && divider && "sf-section--divider",
        className,
      )}
      {...rest}
      style={{ ...themeProps.style, ...rest.style }}
    >
      {hasHeader && (
        <div className={!unstyled ? "sf-section-header" : undefined}>
          <div className={!unstyled ? "sf-section-header-main" : undefined}>
            {icon && (
              <div className={!unstyled ? "sf-section-icon" : undefined}>
                {icon}
              </div>
            )}
            <div>
              {(title || badge) && (
                <div className={!unstyled ? "sf-section-title-row" : undefined}>
                  {title && (
                    <h3 className={!unstyled ? "sf-section-title" : undefined}>
                      {title}
                    </h3>
                  )}
                  {badge}
                </div>
              )}
              {description && (
                <p className={!unstyled ? "sf-section-desc" : undefined}>
                  {description}
                </p>
              )}
            </div>
          </div>
          {extra && <div>{extra}</div>}
        </div>
      )}
      <div>{children}</div>
    </section>
  );
};

/**
 * Semantic alias for `FormLayout` used to group a horizontal row of fields.
 */
const FormRow: React.FC<FormLayoutProps> = (props) => (
  <FormLayout {...props} />
);

/**
 * Grid cell wrapper that applies `grid-column` spanning for an individual field inside `FormLayout`.
 */
const FormItem: React.FC<FormItemProps> = ({
  colSpan,
  style,
  className,
  children,
  ...rest
}) => {
  // Derived values
  const spanStyle = resolveColSpanStyle(colSpan);

  // Render
  return (
    <div style={{ ...spanStyle, ...style }} className={className} {...rest}>
      {children}
    </div>
  );
};

/**
 * Footer container for form submit/cancel/navigation buttons with alignment and sticky positioning options.
 */
const FormActions: React.FC<FormActionsProps> = ({
  align = "right",
  sticky = false,
  unstyled = false,
  className,
  children,
  ...rest
}) => {
  const themeProps = useControlTheme(unstyled);
  return (
    <div
      {...themeProps}
      className={cn(
        !unstyled && "sf-actions",
        !unstyled && `sf-actions--${align}`,
        !unstyled && sticky && "sf-actions--sticky",
        className,
      )}
      {...rest}
      style={{ ...themeProps.style, ...rest.style }}
    >
      {children}
    </div>
  );
};

// Export
export { FormLayout, FormSection, FormRow, FormItem, FormActions };
