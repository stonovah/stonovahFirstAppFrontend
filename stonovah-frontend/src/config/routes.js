export const ROUTES = {
  login: '/login',
  organizerRegister: '/organizer/register',
  organizerDashboard: '/organiser-dashboard',
  createEvent: '/create-event',
  myEvents: '/my-events',
  adminHome: '/admin',
  sellerHome: '/seller',
  sellerRegister: '/publishing/sell/register',
  customerDashboard: '/publishing/dashboard',
  customerLibrary: '/publishing/library',
  customerArchive: '/publishing/library/archive',
  customerRegister: '/publishing/account/register',
  customerClaim: '/publishing/library/claim',
};

// Where a logged-in user belongs. `from` is where they were headed before logging in.
export const homeFor = (user, from) => {
  const usable = from && from !== ROUTES.login;
  if (user.role === 'ADMIN') return usable && from.startsWith('/admin') ? from : ROUTES.adminHome;
  if (user.role === 'CUSTOMER') return usable && from.startsWith('/publishing') && !from.startsWith('/publishing/sell') ? from : ROUTES.customerLibrary;
  if (user.role === 'SELLER') return usable && from.startsWith('/seller') ? from : ROUTES.sellerHome;
  if (user.role === 'STAFF') return usable && !from.startsWith('/admin') && !from.startsWith('/seller') ? from : ROUTES.organizerDashboard;
  const p = user.organizerProfile;
  if (p?.kycStatus === 'VERIFIED') return usable && !from.startsWith('/admin') && !from.startsWith('/seller') ? from : ROUTES.organizerDashboard;
  return ROUTES.organizerRegister; // finish or track KYC
};