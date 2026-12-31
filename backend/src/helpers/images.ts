export interface Image { data: Buffer; type: string }

/** Recognizes an image by its content: websites often answer with an HTML page instead of a missing image */
export const toImage = (data: Buffer): Image | null => {
    const starts = (hex: string) => data.subarray(0, hex.length / 2).toString('hex') === hex;
    if (starts('89504e470d0a1a0a')) return { data, type: 'image/png' };
    if (starts('ffd8ff')) return { data, type: 'image/jpeg' };
    if (starts('47494638')) return { data, type: 'image/gif' };
    if (starts('00000100')) return { data, type: 'image/x-icon' };
    if (starts('52494646') && data.toString('latin1', 8, 12) === 'WEBP') return { data, type: 'image/webp' };
    if (/^\uFEFF?\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(data.toString('utf8', 0, 2000))) {
        return { data, type: 'image/svg+xml' };
    }
    return null;
};

/** Width in pixels where it is easy to read; other types are assumed to be big enough */
export const imageWidth = ({ data, type }: Image): number => {
    if (type === 'image/png' && data.length >= 20) return data.readUInt32BE(16);
    if (type === 'image/x-icon' && data.length >= 6) {
        const count = Math.min(data.readUInt16LE(4), Math.floor((data.length - 6) / 16));
        return Math.max(0, ...Array.from({ length: count }, (_, i) => data[6 + i * 16] || 256));
    }
    return Infinity;
};

const attribute = (tag: string, name: string) => {
    const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
    return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').replace(/&amp;/g, '&').trim();
};

/** Addresses of a website's icons, best first */
export const iconLinks = (html: string, pageUrl: string): string[] => {
    const icons = (html.match(/<link\s[^>]*>/gi) ?? []).flatMap(tag => {
        const rel = attribute(tag, 'rel').toLowerCase().split(/\s+/);
        const href = attribute(tag, 'href');
        const isTouch = rel.some(r => r.startsWith('apple-touch-icon'));
        if (!href || href.startsWith('data:') || !(isTouch || rel.includes('icon'))) return [];
        const isSvg = /\.svg(\?|$)/i.test(href) || attribute(tag, 'type') === 'image/svg+xml';
        const size = parseInt(attribute(tag, 'sizes')) || (isTouch ? 180 : isSvg ? 150 : 16);
        return URL.canParse(href, pageUrl) ? [{ url: new URL(href, pageUrl).href, size }] : [];
    });
    icons.sort((a, b) => b.size - a.size);
    const usual = ['/apple-touch-icon.png', '/favicon.ico'].map(path => new URL(path, pageUrl).href);
    return [...new Set([...icons.map(i => i.url).slice(0, 3), ...usual])];
};
