import { Link } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import SectionHead from '../components/SectionHead';
import Seo from '../components/Seo';
import StoreCover from '../components/StoreCover';
import { STORE_ITEMS, formatPrice } from '../utils/store';
import { breadcrumbs, graph, organisation, webPage } from '../utils/structuredData';

const Store = () => (
    <>
        <Seo
            title="Store"
            description="Digital products from Big-Matrix Solutions, delivered by email after payment."
            path="/store"
            schema={graph(
                organisation(),
                webPage('CollectionPage', 'Big-Matrix Solutions Store', '/store'),
                breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Store', path: '/store' }]),
            )}
        />
        <Breadcrumb pageTitle="Store" breadcrumbItem="Store" />

        <section className="bm-section">
            <div className="bm-container">
                <SectionHead
                    eyebrow="Digital products"
                    title="Resources from our engineering team"
                    lead="Pay securely through SSLCOMMERZ by card or mobile banking. Digital products are sent to your email within 1 working day of payment confirmation."
                />

                <ul className="bm-store-grid">
                    {STORE_ITEMS.map((item) => (
                        <li key={item.slug}>
                            <article className="bm-card bm-store-card">
                                <Link to={`/store/${item.slug}`} className="bm-store-card__media" tabIndex={-1} aria-hidden="true">
                                    <StoreCover item={item} decorative />
                                </Link>
                                <div className="bm-card__body">
                                    <p className="bm-card__meta">
                                        <span>{item.format}</span>
                                        <span>Delivered by email</span>
                                    </p>
                                    <h3 className="bm-card__title">
                                        <Link to={`/store/${item.slug}`}>{item.name}</Link>
                                    </h3>
                                    <p className="bm-card__text">{item.summary}</p>
                                    <div className="bm-store-card__foot">
                                        <span className="bm-store-price">{formatPrice(item.price)}</span>
                                        <Link to={`/store/${item.slug}`} className="bm-button bm-button--ghost">
                                            View details
                                            <i className="bi bi-arrow-right" aria-hidden="true"></i>
                                        </Link>
                                    </div>
                                </div>
                            </article>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    </>
);

export default Store;
