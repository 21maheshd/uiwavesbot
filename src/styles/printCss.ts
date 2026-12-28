/**
 * PDF export styles. They only apply while UIWaves is printing (body.uiwaves-printing),
 * so they never change how the host page prints on its own.
 */
export function printCss(): string {
  return `
      @page uiwaves-landscape { size: landscape; margin: 10mm; }
      .uiwaves-print-export-root { display: none; }
      @media print {
        body.uiwaves-printing { margin: 0 !important; padding: 0 !important; }
        body.uiwaves-printing > *:not(.uiwaves-print-export-root) { display: none !important; }
        body.uiwaves-printing .uiwaves-print-export-root {
          page: uiwaves-landscape;
          display: block !important;
          position: static !important;
          width: 100% !important;
          height: auto !important;
          overflow: visible !important;
          visibility: visible !important;
        }
        .uiwaves-print-export-table {
          display: table !important;
          width: 100% !important;
          min-width: 0 !important;
          max-width: none !important;
          table-layout: fixed !important;
          border-collapse: collapse !important;
        }
        .uiwaves-print-export-table th,
        .uiwaves-print-export-table td {
          white-space: normal !important;
          overflow-wrap: anywhere;
        }
        .uiwaves-print-export-table .uiwaves-column-resizer,
        .uiwaves-print-export-table .uiwaves-column-filter-row {
          display: none !important;
        }
      }
  `;
}
