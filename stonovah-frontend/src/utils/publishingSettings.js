export const coverEnforcementState = (settings) => {
  if (!settings) return { ready: false, value: null };
  return { ready: true, value: settings.enforceCoverDimensions !== false };
};

export const coverEnforcementPatch = (value) => ({ enforceCoverDimensions: Boolean(value) });

export const coverEnforcementAfterSave = (response, optimisticValue) => {
  if (response && Object.prototype.hasOwnProperty.call(response, 'enforceCoverDimensions')) {
    return response.enforceCoverDimensions !== false;
  }
  return Boolean(optimisticValue);
};

export const coverEnforcementAfterFailure = (previousValue) => Boolean(previousValue);
