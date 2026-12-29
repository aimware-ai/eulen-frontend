/** Whether this could be an email address, by the API's own rule (`eulen/billing/admin.py`, eulen-backend). */
export const isAddress = (text: string): boolean => /^[^@\s]+@[^@\s]+$/.test(text);
