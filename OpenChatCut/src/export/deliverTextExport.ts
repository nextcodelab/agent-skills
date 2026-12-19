export async function deliverTextExport(name: string, text: string, mimeType: string): Promise<{savedPath: string | null; sizeBytes: number}> {
  const response = await fetch('/export/text', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'x-editor-local': '1'},
    body: JSON.stringify({name, text}),
  });
  const result = await response.json() as {savedPath?: string | null; error?: string};
  if (!response.ok) throw new Error(result.error ?? 'Could not save export.');
  const blob = new Blob([text], {type: mimeType});
  if (!result.savedPath) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return {savedPath: result.savedPath ?? null, sizeBytes: blob.size};
}
