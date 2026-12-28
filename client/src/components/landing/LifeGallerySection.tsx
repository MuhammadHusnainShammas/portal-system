import { LIFE_GALLERY } from "../../data/riphahLandingData";

interface LifeGallerySectionProps {
  reducedMotion: boolean;
}

export default function LifeGallerySection({
  reducedMotion,
}: LifeGallerySectionProps) {
  const items = reducedMotion ? LIFE_GALLERY : [...LIFE_GALLERY, ...LIFE_GALLERY];

  return (
    <section
      className="su-section su-campus-sec"
      id="su-campus"
      aria-label="Campus life gallery"
    >
      <div className="su-wrap">
        <h2 className="su-campus-title rv">
          Life Between <span>Lectures</span>
        </h2>
      </div>
      <div className="su-gallery rv">
        <div className="su-gallery-track" id="suGalleryTrack">
          {items.map((item, idx) => (
            <figure
              className="su-gcard"
              key={`${item.src}-${idx}`}
              aria-hidden={idx >= LIFE_GALLERY.length ? true : undefined}
            >
              <img src={item.src} alt={item.alt} />
              <figcaption>
                <small>{item.tag}</small>
                <b>{item.caption}</b>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
