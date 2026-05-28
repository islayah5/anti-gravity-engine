import {
  forwardRef,
  Children,
  isValidElement,
  cloneElement,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type ReactElement,
} from "react";

export interface BentoGridProps extends HTMLAttributes<HTMLDivElement> {
  /** Grid children — each can receive `data-span-col` / `data-span-row` */
  children?: ReactNode;
  /** Gap between grid cells @default "var(--space-md, 13px)" */
  gap?: string;
  /** Number of columns on desktop @default 4 */
  columns?: number;
}

export interface BentoItemProps extends HTMLAttributes<HTMLDivElement> {
  /** Content of the bento item */
  children?: ReactNode;
  /** Column span (1–4) @default 1 */
  spanCol?: 1 | 2 | 3 | 4;
  /** Row span (1–2) @default 1 */
  spanRow?: 1 | 2;
}

/**
 * `<BentoItem>` — A single cell inside the `<BentoGrid>`.
 *
 * Use `spanCol` and `spanRow` to control the cell's grid area.
 */
export const BentoItem = forwardRef<HTMLDivElement, BentoItemProps>(
  ({ children, spanCol = 1, spanRow = 1, className, style, ...rest }, ref) => {
    const itemStyle: CSSProperties = {
      gridColumn: `span ${spanCol}`,
      gridRow: `span ${spanRow}`,
      ...style,
    };

    const classes = ["ag-bento-item", className].filter(Boolean).join(" ");

    return (
      <div ref={ref} className={classes} style={itemStyle} {...rest}>
        {children}
      </div>
    );
  },
);

BentoItem.displayName = "BentoItem";

/**
 * `<BentoGrid>` — CSS Grid container (4 cols desktop → 2 cols mobile).
 *
 * Children can use `<BentoItem spanCol={2} spanRow={2}>` to define
 * multi-cell regions. Cells have `border-radius: 24px` and `overflow: hidden`.
 */
export const BentoGrid = forwardRef<HTMLDivElement, BentoGridProps>(
  ({ children, gap = "var(--space-md, 13px)", columns = 4, className, style, ...rest }, ref) => {
    const gridStyle: CSSProperties = {
      "--bento-gap": gap,
      "--bento-columns": columns,
      ...style,
    } as CSSProperties;

    const classes = ["ag-bento-grid", className].filter(Boolean).join(" ");

    return (
      <div ref={ref} className={classes} style={gridStyle} {...rest}>
        {children}
      </div>
    );
  },
);

BentoGrid.displayName = "BentoGrid";

/*  ━━━━ Embedded Styles ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const bentoGridCSS = /* css */ `
.ag-bento-grid {
  display: grid;
  grid-template-columns: repeat(var(--bento-columns, 4), 1fr);
  gap: var(--bento-gap, 13px);
  width: 100%;
}

/* 2 columns on mobile / narrow viewports */
@media (max-width: 768px) {
  .ag-bento-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* Single column on very small screens */
@media (max-width: 480px) {
  .ag-bento-grid {
    grid-template-columns: 1fr;
  }
}

.ag-bento-item {
  border-radius: 24px;
  overflow: hidden;
  background: var(--surface-card, var(--surface-low));
  min-height: 0;
  position: relative;
}
`;
