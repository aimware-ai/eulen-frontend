/**
 * Saves bytes the page already holds as a file, under `name`, through the browser's own download. The
 * bytes were fetched with the bearer token (`ApiClient.requestBytes`), so no address that carries a
 * credential is ever opened; the object URL lives only until the browser has taken the bytes.
 */
export function saveBlob(blob: Blob, name: string): void {
  const address = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = address;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // After the browser has taken the bytes.
  setTimeout(() => URL.revokeObjectURL(address), 0);
}
