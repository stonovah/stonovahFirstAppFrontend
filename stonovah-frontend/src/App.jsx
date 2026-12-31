import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Page Imports
import GeneralLandingPage from './pages/GeneralLandingPage';
import EventCoordinationPage from './pages/EventCoordinationPage';
import LivestreamCoordinationPage from './pages/EventLivestreamPage';
import CinematicMediaPage from './pages/EventMediaHandlingPage';
import TicketingPage from './pages/EventTicketingPage';
import EventLandingPageContent from './pages/EventLandingPage';
import EventDetailPage from './pages/EventDetails';
import TicketDetailPage from './pages/TicketDetailPage';
import Feedback from './pages/Feedback';
import RequestService from './pages/RequestService';
import NRequestService from './pages/NRequestService';
import OrganiserDashboard from './pages/OrganiserDashboard';
import OrganiserEvent from './pages/OrganiserEvent';
import CreateEventWizard from './pages/CreateEvent';
import OrganizerOnboarding from './pages/organizer/OrganizerOnboarding';
import Checkout from './pages/Checkout';
import CheckoutComplete from './pages/CheckoutComplete';


// Admin Imports
import AdminLayout from './pages/admin/AdminLayout';
import ExecutiveOverview from './pages/admin/pages/ExecutiveOverview';
import EventsOverview from './pages/admin/pages/EventsOverview';
import PendingQueue from './pages/admin/pages/PendingQueue';
import EventReview from './pages/admin/pages/EventReview';
import AllEvents from './pages/admin/pages/AllEvents';
import EventDetail from './pages/admin/pages/EventDetail';
import ComingSoon from './pages/admin/pages/ComingSoon';
import Organizers from './pages/admin/pages/Organizers';
import OrganizerDetail from './pages/admin/pages/OrganizerDetail';
import Payouts from './pages/admin/pages/Payouts';
import TicketTemplates from './pages/admin/pages/TicketTemplates';
import ServiceRequests from './pages/admin/pages/ServiceRequests';
import AdminFeedback from './pages/admin/pages/AdminFeedback';
import PastEvents from './pages/admin/pages/PastEvents';


// Add to the imports
import { AuthProvider } from './context/AuthContext';
import RequireRole from './components/RequireRole';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import AcceptInvite from './pages/auth/AcceptInvite';
import Orders from './pages/admin/pages/Orders';
import Settings from './pages/admin/pages/Settings';
import Portfolio from './pages/Portfolio';
import PortfolioDetail from './pages/PortfolioDetail';
import ScrollToTop from './components/ScrollToTop';
import { ConfirmDialogHost } from './components/ConfirmDialog';
import ProductionLayout from './pages/production/ProductionLayout';
import ProductionHome from './pages/production/ProductionHome';
import ProductionServices from './pages/production/ProductionServices';
import ProductionServiceDetail from './pages/production/ProductionServiceDetail';
import ProductionTypePage from './pages/production/ProductionTypePage';
import ProductionBuildPackage from './pages/production/ProductionBuildPackage';
import ProductionRequest from './pages/production/ProductionRequest';
import ProductionConfirmation from './pages/production/ProductionConfirmation';
import ClientLayout from './pages/production/ClientLayout';
import ProductionProjects from './pages/production/ProductionProjects';
import ProductionProjectDetail from './pages/production/ProductionProjectDetail';
import ClientProposal from './pages/production/ClientProposal';
import ClientShortlist from './pages/production/ClientShortlist';
import ClientPitch from './pages/production/ClientPitch';
import ClientUpdate from './pages/production/ClientUpdate';
import ProdOverview from './pages/admin/production/ProdOverview';
import ProdRequests from './pages/admin/production/ProdRequests';
import ProdRequestDetail from './pages/admin/production/ProdRequestDetail';
import ProdProposals from './pages/admin/production/ProdProposals';
import ProdProposalDetail from './pages/admin/production/ProdProposalDetail';
import ProdProjects from './pages/admin/production/ProdProjects';
import ProdProjectDetail from './pages/admin/production/ProdProjectDetail';
import ProdSourcing from './pages/admin/production/ProdSourcing';
import ProdSourcingDetail from './pages/admin/production/ProdSourcingDetail';
import ProdFunding from './pages/admin/production/ProdFunding';
import ProdFundingDetail from './pages/admin/production/ProdFundingDetail';
import ProdServices from './pages/admin/production/ProdServices';
import ProdServiceDetail from './pages/admin/production/ProdServiceDetail';
import ProdPast from './pages/admin/production/ProdPast';
import ProdPastDetail from './pages/admin/production/ProdPastDetail';
import ProdContent from './pages/admin/production/ProdContent';
import ProdSettings from './pages/admin/production/ProdSettings';
import PublishingLayout from "./pages/admin/publishing/PublishingLayout";
import PublishingHome from "./pages/admin/publishing/PublishingHome";
import PublishingRequestHub from './pages/publishing/PublishingRequestHub';
import { GhostwritingPage, IdeaToBookPage, EditingPage, BookDesignPage } from './pages/publishing/ServicePages';
import RequestConfirmation from './pages/publishing/RequestConfirmation';
import PublishingFaq from './pages/publishing/PublishingFaq';
import ClientQuote from './pages/publishing/ClientQuote';
import StoreCatalogue from './pages/publishing/StoreCatalogue';
import BookDetail from './pages/publishing/BookDetail';
import AuthorPage from './pages/publishing/AuthorPage';
import StoreCheckout from './pages/publishing/StoreCheckout';
import StoreOrder from './pages/publishing/StoreOrder';
import StorePaymentReturn from './pages/publishing/StorePaymentReturn';
import CustomerRegister from './pages/publishing/CustomerRegister';
import CustomerDashboard from './pages/publishing/CustomerDashboard';
import CustomerLibrary from './pages/publishing/CustomerLibrary';
import CustomerClaim from './pages/publishing/CustomerClaim';
import SellPage from './pages/publishing/SellPage';
import SellerRegister from './pages/publishing/SellerRegister';
import SellerLayout from './pages/seller/SellerLayout';
import SellerDashboard from './pages/seller/SellerDashboard';
import SellerBooks from './pages/seller/SellerBooks';
import SellerBookEdit from './pages/seller/SellerBookEdit';
import SellerSales from './pages/seller/SellerSales';
import SellerPayouts from './pages/seller/SellerPayouts';
import SellerProfile from './pages/seller/SellerProfile';
import SellerTerms from './pages/seller/SellerTerms';
import PubOverview from './pages/admin/publishing/PubOverview';
import PubRequests from './pages/admin/publishing/PubRequests';
import PubRequestDetail from './pages/admin/publishing/PubRequestDetail';
import PubQuotes from './pages/admin/publishing/PubQuotes';
import PubQuoteDetail from './pages/admin/publishing/PubQuoteDetail';
import PubProjects from './pages/admin/publishing/PubProjects';
import PubProjectDetail from './pages/admin/publishing/PubProjectDetail';
import PubContent from './pages/admin/publishing/PubContent';
import PubSamples from './pages/admin/publishing/PubSamples';
import PubSettings from './pages/admin/publishing/PubSettings';

import PubCatalogue from './pages/admin/publishing/PubCatalogue';
import PubCatalogueDetail from './pages/admin/publishing/PubCatalogueDetail';
import PubSellers from './pages/admin/publishing/PubSellers';
import PubSellerDetail from './pages/admin/publishing/PubSellerDetail';
import PubOrders from './pages/admin/publishing/PubOrders';
import PubOrderDetail from './pages/admin/publishing/PubOrderDetail';
import PubPayouts from './pages/admin/publishing/PubPayouts';
import {
  PubDrmOverview, PubDrmPackages, PubDrmPackageDetail, PubDrmVersionDetail, PubDrmDevices, PubDrmAudit,
} from './pages/admin/publishing/PubDrm';

import TalentOverview from './pages/admin/talent/TalentOverview';
import TalentRates from './pages/admin/talent/TalentRates';
import TalentLayout from './pages/talent/TalentLayout';
import TalentHome from './pages/talent/TalentHome';
import TalentRoster from './pages/talent/TalentRoster';
import AdminTalentRoster from './pages/admin/talent/TalentRoster';
import TalentProfile from './pages/talent/TalentProfile';
import TalentShortlist from './pages/talent/TalentShortlist';
import TalentExplore from './pages/talent/TalentExplore';
import TalentHire from './pages/talent/TalentHire';
import TalentHireStatus from './pages/talent/TalentHireStatus';
import TalentBrief from './pages/talent/TalentBrief';
import TalentBriefStatus from './pages/talent/TalentBriefStatus';
import TalentApply from './pages/talent/TalentApply';
import TalentApplyStatus from './pages/talent/TalentApplyStatus';
import TalentSharedShortlist from './pages/talent/TalentSharedShortlist';
import TalentApplications from './pages/admin/talent/TalentApplications';
import TalentHireRequests from './pages/admin/talent/TalentHireRequests';
import TalentBookings from './pages/admin/talent/TalentBookings';
import TalentBriefs from './pages/admin/talent/TalentBriefs';
import TalentCategories from './pages/admin/talent/TalentCategories';
import TalentSettings from './pages/admin/talent/TalentSettings';

import MusicLayout from './pages/music/MusicLayout';
import MusicHome from './pages/music/MusicHome';
import MusicServices from './pages/music/MusicServices';
import MusicServiceDetail from './pages/music/MusicServiceDetail';
import MusicWork from './pages/music/MusicWork';
import MusicWorkDetail from './pages/music/MusicWorkDetail';
import MusicRequest from './pages/music/MusicRequest';
import MusicConfirmation from './pages/music/MusicConfirmation';
import MusicFaq from './pages/music/MusicFaq';
import MusicOverview from './pages/admin/music/MusicOverview';
import MusicRequests from './pages/admin/music/MusicRequests';
import MusicServicesAdmin from './pages/admin/music/MusicServices';
import MusicStages from './pages/admin/music/MusicStages';
import MusicWorkAdmin from './pages/admin/music/MusicWork';
import MusicGenres from './pages/admin/music/MusicGenres';
import MusicFaqs from './pages/admin/music/MusicFaqs';
import MusicLanding from './pages/admin/music/MusicLanding';
import MusicSettings from './pages/admin/music/MusicSettings';
import MusicMedia from './pages/admin/music/MusicMedia';

import DistributionLayout from './pages/distribution/DistributionLayout';
import DistributionHome from './pages/distribution/DistributionHome';
import DistributionSubmit from './pages/distribution/DistributionSubmit';
import DistributionConfirmation from './pages/distribution/DistributionConfirmation';
import DistributionOverview from './pages/admin/distribution/DistributionOverview';
import DistributionSubmissions from './pages/admin/distribution/DistributionSubmissions';
import DistributionMeetings from './pages/admin/distribution/DistributionMeetings';
import DistributionAvailability from './pages/admin/distribution/DistributionAvailability';
import DistributionPage from './pages/admin/distribution/DistributionPage';
import DistributionWorkTypes from './pages/admin/distribution/DistributionWorkTypes';
import DistributionChannels from './pages/admin/distribution/DistributionChannels';
import DistributionFormConfig from './pages/admin/distribution/DistributionFormConfig';
import DistributionRequirements from './pages/admin/distribution/DistributionRequirements';
import DistributionFaqs from './pages/admin/distribution/DistributionFaqs';
import DistributionPartners from './pages/admin/distribution/DistributionPartners';
import DistributionSettings from './pages/admin/distribution/DistributionSettings';
import DistributionMedia from './pages/admin/distribution/DistributionMedia';
import AcademyLayout from './pages/academy/AcademyLayout';
import AcademyHome from './pages/academy/AcademyHome';
import AcademyCourseDetail from './pages/academy/AcademyCourseDetail';
import AcademyPaymentReturn from './pages/academy/AcademyPaymentReturn';
import LearningPlayer from './pages/academy/LearningPlayer';
import MeetingRoom from './pages/meetings/MeetingRoom';
import MeetingPreJoin from './pages/meetings/MeetingPreJoin';
import MeetingsOverview from './pages/admin/meetings/MeetingsOverview';
import MeetingsList from './pages/admin/meetings/MeetingsList';
import MeetingDetail from './pages/admin/meetings/MeetingDetail';
import AcademyOverview from './pages/admin/academy/AcademyOverview';
import AcademyCourses from './pages/admin/academy/AcademyCourses';
import AcademyCourseEditor from './pages/admin/academy/AcademyCourseEditor';
import AcademyLiveClasses from './pages/admin/academy/AcademyLiveClasses';
import AcademyOrders from './pages/admin/academy/AcademyOrders';
import AcademyEnrollments from './pages/admin/academy/AcademyEnrollments';
import AcademySettings from './pages/admin/academy/AcademySettings';

export default function App() {
  return (
    <Router>
      <ScrollToTop/>
      <AuthProvider>
      {/* Global Toast Provider */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#0A0A0A',
            color: '#FFFFFF',
            border: '1px solid #262626',
            fontSize: '13px',
            fontWeight: '600',
          },
          success: {
            iconTheme: {
              primary: '#D9A006',
              secondary: '#0A0A0A',
            },
          },
          error: {
            iconTheme: {
              primary: '#C0201E',
              secondary: '#FFFFFF',
            },
          },
        }}
      />

      <ConfirmDialogHost />

      <Routes>

        {/* =========================
            PUBLIC ROUTES
        ========================== */}

        <Route
          path="/"
          element={<GeneralLandingPage />}
        />

        <Route path="/production" element={<ProductionLayout />}>
          <Route index element={<ProductionHome />} />
          <Route path="services" element={<ProductionServices />} />
          <Route path="services/:slug" element={<ProductionServiceDetail />} />
          <Route path="types/:slug" element={<ProductionTypePage />} />
          <Route path="build-package" element={<ProductionBuildPackage />} />
          <Route path="request" element={<ProductionRequest />} />
          <Route path="request/confirmation/:reference" element={<ProductionConfirmation />} />
          <Route path="projects" element={<ProductionProjects />} />
          <Route path="projects/:slug" element={<ProductionProjectDetail />} />
          <Route path="past/:slug" element={<ProductionProjectDetail />} />
        </Route>

        <Route path="/music" element={<MusicLayout />}>
          <Route index element={<MusicHome />} />
          <Route path="services" element={<MusicServices />} />
          <Route path="services/:slug" element={<MusicServiceDetail />} />
          <Route path="work" element={<MusicWork />} />
          <Route path="work/:id" element={<MusicWorkDetail />} />
          <Route path="request" element={<MusicRequest />} />
          <Route path="confirmation/:token" element={<MusicConfirmation />} />
          <Route path="faq" element={<MusicFaq />} />
        </Route>

        <Route path="/distribution" element={<DistributionLayout />}>
          <Route index element={<DistributionHome />} />
          <Route path="submit" element={<DistributionSubmit />} />
          <Route path="confirmation/:reference" element={<DistributionConfirmation />} />
        </Route>

        <Route path="/academy" element={<AcademyLayout />}>
          <Route index element={<AcademyHome />} />
          <Route path="courses/:slug" element={<AcademyCourseDetail />} />
          <Route path="payment/return" element={<AcademyPaymentReturn />} />
          <Route path="dashboard" element={<Navigate to="/publishing/dashboard?tab=learning" replace />} />
          <Route path="learn/:courseId" element={<RequireRole role="CUSTOMER"><LearningPlayer /></RequireRole>} />
          <Route path="certificates" element={<Navigate to="/publishing/dashboard?tab=certificates" replace />} />
          <Route path="live" element={<Navigate to="/publishing/dashboard?tab=live" replace />} />
        </Route>

        {/* Room access is granted by a short-lived join token, so the page itself
            is reachable by guests. The server enforces authorization. */}
        <Route path="/meetings/:roomId" element={<MeetingRoom />} />
        <Route path="/meet/:code" element={<MeetingPreJoin />} />

        <Route element={<ClientLayout />}>
          <Route path="/production/proposal/:token" element={<ClientProposal />} />
          <Route path="/production/shortlist/:token" element={<ClientShortlist />} />
          <Route path="/production/pitch/:token" element={<ClientPitch />} />
          <Route path="/production/update/:token" element={<ClientUpdate />} />
        </Route>


        <Route path="/publishing" element={<PublishingLayout />}>
          <Route index element={<PublishingHome />} />
          <Route path="request" element={<PublishingRequestHub />} />
          <Route path="request/confirmation/:token" element={<RequestConfirmation />} />
          <Route path="ghostwriting" element={<GhostwritingPage />} />
          <Route path="idea-to-book" element={<IdeaToBookPage />} />
          <Route path="editing" element={<EditingPage />} />
          <Route path="book-design" element={<BookDesignPage />} />
          <Route path="faq" element={<PublishingFaq />} />
          <Route path="quote/:token" element={<ClientQuote />} />
          <Route path="store" element={<StoreCatalogue />} />
          <Route path="store/books/:slug" element={<BookDetail />} />
          <Route path="store/authors/:slug" element={<AuthorPage />} />
          <Route path="store/checkout/:slug" element={<StoreCheckout />} />
          <Route path="store/order/:token" element={<StoreOrder />} />
          <Route path="store/return/:token" element={<StorePaymentReturn />} />
          <Route path="account/register" element={<CustomerRegister />} />
          <Route path="dashboard" element={<RequireRole role="CUSTOMER"><CustomerDashboard /></RequireRole>} />
          <Route path="library" element={<RequireRole role="CUSTOMER"><CustomerLibrary /></RequireRole>} />
          <Route path="library/archive" element={<RequireRole role="CUSTOMER"><CustomerLibrary archived /></RequireRole>} />
          <Route path="library/claim" element={<RequireRole role="CUSTOMER"><CustomerClaim /></RequireRole>} />
          <Route path="sell" element={<SellPage />} />
          <Route path="sell/register" element={<SellerRegister />} />
        </Route>

        <Route path="/seller" element={<RequireRole role="SELLER"><SellerLayout /></RequireRole>}>
          <Route index element={<SellerDashboard />} />
          <Route path="books" element={<SellerBooks />} />
          <Route path="books/:id" element={<SellerBookEdit />} />
          <Route path="sales" element={<SellerSales />} />
          <Route path="payouts" element={<SellerPayouts />} />
          <Route path="profile" element={<SellerProfile />} />
          <Route path="terms" element={<SellerTerms />} />
        </Route>

        <Route path="/talent" element={<TalentLayout />}>
          <Route index element={<TalentHome />} />
          <Route path="explore" element={<TalentExplore />} />
          <Route path="browse" element={<TalentRoster />} />
          <Route path="profile/:slug" element={<TalentProfile />} />
          <Route path="shortlist" element={<TalentShortlist />} />
          <Route path="shortlist/share/:token" element={<TalentSharedShortlist />} />
          <Route path="hire" element={<TalentHire />} />
          <Route path="hire/:token" element={<TalentHireStatus />} />
          <Route path="brief" element={<TalentBrief />} />
          <Route path="custom-briefs/:token" element={<TalentBriefStatus />} />
          <Route path="apply" element={<TalentApply />} />
          <Route path="apply/:token" element={<TalentApplyStatus />} />
        </Route>

        <Route
          path="/events"
          element={<EventLandingPageContent />}
        />

        <Route
          path="/events/coordination"
          element={<EventCoordinationPage />}
        />

        <Route
          path="/events/livestream"
          element={<LivestreamCoordinationPage />}
        />

        <Route
          path="/events/media"
          element={<CinematicMediaPage />}
        />

        <Route
          path="/events/ticketing"
          element={<TicketingPage />}
        />

        {/* <Route
          path="/events/:id"
          element={<EventDetailPage />}
        /> */}
        <Route path="/events/:slug/tickets/:ticketSlug" element={<TicketDetailPage />} />
        <Route path="/events/:slug" element={<EventDetailPage />} />

        <Route
          path="/request-service-event-coordination"
          element={<RequestService />}
        />

        <Route path="/feedback" element={<Feedback />} />

        <Route
          path="/request-service"
          element={<NRequestService />}
        />

        <Route path="/events/past" element={<Portfolio />} />
        <Route path="/events/past/:id" element={<PortfolioDetail />} />

        <Route path="/checkout" element={<Checkout />} />
        <Route path="/checkout/complete" element={<CheckoutComplete />} />

        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/organizer/register" element={<OrganizerOnboarding />} />
        <Route path="/organiser-dashboard" element={<RequireRole role="ORGANIZER"><OrganiserDashboard /></RequireRole>} />
        <Route path="/my-events" element={<RequireRole role="ORGANIZER"><OrganiserEvent /></RequireRole>} />
        <Route path="/accept-invite" element={<AcceptInvite />} />
        <Route path="/create-event" element={<RequireRole role="ORGANIZER" permission="events.write"><CreateEventWizard /></RequireRole>} />


        {/* =========================
            ADMIN ROUTES
        ========================== */}

        <Route
          path="/admin"
        >

          {/* /admin/login now redirects to the shared login page */}
          <Route path="login" element={<Navigate to="/login" replace />} />

          {/* Protected Admin Routes */}
          <Route
            element={
              <RequireRole role="ADMIN">
                <AdminLayout />
              </RequireRole>
            }
          >

            {/* /admin */}
            <Route
              index
              element={<ExecutiveOverview />}
            />

            <Route path="production" element={<Navigate to="/admin/production/overview" replace />} />
            <Route path="production/overview" element={<ProdOverview />} />
            <Route path="production/requests" element={<ProdRequests />} />
            <Route path="production/requests/:id" element={<ProdRequestDetail />} />
            <Route path="production/proposals" element={<ProdProposals />} />
            <Route path="production/proposals/:id" element={<ProdProposalDetail />} />
            <Route path="production/projects" element={<ProdProjects />} />
            <Route path="production/projects/:id" element={<ProdProjectDetail />} />
            <Route path="production/sourcing" element={<ProdSourcing />} />
            <Route path="production/sourcing/:id" element={<ProdSourcingDetail />} />
            <Route path="production/funding" element={<ProdFunding />} />
            <Route path="production/funding/:id" element={<ProdFundingDetail />} />
            <Route path="production/services" element={<ProdServices />} />
            <Route path="production/services/:id" element={<ProdServiceDetail />} />
            <Route path="production/past" element={<ProdPast />} />
            <Route path="production/past/:id" element={<ProdPastDetail />} />
            <Route path="production/content" element={<ProdContent />} />
            <Route path="production/settings" element={<ProdSettings />} />

            <Route path="talent" element={<Navigate to="/admin/talent/overview" replace />} />
            <Route path="talent/overview" element={<TalentOverview />} />
            <Route path="talent/rates" element={<TalentRates />} />
            <Route path="talent/applications" element={<TalentApplications />} />
            <Route path="talent/hire-requests" element={<TalentHireRequests />} />
            <Route path="talent/bookings-invoices" element={<TalentBookings />} />
            <Route path="talent/custom-shortlist" element={<TalentBriefs />} />
            <Route path="talent/roster" element={<AdminTalentRoster />} />
            <Route path="talent/categories" element={<TalentCategories />} />
            <Route path="talent/settings" element={<TalentSettings />} />

            <Route path="music" element={<Navigate to="/admin/music/overview" replace />} />
            <Route path="music/overview" element={<MusicOverview />} />
            <Route path="music/requests" element={<MusicRequests />} />
            <Route path="music/services" element={<MusicServicesAdmin />} />
            <Route path="music/stages" element={<MusicStages />} />
            <Route path="music/work" element={<MusicWorkAdmin />} />
            <Route path="music/genres" element={<MusicGenres />} />
            <Route path="music/faqs" element={<MusicFaqs />} />
            <Route path="music/landing" element={<MusicLanding />} />
            <Route path="music/settings" element={<MusicSettings />} />
            <Route path="music/media" element={<MusicMedia />} />

            <Route path="distribution" element={<Navigate to="/admin/distribution/overview" replace />} />
            <Route path="distribution/overview" element={<DistributionOverview />} />
            <Route path="distribution/submissions" element={<DistributionSubmissions />} />
            <Route path="distribution/meetings" element={<DistributionMeetings />} />
            <Route path="distribution/availability" element={<DistributionAvailability />} />
            <Route path="distribution/page" element={<DistributionPage />} />
            <Route path="distribution/work-types" element={<DistributionWorkTypes />} />
            <Route path="distribution/channels" element={<DistributionChannels />} />
            <Route path="distribution/form-config" element={<DistributionFormConfig />} />
            <Route path="distribution/requirements" element={<DistributionRequirements />} />
            <Route path="distribution/faqs" element={<DistributionFaqs />} />
            <Route path="distribution/partners" element={<DistributionPartners />} />
            <Route path="distribution/media" element={<DistributionMedia />} />
            <Route path="distribution/settings" element={<DistributionSettings />} />

            <Route path="academy" element={<Navigate to="/admin/academy/overview" replace />} />
            <Route path="academy/overview" element={<AcademyOverview />} />
            <Route path="academy/courses" element={<AcademyCourses />} />
            <Route path="academy/courses/:id" element={<AcademyCourseEditor />} />
            <Route path="academy/live-classes" element={<AcademyLiveClasses />} />
            <Route path="academy/orders" element={<AcademyOrders />} />
            <Route path="academy/enrollments" element={<AcademyEnrollments />} />
            <Route path="academy/settings" element={<AcademySettings />} />

            <Route path="meetings" element={<MeetingsList />} />
            <Route path="meetings/overview" element={<MeetingsOverview />} />
            <Route path="meetings/new" element={<MeetingsList autoCreate />} />
            <Route path="meetings/:id" element={<MeetingDetail />} />


            <Route path="publishing" element={<Navigate to="/admin/publishing/overview" replace />} />
            <Route path="publishing/overview" element={<PubOverview />} />
            <Route path="publishing/requests" element={<PubRequests />} />
            <Route path="publishing/requests/:id" element={<PubRequestDetail />} />
            <Route path="publishing/quotes" element={<PubQuotes />} />
            <Route path="publishing/quotes/:id" element={<PubQuoteDetail />} />
            <Route path="publishing/projects" element={<PubProjects />} />
            <Route path="publishing/projects/:id" element={<PubProjectDetail />} />

            <Route path="publishing/content" element={<PubContent />} />
            <Route path="publishing/samples" element={<PubSamples />} />
            <Route path="publishing/settings" element={<PubSettings />} />
            <Route path="publishing/catalogue" element={<PubCatalogue />} />
            <Route path="publishing/catalogue/:id" element={<PubCatalogueDetail />} />
            <Route path="publishing/sellers" element={<PubSellers />} />
            <Route path="publishing/sellers/:id" element={<PubSellerDetail />} />
            <Route path="publishing/orders" element={<PubOrders />} />
            <Route path="publishing/orders/:id" element={<PubOrderDetail />} />
            <Route path="publishing/payouts" element={<PubPayouts />} />
            <Route path="publishing/drm" element={<Navigate to="/admin/publishing/drm/overview" replace />} />
            <Route path="publishing/drm/overview" element={<PubDrmOverview />} />
            <Route path="publishing/drm/packages" element={<PubDrmPackages />} />
            <Route path="publishing/drm/packages/:id" element={<PubDrmPackageDetail />} />
            <Route path="publishing/drm/versions/:id" element={<PubDrmVersionDetail />} />
            <Route path="publishing/drm/devices" element={<PubDrmDevices />} />
            <Route path="publishing/drm/audit" element={<PubDrmAudit />} />

            {/* /admin/events */}
            <Route
              path="events"
              element={<AllEvents />}
            />

            {/* /admin/events/overview */}
            <Route
              path="events/overview"
              element={<EventsOverview />}
            />

            {/* /admin/events/pending */}
            <Route
              path="events/pending"
              element={<PendingQueue />}
            />

            {/* /admin/events/pending/:id */}
            <Route
              path="events/pending/:id"
              element={<EventReview />}
            />

            {/* /admin/events/:id */}
            <Route
              path="events/:id"
              element={<EventDetail />}
            />

            <Route path="soon/:name" element={<ComingSoon />} />

            <Route path="organizers" element={<Organizers />} />
            <Route path="organizers/:id" element={<OrganizerDetail />} />
            <Route path="payouts" element={<Payouts />} />
            <Route path="payouts/settings" element={<Navigate to="/admin/settings" replace />} />
            <Route path="ticket-templates" element={<TicketTemplates />} />
            <Route path="service-requests" element={<ServiceRequests />} />
            <Route path="past-events" element={<PastEvents />} />
            <Route path="feedback" element={<AdminFeedback />} />
            <Route path="orders" element={<Orders />} />
            <Route path="settings" element={<Settings />} />

          </Route>
        </Route>

        {/* Uncomment when needed */}
        {/* 
        <Route
          path="/service-fee-configuration"
          element={<ServiceFeeConfiguration />}
        />
        */}

      </Routes>
      </AuthProvider>
    </Router>
  );
}