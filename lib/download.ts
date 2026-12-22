// Starts a browser file download for a Blob. Shared by the CSV and calendar
// exports so they handle the object URL the same way.

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // some browsers start the download async, so revoking right away can break it
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
