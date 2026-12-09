import type { ReactNode } from 'react';
import { Drawer, IconButton, Text, useMediaQuery } from '@var-ui/react';
import { sheet } from './admin.styles';

export const WIDE_QUERY = '(width >= 64rem)';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Secondary line under the title, e.g. a photo's file name. */
  subtitle?: string;
  children: ReactNode;
}

/** A bottom sheet on phones (thumb-reachable), a side panel on desktop. */
export function Sheet({ open, onOpenChange, title, subtitle, children }: SheetProps) {
  const wide = useMediaQuery(WIDE_QUERY);
  return (
    <Drawer open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Drawer.Popup placement={wide ? 'end' : 'bottom'} className={sheet.popup}>
        <Drawer.Header>
          <div className={sheet.heading}>
            <Drawer.Title className={sheet.title}>{title}</Drawer.Title>
            {subtitle && (
              <Text size="sm" tone="secondary" className={sheet.title}>
                {subtitle}
              </Text>
            )}
          </div>
          {/* A full-size IconButton instead of the default 22px glyph, for a 44px touch target. */}
          <Drawer.Close>
            <IconButton icon="close" appearance="ghost" aria-label="Close" />
          </Drawer.Close>
        </Drawer.Header>
        <Drawer.Body>
          <div className={sheet.body}>{children}</div>
        </Drawer.Body>
      </Drawer.Popup>
    </Drawer>
  );
}
