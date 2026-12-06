import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppProvider, useAppContext } from "./context/AppContext";
import { AppShell } from "./components/layout/AppShell";
import { LoginView } from "./components/auth/LoginView";
import { DashboardPage } from "./pages/DashboardPage";
import { StudyPlanPage } from "./pages/StudyPlanPage";
import { DiagnosticPage } from "./pages/DiagnosticPage";

const SmartPracticePage = lazy(() =>
  import("./pages/SmartPracticePage").then((m) => ({ default: m.SmartPracticePage })),
);
const BandBoosterPage = lazy(() =>
  import("./pages/BandBoosterPage").then((m) => ({ default: m.BandBoosterPage })),
);
const MyPlaybookPage = lazy(() =>
  import("./pages/MyPlaybookPage").then((m) => ({ default: m.MyPlaybookPage })),
);
const ExamPrepHubPage = lazy(() =>
  import("./pages/ExamPrepHubPage").then((m) => ({ default: m.ExamPrepHubPage })),
);
const MySpacePage = lazy(() =>
  import("./pages/MySpacePage").then((m) => ({ default: m.MySpacePage })),
);
const EnglishDiscoveryPages = lazy(() =>
  import("./pages/EnglishDiscoveryPages").then((m) => ({ default: m.EnglishDiscoveryPages })),
);

const GrammarAcademyPage = lazy(() =>
  import("./pages/GrammarAcademyPage").then((m) => ({ default: m.GrammarAcademyPage })),
);
const GrammarLessonPage = lazy(() =>
  import("./pages/GrammarLessonPage").then((m) => ({ default: m.GrammarLessonPage })),
);
const VocabularyAcademyPage = lazy(() =>
  import("./pages/VocabularyAcademyPage").then((m) => ({ default: m.VocabularyAcademyPage })),
);
const FlashcardsPage = lazy(() =>
  import("./pages/FlashcardsPage").then((m) => ({ default: m.FlashcardsPage })),
);
const WritingTask1Page = lazy(() =>
  import("./pages/WritingPages").then((m) => ({ default: m.WritingTask1Page })),
);
const WritingTask2Page = lazy(() =>
  import("./pages/WritingPages").then((m) => ({ default: m.WritingTask2Page })),
);
const WritingWorkspacePage = lazy(() =>
  import("./pages/WritingPages").then((m) => ({ default: m.WritingWorkspacePage })),
);
const WritingReviewPage = lazy(() =>
  import("./pages/WritingPages").then((m) => ({ default: m.WritingReviewPage })),
);
const SentenceParagraphLabPage = lazy(() =>
  import("./pages/SentenceParagraphLabPage").then((m) => ({
    default: m.SentenceParagraphLabPage,
  })),
);
const ReadingAcademyPage = lazy(() =>
  import("./pages/ReadingPages").then((m) => ({ default: m.ReadingAcademyPage })),
);
const ReadingWorkspacePage = lazy(() =>
  import("./pages/ReadingPages").then((m) => ({ default: m.ReadingWorkspacePage })),
);
const SpeakingPart1Page = lazy(() =>
  import("./pages/SpeakingPages").then((m) => ({ default: m.SpeakingPart1Page })),
);
const SpeakingPart2Page = lazy(() =>
  import("./pages/SpeakingPages").then((m) => ({ default: m.SpeakingPart2Page })),
);
const SpeakingPart3Page = lazy(() =>
  import("./pages/SpeakingPages").then((m) => ({ default: m.SpeakingPart3Page })),
);
const SpeakingStudioPage = lazy(() =>
  import("./pages/SpeakingPages").then((m) => ({ default: m.SpeakingStudioPage })),
);
const PronunciationLabPage = lazy(() =>
  import("./pages/SpeakingPages").then((m) => ({ default: m.PronunciationLabPage })),
);
const TopicEncyclopediaPage = lazy(() =>
  import("./pages/TopicAndPracticePages").then((m) => ({ default: m.TopicEncyclopediaPage })),
);
const TopicDetailPage = lazy(() =>
  import("./pages/TopicAndPracticePages").then((m) => ({ default: m.TopicDetailPage })),
);
const PracticeBankPage = lazy(() =>
  import("./pages/TopicAndPracticePages").then((m) => ({ default: m.PracticeBankPage })),
);
const MockTestsPage = lazy(() =>
  import("./pages/ReviewAndMockPages").then((m) => ({ default: m.MockTestsPage })),
);
const AiTutorPage = lazy(() =>
  import("./pages/ReviewAndMockPages").then((m) => ({ default: m.AiTutorPage })),
);
const ErrorNotebookPage = lazy(() =>
  import("./pages/ReviewAndMockPages").then((m) => ({ default: m.ErrorNotebookPage })),
);
const ProgressAnalyticsPage = lazy(() =>
  import("./pages/ReviewAndMockPages").then((m) => ({ default: m.ProgressAnalyticsPage })),
);
const StudyHistoryPage = lazy(() =>
  import("./pages/UtilityPages").then((m) => ({ default: m.StudyHistoryPage })),
);
const BookmarksPage = lazy(() =>
  import("./pages/UtilityPages").then((m) => ({ default: m.BookmarksPage })),
);
const PersonalNotesPage = lazy(() =>
  import("./pages/UtilityPages").then((m) => ({ default: m.PersonalNotesPage })),
);
const SearchPage = lazy(() =>
  import("./pages/UtilityPages").then((m) => ({ default: m.SearchPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/UtilityPages").then((m) => ({ default: m.SettingsPage })),
);

function AuthGate({ children }: { children: React.ReactNode }) {
  const { authStatus } = useAppContext();

  if (authStatus.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--ink-secondary)]">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (authStatus.authRequired && !authStatus.authenticated) {
    return <LoginView configured={authStatus.configured} />;
  }

  return <AppShell>{children}</AppShell>;
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AuthGate>
          <Suspense fallback={<div className="p-6 text-sm text-[var(--ink-secondary)]">Đang tải trang học...</div>}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/exam-prep" element={<ExamPrepHubPage />} />
              <Route path="/me" element={<MySpacePage />} />
              <Route path="/discover" element={<EnglishDiscoveryPages viewMode="hub" />} />
              <Route path="/discover/videos" element={<EnglishDiscoveryPages viewMode="videos" />} />
              <Route path="/discover/video/:id" element={<EnglishDiscoveryPages viewMode="video_detail" />} />
              <Route path="/discover/stories" element={<EnglishDiscoveryPages viewMode="stories" />} />
              <Route path="/discover/story/:id" element={<EnglishDiscoveryPages viewMode="story_detail" />} />
              <Route path="/discover/serials" element={<EnglishDiscoveryPages viewMode="serials" />} />
              <Route path="/discover/serial/:seriesId/:chapterNumber" element={<EnglishDiscoveryPages viewMode="serial_detail" />} />
              <Route path="/discover/world" element={<EnglishDiscoveryPages viewMode="world" />} />
              <Route path="/discover/world/:id" element={<EnglishDiscoveryPages viewMode="world_detail" />} />
              <Route path="/discover/what-if" element={<EnglishDiscoveryPages viewMode="what_if" />} />
              <Route path="/discover/what-if/:id" element={<EnglishDiscoveryPages viewMode="what_if_detail" />} />
              <Route path="/discover/think" element={<EnglishDiscoveryPages viewMode="think" />} />
              <Route path="/discover/shadowing" element={<EnglishDiscoveryPages viewMode="shadowing" />} />
              <Route path="/discover/retell" element={<EnglishDiscoveryPages viewMode="retell" />} />
              <Route path="/discover/phrases" element={<EnglishDiscoveryPages viewMode="phrases" />} />
              <Route path="/discover/exercises" element={<EnglishDiscoveryPages viewMode="exercises" />} />
              <Route path="/discover/collections" element={<EnglishDiscoveryPages viewMode="collections" />} />
              <Route path="/playbook" element={<MyPlaybookPage />} />
              <Route path="/playbook/:section" element={<MyPlaybookPage />} />
              <Route path="/train" element={<SmartPracticePage />} />
              <Route path="/band-booster" element={<BandBoosterPage />} />
              <Route path="/study-plan" element={<StudyPlanPage />} />
              <Route path="/diagnostic" element={<DiagnosticPage />} />
              <Route path="/grammar" element={<GrammarAcademyPage />} />
              <Route path="/grammar/:id" element={<GrammarLessonPage />} />
              <Route path="/vocabulary" element={<VocabularyAcademyPage />} />
              <Route path="/flashcards" element={<FlashcardsPage />} />
              <Route path="/writing/task-1" element={<WritingTask1Page />} />
              <Route path="/writing/task-2" element={<WritingTask2Page />} />
              <Route path="/writing/sentence-lab" element={<SentenceParagraphLabPage />} />
              <Route path="/writing/workspace" element={<WritingTask1Page />} />
              <Route path="/writing/workspace/:taskType/:id" element={<WritingWorkspacePage />} />
              <Route path="/writing/review" element={<WritingReviewPage />} />
              <Route path="/writing/review/:attemptId" element={<WritingReviewPage />} />
              <Route path="/reading" element={<ReadingAcademyPage />} />
              <Route path="/reading/workspace/:id" element={<ReadingWorkspacePage />} />
              <Route path="/speaking/part-1" element={<SpeakingPart1Page />} />
              <Route path="/speaking/part-2" element={<SpeakingPart2Page />} />
              <Route path="/speaking/part-3" element={<SpeakingPart3Page />} />
              <Route path="/speaking/studio" element={<SpeakingStudioPage />} />
              <Route path="/speaking/pronunciation" element={<PronunciationLabPage />} />
              <Route path="/topics" element={<TopicEncyclopediaPage />} />
              <Route path="/topics/:id" element={<TopicDetailPage />} />
              <Route path="/practice" element={<PracticeBankPage />} />
              <Route path="/mock-tests" element={<MockTestsPage />} />
              <Route path="/ai-tutor" element={<AiTutorPage />} />
              <Route path="/errors" element={<ErrorNotebookPage />} />
              <Route path="/analytics" element={<ProgressAnalyticsPage />} />
              <Route path="/history" element={<StudyHistoryPage />} />
              <Route path="/bookmarks" element={<BookmarksPage />} />
              <Route path="/notes" element={<PersonalNotesPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </Suspense>
        </AuthGate>
      </AppProvider>
    </BrowserRouter>
  );
}
export default App;
