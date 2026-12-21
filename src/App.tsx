import { lazy, Suspense, type ComponentType } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { Home } from "./features/Home";
import { Shell } from "./features/Shell";
import { Head, Loading, Page } from "./ui/kit";
import { Guard } from "./ui/Guard";
import { LookupProvider } from "./ui/Lookup";

const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const listening = () => import("./features/Listening");
const reading = () => import("./features/Reading");
const readingWork = () => import("./features/ReadingWork");
const writing = () => import("./features/Writing");
const writingWork = () => import("./features/WritingWork");
const speaking = () => import("./features/Speaking");
const vocabulary = () => import("./features/Vocabulary");
const words = () => import("./features/Words");
const grammar = () => import("./features/Grammar");
const drills = () => import("./features/practice/Mcqs");
const tests = () => import("./features/Tests");
const topics = () => import("./features/Topics");
const explore = () => import("./features/Explore");
const review = () => import("./features/Review");

const WritingTasks = lazy(() => writing().then((m) => ({ default: m.WritingTasks })));
const SpeakingPart = lazy(() => speaking().then((m) => ({ default: m.SpeakingPart })));

const ROUTES: [path: string, Component: ComponentType][] = [
  ["/listening", page(listening, "Listening")],
  ["/listening/dang", page(listening, "ListeningTypes")],
  ["/listening/dang/:type", page(listening, "ListeningType")],
  ["/listening/bai", page(listening, "ListeningParts")],
  ["/listening/chinh-ta", page(listening, "DictationHome")],
  ["/listening/:id", page(listening, "ListeningPage")],

  ["/reading", page(reading, "Reading")],
  ["/reading/dang/:type", page(reading, "ReadingType")],
  ["/reading/bai", page(reading, "Passages")],
  ["/reading/ky-nang", page(reading, "ReadingSkills")],
  ["/reading/:id", page(readingWork, "ReadingPassage")],

  ["/writing", page(writing, "Writing")],
  ["/writing/bai-cua-toi", page(writing, "MyWriting")],
  ["/writing/y-tuong", page(writing, "Ideas")],
  ["/writing/y-tuong/:id", page(writing, "IdeaTopic")],
  ["/writing/bo-cuc", page(writing, "Frames")],
  ["/writing/cau", page(writing, "SentenceLab")],
  ["/writing/dien-dat", page(writing, "Expressions")],
  ["/writing/dien-dat/:id", page(writing, "ExpressionGroup")],
  ["/writing/loi-thuong-gap", page(writing, "CommonMistakes")],
  ["/writing/lap-luan", page(writingWork, "Argue")],
  ["/writing/thu", page(writingWork, "Letters")],
  ["/writing/thu/:id", page(writingWork, "LetterPage")],
  ["/writing/:id", page(writingWork, "WritingPage")],

  ["/speaking", page(speaking, "Speaking")],
  ["/speaking/phan-xa", page(speaking, "Reflex")],
  ["/speaking/nhai-cau", page(speaking, "Shadowing")],
  ["/speaking/phat-am", page(speaking, "Pronunciation")],
  ["/speaking/go-bi", page(speaking, "RescueKit")],
  ["/speaking/chuyen-cua-minh", page(speaking, "MyStories")],
  ["/speaking/mo-rong", page(speaking, "BuildAnswer")],
  ["/speaking/cach-noi", page(speaking, "Ways")],
  ["/speaking/:id", page(speaking, "SpeakingPage")],

  ["/vocabulary", page(vocabulary, "Vocabulary")],
  ["/vocabulary/hoc-ky", page(words, "Words")],
  ["/vocabulary/thong-dung", page(words, "CommonWords")],
  ["/vocabulary/thong-dung/:band", page(words, "CommonWords")],
  ["/vocabulary/chu-de/:topic", page(vocabulary, "VocabTopic")],
  ["/vocabulary/chu-de/:topic/:id", page(vocabulary, "VocabWord")],
  ["/vocabulary/cum-tu", page(vocabulary, "PhraseTopics")],
  ["/vocabulary/cum-tu/:topic", page(vocabulary, "PhraseTopic")],
  ["/vocabulary/:id", page(words, "WordPage")],

  ["/grammar", page(grammar, "Grammar")],
  ["/grammar/:id", page(grammar, "GrammarPage")],
  ["/bai-tap/:skill", page(drills, "DrillSets")],
  ["/bai-tap/:skill/:n", page(drills, "DrillPage")],

  ["/tests", page(tests, "Tests")],
  ["/tests/dinh-dang", page(tests, "TestFormat")],
  ["/tests/ket-qua", page(tests, "Results")],
  ["/tests/reading/:id", page(readingWork, "ReadingTest")],
  ["/tests/listening/:id", page(listening, "ListeningTest")],
  ["/tests/writing/:n", page(tests, "WritingTest")],
  ["/tests/speaking/:n", page(tests, "SpeakingTest")],

  ["/topics", page(topics, "Topics")],
  ["/topics/:id", page(topics, "TopicPage")],
  ["/explore", page(explore, "Explore")],
  ["/explore/tinh-huong", page(() => import("./features/Learn"), "Learn")],
  ["/explore/tinh-huong/:id", page(() => import("./features/UnitPage"), "UnitPage")],
  ["/explore/kho/:kind", page(explore, "ExploreList")],
  ["/explore/truyen-dai", page(explore, "Serials")],
  ["/explore/video", page(explore, "Videos")],
  ["/explore/:id", page(explore, "ArticlePage")],

  ["/review", page(review, "ReviewHome")],
  ["/review/session", page(review, "ReviewSession")],
  ["/saved", page(review, "Saved")],
  ["/saved/so-loi", page(review, "Mistakes")],
  ["/settings", page(() => import("./features/Settings"), "Settings")],
];

/** Đường dẫn của phiên bản cũ, giữ lại để liên kết từ LifeHub và dấu trang không bị hỏng. */
const MOVED: [from: string, to: string][] = [
  ["/today", "/"], ["/me", "/"], ["/train", "/"], ["/practice", "/"], ["/playbook", "/writing"], ["/playbook/:section", "/writing"], ["/exam-prep", "/tests"], ["/mock-tests", "/tests"], ["/diagnostic", "/tests"], ["/band-booster", "/tests"],
  ["/analytics", "/tests/ket-qua"], ["/history", "/tests/ket-qua"], ["/study-plan", "/"], ["/search", "/"], ["/ielts", "/tests"], ["/ai-tutor", "/writing"], ["/bookmarks", "/saved"], ["/notes", "/saved"], ["/errors", "/saved/so-loi"], ["/saved/bai-viet", "/writing/bai-cua-toi"], ["/flashcards", "/review"],
  ["/learn", "/explore/tinh-huong"], ["/learn/:id", "/explore/tinh-huong/:id"], ["/words", "/vocabulary"], ["/words/thong-dung", "/vocabulary/thong-dung"], ["/words/:id", "/vocabulary/:id"], ["/listen", "/listening"], ["/read", "/explore"], ["/speak", "/speaking"], ["/write", "/writing"],
  ["/reading/workspace/:id", "/reading/:id"], ["/writing/workspace", "/writing"], ["/writing/workspace/:kind/:id", "/writing/:id"], ["/writing/review", "/writing/bai-cua-toi"], ["/writing/review/:x", "/writing/bai-cua-toi"], ["/writing/sentence-lab", "/writing/cau"],
  ["/speaking/studio", "/speaking"], ["/speaking/pronunciation", "/speaking/phat-am"],
  ["/discover", "/explore"], ["/discover/stories", "/explore/kho/story"], ["/discover/story/:id", "/explore/:id"], ["/discover/serials", "/explore/truyen-dai"], ["/discover/serial/:id/:n", "/explore/truyen-dai"], ["/discover/world", "/explore/kho/world"], ["/discover/world/:id", "/explore/:id"], ["/discover/what-if", "/explore/kho/whatif"], ["/discover/what-if/:id", "/explore/:id"], ["/discover/videos", "/explore/video"], ["/discover/video/:id", "/explore/video"], ["/discover/phrases", "/vocabulary/cum-tu"], ["/discover/shadowing", "/speaking/nhai-cau"], ["/discover/retell", "/speaking/phan-xa"], ["/discover/think", "/speaking/phan-xa"], ["/discover/exercises", "/bai-tap/vocabulary"], ["/discover/collections", "/saved"],
];

function Moved({ to }: { to: string }) {
  const params = useParams();
  return <Navigate replace to={to.replace(/:(\w+)/g, (_, k: string) => params[k] ?? "")} />;
}

function NotFound() {
  return (
    <Page>
      <Head title="Không có trang này">Đường dẫn có thể đã đổi trong bản mới. <a className="link" href="/">Về trang chủ</a></Head>
    </Page>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Guard>
        <LookupProvider>
          <Shell>
            <Guard>
              <Suspense fallback={<Page><Loading /></Page>}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/writing/task-1" element={<WritingTasks key={1} task={1} />} />
                  <Route path="/writing/task-2" element={<WritingTasks key={2} task={2} />} />
                  {([1, 2, 3] as const).map((n) => <Route key={n} path={`/speaking/part-${n}`} element={<SpeakingPart key={n} part={n} />} />)}
                  {ROUTES.map(([path, C]) => <Route key={path} path={path} element={<C />} />)}
                  {MOVED.map(([from, to]) => <Route key={from} path={from} element={<Moved to={to} />} />)}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </Guard>
          </Shell>
        </LookupProvider>
      </Guard>
    </BrowserRouter>
  );
}
