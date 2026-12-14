/** A blank Terms of Use URL is omitted. A saved URL is the link target. */
export function termsHref(url: string | null | undefined): string | null {
  const value = (url ?? '').trim();
  return value === '' ? null : value;
}
