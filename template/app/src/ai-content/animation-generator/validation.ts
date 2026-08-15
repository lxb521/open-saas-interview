import { type ValidationResult } from '../shared/types';
import { LIMITS } from '../shared/constants';

// ============================================================================
// HTML Animation Validation
// Security checks for AI-generated HTML content rendered in sandboxed iframes
// ============================================================================

/**
 * Get the byte size of a string in UTF-8 encoding
 */
export function getHtmlByteSize(html: string): number {
  return new TextEncoder().encode(html).byteLength;
}

/**
 * Format a byte count to a human-readable string
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  return `${(bytes / 1024).toFixed(1)}KB`;
}

/**
 * Dangerous HTML patterns that could lead to XSS, data theft, or other attacks
 * Each entry pairs a regex with a human-readable issue description.
 */
const DANGEROUS_PATTERNS: { pattern: RegExp; issue: string }[] = [
  // --- Data theft: cookie / localStorage / sessionStorage exfiltration ---
  {
    pattern: /document\.cookie/i,
    issue: 'Access to document.cookie is not allowed',
  },
  {
    pattern: /localStorage\s*\./i,
    issue: 'Access to localStorage is not allowed',
  },
  {
    pattern: /sessionStorage\s*\./i,
    issue: 'Access to sessionStorage is not allowed',
  },

  // --- Dynamic code execution ---
  {
    pattern: /\beval\s*\(/i,
    issue: 'eval() is not allowed',
  },
  {
    pattern: /\bFunction\s*\(/i,
    issue: 'Function constructor is not allowed',
  },
  {
    pattern: /\bsetTimeout\s*\(\s*['"`]/i,
    issue: 'setTimeout with string argument is not allowed',
  },
  {
    pattern: /\bsetInterval\s*\(\s*['"`]/i,
    issue: 'setInterval with string argument is not allowed',
  },

  // --- Network requests (prevents data exfiltration) ---
  {
    pattern: /\bfetch\s*\(/i,
    issue: 'fetch() calls are not allowed',
  },
  {
    pattern: /\bXMLHttpRequest\b/i,
    issue: 'XMLHttpRequest is not allowed',
  },
  {
    pattern: /\bnavigator\.sendBeacon\s*\(/i,
    issue: 'navigator.sendBeacon is not allowed',
  },

  // --- Page hijacking / navigation ---
  {
    pattern: /window\.location\s*[.=]/i,
    issue: 'window.location manipulation is not allowed',
  },
  {
    pattern: /document\.location\s*[.=]/i,
    issue: 'document.location manipulation is not allowed',
  },
  {
    pattern: /window\.open\s*\(/i,
    issue: 'window.open() is not allowed',
  },

  // --- DOM injection vectors ---
  {
    pattern: /\.innerHTML\s*=/i,
    issue: 'innerHTML assignment is not allowed',
  },
  {
    pattern: /\.outerHTML\s*=/i,
    issue: 'outerHTML assignment is not allowed',
  },
  {
    pattern: /document\.write\s*\(/i,
    issue: 'document.write() is not allowed',
  },

  // --- Dangerous HTML elements ---
  {
    pattern: /<iframe/i,
    issue: '<iframe> tags are not allowed',
  },
  {
    pattern: /<object/i,
    issue: '<object> tags are not allowed',
  },
  {
    pattern: /<embed/i,
    issue: '<embed> tags are not allowed',
  },
  {
    pattern: /<form[^>]*action\s*=/i,
    issue: '<form> tags with action attributes are not allowed',
  },

  // --- Inline event handlers (XSS vectors) ---
  {
    pattern: /\bon(click|error|load|mouseover|mouseout|focus|blur|submit|change|input|keydown|keyup|keypress|dblclick|contextmenu|drag|drop|resize|scroll|unload)\s*=\s*['"`]/i,
    issue: 'Inline event handlers are not allowed',
  },

  // --- Protocol-based XSS ---
  {
    pattern: /javascript\s*:/i,
    issue: 'javascript: protocol URLs are not allowed',
  },
  {
    pattern: /data\s*:\s*text\/html/i,
    issue: 'data: URIs with HTML content are not allowed',
  },
  {
    pattern: /vbscript\s*:/i,
    issue: 'vbscript: protocol URLs are not allowed',
  },

  // --- External resources (prevent tracking / data leaks) ---
  {
    pattern: /<link[^>]*href\s*=\s*['"`]https?:/i,
    issue: 'External <link> resources are not allowed',
  },
  {
    pattern: /<img[^>]*src\s*=\s*['"`]https?:/i,
    issue: 'External <img> resources are not allowed',
  },
  {
    pattern: /<script[^>]*src\s*=\s*['"`]https?:/i,
    issue: 'External <script> resources are not allowed',
  },
  {
    pattern: /@import\s+['"`]https?:/i,
    issue: 'External @import CSS rules are not allowed',
  },
];

/**
 * Validate generated HTML code for security and size constraints
 *
 * Checks performed:
 * 1. HTML byte-size does not exceed MAX_HTML_SIZE (50KB)
 * 2. HTML is not trivially short (< 20 characters)
 * 3. No data-theft patterns (cookies, localStorage, sessionStorage)
 * 4. No dynamic code execution (eval, Function, string-timer constructors)
 * 5. No network requests (fetch, XMLHttpRequest, sendBeacon)
 * 6. No page hijacking (window.location, document.location, window.open)
 * 7. No DOM injection (innerHTML, outerHTML, document.write)
 * 8. No dangerous elements (iframe, object, embed, form with action)
 * 9. No inline event handlers
 * 10. No protocol-based XSS (javascript:, data:text/html, vbscript:)
 * 11. No external resources (link, img, script, @import)
 * 12. Contains proper HTML structure (DOCTYPE or <html>)
 */
export function validateHtmlCode(htmlCode: string): ValidationResult {
  const issues: string[] = [];

  // Check 1: Size limit
  const byteSize = getHtmlByteSize(htmlCode);
  if (byteSize > LIMITS.MAX_HTML_SIZE) {
    issues.push(
      `HTML size (${formatFileSize(byteSize)}) exceeds maximum allowed size (${formatFileSize(LIMITS.MAX_HTML_SIZE)})`
    );
  }

  // Check 2: Empty or trivially small content
  if (htmlCode.trim().length < 20) {
    issues.push('Generated HTML is too short to be a valid animation');
  }

  // Check 3: Dangerous patterns
  for (const { pattern, issue } of DANGEROUS_PATTERNS) {
    if (pattern.test(htmlCode)) {
      issues.push(issue);
    }
  }

  // Check 4: Basic HTML structure
  const hasHtmlStructure =
    /<!DOCTYPE\s+html/i.test(htmlCode) ||
    /<html[\s>]/i.test(htmlCode);

  if (!hasHtmlStructure) {
    issues.push('HTML should contain a proper DOCTYPE or <html> tag');
  }

  return {
    safe: issues.length === 0,
    issues,
  };
}
