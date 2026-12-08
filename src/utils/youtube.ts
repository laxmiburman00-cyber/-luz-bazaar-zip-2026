/**
 * Utility to parse, extract, and format YouTube Embed URLs cleanly.
 * Guarantees proper VIDEO_ID extraction and converts YouTube URLs to embed URLs.
 */

export function extractYouTubeVideoId(input: string | null | undefined): string | null {
  if (!input) return null;
  const str = input.trim();
  if (!str) return null;

  // Direct 11-character video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
    return str;
  }

  // Regexes for various YouTube URL forms:
  // - https://www.youtube.com/watch?v=VIDEO_ID
  // - https://m.youtube.com/watch?v=VIDEO_ID
  // - https://youtu.be/VIDEO_ID
  // - https://www.youtube.com/embed/VIDEO_ID
  // - https://www.youtube.com/v/VIDEO_ID
  // - https://www.youtube.com/shorts/VIDEO_ID
  // - https://www.youtube-nocookie.com/embed/VIDEO_ID
  const patterns = [
    /(?:v=|\/embed\/|\/nocookie\/embed\/|\/shorts\/|\/v\/|youtu\.be\/|\/e\/)([a-zA-Z0-9_-]{11})/,
    /^https?:\/\/(?:www\.|m\.)?youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
    /^https?:\/\/youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = str.match(pattern);
    if (match && match[1] && match[1].length === 11) {
      return match[1];
    }
  }

  return null;
}

export function extractSearchQueryFromUrl(urlStr: string): string | null {
  try {
    if (urlStr.includes('search_query=')) {
      const match = urlStr.match(/search_query=([^&]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    }
  } catch (e) {
    // fallback
  }
  return null;
}

export async function resolveVideoIdFromQuery(queryOrUrl: string): Promise<string | null> {
  const directId = extractYouTubeVideoId(queryOrUrl);
  if (directId) return directId;

  const searchQuery = extractSearchQueryFromUrl(queryOrUrl) || queryOrUrl;
  if (!searchQuery) return null;

  try {
    const res = await fetch(`/api/music/youtube-video?q=${encodeURIComponent(searchQuery)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.videoId && data.videoId.length === 11) {
        return data.videoId;
      }
    }
  } catch (err) {
    console.warn('Failed to resolve video ID from query:', err);
  }

  return null;
}

/**
 * Convert any YouTube URL or raw video ID into a valid embed URL:
 * https://www.youtube.com/embed/VIDEO_ID?autoplay=1&rel=0&modestbranding=1
 */
export function getYouTubeEmbedUrl(
  input: string | null | undefined,
  options?: { nocookie?: boolean; autoplay?: boolean; rel?: number; modestbranding?: number }
): string | null {
  const videoId = extractYouTubeVideoId(input);
  if (!videoId) return null;

  const baseHost = options?.nocookie ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
  const autoplay = options?.autoplay !== false ? '1' : '0';
  const rel = options?.rel !== undefined ? options.rel : '0';
  const modestbranding = options?.modestbranding !== undefined ? options.modestbranding : '1';

  return `${baseHost}/embed/${videoId}?autoplay=${autoplay}&rel=${rel}&modestbranding=${modestbranding}&controls=1&enablejsapi=1`;
}
