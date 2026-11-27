import { Link, useParams } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import Seo from '../components/Seo';
import StoreCover from '../components/StoreCover';
import NotFound from './NotFound';
import { findItem, formatPrice } from '../utils/store';
import { breadcrumbs, graph, organisation, storeProduct } from '../utils/structuredData';

const StoreProduct = () => {
    const { slug } = useParams();
    const item = findItem(slug);
    if (!item) return <NotFound />;

    const path = `/store/${item.slug}`;

    return (
        <>
            <Seo
                title={item.name}
                description={item.summary}
                path={path}
                schema={graph(
                    organisation(),
                    storeProduct(item, path),
                    breadcrumbs([
                        { name: 'Home', path: '/' },
                        { name: 'Store', path: '/store' },
                        { name: item.name, path },
                    ]),
                )}
            />
            <Breadcrumb pageTitle={item.name} breadcrumbItem="Store" />

            <section className="bm-section">
                <div className="bm-container">
                    <div className="bm-store-product">
                        <StoreCover item={item} large />

                        <div className="bm-store-product__body">
                            <p className="bm-head__eyebrow">{item.format} · Digital product</p>
                            <p className="bm-store-product__lead">{item.description}</p>

                            <h2 className="bm-store-product__subhead">What's included</h2>
                            <ul className="bm-store-list">
                                {item.includes.map((line) => (
                                    <li key={line}>
                                        <i className="bi bi-check2" aria-hidden="true"></i>
                                        {line}
                                    </li>
                                ))}
                            </ul>

                            <dl className="bm-store-facts">
                                <div>
                                    <dt>Format</dt>
                                    <dd>{item.format}</dd>
                                </div>
                                <div>
                                    <dt>Delivery</dt>
                                    <dd>{item.delivery}</dd>
                                </div>
                                <div>
                                    <dt>Refunds</dt>
                                    <dd>
                                        Under our <Link to="/refund-policy">Return and Refund Policy</Link>.
                                        Approved refunds are completed within 7 to 10 working days.
                                    </dd>
                                </div>
                            </dl>

                            <div className="bm-store-buy">
                                <span className="bm-store-price bm-store-price--large">{formatPrice(item.price)}</span>
                                <Link to={`/checkout/${item.slug}`} className="bm-button bm-button--accent">
                                    Buy now
                                    <i className="bi bi-arrow-right" aria-hidden="true"></i>
                                </Link>
                            </div>

                            {item.testNotice && (
                                <p className="bm-store-note">
                                    <i className="bi bi-info-circle" aria-hidden="true"></i>
                                    {item.testNotice}
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
};

export default StoreProduct;
