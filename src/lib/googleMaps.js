let warnedMissingKey = false;

export function getGoogleMapsApiKey() {
  const key = import.meta.env.VITE_GOOGLE_MAPS_KEY
    || import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    || '';

  // The page only shows a neutral "Map unavailable" card, so a deployed build
  // missing the key needs to say why somewhere (issue #141). Once is enough.
  if (!key && import.meta.env.PROD && !warnedMissingKey) {
    warnedMissingKey = true;
    console.warn(
      'Live map disabled: VITE_GOOGLE_MAPS_KEY was empty when this build was made. '
      + 'Set it in the hosting provider\'s Production environment and redeploy.',
    );
  }

  return key;
}
