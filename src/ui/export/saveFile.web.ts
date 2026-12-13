/** Downloads a text file in the browser. */
export async function saveTextFile(name: string, mimeType: string, text: string): Promise<void> {
  // A byte-order mark helps spreadsheets read Bangla text in a CSV file as UTF-8.
  const body = mimeType === 'text/csv' ? `﻿${text}` : text;
  const url = URL.createObjectURL(new Blob([body], { type: `${mimeType};charset=utf-8` }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
