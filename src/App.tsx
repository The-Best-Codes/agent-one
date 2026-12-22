import { lazy, Suspense } from "react";
import { BrowserRouter, Outlet, Route, Routes } from "react-router";

import { AppToaster } from "@/components/app/app-toaster";
import { AppearanceCustomizer } from "@/components/app/appearance-customizer";
import { ExtensionUpdateCheck } from "@/components/app/extension-update-check";
import { FileDropGuard } from "@/components/app/file-drop-guard";
import { GuidedTour } from "@/components/app/guided-tour";
import { ModelListStartupSync } from "@/components/app/model-list-startup-sync";
import { OnboardingReminder } from "@/components/app/onboarding-reminder";
import { ProviderStartupSync } from "@/components/app/provider-startup-sync";
import { StarReminder } from "@/components/app/star-reminder";
import { AttachmentPreviewDialog } from "@/components/chat/attachment-preview-dialog";
import { Spinner } from "@/components/ui/spinner";
import { MultiChatProvider } from "@/contexts/chat/chat-provider";
import ChatRoute from "@/routes/chat";
import InstalledExtensionsRoute from "@/routes/extensions/installed";
import ExtensionsLayout from "@/routes/extensions/layout";
import IndexRoute from "@/routes/index";
import NotFoundRoute from "@/routes/not-found";
import OnboardingRoute from "@/routes/onboarding";
import ScheduledAgentsRoute from "@/routes/scheduled-agents";
import SettingsRoute from "@/routes/settings";

const TestsRoute = lazy(() => import("@/routes/tests"));
const CronsTestRoute = lazy(() => import("@/routes/tests/crons"));
const ChatStressTestRoute = lazy(() => import("@/routes/tests/chat-stress"));
const LocalDatabaseTestRoute = lazy(() => import("@/routes/tests/local-database"));
const NotificationsTestRoute = lazy(() => import("@/routes/tests/notifications"));

import { DeepLinkHandler } from "./components/app/deep-link-handler";
import { KeyboardShortcutHandler } from "./components/app/keyboard-shortcut-handler";
import { NotificationClickHandler } from "./components/app/notification-click-handler";
import { UpdateToast } from "./components/app/update-toast";

function AppLayout() {
  return (
    <MultiChatProvider>
      <DeepLinkHandler />
      <NotificationClickHandler />
      <StarReminder />
      {/* This essentially lets MultiChatProvider wrap all the <Route> components while being a child of <Routes> */}
      <Outlet />
    </MultiChatProvider>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ModelListStartupSync />
      <ProviderStartupSync />
      <ExtensionUpdateCheck />
      <KeyboardShortcutHandler />
      <FileDropGuard />
      <UpdateToast />
      <AttachmentPreviewDialog />
      <OnboardingReminder />
      <AppToaster />
      <AppearanceCustomizer />
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<IndexRoute />} />
          <Route path="/chat" element={<ChatRoute />} />
          <Route path="/chat/:id" element={<ChatRoute />} />
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/extensions" element={<ExtensionsLayout />}>
            <Route index element={<InstalledExtensionsRoute />} />
          </Route>
          <Route path="/settings" element={<SettingsRoute />} />
          <Route path="/scheduled-agents" element={<ScheduledAgentsRoute />} />
          <Route
            element={
              <Suspense
                fallback={
                  <div className="flex h-svh items-center justify-center">
                    <Spinner size="2xl" />
                  </div>
                }
              >
                <Outlet />
              </Suspense>
            }
          >
            <Route path="/tests" element={<TestsRoute />} />
            <Route path="/tests/crons" element={<CronsTestRoute />} />
            <Route path="/tests/chat-stress" element={<ChatStressTestRoute />} />
            <Route path="/tests/local-database" element={<LocalDatabaseTestRoute />} />
            <Route path="/tests/notifications" element={<NotificationsTestRoute />} />
          </Route>
          <Route path="*" element={<NotFoundRoute />} />
        </Route>
      </Routes>
      <GuidedTour />
    </BrowserRouter>
  );
}

export default App;
