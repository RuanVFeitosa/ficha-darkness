import React, { useEffect, useState } from 'react';
import { isEncounterImage, readEncounterImage } from '../../services/encounterImages';

export default function EncounterImage({ src, scope, alt }) {
  const [image, setImage] = useState(null);
  useEffect(() => {
    if (!isEncounterImage(src)) return;
    let active = true;
    let url;
    readEncounterImage(src, scope).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setImage({ src, scope, url });
    }).catch(() => {
      if (active) setImage({ src, scope, missing: true });
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, scope]);
  if (!isEncounterImage(src)) return <img src={src} alt={alt} />;
  if (image?.src !== src || image.scope !== scope) return null;
  if (image.missing) return <span role="img" aria-label={alt || 'Imagem indisponível'}>Imagem local indisponível</span>;
  return <img src={image.url} alt={alt} />;
}
