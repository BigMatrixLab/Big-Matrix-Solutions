/**
 * Product photo for a store item (`image` in src/data/store.json). To use a
 * different photo, put the file in public/assets/images/store/ and change
 * `image` there. Items without an image get a cover drawn in CSS instead.
 */
const StoreCover = ({ item, large = false, decorative = false }) => {
    const className = `bm-store-cover${large ? ' bm-store-cover--large' : ''}`;

    if (item.image) {
        return (
            <div className={`${className} bm-store-cover--photo`}>
                <img
                    src={item.image}
                    alt={decorative ? '' : item.imageAlt || item.name}
                    width="1600"
                    height="1200"
                    loading={large ? 'eager' : 'lazy'}
                    decoding="async"
                />
            </div>
        );
    }

    return (
        <div className={className} aria-hidden="true">
            <span className="bm-store-cover__label">Big-Matrix · {item.format}</span>
            <span className="bm-store-cover__title">{item.shortName}</span>
            <span className="bm-store-cover__swatches">
                <i /><i /><i /><i />
            </span>
        </div>
    );
};

export default StoreCover;
