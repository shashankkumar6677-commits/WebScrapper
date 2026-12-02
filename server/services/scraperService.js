const axios = require('axios');
const cheerio = require('cheerio');
const dns = require('dns').promises;
const net = require('net');

const MAX_LINKS = 100;
const MAX_IMAGES = 50;
const MAX_TEXT_PREVIEW = 1200;

function isPrivateIp(ip) {
  if (!net.isIP(ip)) return false;
  if (ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
    return true;
  }
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/**
 * Validate URL and block loopback/private network targets (basic SSRF guard).
 */
async function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    const err = new Error('Please provide a valid URL (including http:// or https://)');
    err.statusCode = 400;
    throw err;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('Only http:// and https:// URLs are supported');
    err.statusCode = 400;
    throw err;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local')) {
    const err = new Error('Scraping local or internal hostnames is not allowed');
    err.statusCode = 400;
    throw err;
  }

  if (isPrivateIp(hostname)) {
    const err = new Error('Scraping private IP addresses is not allowed');
    err.statusCode = 400;
    throw err;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (records.some((r) => isPrivateIp(r.address))) {
      const err = new Error('Target host resolves to a private IP address');
      err.statusCode = 400;
      throw err;
    }
  } catch (err) {
    if (err.statusCode) throw err;
    // Allow axios to report DNS/network errors cleanly if lookup fails
  }

  return parsed.toString();
}

function resolveUrl(base, relative) {
  if (!relative) return '';
  try {
    return new URL(relative, base).toString();
  } catch {
    return '';
  }
}

/**
 * Parse an HTML string into structured website metadata.
 */
function parseHtml(html, targetUrl, statusCode = 200) {
  const $ = cheerio.load(html);

  const title = $('title').first().text().trim() || '';
  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    '';

  const extractHeadings = (tag) =>
    $(tag)
      .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
      .get()
      .filter(Boolean)
      .slice(0, 30);

  const headings = {
    h1: extractHeadings('h1'),
    h2: extractHeadings('h2'),
    h3: extractHeadings('h3'),
  };

  const links = [];
  const seenLinks = new Set();
  $('a[href]').each((_, el) => {
    if (links.length >= MAX_LINKS) return false;
    const rawHref = $(el).attr('href')?.trim();
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
    const href = resolveUrl(targetUrl, rawHref);
    if (!href || seenLinks.has(href)) return;
    seenLinks.add(href);
    const text = $(el).text().replace(/\s+/g, ' ').trim().slice(0, 120);
    links.push({ text, href });
  });

  const images = [];
  const seenImages = new Set();
  $('img[src]').each((_, el) => {
    if (images.length >= MAX_IMAGES) return false;
    const rawSrc = $(el).attr('src')?.trim();
    const src = resolveUrl(targetUrl, rawSrc);
    if (!src || seenImages.has(src)) return;
    seenImages.add(src);
    const alt = ($(el).attr('alt') || '').trim().slice(0, 120);
    images.push({ src, alt });
  });

  $('script, style, noscript').remove();
  const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
  const textPreview = bodyText.slice(0, MAX_TEXT_PREVIEW);

  return {
    url: targetUrl,
    title,
    description,
    headings,
    links,
    images,
    textPreview,
    statusCode,
    scrapedAt: new Date(),
  };
}

/**
 * Fetch and scrape a public webpage.
 */
async function scrapeWebsite(rawUrl) {
  const targetUrl = await validateTargetUrl(rawUrl);

  const response = await axios.get(targetUrl, {
    timeout: 12000,
    maxRedirects: 5,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (compatible; WebScrapperMERN/1.0; +https://github.com)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    validateStatus: (status) => status >= 200 && status < 400,
  });

  const contentType = String(response.headers['content-type'] || '').toLowerCase();
  if (contentType && !contentType.includes('text/html') && !contentType.includes('xhtml')) {
    const err = new Error(`URL did not return HTML content (${contentType})`);
    err.statusCode = 400;
    throw err;
  }

  return parseHtml(String(response.data || ''), targetUrl, response.status);
}

module.exports = {
  scrapeWebsite,
  parseHtml,
  validateTargetUrl,
};

