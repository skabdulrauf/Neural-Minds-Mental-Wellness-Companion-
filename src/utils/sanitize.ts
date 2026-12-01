// Preserve raw < and > so math expressions (e.g., x < 5) and code blocks are not corrupted.
// React JSX and react-markdown (without rehype-raw) automatically escape HTML safely at render time.
export function sanitizeHTML(str: string): string {
  return str;
}

export function validateMessage(
  msg: string,
  maxLength: number = 2000,
  hasImage: boolean = false
): { valid: boolean; error?: string } {
  if ((!msg || msg.trim().length === 0) && !hasImage) {
    return { valid: false, error: "It looks like you sent an empty message. What's on your mind?" };
  }
  if (msg && msg.length > maxLength) {
    return {
      valid: false,
      error: `That message is over the ${maxLength.toLocaleString()}-character limit (${msg.length.toLocaleString()} characters). Please shorten it slightly and try again.`,
    };
  }
  return { valid: true };
}
