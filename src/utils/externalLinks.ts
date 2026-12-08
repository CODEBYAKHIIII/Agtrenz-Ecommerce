export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openExternalLinkHandler(url: string) {
  return (event: React.MouseEvent) => {
    event.preventDefault();
    void openExternalUrl(url);
  };
}
