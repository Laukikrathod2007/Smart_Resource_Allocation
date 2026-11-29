import React, { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';

function dispatchQuotaIfLimited(err) {
  const msg = String(err?.message || err || '');
  if (/429|quota|RESOURCE_EXHAUSTED|OverQuota|REQUEST_DENIED/i.test(msg)) {
    window.__gmpQuotaExceeded = true;
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: msg } }));
  }
}

export default function PlaceAutocompleteInput({
  onPlaceSelected,
  placeholder = 'Search landmark, ward, or clinic in Mumbai...',
  className = '',
}) {
  const placesLib = useMapsLibrary('places');
  const hostRef = useRef(null);
  const callbackRef = useRef(onPlaceSelected);

  useEffect(() => {
    callbackRef.current = onPlaceSelected;
  });

  useEffect(() => {
    const container = hostRef.current;
    if (!placesLib || !container || !placesLib.PlaceAutocompleteElement) return undefined;

    container.innerHTML = '';
    const pacEl = new placesLib.PlaceAutocompleteElement({
      includedRegionCodes: ['in'],
    });
    pacEl.setAttribute('placeholder', placeholder);
    pacEl.style.width = '100%';
    pacEl.style.display = 'block';
    pacEl.style.colorScheme = 'light';
    container.appendChild(pacEl);

    const handleSelect = async (event) => {
      try {
        const rawPlace = event?.placePrediction?.toPlace?.() || event?.place;
        if (!rawPlace) return;
        await rawPlace.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const lat = rawPlace.location?.lat?.();
        const lng = rawPlace.location?.lng?.();
        if (typeof lat === 'number' && typeof lng === 'number') {
          callbackRef.current?.({
            name: String(rawPlace.displayName || ''),
            address: String(rawPlace.formattedAddress || ''),
            latitude: lat,
            longitude: lng,
          });
        }
      } catch (err) {
        dispatchQuotaIfLimited(err);
      }
    };

    pacEl.addEventListener('gmp-select', handleSelect);
    pacEl.addEventListener('gmp-placeselect', handleSelect);

    return () => {
      pacEl.removeEventListener('gmp-select', handleSelect);
      pacEl.removeEventListener('gmp-placeselect', handleSelect);
      if (pacEl.parentNode === container) {
        container.removeChild(pacEl);
      }
    };
  }, [placesLib, placeholder]);

  return <div ref={hostRef} className={`w-full min-h-[42px] ${className}`} />;
}
