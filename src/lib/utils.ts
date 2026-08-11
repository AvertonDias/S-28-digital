import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formata um número para o padrão brasileiro (ex: 1.000)
 */
export function formatNumber(val: any): string {
  if (val === null || val === undefined || val === '') return '';
  const num = Number(val);
  if (isNaN(num)) return String(val);
  return num.toLocaleString('pt-BR');
}

/**
 * Clean unsupported oklab / oklch / color-mix color values from cloned DOM for html2canvas
 */
export function cleanOklabForHtml2Canvas(clonedDoc: Document) {
  try {
    const styleElements = clonedDoc.querySelectorAll('style');
    styleElements.forEach((styleEl) => {
      if (styleEl.textContent) {
        styleEl.textContent = styleEl.textContent
          .replace(/oklab\([^;}]*\)/gi, '#000000')
          .replace(/oklch\([^;}]*\)/gi, '#000000')
          .replace(/color-mix\([^;}]*\)/gi, '#000000');
      }
    });

    const elements = clonedDoc.querySelectorAll('*');
    elements.forEach((el) => {
      const htmlEl = el as HTMLElement;
      const styleAttr = htmlEl.getAttribute('style');
      if (styleAttr && /oklab|oklch|color-mix/i.test(styleAttr)) {
        htmlEl.setAttribute(
          'style',
          styleAttr
            .replace(/oklab\([^;}]*\)/gi, '#000000')
            .replace(/oklch\([^;}]*\)/gi, '#000000')
            .replace(/color-mix\([^;}]*\)/gi, '#000000')
        );
      }
    });
  } catch (err) {
    console.warn('Error sanitizing oklab colors for html2canvas', err);
  }
}
