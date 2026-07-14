let pendingDownloadName: string | null = null;

function sanitizeDownloadName(name: string): string {
  return name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 64);
}

chrome.runtime.onInstalled.addListener(() => {
  console.info('[Leonardo Prompt Runner] Extension installed.');
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'SET_DOWNLOAD_NAME') {
    return false;
  }

  pendingDownloadName = typeof message.name === 'string' ? sanitizeDownloadName(message.name) : null;
  sendResponse({ ok: true });
  return true;
});

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  if (!pendingDownloadName) {
    return;
  }

  const parts = item.filename.split('.');
  const ext = parts.length > 1 ? parts.pop() ?? 'zip' : 'zip';
  const newName = `${pendingDownloadName}.${ext}`;
  pendingDownloadName = null;
  suggest({ filename: newName });
  return true;
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) {
    return;
  }

  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch (error) {
    console.error('[Leonardo Prompt Runner] Failed to open side panel.', error);
  }
});
