// Where the news comes from. Only websites that offer a feed or allow programs to read the page with the titles (robots.txt).
import { Found, readFeed, readKrka, readLider, readNlb } from '../helpers/feeds';

export interface NewsSource {
    id: string;
    name: string;
    language: 'sl' | 'hr' | 'en';
    /** The exchange of its country, so that SHOW_ONLY hides the media of the other one. Null is shown everywhere. */
    mic: 'XLJU' | 'XZAG' | null;
    read: () => Promise<Found[]>;
    /** Articles that are about business, by address. Without it, all are. */
    business?: RegExp;
    /** Never read, such as sports, where companies are only sponsors, and adverts that look like articles */
    skip?: RegExp;
    /** The website of a company: everything on it is about this stock */
    symbol?: string;
}

export const SOURCES: NewsSource[] = [
    { id: 'forbes-si', name: 'Forbes Slovenija', language: 'sl', mic: 'XLJU', read: () => readFeed('https://forbes.n1info.si/feed/'), skip: /\/(dobro-zivljenje|lestvice)\// },
    { id: 'delo', name: 'Delo', language: 'sl', mic: 'XLJU', read: () => readFeed('https://www.delo.si/rss'), business: /\/gospodarstvo\//, skip: /\/(sport|magazin|delov-poslovni-center|kultura|mnenja)\// },
    { id: 'n1-si', name: 'N1', language: 'sl', mic: 'XLJU', read: () => readFeed('https://n1info.si/feed/'), business: /\/gospodarstvo\//, skip: /\/(sport[a-z-]*|magazin|oglas|zdravje|kultura|mnenja)\// },
    { id: 'siol', name: 'Siol.net', language: 'sl', mic: 'XLJU', read: () => readFeed('https://siol.net/feeds/latest'), business: /\/novice\/(posel-danes|financni-nasveti)\//, skip: /\/(sportal|trendi|avtomoto|mnenja)\// },
    { id: 'lider', name: 'Lider', language: 'hr', mic: 'XZAG', read: readLider },
    { id: 'tportal', name: 'tportal', language: 'hr', mic: 'XZAG', read: () => readFeed('https://www.tportal.hr/rss'), business: /\/biznis\//, skip: /\/(sport|lifestyle|showtime|kultura|autozona)\// },
    { id: 'bbc', name: 'BBC Business', language: 'en', mic: null, read: () => readFeed('https://feeds.bbci.co.uk/news/business/rss.xml') },
    { id: 'ecb', name: 'European Central Bank', language: 'en', mic: null, read: () => readFeed('https://www.ecb.europa.eu/rss/press.xml') },
    { id: 'krka', name: 'Krka', language: 'en', mic: 'XLJU', read: readKrka, symbol: 'KRKG' },
    { id: 'nlb', name: 'NLB', language: 'en', mic: 'XLJU', read: readNlb, symbol: 'NLBR' },
];
