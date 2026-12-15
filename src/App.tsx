import { lazy, Suspense } from "react";
import { BrowserRouter, Outlet, Route, Routes } from "react-router";
import { Toaster } from "sonner";

import { FileDropGuard } from "@/components/app/file-drop-guard";
import { LocalProviderStartupSync } from "@/components/app/local-provider-startup-sync";
import { ModelListStartupSync } from "@/components/app/model-list-startup-sync";
import { OnboardingReminder } from "@/components/app/onboarding-reminder";
import { StarReminder } from "@/components/app/star-reminder";
import { AttachmentPreviewDialog } from "@/components/chat/attachment-preview-dialog";
import { Spinner } from "@/components/ui/spinner";
import { MultiChatProvider } from "@/contexts/chat/chat-provider";
import { useTrackHistory } from "@/hooks/use-back";
import ChatRoute from "@/routes/chat";
import ExtensionDetailRoute from "@/routes/extensions/detail";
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
  useTrackHistory();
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
      <LocalProviderStartupSync />
      <KeyboardShortcutHandler />
      <FileDropGuard />
      <UpdateToast />
      <AttachmentPreviewDialog />
      <OnboardingReminder />
      <Toaster className="pointer-events-auto!" position="top-right" richColors closeButton />
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<IndexRoute />} />
          <Route path="/chat" element={<ChatRoute />} />
          <Route path="/chat/:id" element={<ChatRoute />} />
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/extensions" element={<ExtensionsLayout />}>
            <Route index element={<InstalledExtensionsRoute />} />
            <Route path="view/*" element={<ExtensionDetailRoute />} />
          </Route>
          <Route path="/settings" element={<SettingsRoute />} />
          <Route path="/scheduled-agents" element={<ScheduledAgentsRoute />} />
          <Route
            element={
              <Suspense
                fallback={
                  <div className="flex h-svh items-center justify-center">
                    <Spinner className="size-8" />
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
    </BrowserRouter>
  );
}

export default App;
