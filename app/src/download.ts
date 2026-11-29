/**
 * Hands a text file to the browser as a download.
 *
 * Shared by the app's Save Backup and by the move dialog, which offers a backup
 * before anything is decided (plan batch 6.3).
 */
export const downloadFile = (
  contents: string,
  filename: string,
  type: string,
): void => {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/** The file name a backup is saved under, stamped with the time. */
export const backupFilename = (now: Date): string => {
  const stamp = now.toISOString().replace(/[:T]/g, "-").split(".")[0] ?? "";
  return `lesson-planner-backup-${stamp}.json`;
};
