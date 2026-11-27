/**
 * JSON-LD builders for the schema.org markup in <Seo>.
 *
 * These are what let Google show an article's date and image in the results,
 * and render a breadcrumb trail under a URL instead of the raw path. Plain
 * objects here, serialised by the Seo component, so the shape stays testable
 * and no JSX escaping is involved.
 *
 * On authorship: posts deliberately carry no byline, so the organisation is
 * the author. Article rich results require an `author`, and naming the lab is
 * both accurate and consistent with how the posts sign their own quotes.
 */

import LEGAL from '../data/legal.json';

const COMPANY = LEGAL.company;
const SITE = 'https://big-matrix.com';
const BRAND = 'Big-Matrix Solutions';
const LOGO = `${SITE}/assets/images/big_matrix_cube.png`;

/** `#org` is a stable node id, so every other block can reference the same
 *  organisation instead of restating it. */
export const ORG_ID = `${SITE}/#org`;

const absolute = (url) => {
    if (!url) return undefined;
    return /^https?:\/\//i.test(url) ? url : `${SITE}${url.startsWith('/') ? '' : '/'}${url}`;
};

/**
 * ISO date, or undefined when the source value will not parse.
 *
 * Deliberately date-only. Posts are scheduled by day, not by time, and a full
 * timestamp would be built from local midnight — which converts to the
 * *previous* day in UTC for anywhere east of Greenwich, so "Oct 06" would be
 * published to Google as Oct 05. schema.org accepts a bare date.
 */
const isoDate = (value) => {
    const at = Date.parse(value);
    if (Number.isNaN(at)) return undefined;
    const d = new Date(at);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Drops undefined values so they never reach the serialised output. */
const compact = (obj) =>
    Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null));

export const organisation = () => ({
    '@type': 'Organization',
    '@id': ORG_ID,
    name: BRAND,
    legalName: COMPANY.legalName,
    url: SITE,
    logo: LOGO,
    description:
        'Software company in Dhaka, Bangladesh, building AI diagnostics, hospital systems, SaaS platforms and industrial automation.',
    email: COMPANY.email,
    telephone: COMPANY.phone.replace(/\s+/g, ''),
    address: {
        '@type': 'PostalAddress',
        streetAddress: 'Section# 11, Block# A, Mainroad# 3, Plot# 10, Pallabi',
        addressLocality: 'Mirpur, Dhaka',
        postalCode: '1216',
        addressCountry: 'BD',
    },
    contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: COMPANY.email,
        telephone: COMPANY.phone.replace(/\s+/g, ''),
        areaServed: 'Worldwide',
    },
    // Kept in step with SOCIAL_LINKS in src/components/FooterArea.jsx.
    sameAs: [COMPANY.linkedin, COMPANY.facebook],
});

/** A page about the company, the contact page or the FAQ page. */
export const webPage = (type, name, path) => ({
    '@type': type,
    name,
    url: `${SITE}${path}`,
    about: { '@id': ORG_ID },
    publisher: { '@id': ORG_ID },
});

/** FAQ page: the same question and answer pairs the page shows. */
export const faqPage = (items) => ({
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
    })),
});

/** A product page (src/content/projects). */
export const softwareApplication = (item) =>
    compact({
        '@type': 'SoftwareApplication',
        name: item.title,
        description: item.desc,
        image: absolute(item.image),
        applicationCategory: 'BusinessApplication',
        applicationSubCategory: item.category,
        operatingSystem: 'Web',
        url: `${SITE}/project/${item.slug}`,
        publisher: { '@id': ORG_ID },
    });

/** A store item (src/data/store.json) with its price. */
export const storeProduct = (item, path) => ({
    '@type': 'Product',
    name: item.name,
    description: item.summary,
    image: absolute(item.image),
    brand: { '@id': ORG_ID },
    url: `${SITE}${path}`,
    offers: {
        '@type': 'Offer',
        price: item.price,
        priceCurrency: 'BDT',
        availability: 'https://schema.org/InStock',
        seller: { '@id': ORG_ID },
        url: `${SITE}${path}`,
    },
});

export const website = () => ({
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    url: SITE,
    name: BRAND,
    publisher: { '@id': ORG_ID },
});

/**
 * Breadcrumb trail. `trail` is an array of `{ name, path }` from the top of
 * the hierarchy down; the last entry is the current page.
 */
export const breadcrumbs = (trail) => ({
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(({ name, path }, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item: `${SITE}${path}`,
    })),
});

export const blogPosting = (post) =>
    compact({
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.desc,
        image: absolute(post.image),
        datePublished: isoDate(post.date),
        dateModified: isoDate(post.date),
        keywords: post.tags?.length ? post.tags.join(', ') : undefined,
        articleSection: post.category,
        author: { '@id': ORG_ID },
        publisher: { '@id': ORG_ID },
        mainEntityOfPage: `${SITE}/blog/${post.slug}`,
    });

export const service = (item) =>
    compact({
        '@type': 'Service',
        name: item.title,
        description: item.desc,
        image: absolute(item.image),
        serviceType: item.category,
        provider: { '@id': ORG_ID },
        url: `${SITE}/service/${item.slug}`,
    });

/** Wraps blocks into one `@graph` document, which is how multiple entities
 *  share node references on a single page. */
export const graph = (...blocks) => ({
    '@context': 'https://schema.org',
    '@graph': blocks.flat().filter(Boolean),
});
